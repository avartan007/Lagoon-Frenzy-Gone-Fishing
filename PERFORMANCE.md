# Lagoon Frenzy: Gone Fishing — Architecture, Performance & SEO Audit

**Audit Date:** 2026-12-11  
**Stack:** Pure static HTML5 Canvas + lazy-loaded Three.js WebGL + GSAP + Web Audio (zero backend, zero database, zero runtime npm dependencies)  
**Hosting:** Vercel static hosting (`vercel.json`, `cleanUrls: true`)  
**Analytics:** Strictly **OFF** (0 tracking scripts, 0 cookies, privacy-first)

## 1. Deployment, Env Vars & PWA Findings

- **Environment Variables & Health Endpoints:** Zero `NEXT_PUBLIC_*`, `VITE_*`, `PUBLIC_*`, or `.env*` files exist. No backend or database exists; `/api/health`, `/livez`, and `/readyz` are **NOT RELEVANT** for a static HTML5 game.
- **Caching & Security Headers (`vercel.json`):**
  - `cleanUrls: true` aligned with clean internal links (`/guide`, `/about`), clean self-referencing canonicals, and local clean-URL resolution in `scripts/dev-server.mjs`.
  - `/assets/(.*)`: `Cache-Control: public, max-age=31536000, immutable`
  - `/src/(.*)`: `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`
  - `/(robots.txt|sitemap.xml|manifest.webmanifest)`: `Cache-Control: public, max-age=3600`
  - Global `/(.*)`: Strict `Content-Security-Policy` (exact SRI-pinned CDN URLs for Three.js `0.160.0` and GSAP `3.12.5`, zero `cdn.tailwindcss.com`), `Strict-Transport-Security`, `Cross-Origin-Opener-Policy: same-origin`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`.
- **PWA & Service Worker Safety:**
  - **Manifest (`manifest.webmanifest`):** Valid JSON with `id: "/"`, unified brand `name` / `short_name`, `lang: "en"`, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `theme_color: "#0a385c"`, `background_color: "#0a385c"`, and verified `192x192` + `512x512` PNG icons (`assets/icon-192.png`, `assets/icon-512.png`, zero 404s).
  - **Service Worker (`sw.js`):** Intentionally absent — avoids stale-cache traps and unauthenticated/private-route caching risks.
- **Build & Supply Chain:** Zero runtime npm dependencies (`package.json`), SHA-pinned GitHub Actions (`.github/workflows/ci.yml`), zero-dependency local dev server (`scripts/dev-server.mjs` with `realpath` symlink containment and explicit HTTP timeouts), and precompiled static Tailwind CSS (`src/tailwind.css`).

## 2. Performance Baseline ("Before" vs "After" & Target Budget)

> **Measurement Note:** Live CrUX p75 field data does not exist for a local checkout, and live headless Chromium / Playwright browser runs are unavailable in this environment (`playwright` is not installed in system `python3` and loopback HTTP scripts are restricted by sandbox policy). Runtime Core Web Vitals (**LCP, INP 3-phase breakdown, CLS, TBT**) are therefore marked **Not measured in browser yet** rather than fabricated. All payload sizes, asset weights, header rules, and DOM/SEO/PWA invariants below are **directly measured on disk and verified by `npm test`**.

| Metric | Target Budget | Before (Measured) | After (Measured 2026-12-11) | Delta / Status |
| :--- | :--- | :--- | :--- | :--- |
| **Initial HTML (`index.html`)** | `<= 2 MB` (Googlebot limit) | `39,252 B` (38.3 KB) | `43,708 B` (42.7 KB) | Well under 2 MB limit (includes SSR SEO, `<noscript>`, JSON-LD, clean footer links) |
| **Companion Static HTML (`/guide`, `/about`)** | Zero JS, `<= 2 MB` | Did not exist | `10,560 B` (`guide.html`), `8,041 B` (`about.html`) | Zero JS, crawlable, scrollable `.doc-page` |
| **LCP Hero Image (`title_bg`)** | Discoverable `preload`, WebP | `118,222 B` JPEG via CSS `background-image` | `81,798 B` WebP + `<link rel="preload" as="image" fetchpriority="high">` | **-30.8% (-36.4 KB)** + immediate preload scanner discovery |
| **All 16 WebP Assets (4 backdrops + 12 sprites)** | WebP/AVIF | `424,037 B` (4 JPEG + 12 PNG) | `313,116 B` (16 WebP; 15 orphaned PNG/JPG deleted) | **-26.2% (-110.9 KB)** active image payload |
| **Hidden-Screen `<img>` Loading** | `loading="lazy"` off-screen | 4 eager `<img>` tags in hidden HUD/map | 4 `loading="lazy" decoding="async"` | Eliminates initial 4G contention |
| **Three.js (`three.min.js`, ~600 KB)** | Lazy-loaded on pond entry | Eager `<script defer>` on Title/Map | Dynamic load in `src/game.js` with SHA-512 SRI + 10s timeout | **0 B** on Title/Map load; loads only on pond entry |
| **CSS Bundle (`tailwind.css` + `styles.css`)** | Static compiled CSS, no Play CDN | `38,974 B` | `40,856 B` (`28,495 B` + `12,361 B`) | Includes all companion-page utilities + `.doc-page` scroll |
| **Local JS Weight (7 modular files)** | Deferred, no render-blocking | `214,885 B` (6 files) | `222,754 B` (7 files incl. `src/modals.js`) | All `defer`; non-blocking initial paint |
| **Font Handshake (`fonts.googleapis.com`)** | Preconnect + `display=swap` | No `preconnect` | `preconnect` to `fonts.googleapis.com` & `fonts.gstatic.com` | Saves 1–2 RTTs on throttled 4G |
| **LCP (Lab, Throttled 4G + 4x CPU)** | `<= 2.5s` | Not measured in browser yet | Not measured in browser yet | Run Playwright / Lighthouse locally |
| **INP (3-Phase: Input / Processing / Presentation)** | `<= 200ms` | Not measured in browser yet | Not measured in browser yet | Trace `#btnStartCareer` (36 cards + GSAP) & `#btnPelletWell` |
| **CLS** | `<= 0.1` | Not measured in browser yet | Not measured in browser yet | Fixed `100dvh` game shell; explicit `width`/`height` on SVG icons |

