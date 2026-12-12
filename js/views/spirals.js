/**
 * Tab 9: Prime Spirals (Ulam Square Spiral, Sacks Archimedean Spiral, & Polar Galactic Prime Arms)
 * Interactive pan/zoom canvas visualizing how primes align into quadratic rails & rational-approximation arms.
 */
window.SpiralsView = (() => {
  'use strict';

  function create() {
    const cam = {
      zoom: 1,
      panX: 0,
      panY: 0,
    };

    const opts = {
      mode: 'polar',        // 'polar' (r=p, theta=p rad) | 'ulam' (square spiral) | 'sacks' (sqrt spiral)
      count: 6000,          // max integer (for ulam/sacks) or max prime count (for polar)
      showEulerPoly: true,  // highlights Euler's n² + n + 41 diagonal/curve on Ulam & Sacks
      showComposites: false, // subtle composite dots in Ulam/Sacks
      colorBy: 'mod6',      // 'mod6' | 'gold' | 'gap'
    };

    let screenItems = [];
    let isDragging = false;
    let dragStart = null;
    let didDrag = false;
    let ulamCoordsCache = null;

    function resetCamera() {
      cam.zoom = 1;
      cam.panX = 0;
      cam.panY = 0;
    }

    function zoomBy(factor, mx, my, width, height) {
      const oldZ = cam.zoom;
      cam.zoom = Math.max(0.25, Math.min(40, cam.zoom * factor));
      if (mx != null && my != null && width && height) {
        const cx = width * 0.5;
        const cy = height * 0.5;
        const wx = (mx - cx - cam.panX) / oldZ;
        const wy = (my - cy - cam.panY) / oldZ;
        cam.panX = mx - cx - wx * cam.zoom;
        cam.panY = my - cy - wy * cam.zoom;
      }
    }

    // Compute Ulam spiral integer lattice coordinates (x, y) for n = 1..maxN
    function getUlamCoords(maxN) {
      if (ulamCoordsCache && ulamCoordsCache.maxN >= maxN) return ulamCoordsCache;
      const xs = new Int16Array(maxN + 1);
      const ys = new Int16Array(maxN + 1);
      let x = 0;
      let y = 0;
      let dx = 1;
      let dy = 0;
      let segLen = 1;
      let segPassed = 0;
      let turns = 0;

      xs[1] = 0;
      ys[1] = 0;
      for (let n = 2; n <= maxN; n++) {
        x += dx;
        y += dy;
        xs[n] = x;
        ys[n] = y;
        segPassed++;
        if (segPassed === segLen) {
          segPassed = 0;
          // rotate CCW: (1,0) -> (0,-1) -> (-1,0) -> (0,1)
          const tmp = dx;
          dx = dy;
          dy = -tmp;
          turns++;
          if (turns % 2 === 0) segLen++;
        }
      }
      ulamCoordsCache = { maxN, xs, ys };
      return ulamCoordsCache;
    }

    // Build fast lookup for Euler's famous prime-rich polynomial n² + n + 41
    const eulerSet = new Set();
    for (let k = 0; k <= 300; k++) {
      eulerSet.add(k * k + k + 41);
    }

    function pickPrimeColor(p, prevP, theme) {
      if (opts.colorBy === 'gold') return theme.isDark ? '#fbbf24' : '#d97706';
      if (opts.colorBy === 'gap') {
        const g = prevP ? p - prevP : 2;
        if (g === 2) return theme.isDark ? '#34d399' : '#059669'; // twin prime!
        if (g === 4) return theme.isDark ? '#38bdf8' : '#0284c7';
        if (g === 6) return theme.isDark ? '#fbbf24' : '#d97706';
        return theme.isDark ? '#a78bfa' : '#7c3aed';
      }
      // mod6 (primes > 3 are either 1 mod 6 or 5 mod 6)
      const m = p % 6;
      if (m === 1) return theme.isDark ? '#38bdf8' : '#0284c7';
      if (m === 5) return theme.isDark ? '#fbbf24' : '#d97706';
      return theme.isDark ? '#f472b6' : '#db2777';
    }

    function render(ctx, width, height, state, theme) {
      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, width, height);

      const cx = width * 0.5 + cam.panX;
      const cy = height * 0.5 + cam.panY;
      const minDim = Math.min(width, height);
      screenItems = [];

      const extPrimes = PrimeTheoriesMath.getExtPrimes();
      const rose = theme.isDark ? '#f472b6' : '#db2777';

      if (opts.mode === 'polar') {
        // =====================================================================
        // MODE 1: GALACTIC POLAR PRIME ARMS (r = p, θ = p radians)
        // =====================================================================
        const primeCount = Math.min(extPrimes.length, Math.max(200, opts.count));
        const maxP = extPrimes[primeCount - 1];
        const baseScale = (minDim * 0.45) / maxP;
        const scale = baseScale * cam.zoom;

        // Subtle polar reference circles
        ctx.save();
        ctx.strokeStyle = theme.gridLine;
        ctx.lineWidth = 1;
        for (let i = 1; i <= 4; i++) {
          const rr = ((maxP * i) / 4) * scale;
          if (rr > 10 && rr < Math.max(width, height) * 2) {
            ctx.beginPath();
            ctx.arc(cx, cy, rr, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();

        const dotR = primeCount > 15000 ? 1.35 : primeCount > 4000 ? 1.8 : 2.5;
        const storeHitLimit = primeCount <= 12000;

        for (let i = 0; i < primeCount; i++) {
          const p = extPrimes[i];
          const sx = cx + p * Math.cos(p) * scale;
          const sy = cy + p * Math.sin(p) * scale;
          if (sx < -6 || sx > width + 6 || sy < -6 || sy > height + 6) continue;

          ctx.fillStyle = pickPrimeColor(p, i > 0 ? extPrimes[i - 1] : 0, theme);
          ctx.fillRect(sx - dotR * 0.5, sy - dotR * 0.5, dotR * 1.4, dotR * 1.4);

          if (storeHitLimit) screenItems.push({ n: p, sx, sy });
        }

        // Highlight selected number if prime
        if (state.selectedN >= 2 && PrimeTheoriesMath.isPrimeExt(state.selectedN) && state.selectedN <= maxP) {
          const p = state.selectedN;
          const sx = cx + p * Math.cos(p) * scale;
          const sy = cy + p * Math.sin(p) * scale;
          ctx.save();
          ctx.strokeStyle = theme.textPrimary;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = theme.textPrimary;
          ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(String(p), sx + 11, sy + 4);
          ctx.restore();
        }

        // Top-left mathematical note explaining the galactic arms!
        ctx.save();
        ctx.fillStyle = theme.textMuted;
        ctx.font = '11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(
          `Polar Primes (r = p, θ = p rad) · ${primeCount.toLocaleString()} primes up to ${maxP.toLocaleString()} · 2π ≈ 44/7 → 20 arms; 2π ≈ 710/113 → 280 arms`,
          18,
          14
        );
        ctx.restore();
      } else if (opts.mode === 'ulam') {
        // =====================================================================
        // MODE 2: ULAM SQUARE SPIRAL
        // =====================================================================
        const maxN = Math.min(40000, Math.max(200, opts.count));
        const { xs, ys } = getUlamCoords(maxN);
        const side = Math.ceil(Math.sqrt(maxN));
        const cell = ((minDim * 0.88) / side) * cam.zoom;
        const dotR = Math.max(1.1, Math.min(7, cell * 0.42));

        // Optional subtle composite dots when zoomed in
        if (opts.showComposites && maxN <= 10000) {
          ctx.fillStyle = theme.gridLine;
          for (let n = 1; n <= maxN; n++) {
            if (PrimeTheoriesMath.isPrimeExt(n)) continue;
            const sx = cx + xs[n] * cell;
            const sy = cy + ys[n] * cell;
            if (sx < -4 || sx > width + 4 || sy < -4 || sy > height + 4) continue;
            ctx.fillRect(sx - 0.8, sy - 0.8, 1.6, 1.6);
          }
        }

        // Plot primes on the square spiral
        let prevP = 0;
        for (let n = 2; n <= maxN; n++) {
          if (!PrimeTheoriesMath.isPrimeExt(n)) continue;
          const sx = cx + xs[n] * cell;
          const sy = cy + ys[n] * cell;
          if (sx < -8 || sx > width + 8 || sy < -8 || sy > height + 8) {
            prevP = n;
            continue;
          }

          const isEuler = opts.showEulerPoly && eulerSet.has(n);
          ctx.fillStyle = isEuler ? rose : pickPrimeColor(n, prevP, theme);
          if (dotR >= 2.1 || isEuler) {
            ctx.beginPath();
            ctx.arc(sx, sy, isEuler ? Math.max(2.6, dotR * 1.15) : dotR, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillRect(sx - dotR * 0.6, sy - dotR * 0.6, dotR * 1.4, dotR * 1.4);
          }

          if (maxN <= 10000) screenItems.push({ n, sx, sy });
          prevP = n;
        }

        // Origin marker (n = 1)
        ctx.strokeStyle = theme.textPrimary;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(cx - Math.max(3, dotR), cy - Math.max(3, dotR), Math.max(6, dotR * 2), Math.max(6, dotR * 2));

        // Highlight selectedN
        if (state.selectedN >= 1 && state.selectedN <= maxN) {
          const sx = cx + xs[state.selectedN] * cell;
          const sy = cy + ys[state.selectedN] * cell;
          ctx.save();
          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, Math.max(7, dotR + 4), 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = theme.textPrimary;
          ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(String(state.selectedN), sx + 10, sy + 4);
          ctx.restore();
        }

        ctx.save();
        ctx.fillStyle = theme.textMuted;
        ctx.font = '11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(
          `Ulam Spiral (1..${maxN.toLocaleString()})${opts.showEulerPoly ? ' · Rose diagonal = Euler’s prime polynomial k² + k + 41' : ''}`,
          18,
          14
        );
        ctx.restore();
      } else {
        // =====================================================================
        // MODE 3: SACKS ARCHIMEDEAN SPIRAL (r = √n, θ = 2π√n)
        // =====================================================================
        const maxN = Math.min(40000, Math.max(200, opts.count));
        const maxR = Math.sqrt(maxN);
        const scale = ((minDim * 0.45) / maxR) * cam.zoom;
        const dotR = maxN > 15000 ? 1.3 : maxN > 5000 ? 1.8 : 2.4;

        // East ray of perfect squares (1, 4, 9, 16, ...)
        ctx.save();
        ctx.strokeStyle = theme.gridLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + maxR * scale, cy);
        ctx.stroke();
        ctx.restore();

        // Optional Euler polynomial curve k² + k + 41
        if (opts.showEulerPoly) {
          ctx.save();
          ctx.strokeStyle = theme.isDark ? 'rgba(244, 114, 182, 0.38)' : 'rgba(219, 39, 119, 0.34)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          let started = false;
          for (let k = 0; k * k + k + 41 <= maxN; k++) {
            const val = k * k + k + 41;
            const r = Math.sqrt(val);
            const th = 2 * Math.PI * r;
            const sx = cx + r * Math.cos(th) * scale;
            const sy = cy - r * Math.sin(th) * scale;
            if (!started) { ctx.moveTo(sx, sy); started = true; }
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
          ctx.restore();
        }

        let prevP = 0;
        for (let n = 2; n <= maxN; n++) {
          if (!PrimeTheoriesMath.isPrimeExt(n)) continue;
          const r = Math.sqrt(n);
          const th = 2 * Math.PI * r;
          const sx = cx + r * Math.cos(th) * scale;
          const sy = cy - r * Math.sin(th) * scale;
          if (sx < -6 || sx > width + 6 || sy < -6 || sy > height + 6) {
            prevP = n;
            continue;
          }

          const isEuler = opts.showEulerPoly && eulerSet.has(n);
          ctx.fillStyle = isEuler ? rose : pickPrimeColor(n, prevP, theme);
          ctx.beginPath();
          ctx.arc(sx, sy, isEuler ? Math.max(2.6, dotR * 1.25) : dotR, 0, Math.PI * 2);
          ctx.fill();

          if (maxN <= 10000) screenItems.push({ n, sx, sy });
          prevP = n;
        }

        if (state.selectedN >= 1 && state.selectedN <= maxN) {
          const r = Math.sqrt(state.selectedN);
          const th = 2 * Math.PI * r;
          const sx = cx + r * Math.cos(th) * scale;
          const sy = cy - r * Math.sin(th) * scale;
          ctx.save();
          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = theme.textPrimary;
          ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(String(state.selectedN), sx + 11, sy + 4);
          ctx.restore();
        }

        ctx.save();
        ctx.fillStyle = theme.textMuted;
        ctx.font = '11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(
          `Sacks Spiral (r = √n, θ = 2π√n) · 1..${maxN.toLocaleString()}${opts.showEulerPoly ? ' · Rose curve = Euler’s k² + k + 41 (40 consecutive primes!)' : ''}`,
          18,
          14
        );
        ctx.restore();
      }
    }

    function hitTest(mx, my) {
      let best = null;
      let bestDist = 11;
      for (let i = screenItems.length - 1; i >= 0; i--) {
        const it = screenItems[i];
        const d = Math.hypot(it.sx - mx, it.sy - my);
        if (d < bestDist) {
          bestDist = d;
          best = { n: it.n, x: it.sx, y: it.sy };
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
      if (!isDragging) return false;
      const dx = mx - dragStart.mx;
      const dy = my - dragStart.my;
      if (Math.hypot(dx, dy) > 3) didDrag = true;
      cam.panX = dragStart.panX + dx;
      cam.panY = dragStart.panY + dy;
      return true;
    }

    function onPointerUp() {
      const wasDrag = didDrag;
      isDragging = false;
      didDrag = false;
      return wasDrag;
    }

    function onWheel(deltaY, mx, my, width, height) {
      const factor = deltaY < 0 ? 1.18 : 1 / 1.18;
      zoomBy(factor, mx, my, width, height);
    }

    function getCamera() {
      return { zoom: cam.zoom, panX: cam.panX, panY: cam.panY };
    }

    function setCamera(next) {
      if (next.zoom != null) cam.zoom = next.zoom;
      if (next.panX != null) cam.panX = next.panX;
      if (next.panY != null) cam.panY = next.panY;
    }

    return {
      id: 'spirals',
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
