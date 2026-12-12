/**
 * PrimeSpace — Application Controller
 * Manages state, theme synchronization, views, pointer interactions, sweep animation, and PNG export.
 */
(() => {
  'use strict';

  const state = {
    viewId: 'spirals', // 'scatter' | 'lattice3d' | 'vector' | 'predictor' | 'zeta' | 'formulas' | 'theories' | 'shadows' | 'spirals'
    maxN: 113,
    selectedN: 127,
    hoveredN: null,
    filterType: 'all', // 'all' | 'primes' | 'prime-powers' | 'semiprimes' | 'squarefree' | 'highly-composite'
    filterPrime: null,
    themeMode: 'auto', // 'auto' | 'dark' | 'light'
    isSweeping: false,
    sweepN: null,
    sweepAccumulator: 0,
    isAnimatingZeros: false,
    zerosAccumulator: 0,
  };

  const views = {
    scatter: ScatterView.create(),
    lattice3d: Lattice3DView.create(),
    vector: VectorView.create(),
    predictor: PredictorView.create(),
    zeta: ZetaView.create(),
    formulas: FormulasView.create(),
    theories: TheoriesView.create(),
    shadows: ShadowsView.create(),
    spirals: SpiralsView.create(),
  };

  // Famous mathematical gems for the "✦ Gem" discovery tour
  const NUMBER_GEMS = [
    { n: 1729, note: 'Hardy–Ramanujan taxicab number: smallest sum of two cubes in 2 ways (1³+12³ = 9³+10³) = 7 × 13 × 19.' },
    { n: 2520, note: 'Smallest integer divisible by every number 1 through 10 (2³ × 3² × 5 × 7).' },
    { n: 127, note: 'Mersenne prime (2⁷ − 1) sitting at the end of the famous 14-integer gap after 113.' },
    { n: 41, note: 'Seed of Euler’s prime polynomial k² + k + 41, which hits 40 consecutive primes!' },
    { n: 2310, note: '5th primorial (2 × 3 × 5 × 7 × 11) — product of the first 5 primes.' },
    { n: 496, note: '3rd perfect number (2⁴ × 31): equals the sum of its proper divisors.' },
    { n: 360, note: 'Highly composite champion with 24 divisors (2³ × 3² × 5) — why a circle has 360°.' },
    { n: 8191, note: 'Mersenne prime (2¹³ − 1) — a solitary prime bell!' },
    { n: 60, note: 'Superior highly composite Babylonian base (2² × 3 × 5) — sounds like a warm C-major triad!' },
    { n: 5040, note: '7! = 2⁴ × 3² × 5 × 7 — Plato’s favorite number with 60 divisors.' },
  ];
  let gemIdx = 0;

  /**
   * Smart query parser for the Inspector: accepts plain integers ("360"),
   * nth-prime notation ("p25", "P100"), or prime-power expressions ("2^3 * 3^2").
   */
  function parseNumberQuery(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;

    // nth prime syntax: p100 or P25
    const pMatch = s.match(/^[pP]\s*(\d+)$/);
    if (pMatch) {
      const k = Number(pMatch[1]);
      if (k >= 1 && k <= 1754) return PrimeMath.getNthPrime(k);
      return null;
    }

    // Safe arithmetic factorization expression: digits, ^, *, ×, x, spaces
    if (/^[\d\s*^×x]+$/i.test(s) && /[*^×x]/i.test(s)) {
      const parts = s.split(/[*×x]/i).map((t) => t.trim()).filter(Boolean);
      let prod = 1;
      for (const part of parts) {
        if (part.includes('^')) {
          const [bStr, eStr] = part.split('^');
          const b = Number(bStr.trim());
          const e = Number(eStr.trim());
          if (!Number.isFinite(b) || !Number.isFinite(e) || e < 0 || e > 20) return null;
          prod *= Math.pow(b, e);
        } else {
          const v = Number(part);
          if (!Number.isFinite(v)) return null;
          prod *= v;
        }
        if (prod > PrimeMath.MAX_LIMIT) return PrimeMath.MAX_LIMIT;
      }
      return Math.round(prod);
    }

    const num = Number(s);
    if (Number.isFinite(num) && num >= 1) return Math.round(num);
    return null;
  }

  const $ = (id) => document.getElementById(id);

  const canvas = $('plot-canvas');
  const ctx = canvas.getContext('2d');
  const tooltip = $('plot-tooltip');
  const stageEl = $('stage-container');

  const inspectorDom = {
    numberValue: $('insp-number'),
    numberFormula: $('insp-formula'),
    numberBadge: $('insp-badge'),
    statOmega: $('stat-omega'),
    statBigOmega: $('stat-big-omega'),
    statTau: $('stat-tau'),
    statRad: $('stat-rad'),
    factorChips: $('insp-factor-chips'),
    divisorsList: $('insp-divisors'),
    diagramCanvas: $('diagram-canvas'),
    diagramNote: $('diagram-note'),
  };

  const formulasDom = {
    stage: $('formulas-stage'),
    exactVal: $('fm-exact-val'),
    exactSub: $('fm-exact-sub'),
    willansVal: $('fm-willans-val'),
    willansSub: $('fm-willans-sub'),
    riemannVal: $('fm-riemann-val'),
    riemannSub: $('fm-riemann-sub'),
    cipollaVal: $('fm-cipolla-val'),
    cipollaSub: $('fm-cipolla-sub'),
    willansTrace: $('willans-trace'),
    cipollaBreakdown: $('cipolla-breakdown'),
    riemannBreakdown: $('riemann-breakdown'),
    chartCanvas: $('formula-accuracy-canvas'),
    inspectBtn: $('btn-formula-inspect'),
  };

  const theoriesDom = {
    stage: $('theories-stage'),
    title: $('theory-title'),
    badge: $('theory-badge'),
    blurb: $('theory-blurb'),
    canvas: $('theory-canvas'),
    readout: $('theory-readout'),
    selectorButtons: Array.from(document.querySelectorAll('.theory-pill[data-theory]')),
    controlStrips: Array.from(document.querySelectorAll('.theory-ctrl-strip[data-theory-controls]')),
  };

  const shadowsDom = {
    stage: $('shadows-stage'),
    canvas: $('shadows-canvas'),
    readout: $('shadows-readout'),
    chapterButtons: Array.from(document.querySelectorAll('[data-shadow-chapter]')),
    controlStrips: Array.from(document.querySelectorAll('[data-shadow-controls]')),
  };

  const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');

  function isDarkActive() {
    if (state.themeMode === 'dark') return true;
    if (state.themeMode === 'light') return false;
    return darkMedia.matches;
  }

  function getCanvasTheme() {
    const isDark = isDarkActive();
    if (isDark) {
      return {
        isDark: true,
        canvasBg: '#0b101b',
        gridLine: 'rgba(148, 163, 184, 0.11)',
        axisLine: 'rgba(148, 163, 184, 0.36)',
        rayLine: 'rgba(148, 163, 184, 0.22)',
        chordLine: 'rgba(148, 163, 184, 0.17)',
        textPrimary: '#f1f5f9',
        textSecondary: '#cbd5e1',
        textMuted: '#94a3b8',
        accent: '#38bdf8',
        accentSoft: 'rgba(251, 191, 36, 0.42)',
        hoverRing: '#f8fafc',
      };
    }
    return {
      isDark: false,
      canvasBg: '#faf9f5',
      gridLine: 'rgba(15, 23, 42, 0.08)',
      axisLine: 'rgba(15, 23, 42, 0.34)',
      rayLine: 'rgba(15, 23, 42, 0.18)',
      chordLine: 'rgba(15, 23, 42, 0.13)',
      textPrimary: '#0f172a',
      textSecondary: '#334155',
      textMuted: '#64748b',
      accent: '#0284c7',
      accentSoft: 'rgba(217, 119, 6, 0.42)',
      hoverRing: '#0f172a',
    };
  }

  function applyTheme() {
    const root = document.documentElement;
    if (state.themeMode === 'auto') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', state.themeMode);
    }
    const themeBtn = $('btn-theme');
    const labels = { auto: 'Theme: Auto', dark: 'Theme: Dark', light: 'Theme: Light' };
    themeBtn.textContent = labels[state.themeMode];
    buildQuickPrimes();
    syncInspector();
    requestRender();
  }

  // Handle OS color scheme changes live (per Modern Web Guidance)
  darkMedia.addEventListener('change', () => {
    if (state.themeMode === 'auto') {
      syncInspector();
      requestRender();
    }
  });

  // Canvas sizing with crisp DPR
  let cssWidth = 800;
  let cssHeight = 600;

  function resizeCanvas() {
    const rect = stageEl.getBoundingClientRect();
    cssWidth = Math.max(260, Math.floor(rect.width));
    cssHeight = Math.max(260, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    requestRender();
  }

  let rafPending = false;
  let lastFrameTime = performance.now();

  function requestRender() {
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(frame);
    }
  }

  function frame(now) {
    rafPending = false;
    const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    // Advance sweep animation if active
    if (state.isSweeping) {
      const rate = Math.max(12, state.maxN / 6.5); // finishes in ~6.5s
      state.sweepAccumulator += dt * rate;
      if (state.sweepAccumulator >= 1) {
        const inc = Math.floor(state.sweepAccumulator);
        state.sweepAccumulator -= inc;
        state.sweepN = Math.min(state.maxN, (state.sweepN || 1) + inc);
        state.selectedN = state.sweepN;
        PrimeAudio.playNumber(state.sweepN, { duration: 0.16 });
        syncInspector();
        updateSweepUI();
      }
      if (state.sweepN >= state.maxN) {
        stopSweep();
      }
    }

    // Advance zeta-zeros animation if active
    if (state.isAnimatingZeros) {
      state.zerosAccumulator += dt * 15; // 0 -> 100 in ~6.6s
      if (state.zerosAccumulator >= 1) {
        const inc = Math.floor(state.zerosAccumulator);
        state.zerosAccumulator -= inc;
        const nextK = Math.min(100, views.zeta.opts.numZeros + inc);
        setZetaZeros(nextK);
        if (nextK >= 100) {
          stopZeroAnimation();
        }
      }
    }

    // Advance Story Director camera choreography if playing
    const storyTicked = story.tick(dt);

    const activeView = views[state.viewId];
    const theme = getCanvasTheme();

    if (state.viewId === 'formulas') {
      activeView.renderPanel(formulasDom, theme, {
        onInspectPrime: (p) => {
          jumpToNumber(p);
        },
      });
    } else if (state.viewId === 'theories') {
      activeView.renderPanel(theoriesDom, theme);
    } else if (state.viewId === 'shadows') {
      activeView.renderPanel(shadowsDom, theme);
    } else {
      activeView.render(ctx, cssWidth, cssHeight, state, theme, dt);
    }

    // Keep animating if 3D auto-rotate, sweep, zeta zeros animation, or story playback is running
    if (
      state.isSweeping ||
      state.isAnimatingZeros ||
      storyTicked ||
      story.isPlaying() ||
      (state.viewId === 'lattice3d' && views.lattice3d.opts.autoRotate)
    ) {
      requestRender();
    }
  }

  function syncForecastCard() {
    const pred = views.predictor.getPrediction(state);
    $('pred-frontier').textContent = String(pred.afterN);

    const nextEl = $('pred-next-prime');
    const badgeEl = $('pred-guarantee');
    const summaryEl = $('pred-summary');
    const advanceBtn = $('btn-advance-prime');

    if (pred.nextPredicted) {
      const cand = pred.nextPredicted;
      nextEl.textContent = String(cand.n);
      nextEl.classList.toggle('is-false', cand.isFalsePositive);

      const gapFromLast = cand.n - pred.lastPrime;
      const eliminated = cand.n - pred.afterN - 1;
      $('pred-gap').textContent = `+${gapFromLast}`;
      $('pred-eliminated').textContent = String(eliminated);
      $('pred-pnt').textContent = pred.pntEstimate.toFixed(1);

      if (cand.isFalsePositive) {
        const realInfo = PrimeMath.getInfo(cand.n);
        badgeEl.textContent = 'False Gap';
        badgeEl.dataset.kind = 'false';
        summaryEl.textContent = `Wave cutoff p ≤ ${pred.waveLimit} missed ${cand.n} = ${realInfo.formula} (needs wave ${realInfo.spf} ≤ √${cand.n}). True next prime is ${pred.actualNextPrime}.`;
      } else {
        badgeEl.textContent = pred.exactGuarantee ? 'Exact (√n)' : 'Zero-Hit';
        badgeEl.dataset.kind = 'prime';
        summaryEl.textContent =
          eliminated === 0
            ? `Projected waves from ${pred.activePrimes.length} primes ≤ ${pred.waveLimit} immediately leave ${cand.n} untouched (0 hits → exact next prime).`
            : `${pred.activePrimes.length} projected prime waves (p ≤ ${pred.waveLimit}) strike all ${eliminated} composites after ${pred.afterN}, leaving ${cand.n} as the first open channel.`;
      }

      advanceBtn.disabled = false;
      advanceBtn.textContent = `Advance → ${pred.actualNextPrime || cand.n}`;
      advanceBtn.dataset.targetN = String(pred.actualNextPrime || cand.n);
    } else {
      nextEl.textContent = pred.actualNextPrime ? String(pred.actualNextPrime) : '—';
      nextEl.classList.remove('is-false');
      badgeEl.textContent = 'Beyond Horizon';
      summaryEl.textContent = `Next prime lies beyond current forecast window (actual: ${pred.actualNextPrime}).`;
      advanceBtn.disabled = !pred.actualNextPrime;
      if (pred.actualNextPrime) {
        advanceBtn.textContent = `Advance → ${pred.actualNextPrime}`;
        advanceBtn.dataset.targetN = String(pred.actualNextPrime);
      }
    }
  }

  function syncInspector() {
    syncForecastCard();
    const targetN = state.hoveredN != null ? state.hoveredN : state.selectedN;
    const theme = getCanvasTheme();
    PrimeInspector.update(
      inspectorDom,
      targetN,
      state,
      theme,
      (primeFilter) => {
        state.filterPrime = primeFilter;
        updateFilterPrimePill();
        buildQuickPrimes();
        syncInspector();
        requestRender();
      },
      (newN) => {
        jumpToNumber(newN);
      }
    );
  }

  function updateFilterPrimePill() {
    const pill = $('active-prime-filter');
    if (state.filterPrime && state.filterPrime > 1) {
      pill.hidden = false;
      $('active-prime-label').textContent = `Multiples of ${state.filterPrime}`;
    } else {
      pill.hidden = true;
    }
  }

  function setZetaZeros(k) {
    const clamped = Math.max(0, Math.min(100, Math.round(k)));
    views.zeta.opts.numZeros = clamped;
    const slider = $('zeta-zeros-range');
    slider.value = String(clamped);
    $('zeta-zeros-val').textContent = `K = ${clamped}`;
    updateRangeProgress(slider);
    requestRender();
  }

  function startZeroAnimation() {
    state.isAnimatingZeros = true;
    state.zerosAccumulator = 0;
    setZetaZeros(0);
    const btn = $('btn-animate-zeros');
    btn.textContent = 'Stop Zero Sweep';
    btn.setAttribute('aria-pressed', 'true');
    btn.classList.add('is-active');
    requestRender();
  }

  function stopZeroAnimation() {
    state.isAnimatingZeros = false;
    const btn = $('btn-animate-zeros');
    btn.textContent = 'Animate Zeros 0→100';
    btn.setAttribute('aria-pressed', 'false');
    btn.classList.remove('is-active');
    requestRender();
  }

  function jumpToNumber(n, gemNote = null) {
    const clamped = Math.max(1, Math.min(PrimeMath.MAX_LIMIT, Math.round(n)));
    if (
      clamped > state.maxN &&
      state.viewId !== 'predictor' &&
      state.viewId !== 'zeta' &&
      state.viewId !== 'formulas' &&
      state.viewId !== 'theories' &&
      state.viewId !== 'shadows' &&
      state.viewId !== 'spirals'
    ) {
      setMaxN(clamped);
    }
    state.selectedN = clamped;
    $('jump-input').value = String(clamped);
    const factEl = $('insp-gem-fact');
    if (gemNote) {
      factEl.textContent = gemNote;
      factEl.hidden = false;
    } else {
      const matchedGem = NUMBER_GEMS.find((g) => g.n === clamped);
      if (matchedGem) {
        factEl.textContent = matchedGem.note;
        factEl.hidden = false;
      } else {
        factEl.hidden = true;
      }
    }
    PrimeAudio.playNumber(clamped, { force: true });
    syncInspector();
    requestRender();
  }

  function setMaxN(val) {
    const clamped = Math.max(10, Math.min(5000, Math.round(val)));
    state.maxN = clamped;
    if (state.selectedN > clamped && state.viewId !== 'predictor' && state.viewId !== 'zeta') state.selectedN = clamped;
    $('range-max-n').value = String(clamped);
    $('input-max-n').value = String(clamped);
    updateRangeProgress($('range-max-n'));
    if (state.isSweeping && state.sweepN > clamped) {
      state.sweepN = clamped;
    }
    syncInspector();
    requestRender();
  }

  // Dynamic webkit range fallback progress variable (per Modern Web Guidance)
  function updateRangeProgress(el) {
    if (!el) return;
    const min = Number(el.min || 0);
    const max = Number(el.max || 100);
    const val = Number(el.value || 0);
    const pct = ((val - min) / Math.max(1, max - min)) * 100;
    el.style.setProperty('--progress', `${pct}%`);
  }

  function startSweep() {
    state.isSweeping = true;
    state.sweepN = 1;
    state.sweepAccumulator = 0;
    updateSweepUI();
    requestRender();
  }

  function stopSweep() {
    state.isSweeping = false;
    state.sweepN = null;
    updateSweepUI();
    requestRender();
  }

  function updateSweepUI() {
    const btn = $('btn-sweep');
    if (state.isSweeping) {
      btn.textContent = `Stop (${state.sweepN}/${state.maxN})`;
      btn.setAttribute('aria-pressed', 'true');
      btn.classList.add('is-active');
    } else {
      btn.textContent = 'Animate 1→N';
      btn.setAttribute('aria-pressed', 'false');
      btn.classList.remove('is-active');
    }
  }

  function switchView(viewId, { fromStory = false } = {}) {
    if (!views[viewId]) return;
    if (!fromStory && story.isActive()) {
      story.stop();
    }
    state.viewId = viewId;

    // Update tablist ARIA states
    document.querySelectorAll('.view-tab').forEach((tab) => {
      const active = tab.dataset.view === viewId;
      tab.setAttribute('aria-selected', String(active));
      tab.classList.toggle('is-active', active);
    });

    // Toggle view-specific option panels
    document.querySelectorAll('.view-opts').forEach((panel) => {
      panel.hidden = panel.dataset.viewOpts !== viewId;
    });

    // Toggle canvas stage vs HTML lab panels
    const isFormulas = viewId === 'formulas';
    const isTheories = viewId === 'theories';
    const isShadows = viewId === 'shadows';
    const isHtmlPanel = isFormulas || isTheories || isShadows;
    formulasDom.stage.hidden = !isFormulas;
    theoriesDom.stage.hidden = !isTheories;
    shadowsDom.stage.hidden = !isShadows;
    canvas.hidden = isHtmlPanel;
    document.querySelector('.stage-hud').hidden = isHtmlPanel;
    $('canvas-hint').hidden = isHtmlPanel;

    // Update legend & hint
    const hints = {
      scatter: 'Scroll to zoom · Drag to pan · Click any column/dot to inspect · Shapes: ● e=1, ◎ e=2, ◆ e≥3',
      lattice3d: 'Drag to orbit 3D lattice · Scroll to zoom · Click any node to trace its divisor lattice',
      vector: 'Scroll to zoom · Drag to pan · Hover or click any number to trace its prime vector walk from 1',
      predictor: 'Drag horizontally to pan · Scroll to zoom · Known prime waves project past N — first 0-hit beam is the next prime!',
      zeta: 'Drag horizontally to pan · Scroll to zoom · Slide K zeros (0→100) to watch Riemann zeta waves build the prime staircase!',
      formulas: '',
      theories: '',
      shadows: '',
      spirals: 'Scroll to zoom · Drag to pan · Watch 20 galactic arms morph into 280 arms as you zoom Polar Primes, or switch to Ulam / Sacks!',
    };
    $('canvas-hint').textContent = hints[viewId];

    // Update prime legend visibility
    hideTooltip();
    requestRender();
  }

  function showTooltip(hit, clientX, clientY) {
    const info = PrimeMath.getInfo(hit.n);
    if (!info) return;
    const rect = stageEl.getBoundingClientRect();
    let extra = '';
    if (hit.factor) {
      extra = ` · factor ${hit.factor.p}${hit.factor.e > 1 ? PrimeMath.toSuperscript(hit.factor.e) : ''}`;
    } else if (hit.coords) {
      extra = ` · coords ${hit.coords}${hit.cellCount > 1 ? ` (${hit.cellCount} nums)` : ''}`;
    } else if (hit.predStatus) {
      extra = ` · ${hit.predStatus}`;
    } else if (hit.zetaStatus) {
      extra = ` · ${hit.zetaStatus}`;
    }
    tooltip.innerHTML = `<strong>${info.n}</strong> = <span class="mono">${info.formula}</span><span class="tt-meta">${extra}</span>`;
    tooltip.hidden = false;

    const x = clientX - rect.left + 14;
    const y = clientY - rect.top - 12;
    const maxX = rect.width - tooltip.offsetWidth - 12;
    const maxY = rect.height - tooltip.offsetHeight - 12;
    tooltip.style.transform = `translate(${Math.max(8, Math.min(maxX, x))}px, ${Math.max(8, Math.min(maxY, y))}px)`;
  }

  function hideTooltip() {
    tooltip.hidden = true;
  }

  // Pointer events on canvas
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    views[state.viewId].onPointerDown(e.clientX - rect.left, e.clientY - rect.top);
    canvas.classList.add('is-dragging');
  });

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const activeView = views[state.viewId];

    const dragged = activeView.onPointerMove(mx, my);
    if (dragged) {
      hideTooltip();
      requestRender();
      return;
    }

    const hit = activeView.hitTest(mx, my, state);
    if (hit) {
      if (state.hoveredN !== hit.n) {
        state.hoveredN = hit.n;
        PrimeAudio.playNumber(hit.n, { duration: 0.2 });
        syncInspector();
        requestRender();
      }
      showTooltip(hit, e.clientX, e.clientY);
      canvas.style.cursor = 'pointer';
    } else {
      if (state.hoveredN !== null) {
        state.hoveredN = null;
        syncInspector();
        requestRender();
      }
      hideTooltip();
      canvas.style.cursor = 'grab';
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const activeView = views[state.viewId];
    const wasDrag = activeView.onPointerUp();
    canvas.classList.remove('is-dragging');

    if (!wasDrag) {
      const hit = activeView.hitTest(mx, my, state);
      if (hit) {
        jumpToNumber(hit.n);
      }
    }
  });

  canvas.addEventListener('pointerleave', () => {
    if (state.hoveredN !== null) {
      state.hoveredN = null;
      syncInspector();
      requestRender();
    }
    hideTooltip();
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      views[state.viewId].onWheel(e.deltaY, e.clientX - rect.left, e.clientY - rect.top, cssWidth, cssHeight);
      requestRender();
    },
    { passive: false }
  );

  canvas.addEventListener('dblclick', () => {
    views[state.viewId].resetCamera();
    requestRender();
  });

  // Wire up Tabs
  document.querySelectorAll('.view-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchView(tab.dataset.view));
  });

  // Wire up Global Controls
  $('range-max-n').addEventListener('input', (e) => setMaxN(Number(e.target.value)));
  $('input-max-n').addEventListener('change', (e) => setMaxN(Number(e.target.value)));

  document.querySelectorAll('.preset-n').forEach((btn) => {
    btn.addEventListener('click', () => setMaxN(Number(btn.dataset.n)));
  });

  $('filter-type').addEventListener('change', (e) => {
    state.filterType = e.target.value;
    requestRender();
  });

  $('clear-prime-filter').addEventListener('click', () => {
    state.filterPrime = null;
    updateFilterPrimePill();
    buildQuickPrimes();
    syncInspector();
    requestRender();
  });

  $('jump-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const parsed = parseNumberQuery($('jump-input').value);
    if (parsed !== null) {
      jumpToNumber(parsed);
    }
  });

  $('btn-gem').addEventListener('click', () => {
    const gem = NUMBER_GEMS[gemIdx % NUMBER_GEMS.length];
    gemIdx++;
    jumpToNumber(gem.n, gem.note);
  });

  $('btn-play-chord').addEventListener('click', () => {
    if (!PrimeAudio.isEnabled()) {
      PrimeAudio.toggle();
      $('btn-sound').textContent = '♪ Sound: On';
      $('btn-sound').setAttribute('aria-pressed', 'true');
      $('btn-sound').classList.add('is-active');
    }
    PrimeAudio.playNumber(state.selectedN, { force: true, duration: 0.48 });
  });

  $('btn-sound').addEventListener('click', (e) => {
    const on = PrimeAudio.toggle();
    e.currentTarget.textContent = on ? '♪ Sound: On' : '♪ Sound: Off';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    e.currentTarget.classList.toggle('is-active', on);
    if (on) PrimeAudio.playNumber(state.selectedN, { force: true, duration: 0.42 });
  });

  $('btn-prev-n').addEventListener('click', () => jumpToNumber(Math.max(1, state.selectedN - 1)));
  $('btn-next-n').addEventListener('click', () => jumpToNumber(Math.min(state.maxN, state.selectedN + 1)));

  // View 1 (Scatter) Controls
  $('scatter-yscale').addEventListener('change', (e) => {
    views.scatter.opts.yScale = e.target.value;
    requestRender();
  });
  $('scatter-colorby').addEventListener('change', (e) => {
    views.scatter.opts.colorBy = e.target.value;
    requestRender();
  });
  $('scatter-chords').addEventListener('change', (e) => {
    views.scatter.opts.showChords = e.target.checked;
    requestRender();
  });
  $('scatter-rays').addEventListener('change', (e) => {
    views.scatter.opts.showRays = e.target.checked;
    requestRender();
  });
  $('scatter-forecast').addEventListener('change', (e) => {
    views.scatter.opts.showForecast = e.target.checked;
    requestRender();
  });

  // View 4 (Next Prime Predictor) Controls
  $('pred-signal-mode').addEventListener('change', (e) => {
    views.predictor.opts.signalMode = e.target.value;
    requestRender();
  });
  $('pred-wave-mode').addEventListener('change', (e) => {
    const isCustom = e.target.value === 'custom';
    views.predictor.opts.waveCutoffMode = e.target.value;
    $('pred-custom-wave-row').hidden = !isCustom;
    syncForecastCard();
    requestRender();
  });
  $('pred-custom-wave').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    views.predictor.opts.customWaveMax = val;
    $('pred-custom-wave-val').textContent = `p ≤ ${val}`;
    updateRangeProgress(e.target);
    syncForecastCard();
    requestRender();
  });
  $('pred-arcs').addEventListener('change', (e) => {
    views.predictor.opts.showArcs = e.target.checked;
    requestRender();
  });
  $('btn-advance-prime').addEventListener('click', (e) => {
    const targetN = Number(e.currentTarget.dataset.targetN);
    if (Number.isFinite(targetN) && targetN > state.maxN) {
      state.selectedN = targetN;
      $('jump-input').value = String(targetN);
      views.predictor.resetCamera();
      views.zeta.resetCamera();
      setMaxN(targetN);
    }
  });

  // View 5 (Riemann Zeta) Controls
  $('zeta-zeros-range').addEventListener('input', (e) => {
    stopZeroAnimation();
    setZetaZeros(Number(e.target.value));
  });
  document.querySelectorAll('.preset-k').forEach((btn) => {
    btn.addEventListener('click', () => {
      stopZeroAnimation();
      setZetaZeros(Number(btn.dataset.k));
    });
  });
  $('btn-animate-zeros').addEventListener('click', () => {
    if (state.isAnimatingZeros) stopZeroAnimation();
    else startZeroAnimation();
  });
  $('zeta-top-mode').addEventListener('change', (e) => {
    views.zeta.opts.topMode = e.target.value;
    requestRender();
  });
  $('zeta-critical-line').addEventListener('change', (e) => {
    views.zeta.opts.showCriticalLine = e.target.checked;
    requestRender();
  });
  $('zeta-prime-markers').addEventListener('change', (e) => {
    views.zeta.opts.showPrimeMarkers = e.target.checked;
    requestRender();
  });
  $('zeta-forecast').addEventListener('change', (e) => {
    views.zeta.opts.showForecast = e.target.checked;
    requestRender();
  });

  // View 6 (Prime Formulas) Controls
  function setFormulaN(val) {
    const clamped = Math.max(1, Math.min(10000, Math.round(val)));
    views.formulas.opts.n = clamped;
    $('formula-n-input').value = String(clamped);
    const slider = $('formula-n-range');
    slider.value = String(Math.min(1000, clamped));
    updateRangeProgress(slider);
    requestRender();
  }

  $('formula-n-input').addEventListener('change', (e) => setFormulaN(Number(e.target.value)));
  $('formula-n-range').addEventListener('input', (e) => setFormulaN(Number(e.target.value)));
  document.querySelectorAll('.preset-fn').forEach((btn) => {
    btn.addEventListener('click', () => setFormulaN(Number(btn.dataset.fn)));
  });

  $('formula-riemann-k').addEventListener('input', (e) => {
    const k = Number(e.target.value);
    views.formulas.opts.riemannZeros = k;
    $('formula-riemann-k-val').textContent = String(k);
    updateRangeProgress(e.target);
    requestRender();
  });

  $('btn-goto-zeta').addEventListener('click', () => {
    const p = PrimeMath.getNthPrime(views.formulas.opts.n);
    if (p <= 5000) setMaxN(Math.max(30, p));
    setZetaZeros(views.formulas.opts.riemannZeros);
    switchView('zeta');
  });

  // View 7 (Frontier Theories) Controls
  theoriesDom.selectorButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      views.theories.opts.activeTheory = btn.dataset.theory;
      requestRender();
    });
  });

  $('th-gm-x').addEventListener('change', (e) => {
    views.theories.opts.gmX = Math.max(100, Math.min(600000, Number(e.target.value) || 100000));
    requestRender();
  });
  $('th-gm-theta').addEventListener('change', (e) => {
    views.theories.opts.gmTheta = Number(e.target.value);
    requestRender();
  });

  $('th-bias-mod').addEventListener('change', (e) => {
    views.theories.opts.biasMod = Number(e.target.value);
    requestRender();
  });
  $('th-bias-primes').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    views.theories.opts.biasPrimes = val;
    $('th-bias-primes-val').textContent = val.toLocaleString();
    updateRangeProgress(e.target);
    requestRender();
  });

  $('th-gb-max').addEventListener('change', (e) => {
    views.theories.opts.goldbachMax = Number(e.target.value);
    requestRender();
  });
  $('th-gb-even').addEventListener('change', (e) => {
    const v = Math.max(4, Math.min(16000, Number(e.target.value) || 100));
    const even = v - (v % 2);
    views.theories.opts.goldbachSelected = even;
    e.target.value = String(even);
    requestRender();
  });

  $('th-cheb-max').addEventListener('change', (e) => {
    views.theories.opts.chebyshevMax = Number(e.target.value);
    views.theories.opts.chebyshevZoomCrossover = false;
    $('btn-cheb-zoom').classList.remove('is-active');
    $('btn-cheb-zoom').setAttribute('aria-pressed', 'false');
    requestRender();
  });
  $('btn-cheb-zoom').addEventListener('click', (e) => {
    const next = !views.theories.opts.chebyshevZoomCrossover;
    views.theories.opts.chebyshevZoomCrossover = next;
    e.currentTarget.classList.toggle('is-active', next);
    e.currentTarget.setAttribute('aria-pressed', String(next));
    requestRender();
  });

  $('th-gaps-primes').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    views.theories.opts.gapsPrimes = val;
    $('th-gaps-primes-val').textContent = val.toLocaleString();
    updateRangeProgress(e.target);
    requestRender();
  });

  theoriesDom.canvas.addEventListener('click', (e) => {
    const rect = theoriesDom.canvas.getBoundingClientRect();
    if (views.theories.handleCanvasClick(e.clientX - rect.left, e.clientY - rect.top)) {
      $('th-gb-even').value = String(views.theories.opts.goldbachSelected);
      requestRender();
    }
  });

  // View 8 (Shadows & Langlands) Controls
  shadowsDom.chapterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      views.shadows.opts.chapter = btn.dataset.shadowChapter;
      requestRender();
    });
  });

  $('sh-zeros-range').addEventListener('input', (e) => {
    const val = Number(e.target.value);
    views.shadows.opts.zeroCount = val;
    $('sh-zeros-val').textContent = String(val);
    updateRangeProgress(e.target);
    requestRender();
  });

  $('btn-resample-gue').addEventListener('click', () => {
    views.shadows.resampleLadders();
    requestRender();
  });

  // Populate prime dropdown for Elliptic Curve 11.a mod p
  const shPrimeSel = $('sh-prime-select');
  for (const p of PrimeMath.primes) {
    if (p > 149) break;
    const opt = document.createElement('option');
    opt.value = String(p);
    opt.textContent = `p = ${p}`;
    if (p === views.shadows.opts.selectedPrime) opt.selected = true;
    shPrimeSel.appendChild(opt);
  }
  shPrimeSel.addEventListener('change', (e) => {
    views.shadows.opts.selectedPrime = Number(e.target.value);
    requestRender();
  });

  shadowsDom.canvas.addEventListener('click', (e) => {
    const rect = shadowsDom.canvas.getBoundingClientRect();
    if (views.shadows.handleCanvasClick(e.clientX - rect.left, e.clientY - rect.top)) {
      shPrimeSel.value = String(views.shadows.opts.selectedPrime);
      requestRender();
    }
  });

  // View 9 (Prime Spirals) Controls
  function setSpiralCount(val) {
    const clamped = Math.max(500, Math.min(35000, Math.round(val)));
    views.spirals.opts.count = clamped;
    const slider = $('spiral-count');
    slider.value = String(clamped);
    $('spiral-count-val').textContent = clamped.toLocaleString();
    updateRangeProgress(slider);
    requestRender();
  }

  $('spiral-mode').addEventListener('change', (e) => {
    views.spirals.opts.mode = e.target.value;
    views.spirals.resetCamera();
    requestRender();
  });
  $('spiral-count').addEventListener('input', (e) => setSpiralCount(Number(e.target.value)));
  document.querySelectorAll('.preset-sp').forEach((btn) => {
    btn.addEventListener('click', () => setSpiralCount(Number(btn.dataset.sp)));
  });
  $('spiral-color').addEventListener('change', (e) => {
    views.spirals.opts.colorBy = e.target.value;
    requestRender();
  });
  $('spiral-euler').addEventListener('change', (e) => {
    views.spirals.opts.showEulerPoly = e.target.checked;
    requestRender();
  });
  $('spiral-composites').addEventListener('change', (e) => {
    views.spirals.opts.showComposites = e.target.checked;
    requestRender();
  });

  // View 2 (3D Lattice) Controls
  const axisPrimeChoices = [2, 3, 5, 7, 11, 13, 17, 19];
  ['lattice-px', 'lattice-py', 'lattice-pz'].forEach((id, idx) => {
    const sel = $(id);
    const defaultVal = [2, 3, 5][idx];
    for (const p of axisPrimeChoices) {
      const opt = document.createElement('option');
      opt.value = String(p);
      opt.textContent = String(p);
      if (p === defaultVal) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => {
      views.lattice3d.opts.px = Number($('lattice-px').value);
      views.lattice3d.opts.py = Number($('lattice-py').value);
      views.lattice3d.opts.pz = Number($('lattice-pz').value);
      requestRender();
    });
  });

  $('lattice-smooth').addEventListener('change', (e) => {
    views.lattice3d.opts.smoothOnly = e.target.checked;
    requestRender();
  });
  $('lattice-edges').addEventListener('change', (e) => {
    views.lattice3d.opts.showEdges = e.target.checked;
    requestRender();
  });
  $('lattice-labels').addEventListener('change', (e) => {
    views.lattice3d.opts.showLabels = e.target.checked;
    requestRender();
  });
  $('lattice-autorotate').addEventListener('change', (e) => {
    views.lattice3d.opts.autoRotate = e.target.checked;
    requestRender();
  });

  // View 3 (Vector) Controls
  $('vector-basis').addEventListener('change', (e) => {
    views.vector.opts.basis = e.target.value;
    requestRender();
  });
  $('vector-length').addEventListener('change', (e) => {
    views.vector.opts.lengthMode = e.target.value;
    requestRender();
  });
  $('vector-rays').addEventListener('change', (e) => {
    views.vector.opts.showBasisRays = e.target.checked;
    requestRender();
  });
  $('vector-edges').addEventListener('change', (e) => {
    views.vector.opts.showEdges = e.target.checked;
    requestRender();
  });
  $('vector-labels').addEventListener('change', (e) => {
    views.vector.opts.showLabels = e.target.checked;
    requestRender();
  });

  // HUD action buttons
  $('btn-zoom-in').addEventListener('click', () => {
    views[state.viewId].zoomBy(1.28);
    requestRender();
  });
  $('btn-zoom-out').addEventListener('click', () => {
    views[state.viewId].zoomBy(1 / 1.28);
    requestRender();
  });
  $('btn-reset').addEventListener('click', () => {
    views[state.viewId].resetCamera();
    requestRender();
  });
  $('btn-sweep').addEventListener('click', () => {
    if (state.isSweeping) stopSweep();
    else startSweep();
  });
  $('btn-theme').addEventListener('click', () => {
    const order = ['auto', 'dark', 'light'];
    state.themeMode = order[(order.indexOf(state.themeMode) + 1) % order.length];
    applyTheme();
  });
  $('btn-export').addEventListener('click', () => {
    const targetCanvas =
      state.viewId === 'formulas'
        ? formulasDom.chartCanvas
        : state.viewId === 'theories'
          ? theoriesDom.canvas
          : state.viewId === 'shadows'
            ? shadowsDom.canvas
            : canvas;
    const link = document.createElement('a');
    link.download = `primespace-${state.viewId}-N${state.maxN}.png`;
    link.href = targetCanvas.toDataURL('image/png');
    link.click();
  });

  // Quick prime palette bar (click to filter multiples of small primes)
  function buildQuickPrimes() {
    const container = $('quick-primes');
    const small = [2, 3, 5, 7, 11, 13];
    const isDark = isDarkActive();
    container.innerHTML = '';
    for (const p of small) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'prime-swatch';
      if (state.filterPrime === p) btn.classList.add('is-active');
      btn.style.setProperty('--swatch-color', PrimeMath.getPrimeColor(p, isDark));
      btn.textContent = String(p);
      btn.title = `Filter multiples of ${p}`;
      btn.addEventListener('click', () => {
        state.filterPrime = state.filterPrime === p ? null : p;
        updateFilterPrimePill();
        buildQuickPrimes();
        syncInspector();
        requestRender();
      });
      container.appendChild(btn);
    }
  }

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (story.isActive()) {
      if (e.key === 'ArrowRight') { e.preventDefault(); story.next(); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); story.prev(); return; }
      if (e.key === ' ') { e.preventDefault(); story.togglePlay(); return; }
      if (e.key === 'Escape') { e.preventDefault(); story.stop(); return; }
    }
    if (e.key === '1') switchView('scatter');
    else if (e.key === '2') switchView('lattice3d');
    else if (e.key === '3') switchView('vector');
    else if (e.key === '4') switchView('predictor');
    else if (e.key === '5') switchView('zeta');
    else if (e.key === '6') switchView('formulas');
    else if (e.key === '7') switchView('theories');
    else if (e.key === '8') switchView('shadows');
    else if (e.key === '9') switchView('spirals');
    else if (e.key === 'ArrowRight') jumpToNumber(Math.min(state.maxN, state.selectedN + 1));
    else if (e.key === 'ArrowLeft') jumpToNumber(Math.max(1, state.selectedN - 1));
    else if (e.key === 'r' || e.key === 'R') {
      if (views[state.viewId].resetCamera) {
        views[state.viewId].resetCamera();
        requestRender();
      }
    }
  });

  // =========================================================================
  // Cinematic Guided Story Director Wiring
  // =========================================================================
  const storyVeil = $('story-cut-veil');

  function syncStoryUI(snap) {
    const hud = $('story-hud');
    const topBtn = $('btn-story');
    hud.hidden = !snap.active;
    topBtn.setAttribute('aria-pressed', String(snap.active));
    topBtn.textContent = snap.active ? '❚❚ Story Active' : '▶ Story Mode';

    if (!snap.active) return;

    $('story-chapter').textContent = snap.cut.chapter;
    $('story-counter').textContent = `${snap.cutIndex + 1} / ${snap.totalCuts}`;
    $('story-title').textContent = snap.cut.title;
    $('story-caption').textContent = snap.cut.caption;
    $('story-look').textContent = `👁 Focus: ${snap.cut.lookAt}`;
    $('story-progress-fill').style.width = `${(snap.progress * 100).toFixed(1)}%`;

    $('btn-story-play').textContent = snap.playing ? '❚❚ Pause' : '▶ Play';
    $('btn-story-prev').disabled = snap.cutIndex === 0;
    $('btn-story-next').textContent = snap.cutIndex === snap.totalCuts - 1 ? 'Replay ↺' : 'Next ›';

    const dotsWrap = $('story-dots');
    if (dotsWrap.childElementCount !== snap.totalCuts) {
      dotsWrap.innerHTML = '';
      snap.cuts.forEach((c, idx) => {
        const d = document.createElement('button');
        d.type = 'button';
        d.className = 'story-dot';
        d.title = `Cut ${idx + 1}: ${c.title}`;
        d.setAttribute('aria-label', `Jump to cut ${idx + 1}: ${c.title}`);
        d.addEventListener('click', () => story.jumpTo(idx));
        dotsWrap.appendChild(d);
      });
    }
    Array.from(dotsWrap.children).forEach((el, idx) => {
      el.classList.toggle('is-current', idx === snap.cutIndex);
      el.classList.toggle('is-done', idx < snap.cutIndex);
    });
  }

  const story = PrimeStory.create({
    views,
    switchView,
    setMaxN,
    setZetaZeros,
    setSelectedN(n) {
      state.selectedN = n;
      $('jump-input').value = String(n);
      PrimeAudio.playNumber(n, { duration: 0.25 });
      syncInspector();
    },
    setCinemaMode(on) {
      document.body.classList.toggle('is-cinema', on);
      requestAnimationFrame(() => resizeCanvas());
    },
    triggerCutFlash() {
      storyVeil.classList.add('is-flash');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          storyVeil.classList.remove('is-flash');
        });
      });
    },
    updateProgressBar(p) {
      $('story-progress-fill').style.width = `${(p * 100).toFixed(1)}%`;
    },
    syncStoryUI,
    requestRender,
  });

  $('btn-story').addEventListener('click', () => {
    if (story.isActive()) story.stop();
    else story.start(0);
  });
  $('btn-story-exit').addEventListener('click', () => story.stop());
  $('btn-story-prev').addEventListener('click', () => story.prev());
  $('btn-story-play').addEventListener('click', () => story.togglePlay());
  $('btn-story-next').addEventListener('click', () => {
    const snap = story.getSnapshot();
    if (snap.cutIndex === snap.totalCuts - 1) story.jumpTo(0);
    else story.next();
  });

  // Resize observer for crisp canvas layout
  const ro = new ResizeObserver(() => resizeCanvas());
  ro.observe(stageEl);

  // Initial bootstrap — launch cleanly into Guided Story Mode Cut 1 (with 1-click Explore Freely)
  $('range-max-n').value = String(state.maxN);
  $('input-max-n').value = String(state.maxN);
  $('jump-input').value = String(state.selectedN);
  updateRangeProgress($('range-max-n'));
  updateRangeProgress($('pred-custom-wave'));
  updateRangeProgress($('zeta-zeros-range'));
  updateRangeProgress($('formula-n-range'));
  updateRangeProgress($('formula-riemann-k'));
  updateRangeProgress($('th-bias-primes'));
  updateRangeProgress($('th-gaps-primes'));
  updateRangeProgress($('sh-zeros-range'));
  updateRangeProgress($('spiral-count'));
  buildQuickPrimes();
  applyTheme();
  resizeCanvas();
  story.start(0);
})();