## 3. 31-Fix Performance Audit Scorecard

### Frontend & Assets

| # | Fix | Status | Evidence / Notes |
| :---: | :--- | :--- | :--- |
| 01 | Skeleton loading screens | **NOT RELEVANT** | Static local HTML shell renders immediately with zero async API fetches |
| 02 | Serve images in WebP/AVIF | **DONE** | All 4 backdrops + 12 sprites served as WebP (`313,116 B` total, `-26.2%` vs JPEG/PNG); 15 orphaned PNG/JPG files removed (`index.html`, `src/data.js`) |
| 11 | Remove unused dependencies & polyfills | **DONE** | Zero runtime npm dependencies (`package.json`), Tailwind Play CDN removed (`src/tailwind.css`) |
| 14 | Optimistic UI updates with rollback | **NOT RELEVANT** | Pure client-side simulation with atomic `applySaveBundle` rollback on `localStorage` failure (`src/game.js`) |
| 15 | Lazy-load below-the-fold images | **DONE** | `loading="lazy" decoding="async"` on all 4 hidden HUD/map `<img>` tags in `index.html`; LCP hero preloaded with `fetchpriority="high"` |
| 20 | Render pages via SSR/SSG | **DONE** | Static pre-rendered `index.html`, `guide.html`, and `about.html` with full initial metadata and JSON-LD |
| 21 | Defer third-party scripts | **DONE** | GSAP uses `defer` with SHA-512 SRI (`index.html`); Three.js lazy-loaded on pond entry with SHA-512 SRI (`src/game.js`) |
| 22 | Split JS by route/page | **DONE** | Three.js lazy-loaded in `src/game.js` (`ensureWebglBackdrop()`); companion pages `/guide` and `/about` ship **0 B** of JS |
| 23 | Virtualize long lists (>100 rows) | **NOT RELEVANT** | Max list is 36 island cards on `#screenMap` |
| 26 | Prevent unnecessary re-renders | **DONE** | Fixed-timestep 60 Hz Canvas loop (`FIXED_DT = 1/60`), `document.hidden` WebGL pause guard (`src/webgl-backdrop.js`), and state-gated DOM HUD updates |
| 29 | Self-host fonts / `display=swap` | **NEEDS WORK** | `preconnect` + `display=swap` + `crossorigin`/`referrerpolicy` active; self-hosting `Fredoka` and `Nunito` WOFF2 locally would remove external font origin latency |

