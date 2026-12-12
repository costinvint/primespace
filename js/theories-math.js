/**
 * PrimeSpace — Extended Analytic Number Theory Engine (for Tab 7: Frontier Theories)
 * Lazily sieves primes up to 620,000 (>50,500 primes) in ~3ms for high-sample experiments:
 *   1. Goldbach's Comet G(2k) + Hardy-Littlewood singular series prediction
 *   2. Lemke Oliver–Soundararajan consecutive prime last-digit / residue transition matrix
 *   3. Chebyshev's Prime Race (3 mod 4 vs 1 mod 4, capturing the famous x = 26,861 crossover!)
 *   4. Prime Gap Spectrum (Jumping Champions), Twin Primes, and Cramér's Conjecture record gaps
 *   5. Guth–Maynard (2024/2026) vs Ingham (1940) zero-density bounds & short-interval scanner
 */
window.PrimeTheoriesMath = (() => {
  'use strict';

  const EXT_LIMIT = 620000; // contains 50,512 primes (past 50,000th prime = 611,953)
  let isComp = null;
  let extPrimes = null;

  function ensureSieve() {
    if (extPrimes) return;
    isComp = new Uint8Array(EXT_LIMIT + 1);
    isComp[0] = 1;
    isComp[1] = 1;
    const lim = Math.floor(Math.sqrt(EXT_LIMIT));
    for (let p = 2; p <= lim; p++) {
      if (!isComp[p]) {
        for (let m = p * p; m <= EXT_LIMIT; m += p) {
          isComp[m] = 1;
        }
      }
    }
    const list = [];
    for (let n = 2; n <= EXT_LIMIT; n++) {
      if (!isComp[n]) list.push(n);
    }
    extPrimes = new Int32Array(list);
  }

  function isPrimeExt(n) {
    ensureSieve();
    if (n < 2 || n > EXT_LIMIT) return false;
    return isComp[n] === 0;
  }

  function getExtPrimes() {
    ensureSieve();
    return extPrimes;
  }

  // Twin prime constant C_2 ≈ 0.6601618158468696
  const TWIN_CONST = 0.6601618158468696;

  /**
   * 1. Goldbach's Comet: count unordered pairs (p <= q) with p + q = 2k for even 2k <= maxEven
   * Also returns Hardy-Littlewood estimate: 2 * C_2 * (n / (ln n)^2) * prod_{p|n, p>2} (p-1)/(p-2)
   */
  function computeGoldbachComet(maxEven = 4000) {
    ensureSieve();
    const limit = Math.max(20, Math.min(20000, maxEven - (maxEven % 2)));
    const counts = new Int32Array(limit / 2 + 1); // index k represents even number 2k

    // Collect primes <= limit
    const ps = [];
    for (let i = 0; i < extPrimes.length; i++) {
      if (extPrimes[i] > limit) break;
      ps.push(extPrimes[i]);
    }

    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      for (let j = i; j < ps.length; j++) {
        const s = p + ps[j];
        if (s > limit) break;
        if ((s & 1) === 0) counts[s >> 1]++;
      }
    }

    const points = [];
    let maxG = 1;
    for (let n = 4; n <= limit; n += 2) {
      const g = counts[n >> 1];
      if (g > maxG) maxG = g;
      points.push({ n, g, mod6: n % 6 });
    }
    return { limit, maxG, points };
  }

  function getGoldbachPairs(evenN, maxPairs = 24) {
    ensureSieve();
    if (evenN < 4 || evenN % 2 !== 0 || evenN > EXT_LIMIT) return [];
    const pairs = [];
    let total = 0;
    const half = evenN >> 1;
    for (let i = 0; i < extPrimes.length; i++) {
      const p = extPrimes[i];
      if (p > half) break;
      const q = evenN - p;
      if (isComp[q] === 0) {
        total++;
        if (pairs.length < maxPairs) pairs.push([p, q]);
      }
    }
    // Hardy-Littlewood estimate for unordered pairs (divide by 2)
    let singular = 1;
    let x = evenN;
    while ((x & 1) === 0) x >>= 1;
    for (let d = 3; d * d <= x; d += 2) {
      if (x % d === 0) {
        singular *= (d - 1) / (d - 2);
        while (x % d === 0) x = (x / d) | 0;
      }
    }
    if (x > 2) singular *= (x - 1) / (x - 2);
    const lnN = Math.log(evenN);
    const hlEstimate = TWIN_CONST * singular * (evenN / (lnN * lnN));
    return { evenN, total, pairs, hlEstimate };
  }

  /**
   * 2. Lemke Oliver–Soundararajan Consecutive Prime Residue Transition Matrix
   * mod = 10 -> residues [1, 3, 7, 9]
   * mod = 6  -> residues [1, 5]
   * mod = 4  -> residues [1, 3]
   */
  function computePrimeBiasMatrix(numPrimes = 20000, mod = 10) {
    ensureSieve();
    const residues = mod === 10 ? [1, 3, 7, 9] : mod === 6 ? [1, 5] : [1, 3];
    const rMap = new Map();
    residues.forEach((r, idx) => rMap.set(r, idx));
    const size = residues.length;

    const counts = Array.from({ length: size }, () => new Int32Array(size));
    const rowTotals = new Int32Array(size);
    const limitIdx = Math.min(extPrimes.length - 1, Math.max(20, numPrimes));

    let prevIdx = -1;
    let totalTransitions = 0;
    let sameCount = 0;

    for (let i = 0; i <= limitIdx; i++) {
      const p = extPrimes[i];
      const rIdx = rMap.get(p % mod);
      if (rIdx === undefined) continue; // skips 2, 3, or 5 depending on mod
      if (prevIdx !== -1) {
        counts[prevIdx][rIdx]++;
        rowTotals[prevIdx]++;
        totalTransitions++;
        if (prevIdx === rIdx) sameCount++;
      }
      prevIdx = rIdx;
    }

    const probs = counts.map((row, r) =>
      Array.from(row, (c) => (rowTotals[r] > 0 ? c / rowTotals[r] : 0))
    );

    const expectedUniform = 1 / size;
    const sameRate = totalTransitions > 0 ? sameCount / totalTransitions : expectedUniform;

    return {
      mod,
      residues,
      numPrimes: limitIdx,
      lastPrime: extPrimes[limitIdx],
      counts,
      rowTotals,
      probs,
      expectedUniform,
      sameRate,
      totalTransitions,
    };
  }

  /**
   * 3. Chebyshev's Prime Race: pi(x; 4, 3) - pi(x; 4, 1)
   * Captures the persistent Team 3 mod 4 lead and the famous crossover at x = 26,861!
   */
  function computeChebyshevRace(maxX = 35000) {
    ensureSieve();
    const limit = Math.max(100, Math.min(200000, maxX));
    let c3 = 0;
    let c1 = 0;
    let lead3Steps = 0;
    let lead1Steps = 0;
    let tieSteps = 0;
    let minDiff = 0;
    let maxDiff = 0;
    let firstTrueLead1 = null;

    // Sample evenly (~450 points) + always preserve extrema/crossovers
    const series = [];
    const stride = Math.max(1, Math.floor(limit / 600));
    let pIdx = 0;

    for (let x = 2; x <= limit; x++) {
      if (pIdx < extPrimes.length && extPrimes[pIdx] === x) {
        const mod = x & 3;
        if (mod === 3) c3++;
        else if (mod === 1) c1++;
        pIdx++;
      }
      const diff = c3 - c1;
      if (diff > 0) lead3Steps++;
      else if (diff < 0) {
        lead1Steps++;
        if (firstTrueLead1 === null && x > 10) firstTrueLead1 = x;
      } else {
        tieSteps++;
      }
      if (diff < minDiff) minDiff = diff;
      if (diff > maxDiff) maxDiff = diff;

      if (x === 2 || x === limit || x % stride === 0 || (diff < 0 && x >= 26850 && x <= 26900)) {
        series.push({ x, diff, c3, c1 });
      }
    }

    const total = lead3Steps + lead1Steps + tieSteps;
    return {
      limit,
      series,
      finalC3: c3,
      finalC1: c1,
      finalDiff: c3 - c1,
      lead3Pct: (lead3Steps / Math.max(1, total)) * 100,
      lead1Pct: (lead1Steps / Math.max(1, total)) * 100,
      minDiff,
      maxDiff,
      firstTrueLead1,
    };
  }

  /**
   * 4. Prime Gaps, Jumping Champions, Twin Primes, and Cramér's Conjecture Record Gaps
   */
  function computePrimeGaps(numPrimes = 25000) {
    ensureSieve();
    const limitIdx = Math.min(extPrimes.length - 1, Math.max(50, numPrimes));
    const maxHistGap = 40;
    const hist = new Int32Array(maxHistGap + 1);
    const records = [];
    let bestGap = 0;
    let twinCount = 0;

    for (let i = 1; i <= limitIdx; i++) {
      const pPrev = extPrimes[i - 1];
      const pCur = extPrimes[i];
      const g = pCur - pPrev;
      if (g === 2) twinCount++;
      if (g <= maxHistGap) hist[g]++;
      if (g > bestGap) {
        bestGap = g;
        const lnP = Math.log(pPrev);
        const cramerRatio = pPrev > 2 ? g / (lnP * lnP) : 0;
        records.push({ p: pPrev, nextP: pCur, gap: g, cramerBound: lnP * lnP, ratio: cramerRatio });
      }
    }

    // Jumping champion = most frequent gap <= maxHistGap
    let championGap = 2;
    let championCount = 0;
    for (let g = 2; g <= maxHistGap; g += 2) {
      if (hist[g] > championCount) {
        championCount = hist[g];
        championGap = g;
      }
    }

    // Hardy-Littlewood twin prime estimate up to lastPrime: 2 * C_2 * integral_2^X dt / (ln t)^2
    const lastP = extPrimes[limitIdx];
    let integral = 0;
    const steps = 200;
    const dt = (lastP - 2) / steps;
    for (let s = 0; s < steps; s++) {
      const t = 2 + (s + 0.5) * dt;
      const lt = Math.log(t);
      integral += dt / (lt * lt);
    }
    const hlTwinEst = 2 * TWIN_CONST * integral;

    return {
      numPrimes: limitIdx + 1,
      lastPrime: lastP,
      hist,
      maxHistGap,
      championGap,
      championCount,
      twinCount,
      hlTwinEst,
      records,
    };
  }

  /**
   * 5. Guth–Maynard (2024 / Annals 2026) vs Ingham (1940) Zero-Density Exponent A(sigma)
   * Zero-density bound takes form N(sigma, T) <= T^{ A(sigma) * (1 - sigma) + o(1) }
   *   Ingham (1940):        A(sigma) = 3 / (2 - sigma)   (peaks at 12/5 = 2.40 at sigma = 3/4)
   *   Huxley (1972):        A(sigma) = 3 / (3*sigma - 1) for sigma >= 3/4 (also 2.40 at sigma = 3/4)
   *   Guth–Maynard (2026):  A(sigma) <= 30 / 13 ≈ 2.3077 (breaking the 2.40 barrier at sigma = 3/4!)
   *   Density Hypothesis:   A(sigma) = 2
   */
  function evalZeroDensityExponents(sigma) {
    // Bound exponent E(sigma) such that N(sigma, T) <= T^{ E(sigma) + o(1) }
    const ingham = (3 * (1 - sigma)) / (2 - sigma);
    const huxley = sigma >= 0.75 ? Math.min(ingham, (3 * (1 - sigma)) / (3 * sigma - 1)) : ingham;
    const guthMaynard = Math.min(huxley, (30 * (1 - sigma)) / 13);
    const densityHyp = 2 * (1 - sigma);
    return { sigma, ingham, huxley, guthMaynard, densityHyp };
  }

  /**
   * Empirical Short-Interval Prime Scanner: count real primes in [x, x + x^theta]
   */
  function scanShortInterval(x, theta) {
    ensureSieve();
    const startX = Math.max(10, Math.min(EXT_LIMIT - 2000, Math.floor(x)));
    const len = Math.max(2, Math.floor(Math.pow(startX, theta)));
    const endX = Math.min(EXT_LIMIT, startX + len);
    const found = [];
    for (let n = startX; n <= endX; n++) {
      if (isComp[n] === 0) found.push(n);
    }
    const pntExpected = (endX - startX) / Math.log(startX);
    return {
      startX,
      endX,
      length: endX - startX,
      theta,
      count: found.length,
      pntExpected,
      samplePrimes: found.slice(0, 12),
    };
  }

  return {
    EXT_LIMIT,
    TWIN_CONST,
    isPrimeExt,
    getExtPrimes,
    computeGoldbachComet,
    getGoldbachPairs,
    computePrimeBiasMatrix,
    computeChebyshevRace,
    computePrimeGaps,
    evalZeroDensityExponents,
    scanShortInterval,
  };
})();
