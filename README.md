# Lagoon Frenzy: Gone Fishing

An open-source, zero-database 2000s-style aquatic time-management & tycoon game in pure HTML5 Canvas & Web Audio.

<div align="center">

<img src="./demo/preview.gif" alt="Lagoon Frenzy Gameplay Demo" width="100%" style="border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.4);" />

</div>

## Gameplay & Mechanics

- **36-Island Campaign (6 Acts) + Endless Sandbox**: Progress across *Salmon Cove*, *Pearl Reefs*, *Grizzly Atolls*, *Royal Masters*, *Sunken Atlantis*, and *Poseidon's Odyssey* with live Gold/Silver/Bronze medal pace tracking.
- **Fair Bear Telegraphing & Grace Window**: Incoming Grizzly Bears display a 2.2-second red splash radar warning before landing, followed by a 1.0-second grace period so you can react and cage them.
- **Coast Guard Soft-Lock Rescue**: If all producers are lost with an empty warehouse, no active drops or busy factories, and under `$100` coins, an automatic rescue care package (`+$120` + 1 Salmon) keeps your run recoverable.
- **2x Golden Fever Frenzy & Combos**: Collecting drops and caging bears charges the Frenzy meter (`0%–100%`) and builds combo streaks with escalating pentatonic chimes. Activating Frenzy doubles fish drop speed and awards `+$25` per pickup for 12 seconds.
- **7 Multi-Stage Shore Factories**: Built factories highlight with a pulsing green `▶ READY` halo whenever required ingredients are in your Pier Warehouse.
- **Lv.1–5 Fleet Upgrades**: Upgrade the Speedboat (faster market trips + up to `+50%` VIP sale bonus), Cargo Helicopter (faster imports + up to `-25%` bulk discount), Pier Warehouse (up to `110` slots), and Pellet Feeder.
- **Game Feel & Accessibility**: Trauma-based screen shake (disabled under `prefers-reduced-motion`), particle bursts, `1x / 1.5x / 2x` speed toggle, separate SFX/BGM/volume mixer, WCAG `focus-visible` outlines, and iOS/iPad safe-area padding.

## Controls

| Platform | Input | Action |
| :--- | :--- | :--- |
| **Mobile / iPad** | Tap Pond / Swipe Pond | Scatter pellets (`$5`) / Swipe-to-collect drops & swipe-to-cage bears |
| **Desktop** | `1`–`6` | Spawn Salmon, Sturgeon, Pearl Clam, Guard Shark, Seahorse, Dolphin |
| **Desktop** | `Space` / `M` / `F` | Scatter Pellets / Toss Mackerel (`$60`) / Activate Golden Fever Frenzy |
| **Desktop** | `B` / `H` | Open Speedboat Market / Open Helicopter Import Dock |
| **Desktop** | `P` / `R` / `S` / `Esc` | Pause / Restart Island / Quick-Save / Close Modal or Pause |

## Architecture (Zero-Build, Zero-Database)

```text
├── index.html              # Semantic shell, SVG icon sprite sheet, HUD & modals
├── guide.html              # Static zero-JS player guide, factory recipes & 6-Act almanac
├── about.html              # Static zero-JS architecture, privacy guarantee & Q&A page
├── src/
│   ├── tailwind.css        # Prebuilt Tailwind utility bundle (zero runtime CDN)
│   ├── styles.css          # Design tokens, responsive HUD, safe-area & a11y rules
│   ├── data.js             # Animals, items, 7 factories, 5-tier upgrades, 36 levels
│   ├── save-sanitizer.js   # Save schema sanitizer, HTML escaping & UTF-8 Base64 codec
│   ├── audio.js            # Procedural Web Audio synthesizer (separate SFX & BGM buses)
│   ├── webgl-backdrop.js   # Optional Three.js WebGL 3D ocean shader & ripple backdrop
│   ├── renderer.js         # Modular 2D Canvas pond, entity, factory & VFX renderer
│   ├── modals.js           # Accessible modal controllers (market, heli, upgrades, save, options)
│   └── game.js             # Fixed-timestep loop, simulation, GSAP HUD, lazy Three.js & input
├── scripts/dev-server.mjs  # Hardened zero-dependency local static HTTP server
├── assets/                 # Original 2.5D WebP sprites, painted backdrops & PWA icons
├── demo/preview.gif        # Gameplay preview
├── tests/smoke.mjs         # Deterministic Node integrity, DOM-wiring & security suite
├── manifest.webmanifest    # Installable PWA web app manifest
├── robots.txt              # Search & AI crawler directives
├── PERFORMANCE.md          # Core Web Vitals baseline & optimization audit log
├── vercel.json             # Static hosting cache, CSP & security headers
└── package.json            # Dev server & test scripts
```

All career progress, audio settings, and live mid-level checkpoints (auto-saved every `3.5s`) are stored strictly in client-side `localStorage`, with schema-validated Base64 cross-device save codes and `.json` backup export/import.

## Local Development & Verification

```bash
# Run syntax checks and the deterministic smoke test suite
npm test

# Serve locally on http://localhost:3000
npm start
```

## Contributing & License

Contributions are welcome — see [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md). Distributed under the [MIT License](./LICENSE).
