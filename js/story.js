/**
 * PrimeSpace — Cinematic Guided Story Director
 * Leads the viewer's eye through 8 choreographed cuts where the camera, zoom,
 * pan, live animations, and visual focus cues actively follow the story beat by beat.
 */
window.PrimeStory = (() => {
  'use strict';

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function create(api) {
    let active = false;
    let cutIndex = 0;
    let playing = true;
    let elapsed = 0;
    let lastStepKey = null;

    const CUTS = [
      {
        id: 'dna',
        view: 'scatter',
        duration: 8.5,
        chapter: 'ACT I · THE BUILDING BLOCKS',
        title: 'Every Number Has a Prime DNA',
        caption:
          'Watch the highlighted column: 12 splits into its prime factors 2² and 3. Every integer is a unique vertical chord of primes.',
        lookAt: 'Look at the highlighted vertical chord stepping through 12 → 18 → 30',
        enter() {
          api.setMaxN(32, { silent: true });
          api.views.scatter.opts.yScale = 'linear';
          api.views.scatter.opts.colorBy = 'prime';
          api.views.scatter.opts.showChords = true;
          api.views.scatter.opts.showRays = false;
          api.views.scatter.opts.showForecast = false;
          api.views.scatter.setCamera({ zoomX: 2.1, zoomY: 1.9, panX: -0.05, panY: 0.24 });
          api.setSelectedN(12);
          lastStepKey = 12;
        },
        update(t) {
          const e = easeInOutCubic(Math.min(1, t / 0.85));
          api.views.scatter.setCamera({
            zoomX: lerp(2.1, 1.02, e),
            zoomY: lerp(1.9, 0.82, e),
            panX: lerp(-0.05, 0, e),
            panY: lerp(0.24, 0.2, e),
          });
          const targetN = t < 0.36 ? 12 : t < 0.68 ? 18 : 30;
          if (targetN !== lastStepKey) {
            lastStepKey = targetN;
            api.setSelectedN(targetN);
          }
        },
      },
      {
        id: 'rays',
        view: 'scatter',
        duration: 8.5,
        chapter: 'ACT I · PULLING BACK',
        title: 'Chaos Snaps Into Straight Rays',
        caption:
          'Pull the camera back to 240: primes climb the top ridge p = n, while every composite falls onto sweeping rays p = n/2, n/3, n/4…',
        lookAt: 'Follow the camera pull-back as the diagonal p = n prime ridge emerges',
        enter() {
          api.setMaxN(240, { silent: true });
          api.views.scatter.opts.yScale = 'linear';
          api.views.scatter.opts.colorBy = 'prime';
          api.views.scatter.opts.showChords = false;
          api.views.scatter.opts.showRays = true;
          api.views.scatter.opts.showForecast = true;
          api.views.scatter.setCamera({ zoomX: 3.6, zoomY: 3.2, panX: 0, panY: 0.22 });
          api.setSelectedN(239);
        },
        update(t) {
          const e = easeInOutCubic(Math.min(1, t / 0.72));
          const zx = Math.exp(lerp(Math.log(3.6), Math.log(1.0), e));
          const zy = Math.exp(lerp(Math.log(3.2), Math.log(0.8), e));
          api.views.scatter.setCamera({ zoomX: zx, zoomY: zy, panX: 0, panY: lerp(0.22, 0.2, e) });
        },
      },
      {
        id: 'lattice',
        view: 'lattice3d',
        duration: 8.5,
        chapter: 'ACT II · HIGHER DIMENSIONS',
        title: 'Step Into Prime-Exponent Space',
        caption:
          'Give each prime its own axis (2ˣ, 3ʸ, 5ᶻ). Multiplication becomes walking along a 3D crystal—here the glowing path builds 60 = 2² × 3 × 5.',
        lookAt: 'Follow the glowing multiplicative edges from origin 1 → 60',
        enter() {
          api.setMaxN(180, { silent: true });
          api.views.lattice3d.opts.px = 2;
          api.views.lattice3d.opts.py = 3;
          api.views.lattice3d.opts.pz = 5;
          api.views.lattice3d.opts.smoothOnly = true;
          api.views.lattice3d.opts.showEdges = true;
          api.views.lattice3d.opts.showLabels = true;
          api.views.lattice3d.opts.autoRotate = false;
          api.views.lattice3d.setCamera({ yaw: 0.35, pitch: 0.38, distance: 11.5, zoom: 0.9 });
          api.setSelectedN(60);
        },
        update(t) {
          const e = easeInOutCubic(t);
          api.views.lattice3d.setCamera({
            yaw: lerp(0.35, 1.55, e),
            pitch: lerp(0.38, 0.52, Math.sin(t * Math.PI)),
            zoom: lerp(0.9, 1.18, e),
          });
        },
      },
      {
        id: 'predictor',
        view: 'predictor',
        duration: 9.0,
        chapter: 'ACT III · PERIODIC WAVES',
        title: 'Projecting the Pattern Predicts the Next Prime',
        caption:
          'Known primes {2, 3, 5, 7, 11} beat across the frontier N = 113, striking every composite 114–126 until one clear zero-hit beam shines through: 127.',
        lookAt: 'Pan across the dashed frontier N = 113 to the gold ★ NEXT PRIME: 127 beam',
        enter() {
          api.setMaxN(113, { silent: true });
          api.views.predictor.opts.showArcs = true;
          api.views.predictor.opts.signalMode = 'wave';
          api.views.predictor.opts.waveCutoffMode = 'auto';
          api.views.predictor.setCamera({ panCols: -12, zoom: 1.35 });
          api.setSelectedN(127);
        },
        update(t) {
          const e = easeInOutCubic(Math.min(1, t / 0.75));
          api.views.predictor.setCamera({
            panCols: lerp(-12, 4, e),
            zoom: lerp(1.35, 1.15, e),
          });
        },
      },
      {
        id: 'zeta',
        view: 'zeta',
        duration: 9.5,
        chapter: 'ACT IV · RIEMANN’S MUSIC',
        title: 'Flipping the Wave Inside Out: ζ(s) Zeros',
        caption:
          'Riemann flipped the lens: add cosine waves tuned to the zeros of ζ(½ + iγ) and watch the straight line y = x bend into the exact prime staircase.',
        lookAt: 'Watch the cyan wave ψ_K(x) snap onto every prime step as K climbs 0 → 75',
        enter() {
          api.setMaxN(60, { silent: true });
          api.views.zeta.opts.topMode = 'staircase';
          api.views.zeta.opts.showCriticalLine = true;
          api.views.zeta.opts.showPrimeMarkers = true;
          api.views.zeta.opts.showForecast = true;
          api.views.zeta.setCamera({ zoom: 1.0, panX: 0 });
          api.setZetaZeros(0);
          api.setSelectedN(61);
          lastStepKey = 0;
        },
        update(t) {
          const e = easeInOutCubic(Math.min(1, t / 0.88));
          const k = Math.round(lerp(0, 75, e));
          if (k !== lastStepKey) {
            lastStepKey = k;
            api.setZetaZeros(k);
          }
        },
      },
      {
        id: 'tea',
        view: 'shadows',
        duration: 9.0,
        chapter: 'ACT V · THE 1972 PRINCETON TEA',
        title: 'Primes Cast the Same Shadow as Heavy Nuclei',
        caption:
          'Compare the 3 spectrum ladders at the bottom: Riemann zeta zeros repel each other identically to a live 28×28 quantum nucleus (GUE), while random Poisson clumps.',
        lookAt: 'Compare the gold (ζ zeros) and emerald (live GUE nucleus) ladders at the bottom',
        enter() {
          api.views.shadows.opts.chapter = 'tea';
          api.views.shadows.opts.zeroCount = 250;
          api.views.shadows.resampleLadders();
          lastStepKey = 0;
        },
        update(t) {
          if (t > 0.52 && lastStepKey === 0) {
            lastStepKey = 1;
            api.views.shadows.resampleLadders();
          }
        },
      },
      {
        id: 'langlands',
        view: 'shadows',
        duration: 9.5,
        chapter: 'ACT V · LANGLANDS’ 1967 LETTER',
        title: 'Two Different Worlds, Identical at Every Prime',
        caption:
          'Counting mod-p points on elliptic curve 11.a (left, gold) yields the EXACT same numbers as a symmetric modular wave 11.2.a.a (right, cyan)—46 for 46.',
        lookAt: 'Watch the left curve grid and right modular bar lock together across p = 2 → 17',
        enter() {
          api.views.shadows.opts.chapter = 'langlands';
          api.views.shadows.opts.selectedPrime = 2;
          lastStepKey = 2;
        },
        update(t) {
          const seq = [2, 3, 5, 7, 11, 13, 17];
          const idx = Math.min(seq.length - 1, Math.floor(t * seq.length));
          const p = seq[idx];
          if (p !== lastStepKey) {
            lastStepKey = p;
            api.views.shadows.opts.selectedPrime = p;
            api.setSelectedN(p);
          }
        },
      },
      {
        id: 'horizon',
        view: 'spirals',
        duration: 10.0,
        chapter: 'FINALE · THE GALACTIC HORIZON',
        title: 'From 20 Arms to 280: Order at Every Scale',
        caption:
          'Plot every prime at polar (r = p, θ = p rad). As the camera pulls back, 20 inner arms (2π ≈ 44/7) dissolve into 280 sweeping galactic arms (2π ≈ 710/113).',
        lookAt: 'Watch the camera pull smoothly back as 20 arms transform into 280 arms',
        enter() {
          api.views.spirals.opts.mode = 'polar';
          api.views.spirals.opts.count = 20000;
          api.views.spirals.opts.colorBy = 'mod6';
          api.views.spirals.setCamera({ zoom: 9.5, panX: 0, panY: -48 });
        },
        update(t) {
          const e = easeInOutCubic(Math.min(1, t / 0.9));
          const z = Math.exp(lerp(Math.log(9.5), Math.log(0.88), e));
          api.views.spirals.setCamera({ zoom: z, panX: 0, panY: -48 });
        },
      },
    ];

    function enterCut(idx) {
      cutIndex = Math.max(0, Math.min(CUTS.length - 1, idx));
      elapsed = 0;
      lastStepKey = null;
      const cut = CUTS[cutIndex];

      // Trigger subtle crossfade on the stage for a clean editorial cut
      api.triggerCutFlash();
      api.switchView(cut.view, { fromStory: true });
      cut.enter();
      api.syncStoryUI(getSnapshot());
      api.requestRender();
    }

    function start(startIdx = 0) {
      active = true;
      playing = true;
      api.setCinemaMode(true);
      enterCut(startIdx);
    }

    function stop() {
      if (!active) return;
      active = false;
      playing = false;
      api.setCinemaMode(false);
      api.syncStoryUI(getSnapshot());
      api.requestRender();
    }

    function next() {
      if (cutIndex < CUTS.length - 1) {
        enterCut(cutIndex + 1);
      } else {
        // Finished finale — stay on final cut paused so user can admire or explore
        playing = false;
        api.syncStoryUI(getSnapshot());
      }
    }

    function prev() {
      if (cutIndex > 0) enterCut(cutIndex - 1);
      else enterCut(0);
    }

    function jumpTo(idx) {
      enterCut(idx);
    }

    function togglePlay() {
      if (!active) {
        start(0);
        return;
      }
      playing = !playing;
      if (playing && cutIndex === CUTS.length - 1 && elapsed >= CUTS[cutIndex].duration) {
        enterCut(0);
      } else {
        api.syncStoryUI(getSnapshot());
        api.requestRender();
      }
    }

    function tick(dt) {
      if (!active) return false;
      const cut = CUTS[cutIndex];
      if (playing) {
        elapsed += dt;
        const progress = Math.min(1, elapsed / cut.duration);
        cut.update(progress);
        api.updateProgressBar(progress);

        if (elapsed >= cut.duration) {
          if (cutIndex < CUTS.length - 1) {
            enterCut(cutIndex + 1);
          } else {
            playing = false;
            api.syncStoryUI(getSnapshot());
          }
        }
        return true;
      }
      return false;
    }

    function getSnapshot() {
      const cut = CUTS[cutIndex];
      return {
        active,
        playing,
        cutIndex,
        totalCuts: CUTS.length,
        progress: Math.min(1, elapsed / cut.duration),
        cut,
        cuts: CUTS,
      };
    }

    return {
      start,
      stop,
      next,
      prev,
      jumpTo,
      togglePlay,
      tick,
      getSnapshot,
      isActive: () => active,
      isPlaying: () => active && playing,
    };
  }

  return { create };
})();
