/**
 * View 1: 2D Prime Factor Scatter (Sieve Plot)
 * Plots each integer n along the X-axis and its prime factors p along the Y-axis.
 * Multiplicity (exponent e) is encoded via radius AND marker shape (circle, ringed, diamond).
 */
window.ScatterView = (() => {
  'use strict';

  function create() {
    const cam = {
      zoomX: 1,
      zoomY: 1,
      panX: 0, // in normalized plot space [0..1]
      panY: 0,
    };

    const opts = {
      yScale: 'linear', // 'linear' | 'log' | 'index'
      colorBy: 'prime', // 'prime' | 'exponent' | 'class'
      showChords: true,
      showRays: true,
      showForecast: true,
    };

    let lastLayout = null;
    let isDragging = false;
    let dragStart = null;
    let didDrag = false;

    function resetCamera() {
      cam.zoomX = 1;
      cam.zoomY = 1;
      cam.panX = 0;
      cam.panY = 0;
    }

    function zoomBy(factor, normX = 0.5, normY = 0.5) {
      const oldZX = cam.zoomX;
      const oldZY = cam.zoomY;
      cam.zoomX = Math.max(0.8, Math.min(40, cam.zoomX * factor));
      cam.zoomY = Math.max(0.8, Math.min(40, cam.zoomY * factor));
      // Keep cursor world coordinate fixed
      const worldX = (normX - cam.panX) / oldZX;
      const worldY = (normY - cam.panY) / oldZY;
      cam.panX = normX - worldX * cam.zoomX;
      cam.panY = normY - worldY * cam.zoomY;
    }

    function computeYNorm(p, maxN, maxPrimeIdx) {
      if (opts.yScale === 'log') {
        const minL = Math.log(2);
        const maxL = Math.log(Math.max(3, maxN));
        return (Math.log(Math.max(2, p)) - minL) / (maxL - minL);
      }
      if (opts.yScale === 'index') {
        const idx = PrimeMath.primeIndex[p] || 1;
        return (idx - 1) / Math.max(1, maxPrimeIdx - 1);
      }
      // linear
      return p / Math.max(2, maxN);
    }

    function yNormToScreen(yNorm, padTop, plotH) {
      const v = yNorm * cam.zoomY + cam.panY;
      return padTop + plotH * (1 - v);
    }

    function xNormToScreen(xNorm, padLeft, plotW) {
      const u = xNorm * cam.zoomX + cam.panX;
      return padLeft + plotW * u;
    }

    function screenToXNorm(sx, padLeft, plotW) {
      const u = (sx - padLeft) / plotW;
      return (u - cam.panX) / cam.zoomX;
    }

    function screenToYNorm(sy, padTop, plotH) {
      const v = 1 - (sy - padTop) / plotH;
      return (v - cam.panY) / cam.zoomY;
    }

    function drawDiamond(ctx, x, y, r) {
      ctx.beginPath();
      ctx.moveTo(x, y - r * 1.25);
      ctx.lineTo(x + r * 1.25, y);
      ctx.lineTo(x, y + r * 1.25);
      ctx.lineTo(x - r * 1.25, y);
      ctx.closePath();
      ctx.fill();
    }

    function pickNiceTicks(minVal, maxVal, targetCount) {
      const range = maxVal - minVal;
      if (range <= 0) return [minVal];
      const roughStep = range / Math.max(1, targetCount);
      const pow10 = Math.pow(10, Math.floor(Math.log10(roughStep)));
      const norm = roughStep / pow10;
      let step;
      if (norm < 1.5) step = 1 * pow10;
      else if (norm < 3.5) step = 2 * pow10;
      else if (norm < 7.5) step = 5 * pow10;
      else step = 10 * pow10;

      const start = Math.ceil(minVal / step) * step;
      const ticks = [];
      for (let v = start; v <= maxVal + step * 0.001; v += step) {
        if (v >= 0) ticks.push(Math.round(v));
      }
      return ticks;
    }

    function render(ctx, width, height, state, theme) {
      const padLeft = 64;
      const padRight = 24;
      const padTop = 26;
      const padBottom = 50;
      const plotW = Math.max(100, width - padLeft - padRight);
      const plotH = Math.max(100, height - padTop - padBottom);

      const maxN = state.maxN;
      const visibleN = state.sweepN != null ? Math.min(maxN, state.sweepN) : maxN;

      // Optional next-prime forecast past visibleN
      const forecast = opts.showForecast && state.sweepN == null
        ? PrimeMath.predictNextPrime(maxN, { horizon: Math.max(24, Math.min(60, Math.round(maxN * 0.14))) })
        : null;
      const forecastEndN = forecast && forecast.nextPredicted
        ? Math.max(maxN + 4, forecast.nextPredicted.n + Math.max(3, Math.round(maxN * 0.03)))
        : maxN;
      const domainMaxN = forecast ? forecastEndN : maxN;

      // Find largest prime <= domainMaxN for prime-index scale
      let maxPrimeIdx = 1;
      for (let i = PrimeMath.primes.length - 1; i >= 0; i--) {
        if (PrimeMath.primes[i] <= domainMaxN) {
          maxPrimeIdx = i + 1;
          break;
        }
      }

      lastLayout = { padLeft, padRight, padTop, padBottom, plotW, plotH, maxN: domainMaxN, knownMaxN: maxN, visibleN, maxPrimeIdx };

      // Background
      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, width, height);

      // Clip to plot area for grid, rays, and points
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, plotW, plotH);
      ctx.clip();

      // Subtle grid lines
      const xMinWorld = screenToXNorm(padLeft, padLeft, plotW) * domainMaxN;
      const xMaxWorld = screenToXNorm(padLeft + plotW, padLeft, plotW) * domainMaxN;
      const xTicks = pickNiceTicks(Math.max(0, xMinWorld), Math.min(domainMaxN * 1.15, xMaxWorld), Math.floor(plotW / 95));

      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const tx of xTicks) {
        const sx = xNormToScreen(tx / domainMaxN, padLeft, plotW);
        ctx.moveTo(sx, padTop);
        ctx.lineTo(sx, padTop + plotH);
      }
      ctx.stroke();

      // Horizontal grid lines (primes)
      const yTicks = [];
      if (opts.yScale === 'linear') {
        const yMinW = screenToYNorm(padTop + plotH, padTop, plotH) * domainMaxN;
        const yMaxW = screenToYNorm(padTop, padTop, plotH) * domainMaxN;
        const rawTicks = pickNiceTicks(Math.max(0, yMinW), Math.min(domainMaxN * 1.15, yMaxW), Math.floor(plotH / 65));
        for (const ty of rawTicks) {
          yTicks.push({ val: ty, label: String(ty), yNorm: ty / domainMaxN });
        }
      } else if (opts.yScale === 'log') {
        const candidates = [2, 3, 5, 7, 11, 19, 37, 67, 127, 251, 503, 1009, 2003, 4001, 7919];
        for (const p of candidates) {
          if (p <= domainMaxN * 1.05) {
            yTicks.push({ val: p, label: String(p), yNorm: computeYNorm(p, domainMaxN, maxPrimeIdx) });
          }
        }
      } else {
        // prime-index scale
        const idxMin = Math.max(1, Math.floor(screenToYNorm(padTop + plotH, padTop, plotH) * (maxPrimeIdx - 1) + 1));
        const idxMax = Math.min(maxPrimeIdx, Math.ceil(screenToYNorm(padTop, padTop, plotH) * (maxPrimeIdx - 1) + 1));
        const step = Math.max(1, Math.ceil((idxMax - idxMin) / Math.max(4, Math.floor(plotH / 46))));
        for (let idx = idxMin; idx <= idxMax; idx += step) {
          const p = PrimeMath.primes[idx - 1];
          if (p) {
            yTicks.push({ val: p, label: `p${idx}=${p}`, yNorm: (idx - 1) / Math.max(1, maxPrimeIdx - 1) });
          }
        }
      }

      ctx.strokeStyle = theme.gridLine;
      ctx.beginPath();
      for (const t of yTicks) {
        const sy = yNormToScreen(t.yNorm, padTop, plotH);
        if (sy >= padTop - 2 && sy <= padTop + plotH + 2) {
          ctx.moveTo(padLeft, sy);
          ctx.lineTo(padLeft + plotW, sy);
        }
      }
      ctx.stroke();

      // Optional y = x / k rays (most striking in linear mode, curved in log/index)
      if (opts.showRays) {
        const rayDivisors = [1, 2, 3, 4, 5, 6];
        ctx.save();
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1;
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';

        for (const k of rayDivisors) {
          ctx.strokeStyle = k === 1 ? theme.accentSoft : theme.rayLine;
          ctx.beginPath();
          let started = false;
          const samples = opts.yScale === 'linear' ? 2 : 90;
          for (let s = 0; s <= samples; s++) {
            const xVal = Math.max(2 * k, (domainMaxN * s) / samples);
            if (xVal > domainMaxN) break;
            const pVal = xVal / k;
            if (pVal < 2) continue;
            const sx = xNormToScreen(xVal / domainMaxN, padLeft, plotW);
            let yNorm;
            if (opts.yScale === 'index') {
              // Approximate pi(pVal) smoothly via binary search on primes
              let lo = 0;
              let hi = maxPrimeIdx - 1;
              while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (PrimeMath.primes[mid] < pVal) lo = mid + 1;
                else hi = mid;
              }
              yNorm = lo / Math.max(1, maxPrimeIdx - 1);
            } else {
              yNorm = computeYNorm(pVal, domainMaxN, maxPrimeIdx);
            }
            const sy = yNormToScreen(yNorm, padTop, plotH);
            if (!started) {
              ctx.moveTo(sx, sy);
              started = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          }
          ctx.stroke();

          // Label ray near right edge
          const labelX = maxN * 0.92;
          const labelP = labelX / k;
          if (labelP >= 2) {
            const lx = xNormToScreen(labelX / domainMaxN, padLeft, plotW);
            const lyNorm = opts.yScale === 'index' ? null : computeYNorm(labelP, domainMaxN, maxPrimeIdx);
            if (lyNorm !== null) {
              const ly = yNormToScreen(lyNorm, padTop, plotH);
              if (lx > padLeft + 20 && lx < padLeft + plotW - 10 && ly > padTop + 14 && ly < padTop + plotH - 8) {
                ctx.fillStyle = theme.textMuted;
                ctx.fillText(k === 1 ? 'p = n (primes)' : `p = n/${k}`, lx - 56, ly - 5);
              }
            }
          }
        }
        ctx.restore();
      }

      // Vertical chords connecting factors of the same n
      const visibleRangeN = Math.max(1, xMaxWorld - xMinWorld);
      const baseRadius = Math.max(1.8, Math.min(5.8, (plotW / visibleRangeN) * 0.42));
      const drawAllChords = opts.showChords && visibleRangeN <= 450;

      const minNLoop = Math.max(2, Math.floor(xMinWorld) - 1);
      const maxNLoop = Math.min(visibleN, Math.ceil(xMaxWorld) + 1);

      if (drawAllChords) {
        ctx.strokeStyle = theme.chordLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let n = minNLoop; n <= maxNLoop; n++) {
          const info = PrimeMath.getInfo(n);
          if (!info || info.factors.length < 2) continue;
          if (!PrimeMath.matchesFilter(info, state.filterType, state.filterPrime)) continue;
          const sx = xNormToScreen(n / domainMaxN, padLeft, plotW);
          const yLow = yNormToScreen(computeYNorm(info.spf, domainMaxN, maxPrimeIdx), padTop, plotH);
          const yHigh = yNormToScreen(computeYNorm(info.lpf, domainMaxN, maxPrimeIdx), padTop, plotH);
          ctx.moveTo(sx, yLow);
          ctx.lineTo(sx, yHigh);
        }
        ctx.stroke();
      }

      // Draw all factor points
      const hasFilter = state.filterType !== 'all' || (state.filterPrime && state.filterPrime > 1);
      const isDark = theme.isDark;

      for (let n = minNLoop; n <= maxNLoop; n++) {
        const info = PrimeMath.getInfo(n);
        if (!info) continue;
        const matched = PrimeMath.matchesFilter(info, state.filterType, state.filterPrime);
        const isFocus = n === state.selectedN || n === state.hoveredN;
        if (hasFilter && !matched && !isFocus) {
          // Dimmed background ghost
          ctx.globalAlpha = 0.1;
        } else {
          ctx.globalAlpha = 0.92;
        }

        const sx = xNormToScreen(n / domainMaxN, padLeft, plotW);

        for (let i = 0; i < info.factors.length; i++) {
          const { p, e } = info.factors[i];
          const sy = yNormToScreen(computeYNorm(p, domainMaxN, maxPrimeIdx), padTop, plotH);
          if (sy < padTop - 12 || sy > padTop + plotH + 12) continue;

          let color;
          if (opts.colorBy === 'exponent') color = PrimeMath.getExponentColor(e, isDark);
          else if (opts.colorBy === 'class') color = PrimeMath.getClassColor(info, isDark);
          else color = PrimeMath.getPrimeColor(p, isDark);

          const r = baseRadius * (1 + Math.min(e - 1, 5) * 0.28);
          ctx.fillStyle = color;

          if (e >= 3 && r >= 2.2) {
            // Diamond shape for multiplicity >= 3 (accessible non-color encoding)
            drawDiamond(ctx, sx, sy, r);
          } else {
            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fill();
            if (e === 2 && r >= 2.3) {
              // Subtle outer ring for multiplicity == 2
              ctx.strokeStyle = color;
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(sx, sy, r + 2.2, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }
      }
      ctx.globalAlpha = 1;

      // Next-Prime Forecast Overlay Band (N, p_next]
      if (forecast && forecast.nextPredicted) {
        const frontierSx = xNormToScreen((maxN + 0.5) / domainMaxN, padLeft, plotW);
        const nextP = forecast.nextPredicted.n;
        const nextSx = xNormToScreen(nextP / domainMaxN, padLeft, plotW);
        const nextSy = yNormToScreen(computeYNorm(nextP, domainMaxN, maxPrimeIdx), padTop, plotH);

        ctx.save();
        // Translucent forecast strip
        if (frontierSx < padLeft + plotW) {
          ctx.fillStyle = theme.isDark ? 'rgba(56, 189, 248, 0.06)' : 'rgba(2, 132, 199, 0.06)';
          ctx.fillRect(Math.max(padLeft, frontierSx), padTop, padLeft + plotW - Math.max(padLeft, frontierSx), plotH);

          // Frontier vertical line
          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(frontierSx, padTop);
          ctx.lineTo(frontierSx, padTop + plotH);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Draw projected periodic hits on composites between N and p_next
        for (const cand of forecast.candidates) {
          if (cand.n > nextP) break;
          const csx = xNormToScreen(cand.n / domainMaxN, padLeft, plotW);
          if (cand.hits.length > 0) {
            for (const p of cand.hits) {
              const psy = yNormToScreen(computeYNorm(p, domainMaxN, maxPrimeIdx), padTop, plotH);
              ctx.strokeStyle = PrimeMath.getPrimeColor(p, isDark);
              ctx.lineWidth = 1.3;
              ctx.globalAlpha = 0.72;
              ctx.beginPath();
              ctx.arc(csx, psy, Math.max(2.4, baseRadius * 0.9), 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }

        // Open clear corridor & star beacon at predicted next prime (nextP, nextP)!
        ctx.globalAlpha = 1;
        const gold = isDark ? '#fbbf24' : '#d97706';
        ctx.strokeStyle = gold;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(nextSx, padTop);
        ctx.lineTo(nextSx, padTop + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = gold;
        ctx.beginPath();
        ctx.arc(nextSx, nextSy, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = theme.canvasBg;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.strokeStyle = gold;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(nextSx, nextSy, 10, 0, Math.PI * 2);
        ctx.stroke();

        // Compact callout label
        ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        const lbl = `★ Next: ${nextP}`;
        const tw = ctx.measureText(lbl).width;
        const lx = Math.min(padLeft + plotW - tw - 12, nextSx - tw - 14);
        const ly = Math.max(padTop + 16, nextSy + 4);
        ctx.fillStyle = gold;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, Math.max(padLeft + 8, lx), ly);
        ctx.restore();
      }

      // Highlight selected and hovered numbers with crisp vertical stem + labels
      const highlightList = [];
      if (state.selectedN >= 2 && state.selectedN <= visibleN) {
        highlightList.push({ n: state.selectedN, isSelected: true });
      }
      if (state.hoveredN >= 2 && state.hoveredN <= visibleN && state.hoveredN !== state.selectedN) {
        highlightList.push({ n: state.hoveredN, isSelected: false });
      }

      for (const item of highlightList) {
        const info = PrimeMath.getInfo(item.n);
        if (!info) continue;
        const sx = xNormToScreen(item.n / domainMaxN, padLeft, plotW);
        if (sx < padLeft - 20 || sx > padLeft + plotW + 20) continue;

        // Vertical guide line
        ctx.save();
        ctx.strokeStyle = item.isSelected ? theme.accent : theme.hoverRing;
        ctx.lineWidth = item.isSelected ? 1.8 : 1.2;
        ctx.setLineDash(item.isSelected ? [] : [3, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, padTop);
        ctx.lineTo(sx, padTop + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        // Emphasize factor points
        for (const { p, e } of info.factors) {
          const sy = yNormToScreen(computeYNorm(p, domainMaxN, maxPrimeIdx), padTop, plotH);
          const col = PrimeMath.getPrimeColor(p, isDark);
          ctx.fillStyle = col;
          ctx.strokeStyle = theme.canvasBg;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(5.5, baseRadius + 2.5), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Outer halo
          ctx.strokeStyle = item.isSelected ? theme.accent : theme.hoverRing;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(8, baseRadius + 5), 0, Math.PI * 2);
          ctx.stroke();

          // Factor label beside dot
          ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
          const tag = e > 1 ? `${p}${PrimeMath.toSuperscript(e)}` : String(p);
          ctx.fillStyle = theme.textPrimary;
          ctx.fillText(tag, sx + 11, sy + 4);
        }
        ctx.restore();
      }

      ctx.restore(); // end plot clip

      // Axes frame
      ctx.strokeStyle = theme.axisLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, padTop);
      ctx.lineTo(padLeft, padTop + plotH);
      ctx.lineTo(padLeft + plotW, padTop + plotH);
      ctx.stroke();

      // X-axis tick labels
      ctx.fillStyle = theme.textMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const tx of xTicks) {
        const sx = xNormToScreen(tx / domainMaxN, padLeft, plotW);
        if (sx >= padLeft && sx <= padLeft + plotW) {
          ctx.fillText(String(tx), sx, padTop + plotH + 8);
        }
      }

      // Y-axis tick labels
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const t of yTicks) {
        const sy = yNormToScreen(t.yNorm, padTop, plotH);
        if (sy >= padTop && sy <= padTop + plotH) {
          ctx.fillText(t.label, padLeft - 8, sy);
        }
      }

      // Axis Titles
      ctx.fillStyle = theme.textSecondary;
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Integer  n', padLeft + plotW / 2, height - 8);

      ctx.save();
      ctx.translate(16, padTop + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const yLabel =
        opts.yScale === 'log'
          ? 'Prime Factor  p  (log scale)'
          : opts.yScale === 'index'
            ? 'Prime Factor  pₖ  (by prime index k)'
            : 'Prime Factor  p';
      ctx.fillText(yLabel, 0, 0);
      ctx.restore();
    }

    function hitTest(mx, my, state) {
      if (!lastLayout) return null;
      const { padLeft, padTop, plotW, plotH, maxN, visibleN, maxPrimeIdx } = lastLayout;
      if (mx < padLeft || mx > padLeft + plotW || my < padTop || my > padTop + plotH) return null;

      const xFloat = screenToXNorm(mx, padLeft, plotW) * maxN;
      const nCenter = Math.round(xFloat);

      let best = null;
      let bestDist = 22;

      // Search nearby columns
      const radiusCols = Math.max(2, Math.ceil((18 / plotW) * (maxN / cam.zoomX)));
      const lo = Math.max(2, nCenter - radiusCols);
      const hi = Math.min(visibleN, nCenter + radiusCols);

      for (let n = lo; n <= hi; n++) {
        const info = PrimeMath.getInfo(n);
        if (!info) continue;
        const sx = xNormToScreen(n / maxN, padLeft, plotW);
        const dx = sx - mx;
        if (Math.abs(dx) > bestDist) continue;

        for (const { p, e } of info.factors) {
          const sy = yNormToScreen(computeYNorm(p, maxN, maxPrimeIdx), padTop, plotH);
          const d = Math.hypot(dx, sy - my);
          if (d < bestDist) {
            bestDist = d;
            best = { n, factor: { p, e }, x: sx, y: sy };
          }
        }
      }

      // If not directly on a dot, snap softly to nearest integer column if within 8px
      if (!best && nCenter >= 2 && nCenter <= visibleN) {
        const sx = xNormToScreen(nCenter / maxN, padLeft, plotW);
        if (Math.abs(sx - mx) <= 8) {
          best = { n: nCenter, factor: null, x: sx, y: my };
        }
      }

      return best;
    }

    function onPointerDown(mx, my) {
      isDragging = true;
      didDrag = false;
      dragStart = { mx, my, panX: cam.panX, panY: cam.panY };
    }

    function onPointerMove(mx, my) {
      if (!isDragging || !lastLayout) return false;
      const dx = mx - dragStart.mx;
      const dy = my - dragStart.my;
      if (Math.hypot(dx, dy) > 3) didDrag = true;
      cam.panX = dragStart.panX + dx / lastLayout.plotW;
      cam.panY = dragStart.panY - dy / lastLayout.plotH;
      return true;
    }

    function onPointerUp() {
      const wasDrag = didDrag;
      isDragging = false;
      didDrag = false;
      return wasDrag;
    }

    function onWheel(deltaY, mx, my) {
      if (!lastLayout) return;
      const { padLeft, padTop, plotW, plotH } = lastLayout;
      const normX = Math.max(0, Math.min(1, (mx - padLeft) / plotW));
      const normY = Math.max(0, Math.min(1, 1 - (my - padTop) / plotH));
      const factor = deltaY < 0 ? 1.18 : 1 / 1.18;
      zoomBy(factor, normX, normY);
    }

    function getCamera() {
      return { zoomX: cam.zoomX, zoomY: cam.zoomY, panX: cam.panX, panY: cam.panY };
    }

    function setCamera(next) {
      if (next.zoomX != null) cam.zoomX = next.zoomX;
      if (next.zoomY != null) cam.zoomY = next.zoomY;
      if (next.panX != null) cam.panX = next.panX;
      if (next.panY != null) cam.panY = next.panY;
    }

    return {
      id: 'scatter',
      opts,
      render,
      hitTest,
      resetCamera,
      zoomBy,
      getCamera,
      setCamera,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onWheel,
    };
  }

  return { create };
})();
