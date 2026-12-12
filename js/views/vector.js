/**
 * View 3: Prime Vector / Radial Projection
 * Assigns each prime p_k a 2D basis vector v_k, then plots every integer n = ∏ p_k^e_k
 * at the vector sum P(n) = ∑ e_k * v_k. Hovering or selecting n reveals its exact
 * step-by-step prime vector walk from the origin (1).
 */
window.VectorView = (() => {
  'use strict';

  const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~137.508°

  function create() {
    const cam = {
      panX: 0,
      panY: 0,
      zoom: 1,
    };

    const opts = {
      basis: 'golden', // 'golden' | 'harmonic' | 'spiral'
      lengthMode: 'log', // 'log' | 'unit' | 'sqrt'
      showBasisRays: true,
      showEdges: false,
      showLabels: true,
    };

    let screenPoints = [];
    let isDragging = false;
    let dragStart = null;
    let didDrag = false;
    let lastDims = { cx: 0, cy: 0, scale: 1 };

    function resetCamera() {
      cam.panX = 0;
      cam.panY = 0;
      cam.zoom = 1;
    }

    function zoomBy(factor, mx, my, width, height) {
      const oldZ = cam.zoom;
      cam.zoom = Math.max(0.25, Math.min(35, cam.zoom * factor));
      if (mx != null && my != null && width && height) {
        const cx = width * 0.5;
        const cy = height * 0.5;
        const wx = (mx - cx - cam.panX) / oldZ;
        const wy = (my - cy - cam.panY) / oldZ;
        cam.panX = mx - cx - wx * cam.zoom;
        cam.panY = my - cy - wy * cam.zoom;
      }
    }

    function getPrimeVector(p, maxPrimeIdx) {
      const idx = PrimeMath.primeIndex[p] || 1; // 1-based
      let len;
      if (opts.lengthMode === 'unit') len = 1;
      else if (opts.lengthMode === 'sqrt') len = Math.sqrt(p) * 0.55;
      else len = Math.log2(p); // log2(2)=1, log2(3)=1.58, log2(5)=2.32, ...

      let angle;
      if (opts.basis === 'harmonic') {
        // Spread first 24 primes evenly around circle, spiral further primes
        const slots = Math.min(Math.max(12, maxPrimeIdx), 36);
        angle = -Math.PI / 2 + ((idx - 1) / slots) * Math.PI * 2;
      } else if (opts.basis === 'spiral') {
        // Semi-circle fan so composites drift outward nicely
        angle = -Math.PI * 0.85 + ((idx - 1) / Math.max(1, Math.min(maxPrimeIdx, 40))) * Math.PI * 1.7;
      } else {
        // Golden angle: minimal collisions across all prime sums
        angle = -Math.PI / 2 + (idx - 1) * GOLDEN_ANGLE;
      }

      return {
        vx: len * Math.cos(angle),
        vy: len * Math.sin(angle),
        angle,
        len,
      };
    }

    function computePosition(info, maxPrimeIdx, vecCache) {
      let x = 0;
      let y = 0;
      for (let i = 0; i < info.factors.length; i++) {
        const { p, e } = info.factors[i];
        let v = vecCache.get(p);
        if (!v) {
          v = getPrimeVector(p, maxPrimeIdx);
          vecCache.set(p, v);
        }
        x += v.vx * e;
        y += v.vy * e;
      }
      return { x, y };
    }

    function render(ctx, width, height, state, theme) {
      const maxN = state.maxN;
      const visibleN = state.sweepN != null ? Math.min(maxN, state.sweepN) : maxN;

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, width, height);

      // Find maxPrimeIdx <= maxN
      let maxPrimeIdx = 1;
      for (let i = PrimeMath.primes.length - 1; i >= 0; i--) {
        if (PrimeMath.primes[i] <= maxN) {
          maxPrimeIdx = i + 1;
          break;
        }
      }

      const vecCache = new Map();
      const worldPts = new Array(visibleN + 1);
      let maxRadius = 1;

      for (let n = 1; n <= visibleN; n++) {
        const info = PrimeMath.getInfo(n);
        const pos = computePosition(info, maxPrimeIdx, vecCache);
        worldPts[n] = pos;
        const r = Math.hypot(pos.x, pos.y);
        if (r > maxRadius) maxRadius = r;
      }

      const baseScale = (Math.min(width, height) * 0.41) / Math.max(2, maxRadius);
      const scale = baseScale * cam.zoom;
      const cx = width * 0.5 + cam.panX;
      const cy = height * 0.5 + cam.panY;
      lastDims = { cx, cy, scale };

      const toScreen = (wx, wy) => ({
        sx: cx + wx * scale,
        sy: cy + wy * scale,
      });

      // Polar concentric reference rings around origin (1)
      ctx.save();
      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      const ringCount = 5;
      for (let i = 1; i <= ringCount; i++) {
        const rr = (maxRadius * i) / ringCount * scale;
        if (rr > 8 && rr < Math.max(width, height) * 2.5) {
          ctx.beginPath();
          ctx.arc(cx, cy, rr, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // Subtle crosshairs at origin
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy);
      ctx.lineTo(cx + 12, cy);
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx, cy + 12);
      ctx.stroke();
      ctx.restore();

      // Draw primary basis rays for first few small primes
      if (opts.showBasisRays) {
        const rayPrimes = [2, 3, 5, 7, 11, 13];
        ctx.save();
        for (const p of rayPrimes) {
          if (p > visibleN) break;
          const v = vecCache.get(p) || getPrimeVector(p, maxPrimeIdx);
          const end = toScreen(v.vx, v.vy);
          const col = PrimeMath.getPrimeColor(p, theme.isDark);
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.42;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(end.sx, end.sy);
          ctx.stroke();
          ctx.setLineDash([]);

          // Arrowhead
          const ang = Math.atan2(end.sy - cy, end.sx - cx);
          const ah = 7;
          ctx.fillStyle = col;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.moveTo(end.sx, end.sy);
          ctx.lineTo(end.sx - ah * Math.cos(ang - 0.42), end.sy - ah * Math.sin(ang - 0.42));
          ctx.lineTo(end.sx - ah * Math.cos(ang + 0.42), end.sy - ah * Math.sin(ang + 0.42));
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Optional multiplicative web edges (n -> n * 2, n * 3, n * 5)
      if (opts.showEdges) {
        const edgePrimes = [2, 3, 5];
        ctx.save();
        ctx.lineWidth = 0.85;
        ctx.globalAlpha = visibleN > 600 ? 0.1 : 0.22;
        for (const p of edgePrimes) {
          ctx.strokeStyle = PrimeMath.getPrimeColor(p, theme.isDark);
          ctx.beginPath();
          for (let n = 1; n * p <= visibleN; n++) {
            const a = worldPts[n];
            const b = worldPts[n * p];
            const sa = toScreen(a.x, a.y);
            const sb = toScreen(b.x, b.y);
            ctx.moveTo(sa.sx, sa.sy);
            ctx.lineTo(sb.sx, sb.sy);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // Render all integer points
      const hasFilter = state.filterType !== 'all' || (state.filterPrime && state.filterPrime > 1);
      const isDark = theme.isDark;
      const baseR = visibleN > 1500 ? 2.1 : visibleN > 500 ? 2.8 : 3.8;
      screenPoints = [];

      for (let n = 1; n <= visibleN; n++) {
        const info = PrimeMath.getInfo(n);
        const pos = worldPts[n];
        const { sx, sy } = toScreen(pos.x, pos.y);
        if (sx < -24 || sx > width + 24 || sy < -24 || sy > height + 24) continue;

        const matched = PrimeMath.matchesFilter(info, state.filterType, state.filterPrime);
        const isFocus = n === state.selectedN || n === state.hoveredN;

        const r = n === 1
          ? 5
          : info.isPrime
            ? baseR * 1.25
            : baseR * (0.85 + Math.min(info.bigOmega, 6) * 0.14);

        screenPoints.push({ n, sx, sy, r });

        ctx.save();
        ctx.globalAlpha = isFocus ? 1 : hasFilter && !matched ? 0.1 : 0.88;

        const col =
          n === 1
            ? theme.textPrimary
            : info.isPrime
              ? PrimeMath.getPrimeColor(n, isDark)
              : PrimeMath.getPrimeColor(info.lpf, isDark);

        ctx.fillStyle = col;
        if (info.isPrime) {
          // Primes rendered as crisp ringed stars/circles so they stand out without relying on color alone
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = theme.canvasBg;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }

        if (opts.showLabels && (n === 1 || (info.isPrime && n <= 47) || (visibleN <= 120 && n <= 60)) && (!hasFilter || matched)) {
          ctx.font = info.isPrime
            ? '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace'
            : '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = theme.textSecondary;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(n), sx + r + 3.5, sy);
        }
        ctx.restore();
      }

      // Draw step-by-step Prime Factor Vector Walk from Origin (1) to focused number!
      const walkTargets = [];
      if (state.selectedN >= 1 && state.selectedN <= visibleN) {
        walkTargets.push({ n: state.selectedN, isSelected: true });
      }
      if (state.hoveredN >= 1 && state.hoveredN <= visibleN && state.hoveredN !== state.selectedN) {
        walkTargets.push({ n: state.hoveredN, isSelected: false });
      }

      for (const target of walkTargets) {
        const info = PrimeMath.getInfo(target.n);
        if (!info) continue;

        ctx.save();
        let curX = 0;
        let curY = 0;
        let runningProduct = 1;

        for (const { p, e } of info.factors) {
          const v = vecCache.get(p) || getPrimeVector(p, maxPrimeIdx);
          const col = PrimeMath.getPrimeColor(p, isDark);

          for (let step = 0; step < e; step++) {
            const nextX = curX + v.vx;
            const nextY = curY + v.vy;
            const p0 = toScreen(curX, curY);
            const p1 = toScreen(nextX, nextY);
            runningProduct *= p;

            ctx.strokeStyle = col;
            ctx.lineWidth = target.isSelected ? 2.8 : 2;
            ctx.globalAlpha = target.isSelected ? 0.95 : 0.78;
            ctx.beginPath();
            ctx.moveTo(p0.sx, p0.sy);
            ctx.lineTo(p1.sx, p1.sy);
            ctx.stroke();

            // Midpoint prime badge (+v_p)
            const mx = (p0.sx + p1.sx) * 0.5;
            const my = (p0.sy + p1.sy) * 0.5;
            if (Math.hypot(p1.sx - p0.sx, p1.sy - p0.sy) > 26) {
              ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
              ctx.fillStyle = col;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'bottom';
              ctx.fillText(`×${p}`, mx, my - 4);
            }

            // Intermediate product node
            ctx.fillStyle = col;
            ctx.strokeStyle = theme.canvasBg;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(p1.sx, p1.sy, target.isSelected ? 4.5 : 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            curX = nextX;
            curY = nextY;
          }
        }

        // Final target highlight ring & label
        const end = toScreen(curX, curY);
        ctx.strokeStyle = target.isSelected ? theme.accent : theme.hoverRing;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(end.sx, end.sy, 8.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = theme.textPrimary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${target.n} = ${info.formula}`, end.sx + 12, end.sy);
        ctx.restore();
      }

      // Top-left subtle equation note
      ctx.save();
      ctx.fillStyle = theme.textMuted;
      ctx.font = '11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('P(n) = ∑ eₖ · v(pₖ)   •   Origin = 1   •   Hover/click any point to trace its prime vector walk', 18, 16);
      ctx.restore();
    }

    function hitTest(mx, my) {
      let best = null;
      let bestDist = 14;
      for (let i = screenPoints.length - 1; i >= 0; i--) {
        const pt = screenPoints[i];
        const d = Math.hypot(pt.sx - mx, pt.sy - my);
        if (d < bestDist) {
          bestDist = d;
          best = { n: pt.n, x: pt.sx, y: pt.sy };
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
      const factor = deltaY < 0 ? 1.15 : 1 / 1.15;
      zoomBy(factor, mx, my, width, height);
    }

    return {
      id: 'vector',
      opts,
      render,
      hitTest,
      resetCamera,
      zoomBy,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onWheel,
    };
  }

  return { create };
})();
