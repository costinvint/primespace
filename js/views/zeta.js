/**
 * View 5: Riemann Zeta Harmonics
 * Visualizes Riemann's Explicit Formula:
 *   Top:    Chebyshev staircase ψ(x) vs K-zero reconstruction ψ_K(x) (or error ψ(x) - x with ±√x RH envelope)
 *   Bottom: Zeta-zero prime impulse spectrum S_K(x) = -(1/√K) ∑ cos(γ_k ln x), spiking at every prime power
 *   Inset:  Critical strip (Re(s) = 1/2) showing the active K non-trivial zeros
 */
window.ZetaView = (() => {
  'use strict';

  function create() {
    const cam = {
      zoom: 1,
      panX: 0, // shift in x-units
    };

    const opts = {
      numZeros: 35,          // 0..100
      topMode: 'staircase',  // 'staircase' (ψ(x)) | 'error' (ψ(x) - x)
      showCriticalLine: true,
      showPrimeMarkers: true,
      showForecast: true,
    };

    let lastLayout = null;
    let isDragging = false;
    let dragStart = null;
    let didDrag = false;

    function resetCamera() {
      cam.zoom = 1;
      cam.panX = 0;
    }

    function zoomBy(factor) {
      cam.zoom = Math.max(0.4, Math.min(18, cam.zoom * factor));
    }

    function pickTicks(minVal, maxVal, targetCount) {
      const range = maxVal - minVal;
      if (range <= 0) return [Math.round(minVal)];
      const rough = range / Math.max(1, targetCount);
      const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
      const norm = rough / pow10;
      let step = pow10;
      if (norm >= 7.5) step = 10 * pow10;
      else if (norm >= 3.5) step = 5 * pow10;
      else if (norm >= 1.5) step = 2 * pow10;
      const start = Math.ceil(minVal / step) * step;
      const out = [];
      for (let v = start; v <= maxVal + step * 0.001; v += step) out.push(v);
      return out;
    }

    function render(ctx, width, height, state, theme) {
      const padLeft = 62;
      const padRight = 24;
      const padTop = 36;
      const padBottom = 42;
      const splitGap = 32;

      const plotW = Math.max(120, width - padLeft - padRight);
      const availH = Math.max(160, height - padTop - padBottom - splitGap);
      const topH = Math.floor(availH * 0.61);
      const botTop = padTop + topH + splitGap;
      const botH = Math.max(64, availH - topH);

      const frontier = state.maxN;
      const pred = opts.showForecast
        ? PrimeMath.predictNextPrime(frontier, { horizon: Math.max(24, Math.min(60, Math.round(frontier * 0.16))) })
        : null;
      const nextP = pred && pred.nextPredicted ? pred.nextPredicted.n : null;

      // Default domain: [1, maxDisplay] comfortably covering frontier + next prime
      const baseMaxX = nextP ? Math.max(frontier + 6, nextP + Math.max(4, Math.round(frontier * 0.04))) : frontier;
      const spanX = Math.max(12, (baseMaxX - 1) / cam.zoom);
      let xMin = Math.max(1, 1 + cam.panX);
      let xMax = Math.min(PrimeMath.MAX_LIMIT - 2, xMin + spanX);
      if (xMax - xMin < 10) xMin = Math.max(1, xMax - 10);

      const xToScreen = (x) => padLeft + ((x - xMin) / (xMax - xMin)) * plotW;
      const screenToX = (sx) => xMin + ((sx - padLeft) / plotW) * (xMax - xMin);

      const K = Math.max(0, Math.min(PrimeMath.ZETA_ZEROS.length, opts.numZeros));

      // Background
      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, width, height);

      // Forecast zone tint past frontier N
      const frontierX = xToScreen(frontier);
      if (opts.showForecast && frontierX < padLeft + plotW && frontierX > padLeft) {
        ctx.fillStyle = theme.isDark ? 'rgba(56, 189, 248, 0.055)' : 'rgba(2, 132, 199, 0.055)';
        ctx.fillRect(frontierX, padTop, padLeft + plotW - frontierX, topH);
        ctx.fillRect(frontierX, botTop, padLeft + plotW - frontierX, botH);
      }

      // Sample continuous curves along plotW
      const samples = Math.min(720, Math.max(240, Math.floor(plotW * 1.1)));
      const xs = new Float64Array(samples + 1);
      const psiApprox = new Float64Array(samples + 1);
      const impulse = new Float64Array(samples + 1);

      let topMin = opts.topMode === 'error' ? -Math.sqrt(xMax) * 1.25 : 0;
      let topMax = opts.topMode === 'error' ? Math.sqrt(xMax) * 1.25 : xMax * 1.05;
      let impMin = -1.2;
      let impMax = 2.0;

      for (let i = 0; i <= samples; i++) {
        const xv = xMin + ((xMax - xMin) * i) / samples;
        xs[i] = xv;
        const approx = PrimeMath.evalPsiExplicit(xv, K);
        const topVal = opts.topMode === 'error' ? approx - xv : approx;
        psiApprox[i] = topVal;
        if (topVal < topMin) topMin = topVal;
        if (topVal > topMax) topMax = topVal;

        const imp = K > 0 ? PrimeMath.evalZetaImpulse(xv, K) : 0;
        impulse[i] = imp;
        if (imp < impMin) impMin = imp;
        if (imp > impMax) impMax = imp;
      }

      // Include true psi(x) in Y-range calculation
      const nStart = Math.max(1, Math.floor(xMin));
      const nEnd = Math.min(PrimeMath.MAX_LIMIT, Math.ceil(xMax));
      for (let n = nStart; n <= nEnd; n++) {
        const trueV = opts.topMode === 'error' ? PrimeMath.getChebyshevPsi(n) - n : PrimeMath.getChebyshevPsi(n);
        if (trueV < topMin) topMin = trueV;
        if (trueV > topMax) topMax = trueV;
      }

      const topPad = (topMax - topMin) * 0.08 || 1;
      if (opts.topMode === 'staircase') topMin = Math.max(0, topMin - topPad * 0.3);
      else topMin -= topPad;
      topMax += topPad;

      const impPad = (impMax - impMin) * 0.1 || 0.5;
      impMin -= impPad * 0.5;
      impMax += impPad;

      const topValToY = (v) => padTop + topH - ((v - topMin) / (topMax - topMin)) * topH;
      const botValToY = (v) => botTop + botH - ((v - impMin) / (impMax - impMin)) * botH;

      lastLayout = {
        padLeft,
        padTop,
        plotW,
        topH,
        botTop,
        botH,
        xMin,
        xMax,
        K,
        xToScreen,
        screenToX,
      };

      // =========================================================================
      // 1. TOP PANEL: CHEBYSHEV STAIRCASE ψ(x) vs RIEMANN K-ZERO WAVE ψ_K(x)
      // =========================================================================
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, padTop, plotW, topH);
      ctx.clip();

      // Grid lines
      const xTicks = pickTicks(xMin, xMax, Math.floor(plotW / 90));
      const topYTicks = pickTicks(topMin, topMax, Math.floor(topH / 55));

      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const tx of xTicks) {
        const sx = xToScreen(tx);
        ctx.moveTo(sx, padTop);
        ctx.lineTo(sx, padTop + topH);
      }
      for (const ty of topYTicks) {
        const sy = topValToY(ty);
        ctx.moveTo(padLeft, sy);
        ctx.lineTo(padLeft + plotW, sy);
      }
      ctx.stroke();

      // Reference curve: y = x (PNT smooth line) OR RH envelope ±√x in error mode
      if (opts.topMode === 'staircase') {
        ctx.save();
        ctx.strokeStyle = theme.rayLine;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(xToScreen(xMin), topValToY(xMin));
        ctx.lineTo(xToScreen(xMax), topValToY(xMax));
        ctx.stroke();
        ctx.restore();
      } else {
        // Zero centerline + Riemann Hypothesis ±√x envelope
        const zeroY = topValToY(0);
        ctx.strokeStyle = theme.axisLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, zeroY);
        ctx.lineTo(padLeft + plotW, zeroY);
        ctx.stroke();

        // Shaded ±√x RH envelope
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const sx = xToScreen(xs[i]);
          const sy = topValToY(Math.sqrt(xs[i]));
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        for (let i = samples; i >= 0; i--) {
          const sx = xToScreen(xs[i]);
          const sy = topValToY(-Math.sqrt(xs[i]));
          ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fillStyle = theme.isDark ? 'rgba(167, 139, 250, 0.08)' : 'rgba(124, 58, 237, 0.07)';
        ctx.fill();

        ctx.strokeStyle = theme.isDark ? 'rgba(167, 139, 250, 0.45)' : 'rgba(124, 58, 237, 0.40)';
        ctx.lineWidth = 1.1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const sx = xToScreen(xs[i]);
          const sy = topValToY(Math.sqrt(xs[i]));
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const sx = xToScreen(xs[i]);
          const sy = topValToY(-Math.sqrt(xs[i]));
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Draw exact Chebyshev staircase ψ(x) (or ψ(x) - x sawtooth)
      ctx.save();
      ctx.strokeStyle = theme.isDark ? 'rgba(241, 245, 249, 0.62)' : 'rgba(15, 23, 42, 0.56)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let started = false;
      for (let n = nStart; n <= nEnd; n++) {
        const sxL = xToScreen(n);
        const sxR = xToScreen(n + 1);
        const psiCur = PrimeMath.getChebyshevPsi(n);
        const psiPrev = n > 1 ? PrimeMath.getChebyshevPsi(n - 1) : 0;

        if (opts.topMode === 'staircase') {
          const yPrev = topValToY(psiPrev);
          const yCur = topValToY(psiCur);
          if (!started) {
            ctx.moveTo(sxL, yCur);
            started = true;
          } else {
            ctx.lineTo(sxL, yPrev);
            ctx.lineTo(sxL, yCur);
          }
          ctx.lineTo(Math.min(padLeft + plotW, sxR), yCur);
        } else {
          // ψ(x) - x slopes down by -1 between integers and jumps up by ln(p) at prime powers
          const yBefore = topValToY(psiPrev - n);
          const yAfter = topValToY(psiCur - n);
          const yEnd = topValToY(psiCur - (n + 1));
          if (!started) {
            ctx.moveTo(sxL, yAfter);
            started = true;
          } else {
            ctx.lineTo(sxL, yBefore);
            ctx.lineTo(sxL, yAfter);
          }
          ctx.lineTo(sxR, yEnd);
        }
      }
      ctx.stroke();
      ctx.restore();

      // Draw glowing Riemann Explicit Formula curve ψ_K(x)!
      ctx.save();
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const sx = xToScreen(xs[i]);
        const sy = topValToY(psiApprox[i]);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();

      // Next prime forecast beacon in top panel
      if (opts.showForecast && nextP && nextP >= xMin && nextP <= xMax) {
        const nx = xToScreen(nextP);
        const gold = theme.isDark ? '#fbbf24' : '#d97706';
        ctx.save();
        ctx.strokeStyle = gold;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(nx, padTop);
        ctx.lineTo(nx, padTop + topH);
        ctx.stroke();
        ctx.setLineDash([]);

        const ny = topValToY(
          opts.topMode === 'error'
            ? PrimeMath.evalPsiExplicit(nextP, K) - nextP
            : PrimeMath.evalPsiExplicit(nextP, K)
        );
        ctx.fillStyle = gold;
        ctx.beginPath();
        ctx.arc(nx, ny, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = theme.canvasBg;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // Highlight selected / hovered vertical cursor
      const focusList = [];
      if (state.selectedN >= xMin && state.selectedN <= xMax) focusList.push({ n: state.selectedN, sel: true });
      if (state.hoveredN >= xMin && state.hoveredN <= xMax && state.hoveredN !== state.selectedN) {
        focusList.push({ n: state.hoveredN, sel: false });
      }
      for (const f of focusList) {
        const sx = xToScreen(f.n);
        ctx.save();
        ctx.strokeStyle = f.sel ? theme.accent : theme.hoverRing;
        ctx.lineWidth = f.sel ? 1.5 : 1.1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, padTop);
        ctx.lineTo(sx, padTop + topH);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore(); // end top clip

      // =========================================================================
      // 2. BOTTOM PANEL: ZETA-ZERO PRIME IMPULSE SPECTRUM S_K(x)
      // =========================================================================
      ctx.save();
      ctx.beginPath();
      ctx.rect(padLeft, botTop, plotW, botH);
      ctx.clip();

      const botZeroY = botValToY(0);
      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const tx of xTicks) {
        const sx = xToScreen(tx);
        ctx.moveTo(sx, botTop);
        ctx.lineTo(sx, botTop + botH);
      }
      ctx.stroke();

      ctx.strokeStyle = theme.axisLine;
      ctx.beginPath();
      ctx.moveTo(padLeft, botZeroY);
      ctx.lineTo(padLeft + plotW, botZeroY);
      ctx.stroke();

      // Subtle vertical ticks for every prime & prime power so user sees spikes align dead-on!
      if (opts.showPrimeMarkers && xMax - xMin <= 500) {
        const gold = theme.isDark ? 'rgba(251, 191, 36, 0.34)' : 'rgba(217, 119, 6, 0.30)';
        const rose = theme.isDark ? 'rgba(244, 114, 182, 0.25)' : 'rgba(219, 39, 119, 0.24)';
        for (let n = Math.max(2, nStart); n <= nEnd; n++) {
          const info = PrimeMath.getInfo(n);
          if (!info || !info.isPrimePower) continue;
          const sx = xToScreen(n);
          ctx.strokeStyle = info.isPrime ? gold : rose;
          ctx.lineWidth = info.isPrime ? 1.2 : 1;
          ctx.beginPath();
          ctx.moveTo(sx, botTop);
          ctx.lineTo(sx, botTop + botH);
          ctx.stroke();
        }
      }

      // Filled positive spectral area
      if (K > 0) {
        ctx.beginPath();
        ctx.moveTo(padLeft, botZeroY);
        for (let i = 0; i <= samples; i++) {
          const sx = xToScreen(xs[i]);
          const sy = botValToY(Math.max(0, impulse[i]));
          ctx.lineTo(sx, sy);
        }
        ctx.lineTo(padLeft + plotW, botZeroY);
        ctx.closePath();
        const grad = ctx.createLinearGradient(0, botTop, 0, botZeroY);
        grad.addColorStop(0, theme.isDark ? 'rgba(251, 191, 36, 0.42)' : 'rgba(217, 119, 6, 0.34)');
        grad.addColorStop(1, theme.isDark ? 'rgba(251, 191, 36, 0.02)' : 'rgba(217, 119, 6, 0.02)');
        ctx.fillStyle = grad;
        ctx.fill();

        // Spectral curve stroke
        ctx.strokeStyle = theme.isDark ? '#fbbf24' : '#d97706';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= samples; i++) {
          const sx = xToScreen(xs[i]);
          const sy = botValToY(impulse[i]);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        // Prime dots pinned to their spectral spikes
        if (opts.showPrimeMarkers && xMax - xMin <= 220) {
          for (let n = Math.max(2, nStart); n <= nEnd; n++) {
            const info = PrimeMath.getInfo(n);
            if (!info || !info.isPrime) continue;
            const sx = xToScreen(n);
            const sy = botValToY(PrimeMath.evalZetaImpulse(n, K));
            const isNext = n === nextP;
            ctx.fillStyle = isNext
              ? theme.isDark ? '#34d399' : '#059669'
              : theme.isDark ? '#fbbf24' : '#d97706';
            ctx.beginPath();
            ctx.arc(sx, sy, isNext ? 5 : 2.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Focus cursor in bottom panel
      for (const f of focusList) {
        const sx = xToScreen(f.n);
        ctx.save();
        ctx.strokeStyle = f.sel ? theme.accent : theme.hoverRing;
        ctx.lineWidth = f.sel ? 1.5 : 1.1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, botTop);
        ctx.lineTo(sx, botTop + botH);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore(); // end bottom clip

      // =========================================================================
      // 3. CRITICAL LINE INSET (Re(s) = 1/2) SHOWING ACTIVE ZETA ZEROS
      // =========================================================================
      if (opts.showCriticalLine && plotW >= 360 && topH >= 150) {
        const insetW = 92;
        const insetH = Math.min(185, topH - 22);
        const ix = padLeft + plotW - insetW - 12;
        const iy = padTop + 10;

        ctx.save();
        ctx.fillStyle = theme.isDark ? 'rgba(11, 16, 27, 0.88)' : 'rgba(250, 249, 245, 0.90)';
        ctx.strokeStyle = theme.axisLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(ix, iy, insetW, insetH, 6) : ctx.rect(ix, iy, insetW, insetH);
        ctx.fill();
        ctx.stroke();

        // Critical strip 0 <= Re(s) <= 1
        const stripPadX = 14;
        const stripTop = iy + 22;
        const stripBot = iy + insetH - 14;
        const stripH = stripBot - stripTop;
        const midX = ix + insetW * 0.5;

        ctx.fillStyle = theme.isDark ? 'rgba(56, 189, 248, 0.08)' : 'rgba(2, 132, 199, 0.08)';
        ctx.fillRect(ix + stripPadX, stripTop, insetW - stripPadX * 2, stripH);

        // Critical line Re(s) = 1/2
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 2]);
        ctx.beginPath();
        ctx.moveTo(midX, stripTop);
        ctx.lineTo(midX, stripBot);
        ctx.stroke();
        ctx.setLineDash([]);

        // Plot all 100 zeros, lighting up active 1..K
        const maxGamma = PrimeMath.ZETA_ZEROS[PrimeMath.ZETA_ZEROS.length - 1];
        for (let i = 0; i < PrimeMath.ZETA_ZEROS.length; i++) {
          const g = PrimeMath.ZETA_ZEROS[i];
          const zy = stripBot - (g / maxGamma) * stripH;
          const active = i < K;
          ctx.fillStyle = active
            ? theme.isDark ? '#fbbf24' : '#d97706'
            : theme.isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(100, 116, 139, 0.28)';
          ctx.beginPath();
          ctx.arc(midX, zy, active ? 2.4 : 1.4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = theme.textSecondary;
        ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(`Re(s)=½`, midX, iy + 5);
        ctx.fillStyle = theme.textMuted;
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${K}/100 zeros`, midX, iy + insetH - 2);
        ctx.restore();
      }

      // =========================================================================
      // 4. FRONTIER LINE, FRAMES, TICKS & CAPTIONS
      // =========================================================================
      if (opts.showForecast && frontierX >= padLeft && frontierX <= padLeft + plotW) {
        ctx.save();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(frontierX, padTop);
        ctx.lineTo(frontierX, padTop + topH);
        ctx.moveTo(frontierX, botTop);
        ctx.lineTo(frontierX, botTop + botH);
        ctx.stroke();
        ctx.restore();
      }

      // Next-prime badge at top
      if (opts.showForecast && nextP && nextP >= xMin && nextP <= xMax) {
        const nx = xToScreen(nextP);
        ctx.save();
        ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        const lbl = `★ Next Prime: ${nextP}`;
        const tw = ctx.measureText(lbl).width;
        const bx = Math.max(padLeft, Math.min(padLeft + plotW - tw - 12, nx - (tw + 12) / 2));
        ctx.fillStyle = theme.isDark ? '#f59e0b' : '#d97706';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, padTop - 24, tw + 12, 19, 5) : ctx.rect(bx, padTop - 24, tw + 12, 19);
        ctx.fill();
        ctx.fillStyle = '#0b101b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, bx + (tw + 12) / 2, padTop - 14.5);
        ctx.restore();
      }

      // Frames
      ctx.strokeStyle = theme.axisLine;
      ctx.lineWidth = 1;
      ctx.strokeRect(padLeft, padTop, plotW, topH);
      ctx.strokeRect(padLeft, botTop, plotW, botH);

      // Top panel Y-axis ticks
      ctx.fillStyle = theme.textMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (const ty of topYTicks) {
        const sy = topValToY(ty);
        if (sy >= padTop + 4 && sy <= padTop + topH - 4) {
          ctx.fillText(Number.isInteger(ty) ? String(ty) : ty.toFixed(1), padLeft - 8, sy);
        }
      }

      // Bottom panel Y-axis labels
      ctx.fillText('0', padLeft - 8, botZeroY);
      ctx.fillText(`+${impMax.toFixed(1)}`, padLeft - 8, botTop + 10);

      // X-axis ticks
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const tx of xTicks) {
        const sx = xToScreen(tx);
        if (sx >= padLeft && sx <= padLeft + plotW) {
          ctx.fillText(String(Math.round(tx)), sx, botTop + botH + 7);
        }
      }

      // Captions
      ctx.fillStyle = theme.textSecondary;
      ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      const topTitle =
        opts.topMode === 'staircase'
          ? `Riemann Explicit Formula: true ψ(x) (white/ink) vs ${K}-zero reconstruction ψ_${K}(x) (cyan) & PNT y=x`
          : `Prime Deviation: true ψ(x) − x vs ${K} Riemann Zeta Waves  (shaded = RH ±√x bound)`;
      ctx.fillText(topTitle, padLeft + 4, padTop - 6);

      ctx.fillText(
        `Zeta-Zero Prime Impulse Spectrum:  S_${K}(x) = −(1/√${Math.max(1, K)}) ∑ cos(γₖ ln x)  —  spikes resonate on primes!`,
        padLeft + 4,
        botTop - 6
      );

      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Real number  x  (vertical gold lines = primes, rose = prime powers)', padLeft + plotW / 2, height - 4);
    }

    function hitTest(mx, my) {
      if (!lastLayout) return null;
      const { padLeft, padTop, plotW, topH, botTop, botH, xMin, xMax, K, screenToX, xToScreen } = lastLayout;
      const inTop = my >= padTop && my <= padTop + topH;
      const inBot = my >= botTop && my <= botTop + botH;
      if (mx < padLeft || mx > padLeft + plotW || (!inTop && !inBot)) return null;

      const xVal = screenToX(mx);
      const n = Math.max(1, Math.min(PrimeMath.MAX_LIMIT, Math.round(xVal)));
      if (n < xMin - 1 || n > xMax + 1) return null;

      const truePsi = PrimeMath.getChebyshevPsi(n);
      const estPsi = PrimeMath.evalPsiExplicit(n, K);
      const imp = K > 0 ? PrimeMath.evalZetaImpulse(n, K) : 0;

      return {
        n,
        x: xToScreen(n),
        y: my,
        zetaStatus: `ψ=${truePsi.toFixed(1)}, ψ_${K}=${estPsi.toFixed(1)}, spike=${imp >= 0 ? '+' : ''}${imp.toFixed(2)}`,
      };
    }

    function onPointerDown(mx, my) {
      isDragging = true;
      didDrag = false;
      dragStart = { mx, my, panX: cam.panX };
    }

    function onPointerMove(mx, my) {
      if (!isDragging || !lastLayout) return false;
      const dx = mx - dragStart.mx;
      if (Math.abs(dx) > 3) didDrag = true;
      const span = lastLayout.xMax - lastLayout.xMin;
      cam.panX = Math.max(0, dragStart.panX - (dx / lastLayout.plotW) * span);
      return true;
    }

    function onPointerUp() {
      const wasDrag = didDrag;
      isDragging = false;
      didDrag = false;
      return wasDrag;
    }

    function onWheel(deltaY) {
      const factor = deltaY < 0 ? 1.18 : 1 / 1.18;
      zoomBy(factor);
    }

    function getCamera() {
      return { zoom: cam.zoom, panX: cam.panX };
    }

    function setCamera(next) {
      if (next.zoom != null) cam.zoom = next.zoom;
      if (next.panX != null) cam.panX = next.panX;
    }

    return {
      id: 'zeta',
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
