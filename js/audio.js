/**
 * PrimeSpace — Just-Intonation Prime Factorization Audio Synthesizer (Web Audio API)
 * Maps prime factors to harmonic ratios (2 -> octave, 3 -> fifth, 5 -> major third, 7 -> harmonic 7th...)
 * so smooth composites resonate as warm harmonic chords while primes chime as crystalline solo tones.
 * Off by default; activates only when user explicitly clicks the Sound toggle.
 */
window.PrimeAudio = (() => {
  'use strict';

  let audioCtx = null;
  let enabled = false;
  let lastPlayedN = null;
  let lastPlayTime = 0;

  // Base C4 = 261.63 Hz; harmonic ratios for small primes (reduced into 1..2 octave band)
  const BASE_FREQ = 261.6256;
  const PRIME_RATIOS = {
    2: 1.0,       // C4 (fundamental)
    3: 1.5,       // G4 (perfect 5th, 3/2)
    5: 1.25,      // E4 (just major 3rd, 5/4)
    7: 1.75,      // Bb4- (harmonic 7th, 7/4)
    11: 1.375,    // F#4- (11/8)
    13: 1.625,    // Ab4 (13/8)
    17: 1.0625,   // C#4 (17/16)
    19: 1.1875,   // Eb4 (19/16)
    23: 1.4375,   // F#4 (23/16)
    29: 1.8125,   // B4- (29/16)
  };

  // Pentatonic scale ratios for larger primes so higher primes stay musical & bright
  const PENTATONIC = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2, 3];

  function primeToFreq(p, exponent = 1) {
    let ratio = PRIME_RATIOS[p];
    if (!ratio) {
      const idx = (PrimeMath.primeIndex[p] || p) % PENTATONIC.length;
      ratio = PENTATONIC[idx] * 1.5; // brighter crystal register for larger primes
    }
    // Gentle octave shift for higher exponents (capped to stay pleasant)
    const expBoost = Math.pow(2, Math.min(2, Math.floor((exponent - 1) / 2)) * 0.5);
    return Math.min(1800, Math.max(130, BASE_FREQ * ratio * expBoost));
  }

  function ensureContext() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function isEnabled() {
    return enabled;
  }

  function toggle() {
    enabled = !enabled;
    if (enabled) {
      ensureContext();
    }
    return enabled;
  }

  /**
   * Play a gentle harmonic chord representing the prime factorization of integer n.
   */
  function playNumber(n, { force = false, duration = 0.28 } = {}) {
    if (!enabled) return;
    const nowMs = performance.now();
    if (!force && n === lastPlayedN && nowMs - lastPlayTime < 140) return;
    if (!force && nowMs - lastPlayTime < 55) return; // gentle rate limit during fast hovers/sweeps

    const ctx = ensureContext();
    if (!ctx) return;

    const info = PrimeMath.getInfo(n);
    if (!info) return;

    lastPlayedN = n;
    lastPlayTime = nowMs;

    const now = ctx.currentTime;
    const factors = info.factors.length > 0 ? info.factors.slice(0, 5) : [{ p: 2, e: 1 }];
    const perVoiceGain = Math.min(0.085, 0.2 / Math.max(1, factors.length));

    for (let i = 0; i < factors.length; i++) {
      const { p, e } = factors[i];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      // Primes get a crystalline sine bell; composites get warm triangle chords
      osc.type = info.isPrime ? 'sine' : 'triangle';
      const freq = primeToFreq(p, e);
      osc.frequency.setValueAtTime(freq, now);

      // Soft pluck ADSR envelope
      const attack = 0.012;
      const voiceDur = info.isPrime ? duration * 1.45 : duration;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(perVoiceGain * (1 + Math.min(e - 1, 3) * 0.12), now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + voiceDur);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + i * 0.008); // tiny strum arpeggio for lushness
      osc.stop(now + voiceDur + 0.03);
    }
  }

  return {
    isEnabled,
    toggle,
    playNumber,
  };
})();
