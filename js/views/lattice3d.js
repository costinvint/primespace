/**
 * View 2: 3D Prime-Exponent Lattice
 * Maps each integer n = pX^a * pY^b * pZ^c * r into 3D space at coordinates (a, b, c).
 * Includes zero-dependency perspective 3D engine with orbit camera, depth sorting, and multiplicative edges.
 */
window.Lattice3DView = (() => {
  'use strict';

  function create() {
    const cam = {
      yaw: 0.78,
      pitch: 0.44,
      distance: 11.5,
      zoom: 1,
    };

    const opts = {
      px: 2,
      py: 3,
      pz: 5,
      smoothOnly: true, // true = only numbers fully factored by {px, py, pz}; false = project all numbers
      showEdges: true,
      showLabels: true,
      autoRotate: false,
    };

    let projectedNodes = [];
    let isDragging = false;
    let dragStart = null;
    let didDrag = false;

    function resetCamera() {
      cam.yaw = 0.78;
      cam.pitch = 0.44;
      cam.distance = 11.5;
      cam.zoom = 1;
    }

    function zoomBy(factor) {
      cam.zoom = Math.max(0.4, Math.min(4.5, cam.zoom * factor));
    }

    function project3D(x, y, z, cx, cy, scale, center, cosY, sinY, cosP, sinP) {
      // Translate relative to lattice center
      const tx = x - center.x;
      const ty = y - center.y;
      const tz = z - center.z;

      // Rotate around Y (yaw) — here Z is vertical up in math space, let's map math (x, y, z) -> screen (x, z_up, y_depth)
      // Let math X = right-front, math Y = left-front, math Z = up
      const rx = tx * cosY - ty * sinY;
      const rzDepth = tx * sinY + ty * cosY;

      const ry = tz * cosP - rzDepth * sinP;
      const depth = tz * sinP + rzDepth * cosP + cam.distance;

      if (depth < 0.5) return null;
      const persp = (scale * cam.zoom) / depth;
      return {
        sx: cx + rx * persp,
        sy: cy - ry * persp,
        depth,
        persp,
      };
    }

    function render(ctx, width, height, state, theme, dt) {
      if (opts.autoRotate && !isDragging) {
        cam.yaw += (dt || 0.016) * 0.25;
      }

      const maxN = state.maxN;
      const visibleN = state.sweepN != null ? Math.min(maxN, state.sweepN) : maxN;
      const { px, py, pz } = opts;

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, width, height);

      // Collect points in (a, b, c) exponent lattice
      const cellMap = new Map(); // key "a,b,c" -> { a, b, c, items: [info...], primary: info }
      let maxA = 1;
      let maxB = 1;
      let maxC = 1;

      for (let n = 1; n <= visibleN; n++) {
        const info = PrimeMath.getInfo(n);
        if (!info) continue;

        const a = info.factorMap.get(px) || 0;
        const b = info.factorMap.get(py) || 0;
        const c = info.factorMap.get(pz) || 0;

        // Check if smooth w.r.t. {px, py, pz}
        let isPure = true;
        for (let i = 0; i < info.factors.length; i++) {
          const p = info.factors[i].p;
          if (p !== px && p !== py && p !== pz) {
            isPure = false;
            break;
          }
        }

        if (opts.smoothOnly && !isPure) continue;

        if (a > maxA) maxA = a;
        if (b > maxB) maxB = b;
        if (c > maxC) maxC = c;

        const key = `${a},${b},${c}`;
        let cell = cellMap.get(key);
        if (!cell) {
          cell = { a, b, c, items: [], pureN: null };
          cellMap.set(key, cell);
        }
        cell.items.push(info);
        if (isPure) cell.pureN = info;
      }

      // Normalize spacing so lattice sits nicely in 3D view
      const span = Math.max(maxA, maxB, maxC, 3);
      const stepScale = 5.4 / span;
      const center = {
        x: (maxA * stepScale) * 0.42,
        y: (maxB * stepScale) * 0.42,
        z: (maxC * stepScale) * 0.42,
      };

      const cx = width * 0.5;
      const cy = height * 0.52;
      const fovScale = Math.min(width, height) * 0.92;

      const cosY = Math.cos(cam.yaw);
      const sinY = Math.sin(cam.yaw);
      const cosP = Math.cos(cam.pitch);
      const sinP = Math.sin(cam.pitch);

      const proj = (a, b, c) =>
        project3D(a * stepScale, b * stepScale, c * stepScale, cx, cy, fovScale, center, cosY, sinY, cosP, sinP);

      // Draw subtle base grid (z = 0 plane)
      ctx.save();
      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      for (let a = 0; a <= maxA; a++) {
        const p0 = proj(a, 0, 0);
        const p1 = proj(a, maxB, 0);
        if (p0 && p1) {
          ctx.beginPath();
          ctx.moveTo(p0.sx, p0.sy);
          ctx.lineTo(p1.sx, p1.sy);
          ctx.stroke();
        }
      }
      for (let b = 0; b <= maxB; b++) {
        const p0 = proj(0, b, 0);
        const p1 = proj(maxA, b, 0);
        if (p0 && p1) {
          ctx.beginPath();
          ctx.moveTo(p0.sx, p0.sy);
          ctx.lineTo(p1.sx, p1.sy);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Draw 3D coordinate axes
      const colX = PrimeMath.getPrimeColor(px, theme.isDark);
      const colY = PrimeMath.getPrimeColor(py, theme.isDark);
      const colZ = PrimeMath.getPrimeColor(pz, theme.isDark);

      const origin = proj(0, 0, 0);
      const axisEnds = [
        { end: proj(maxA + 0.65, 0, 0), col: colX, label: `${px}ˣ  (exp of ${px})` },
        { end: proj(0, maxB + 0.65, 0), col: colY, label: `${py}ʸ  (exp of ${py})` },
        { end: proj(0, 0, maxC + 0.65), col: colZ, label: `${pz}ᶻ  (exp of ${pz})` },
      ];

      if (origin) {
        for (const ax of axisEnds) {
          if (!ax.end) continue;
          ctx.save();
          ctx.strokeStyle = ax.col;
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.moveTo(origin.sx, origin.sy);
          ctx.lineTo(ax.end.sx, ax.end.sy);
          ctx.stroke();

          ctx.fillStyle = ax.col;
          ctx.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ax.label, ax.end.sx, ax.end.sy - 12);
          ctx.restore();
        }
      }

      // Compute projected cell positions
      const cellProj = new Map();
      const hasFilter = state.filterType !== 'all' || (state.filterPrime && state.filterPrime > 1);

      for (const [key, cell] of cellMap.entries()) {
        const p2 = proj(cell.a, cell.b, cell.c);
        if (!p2) continue;
        // Pick representative number: prefer selected/hovered if inside this cell, else pureN, else smallest matching
        let rep = cell.pureN || cell.items[0];
        let containsSelected = false;
        let containsHovered = false;
        let anyMatched = false;

        for (const item of cell.items) {
          if (item.n === state.selectedN) {
            containsSelected = true;
            rep = item;
          }
          if (item.n === state.hoveredN) {
            containsHovered = true;
            if (!containsSelected) rep = item;
          }
          if (PrimeMath.matchesFilter(item, state.filterType, state.filterPrime)) {
            anyMatched = true;
          }
        }

        cellProj.set(key, {
          key,
          cell,
          rep,
          sx: p2.sx,
          sy: p2.sy,
          depth: p2.depth,
          persp: p2.persp,
          containsSelected,
          containsHovered,
          matched: !hasFilter || anyMatched,
        });
      }

      // Multiplicative edges: (a,b,c) -> (a+1,b,c), (a,b+1,c), (a,b,c+1)
      if (opts.showEdges) {
        const focusN = state.hoveredN || state.selectedN;
        const focusInfo = focusN ? PrimeMath.getInfo(focusN) : null;

        const edges = [];
        for (const node of cellProj.values()) {
          const { a, b, c } = node.cell;
          const neighbors = [
            { key: `${a + 1},${b},${c}`, col: colX, pAxis: px },
            { key: `${a},${b + 1},${c}`, col: colY, pAxis: py },
            { key: `${a},${b},${c + 1}`, col: colZ, pAxis: pz },
          ];
          for (const nb of neighbors) {
            const target = cellProj.get(nb.key);
            if (!target) continue;
            const avgDepth = (node.depth + target.depth) * 0.5;

            // Highlight divisibility path for focused number
            let isPath = false;
            if (focusInfo && node.rep && target.rep) {
              if (
                focusInfo.n % node.rep.n === 0 &&
                focusInfo.n % target.rep.n === 0 &&
                target.rep.n === node.rep.n * nb.pAxis
              ) {
                isPath = true;
              }
            }
            edges.push({ from: node, to: target, col: nb.col, avgDepth, isPath });
          }
        }

        edges.sort((u, v) => v.avgDepth - u.avgDepth);

        for (const e of edges) {
          ctx.save();
          ctx.strokeStyle = e.col;
          const depthFade = Math.max(0.14, Math.min(0.85, 1.3 - e.avgDepth / (cam.distance * 1.65)));
          ctx.globalAlpha = e.isPath ? 0.95 : depthFade * (e.from.matched && e.to.matched ? 0.45 : 0.12);
          ctx.lineWidth = e.isPath ? 2.6 : 1.15;
          ctx.beginPath();
          ctx.moveTo(e.from.sx, e.from.sy);
          ctx.lineTo(e.to.sx, e.to.sy);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Depth-sort nodes back-to-front (painter's algorithm)
      const nodes = Array.from(cellProj.values());
      nodes.sort((u, v) => v.depth - u.depth);
      projectedNodes = nodes;

      for (const node of nodes) {
        const { rep, cell, sx, sy, depth, persp, containsSelected, containsHovered, matched } = node;
        const depthScale = Math.max(0.45, Math.min(1.6, persp / 65));
        const countBoost = cell.items.length > 1 ? Math.min(5, Math.log2(cell.items.length) * 1.4) : 0;
        const r = Math.max(3.2, (5.2 + Math.min(4, Math.log10(rep.n + 1) * 1.3) + countBoost) * depthScale);
        node.hitRadius = r + 5;

        // Color by largest factor among the 3 axes, or unit color
        let col = theme.textMuted;
        if (rep.n === 1) col = theme.textPrimary;
        else if (rep.isPrime) col = PrimeMath.getPrimeColor(rep.n, theme.isDark);
        else if (cell.c >= cell.b && cell.c >= cell.a && cell.c > 0) col = colZ;
        else if (cell.b >= cell.a && cell.b > 0) col = colY;
        else if (cell.a > 0) col = colX;
        else col = PrimeMath.getPrimeColor(rep.lpf, theme.isDark);

        ctx.save();
        const alpha = containsSelected || containsHovered ? 1 : matched ? Math.max(0.35, Math.min(0.96, 1.35 - depth / (cam.distance * 1.75))) : 0.16;
        ctx.globalAlpha = alpha;

        // Soft glow for selected/hovered or prime nodes
        if (containsSelected || containsHovered) {
          ctx.strokeStyle = containsSelected ? theme.accent : theme.hoverRing;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(sx, sy, r + 4.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Stacked halo if multiple numbers share this projected (a,b,c) cell
        if (cell.items.length > 1) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.arc(sx, sy, r + 2.8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();

        // Crisp dark/light inner outline
        ctx.strokeStyle = theme.canvasBg;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Optional number label
        const shouldLabel =
          containsSelected ||
          containsHovered ||
          (opts.showLabels && (nodes.length <= 90 || r >= 5.2 || rep.n <= 30));

        if (shouldLabel && alpha > 0.28) {
          ctx.font =
            containsSelected || containsHovered
              ? '700 12px ui-monospace, SFMono-Regular, Menlo, monospace'
              : '500 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = theme.textPrimary;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          const lbl = cell.items.length > 1 ? `${rep.n} (+${cell.items.length - 1})` : String(rep.n);
          ctx.fillText(lbl, sx + r + 5, sy);
        }
        ctx.restore();
      }

      // Top-left subtle info badge
      ctx.save();
      ctx.fillStyle = theme.textMuted;
      ctx.font = '11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      const totalPts = opts.smoothOnly ? nodes.length : visibleN;
      const modeDesc = opts.smoothOnly
        ? `Showing ${nodes.length} {${px}, ${py}, ${pz}}-smooth numbers ≤ ${visibleN}`
        : `Projecting all ${totalPts} integers onto (${px}ˣ, ${py}ʸ, ${pz}ᶻ) across ${nodes.length} lattice cells`;
      ctx.fillText(modeDesc, 18, 16);
      ctx.restore();
    }

    function hitTest(mx, my) {
      // Iterate front-to-back (reverse of painter's order)
      for (let i = projectedNodes.length - 1; i >= 0; i--) {
        const node = projectedNodes[i];
        const d = Math.hypot(node.sx - mx, node.sy - my);
        if (d <= (node.hitRadius || 9)) {
          return {
            n: node.rep.n,
            x: node.sx,
            y: node.sy,
            cellCount: node.cell.items.length,
            coords: `(${node.cell.a}, ${node.cell.b}, ${node.cell.c})`,
          };
        }
      }
      return null;
    }

    function onPointerDown(mx, my) {
      isDragging = true;
      didDrag = false;
      dragStart = { mx, my, yaw: cam.yaw, pitch: cam.pitch };
    }

    function onPointerMove(mx, my) {
      if (!isDragging) return false;
      const dx = mx - dragStart.mx;
      const dy = my - dragStart.my;
      if (Math.hypot(dx, dy) > 3) didDrag = true;
      cam.yaw = dragStart.yaw + dx * 0.008;
      cam.pitch = Math.max(-1.45, Math.min(1.45, dragStart.pitch + dy * 0.008));
      return true;
    }

    function onPointerUp() {
      const wasDrag = didDrag;
      isDragging = false;
      didDrag = false;
      return wasDrag;
    }

    function onWheel(deltaY) {
      const factor = deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomBy(factor);
    }

    function getCamera() {
      return { yaw: cam.yaw, pitch: cam.pitch, distance: cam.distance, zoom: cam.zoom };
    }

    function setCamera(next) {
      if (next.yaw != null) cam.yaw = next.yaw;
      if (next.pitch != null) cam.pitch = next.pitch;
      if (next.distance != null) cam.distance = next.distance;
      if (next.zoom != null) cam.zoom = next.zoom;
    }

    return {
      id: 'lattice3d',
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
