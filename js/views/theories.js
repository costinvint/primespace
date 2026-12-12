/**
 * Tab 7: Frontier Prime Theories Lab
 * Interactive observatory exploring 5 major modern & active theories in prime numbers:
 *   1. guth-maynard — Guth–Maynard Zero-Density Breakthrough (Annals 2026) & Short-Interval Primes + RH Frontier
 *   2. bias         — Lemke Oliver–Soundararajan "Anti-Sameness" Last-Digit Bias (Heatmap)
 *   3. goldbach     — Goldbach's Comet G(2k) & Hardy–Littlewood Singular Series
 *   4. chebyshev    — Chebyshev's Prime Race (3 mod 4 vs 1 mod 4 & the x = 26,861 crossover)
 *   5. gaps         — Bounded Prime Gaps (Maynard–Tao 246), Jumping Champions & Cramér's Conjecture
 */
window.TheoriesView = (() => {
  'use strict';

  const META = {
    'guth-maynard': {
      title: 'Guth–Maynard Zero-Density Breakthrough & RH Frontier',
      badge: '2024–2026 Breakthrough',
      badgeKind: 'prime',
      blurb:
        'In 2024 (published in Annals of Mathematics, 2026), Larry Guth and James Maynard broke A. E. Ingham’s 84-year-old zero-density bound using harmonic analysis—shrinking guaranteed prime-containing short intervals [x, x + x^θ] from Huxley’s θ = 7/12 (0.5833) down to θ = 17/30 (0.5667). Meanwhile, November 2026 brought Levent Alpöge’s Lean 4 formalization of RH/GRH (currently under community & Clay evaluation), which targets the ultimate θ = 1/2 frontier.',
    },
    bias: {
      title: 'Lemke Oliver–Soundararajan Prime Last-Digit Bias',
      badge: 'Active Research',
      badgeKind: 'prime',
      blurb:
        'If primes behaved randomly, a prime ending in 1, 3, 7, or 9 should be followed by any of the four digits 25% of the time. Instead, consecutive primes strongly AVOID repeating their last digit (diagonal cells plunge well below 25%!), while off-diagonal jumps like 1→9 and 3→7 surge—a hidden correlation forced by the Hardy–Littlewood k-tuple conjectures.',
    },
    goldbach: {
      title: 'Goldbach’s Comet (Strong Goldbach Conjecture)',
      badge: 'Open (≤ 4×10¹⁸)',
      badgeKind: 'open',
      blurb:
        'Every even integer 2k ≥ 4 appears to be a sum of two primes p + q. While Weak Goldbach (odd numbers = 3 primes) was proved by Harald Helfgott in 2013, Strong Goldbach remains open. Plotting the number of prime-sum pairs G(2k) forms a striking banded fractal comet: multiples of 6 ride the luminous upper ridge (~2× as many pairs) via Hardy–Littlewood’s singular series.',
    },
    chebyshev: {
      title: 'Chebyshev’s Prime Race (3 mod 4 vs 1 mod 4)',
      badge: 'Active (GRH-Linked)',
      badgeKind: 'open',
      blurb:
        'Although Dirichlet proved primes split 50/50 asymptotically between 3 (mod 4) and 1 (mod 4), Team 3 (mod 4) holds a stubborn lead for over 99% of integers because quadratic residues (squares like 1 mod 4) create a negative √x bias. Team 1 (mod 4) doesn’t steal a true lead until the famous crossover at x = 26,861!',
    },
    gaps: {
      title: 'Bounded Gaps (246), Jumping Champions & Cramér’s Conjecture',
      badge: 'Open (Parity Barrier)',
      badgeKind: 'open',
      blurb:
        'Following Zhang (2013) and Maynard–Tao / Polymath, we know infinitely many prime gaps are ≤ 246—yet reaching Twin Primes (gap 2) is blocked by sieve theory’s parity barrier. Meanwhile, gap frequencies peak sharply at multiples of 6 (“jumping champions”), and record maximal gaps remain tightly tucked under Cramér’s Conjecture gₙ ≤ (ln pₙ)².',
    },
  };

  function create() {
    const opts = {
      activeTheory: 'guth-maynard',
      // Per-theory interactive settings
      gmX: 100000,
      gmTheta: 17 / 30,
      biasPrimes: 25000,
      biasMod: 10,
      goldbachMax: 4000,
      goldbachSelected: 100,
      chebyshevMax: 35000,
      chebyshevZoomCrossover: false,
      gapsPrimes: 25000,
    };

    let goldbachCache = null;
    let lastGoldbachLayout = null;

    function prepCanvas(canvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(300, Math.floor(rect.width || 720));
      const cssH = Math.max(240, Math.floor(rect.height || 360));
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, w: cssW, h: cssH };
    }

    // =========================================================================
    // 1. GUTH–MAYNARD ZERO-DENSITY WEDGE & SHORT-INTERVAL SCANNER
    // =========================================================================
    function renderGuthMaynard(canvas, readoutEl, theme) {
      const { ctx, w, h } = prepCanvas(canvas);
      const padL = 62;
      const padR = 24;
      const padT = 34;
      const padB = 46;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, w, h);

      // X: sigma in [0.5, 1.0], Y: zero-density exponent E(sigma) in [0, 1.05]
      const sigToX = (s) => padL + ((s - 0.5) / 0.5) * plotW;
      const expToY = (e) => padT + plotH - (e / 1.05) * plotH;

      // Grid
      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let s = 0.5; s <= 1.001; s += 0.1) {
        const sx = sigToX(s);
        ctx.moveTo(sx, padT);
        ctx.lineTo(sx, padT + plotH);
      }
      for (let e = 0; e <= 1.01; e += 0.2) {
        const sy = expToY(e);
        ctx.moveTo(padL, sy);
        ctx.lineTo(padL + plotW, sy);
      }
      ctx.stroke();

      const steps = 160;
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const s = 0.5 + (0.5 * i) / steps;
        pts.push(PrimeTheoriesMath.evalZeroDensityExponents(s));
      }

      // Highlight the NEW breakthrough wedge carved out by Guth–Maynard (between Huxley/Ingham and Guth–Maynard)!
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const sx = sigToX(pts[i].sigma);
        const sy = expToY(pts[i].huxley);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      for (let i = steps; i >= 0; i--) {
        const sx = sigToX(pts[i].sigma);
        const sy = expToY(pts[i].guthMaynard);
        ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fillStyle = theme.isDark ? 'rgba(52, 211, 153, 0.34)' : 'rgba(5, 150, 105, 0.26)';
      ctx.fill();
      ctx.restore();

      function drawCurve(getter, color, width, dash) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const sx = sigToX(pts[i].sigma);
          const sy = expToY(getter(pts[i]));
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Ingham (1940)
      drawCurve((p) => p.ingham, theme.isDark ? 'rgba(148, 163, 184, 0.7)' : 'rgba(100, 116, 139, 0.7)', 1.6, [5, 4]);
      // Huxley (1972)
      drawCurve((p) => p.huxley, theme.isDark ? '#f472b6' : '#db2777', 1.8, [4, 3]);
      // Density Hypothesis (RH target)
      drawCurve((p) => p.densityHyp, theme.isDark ? '#a78bfa' : '#7c3aed', 1.6, [2, 4]);
      // Guth–Maynard (2024 / Annals 2026)
      drawCurve((p) => p.guthMaynard, theme.isDark ? '#34d399' : '#059669', 2.8, null);

      // Callout at the famous sigma = 3/4 bottleneck!
      const s75 = sigToX(0.75);
      const yHux75 = expToY(0.6); // 12/5 * 0.25 = 0.60
      const yGM75 = expToY((30 / 13) * 0.25); // 7.5/13 = 0.5769

      ctx.save();
      ctx.strokeStyle = theme.isDark ? '#fbbf24' : '#d97706';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(s75, padT);
      ctx.lineTo(s75, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);

      // Dots at sigma = 3/4
      ctx.fillStyle = theme.isDark ? '#f472b6' : '#db2777';
      ctx.beginPath();
      ctx.arc(s75, yHux75, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = theme.isDark ? '#34d399' : '#059669';
      ctx.beginPath();
      ctx.arc(s75, yGM75, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.canvasBg;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = theme.textPrimary;
      ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('σ = ¾ bottleneck smashed!', s75 + 10, yGM75 - 16);
      ctx.fillStyle = theme.isDark ? '#34d399' : '#059669';
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('30/13·(1−σ)  (vs 1940 Ingham 12/5)', s75 + 10, yGM75);
      ctx.restore();

      // Frame & Ticks
      ctx.strokeStyle = theme.axisLine;
      ctx.lineWidth = 1;
      ctx.strokeRect(padL, padT, plotW, plotH);

      ctx.fillStyle = theme.textMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const s of [0.5, 0.6, 0.7, 0.75, 0.8, 0.9, 1.0]) {
        ctx.fillText(s === 0.75 ? '0.75' : s.toFixed(1), sigToX(s), padT + plotH + 7);
      }
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let e = 0; e <= 1.01; e += 0.2) {
        ctx.fillText(e.toFixed(1), padL - 8, expToY(e));
      }

      // Axis titles & Legend
      ctx.fillStyle = theme.textSecondary;
      ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Real part σ in critical strip [½, 1]  —  lower curve = tighter limit on off-line zeros N(σ, T) ≤ T^{E(σ)}', padL + plotW / 2, h - 5);

      const legend = [
        { label: 'Guth–Maynard (2026)', col: theme.isDark ? '#34d399' : '#059669' },
        { label: 'Huxley (1972)', col: theme.isDark ? '#f472b6' : '#db2777' },
        { label: 'Ingham (1940)', col: theme.textMuted },
        { label: 'Density Hyp. 2(1−σ)', col: theme.isDark ? '#a78bfa' : '#7c3aed' },
      ];
      ctx.textAlign = 'left';
      let lx = padL + 4;
      for (const it of legend) {
        ctx.fillStyle = it.col;
        ctx.fillRect(lx, 13, 11, 3);
        ctx.fillStyle = theme.textSecondary;
        ctx.fillText(it.label, lx + 15, 19);
        lx += ctx.measureText(it.label).width + 26;
      }

      // Run empirical short-interval prime scanner for readout
      const scan = PrimeTheoriesMath.scanShortInterval(opts.gmX, opts.gmTheta);
      readoutEl.innerHTML = `
        <div class="theory-stat-row">
          <div class="stat-cell"><span class="stat-label">Window [x, x + x^θ]</span><span class="stat-val mono">${scan.startX.toLocaleString()} … ${scan.endX.toLocaleString()}</span></div>
          <div class="stat-cell"><span class="stat-label">Interval Length</span><span class="stat-val mono">${scan.length.toLocaleString()}</span></div>
          <div class="stat-cell"><span class="stat-label">Real Primes Found</span><span class="stat-val mono">${scan.count}</span></div>
          <div class="stat-cell"><span class="stat-label">PNT Expected</span><span class="stat-val mono">${scan.pntExpected.toFixed(1)}</span></div>
        </div>
        <p class="formula-note">
          First primes inside this short interval: <code>${scan.samplePrimes.join(', ')}${scan.count > scan.samplePrimes.length ? ', …' : ''}</code>.
          Guth–Maynard guarantees asymptotic prime counts down to <code>θ = 17/30 ≈ 0.5667</code> unconditionally (down from <code>7/12 ≈ 0.5833</code>).
        </p>
      `;
    }

    // =========================================================================
    // 2. LEMKE OLIVER–SOUNDARARAJAN PRIME LAST-DIGIT BIAS HEATMAP
    // =========================================================================
    function renderBias(canvas, readoutEl, theme) {
      const { ctx, w, h } = prepCanvas(canvas);
      const data = PrimeTheoriesMath.computePrimeBiasMatrix(opts.biasPrimes, opts.biasMod);
      const N = data.residues.length;

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, w, h);

      const padTop = 48;
      const padBot = 28;
      const gridSize = Math.min(w - 150, h - padTop - padBot);
      const cellSize = gridSize / N;
      const startX = Math.floor((w - gridSize) * 0.5) + 18;
      const startY = padTop;

      // Color scale centered on expectedUniform (e.g. 0.25 for mod 10)
      function heatColor(prob) {
        const diff = (prob - data.expectedUniform) / data.expectedUniform; // relative deviation (-0.4 to +0.4)
        const clamped = Math.max(-1, Math.min(1, diff * 2.4));
        if (clamped < 0) {
          // Cold blue/indigo for suppressed transitions (diagonal anti-sameness!)
          const t = -clamped;
          return theme.isDark
            ? `rgba(56, 189, 248, ${(0.12 + t * 0.52).toFixed(2)})`
            : `rgba(2, 132, 199, ${(0.10 + t * 0.45).toFixed(2)})`;
        }
        // Warm amber/rose for favored transitions
        const t = clamped;
        return theme.isDark
          ? `rgba(251, 191, 36, ${(0.12 + t * 0.58).toFixed(2)})`
          : `rgba(217, 119, 6, ${(0.12 + t * 0.48).toFixed(2)})`;
      }

      // Column headers (Next prime residue)
      ctx.fillStyle = theme.textSecondary;
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`Next Prime pₙ₊₁ (mod ${data.mod})`, startX + gridSize / 2, startY - 24);

      ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (let c = 0; c < N; c++) {
        ctx.fillStyle = theme.textPrimary;
        ctx.fillText(`…${data.residues[c]}`, startX + (c + 0.5) * cellSize, startY - 7);
      }

      // Row headers (Current prime residue)
      ctx.save();
      ctx.translate(startX - 52, startY + gridSize / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = theme.textSecondary;
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Current Prime pₙ (mod ${data.mod})`, 0, 0);
      ctx.restore();

      for (let r = 0; r < N; r++) {
        const ry = startY + r * cellSize;
        ctx.fillStyle = theme.textPrimary;
        ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(`…${data.residues[r]}`, startX - 10, ry + cellSize / 2);

        for (let c = 0; c < N; c++) {
          const rx = startX + c * cellSize;
          const prob = data.probs[r][c];
          const pct = (prob * 100).toFixed(1);
          const deltaPct = ((prob - data.expectedUniform) * 100).toFixed(1);
          const isDiag = r === c;

          ctx.fillStyle = heatColor(prob);
          ctx.fillRect(rx + 2, ry + 2, cellSize - 4, cellSize - 4);

          ctx.strokeStyle = isDiag
            ? theme.isDark ? '#38bdf8' : '#0284c7'
            : theme.axisLine;
          ctx.lineWidth = isDiag ? 2 : 1;
          ctx.strokeRect(rx + 2, ry + 2, cellSize - 4, cellSize - 4);

          ctx.fillStyle = theme.textPrimary;
          ctx.font = '800 15px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${pct}%`, rx + cellSize / 2, ry + cellSize / 2 - 7);

          ctx.fillStyle = theme.textSecondary;
          ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(
            `${Number(deltaPct) >= 0 ? '+' : ''}${deltaPct}%`,
            rx + cellSize / 2,
            ry + cellSize / 2 + 12
          );
        }
      }

      // Footer legend
      ctx.fillStyle = theme.textMuted;
      ctx.font = '11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(
        `Blue outlined diagonal = repeated last digit (strongly suppressed!) · Gold = favored transitions · Random expectation = ${(data.expectedUniform * 100).toFixed(1)}%`,
        w / 2,
        h - 5
      );

      readoutEl.innerHTML = `
        <div class="theory-stat-row">
          <div class="stat-cell"><span class="stat-label">Primes Analyzed</span><span class="stat-val mono">${data.numPrimes.toLocaleString()}</span></div>
          <div class="stat-cell"><span class="stat-label">Up to Prime</span><span class="stat-val mono">${data.lastPrime.toLocaleString()}</span></div>
          <div class="stat-cell"><span class="stat-label">Same-Digit Rate</span><span class="stat-val mono">${(data.sameRate * 100).toFixed(2)}%</span></div>
          <div class="stat-cell"><span class="stat-label">If Random</span><span class="stat-val mono">${(data.expectedUniform * 100).toFixed(1)}%</span></div>
        </div>
        <p class="formula-note">
          Across the first <strong>${data.numPrimes.toLocaleString()} primes</strong> (mod ${data.mod}), consecutive primes repeat the same residue only
          <strong>${(data.sameRate * 100).toFixed(2)}%</strong> of the time instead of <strong>${(data.expectedUniform * 100).toFixed(1)}%</strong>!
        </p>
      `;
    }

    // =========================================================================
    // 3. GOLDBACH'S COMET G(2k)
    // =========================================================================
    function renderGoldbach(canvas, readoutEl, theme) {
      const { ctx, w, h } = prepCanvas(canvas);
      if (!goldbachCache || goldbachCache.limit !== opts.goldbachMax) {
        goldbachCache = PrimeTheoriesMath.computeGoldbachComet(opts.goldbachMax);
      }
      const { limit, maxG, points } = goldbachCache;

      const padL = 56;
      const padR = 20;
      const padT = 32;
      const padB = 40;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;

      lastGoldbachLayout = { padL, padT, plotW, plotH, limit, maxG };

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, w, h);

      const nToX = (n) => padL + ((n - 4) / Math.max(2, limit - 4)) * plotW;
      const gToY = (g) => padT + plotH - (g / Math.max(1, maxG * 1.05)) * plotH;

      // Grid
      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const gy = padT + (plotH * i) / 4;
        ctx.moveTo(padL, gy);
        ctx.lineTo(padL + plotW, gy);
      }
      ctx.stroke();

      // Plot all even integers colored by n mod 6!
      const col0 = theme.isDark ? '#fbbf24' : '#d97706'; // 0 mod 6 (upper ridge!)
      const col2 = theme.isDark ? '#38bdf8' : '#0284c7'; // 2 mod 6
      const col4 = theme.isDark ? '#f472b6' : '#db2777'; // 4 mod 6
      const dotR = limit <= 2000 ? 1.8 : 1.3;

      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        ctx.fillStyle = pt.mod6 === 0 ? col0 : pt.mod6 === 2 ? col2 : col4;
        ctx.globalAlpha = 0.78;
        ctx.fillRect(nToX(pt.n) - dotR * 0.5, gToY(pt.g) - dotR * 0.5, dotR * 1.5, dotR * 1.5);
      }
      ctx.globalAlpha = 1;

      // Highlight selected even number on the comet
      const selEven = Math.max(4, Math.min(limit, opts.goldbachSelected - (opts.goldbachSelected % 2)));
      const detail = PrimeTheoriesMath.getGoldbachPairs(selEven, 14);
      if (detail) {
        const sx = nToX(selEven);
        const sy = gToY(detail.total);
        ctx.save();
        ctx.strokeStyle = theme.textPrimary;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(sx, padT);
        ctx.lineTo(sx, padT + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = theme.textPrimary;
        ctx.beginPath();
        ctx.arc(sx, sy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      // Frame & Ticks
      ctx.strokeStyle = theme.axisLine;
      ctx.strokeRect(padL, padT, plotW, plotH);

      ctx.fillStyle = theme.textMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= 4; i++) {
        const v = Math.round((maxG * 1.05 * (4 - i)) / 4);
        ctx.fillText(String(v), padL - 8, padT + (plotH * i) / 4);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let i = 0; i <= 4; i++) {
        const n = Math.round(4 + ((limit - 4) * i) / 4);
        ctx.fillText(String(n), nToX(n), padT + plotH + 7);
      }

      // Legend & Caption
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      const leg = [
        { label: '2k ≡ 0 (mod 6) — upper ridge', col: col0 },
        { label: '2k ≡ 2 (mod 6)', col: col2 },
        { label: '2k ≡ 4 (mod 6)', col: col4 },
      ];
      let lx = padL + 4;
      for (const it of leg) {
        ctx.fillStyle = it.col;
        ctx.fillRect(lx, 12, 10, 10);
        ctx.fillStyle = theme.textSecondary;
        ctx.fillText(it.label, lx + 14, 21);
        lx += ctx.measureText(it.label).width + 26;
      }

      ctx.fillStyle = theme.textSecondary;
      ctx.textAlign = 'center';
      ctx.fillText('Even integer 2k  (click anywhere on the comet to inspect its prime pairs p + q = 2k!)', padL + plotW / 2, h - 4);

      if (detail) {
        const pairStr = detail.pairs.map(([p, q]) => `${p}+${q}`).join(', ');
        readoutEl.innerHTML = `
          <div class="theory-stat-row">
            <div class="stat-cell"><span class="stat-label">Even Integer 2k</span><span class="stat-val mono">${detail.evenN}</span></div>
            <div class="stat-cell"><span class="stat-label">Goldbach Pairs G(2k)</span><span class="stat-val mono">${detail.total}</span></div>
            <div class="stat-cell"><span class="stat-label">Hardy–Littlewood Est.</span><span class="stat-val mono">${detail.hlEstimate.toFixed(1)}</span></div>
            <div class="stat-cell"><span class="stat-label">2k mod 6</span><span class="stat-val mono">${detail.evenN % 6}</span></div>
          </div>
          <p class="formula-note">
            <strong>${detail.evenN}</strong> = <code>${pairStr}${detail.total > detail.pairs.length ? `, … (+${detail.total - detail.pairs.length} more)` : ''}</code>
          </p>
        `;
      }
    }

    // =========================================================================
    // 4. CHEBYSHEV'S PRIME RACE (3 mod 4 vs 1 mod 4)
    // =========================================================================
    function renderChebyshev(canvas, readoutEl, theme) {
      const { ctx, w, h } = prepCanvas(canvas);
      const maxX = opts.chebyshevZoomCrossover ? 28000 : opts.chebyshevMax;
      const race = PrimeTheoriesMath.computeChebyshevRace(maxX);

      const padL = 56;
      const padR = 24;
      const padT = 32;
      const padB = 40;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, w, h);

      const xMin = opts.chebyshevZoomCrossover ? 26400 : 2;
      const xMax = opts.chebyshevZoomCrossover ? 27300 : race.limit;
      const visible = race.series.filter((pt) => pt.x >= xMin && pt.x <= xMax);

      let yMin = -4;
      let yMax = 10;
      for (const pt of visible) {
        if (pt.diff < yMin) yMin = pt.diff;
        if (pt.diff > yMax) yMax = pt.diff;
      }
      yMin -= 2;
      yMax += 3;

      const xToS = (x) => padL + ((x - xMin) / Math.max(1, xMax - xMin)) * plotW;
      const yToS = (y) => padT + plotH - ((y - yMin) / Math.max(1, yMax - yMin)) * plotH;
      const zeroY = yToS(0);

      // Zero axis
      ctx.strokeStyle = theme.axisLine;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padL, zeroY);
      ctx.lineTo(padL + plotW, zeroY);
      ctx.stroke();

      // Shaded Team 3 mod 4 lead (above 0) vs Team 1 mod 4 lead (below 0)
      ctx.save();
      ctx.beginPath();
      ctx.rect(padL, padT, plotW, plotH);
      ctx.clip();

      if (visible.length > 1) {
        // Fill positive region
        ctx.beginPath();
        ctx.moveTo(xToS(visible[0].x), zeroY);
        for (const pt of visible) {
          ctx.lineTo(xToS(pt.x), yToS(Math.max(0, pt.diff)));
        }
        ctx.lineTo(xToS(visible[visible.length - 1].x), zeroY);
        ctx.closePath();
        ctx.fillStyle = theme.isDark ? 'rgba(56, 189, 248, 0.24)' : 'rgba(2, 132, 199, 0.20)';
        ctx.fill();

        // Fill negative region (Team 1 mod 4 takes lead!)
        ctx.beginPath();
        ctx.moveTo(xToS(visible[0].x), zeroY);
        for (const pt of visible) {
          ctx.lineTo(xToS(pt.x), yToS(Math.min(0, pt.diff)));
        }
        ctx.lineTo(xToS(visible[visible.length - 1].x), zeroY);
        ctx.closePath();
        ctx.fillStyle = theme.isDark ? 'rgba(244, 114, 182, 0.45)' : 'rgba(219, 39, 119, 0.38)';
        ctx.fill();

        // Main race curve
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        for (let i = 0; i < visible.length; i++) {
          const sx = xToS(visible[i].x);
          const sy = yToS(visible[i].diff);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }

      // Mark famous crossover at x = 26,861 if inside view!
      if (26861 >= xMin && 26861 <= xMax) {
        const cx = xToS(26861);
        const cy = yToS(-1);
        const rose = theme.isDark ? '#f472b6' : '#db2777';
        ctx.strokeStyle = rose;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, padT);
        ctx.lineTo(cx, padT + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = rose;
        ctx.beginPath();
        ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = cx > padL + plotW * 0.7 ? 'right' : 'left';
        ctx.fillText('★ First crossover: x = 26,861 (Δ = −1)', cx + (cx > padL + plotW * 0.7 ? -10 : 10), padT + 18);
      }
      ctx.restore();

      // Frame & Ticks
      ctx.strokeStyle = theme.axisLine;
      ctx.strokeRect(padL, padT, plotW, plotH);

      ctx.fillStyle = theme.textMuted;
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(`+${Math.round(yMax)}`, padL - 8, padT + 8);
      ctx.fillText('0', padL - 8, zeroY);
      ctx.fillText(String(Math.round(yMin)), padL - 8, padT + plotH - 6);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let i = 0; i <= 4; i++) {
        const xv = Math.round(xMin + ((xMax - xMin) * i) / 4);
        ctx.fillText(xv.toLocaleString(), xToS(xv), padT + plotH + 7);
      }

      ctx.fillStyle = theme.textSecondary;
      ctx.font = '600 11.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Lead Δ(x) = π(x; 4, 3) − π(x; 4, 1)   (above 0 = 3 mod 4 winning · below 0 = 1 mod 4 winning)', padL + 4, padT - 6);
      ctx.textAlign = 'center';
      ctx.fillText('Integer x', padL + plotW / 2, h - 4);

      readoutEl.innerHTML = `
        <div class="theory-stat-row">
          <div class="stat-cell"><span class="stat-label">Primes ≡ 3 (mod 4)</span><span class="stat-val mono">${race.finalC3.toLocaleString()}</span></div>
          <div class="stat-cell"><span class="stat-label">Primes ≡ 1 (mod 4)</span><span class="stat-val mono">${race.finalC1.toLocaleString()}</span></div>
          <div class="stat-cell"><span class="stat-label">3 mod 4 Lead Time</span><span class="stat-val mono">${race.lead3Pct.toFixed(2)}%</span></div>
          <div class="stat-cell"><span class="stat-label">First True Crossover</span><span class="stat-val mono">${race.firstTrueLead1 ? race.firstTrueLead1.toLocaleString() : 'Not yet'}</span></div>
        </div>
        <p class="formula-note">
          Up to <strong>x = ${race.limit.toLocaleString()}</strong>, primes ≡ 3 (mod 4) lead for <strong>${race.lead3Pct.toFixed(2)}%</strong> of all integers!
          Click <strong>Zoom to x = 26,861</strong> above to inspect the exact prime where Team 1 (mod 4) finally pulls ahead by 1.
        </p>
      `;
    }

    // =========================================================================
    // 5. BOUNDED PRIME GAPS, JUMPING CHAMPIONS & CRAMÉR'S CONJECTURE
    // =========================================================================
    function renderGaps(canvas, readoutEl, theme) {
      const { ctx, w, h } = prepCanvas(canvas);
      const data = PrimeTheoriesMath.computePrimeGaps(opts.gapsPrimes);

      const padL = 56;
      const padR = 20;
      const padT = 28;
      const padB = 34;
      const splitGap = 32;
      const plotW = w - padL - padR;
      const availH = h - padT - padB - splitGap;
      const topH = Math.floor(availH * 0.54);
      const botTop = padT + topH + splitGap;
      const botH = availH - topH;

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, w, h);

      // TOP: Gap Frequency Histogram (g = 2, 4, 6, ..., 40) highlighting multiples of 6!
      const evenGaps = [];
      let maxCount = 1;
      for (let g = 2; g <= data.maxHistGap; g += 2) {
        const c = data.hist[g];
        if (c > maxCount) maxCount = c;
        evenGaps.push({ g, c });
      }

      const barStep = plotW / evenGaps.length;
      const barW = Math.max(4, barStep * 0.72);
      const gold = theme.isDark ? '#fbbf24' : '#d97706';

      for (let i = 0; i < evenGaps.length; i++) {
        const { g, c } = evenGaps[i];
        const bx = padL + i * barStep + (barStep - barW) / 2;
        const bh = (c / maxCount) * (topH - 12);
        const by = padT + topH - bh;
        const isMult6 = g % 6 === 0;
        const isTwin = g === 2;

        ctx.fillStyle = isMult6 ? gold : isTwin ? (theme.isDark ? '#34d399' : '#059669') : theme.accent;
        ctx.globalAlpha = isMult6 || isTwin ? 0.92 : 0.55;
        ctx.fillRect(bx, by, barW, bh);
        ctx.globalAlpha = 1;

        ctx.fillStyle = isMult6 ? gold : theme.textMuted;
        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(String(g), bx + barW / 2, padT + topH + 4);
      }

      ctx.strokeStyle = theme.axisLine;
      ctx.strokeRect(padL, padT, plotW, topH);

      // BOTTOM: Record-Breaking Prime Gaps vs Cramér's Conjecture (ln p)^2
      const maxLogP = Math.log(data.lastPrime);
      const maxGapY = Math.max(maxLogP * maxLogP * 1.08, data.records[data.records.length - 1].gap * 1.15);
      const pToX = (p) => padL + (Math.log(Math.max(2, p)) / Math.max(1, maxLogP)) * plotW;
      const gapToY = (g) => botTop + botH - (g / maxGapY) * botH;

      // Cramér curve y = (ln p)^2
      ctx.save();
      ctx.strokeStyle = theme.isDark ? '#f472b6' : '#db2777';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const lnP = Math.log(2) + ((maxLogP - Math.log(2)) * i) / 80;
        const sx = padL + (lnP / maxLogP) * plotW;
        const sy = gapToY(lnP * lnP);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
      ctx.restore();

      // Plot record prime gaps
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      data.records.forEach((rec, idx) => {
        const sx = pToX(rec.p);
        const sy = gapToY(rec.gap);
        if (idx === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();

      for (const rec of data.records) {
        const sx = pToX(rec.p);
        const sy = gapToY(rec.gap);
        ctx.fillStyle = gold;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = theme.axisLine;
      ctx.strokeRect(padL, botTop, plotW, botH);

      // Labels
      ctx.fillStyle = theme.textSecondary;
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Prime Gap Distribution (gold = multiples of 6 "jumping champions", green = twin primes gap 2)', padL + 4, padT - 5);
      ctx.fillText('Record Prime Gaps (gold dots) vs Cramér’s Conjecture (ln p)² (dashed rose)  [log-x axis]', padL + 4, botTop - 5);

      ctx.fillStyle = theme.textMuted;
      ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(maxCount), padL - 8, padT + 10);
      ctx.fillText(String(Math.round(maxGapY)), padL - 8, botTop + 10);
      ctx.fillText('0', padL - 8, botTop + botH - 4);

      const bestRec = data.records[data.records.length - 1];
      readoutEl.innerHTML = `
        <div class="theory-stat-row">
          <div class="stat-cell"><span class="stat-label">Jumping Champion</span><span class="stat-val mono">gap = ${data.championGap}</span></div>
          <div class="stat-cell"><span class="stat-label">Twin Primes (g=2)</span><span class="stat-val mono">${data.twinCount.toLocaleString()}</span></div>
          <div class="stat-cell"><span class="stat-label">HL Twin Estimate</span><span class="stat-val mono">${Math.round(data.hlTwinEst).toLocaleString()}</span></div>
          <div class="stat-cell"><span class="stat-label">Max Gap / (ln p)²</span><span class="stat-val mono">${bestRec.gap} (${bestRec.ratio.toFixed(2)})</span></div>
        </div>
        <p class="formula-note">
          Largest gap up to <strong>${data.lastPrime.toLocaleString()}</strong> is <strong>${bestRec.gap}</strong>
          (between <code>${bestRec.p.toLocaleString()}</code> and <code>${bestRec.nextP.toLocaleString()}</code>) — ratio <code>${bestRec.ratio.toFixed(3)}</code> of Cramér’s bound <code>(ln p)²</code>.
          Maynard–Tao / Polymath proved gaps <code>≤ 246</code> occur infinitely often.
        </p>
      `;
    }

    function renderPanel(dom, theme) {
      const id = opts.activeTheory;
      const meta = META[id];
      dom.title.textContent = meta.title;
      dom.badge.textContent = meta.badge;
      dom.badge.dataset.kind = meta.badgeKind;
      dom.blurb.textContent = meta.blurb;

      // Toggle selector button active states
      dom.selectorButtons.forEach((btn) => {
        const active = btn.dataset.theory === id;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });

      // Toggle theory-specific control strips
      dom.controlStrips.forEach((strip) => {
        strip.hidden = strip.dataset.theoryControls !== id;
      });

      if (id === 'guth-maynard') renderGuthMaynard(dom.canvas, dom.readout, theme);
      else if (id === 'bias') renderBias(dom.canvas, dom.readout, theme);
      else if (id === 'goldbach') renderGoldbach(dom.canvas, dom.readout, theme);
      else if (id === 'chebyshev') renderChebyshev(dom.canvas, dom.readout, theme);
      else if (id === 'gaps') renderGaps(dom.canvas, dom.readout, theme);
    }

    function handleCanvasClick(mx, my) {
      if (opts.activeTheory !== 'goldbach' || !lastGoldbachLayout) return false;
      const { padL, plotW, limit } = lastGoldbachLayout;
      if (mx < padL || mx > padL + plotW) return false;
      const raw = 4 + ((mx - padL) / plotW) * (limit - 4);
      const evenN = Math.max(4, Math.min(limit, Math.round(raw / 2) * 2));
      opts.goldbachSelected = evenN;
      return true;
    }

    return {
      id: 'theories',
      opts,
      renderPanel,
      handleCanvasClick,
    };
  }

  return { create };
})();