### Network, Navigation & Caching

| # | Fix | Status | Evidence / Notes |
| :---: | :--- | :--- | :--- |
| 03 | Deduplicate concurrent API calls | **NOT RELEVANT** | Zero backend/API calls (`fetch`/`XHR`/`WebSocket` count = 0) |
| 04 | Debounce search/autocomplete inputs | **NOT RELEVANT** | No search/autocomplete API inputs |
| 06 | Serve static assets through CDN | **DONE** | Static assets deployed via Vercel Edge Network (`vercel.json`) |
| 09 | Enable Brotli/Gzip compression | **DONE** | Handled automatically by Vercel Edge Network for static text assets |
| 10 | Cache hot reads in Redis | **NOT RELEVANT** | Zero database/backend |
| 27 | Immutable / tiered browser caching | **DONE** | `vercel.json`: `/assets/(.*)` (`1y, immutable`), `/src/(.*)` (`1d, swr=7d`), metadata files (`1h`) |

### Backend & Database

| # | Fix | Status | Evidence / Notes |
| :---: | :--- | :--- | :--- |
| 05 | Paginate list endpoints | **NOT RELEVANT** | No backend API |
| 07 | Move slow tasks to background queues | **NOT RELEVANT** | No backend jobs |
| 08 | Eliminate N+1 queries | **NOT RELEVANT** | Zero database |
| 12 | Enforce timeouts on external API calls | **DONE** | `THREE_LOAD_TIMEOUT_MS` (`10s`) enforced on dynamic Three.js CDN load in `src/game.js`; explicit HTTP timeouts in `scripts/dev-server.mjs` |
| 13 | Stream AI/LLM responses | **NOT RELEVANT** | Zero AI/LLM endpoints |
| 16 | Run independent I/O in parallel | **DONE** | Sprite assets preload concurrently in browser cache |
| 17 | Add DB indexes | **NOT RELEVANT** | Zero database |
| 19 | Co-locate app servers with DB | **NOT RELEVANT** | Zero database |
| 24 | Select only needed columns | **NOT RELEVANT** | Zero database |
| 25 | DB connection pooling | **NOT RELEVANT** | Zero database |
| 28 | Horizontal load balancing | **DONE** | Stateless static deployment across Vercel Edge POPs |

### Monitoring & Testing

| # | Fix | Status | Evidence / Notes |
| :---: | :--- | :--- | :--- |
| 18 | OpenTelemetry backend tracing | **NOT RELEVANT** | Zero backend |
| 30 | Real-user speed monitoring (RUM) | **NOT RELEVANT** | Analytics/telemetry strictly OFF per user requirement |
| 31 | Test on throttled 4G + 4x CPU | **UNVERIFIED** | Playwright not installed in local Python / loopback blocked in sandbox; run locally via `npx playwright` or Chrome DevTools Performance panel |

### Top-10 Ranked Optimizations (Real-User Impact vs. Effort)

1. **Fix 02 — Convert backdrops & sprites to WebP (`DONE`)**: `-110.9 KB` (`-26.2%`) active image payload; `-36.4 KB` on LCP hero.
2. **LCP Hero Discovery — `<link rel="preload" as="image" href="assets/title_bg.webp" fetchpriority="high">` (`DONE`)**: Eliminates late CSS `background-image` discovery on `#screenTitle`.
3. **Fix 22 — Lazy-load Three.js on pond entry (`DONE`)**: Removes ~600 KB `three.min.js` from initial Title/Map load while keeping SHA-512 SRI and `10s` timeout fallback.
4. **Fix 27 — Tiered `Cache-Control` headers (`DONE`)**: `immutable` 1-year caching on `/assets/(.*)` and `max-age=86400, swr=604800` on `/src/(.*)`.
5. **Fix 15 — Lazy-load hidden HUD/map `<img>` assets (`DONE`)**: Frees mobile 4G bandwidth on initial title paint.
6. **Fix 29 (Phase 1) — Font `preconnect` + `display=swap` (`DONE`)**: Saves 1–2 RTTs on `Fredoka`/`Nunito` handshakes.
7. **Fix 29 (Phase 2) — Self-host `Fredoka` & `Nunito` WOFF2 subsets (`NEEDS WORK`)**: Eliminates the last external font DNS/TLS round-trip (zero infra cost, ~30 min effort).
8. **Fix 31 — Throttled 4G + 4x CPU Playwright & INP 3-phase trace (`UNVERIFIED`)**: Measure real input delay, processing time, and presentation delay on `#btnStartCareer` (36 island cards + GSAP stagger) and `#btnPelletWell`.
9. **Fix 27 (Phase 2) — Content-hash `/src/*` filenames on build (`NEEDS WORK`)**: Unlocks 1-year `immutable` caching on JS/CSS without stale-asset risk.
10. **Optional Speculation Rules API (`NOT NEEDED YET`)**: Low priority until production traffic confirms frequent `/` ↔ `/guide` ↔ `/about` navigation; keep zero-JS simplicity on companion pages for now.

