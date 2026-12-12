/**
 * PrimeSpace — Number Inspector & Recursive Factorization Diagram Renderer
 */
window.PrimeInspector = (() => {
  'use strict';

  function drawFactorDiagram(canvas, n, theme) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(120, rect.width || 220);
    const cssH = Math.max(120, rect.height || 150);

    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const dots = PrimeMath.buildFactorDiagram(n, theme.isDark);
    const cx = cssW * 0.5;
    const cy = cssH * 0.5;
    const scale = Math.min(cssW, cssH) * 0.44;

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      const x = cx + d.x * scale;
      const y = cy + d.y * scale;
      const r = Math.max(1.4, d.r * scale);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function update(dom, n, state, theme, onSelectPrime, onSelectNumber) {
    const info = PrimeMath.getInfo(n);
    if (!info) return;

    dom.numberValue.textContent = String(info.n);
    dom.numberFormula.textContent = info.n === 1 ? '1 (multiplicative identity)' : `= ${info.formula}`;

    const cls = PrimeMath.getClassification(info);
    dom.numberBadge.textContent = cls;
    dom.numberBadge.dataset.kind = cls.toLowerCase().replace(/\s+/g, '-');

    // Stats
    dom.statOmega.textContent = String(info.omega);
    dom.statBigOmega.textContent = String(info.bigOmega);
    dom.statTau.textContent = String(info.tau);
    dom.statRad.textContent = String(info.rad);

    // Interactive Prime Factor Chips (click a chip to filter multiples of p)
    dom.factorChips.innerHTML = '';
    if (info.factors.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'muted-note';
      empty.textContent = 'No prime factors (unit)';
      dom.factorChips.appendChild(empty);
    } else {
      for (const { p, e } of info.factors) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'factor-chip';
        if (state.filterPrime === p) btn.classList.add('is-active');
        btn.setAttribute(
          'title',
          state.filterPrime === p ? `Clear filter for multiples of ${p}` : `Highlight all multiples of prime ${p}`
        );
        const col = PrimeMath.getPrimeColor(p, theme.isDark);
        btn.style.setProperty('--chip-color', col);

        const dot = document.createElement('span');
        dot.className = 'chip-dot';
        dot.setAttribute('aria-hidden', 'true');

        const lbl = document.createElement('span');
        lbl.textContent = e > 1 ? `${p}${PrimeMath.toSuperscript(e)}` : String(p);

        btn.appendChild(dot);
        btn.appendChild(lbl);
        btn.addEventListener('click', () => onSelectPrime(state.filterPrime === p ? null : p));
        dom.factorChips.appendChild(btn);
      }
    }

    // Divisors list (clickable to jump to any divisor!)
    const divs = PrimeMath.getDivisors(info.n);
    dom.divisorsList.innerHTML = '';
    const maxShown = 24;
    const shown = divs.slice(0, maxShown);
    for (const d of shown) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'divisor-pill';
      if (d === info.n) btn.classList.add('is-current');
      btn.textContent = String(d);
      btn.addEventListener('click', () => onSelectNumber(d));
      dom.divisorsList.appendChild(btn);
    }
    if (divs.length > maxShown) {
      const more = document.createElement('span');
      more.className = 'muted-note';
      more.textContent = `+${divs.length - maxShown} more`;
      dom.divisorsList.appendChild(more);
    }

    // Factorization diagram caption + render
    dom.diagramNote.textContent =
      info.n > 1024 ? 'Prime-ring summary (n > 1024)' : `${info.n} dots grouped recursively by prime factors`;
    drawFactorDiagram(dom.diagramCanvas, info.n, theme);
  }

  return { update, drawFactorDiagram };
})();
