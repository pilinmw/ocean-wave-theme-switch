/**
 * Ocean Wave Theme Switch
 * Inspired by Faais K (@faais-k) — https://portfolio.faais-k.workers.dev/
 * Clean-room, zero-dependency View Transitions implementation by Sean Yang (@pilinmw).
 * Physics: C1 constant-cruise velocity profile (w = 0.16, 1.19x mid-screen sweep),
 * 3-harmonic wave front, plus live SVG surface wrinkle displacement on the unflipped layer.
 */
(function (global) {
  "use strict";

  let activeTransition = null;
  let activeRaf = 0;

  function ensureWrinkleNodes() {
    if (typeof document === "undefined") return {};
    let svg = document.getElementById("ocean-wave-svg-defs");
    if (!svg) {
      svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("id", "ocean-wave-svg-defs");
      svg.setAttribute("aria-hidden", "true");
      svg.style.cssText = "position:fixed;width:0;height:0;pointer-events:none;overflow:hidden;";
      svg.innerHTML =
        '<defs>' +
        '<filter id="ocean-wave-wrinkle" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">' +
        '<feTurbulence id="ocean-wave-turb" type="fractalNoise" baseFrequency="0.011 0.024" numOctaves="2" seed="7" result="noise"/>' +
        '<feDisplacementMap id="ocean-wave-disp" in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G"/>' +
        '</filter>' +
        '</defs>';
      document.body.appendChild(svg);
    }
    return {
      turb: document.getElementById("ocean-wave-turb"),
      disp: document.getElementById("ocean-wave-disp")
    };
  }

  /**
   * C1 continuous constant-cruise velocity curve.
   * Gently accelerates for the first `ramp` fraction, cruises steadily across the viewport,
   * and gently decelerates into the corners without a sudden post-50% whip.
   */
  function cruiseWaveEase(u, ramp = 0.16) {
    if (u <= 0) return 0;
    if (u >= 1) return 1;
    const w = Math.max(0.01, Math.min(0.45, ramp));
    const v = 1 / (1 - w);
    if (u < w) return (v / (2 * w)) * u * u;
    if (u <= 1 - w) return v * w * 0.5 + v * (u - w);
    const t = 1 - u;
    return 1 - (v / (2 * w)) * t * t;
  }

  function computeWaveEdgePoints(ox, oy, vw, vh, radiusPx, p, amplitudeScale = 0.036) {
    const samples = 56;
    const fadeR = Math.min(1, radiusPx / 95);
    const envP = Math.sin(Math.min(1, Math.max(0, p) * 1.04) * Math.PI);
    const ampPx = Math.min(vw, vh) * amplitudeScale * envP * fadeR;
    const pts = [];

    for (let i = 0; i < samples; i++) {
      const a = (i / samples) * Math.PI * 2;
      const wobble =
        Math.sin(a * 5 + p * 4.4) * 0.58 +
        Math.cos(a * 8 - p * 3.1 + 0.6) * 0.28 +
        Math.sin(a * 13 + p * 5.8) * 0.14;
      const r = Math.max(0.5, radiusPx + ampPx * wobble);
      const xp = (((ox + Math.cos(a) * r) / vw) * 100).toFixed(2) + "%";
      const yp = (((oy + Math.sin(a) * r) / vh) * 100).toFixed(2) + "%";
      pts.push(`${xp} ${yp}`);
    }
    return pts;
  }

  function makeOrganicWaveKeyframes(originX, originY, vw, vh, options = {}) {
    const ox = typeof originX === "number" ? originX : vw * 0.86;
    const oy = typeof originY === "number" ? originY : 40;
    const amplitudeScale = typeof options.amplitude === "number" ? options.amplitude : 0.036;
    const ramp = typeof options.ramp === "number" ? options.ramp : 0.16;
    const maxR =
      Math.max(
        Math.hypot(ox, oy),
        Math.hypot(vw - ox, oy),
        Math.hypot(ox, vh - oy),
        Math.hypot(vw - ox, vh - oy)
      ) * 1.08;

    const frames = [];
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const p = cruiseWaveEase(i / steps, ramp);
      const pts = computeWaveEdgePoints(ox, oy, vw, vh, p * maxR, p, amplitudeScale);
      frames.push({ clipPath: `polygon(${pts.join(", ")})` });
    }
    return frames;
  }

  function resolveOrigin(triggerEl, event) {
    const vw = document.documentElement.clientWidth || window.innerWidth || 1440;
    const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 900;
    let ox = null;
    let oy = null;

    if (event && typeof event.clientX === "number" && typeof event.clientY === "number" && (event.clientX > 0 || event.clientY > 0)) {
      ox = Math.max(0, Math.min(vw, event.clientX));
      oy = Math.max(0, Math.min(vh, event.clientY));
    } else if (triggerEl && triggerEl.getBoundingClientRect) {
      const rect = triggerEl.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        ox = Math.max(0, Math.min(vw, rect.left + rect.width * 0.5));
        oy = Math.max(0, Math.min(vh, rect.top + rect.height * 0.5));
      }
    }

    if (ox === null || oy === null) {
      ox = vw * 0.86;
      oy = 40;
    }
    return { ox, oy, vw, vh };
  }

  function stopWrinkleLoop(disp) {
    if (activeRaf) {
      cancelAnimationFrame(activeRaf);
      activeRaf = 0;
    }
    if (disp) disp.setAttribute("scale", "0");
  }

  function toggleThemeWithWave({ applyTheme, triggerEl = null, event = null, durationMs = null, amplitude = 0.036, ramp = 0.16, wrinkle = 30 }) {
    if (typeof applyTheme !== "function") {
      throw new TypeError("toggleThemeWithWave requires an applyTheme callback");
    }
    const root = document.documentElement;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion || typeof document.startViewTransition !== "function") {
      applyTheme();
      return;
    }

    const { turb, disp } = ensureWrinkleNodes();
    stopWrinkleLoop(disp);

    if (activeTransition && typeof activeTransition.skipTransition === "function") {
      try {
        activeTransition.skipTransition();
      } catch (_) {}
      activeTransition = null;
    }

    const { ox, oy, vw, vh } = resolveOrigin(triggerEl, event);
    const ms = typeof durationMs === "number" ? durationMs : vw < 720 ? 1240 : 1480;
    const wrinklePx = typeof wrinkle === "number" ? Math.max(0, wrinkle) : 30;

    root.classList.add("is-theme-waving");
    let transition;
    try {
      transition = document.startViewTransition(() => {
        applyTheme();
      });
    } catch (_) {
      root.classList.remove("is-theme-waving");
      applyTheme();
      return;
    }

    activeTransition = transition;
    transition.ready
      .then(() => {
        if (activeTransition !== transition) return;

        // 1. Expanding new-theme liquid wave polygon
        root.animate(makeOrganicWaveKeyframes(ox, oy, vw, vh, { amplitude, ramp }), {
          duration: ms,
          easing: "linear",
          fill: "forwards",
          pseudoElement: "::view-transition-new(root)"
        });

        // 2. Real-time liquid wrinkle distortion + subtle recoil + edge bleed on unflipped surface
        if (wrinklePx > 0 && disp && turb) {
          try {
            root.animate(
              [
                { transform: "scale(1.045)" },
                { transform: "scale(1.058)", offset: 0.45 },
                { transform: "scale(1.045)" }
              ],
              { duration: ms, easing: "ease-out", fill: "forwards", pseudoElement: "::view-transition-old(root)" }
            );
          } catch (_) {}

          const t0 = performance.now();
          const tick = (now) => {
            if (activeTransition !== transition) {
              stopWrinkleLoop(disp);
              return;
            }
            const u = Math.min(1, (now - t0) / ms);
            const env = Math.sin(u * Math.PI);
            const shimmer = 0.88 + 0.12 * Math.sin(u * 14);
            disp.setAttribute("scale", (wrinklePx * env * shimmer).toFixed(2));
            const fx = (0.0105 + 0.0035 * Math.sin(u * 7.5)).toFixed(4);
            const fy = (0.0235 + 0.0055 * Math.cos(u * 6.0)).toFixed(4);
            turb.setAttribute("baseFrequency", `${fx} ${fy}`);
            if (u < 1) {
              activeRaf = requestAnimationFrame(tick);
            } else {
              stopWrinkleLoop(disp);
            }
          };
          activeRaf = requestAnimationFrame(tick);
        }
      })
      .catch(() => {});

    transition.finished
      .catch(() => {})
      .finally(() => {
        if (activeTransition === transition) {
          activeTransition = null;
          stopWrinkleLoop(disp);
          root.classList.remove("is-theme-waving");
        }
      });
  }

  global.OceanWaveTheme = {
    cruiseWaveEase,
    computeWaveEdgePoints,
    makeOrganicWaveKeyframes,
    toggleThemeWithWave
  };
})(typeof window !== "undefined" ? window : globalThis);
