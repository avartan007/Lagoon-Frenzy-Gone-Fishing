# AGENTS.md

Guidelines for AI coding agents and contributors working on **Lagoon Frenzy: Gone Fishing**.

## Architecture

- **Zero-build static web app**: HTML5 Canvas, optional Three.js WebGL ocean shader + GSAP motion (SRI-pinned), CSS, and vanilla JavaScript. Do not introduce bundlers, frameworks, or server dependencies.
- **Zero-database persistence**: All career progress, audio settings, and mid-level checkpoints live in client-side `localStorage`, plus schema-validated Base64 codes and `.json` exports. Preserve backward compatibility with legacy `ff_gone_fishing_*` keys when migrating saves.
- **File layout**:
  - `index.html` — Semantic shell, inline SVG icon sprite sheet (`#ico-*`), HUD, Title/Map screens, and modal container.
  - `src/styles.css` — Design tokens, WCAG `focus-visible` states, safe-area insets, reduced-motion overrides, and responsive mobile/iPad/desktop layout.
  - `src/data.js` — Static registries (`SPRITE_URLS`, `ANIMALS_DATA`, `ITEMS_DATA`, `BUILDINGS_CONFIG`, `UPGRADE_DEFS`, `ACT_NAMES`, `CAREER_LEVELS`, `AWARDS_LIST`, `DEFAULT_PROFILE`). Dual browser (`window.LagoonData`) and CommonJS (`module.exports`) for Node tests.
  - `src/save-sanitizer.js` — Save schema validation (`sanitizeProfile`, `sanitizeSession`), HTML escaping (`escapeHtml`), and `TextEncoder`/`TextDecoder` Base64 codec (`window.LagoonSave` / `module.exports`).
  - `src/audio.js` — Procedural Web Audio API synthesizer (`window.LagoonAudio` / `module.exports`) with separate SFX/BGM gain buses and visibility suspension.
  - `src/webgl-backdrop.js` — Optional Three.js WebGL ocean shader, caustic ripples, and context-loss handling (`window.LagoonWebGL` / `module.exports`).
  - `src/renderer.js` — Modular 2D Canvas pond, factory, entity, and VFX renderer (`window.LagoonRenderer` / `module.exports`).
  - `src/game.js` — Fixed-timestep (`1/60s`) simulation loop, touch-swipe input, bear telegraphing, Coast Guard soft-lock rescue, and UI controllers.
  - `assets/` — Original copyright-free 2.5D sprites and painted backdrops.
  - `demo/preview.gif` — Embedded README gameplay preview.
  - `tests/smoke.mjs` — Deterministic Node integrity, DOM-wiring, and security regression suite.

## Commands

```bash
# Run syntax checks and deterministic smoke suite
npm test

# Serve locally on http://localhost:3000
npm start
```

## Verification Rules

Before committing any change:
1. Run `npm test` (executes `node --check` on all `src/*.js` modules plus `tests/smoke.mjs`) and confirm 0 failures.
2. Ensure every new `getElementById(...)` or `#ico-*` reference in `src/game.js` has a matching element in `index.html`.
3. Never commit `.DS_Store`, API keys, or marketing/launch copy inside `README.md`.
