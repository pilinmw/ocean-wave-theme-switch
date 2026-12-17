# ocean-wave-theme-switch

Zero-dependency **organic ocean-wave light/dark theme transition** powered by the browser **View Transitions API** (`document.startViewTransition`).

**[Try the Live Interactive Demo →](https://pilinmw.github.io/ocean-wave-theme-switch/)**

<p align="center">
  <a href="https://pilinmw.github.io/ocean-wave-theme-switch/">
    <img src="./assets/demo.gif" alt="Ocean-wave theme transition demo: smooth organic wave sweeping between light and dark themes from cursor click coordinates" width="780" />
  </a>
</p>

## Inspiration & Credits

Big thanks and full creative credit to **Faais K** ([@faais-k](https://github.com/faais-k)) — I first came across this liquid theme toggle on his portfolio ([portfolio.faais-k.workers.dev](https://portfolio.faais-k.workers.dev/)) and thought the motion felt way more natural than ordinary circle wipes.

Because great micro-interactions deserve to be studied and shared, I analyzed the motion physics and wrote this **clean-room, zero-dependency MIT implementation** so anyone can see how it works under the hood and try it directly in their browser. If you like this effect, please check out [@faais-k](https://github.com/faais-k)'s original portfolio and GitHub projects!

---

Instead of an abrupt flash, a staggered CSS color lag, or a rigid geometric circle, this snippet sweeps a **56-vertex, 3-harmonic liquid wave front** from the exact `(x, y)` center of your click across the entire viewport on a **C1 constant-cruise velocity curve**.

## Why it feels silky smooth

1. **Atomic Snapshot Freeze (`html.is-theme-waving`)**: Suppresses per-element `transition` rules during the sweep so text, borders, shadows, and surfaces stay locked together in one GPU-composited `::view-transition-new(root)` snapshot.
2. **C1 Constant-Cruise Curve (`cruiseWaveEase`)**: Smooth quadratic ramp-in (`w = 0.16`), steady `1.19x` mid-viewport cruise, and smooth quadratic settle — eliminating the jarring "whip" at the end of standard `ease-in-out` radial wipes.
3. **3-Harmonic Liquid Wave Edge**: Modulates the expanding radius with `sin(5a + 4.4p) + cos(8a - 3.1p) + sin(13a + 5.8p)` damped cleanly near `r = 0` and at full expansion.
4. **Live Unflipped Surface Wrinkle (`feTurbulence` + `feDisplacementMap`)**: Gently ripples and buckles the not-yet-flipped `::view-transition-old(root)` surface like disturbed water ahead of the advancing color front, while keeping the newly revealed theme razor sharp.
5. **Interruption & Accessibility Ready**: Rapid clicks cleanly skip/restart via `skipTransition()`, and `prefers-reduced-motion: reduce` falls back to instant switching.

## Quick Usage

1. Include [`src/ocean-wave-theme.css`](./src/ocean-wave-theme.css) and [`src/ocean-wave-theme.js`](./src/ocean-wave-theme.js).
2. Wire your theme toggle click:

```js
document.addEventListener("click", (event) => {
  const btn = event.target.closest("[data-theme-toggle]");
  if (!btn) return;

  window.OceanWaveTheme.toggleThemeWithWave({
    triggerEl: btn,
    event,
    applyTheme: () => {
      const root = document.documentElement;
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
    }
  });
});
```

Open [`index.html`](./index.html) in any modern browser (Chrome, Edge, Safari 18+, Arc) to try the interactive playground and click any card to launch the wave from that coordinate.

## License

MIT — Sean Yang ([@pilinmw](https://github.com/pilinmw))
