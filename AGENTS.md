# AGENTS.md

Guidelines for AI coding agents and contributors working on **Lagoon Frenzy: Gone Fishing**.

## Architecture

- **Zero-build static web app**: Pure HTML5 Canvas, CSS, and vanilla JavaScript. Do not introduce bundlers, frameworks, or server dependencies.
- **Zero-database persistence**: All career progress, audio settings, and mid-level checkpoints live in client-side `localStorage`, plus portable Base64 codes and `.json` exports. Preserve backward compatibility with legacy `ff_gone_fishing_*` keys when migrating saves.
- **File layout**:
  - `index.html` — Semantic shell, inline SVG icon sprite sheet (`#ico-*`), HUD, Title/Map screens, and modal container.
  - `src/styles.css` — Design tokens, WCAG `focus-visible` states, safe-area insets, reduced-motion overrides, and responsive mobile/iPad/desktop layout.
  - `src/data.js` — Static registries (`SPRITE_URLS`, `ANIMALS_DATA`, `ITEMS_DATA`, `FACTORIES_DATA`, `UPGRADES_DATA`, `ACTS_DATA`, `CAREER_LEVELS`, `AWARDS_DATA`, `DEFAULT_PROFILE`). Dual browser (`window.LagoonData`) and CommonJS (`module.exports`) for Node tests.
  - `src/audio.js` — Procedural Web Audio API synthesizer (`window.LagoonAudio` / `module.exports`) with separate SFX and BGM gain buses.
  - `src/game.js` — Simulation loop, 2D Canvas renderer, touch-swipe input, bear telegraphing, Coast Guard soft-lock rescue, and UI controllers.
  - `assets/` — Original copyright-free 2.5D sprites and painted backdrops.
  - `demo/preview.gif` — Embedded README gameplay preview.
  - `tests/smoke.mjs` — Deterministic Node integrity checks.

## Commands

```bash
# Run syntax checks and deterministic smoke suite
npm test

# Serve locally on http://localhost:3000
npm start
```

## Verification Rules

Before committing any change:
1. Run `node --check src/data.js && node --check src/audio.js && node --check src/game.js`.
2. Run `npm test` and confirm all checks pass (0 failures).
3. Ensure every new `getElementById(...)` or `#ico-*` reference in `src/game.js` has a matching element in `index.html`.
4. Never commit `.DS_Store`, API keys, or marketing/launch copy inside `README.md`.
