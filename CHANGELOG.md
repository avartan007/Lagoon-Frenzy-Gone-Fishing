# Changelog

All notable changes to **Lagoon Frenzy: Gone Fishing** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Prebuilt `src/tailwind.css` replacing the runtime Tailwind Play CDN, plus `manifest.webmanifest`, `robots.txt`, JSON-LD metadata, and `PERFORMANCE.md`.
- Hardened zero-dependency local dev server (`scripts/dev-server.mjs`) with realpath symlink containment, stream error handling, and explicit HTTP timeouts.
- Modular accessible modal controller (`src/modals.js`) extracted from `src/game.js`.
- Optional Three.js WebGL 3D ocean shader backdrop (lazy-loaded on pond entry with SHA-512 SRI and `10s` timeout) with interactive ripple forwarding and WebGL context-loss handling (`src/webgl-backdrop.js`), plus GSAP HUD/modal motion choreography.
- Fixed-timestep (`1/60s`) simulation loop, `visibilitychange` auto-pause and audio suspension, swipe collection trail ribbon, and hover target ring.
- Dedicated save schema sanitizer, HTML escaping helper, and `TextEncoder`/`TextDecoder` Base64 codec (`src/save-sanitizer.js`), plus atomic rollback on save import failures and cross-tab `storage` conflict detection.
- `Content-Security-Policy`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`, `X-Frame-Options: DENY`, and `Permissions-Policy` headers in `vercel.json`, plus SHA-512 SRI hashes on Three.js and GSAP CDN scripts.

### Changed
- Converted all 12 sprites and 4 painted backdrops to WebP and removed 15 superseded legacy PNG/JPG assets (`-298.6 KB`).
- Pinned GitHub Actions in `.github/workflows/ci.yml` to immutable 40-character commit SHAs.
- Expanded `tests/smoke.mjs` to 20 deterministic checks covering WebGL backdrop exports, modal controller wiring, audio suspension, save sanitization, CSP/SRI invariants, reliability guards, and SHA-pinned CI actions.

## [2.1.0] - 2026-12-02

### Added
- Modular zero-build source layout (`src/styles.css`, `src/data.js`, `src/audio.js`, `src/game.js`) alongside `index.html`.
- 2.2-second red splash radar warning and 1.0-second post-splash grace window for incoming Grizzly Bears.
- Automatic **Coast Guard Rescue** bailout (`+$120` + 1 Salmon) to prevent soft-locks when all producers are lost with `< $100` coins and empty stock.
- Pulsing green `▶ READY` halos and recipe badges on built shore factories.
- `1x / 1.5x / 2x` simulation speed toggle, live Gold/Silver/Bronze medal pace indicator, and 5x `Combo Master` award.
- Trauma-based screen shake (disabled under `prefers-reduced-motion`), particle bursts, swim V-wakes, and urgent blink on expiring drops.
- Independent SFX, BGM, and master volume controls in Options.
- Deterministic Node smoke test suite (`tests/smoke.mjs`), GitHub Actions CI (`.github/workflows/ci.yml`), `.gitignore`, `.editorconfig`, `AGENTS.md`, `SECURITY.md`, and `CHANGELOG.md`.

### Changed
- Replaced structural HUD emojis with an inline SVG icon sprite sheet (`#ico-*`).
- Improved WCAG accessibility: removed `maximum-scale=1.0, user-scalable=no`, added `role="dialog"`, `aria-modal="true"`, `focus-visible` outlines, backdrop-click and `Escape` modal dismissal, and iOS/iPad safe-area insets.
- Wired all desktop keyboard shortcuts (`1–6`, `Space`, `M`, `F`, `B`, `H`, `P`, `R`, `S`, `Esc`).
- Added static security headers (`X-Content-Type-Options`, `Referrer-Policy`) in `vercel.json`.

### Fixed
- Corrected stale `All 24 Islands` and `Unlock All 24 & +40` labels to reflect all 36 islands and `+60` stars.
- Normalized non-executable file permissions across static assets and configuration files.

## [1.0.0] - 2026-11-11

### Added
- Initial open-source release with 36-island campaign (6 Acts), Endless Sandbox mode, 7 shore factories, 5-tier fleet upgrades, procedural Web Audio synthesis, touch-swipe mobile/iPad controls, original 2.5D sprites/backdrops, and 100% client-side `localStorage` persistence with Base64/JSON export.
