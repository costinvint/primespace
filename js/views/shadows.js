/**
 * Tab 8: "Numbers Are Just Shadows" — Montgomery–Dyson, Langlands & Beyond
 * Interactive companion to SeeNowYouKnow's "Numbers Are Just Shadows" (youtu.be/By_HHhNTX_U):
 *   1. tea       — 1972 Montgomery–Dyson Tea: 250 Riemann zeta zeros vs GUE Random Nuclei & Poisson
 *   2. langlands — 1967 Langlands Letter: Elliptic Curve 11.a (mod p points) <-> Modular Form 11.2.a.a
 *   3. wall      — Weil's Rosetta Stone, 2024 Geometric Langlands (800pp), The Wall & Dec 2026 Lean Audits
 */
window.ShadowsView = (() => {
  'use strict';

  function create() {
    const opts = {
      chapter: 'tea', // 'tea' | 'langlands' | 'wall'
      selectedPrime: 13,
      zeroCount: 250,
    };

    let gueLadder = null;
    let poissonLadder = null;
    let lastMirrorLayout = null;

    function resampleLadders() {
      gueLadder = ShadowsMath.sampleGUEMatrixLadder(28);
      poissonLadder = ShadowsMath.samplePoissonLadder(24);
    }

    function prepCanvas(canvas, fallbackW, fallbackH) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(240, Math.floor(rect.width || fallbackW));
      const cssH = Math.max(200, Math.floor(rect.height || fallbackH));
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, w: cssW, h: cssH };
    }

    // =========================================================================
    // CHAPTER 1: 1972 MONTGOMERY–DYSON TEA (ZETA ZEROS <-> HEAVY ATOMIC NUCLEI)
    // =========================================================================
    function renderTea(dom, theme) {
      if (!gueLadder) resampleLadders();
      const stats = ShadowsMath.computeZetaStatistics(opts.zeroCount);

      const { ctx, w, h } = prepCanvas(dom.canvas, 860, 410);
      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, w, h);

      const topH = Math.floor(h * 0.62);
      const botTop = topH + 18;
      const botH = h - botTop - 10;
      const midX = Math.floor(w * 0.5);

      const gold = theme.isDark ? '#fbbf24' : '#d97706';
      const emerald = theme.isDark ? '#34d399' : '#059669';
      const rose = theme.isDark ? '#f472b6' : '#db2777';

      // --- TOP-LEFT: Nearest-Neighbor Spacing P(s) vs GUE Wigner & Poisson ---
      {
        const padL = 46;
        const padR = 16;
        const padT = 30;
        const padB = 34;
        const pw = midX - padL - padR;
        const ph = topH - padT - padB;
        const sMax = stats.sMax;
        const yMax = 1.15;

        const sToX = (s) => padL + (s / sMax) * pw;
        const yToS = (y) => padT + ph - (y / yMax) * ph;

        // Histogram bars of actual Riemann zeta zero spacings
        const binW = pw / stats.spacingHist.length;
        for (let i = 0; i < stats.spacingHist.length; i++) {
          const b = stats.spacingHist[i];
          const bh = Math.min(ph, (b.density / yMax) * ph);
          ctx.fillStyle = theme.isDark ? 'rgba(251, 191, 36, 0.34)' : 'rgba(217, 119, 6, 0.28)';
          ctx.fillRect(padL + i * binW + 1, padT + ph - bh, Math.max(2, binW - 2), bh);
          ctx.strokeStyle = gold;
          ctx.lineWidth = 1;
          ctx.strokeRect(padL + i * binW + 1, padT + ph - bh, Math.max(2, binW - 2), bh);
        }

        // Poisson curve (random uncorrelated)
        ctx.save();
        ctx.strokeStyle = rose;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const s = (sMax * i) / 100;
          const sx = sToX(s);
          const sy = yToS(ShadowsMath.poissonPDF(s));
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();

        // GUE Wigner surmise (heavy atomic nuclei!)
        ctx.save();
        ctx.strokeStyle = emerald;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const s = (sMax * i) / 100;
          const sx = sToX(s);
          const sy = yToS(ShadowsMath.wignerGUE(s));
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = theme.axisLine;
        ctx.strokeRect(padL, padT, pw, ph);

        ctx.fillStyle = theme.textSecondary;
        ctx.font = '600 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`Zero Spacings (${stats.count} ζ zeros) vs GUE Nuclei & Poisson`, padL + 2, padT - 6);

        ctx.fillStyle = theme.textMuted;
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (const s of [0, 0.5, 1.0, 1.5, 2.0, 2.5]) {
          ctx.fillText(s.toFixed(1), sToX(s), padT + ph + 5);
        }
        ctx.fillText('Normalized spacing s  (notice P(0) = 0 repulsion!)', padL + pw / 2, padT + ph + 18);
      }

      // --- TOP-RIGHT: Montgomery–Dyson Pair Correlation 1 - (sin πu / πu)² ---
      {
        const padL = midX + 38;
        const padR = 18;
        const padT = 30;
        const padB = 34;
        const pw = w - padL - padR;
        const ph = topH - padT - padB;
        const uMax = stats.pMax;
        const yMax = 1.45;

        const uToX = (u) => padL + (u / uMax) * pw;
        const yToS = (y) => padT + ph - (y / yMax) * ph;

        // Baseline y = 1 (uncorrelated)
        ctx.save();
        ctx.strokeStyle = theme.rayLine;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(padL, yToS(1));
        ctx.lineTo(padL + pw, yToS(1));
        ctx.stroke();
        ctx.restore();

        // Empirical zeta-zero pair correlation bars
        const binW = pw / stats.pairHist.length;
        for (let i = 0; i < stats.pairHist.length; i++) {
          const b = stats.pairHist[i];
          const bh = Math.min(ph, (b.density / yMax) * ph);
          ctx.fillStyle = theme.isDark ? 'rgba(56, 189, 248, 0.30)' : 'rgba(2, 132, 199, 0.25)';
          ctx.fillRect(padL + i * binW + 1, padT + ph - bh, Math.max(2, binW - 2), bh);
        }

        // Exact Montgomery–Dyson curve 1 - (sin(pi*u)/(pi*u))^2
        ctx.save();
        ctx.strokeStyle = emerald;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const u = (uMax * i) / 140;
          const sx = uToX(u);
          const sy = yToS(ShadowsMath.montgomeryPairCorr(u));
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = theme.axisLine;
        ctx.strokeRect(padL, padT, pw, ph);

        ctx.fillStyle = theme.textSecondary;
        ctx.font = '600 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Montgomery–Dyson Pair Correlation: 1 − (sin πu / πu)²', padL + 2, padT - 6);

        ctx.fillStyle = theme.textMuted;
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (const u of [0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0]) {
          ctx.fillText(u.toFixed(1), uToX(u), padT + ph + 5);
        }
        ctx.fillText('Pair distance u  (deep dip near 0 = quantum repulsion)', padL + pw / 2, padT + ph + 18);
      }

      // --- BOTTOM: 3-TRACK LIVE ENERGY LADDER COMPARISON ---
      {
        const padL = 158;
        const padR = 20;
        const lw = w - padL - padR;
        const tracks = [
          { label: 'Riemann ζ Zeros', sub: '(Primes)', vals: stats.ladderSlice, col: gold },
          { label: 'Live GUE Matrix', sub: '(Heavy Nucleus)', vals: gueLadder, col: emerald },
          { label: 'Random Poisson', sub: '(Uncorrelated)', vals: poissonLadder, col: rose },
        ];

        const maxVal = 21;
        const rowH = botH / 3;

        ctx.fillStyle = theme.textSecondary;
        ctx.font = '700 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Side-by-Side Spectrum Ladders (mean spacing = 1) — compare the even spacing of ζ zeros & GUE vs clumping Poisson:', 18, botTop - 2);

        tracks.forEach((tr, idx) => {
          const cy = botTop + (idx + 0.5) * rowH;

          // Label
          ctx.fillStyle = tr.col;
          ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(tr.label, padL - 12, cy - 6);
          ctx.fillStyle = theme.textMuted;
          ctx.font = '10px system-ui, -apple-system, sans-serif';
          ctx.fillText(tr.sub, padL - 12, cy + 7);

          // Horizontal rail
          ctx.strokeStyle = theme.gridLine;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(padL, cy);
          ctx.lineTo(padL + lw, cy);
          ctx.stroke();

          // Vertical energy ticks
          ctx.strokeStyle = tr.col;
          ctx.lineWidth = 2.2;
          for (const v of tr.vals) {
            if (v < 0 || v > maxVal) continue;
            const sx = padL + (v / maxVal) * lw;
            ctx.beginPath();
            ctx.moveTo(sx, cy - 10);
            ctx.lineTo(sx, cy + 10);
            ctx.stroke();
          }
        });
      }

      dom.readout.innerHTML = `
        <div class="theory-stat-row">
          <div class="stat-cell"><span class="stat-label">Exact ζ Zeros</span><span class="stat-val mono">${stats.count}</span></div>
          <div class="stat-cell"><span class="stat-label">Smallest Spacing</span><span class="stat-val mono">${stats.minSpacing.toFixed(3)}</span></div>
          <div class="stat-cell"><span class="stat-label">ζ Gaps &lt; 0.35</span><span class="stat-val mono">${stats.smallSpacingsPct.toFixed(1)}%</span></div>
          <div class="stat-cell"><span class="stat-label">Poisson Gaps &lt; 0.35</span><span class="stat-val mono">29.5%</span></div>
        </div>
        <p class="formula-note">
          <strong>Why Freeman Dyson recognized it over tea (1972):</strong> Random Poisson numbers produce tight clusters (<code>29.5%</code> of gaps &lt; 0.35),
          whereas the Riemann zeta zeros repel each other just like heavy atomic nuclei (only <code>${stats.smallSpacingsPct.toFixed(1)}%</code> of gaps &lt; 0.35),
          matching GUE random matrices (<code>1 − (sin πu / πu)²</code>). Click <strong>Resample Nucleus (GUE)</strong> above to diagonalize a fresh 28×28 complex Hermitian matrix live!
        </p>
      `;
    }

    // =========================================================================
    // CHAPTER 2: 1967 LANGLANDS LETTER (ELLIPTIC CURVE 11.a <-> MODULAR 11.2.a.a)
    // =========================================================================
    function renderLanglands(dom, theme) {
      const lang = ShadowsMath.getLanglandsData();
      const curve = ShadowsMath.getEllipticCurvePoints(opts.selectedPrime);

      const { ctx, w, h } = prepCanvas(dom.canvas, 860, 410);
      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, w, h);

      const splitX = Math.floor(w * 0.42);
      const gold = theme.isDark ? '#fbbf24' : '#d97706';
      const cyan = theme.accent;

      // --- LEFT: Interactive Finite-Field Grid F_p x F_p for y² + y ≡ x³ - x² (mod p) ---
      {
        const padL = 44;
        const padR = 16;
        const padT = 40;
        const padB = 40;
        const side = Math.min(splitX - padL - padR, h - padT - padB);
        const gx = padL + Math.floor((splitX - padL - padR - side) * 0.5);
        const gy = padT + Math.floor((h - padT - padB - side) * 0.5);
        const p = curve.p;
        const cell = side / p;

        // Grid frame & faint lines
        ctx.fillStyle = theme.isDark ? 'rgba(251, 191, 36, 0.04)' : 'rgba(217, 119, 6, 0.04)';
        ctx.fillRect(gx, gy, side, side);

        if (p <= 37) {
          ctx.strokeStyle = theme.gridLine;
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let i = 0; i <= p; i++) {
            ctx.moveTo(gx + i * cell, gy);
            ctx.lineTo(gx + i * cell, gy + side);
            ctx.moveTo(gx, gy + i * cell);
            ctx.lineTo(gx + side, gy + i * cell);
          }
          ctx.stroke();
        }

        // Plot every solution (x, y) in F_p x F_p!
        const r = Math.max(2.2, Math.min(7.5, cell * 0.36));
        ctx.fillStyle = gold;
        for (const pt of curve.pts) {
          const sx = gx + (pt.x + 0.5) * cell;
          const sy = gy + side - (pt.y + 0.5) * cell;
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.strokeStyle = theme.axisLine;
        ctx.strokeRect(gx, gy, side, side);

        ctx.fillStyle = gold;
        ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`Shadow 1: Curve 11.a mod ${p}`, gx + side / 2, gy - 16);
        ctx.fillStyle = theme.textMuted;
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(`y² + y ≡ x³ − x² (mod ${p})`, gx + side / 2, gy - 3);

        ctx.fillStyle = theme.textPrimary;
        ctx.font = '700 11.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textBaseline = 'top';
        ctx.fillText(`N_${p} = ${curve.pointCount} pts  ⇒  a_${p} = ${p} − ${curve.pointCount} = ${curve.ap}`, gx + side / 2, gy + side + 10);
      }

      // --- RIGHT: Mirrored Twin-Shadow Chart a_p(E) vs c_p(f) across primes p <= 199 ---
      {
        const padL = splitX + 36;
        const padR = 18;
        const padT = 40;
        const padB = 40;
        const pw = w - padL - padR;
        const ph = h - padT - padB;
        const rows = lang.rows.slice(0, 35); // first 35 primes (up to 149) for crisp clickable bars
        const midY = padT + ph * 0.5;
        const maxAbs = 20;

        lastMirrorLayout = { padL, padT, pw, ph, rows };

        // Center divider
        ctx.strokeStyle = theme.axisLine;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(padL, midY);
        ctx.lineTo(padL + pw, midY);
        ctx.stroke();

        // Hasse bound curves ±2√p (subtle dashed)
        ctx.save();
        ctx.strokeStyle = theme.rayLine;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        rows.forEach((row, i) => {
          const bx = padL + ((i + 0.5) / rows.length) * pw;
          const by = midY - ((2 * Math.sqrt(row.p)) / maxAbs) * (ph * 0.46);
          if (i === 0) ctx.moveTo(bx, by);
          else ctx.lineTo(bx, by);
        });
        ctx.stroke();
        ctx.restore();

        const step = pw / rows.length;
        const barW = Math.max(3, step * 0.68);

        rows.forEach((row, i) => {
          const bx = padL + i * step + (step - barW) / 2;
          const isSel = row.p === opts.selectedPrime;
          const hVal = (row.ap / maxAbs) * (ph * 0.45);

          if (isSel) {
            ctx.fillStyle = theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)';
            ctx.fillRect(padL + i * step, padT, step, ph);
          }

          // Top half: Arithmetic shadow a_p(E) (gold bar)
          ctx.fillStyle = gold;
          ctx.globalAlpha = isSel ? 1 : 0.82;
          const topBarY = hVal >= 0 ? midY - hVal : midY;
          ctx.fillRect(bx, topBarY, barW * 0.48, Math.max(2, Math.abs(hVal)));

          // Side-by-side cyan bar: Modular wave shadow c_p(f) (EXACT same height!)
          ctx.fillStyle = cyan;
          ctx.fillRect(bx + barW * 0.52, topBarY, barW * 0.48, Math.max(2, Math.abs(hVal)));
          ctx.globalAlpha = 1;

          // Prime tick labels every few bars (or selected)
          if (isSel || i % 3 === 0) {
            ctx.fillStyle = isSel ? gold : theme.textMuted;
            ctx.font = isSel ? '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace' : '10px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(String(row.p), bx + barW / 2, padT + ph + 6);
          }
        });

        ctx.strokeStyle = theme.axisLine;
        ctx.strokeRect(padL, padT, pw, ph);

        ctx.fillStyle = theme.textPrimary;
        ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'bottom';
        ctx.fillText('Shadow 1 aₚ (gold)  vs  Shadow 2 cₚ (cyan)  —  click any prime bar!', padL + 2, padT - 15);
        ctx.fillStyle = cyan;
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('Modular Form 11.2.a.a: f(q) = q ∏ (1 − qᵏ)² (1 − q¹¹ᵏ)²', padL + 2, padT - 3);

        ctx.fillStyle = theme.textMuted;
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText('+20', padL - 6, padT + 8);
        ctx.fillText('0', padL - 6, midY);
        ctx.fillText('−20', padL - 6, padT + ph - 8);
      }

      dom.readout.innerHTML = `
        <div class="theory-stat-row">
          <div class="stat-cell"><span class="stat-label">Selected Prime p</span><span class="stat-val mono">${curve.p}</span></div>
          <div class="stat-cell"><span class="stat-label">Curve aₚ = p − Nₚ</span><span class="stat-val mono">${curve.ap}</span></div>
          <div class="stat-cell"><span class="stat-label">Modular Wave cₚ</span><span class="stat-val mono">${curve.cp}</span></div>
          <div class="stat-cell"><span class="stat-label">All Primes ≤ 199</span><span class="stat-val mono">${lang.matchCount}/${lang.totalPrimes} Exact</span></div>
        </div>
        <p class="formula-note">
          <strong>Two completely independent calculations — identical at every prime:</strong>
          <code>f(q) = ${lang.qSeriesText}</code>.
          Robert Langlands' 1967 letter guessed this duality holds universally; Andrew Wiles proved it for semistable elliptic curves in 1995 to solve <strong>Fermat's Last Theorem</strong>.
        </p>
      `;
    }

    // =========================================================================
    // CHAPTER 3: WEIL'S ROSETTA STONE, THE WALL & DEC 2026 FORMAL VERIFICATION
    // =========================================================================
    function renderWall(dom, theme) {
      const { ctx, w, h } = prepCanvas(dom.canvas, 860, 410);
      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, w, h);

      const gold = theme.isDark ? '#fbbf24' : '#d97706';
      const emerald = theme.isDark ? '#34d399' : '#059669';
      const rose = theme.isDark ? '#f472b6' : '#db2777';
      const cyan = theme.accent;

      // Top 3 Columns: Weil's Rosetta Stone (3 Worlds casting the same shadow)
      const padX = 20;
      const gap = 14;
      const colW = (w - padX * 2 - gap * 2) / 3;
      const boxY = 38;
      const boxH = Math.floor(h * 0.50);

      ctx.fillStyle = theme.textSecondary;
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Weil’s Rosetta Stone — Three Mathematical Worlds & Where "The Wall" Stands', w / 2, 26);

      const worlds = [
        {
          title: '1. Number Fields (ℤ)',
          status: 'THE WALL',
          col: rose,
          lines: [
            'Ordinary integers & primes',
            'Elliptic curves mod p (11.a)',
            'Wiles (1995): Fermat’s Last Thm',
            'Gap: no geometric "base curve"',
            '→ General Langlands still open',
          ],
        },
        {
          title: '2. Function Fields (𝔽_q[t])',
          status: 'CRACKS OF LIGHT',
          col: gold,
          lines: [
            'Polynomials over finite fields',
            'Primes ↔ irreducible polynomials',
            'Drinfeld (1974): "Shtukas"',
            'Lafforgue (2002): GL_n proved!',
            '→ Bridge between arithmetic & geo',
          ],
        },
        {
          title: '3. Riemann Surfaces (ℂ)',
          status: 'PROVED 2024!',
          col: emerald,
          lines: [
            'Pure geometry & complex curves',
            'Symmetric waves & D-modules',
            'Gaitsgory, Raskin et al. (2024)',
            '800-page proof (arXiv:2405.03599)',
            '→ Geometric Langlands conquered!',
          ],
        },
      ];

      worlds.forEach((wd, idx) => {
        const bx = padX + idx * (colW + gap);
        ctx.save();
        ctx.fillStyle = theme.isDark ? 'rgba(255,255,255,0.03)' : 'rgba(15,23,42,0.03)';
        ctx.strokeStyle = wd.col;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, boxY, colW, boxH, 9) : ctx.rect(bx, boxY, colW, boxH);
        ctx.fill();
        ctx.stroke();

        // Status pill
        ctx.fillStyle = wd.col;
        ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(wd.status, bx + 12, boxY + 11);

        ctx.fillStyle = theme.textPrimary;
        ctx.font = '700 13.5px system-ui, -apple-system, sans-serif';
        ctx.fillText(wd.title, bx + 12, boxY + 26);

        ctx.fillStyle = theme.textSecondary;
        ctx.font = '11.5px system-ui, -apple-system, sans-serif';
        wd.lines.forEach((ln, li) => {
          ctx.fillText(ln, bx + 12, boxY + 54 + li * 21);
        });
        ctx.restore();
      });

      // Bottom Timeline: 1967 -> 2026 Formal Proof Era
      const tlY = boxY + boxH + 62;
      const tlStart = 44;
      const tlEnd = w - 44;
      ctx.strokeStyle = theme.axisLine;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tlStart, tlY);
      ctx.lineTo(tlEnd, tlY);
      ctx.stroke();

      const milestones = [
        { yr: '1967', top: 'Langlands Letter', bot: '17 pages to Weil', col: cyan },
        { yr: '1972', top: 'IAS Tea', bot: 'Montgomery–Dyson', col: gold },
        { yr: '1995', top: 'Wiles Proof', bot: 'Fermat’s Last Thm', col: cyan },
        { yr: '2017', top: 'Flyspeck', bot: 'Kepler in formal code', col: theme.textMuted },
        { yr: '2024', top: 'Geo. Langlands', bot: '800-page proof', col: emerald },
        { yr: 'Dec 2026', top: 'AI + Lean 4', bot: 'Claims & audits', col: rose },
      ];

      milestones.forEach((ms, i) => {
        const mx = tlStart + ((tlEnd - tlStart) * i) / (milestones.length - 1);
        ctx.fillStyle = ms.col;
        ctx.beginPath();
        ctx.arc(mx, tlY, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = theme.canvasBg;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = '800 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = ms.col;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(ms.yr, mx, tlY - 24);

        ctx.font = '700 11px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = theme.textPrimary;
        ctx.fillText(ms.top, mx, tlY - 11);

        ctx.font = '10.5px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = theme.textMuted;
        ctx.textBaseline = 'top';
        ctx.fillText(ms.bot, mx, tlY + 12);
      });

      dom.readout.innerHTML = `
        <p class="formula-note">
          <strong>The Video’s Closing Question ("Beyond Us"):</strong>
          Just as Thomas Hales’ 2017 Flyspeck project formally machine-verified the Kepler conjecture—and Peter Scholze &amp; Jakob Stix showed how human refereeing can stall on opaque proofs (like the <em>abc</em> controversy)—December 2026’s AI-assisted Lean 4 claims and independent audits (<code>arXiv:2611.37492</code>, <code>2611.38669</code>) point to a new era:
          when a proof crosses "The Wall" at millions of lines, <strong>formal proof checkers (Lean)</strong> let humans verify truth even before we build human intuition for why it works.
        </p>
      `;
    }

    function renderPanel(dom, theme) {
      dom.chapterButtons.forEach((btn) => {
        const active = btn.dataset.shadowChapter === opts.chapter;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      dom.controlStrips.forEach((st) => {
        st.hidden = st.dataset.shadowControls !== opts.chapter;
      });

      if (opts.chapter === 'tea') renderTea(dom, theme);
      else if (opts.chapter === 'langlands') renderLanglands(dom, theme);
      else renderWall(dom, theme);
    }

    function handleCanvasClick(mx, my) {
      if (opts.chapter !== 'langlands' || !lastMirrorLayout) return false;
      const { padL, padT, pw, ph, rows } = lastMirrorLayout;
      if (mx < padL || mx > padL + pw || my < padT || my > padT + ph) return false;
      const idx = Math.floor(((mx - padL) / pw) * rows.length);
      if (idx >= 0 && idx < rows.length) {
        opts.selectedPrime = rows[idx].p;
        return true;
      }
      return false;
    }

    return {
      id: 'shadows',
      opts,
      renderPanel,
      resampleLadders,
      handleCanvasClick,
    };
  }

  return { create };
})();
