/**
 * PrimeSpace — Core Number Theory & Prime Factorization Engine
 * Fast smallest-prime-factor (SPF) sieve and factorization metadata cache.
 */
window.PrimeMath = (() => {
  'use strict';

  const MAX_LIMIT = 15000;
  const spf = new Int32Array(MAX_LIMIT + 1);
  const primes = [];
  const primeIndex = new Int32Array(MAX_LIMIT + 1); // 1-based index of prime p, 0 if composite

  // Build SPF sieve
  for (let i = 2; i <= MAX_LIMIT; i++) {
    if (spf[i] === 0) {
      spf[i] = i;
      primes.push(i);
      primeIndex[i] = primes.length; // 1 for 2, 2 for 3, 3 for 5, ...
    }
    for (let j = 0; j < primes.length; j++) {
      const p = primes[j];
      const next = i * p;
      if (next > MAX_LIMIT) break;
      spf[next] = p;
      if (p === spf[i]) break;
    }
  }

  const SUPERSCRIPTS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

  function toSuperscript(num) {
    return String(num)
      .split('')
      .map((ch) => SUPERSCRIPTS[ch.charCodeAt(0) - 48] || ch)
      .join('');
  }

  function formatFactors(factors) {
    if (!factors || factors.length === 0) return '1';
    return factors
      .map(({ p, e }) => (e === 1 ? String(p) : `${p}${toSuperscript(e)}`))
      .join(' × ');
  }

  // Cache of analyzed integer records
  const cache = new Array(MAX_LIMIT + 1);

  // Precompute highly composite flags up to MAX_LIMIT
  const highlyComposite = new Uint8Array(MAX_LIMIT + 1);
  let maxDivisorsSoFar = 0;

  function computeRecord(n) {
    if (n === 1) {
      const rec = {
        n: 1,
        factors: [],
        factorMap: new Map(),
        isPrime: false,
        isPrimePower: false,
        isSemiprime: false,
        isSquarefree: true,
        isHighlyComposite: true,
        omega: 0,
        bigOmega: 0,
        tau: 1,
        rad: 1,
        spf: 1,
        lpf: 1,
        formula: '1 (unit)',
      };
      maxDivisorsSoFar = 1;
      highlyComposite[1] = 1;
      return rec;
    }

    const factors = [];
    const factorMap = new Map();
    let x = n;
    let bigOmega = 0;
    let tau = 1;
    let rad = 1;
    let isSquarefree = true;

    while (x > 1) {
      const p = spf[x];
      let e = 0;
      while (x % p === 0) {
        x = (x / p) | 0;
        e++;
      }
      factors.push({ p, e });
      factorMap.set(p, e);
      bigOmega += e;
      tau *= e + 1;
      rad *= p;
      if (e > 1) isSquarefree = false;
    }

    const omega = factors.length;
    const isPrime = omega === 1 && factors[0].e === 1;
    const isPrimePower = omega === 1;
    const isSemiprime = bigOmega === 2;

    if (tau > maxDivisorsSoFar) {
      maxDivisorsSoFar = tau;
      highlyComposite[n] = 1;
    }

    return {
      n,
      factors,
      factorMap,
      isPrime,
      isPrimePower,
      isSemiprime,
      isSquarefree,
      isHighlyComposite: highlyComposite[n] === 1,
      omega,
      bigOmega,
      tau,
      rad,
      spf: factors[0].p,
      lpf: factors[factors.length - 1].p,
      formula: formatFactors(factors),
    };
  }

  // Precompute all up to MAX_LIMIT (takes ~4ms)
  for (let i = 1; i <= MAX_LIMIT; i++) {
    cache[i] = computeRecord(i);
  }

  function getInfo(n) {
    if (n >= 1 && n <= MAX_LIMIT) return cache[n];
    return null;
  }

  function getDivisors(n) {
    const info = getInfo(n);
    if (!info) return [];
    let divs = [1];
    for (const { p, e } of info.factors) {
      const next = [];
      let pow = 1;
      for (let i = 0; i <= e; i++) {
        for (let j = 0; j < divs.length; j++) {
          next.push(divs[j] * pow);
        }
        pow *= p;
      }
      divs = next;
    }
    divs.sort((a, b) => a - b);
    return divs;
  }

  function getClassification(info) {
    if (!info) return 'Unknown';
    if (info.n === 1) return 'Unit';
    if (info.isPrime) return 'Prime';
    if (info.isPrimePower) return 'Prime Power';
    if (info.isSemiprime) return 'Semiprime';
    if (info.isHighlyComposite) return 'Highly Composite';
    return 'Composite';
  }

  function matchesFilter(info, filterType, filterPrime) {
    if (!info) return false;
    if (filterPrime && filterPrime > 1) {
      if (!info.factorMap.has(filterPrime)) return false;
    }
    switch (filterType) {
      case 'primes':
        return info.isPrime;
      case 'prime-powers':
        return info.isPrimePower;
      case 'semiprimes':
        return info.isSemiprime;
      case 'squarefree':
        return info.isSquarefree && info.n > 1;
      case 'highly-composite':
        return info.isHighlyComposite;
      case 'all':
      default:
        return true;
    }
  }

  // Distinct, accessible color palette for small primes + golden-angle hues for larger primes
  const SMALL_PRIME_COLORS_DARK = {
    2: '#38bdf8',  // sky cyan
    3: '#f472b6',  // rose pink
    5: '#fbbf24',  // amber gold
    7: '#34d399',  // emerald
    11: '#a78bfa', // violet
    13: '#fb923c', // orange
    17: '#2dd4bf', // teal
    19: '#f87171', // coral red
    23: '#a3e635', // lime
    29: '#c084fc', // purple
  };

  const SMALL_PRIME_COLORS_LIGHT = {
    2: '#0284c7',  // deep sky
    3: '#db2777',  // magenta rose
    5: '#d97706',  // rich amber
    7: '#059669',  // deep emerald
    11: '#7c3aed', // vivid violet
    13: '#ea580c', // burnt orange
    17: '#0d9488', // deep teal
    19: '#dc2626', // crimson
    23: '#65a30d', // olive green
    29: '#9333ea', // deep purple
  };

  function getPrimeColor(p, isDark = true) {
    const map = isDark ? SMALL_PRIME_COLORS_DARK : SMALL_PRIME_COLORS_LIGHT;
    if (map[p]) return map[p];
    const idx = primeIndex[p] || p;
    const hue = (idx * 137.507764 + 195) % 360;
    const sat = isDark ? 72 : 68;
    const lit = isDark ? 66 : 42;
    return `hsl(${hue.toFixed(1)}, ${sat}%, ${lit}%)`;
  }

  function getExponentColor(e, isDark = true) {
    const paletteDark = ['#64748b', '#38bdf8', '#fbbf24', '#f472b6', '#a78bfa', '#34d399', '#fb7185'];
    const paletteLight = ['#475569', '#0284c7', '#d97706', '#db2777', '#7c3aed', '#059669', '#e11d48'];
    const arr = isDark ? paletteDark : paletteLight;
    return arr[Math.min(e, arr.length - 1)];
  }

  function getClassColor(info, isDark = true) {
    if (!info || info.n === 1) return isDark ? '#94a3b8' : '#64748b';
    if (info.isPrime) return isDark ? '#fbbf24' : '#d97706';
    if (info.isPrimePower) return isDark ? '#f472b6' : '#db2777';
    if (info.isSemiprime) return isDark ? '#34d399' : '#059669';
    return isDark ? '#38bdf8' : '#0284c7';
  }

  /**
   * Generate Brent Yorgey-style recursive factorization dot diagram points for integer n.
   * Returns array of { x, y, r, color } normalized to roughly [-1, 1] x [-1, 1].
   */
  function buildFactorDiagram(n, isDark = true) {
    if (n <= 1) {
      return [{ x: 0, y: 0, r: 0.28, color: isDark ? '#94a3b8' : '#475569', p: 1 }];
    }
    const info = getInfo(n);
    if (!info) return [];

    // Expand prime factors descending (grouping larger primes outward, 2s innermost/cleanly)
    const seq = [];
    for (let i = info.factors.length - 1; i >= 0; i--) {
      const { p, e } = info.factors[i];
      for (let k = 0; k < e; k++) seq.push(p);
    }

    // Cap recursion complexity for huge numbers so diagram stays fast & legible
    if (n > 1024) {
      // Plot distinct prime rings instead
      const dots = [];
      const total = info.factors.length;
      info.factors.forEach(({ p, e }, idx) => {
        const ringR = total === 1 ? 0 : 0.25 + (idx / Math.max(1, total - 1)) * 0.62;
        const count = Math.min(p, 29);
        const col = getPrimeColor(p, isDark);
        for (let i = 0; i < count; i++) {
          const angle = -Math.PI / 2 + (2 * Math.PI * i) / count;
          dots.push({
            x: ringR * Math.cos(angle),
            y: ringR * Math.sin(angle),
            r: Math.max(0.035, 0.11 / Math.sqrt(count)) * (1 + (e - 1) * 0.15),
            color: col,
            p,
          });
        }
      });
      return dots;
    }

    function recurse(idx, cx, cy, radius, depth) {
      if (idx >= seq.length) {
        return [{ x: cx, y: cy, r: radius * 0.72, color: getPrimeColor(seq[seq.length - 1], isDark) }];
      }
      const p = seq[idx];
      const col = getPrimeColor(p, isDark);

      if (p === 2) {
        const horizontal = depth % 2 === 0;
        const offset = radius * 0.48;
        const subR = radius * 0.48;
        const a = recurse(idx + 1, cx - (horizontal ? offset : 0), cy - (horizontal ? 0 : offset), subR, depth + 1);
        const b = recurse(idx + 1, cx + (horizontal ? offset : 0), cy + (horizontal ? 0 : offset), subR, depth + 1);
        if (idx === seq.length - 1) {
          a.forEach((d) => (d.color = col));
          b.forEach((d) => (d.color = col));
        }
        return a.concat(b);
      }

      // Regular p-gon arrangement
      const sinTerm = Math.sin(Math.PI / p);
      const orbitR = radius / (1 + sinTerm);
      const subR = orbitR * sinTerm * 0.88;
      const startAngle = p === 3 ? -Math.PI / 2 : -Math.PI / 2;
      let out = [];
      for (let i = 0; i < p; i++) {
        const angle = startAngle + (2 * Math.PI * i) / p;
        const nx = cx + orbitR * Math.cos(angle);
        const ny = cy + orbitR * Math.sin(angle);
        const sub = recurse(idx + 1, nx, ny, subR, depth + 1);
        if (idx === seq.length - 1) {
          sub.forEach((d) => (d.color = col));
        }
        out = out.concat(sub);
      }
      return out;
    }

    return recurse(0, 0, 0, 0.92, 0);
  }

  /**
   * Project periodic prime-factor waves from known primes <= afterN forward into [afterN+1, afterN+horizon].
   * Every prime p stamps multiples p, 2p, 3p, ...; the first untouched column is the predicted next prime.
   */
  function predictNextPrime(afterN, options = {}) {
    const startN = Math.max(2, Math.min(MAX_LIMIT - 200, Math.floor(afterN)));
    const horizon = Math.max(12, Math.min(180, options.horizon || 48));
    const endN = Math.min(MAX_LIMIT, startN + horizon);

    // Largest prime <= startN
    let lastPrime = 2;
    let lastPrimeIdx = 0;
    for (let i = 0; i < primes.length; i++) {
      if (primes[i] <= startN) {
        lastPrime = primes[i];
        lastPrimeIdx = i;
      } else {
        break;
      }
    }

    // Determine active prime waves
    // By default, primes <= min(startN, floor(sqrt(endN))) suffice for exact sieving in [startN+1, endN].
    const neededSqrt = Math.floor(Math.sqrt(endN));
    const waveLimit = options.maxWavePrime != null
      ? Math.min(startN, Math.max(2, options.maxWavePrime))
      : Math.min(startN, neededSqrt);

    const activePrimes = [];
    for (let i = 0; i < primes.length; i++) {
      const p = primes[i];
      if (p > waveLimit) break;
      activePrimes.push(p);
    }

    // Compute recent average prime gap (last up to 10 gaps <= startN)
    let gapSum = 0;
    let gapCount = 0;
    for (let i = Math.max(1, lastPrimeIdx - 9); i <= lastPrimeIdx; i++) {
      gapSum += primes[i] - primes[i - 1];
      gapCount++;
    }
    const avgRecentGap = gapCount > 0 ? gapSum / gapCount : Math.log(Math.max(3, lastPrime));
    const pntEstimate = lastPrime + Math.log(Math.max(2, lastPrime));

    // Evaluate every candidate in [startN + 1, endN]
    const candidates = [];
    let nextPredicted = null;
    let actualNextPrime = null;

    for (let c = startN + 1; c <= endN; c++) {
      const info = cache[c];
      const hits = [];
      let waveScore = 0;

      for (let i = 0; i < activePrimes.length; i++) {
        const p = activePrimes[i];
        if (c % p === 0) {
          hits.push(p);
        }
        // Smooth wave interference contribution (peaks sharply at 1 on multiples of p)
        const cosVal = Math.cos((Math.PI * c) / p);
        waveScore += Math.pow(cosVal, 16) / Math.log2(p + 1);
      }

      const isPredictedPrime = hits.length === 0;
      const isActuallyPrime = info ? info.isPrime : false;
      const isFalsePositive = isPredictedPrime && !isActuallyPrime;

      const cand = {
        n: c,
        hits,
        waveScore,
        isPredictedPrime,
        isActuallyPrime,
        isFalsePositive,
      };
      candidates.push(cand);

      if (nextPredicted === null && isPredictedPrime) {
        nextPredicted = cand;
      }
      if (actualNextPrime === null && isActuallyPrime) {
        actualNextPrime = c;
      }
    }

    // If actual next prime wasn't inside horizon, search ahead cleanly
    if (actualNextPrime === null) {
      for (let c = endN + 1; c <= MAX_LIMIT; c++) {
        if (cache[c] && cache[c].isPrime) {
          actualNextPrime = c;
          break;
        }
      }
    }

    const exactGuarantee = nextPredicted
      ? waveLimit >= Math.floor(Math.sqrt(nextPredicted.n))
      : waveLimit >= neededSqrt;

    return {
      afterN: startN,
      endN,
      horizon,
      lastPrime,
      waveLimit,
      neededSqrt,
      activePrimes,
      candidates,
      nextPredicted,
      actualNextPrime,
      pntEstimate,
      avgRecentGap,
      exactGuarantee,
    };
  }

  /**
   * Compute continuous prime-factor interference signal at any real x >= 1
   * using a set of active prime waves. Peaks sharply on composites; valleys near 0 on primes.
   */
  function evaluateInterference(x, activePrimes) {
    let sum = 0;
    for (let i = 0; i < activePrimes.length; i++) {
      const p = activePrimes[i];
      if (x < p * 1.5) continue; // don't treat p itself as a composite multiple of p
      const c = Math.cos((Math.PI * x) / p);
      // c^16 is ~1 at multiples of p and ~0 everywhere else
      const c2 = c * c;
      const c4 = c2 * c2;
      const c8 = c4 * c4;
      const c16 = c8 * c8;
      sum += c16 / Math.log2(p + 1);
    }
    return sum;
  }

  // Exact imaginary parts γ_1 .. γ_100 of the first 100 non-trivial zeros of ζ(1/2 + iγ)
  const ZETA_ZEROS = [
    14.134725, 21.02204, 25.010858, 30.424876, 32.935062,
    37.586178, 40.918719, 43.327073, 48.005151, 49.773832,
    52.970321, 56.446248, 59.347044, 60.831779, 65.112544,
    67.079811, 69.546402, 72.067158, 75.704691, 77.14484,
    79.337375, 82.910381, 84.735493, 87.425275, 88.809111,
    92.491899, 94.651344, 95.870634, 98.831194, 101.317851,
    103.725538, 105.446623, 107.168611, 111.029536, 111.874659,
    114.320221, 116.22668, 118.790783, 121.370125, 122.946829,
    124.256819, 127.516684, 129.578704, 131.087689, 133.497737,
    134.75651, 138.116042, 139.736209, 141.123707, 143.111846,
    146.000982, 147.422765, 150.05352, 150.925258, 153.024694,
    156.112909, 157.597592, 158.849988, 161.188964, 163.03071,
    165.537069, 167.18444, 169.094515, 169.911976, 173.411537,
    174.754192, 176.441434, 178.377408, 179.916484, 182.207078,
    184.874468, 185.598784, 187.228923, 189.416159, 192.026656,
    193.079727, 195.265397, 196.876482, 198.01531, 201.264752,
    202.493595, 204.189672, 205.394697, 207.906259, 209.57651,
    211.690863, 213.347919, 214.547045, 216.169539, 219.067596,
    220.714919, 221.430706, 224.007, 224.983325, 227.421444,
    229.337413, 231.250189, 231.987235, 233.693404, 236.52423,
  ];

  // Precompute exact Chebyshev psi(n) = sum_{p^k <= n} ln(p) and pi(n) = count of primes <= n
  const psiTable = new Float64Array(MAX_LIMIT + 1);
  const piTable = new Int32Array(MAX_LIMIT + 1);
  {
    let psiAcc = 0;
    let piAcc = 0;
    for (let n = 1; n <= MAX_LIMIT; n++) {
      const info = cache[n];
      if (info && info.isPrimePower) {
        psiAcc += Math.log(info.spf);
        if (info.isPrime) piAcc += 1;
      }
      psiTable[n] = psiAcc;
      piTable[n] = piAcc;
    }
  }

  const LN_2PI = Math.log(2 * Math.PI);

  function getChebyshevPsi(x) {
    const k = Math.max(0, Math.min(MAX_LIMIT, Math.floor(x)));
    return psiTable[k];
  }

  function getPrimePi(x) {
    const k = Math.max(0, Math.min(MAX_LIMIT, Math.floor(x)));
    return piTable[k];
  }

  /**
   * Riemann's Explicit Formula for Chebyshev's psi(x) using the first K zeta zero pairs:
   *   psi_K(x) = x - sum_{k=1}^K 2 Re(x^{1/2 + i*gamma_k} / (1/2 + i*gamma_k)) - ln(2*pi) - 0.5*ln(1 - x^-2)
   */
  function evalPsiExplicit(x, numZeros) {
    if (x <= 1.05) return 0;
    const K = Math.max(0, Math.min(ZETA_ZEROS.length, numZeros));
    const sqrtX = Math.sqrt(x);
    const lnX = Math.log(x);
    let zeroSum = 0;
    for (let k = 0; k < K; k++) {
      const g = ZETA_ZEROS[k];
      const ang = g * lnX;
      const denom = 0.25 + g * g;
      zeroSum += (2 * sqrtX / denom) * (0.5 * Math.cos(ang) + g * Math.sin(ang));
    }
    const trivialTerm = 0.5 * Math.log(1 - 1 / (x * x));
    return x - zeroSum - LN_2PI - trivialTerm;
  }

  /**
   * Spectral prime impulse density from the first K Riemann zeta zeros:
   *   S_K(x) = -(1 / sqrt(K)) * sum_{k=1}^K cos(gamma_k * ln(x))
   * Spikes sharply positive at every prime p and prime power p^m!
   */
  function evalZetaImpulse(x, numZeros) {
    if (x <= 1.05) return 0;
    const K = Math.max(1, Math.min(ZETA_ZEROS.length, numZeros));
    const lnX = Math.log(x);
    let sum = 0;
    for (let k = 0; k < K; k++) {
      sum += Math.cos(ZETA_ZEROS[k] * lnX);
    }
    return -sum / Math.sqrt(K);
  }

  /**
   * Return the k-th prime number (1-indexed: k=1 -> 2, k=2 -> 3, k=6 -> 13, ...).
   * Uses the cached sieve for fast lookups, and falls back to a Rosser-bounded
   * Sieve of Eratosthenes for arbitrarily large k.
   */
  function getNthPrime(k) {
    if (!Number.isInteger(k) || k < 1) {
      throw new RangeError('k must be a positive integer (1-indexed)');
    }
    if (k <= primes.length) return primes[k - 1];

    // Rosser & Schoenfeld upper bound: p_k < k * (ln k + ln ln k) for all k >= 6
    const limit = Math.ceil(k * (Math.log(k) + Math.log(Math.log(k)))) + 3;
    const isComposite = new Uint8Array(limit + 1);
    const sqrtLimit = Math.floor(Math.sqrt(limit));

    for (let p = 2; p <= sqrtLimit; p++) {
      if (!isComposite[p]) {
        for (let m = p * p; m <= limit; m += p) {
          isComposite[m] = 1;
        }
      }
    }

    let count = 0;
    for (let n = 2; n <= limit; n++) {
      if (!isComposite[n]) {
        count++;
        if (count === k) return n;
      }
    }
    return null;
  }

  /**
   * Cipolla's asymptotic approximation for the n-th prime:
   *   f(n) ≈ n * (ln n + ln ln n - 1 + (ln ln n - 2) / ln n)
   */
  function evalCipolla(n) {
    if (n <= 1) return 2;
    if (n === 2) return 3;
    const lnN = Math.log(n);
    const lnLnN = Math.log(lnN);
    return n * (lnN + lnLnN - 1 + (lnLnN - 2) / lnN);
  }

  /**
   * Rosser's guaranteed upper bound for n >= 6: n * (ln n + ln ln n)
   */
  function evalRosserBound(n) {
    if (n < 6) return [2, 3, 5, 7, 11][Math.max(0, n - 1)] || 2;
    const lnN = Math.log(n);
    return n * (lnN + Math.log(lnN));
  }

  /**
   * Exact Willans' formula evaluator for small n (n <= 7) using BigInt for Wilson's theorem:
   *   p_n = 1 + sum_{i=1}^{2^n} floor( (n / sum_{j=1}^i floor(cos^2(pi * ((j-1)! + 1) / j)))^(1/n) )
   * Note: floor(cos^2(pi * ((j-1)! + 1) / j)) === 1 iff j divides ((j-1)! + 1), which we check
   * EXACTLY via BigInt modulo so floating-point precision never fails!
   * For n > 7, returns Stirling digit count of (2^n - 1)! to illustrate its exponential growth.
   */
  function evalWillans(n) {
    const k = Math.max(1, Math.floor(n));
    const maxI = Math.pow(2, k);

    if (k > 7) {
      // Stirling's approximation for log10((2^n - 1)!)
      const m = maxI - 1;
      const log10Fact = (m * Math.log(m) - m + 0.5 * Math.log(2 * Math.PI * m)) / Math.LN10;
      return {
        n: k,
        computed: false,
        maxI,
        factorialDigits: Math.floor(log10Fact) + 1,
        value: null,
        steps: [],
      };
    }

    // Build exact Wilson prime detector table for j = 1 .. 2^k using BigInt factorials
    const detector = new Uint8Array(maxI + 1);
    let fact = 1n; // (j - 1)!
    for (let j = 1; j <= maxI; j++) {
      if (j > 1) fact *= BigInt(j - 1);
      // Wilson test: ((j-1)! + 1) % j === 0  <=>  cos^2(pi * ((j-1)!+1)/j) === 1
      detector[j] = (fact + 1n) % BigInt(j) === 0n ? 1 : 0;
    }

    const steps = [];
    let runningPiPlus1 = 0;
    let sum = 0;
    for (let i = 1; i <= maxI; i++) {
      runningPiPlus1 += detector[i];
      const term = Math.floor(Math.pow(k / runningPiPlus1, 1 / k));
      sum += term;
      steps.push({
        i,
        isPrimeOrOne: detector[i] === 1,
        piCount: runningPiPlus1 - 1,
        denom: runningPiPlus1,
        term,
      });
    }

    return {
      n: k,
      computed: true,
      maxI,
      factorialDigits: String(fact).length,
      value: 1 + sum,
      steps,
    };
  }

  /**
   * Approximate Riemann prime-counting function R(x) using Gram series:
   *   R(x) = 1 + sum_{k=1}^\infty (ln x)^k / (k * k! * zeta(k+1))
   * Fast and accurate to >10 digits for x up to 10^8!
   */
  const ZETA_INT = [
    0,
    0,
    1.6449340668482264,
    1.2020569031595943,
    1.0823232337111381,
    1.0369277551433699,
    1.0173430619844491,
    1.0083492773819228,
    1.0040773561979443,
    1.0020083928260822,
    1.0009945751278181,
  ];

  function zetaInt(m) {
    if (m < ZETA_INT.length) return ZETA_INT[m];
    return 1 + Math.pow(2, -m) + Math.pow(3, -m);
  }

  function evalRiemannR(x) {
    if (x <= 1) return 0;
    const lnX = Math.log(x);
    let sum = 1;
    let term = lnX; // (ln x)^k / k!
    for (let k = 1; k <= 65; k++) {
      if (k > 1) term *= lnX / k;
      const add = term / (k * zetaInt(k + 1));
      sum += add;
      if (Math.abs(add) < 1e-12) break;
    }
    return sum;
  }

  /**
   * Estimate the n-th prime by inverting Riemann's K-zero prime approximation:
   * Uses R(x) plus the oscillatory correction from the first K zeta zeros (via (psi_K(x) - x) / ln x).
   */
  function evalRiemannNthPrime(n, numZeros = 50) {
    if (n < 1) return 2;
    const K = Math.max(0, Math.min(ZETA_ZEROS.length, numZeros));
    const approxPi = (x) => {
      if (x < 2) return 0;
      const base = evalRiemannR(x);
      if (K === 0) return base;
      // Pure oscillatory correction from the first K conjugate zero pairs: -sum 2 Re(x^rho / rho) / ln(x)
      const sqrtX = Math.sqrt(x);
      const lnX = Math.log(x);
      let zeroSum = 0;
      for (let k = 0; k < K; k++) {
        const g = ZETA_ZEROS[k];
        const ang = g * lnX;
        const denom = 0.25 + g * g;
        zeroSum += (2 * sqrtX / denom) * (0.5 * Math.cos(ang) + g * Math.sin(ang));
      }
      return base - zeroSum / lnX;
    };

    // Bracket search around Rosser / Cipolla estimate
    let lo = 1.5;
    let hi = Math.max(12, evalRosserBound(Math.max(6, n)) * 1.15);
    while (approxPi(hi) < n + 1) hi *= 1.5;

    // Bisect for crossing approxPi(x) = n - 0.5 (midpoint of the jump at p_n)
    const target = n - 0.5;
    for (let it = 0; it < 42; it++) {
      const mid = 0.5 * (lo + hi);
      if (approxPi(mid) < target) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  return {
    MAX_LIMIT,
    primes,
    primeIndex,
    ZETA_ZEROS,
    getInfo,
    getNthPrime,
    evalCipolla,
    evalRosserBound,
    evalWillans,
    evalRiemannR,
    evalRiemannNthPrime,
    getDivisors,
    getClassification,
    matchesFilter,
    formatFactors,
    toSuperscript,
    getPrimeColor,
    getExponentColor,
    getClassColor,
    buildFactorDiagram,
    predictNextPrime,
    evaluateInterference,
    getChebyshevPsi,
    getPrimePi,
    evalPsiExplicit,
    evalZetaImpulse,
  };
})();
