/**
 * View 6: Prime Formulas Lab (f(n) = p_n)
 * Interactive studio comparing exact & asymptotic formulas for the n-th prime:
 *   1. Willans' Exact Closed-Form Formula (with live BigInt step trace for n <= 7)
 *   2. Riemann's Explicit Formula Inversion (via ζ(s) zeros)
 *   3. Cipolla's Asymptotic Formula (with live comparative accuracy chart)
 *   4. Mills' Prime-Generating Formula (hidden-constant curiosity)
 */
window.FormulasView = (() => {
  'use strict';

  function create() {
    const opts = {
      n: 6,
      riemannZeros: 50,
    };

    function formatBigIntOrNum(val) {
      return Number(val).toLocaleString('en-US');
    }

    function drawAccuracyChart(canvas, targetN, theme) {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(260, Math.floor(rect.width || 620));
      const cssH = Math.max(160, Math.floor(rect.height || 210));

      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const padLeft = 56;
      const padRight = 18;
      const padTop = 22;
      const padBottom = 32;
      const plotW = Math.max(100, cssW - padLeft - padRight);
      const plotH = Math.max(80, cssH - padTop - padBottom);

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, cssW, cssH);

      const maxK = Math.max(30, Math.min(1000, Math.round(targetN * 1.25)));
      const maxY = PrimeMath.evalRosserBound(maxK) * 1.05;

      const kToX = (k) => padLeft + ((k - 2) / Math.max(1, maxK - 2)) * plotW;
      const yToS = (y) => padTop + plotH - (y / Math.max(1, maxY)) * plotH;

      // Grid
      ctx.strokeStyle = theme.gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const gy = padTop + (plotH * i) / 4;
        ctx.moveTo(padLeft, gy);
        ctx.lineTo(padLeft + plotW, gy);
      }
      ctx.stroke();

      const steps = Math.min(maxK - 1, 240);

      // Helper to plot curve fn(k)
      function plotLine(fn, color, width, dash) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        if (dash) ctx.setLineDash(dash);
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const k = Math.max(2, Math.round(2 + ((maxK - 2) * i) / steps));
          const sx = kToX(k);
          const sy = yToS(fn(k));
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 1. Rosser Upper Bound: k * (ln k + ln ln k)
      plotLine(
        (k) => PrimeMath.evalRosserBound(k),
        theme.isDark ? 'rgba(244, 114, 182, 0.72)' : 'rgba(219, 39, 119, 0.68)',
        1.4,
        [5, 4]
      );

      // 2. Simple PNT: k * ln k
      plotLine(
        (k) => k * Math.log(k),
        theme.isDark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(100, 116, 139, 0.55)',
        1.3,
        [3, 4]
      );

      // 3. Cipolla Approximation
      plotLine((k) => PrimeMath.evalCipolla(k), theme.accent, 2.0, null);

      // 4. Exact n-th prime p_k
      plotLine(
        (k) => PrimeMath.getNthPrime(k),
        theme.isDark ? '#fbbf24' : '#d97706',
        2.1,
        null
      );

      // Highlight targetN if inside chart range
      if (targetN >= 2 && targetN <= maxK) {
        const tx = kToX(targetN);
        const exactP = PrimeMath.getNthPrime(targetN);
        const cip = PrimeMath.evalCipolla(targetN);

        ctx.save();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(tx, padTop);
        ctx.lineTo(tx, padTop + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = theme.isDark ? '#fbbf24' : '#d97706';
        ctx.beginPath();
        ctx.arc(tx, yToS(exactP), 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.arc(tx, yToS(cip), 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Frame
      ctx.strokeStyle = theme.axisLine;
      ctx.lineWidth = 1;
      ctx.strokeRect(padLeft, padTop, plotW, plotH);

      // Y-axis ticks
      ctx.fillStyle = theme.textMuted;
      ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= 4; i++) {
        const v = (maxY * (4 - i)) / 4;
        ctx.fillText(Math.round(v).toLocaleString('en-US'), padLeft - 7, padTop + (plotH * i) / 4);
      }

      // X-axis ticks
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let i = 0; i <= 4; i++) {
        const k = Math.round(2 + ((maxK - 2) * i) / 4);
        ctx.fillText(`n=${k}`, kToX(k), padTop + plotH + 6);
      }

      // Top Legend
      ctx.font = '600 10.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      const items = [
        { label: 'Exact pₙ', col: theme.isDark ? '#fbbf24' : '#d97706' },
        { label: 'Cipolla f(n)', col: theme.accent },
        { label: 'Rosser upper bound', col: theme.isDark ? '#f472b6' : '#db2777' },
        { label: 'n ln n (PNT)', col: theme.textMuted },
      ];
      let lx = padLeft + 6;
      for (const it of items) {
        ctx.fillStyle = it.col;
        ctx.fillRect(lx, padTop - 12, 10, 3);
        ctx.fillStyle = theme.textSecondary;
        ctx.fillText(it.label, lx + 14, padTop - 5);
        lx += ctx.measureText(it.label).width + 28;
      }
    }

    function renderPanel(dom, theme, callbacks) {
      const n = Math.max(1, Math.min(10000, Math.round(opts.n)));
      const K = opts.riemannZeros;

      const exactP = PrimeMath.getNthPrime(n);
      const cipollaVal = PrimeMath.evalCipolla(n);
      const rosserVal = PrimeMath.evalRosserBound(n);
      const riemannVal = PrimeMath.evalRiemannNthPrime(n, K);
      const willans = PrimeMath.evalWillans(n);

      const cipErrPct = ((cipollaVal - exactP) / exactP) * 100;
      const riemErr = riemannVal - exactP;

      // Update live comparison metrics
      dom.exactVal.textContent = formatBigIntOrNum(exactP);
      dom.exactSub.textContent = `p_${n} (100% exact)`;

      if (willans.computed) {
        dom.willansVal.textContent = formatBigIntOrNum(willans.value);
        dom.willansSub.textContent = `Exact · 2^${n} = ${willans.maxI} terms`;
      } else {
        dom.willansVal.textContent = 'Exact*';
        dom.willansSub.textContent = `Needs (${willans.maxI - 1})! ≈ 10^${formatBigIntOrNum(willans.factorialDigits)} digits`;
      }

      dom.riemannVal.textContent = riemannVal.toFixed(2);
      dom.riemannSub.textContent = `K=${K} zeros · Δ = ${riemErr >= 0 ? '+' : ''}${riemErr.toFixed(2)}`;

      dom.cipollaVal.textContent = cipollaVal.toFixed(1);
      dom.cipollaSub.textContent = `${cipErrPct >= 0 ? '+' : ''}${cipErrPct.toFixed(2)}% error`;

      // Willans live breakdown
      if (willans.computed) {
        const previewLimit = Math.min(willans.steps.length, exactP + 4);
        const onesCount = exactP - 1;
        let rowsHtml = '';
        for (let idx = 0; idx < previewLimit; idx++) {
          const s = willans.steps[idx];
          const cls = s.i === exactP ? 'is-target-prime' : s.isPrimeOrOne ? 'is-prime-step' : '';
          rowsHtml += `<tr class="${cls}">
            <td class="mono">${s.i}</td>
            <td class="mono">${s.isPrimeOrOne ? '1 ✓' : '0'}</td>
            <td class="mono">${s.denom}</td>
            <td class="mono">${s.term}</td>
          </tr>`;
        }
        const remaining = willans.steps.length - previewLimit;
        if (remaining > 0) {
          rowsHtml += `<tr class="muted-row"><td colspan="4" class="mono">… ${remaining} remaining terms (i = ${previewLimit + 1}..${willans.maxI}) all evaluate to 0</td></tr>`;
        }
        dom.willansTrace.innerHTML = `
          <p class="formula-note">
            Evaluated live with exact <code>BigInt</code> Wilson factorials:
            <strong>1 + (${onesCount} ones + ${willans.maxI - onesCount} zeros) = ${willans.value}</strong>.
            The outer floor switches from <code>1</code> to <code>0</code> the exact moment <code>i = ${exactP}</code>!
          </p>
          <div class="trace-table-wrap">
            <table class="trace-table">
              <thead>
                <tr>
                  <th>i</th>
                  <th>Wilson detector</th>
                  <th>1 + π(i)</th>
                  <th>⌊(n / denom)<sup>1/n</sup>⌋</th>
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `;
      } else {
        dom.willansTrace.innerHTML = `
          <p class="formula-note">
            For <strong>n = ${n}</strong>, Willans' formula sums up to <code>2<sup>${n}</sup></code> and computes
            <code>(2<sup>${n}</sup> − 1)!</code>, which has roughly <strong>${formatBigIntOrNum(willans.factorialDigits)} digits</strong>!
            Drop <strong>n ≤ 7</strong> above to watch Willans' formula execute live step-by-step.
          </p>
        `;
      }

      // Cipolla term-by-term live breakdown
      if (n >= 3) {
        const lnN = Math.log(n);
        const lnLnN = Math.log(lnN);
        const t1 = n * lnN;
        const t2 = n * lnLnN;
        const t3 = -n;
        const t4 = (n * (lnLnN - 2)) / lnN;
        dom.cipollaBreakdown.innerHTML = `
          <div class="term-pills mono">
            <span>n·ln n = ${t1.toFixed(1)}</span>
            <span>+ n·ln(ln n) = +${t2.toFixed(1)}</span>
            <span>− n = ${t3.toFixed(1)}</span>
            <span>+ corr = ${t4 >= 0 ? '+' : ''}${t4.toFixed(1)}</span>
            <span class="term-result">= ${cipollaVal.toFixed(2)}  (Rosser bound: ${rosserVal.toFixed(1)})</span>
          </div>
        `;
      } else {
        dom.cipollaBreakdown.innerHTML = `<p class="formula-note">Asymptotic expansion applies for n ≥ 3 (small primes: p₁ = 2, p₂ = 3).</p>`;
      }

      // Riemann live breakdown
      dom.riemannBreakdown.innerHTML = `
        <p class="formula-note">
          At <strong>x = ${exactP}</strong>: smooth Riemann <code>R(${exactP}) = ${PrimeMath.evalRiemannR(exactP).toFixed(3)}</code>
          vs. exact <code>π(${exactP}) = ${n}</code>.
          Inverting with <strong>K = ${K}</strong> zeta zeros yields <strong>f(${n}) ≈ ${riemannVal.toFixed(2)}</strong>
          (nearest integer: <strong>${Math.round(riemannVal)}</strong>, actual p<sub>${n}</sub> = <strong>${exactP}</strong>).
        </p>
      `;

      // Wire inspect button
      dom.inspectBtn.disabled = exactP > PrimeMath.MAX_LIMIT;
      dom.inspectBtn.textContent =
        exactP <= PrimeMath.MAX_LIMIT ? `Inspect p_${n} = ${exactP}` : `p_${n} > ${PrimeMath.MAX_LIMIT}`;
      dom.inspectBtn.onclick = () => {
        if (exactP <= PrimeMath.MAX_LIMIT && callbacks.onInspectPrime) {
          callbacks.onInspectPrime(exactP);
        }
      };

      // Render comparative accuracy chart
      drawAccuracyChart(dom.chartCanvas, n, theme);
    }

    return {
      id: 'formulas',
      opts,
      renderPanel,
      drawAccuracyChart,
    };
  }

  return { create };
})();
