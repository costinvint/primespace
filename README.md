# PrimeSpace

Zero-setup interactive web explorer — featuring an **8-Cut Guided Story Mode** with choreographed camera moves, plus 9 free-explore labs for plotting integers by their prime factorizations, projecting periodic prime-factor waves to predict the next prime, visualizing Riemann zeta harmonics, Langlands duality, and prime spirals.

## Views

1. **Prime Scatter** — Plots integers $n$ vs. prime factors $p$ (Linear, Log, or Prime-Index $\pi(p)$ scales), with $p = n/k$ guide rays, multiplicity shape encoding, vertical factor chords, and a live next-prime forecast band.
2. **3D Exponent Lattice** — Maps integers $n = p_x^a \cdot p_y^b \cdot p_z^c \cdot r$ into interactive 3D prime-exponent space (default axes $2^x, 3^y, 5^z$) with orbit camera and multiplicative edges.
3. **Prime Vector Map** — Assigns each prime $p_k$ a 2D basis vector (Golden Angle, Harmonic Wheel, or Prime Fan) and plots $P(n) = \sum e_k \mathbf{v}(p_k)$, tracing the step-by-step prime vector walk from `1`.
4. **Next Prime Predictor** — Projects periodic prime-factor waves from known primes $p \le N$ past the frontier; the first zero-hit corridor is guaranteed to be the next prime. Includes a continuous wave interference plot and an interactive $\sqrt{n}$ wave-cutoff experiment.
5. **Riemann Zeta Harmonics** — Plots Chebyshev's staircase $\psi(x)$ and deviation $\psi(x) - x$ (with the $\pm\sqrt{x}$ Riemann Hypothesis envelope) alongside Riemann's explicit formula $\psi_K(x)$ using the first 100 non-trivial zeros of $\zeta(\frac{1}{2} + i\gamma)$, plus a prime impulse spectrum and critical-line inset.
6. **Prime Formulas Lab** — Interactive side-by-side comparison of Willans' exact closed-form formula (with live `BigInt` Wilson factorial trace for $n \le 7$), Cipolla's asymptotic approximation + accuracy chart, Riemann's $\zeta(s)$ inversion, and Mills' formula.
7. **Frontier Theories Observatory** — Five live interactive experiments across up to 50,000+ primes: Guth–Maynard (2024/2026 *Annals*) zero-density wedge & short-interval scanner, Lemke Oliver–Soundararajan prime last-digit anti-sameness heatmap, Goldbach's Comet $G(2k)$, Chebyshev's Prime Race (`3 mod 4` vs `1 mod 4` with the `x = 26,861` crossover), and Bounded Prime Gaps / Jumping Champions / Cramér's Conjecture.
8. **Shadows & Langlands** — Interactive companion to *Numbers Are Just Shadows*: compares 250 exact Riemann zeta zeros against Montgomery–Dyson's pair correlation $1 - (\sin\pi u / \pi u)^2$ and a live `28×28` complex Hermitian GUE random matrix (heavy atomic nucleus), proves the Langlands duality between elliptic curve `11.a` ($y^2+y=x^3-x^2 \bmod p$) and modular form `11.2.a.a` across all 46 primes $\le 199$, and maps Weil's Rosetta Stone through 2024 Geometric Langlands and 2026 Lean formalization.
9. **Prime Spirals & Audio Synth** — Pan/zoom through **Polar Galactic Prime Arms** ($r = p, \theta = p$ rad, morphing from 20 arms to 280 arms), **Ulam's Square Spiral**, and **Sacks' Archimedean Spiral** with Euler's $k^2 + k + 41$ prime rail highlighted. Toggle **♪ Sound** in the header to hear any integer's Just-Intonation prime-factorization chord via the Web Audio API, or type `p100` / `2^3*3^2` right into the Smart Inspector!

## Live Demo

https://costinvint.github.io/primespace/

## Usage

Open `index.html` directly in any modern browser — no build step, server, or external dependencies required.