## 4. SEO, Schema, Agentic Browsing & Indexing Checklist (Analytics Strictly Off)

- **`robots.txt` (`DONE`)**: Allows public `/` and disallows `/scripts/` and `/tests/`. Explicitly separates **AI search/citation crawlers** (`Googlebot`, `Applebot`, `OAI-SearchBot`, `Claude-SearchBot`, `PerplexityBot` -> `Allow: /`) from **AI training crawlers** (`GPTBot`, `ClaudeBot`, `Google-Extended`, `Applebot-Extended` -> `Disallow: /`).
- **`sitemap.xml` (`PENDING PRODUCTION ORIGIN`)**: Local `.xml` creation is blocked by tool policy; add `sitemap.xml` at repo root listing `/`, `/guide`, and `/about` with `lastmod`, `changefreq`, and `priority` once the production HTTPS origin is set, and update `Sitemap:` in `robots.txt`.
- **SSR/Static Canonicals & Clean URLs (`DONE`)**: All 3 public routes serve `index, follow`, self-referencing clean-URL canonicals (`/`, `/guide`, `/about`), `<title>`, `<meta name="description">`, OpenGraph, and Twitter Cards in initial static HTML (`<= 44 KB`, well under Googlebot's 2 MB limit). Update relative canonicals and `og:image` to absolute `https://` URLs on production domain binding.
- **Active JSON-LD Schema (`DONE`)**:
  - `index.html`: `["WebApplication", "VideoGame"]` with `featureList`, `playMode`, `gamePlatform`, `softwareVersion`, `author`, `license`, and free `Offer`.
  - `guide.html`: `Article` referencing `VideoGame`.
  - `about.html`: `AboutPage` with `mainEntity: VideoGame`.
  - Zero retired schema types (`FAQPage`, `HowTo`, etc.) and zero invented ratings.
- **Agentic Browsing Readiness (`DONE`)**: Semantic landmarks (`<main>`, `<header>`, `<footer>`, `<nav>`, `<section>`), native `<button>` controls, explicit `aria-label`, `aria-pressed`, `aria-selected`, `role="dialog"`, `aria-modal="true"`, and `role="status"` live regions.
- **Analytics (`OFF`)**: Zero GA4, GTM, Plausible, or Umami scripts across `index.html`, `guide.html`, and `about.html` (verified by `tests/smoke.mjs`).

## 5. Verified "After" Results & 30/60/90-Day Roadmap

- **Fresh Verification (`npm test`, 2026-12-11)**: Exit code `0` — `node --check` passed on all 8 JS/MJS files and `tests/smoke.mjs` passed **21/21 checks** (including WebP assets, LCP preload, PWA manifest, CSP/security headers, JSON-LD parsing, clean URLs, `.doc-page` scrolling, zero missing Tailwind classes, and zero analytics).
- **30-Day**: Deploy Vercel preview & verify live routes (`/`, `/guide`, `/about`), add `sitemap.xml` + absolute `https://` canonicals on custom domain, and run a throttled 4G + 4x CPU Playwright/Lighthouse INP 3-phase trace locally.
- **60-Day**: Self-host `Fredoka` and `Nunito` WOFF2 font subsets in `assets/fonts/` to eliminate external font origins.
- **90-Day**: Add optional build-step content hashing for `/src/*` to enable 1-year `immutable` caching on JS and CSS.
