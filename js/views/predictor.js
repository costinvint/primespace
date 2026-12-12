/**
 * View 4: Next Prime Predictor (Periodic Prime-Factor Wave Extrapolation)
 * Projects the periodic factor-rows of known primes p <= frontier forward past N.
 * Composites are struck by projected prime waves; the first untouched column (0 hits)
 * is the predicted next prime!
 */
window.PredictorView = (() => {
  'use strict';

  function create() {
    const cam = {
      panCols: 0, // integer horizontal shift from frontier-centered view
      zoom: 1,    // scales number of visible columns
    };

    const opts = {
      horizon: 40,          // forecast columns past N
      waveCutoffMode: 'auto', // 'auto' (all primes <= sqrt(endN)) | 'custom'
      customWaveMax: 13,    // used when waveCutoffMode === 'custom'
      showArcs: true,       // periodic hop arcs along each prime row
      signalMode: 'wave',   // 'wave' (smooth cosine interference) | 'hits' (exact hit bars)
    };

    let lastLayout = null;
    let isDragging = false;
    let dragStart = null;
    let didDrag = false;

    function resetCamera() {
      cam.panCols = 0;
      cam.zoom = 1;
    }

    function zoomBy(factor) {
      cam.zoom = Math.max(0.45, Math.min(3.5, cam.zoom * factor));
    }

    function getPrediction(state) {
      const frontier = state.maxN;
      const horizon = Math.max(20, Math.round(opts.horizon / Math.min(1.5, cam.zoom)) + 12);
      const maxWavePrime = opts.waveCutoffMode === 'custom' ? opts.customWaveMax : null;
      return PrimeMath.predictNextPrime(frontier, { horizon, maxWavePrime });
    }

    function render(ctx, width, height, state, theme) {
      const frontier = state.maxN;
      const padLeft = 64;
      const padRight = 24;
      const padTop = 52;
      const padBottom = 42;
      const splitGap = 28;

      const plotW = Math.max(120, width - padLeft - padRight);
      const availH = Math.max(160, height - padTop - padBottom - splitGap);
      const topH = Math.floor(availH * 0.67);
      const botTop = padTop + topH + splitGap;
      const botH = Math.max(60, availH - topH);

      // Visible integer range centered around frontier N
      const basePast = 22;
      const baseFuture = opts.horizon;
      const totalSpan = Math.max(18, Math.round((basePast + baseFuture) / cam.zoom));
      const pastCount = Math.max(6, Math.round(totalSpan * 0.36));
      const futureCount = Math.max(10, totalSpan - pastCount);

      const xMin = Math.max(1, Math.round(frontier - pastCount + cam.panCols));
      const xMax = Math.min(PrimeMath.MAX_LIMIT - 2, xMin + totalSpan);
      const colSpan = Math.max(1, xMax - xMin);

      // Run prediction engine strictly using known primes <= frontier
      const predHorizon = Math.max(opts.horizon, xMax - frontier + 4, 24);
      const maxWavePrime = opts.waveCutoffMode === 'custom' ? opts.customWaveMax : null;
      const pred = PrimeMath.predictNextPrime(frontier, {
        horizon: predHorizon,
        maxWavePrime,
      });

      const activePrimes = pred.activePrimes;
      // Show up to 24 prime wave rows clearly in top grid (always include smallest primes)
      const maxVisibleRows = Math.max(6, Math.min(activePrimes.length, Math.floor(topH / 17)));
      const visiblePrimes = activePrimes.slice(0, maxVisibleRows);
      const hiddenWaveCount = Math.max(0, activePrimes.length - visiblePrimes.length);

      const colToX = (val) => padLeft + ((val - xMin) / colSpan) * plotW;
      const xToCol = (sx) => xMin + ((sx - padLeft) / plotW) * colSpan;
      const colW = plotW / colSpan;

      lastLayout = {
        padLeft,
        padTop,
        plotW,
        topH,
        botTop,
        botH,
        xMin,
        xMax,
        colSpan,
        frontier,
        pred,
        visiblePrimes,
        colToX,
        xToCol,
      };

      // Background
      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, width, height);

      // Subtle forecast zone tint (x > frontier) across both panels
      const frontierX = colToX(frontier + 0.5);
      ctx.save();
      if (frontierX < padLeft + plotW) {
        const fxStart = Math.max(padLeft, frontierX);
        ctx.fillStyle = theme.isDark ? 'rgba(56, 189, 248, 0.055)' : 'rgba(2, 132, 199, 0.055)';
        ctx.fillRect(fxStart, padTop, padLeft + plotW - fxStart, topH);
        ctx.fillRect(fxStart, botTop, padLeft + plotW - fxStart, botH);
      }
      ctx.restore();

      // Build quick lookup for candidate predictions in forecast zone
      const candMap = new Map();
      for (const c of pred.candidates) candMap.set(c.n, c);

      // =========================================================================
      // 1. TOP PANEL: PERIODIC PRIME-FACTOR WAVE GRID
      // =========================================================================
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, plotW, topH);
      ctx.clip();

      // Vertical column guides + Highlight Open Zero-Hit Corridors in Forecast Zone!
      const nextPredN = pred.nextPredicted ? pred.nextPredicted.n : null;

      for (let n = Math.ceil(xMin); n <= Math.floor(xMax); n++) {
        const sx = colToX(n);

        // Highlight open prime corridors in forecast zone
        if (n > frontier) {
          const cand = candMap.get(n);
          if (cand && cand.isPredictedPrime) {
            const isFirst = n === nextPredN;
            const beamW = Math.max(8, colW * 0.82);
            if (cand.isFalsePositive) {
              // False gap (user intentionally limited wave cutoff!)
              ctx.fillStyle = theme.isDark ? 'rgba(248, 113, 113, 0.22)' : 'rgba(220, 38, 38, 0.16)';
              ctx.fillRect(sx - beamW / 2, padTop, beamW, topH);
              ctx.strokeStyle = theme.isDark ? '#f87171' : '#dc2626';
              ctx.lineWidth = isFirst ? 2 : 1.2;
              ctx.setLineDash([4, 3]);
              ctx.beginPath();
              ctx.moveTo(sx, padTop);
              ctx.lineTo(sx, padTop + topH);
              ctx.stroke();
              ctx.setLineDash([]);
            } else {
              // True predicted prime corridor!
              const grad = ctx.createLinearGradient(0, padTop, 0, padTop + topH);
              if (isFirst) {
                grad.addColorStop(0, theme.isDark ? 'rgba(251, 191, 36, 0.34)' : 'rgba(217, 119, 6, 0.26)');
                grad.addColorStop(1, theme.isDark ? 'rgba(251, 191, 36, 0.10)' : 'rgba(217, 119, 6, 0.08)');
              } else {
                grad.addColorStop(0, theme.isDark ? 'rgba(52, 211, 153, 0.20)' : 'rgba(5, 150, 105, 0.16)');
                grad.addColorStop(1, theme.isDark ? 'rgba(52, 211, 153, 0.05)' : 'rgba(5, 150, 105, 0.04)');
              }
              ctx.fillStyle = grad;
              ctx.fillRect(sx - beamW / 2, padTop, beamW, topH);

              ctx.strokeStyle = isFirst
                ? theme.isDark ? '#fbbf24' : '#d97706'
                : theme.isDark ? 'rgba(52, 211, 153, 0.7)' : 'rgba(5, 150, 105, 0.6)';
              ctx.lineWidth = isFirst ? 2.2 : 1.2;
              ctx.beginPath();
              ctx.moveTo(sx, padTop);
              ctx.lineTo(sx, padTop + topH);
              ctx.stroke();
            }
          }
        } else {
          // Known primes in past region get subtle gold vertical hairline
          const info = PrimeMath.getInfo(n);
          if (info && info.isPrime) {
            ctx.strokeStyle = theme.isDark ? 'rgba(251, 191, 36, 0.18)' : 'rgba(217, 119, 6, 0.18)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(sx, padTop);
            ctx.lineTo(sx, padTop + topH);
            ctx.stroke();
          }
        }
      }

      // Draw each prime wave row (horizontal baseline, periodic hop arcs, and factor strike dots)
      const rowCount = Math.max(1, visiblePrimes.length);
      const rowH = topH / rowCount;

      for (let r = 0; r < visiblePrimes.length; r++) {
        const p = visiblePrimes[r];
        const ry = padTop + (r + 0.5) * rowH;
        const col = PrimeMath.getPrimeColor(p, theme.isDark);

        // Faint horizontal track
        ctx.strokeStyle = theme.gridLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, ry);
        ctx.lineTo(padLeft + plotW, ry);
        ctx.stroke();

        // First multiple >= xMin - p
        const firstK = Math.max(1, Math.floor((xMin - p) / p));
        const lastK = Math.ceil((xMax + p) / p);

        // Periodic hop arcs (visualize the repeating rhythm of period p!)
        if (opts.showArcs) {
          const arcAmp = Math.min(rowH * 0.42, Math.max(5, Math.min(18, colW * p * 0.22)));
          for (let k = firstK; k < lastK; k++) {
            const m1 = k * p;
            const m2 = (k + 1) * p;
            if (m2 < xMin - 1 || m1 > xMax + 1) continue;
            const x1 = colToX(m1);
            const x2 = colToX(m2);
            const isForecastHop = m2 > frontier;

            ctx.save();
            ctx.strokeStyle = col;
            ctx.lineWidth = isForecastHop ? 1.4 : 1.15;
            ctx.globalAlpha = isForecastHop ? 0.55 : 0.34;
            if (isForecastHop) ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(x1, ry);
            ctx.quadraticCurveTo((x1 + x2) * 0.5, ry - arcAmp, x2, ry);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Factor strike dots on multiples of p
        const dotR = Math.max(2.6, Math.min(5.2, rowH * 0.26, colW * 0.32));
        for (let k = firstK; k <= lastK; k++) {
          const m = k * p;
          if (m < xMin || m > xMax) continue;
          const sx = colToX(m);
          const isForecast = m > frontier;
          const isSelfPrime = m === p;

          ctx.save();
          if (isForecast) {
            // Projected wave strike eliminating composite m!
            ctx.fillStyle = col;
            ctx.globalAlpha = 0.92;
            ctx.beginPath();
            ctx.arc(sx, ry, dotR, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = theme.canvasBg;
            ctx.lineWidth = 1.2;
            ctx.stroke();
          } else {
            ctx.fillStyle = col;
            ctx.globalAlpha = isSelfPrime ? 1 : 0.72;
            ctx.beginPath();
            ctx.arc(sx, ry, isSelfPrime ? dotR + 1.2 : dotR * 0.9, 0, Math.PI * 2);
            ctx.fill();
            if (isSelfPrime) {
              ctx.strokeStyle = theme.textPrimary;
              ctx.lineWidth = 1.3;
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }

      // Highlight hovered / selected column inside top panel
      const focusCols = [];
      if (state.selectedN >= xMin && state.selectedN <= xMax) {
        focusCols.push({ n: state.selectedN, isSelected: true });
      }
      if (state.hoveredN >= xMin && state.hoveredN <= xMax && state.hoveredN !== state.selectedN) {
        focusCols.push({ n: state.hoveredN, isSelected: false });
      }
      for (const fc of focusCols) {
        const sx = colToX(fc.n);
        ctx.save();
        ctx.strokeStyle = fc.isSelected ? theme.accent : theme.hoverRing;
        ctx.lineWidth = fc.isSelected ? 1.8 : 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, padTop);
        ctx.lineTo(sx, padTop + topH);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore(); // end top panel clip

      // =========================================================================
      // 2. BOTTOM PANEL: PRIME-FACTOR INTERFERENCE WAVE / HIT COUNT
      // =========================================================================
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, botTop, plotW, botH);
      ctx.clip();

      // Zero baseline
      const zeroY = botTop + botH - 8;
      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, zeroY);
      ctx.lineTo(padLeft + plotW, zeroY);
      ctx.stroke();

      if (opts.signalMode === 'hits') {
        // Exact active-wave hit count bars (0 = prime!)
        let maxHits = 3;
        const hitCounts = [];
        for (let n = Math.ceil(xMin); n <= Math.floor(xMax); n++) {
          let hits = 0;
          for (let i = 0; i < activePrimes.length; i++) {
            const p = activePrimes[i];
            if (n > p && n % p === 0) hits++;
          }
          if (hits > maxHits) maxHits = hits;
          hitCounts.push({ n, hits });
        }

        const barW = Math.max(2, colW * 0.62);
        for (const item of hitCounts) {
          const sx = colToX(item.n);
          const isForecast = item.n > frontier;
          if (item.hits === 0 && item.n >= 2) {
            // Zero-hit prime marker right on the floor!
            const isFirstNext = item.n === nextPredN;
            ctx.fillStyle = isFirstNext
              ? theme.isDark ? '#fbbf24' : '#d97706'
              : isForecast
                ? theme.isDark ? '#34d399' : '#059669'
                : theme.accent;
            ctx.beginPath();
            ctx.arc(sx, zeroY - 2, isFirstNext ? 5.5 : 3.8, 0, Math.PI * 2);
            ctx.fill();
          } else if (item.hits > 0) {
            const h = (item.hits / maxHits) * (botH - 22);
            ctx.fillStyle = isForecast
              ? theme.isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(71, 85, 105, 0.38)'
              : theme.isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.30)';
            ctx.fillRect(sx - barW / 2, zeroY - h, barW, h);
          }
        }
      } else {
        // Continuous Smooth Interference Superposition Curve I(x)
        const samples = Math.min(900, Math.max(200, Math.floor(plotW * 1.4)));
        const pts = new Array(samples + 1);
        let maxVal = 1.2;
        for (let s = 0; s <= samples; s++) {
          const xv = xMin + (colSpan * s) / samples;
          const v = PrimeMath.evaluateInterference(xv, activePrimes);
          if (v > maxVal) maxVal = v;
          pts[s] = { sx: padLeft + (plotW * s) / samples, v };
        }

        // Filled curve area
        ctx.beginPath();
        ctx.moveTo(padLeft, zeroY);
        for (let s = 0; s <= samples; s++) {
          const sy = zeroY - (pts[s].v / maxVal) * (botH - 20);
          ctx.lineTo(pts[s].sx, sy);
        }
        ctx.lineTo(padLeft + plotW, zeroY);
        ctx.closePath();
        const fillGrad = ctx.createLinearGradient(0, botTop, 0, zeroY);
        fillGrad.addColorStop(0, theme.isDark ? 'rgba(56, 189, 248, 0.34)' : 'rgba(2, 132, 199, 0.26)');
        fillGrad.addColorStop(1, theme.isDark ? 'rgba(56, 189, 248, 0.02)' : 'rgba(2, 132, 199, 0.02)');
        ctx.fillStyle = fillGrad;
        ctx.fill();

        // Crisp stroke
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let s = 0; s <= samples; s++) {
          const sy = zeroY - (pts[s].v / maxVal) * (botH - 20);
          if (s === 0) ctx.moveTo(pts[s].sx, sy);
          else ctx.lineTo(pts[s].sx, sy);
        }
        ctx.stroke();

        // Mark zero-valley predicted primes along the baseline
        for (const cand of pred.candidates) {
          if (!cand.isPredictedPrime || cand.n < xMin || cand.n > xMax) continue;
          const sx = colToX(cand.n);
          const isFirst = cand.n === nextPredN;
          ctx.fillStyle = cand.isFalsePositive
            ? theme.isDark ? '#f87171' : '#dc2626'
            : isFirst
              ? theme.isDark ? '#fbbf24' : '#d97706'
              : theme.isDark ? '#34d399' : '#059669';
          ctx.beginPath();
          ctx.arc(sx, zeroY - 1, isFirst ? 5.5 : 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = theme.canvasBg;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }

      // PNT Statistical Expectation Marker (lastPrime + ln(lastPrime))
      if (pred.pntEstimate >= xMin && pred.pntEstimate <= xMax) {
        const px = colToX(pred.pntEstimate);
        ctx.save();
        ctx.strokeStyle = theme.isDark ? '#c084fc' : '#9333ea';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(px, botTop + 14);
        ctx.lineTo(px, zeroY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = theme.isDark ? '#c084fc' : '#9333ea';
        ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(`PNT ≈ ${pred.pntEstimate.toFixed(1)}`, px, botTop + 2);
        ctx.restore();
      }

      ctx.restore(); // end bottom panel clip

      // =========================================================================
      // 3. FRONTIER LINE, BANNERS, AXES & LABELS (UNCLIPPED)
      // =========================================================================

      // Frontier divider line across both panels
      if (frontierX >= padLeft && frontierX <= padLeft + plotW) {
        ctx.save();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(frontierX, padTop - 8);
        ctx.lineTo(frontierX, padTop + topH);
        ctx.moveTo(frontierX, botTop);
        ctx.lineTo(frontierX, botTop + botH);
        ctx.stroke();
        ctx.setLineDash([]);

        // Frontier label pill
        ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        const fText = `KNOWN ≤ ${frontier}  │  FORECAST →`;
        const tw = ctx.measureText(fText).width;
        const bx = Math.max(padLeft + 4, Math.min(padLeft + plotW - tw - 16, frontierX - tw * 0.48));
        ctx.fillStyle = theme.canvasBg;
        ctx.fillRect(bx - 4, 8, tw + 12, 20);
        ctx.fillStyle = theme.accent;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(fText, bx + 2, 18);
        ctx.restore();
      }

      // Beacon banners above predicted primes in forecast zone!
      for (const cand of pred.candidates) {
        if (!cand.isPredictedPrime || cand.n < xMin || cand.n > xMax) continue;
        const sx = colToX(cand.n);
        const isFirst = cand.n === nextPredN;
        if (!isFirst && colW < 8) continue;

        ctx.save();
        ctx.font = isFirst
          ? '700 12px ui-monospace, SFMono-Regular, Menlo, monospace'
          : '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        const label = cand.isFalsePositive
          ? `⚠ ${cand.n} (false gap)`
          : isFirst
            ? `★ NEXT PRIME: ${cand.n}`
            : `${cand.n}`;
        const tw = ctx.measureText(label).width;
        const bw = tw + 14;
        const bh = isFirst ? 22 : 18;
        const bx = Math.max(padLeft, Math.min(padLeft + plotW - bw, sx - bw / 2));
        const by = padTop - bh - 4;

        ctx.fillStyle = cand.isFalsePositive
          ? theme.isDark ? '#dc2626' : '#dc2626'
          : isFirst
            ? theme.isDark ? '#f59e0b' : '#d97706'
            : theme.isDark ? 'rgba(16, 185, 129, 0.25)' : 'rgba(5, 150, 105, 0.16)';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 5) : ctx.rect(bx, by, bw, bh);
        ctx.fill();

        ctx.fillStyle = cand.isFalsePositive || isFirst
          ? '#0b101b'
          : theme.isDark ? '#6ee7b7' : '#047857';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + bw / 2, by + bh / 2);
        ctx.restore();
      }

      // Panel frames
      ctx.strokeStyle = theme.axisLine;
      ctx.lineWidth = 1;
      ctx.strokeRect(padLeft, padTop, plotW, topH);
      ctx.strokeRect(padLeft, botTop, plotW, botH);

      // Left Y-axis prime wave labels
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (let r = 0; r < visiblePrimes.length; r++) {
        const p = visiblePrimes[r];
        const ry = padTop + (r + 0.5) * rowH;
        ctx.fillStyle = PrimeMath.getPrimeColor(p, theme.isDark);
        ctx.fillText(`×${p}`, padLeft - 10, ry);
      }
      if (hiddenWaveCount > 0) {
        ctx.fillStyle = theme.textMuted;
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(`+${hiddenWaveCount} more`, padLeft - 6, padTop + topH + 11);
      }

      // Panel captions
      ctx.fillStyle = theme.textSecondary;
      ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(
        `Periodic Prime-Factor Waves (${activePrimes.length} active primes ≤ ${pred.waveLimit})`,
        padLeft + 6,
        padTop - 4
      );
      ctx.fillText(
        opts.signalMode === 'hits'
          ? 'Wave Hit Count per Integer (0 = untouched prime!)'
          : 'Composite Interference Signal I(x)  —  peaks = composites, 0-valleys = primes',
        padLeft + 6,
        botTop - 5
      );

      // Bottom X-axis integer ticks
      const tickStep = colSpan <= 32 ? 2 : colSpan <= 70 ? 5 : colSpan <= 140 ? 10 : 20;
      const firstTick = Math.ceil(xMin / tickStep) * tickStep;
      ctx.fillStyle = theme.textMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let t = firstTick; t <= xMax; t += tickStep) {
        const sx = colToX(t);
        ctx.fillText(String(t), sx, botTop + botH + 7);
      }

      ctx.fillStyle = theme.textSecondary;
      ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Integer  n', padLeft + plotW / 2, height - 4);
    }

    function hitTest(mx, my) {
      if (!lastLayout) return null;
      const { padLeft, padTop, plotW, topH, botTop, botH, xMin, xMax, frontier, pred, xToCol, colToX } = lastLayout;
      const inTop = my >= padTop && my <= padTop + topH;
      const inBot = my >= botTop && my <= botTop + botH;
      if (mx < padLeft || mx > padLeft + plotW || (!inTop && !inBot)) return null;

      const n = Math.round(xToCol(mx));
      if (n < xMin || n > xMax || n < 1) return null;

      let predStatus = null;
      if (n > frontier) {
        const cand = pred.candidates.find((c) => c.n === n);
        if (cand) {
          if (cand.isPredictedPrime) {
            predStatus = cand.isFalsePositive
              ? `0 active hits (FALSE GAP — real factor ${PrimeMath.getInfo(n).spf})`
              : '0 wave hits → PREDICTED PRIME!';
          } else {
            predStatus = `eliminated by wave${cand.hits.length > 1 ? 's' : ''}: ${cand.hits.slice(0, 4).join(', ')}${cand.hits.length > 4 ? '…' : ''}`;
          }
        }
      }

      return {
        n,
        x: colToX(n),
        y: my,
        predStatus,
      };
    }

    function onPointerDown(mx, my) {
      isDragging = true;
      didDrag = false;
      dragStart = { mx, my, panCols: cam.panCols };
    }

    function onPointerMove(mx, my) {
      if (!isDragging || !lastLayout) return false;
      const dx = mx - dragStart.mx;
      if (Math.abs(dx) > 3) didDrag = true;
      const colsPerPx = lastLayout.colSpan / lastLayout.plotW;
      cam.panCols = dragStart.panCols - dx * colsPerPx;
      return true;
    }

    function onPointerUp() {
      const wasDrag = didDrag;
      isDragging = false;
      didDrag = false;
      return wasDrag;
    }

    function onWheel(deltaY) {
      const factor = deltaY < 0 ? 1.15 : 1 / 1.15;
      zoomBy(factor);
    }

    function getCamera() {
      return { panCols: cam.panCols, zoom: cam.zoom };
    }

    function setCamera(next) {
      if (next.panCols != null) cam.panCols = next.panCols;
      if (next.zoom != null) cam.zoom = next.zoom;
    }

    return {
      id: 'predictor',
      opts,
      render,
      hitTest,
      getPrediction,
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
