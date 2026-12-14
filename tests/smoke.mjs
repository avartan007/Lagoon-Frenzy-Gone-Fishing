import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}`);
    console.error(`         ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('Running Lagoon Frenzy smoke & integrity suite...\n');

const data = require(path.join(ROOT, 'src', 'data.js'));
const audio = require(path.join(ROOT, 'src', 'audio.js'));
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const gameSrc = fs.readFileSync(path.join(ROOT, 'src', 'game.js'), 'utf8');
const modalsSrc = fs.readFileSync(path.join(ROOT, 'src', 'modals.js'), 'utf8');
const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

test('data.js exports all core registries', () => {
  for (const key of [
    'SPRITE_URLS',
    'ANIMALS_DATA',
    'ITEMS_DATA',
    'BUILDINGS_CONFIG',
    'UPGRADE_DEFS',
    'ACT_NAMES',
    'CAREER_LEVELS',
    'AWARDS_LIST',
    'DEFAULT_PROFILE',
  ]) {
    assert.ok(data[key], `Missing export: ${key}`);
  }
});

test('audio.js exports SoundEngine with dual SFX/BGM buses', () => {
  assert.equal(typeof audio.SoundEngine, 'function');
  const engine = new audio.SoundEngine();
  assert.equal(engine.sfxEnabled, true);
  assert.equal(engine.bgmEnabled, true);
  assert.equal(typeof engine.pop, 'function');
  assert.equal(typeof engine.bearWarn, 'function');
  assert.equal(typeof engine.frenzyChord, 'function');
  assert.equal(typeof engine.rescueChime, 'function');
});

test('all SPRITE_URLS exist on disk', () => {
  for (const [key, relPath] of Object.entries(data.SPRITE_URLS)) {
    const full = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(full), `Missing asset for ${key}: ${relPath}`);
  }
});

test('all local assets/ and src/ references in index.html exist on disk', () => {
  const refs = [...html.matchAll(/(?:src|href)=["'](assets\/[^"']+|src\/[^"']+)["']/g)].map((m) => m[1]);
  assert.ok(refs.length >= 4, 'Expected at least 4 local script/style/asset references in index.html');
  for (const relPath of refs) {
    assert.ok(fs.existsSync(path.join(ROOT, relPath)), `Broken HTML ref: ${relPath}`);
  }
});

test('viewport meta allows accessible zooming (no user-scalable=no)', () => {
  assert.ok(!/user-scalable\s*=\s*no/i.test(html), 'Found user-scalable=no in index.html');
  assert.ok(!/maximum-scale\s*=\s*1(\.0)?/i.test(html), 'Found maximum-scale=1.0 in index.html');
});

test('all 36 career levels are sequential, balanced, and reference valid entities', () => {
  assert.equal(data.CAREER_LEVELS.length, 36);
  const validAnimals = new Set(Object.keys(data.ANIMALS_DATA));
  const validItems = new Set(Object.keys(data.ITEMS_DATA));
  const validBuildings = new Set(data.BUILDINGS_CONFIG.map((b) => b.id));

  data.CAREER_LEVELS.forEach((lvl, idx) => {
    assert.equal(lvl.level, idx + 1, `Level index ${idx} has level ${lvl.level}`);
    assert.ok(lvl.act >= 1 && lvl.act <= 6, `Level ${lvl.level} has invalid act ${lvl.act}`);
    assert.ok(lvl.goldTime > 0 && lvl.silverTime > lvl.goldTime, `Level ${lvl.level} has invalid medal times`);
    for (const animalKey of Object.keys(lvl.startAnimals || {})) {
      assert.ok(validAnimals.has(animalKey), `Level ${lvl.level} references unknown start animal: ${animalKey}`);
    }
    for (const bId of lvl.startBuildings || []) {
      assert.ok(validBuildings.has(bId), `Level ${lvl.level} references unknown start building: ${bId}`);
    }
    const goalEntries = Object.entries(lvl.goals || {});
    assert.ok(goalEntries.length > 0, `Level ${lvl.level} has no goals`);
    for (const [target, qty] of goalEntries) {
      assert.ok(
        target === 'coins' || validItems.has(target) || validAnimals.has(target),
        `Level ${lvl.level} goal references unknown target: ${target}`
      );
      assert.ok(qty > 0, `Level ${lvl.level} goal ${target} has non-positive qty`);
    }
  });
});

test('all 7 shore factory inputs and outputs reference valid items or SPAWN_SALMON', () => {
  assert.equal(data.BUILDINGS_CONFIG.length, 7);
  const validItems = new Set(Object.keys(data.ITEMS_DATA));
  for (const b of data.BUILDINGS_CONFIG) {
    assert.ok(b.shortName && b.recipeBadge, `Factory ${b.id} missing shortName or recipeBadge`);
    for (const inp of b.input || []) {
      assert.ok(validItems.has(inp), `Factory ${b.id} references unknown input item: ${inp}`);
    }
    assert.ok(
      b.output === 'SPAWN_SALMON' || validItems.has(b.output),
      `Factory ${b.id} references unknown output: ${b.output}`
    );
    if (b.altInput) {
      for (const inp of b.altInput) {
        assert.ok(validItems.has(inp), `Factory ${b.id} references unknown altInput item: ${inp}`);
      }
      assert.ok(validItems.has(b.altOutput), `Factory ${b.id} references unknown altOutput: ${b.altOutput}`);
    }
  }
});

test('every getElementById() in src/game.js exists in index.html', () => {
  const ids = [...new Set([...gameSrc.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]))];
  assert.ok(ids.length > 50, `Expected >50 DOM IDs, found ${ids.length}`);
  const missing = ids.filter((id) => !new RegExp(`id=["']${id}["']`).test(html));
  assert.deepEqual(missing, [], `DOM IDs missing from index.html: ${missing.join(', ')}`);
});

test('every SVG symbol referenced in src/game.js exists in index.html', () => {
  const symbols = [...new Set([...gameSrc.matchAll(/#(ico-[a-z0-9-]+)/g)].map((m) => m[1]))];
  const missing = symbols.filter((sym) => !new RegExp(`id=["']${sym}["']`).test(html));
  assert.deepEqual(missing, [], `SVG symbols missing from index.html: ${missing.join(', ')}`);
});

test('relative file links in README.md resolve on disk', () => {
  const links = [...readme.matchAll(/\]\((\.?\/[^)#\s]+)\)/g)].map((m) => m[1]);
  for (const rel of links) {
    const clean = rel.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(ROOT, clean)), `Broken README link: ${rel}`);
  }
});

test('UI/UX accessibility invariants in index.html and src/styles.css', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'styles.css'), 'utf8');
  assert.ok(css.includes('touch-action: manipulation'), 'Missing touch-action: manipulation in src/styles.css');
  assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Missing prefers-reduced-motion media query in src/styles.css');
  assert.ok(css.includes('env(safe-area-inset-top)'), 'Missing safe-area-inset-top in src/styles.css');
  assert.ok(css.includes('@media (hover: hover) and (pointer: fine)'), 'Missing hover media-query gate in src/styles.css');
  assert.ok(css.includes('-webkit-tap-highlight-color: transparent'), 'Missing tap-highlight-color reset in src/styles.css');
  assert.ok(css.includes('cubic-bezier(0.23, 1, 0.32, 1)'), 'Missing ease-out curve in src/styles.css');
  assert.ok(css.includes('font-size: 16px'), 'Missing 16px input zoom prevention in src/styles.css');
  assert.ok(css.includes('a:focus-visible'), 'Missing a:focus-visible focus ring in src/styles.css');
  assert.ok(css.includes('.sr-only'), 'Missing .sr-only utility for accessible file inputs in src/styles.css');
  assert.ok(!css.includes('transition: width'), 'Layout-property transition: width should be replaced with composite transform: scaleX()');
  assert.ok(gameSrc.includes("e.key === 'ArrowRight'") && gameSrc.includes("e.key === 'ArrowLeft'"), 'Missing WAI-ARIA Arrow-key navigation on #mapActFilterBar tablist');
  assert.ok(modalsSrc.includes('id="inputUploadSaveJson"') && modalsSrc.includes('class="sr-only"'), 'Upload .JSON input must use sr-only for keyboard reachability');
  assert.ok(!css.includes('-webkit-background-clip: text'), 'Gradient-clipped text should be removed from src/styles.css');
  assert.ok(!html.includes('transition-all'), 'transition-all should be replaced with explicit transition properties in index.html');
  assert.ok(/<button\s+id=["']boatDockWidget["']/.test(html), 'boatDockWidget should be a native <button>');
  assert.ok(/<button\s+id=["']warehouseBar["']/.test(html), 'warehouseBar should be a native <button>');
  assert.ok(/<button\s+id=["']heliDockWidget["']/.test(html), 'heliDockWidget should be a native <button>');
  assert.ok(/role=["']dialog["']/.test(html) && /aria-modal=["']true["']/.test(html), 'Missing dialog ARIA attributes on modalOverlay');
  assert.ok(/role=["']tab["']/.test(html) && /aria-selected=["']true["']/.test(html), 'Missing tab ARIA attributes on mapActFilterBar');
  assert.ok(/aria-pressed=["']false["']/.test(html), 'Missing aria-pressed on toggle buttons');
  const iconSvgs = [...html.matchAll(/<svg[^>]*class="ui-icon"[^>]*>/g)];
  assert.ok(iconSvgs.length > 0, 'Expected .ui-icon SVG elements in index.html');
  for (const tag of iconSvgs) {
    assert.ok(/width="\d+"/.test(tag[0]) && /height="\d+"/.test(tag[0]), `SVG missing explicit width/height: ${tag[0]}`);
  }
});

test('webgl-backdrop.js exports BackdropRenderer, PRESETS, MAX_RIPPLES, and safe ripple/context-loss API', () => {
  const webgl = require(path.join(ROOT, 'src', 'webgl-backdrop.js'));
  const webglSrc = fs.readFileSync(path.join(ROOT, 'src', 'webgl-backdrop.js'), 'utf8');
  assert.equal(typeof webgl.BackdropRenderer, 'function');
  assert.ok(webgl.PRESETS.day && webgl.PRESETS.sunset && webgl.PRESETS.night);
  assert.equal(webgl.MAX_RIPPLES, 8);
  const inst = new webgl.BackdropRenderer(null);
  assert.equal(inst.init(), false);
  assert.equal(inst.isActive(), false);
  assert.equal(inst.addRipple(0.5, 0.5, 0.8), false);
  assert.ok(webglSrc.includes('webglcontextlost'), 'Missing webglcontextlost handler in src/webgl-backdrop.js');
  assert.ok(webglSrc.includes('document.hidden'), 'Missing document.hidden render pause guard in src/webgl-backdrop.js');
  assert.ok(/id=["']webglBackdrop["']/.test(html), 'Missing #webglBackdrop canvas in index.html');
});

test('audio.js supports tactile SFX methods and visibility suspension', () => {
  const engine = new audio.SoundEngine();
  for (const method of ['uiClick', 'factoryDone', 'upgradeChime', 'setSuspended']) {
    assert.equal(typeof engine[method], 'function', `Missing SoundEngine.${method}()`);
  }
  engine.setSuspended(true);
  assert.equal(engine.suspended, true);
  engine.setSuspended(false);
  assert.equal(engine.suspended, false);
});

test('game.js implements fixed-timestep loop, visibilitychange auto-pause, swipe trail, and GSAP choreography', () => {
  assert.ok(gameSrc.includes('const FIXED_DT = 1 / 60'), 'Missing FIXED_DT fixed-timestep constant');
  assert.ok(gameSrc.includes("addEventListener('visibilitychange'"), 'Missing visibilitychange auto-pause listener');
  assert.ok(gameSrc.includes('gameState.swipeTrail'), 'Missing swipeTrail ribbon state');
  assert.ok(gameSrc.includes('backdrop.addRipple('), 'Missing WebGL ripple forwarding');
  assert.ok(gameSrc.includes("querySelectorAll('.island-card')"), 'Missing GSAP island-card stagger choreography');
});

test('save-sanitizer.js rejects untrusted markup in numeric fields and round-trips Unicode save bundles', () => {
  const save = require(path.join(ROOT, 'src', 'save-sanitizer.js'));
  assert.equal(save.escapeHtml('<b>"x" & \'y\'</b>'), '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');

  const dirtyProfile = save.sanitizeProfile({
    playerName: 'Captain 🌊',
    stars: '<b>999</b>',
    unlockedLevel: '<i>36</i>',
    ambience: 'invalid_mode',
    upgrades: { boatLevel: 99, warehouseLevel: 'bad', evilKey: 5 },
    levelMedals: { 1: 'Gold', 2: '<b>Hacked</b>', 999: 'Gold' },
    awards: { first_catch: true, unknown_award: true }
  }, data);
  assert.equal(dirtyProfile.playerName, 'Captain 🌊');
  assert.equal(dirtyProfile.stars, data.DEFAULT_PROFILE.stars);
  assert.equal(dirtyProfile.unlockedLevel, data.DEFAULT_PROFILE.unlockedLevel);
  assert.equal(dirtyProfile.ambience, 'day');
  assert.equal(dirtyProfile.upgrades.boatLevel, 5);
  assert.equal(dirtyProfile.upgrades.warehouseLevel, 1);
  assert.equal('evilKey' in dirtyProfile.upgrades, false);
  assert.deepEqual(dirtyProfile.levelMedals, { 1: 'Gold' });
  assert.deepEqual(dirtyProfile.awards, { first_catch: true });

  assert.equal(save.sanitizeSession({ currentLevelNum: '<b>1</b>', coins: '<b>500</b>' }, data), null);
  const cleanSession = save.sanitizeSession({
    mode: 'career',
    currentLevelNum: 3,
    coins: '<b>500</b>',
    warehouse: { red_caviar: 4, fake_item: 99 },
    boat: { active: true, pendingCoins: '<b>100</b>', timer: 5, duration: 8 },
    heli: { active: true, pendingItem: 'butter', pendingQty: '<b>2</b>', timer: 3, duration: 6 }
  }, data);
  assert.equal(cleanSession.currentLevelNum, 3);
  assert.equal(cleanSession.coins, 250);
  assert.deepEqual(cleanSession.warehouse, { red_caviar: 4 });
  assert.equal(cleanSession.boat.pendingCoins, 0);
  assert.equal(cleanSession.heli.pendingQty, 0);

  const encoded = save.encodeSaveBundle({ profile: dirtyProfile, session: cleanSession });
  const decoded = save.decodeSaveBundle(encoded);
  assert.equal(decoded.profile.playerName, 'Captain 🌊');
  assert.equal(decoded.session.currentLevelNum, 3);
  assert.equal(save.decodeSaveBundle('{bad json'), null);
  assert.equal(save.decodeSaveBundle('!!!not-base64!!!'), null);
  assert.equal(save.decodeSaveBundle(Buffer.from('not json at all').toString('base64')), null);
  assert.ok(!gameSrc.includes('unescape(') && !gameSrc.includes('escape(atob('), 'Deprecated escape/unescape should not appear in src/game.js');
});

test('security hardening invariants hold in index.html, vercel.json, and CI workflow', () => {
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const globalHeaders = vercelCfg.headers.find((h) => h.source === '/(.*)')?.headers || [];
  const headerMap = Object.fromEntries(globalHeaders.map((h) => [h.key, h.value]));
  assert.ok(headerMap['Content-Security-Policy']?.includes("frame-ancestors 'none'"), 'Missing CSP frame-ancestors in vercel.json');
  assert.ok(!headerMap['Content-Security-Policy']?.includes('cdn.tailwindcss.com'), 'Tailwind Play CDN should be removed from CSP script-src');
  assert.ok(
    headerMap['Content-Security-Policy']?.includes('https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js'),
    'CSP script-src should pin exact three.min.js URL'
  );
  assert.ok(
    headerMap['Content-Security-Policy']?.includes('https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js'),
    'CSP script-src should pin exact gsap.min.js URL'
  );
  assert.equal(headerMap['Strict-Transport-Security'], 'max-age=31536000; includeSubDomains');
  assert.equal(headerMap['Cross-Origin-Opener-Policy'], 'same-origin');
  assert.equal(headerMap['X-Frame-Options'], 'DENY');
  assert.equal(headerMap['X-Content-Type-Options'], 'nosniff');
  assert.equal(headerMap['Referrer-Policy'], 'strict-origin-when-cross-origin');

  assert.ok(!html.includes('cdn.tailwindcss.com'), 'Tailwind Play CDN script should be removed from index.html');
  assert.ok(html.includes('href="src/tailwind.css"'), 'Prebuilt src/tailwind.css link missing from index.html');
  assert.ok(
    /fonts\.googleapis\.com[^>]*crossorigin=["']anonymous["'][^>]*referrerpolicy=["']no-referrer["']/.test(html),
    'Google Fonts stylesheet missing crossorigin and referrerpolicy attributes'
  );
  assert.ok(!/three\.min\.js/i.test(html), 'three.min.js should be lazy-loaded on pond entry, not eagerly in index.html');
  assert.ok(
    gameSrc.includes('https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js') &&
    gameSrc.includes('sha512-vnmn/Qqn6aG0POAc9mIGzjq0IybrvxJXYDafNvp9JSnDGxeF3pbkSqLvf+YGd5ku63pT7sa/jxHn7/d0mU8+tA==') &&
    gameSrc.includes("script.crossOrigin = 'anonymous'") &&
    gameSrc.includes("script.referrerPolicy = 'no-referrer'"),
    'src/game.js must lazy-load three.min.js with SHA-512 SRI, crossorigin, and referrerpolicy'
  );
  assert.ok(/gsap\.min\.js["'][^>]*integrity=["']sha512-/.test(html), 'Missing SHA-512 SRI hash on gsap.min.js');
  assert.ok(!/<script\b(?![^>]*\bsrc=)(?![^>]*\btype=["']application\/ld\+json["'])[^>]*>/i.test(html), 'Unexpected executable inline <script> block in index.html');
  assert.ok(html.includes('type="application/ld+json"'), 'Missing JSON-LD structured data in index.html');
  assert.ok(html.includes('rel="canonical"'), 'Missing canonical link in index.html');
  assert.ok(html.includes('rel="manifest"'), 'Missing PWA manifest link in index.html');
  assert.ok(html.includes('fetchpriority="high"'), 'Missing high-priority LCP hero preload in index.html');
  assert.ok(!/google-analytics|googletagmanager|gtag|plausible|umami/i.test(html), 'Unexpected analytics script in index.html');
  assert.ok(fs.existsSync(path.join(ROOT, 'robots.txt')), 'Missing robots.txt');
  const ldMatch = html.match(/<script\s+type=["']application\/ld\+json["']>\s*([\s\S]*?)\s*<\/script>/i);
  assert.ok(ldMatch, 'Missing JSON-LD script block in index.html');
  const ldJson = JSON.parse(ldMatch[1]);
  assert.ok(Array.isArray(ldJson['@type']) && ldJson['@type'].includes('VideoGame') && Array.isArray(ldJson.featureList) && ldJson.featureList.length >= 4, 'JSON-LD missing VideoGame type or featureList');
  assert.ok(fs.existsSync(path.join(ROOT, 'manifest.webmanifest')), 'Missing manifest.webmanifest');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.ok(manifest.name && manifest.theme_color && Array.isArray(manifest.icons) && manifest.icons.length >= 2, 'Invalid manifest.webmanifest');
  for (const icon of manifest.icons) {
    const iconPath = path.join(ROOT, icon.src.replace(/^\//, ''));
    assert.ok(fs.existsSync(iconPath), `Missing manifest icon: ${icon.src}`);
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.ok(!pkg.scripts.start.includes('npx serve') && !pkg.scripts.dev.includes('npx serve'), 'Unpinned npx serve should be replaced with local server');
  assert.ok(fs.existsSync(path.join(ROOT, 'scripts', 'dev-server.mjs')), 'Missing scripts/dev-server.mjs');

  const ciYml = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'ci.yml'), 'utf8');
  const usesLines = [...ciYml.matchAll(/uses:\s*([^\s#]+)/g)].map((m) => m[1]);
  assert.ok(usesLines.length >= 2, 'Expected GitHub Action uses entries in ci.yml');
  for (const ref of usesLines) {
    assert.match(ref, /@[0-9a-f]{40}$/, `CI action not pinned to 40-char SHA: ${ref}`);
  }
});

test('UX, simulation, and WCAG gap regressions stay fixed', () => {
  assert.ok(!/<button\s+id=["']btnBoatMarket["']/.test(html), 'btnBoatMarket should not be a nested <button> inside role="button"');
  assert.ok(!/<button\s+id=["']btnHelicopterImport["']/.test(html), 'btnHelicopterImport should not be a nested <button> inside role="button"');
  assert.ok(!html.includes('backdrop-blur-xs'), 'Invalid Tailwind v3 class backdrop-blur-xs found in index.html');
  assert.ok(gameSrc.includes('function completeBoatArrival()'), 'Missing direct completeBoatArrival helper');
  assert.ok(gameSrc.includes('function completeHeliArrival()'), 'Missing direct completeHeliArrival helper');
  assert.ok(modalsSrc.includes('let pausedBeforeModal = false;'), 'Missing pausedBeforeModal preservation in src/modals.js');
  assert.ok(gameSrc.includes('function syncProfileVisualsAndAudio()'), 'Missing syncProfileVisualsAndAudio helper');
  assert.ok(gameSrc.includes('backdrop.dispose()'), 'Missing WebGL backdrop.dispose() on beforeunload');
});

test('renderer.js exports modular 2D Canvas drawing helpers', () => {
  const renderer = require(path.join(ROOT, 'src', 'renderer.js'));
  const rendererSrc = fs.readFileSync(path.join(ROOT, 'src', 'renderer.js'), 'utf8');
  assert.equal(typeof renderer.drawPondScene, 'function');
  assert.equal(typeof renderer.drawCanvasLabel, 'function');
  assert.equal(typeof renderer.drawPricePill, 'function');
  assert.ok(rendererSrc.includes('"Nunito"'), 'renderer.js Canvas labels should use the loaded Nunito font');
  assert.ok(!rendererSrc.includes('Plus Jakarta Sans'), 'renderer.js should not reference unloaded Plus Jakarta Sans font');
});

test('modals.js exports createModalController factory and references valid DOM IDs & SVG symbols', () => {
  const modals = require(path.join(ROOT, 'src', 'modals.js'));
  assert.equal(typeof modals.createModalController, 'function');
  const ids = [...new Set([...modalsSrc.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]))];
  const missingIds = ids.filter((id) => !new RegExp(`id=["']${id}["']`).test(html));
  assert.deepEqual(missingIds, [], `Modal DOM IDs missing from index.html: ${missingIds.join(', ')}`);
  const symbols = [...new Set([...modalsSrc.matchAll(/#(ico-[a-z0-9-]+)/g)].map((m) => m[1]))];
  const missingSyms = symbols.filter((sym) => !new RegExp(`id=["']${sym}["']`).test(html));
  assert.deepEqual(missingSyms, [], `Modal SVG symbols missing from index.html: ${missingSyms.join(', ')}`);
});

test('production reliability & data-loss prevention guards hold in save-sanitizer.js, modals.js, and game.js', () => {
  const save = require(path.join(ROOT, 'src', 'save-sanitizer.js'));
  assert.equal(save.MAX_SAVE_STRING_LENGTH, 512 * 1024);
  assert.ok(modalsSrc.includes('function openConfirmModal('), 'Missing openConfirmModal helper in src/modals.js');
  assert.ok(modalsSrc.includes('function confirmAndImportSaveString('), 'Missing save import confirmation helper in src/modals.js');
  assert.ok(modalsSrc.includes('function requestRestartLevel()'), 'Missing guarded requestRestartLevel helper in src/modals.js');
  assert.ok(modalsSrc.includes('file.size > MAX_SAVE_STRING_LENGTH'), 'Missing pre-read JSON file size guard in src/modals.js');
  assert.ok(gameSrc.includes('function updateAutoSaveBadge('), 'Missing visible auto-save badge helper');
  assert.ok(gameSrc.includes('function handleStorageWriteError('), 'Missing storage write failure handler');
  assert.ok(gameSrc.includes("addEventListener('storage'"), 'Missing cross-tab storage conflict listener');
  assert.ok(!gameSrc.includes('setItem(LEGACY_PROFILE_KEY'), 'Redundant legacy profile write should be removed');
  assert.ok(!gameSrc.includes('setItem(LEGACY_SESSION_KEY'), 'Redundant legacy session write should be removed');

  const goalsIdx = gameSrc.indexOf('function checkLevelGoals()');
  const goalsSlice = gameSrc.slice(goalsIdx, goalsIdx + 1600);
  const saveIdx = goalsSlice.indexOf('const saved = saveProfile(true)');
  const clearIdx = goalsSlice.indexOf('clearSavedSession()');
  assert.ok(saveIdx !== -1 && clearIdx !== -1 && saveIdx < clearIdx, 'checkLevelGoals must persist profile before clearing checkpoint');

  assert.ok(gameSrc.includes('THREE_LOAD_TIMEOUT_MS') && gameSrc.includes('clearTimeout(timer)'), 'loadThreeJs must enforce a bounded load timeout with cleanup');
  const applyIdx = gameSrc.indexOf('function applySaveBundle(');
  const applySlice = gameSrc.slice(applyIdx, applyIdx + 950);
  assert.ok(applySlice.includes('const prevProfile = profile;') && applySlice.includes('profile = prevProfile;'), 'applySaveBundle must roll back profile on storage write failure');

  const devServerSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'dev-server.mjs'), 'utf8');
  assert.ok(devServerSrc.includes('fs.realpath(') && devServerSrc.includes('ROOT_REAL'), 'dev-server.mjs must enforce realpath symlink containment');
  assert.ok(devServerSrc.includes("stream.on('error'"), 'dev-server.mjs must handle read stream errors');
  assert.ok(
    devServerSrc.includes('server.requestTimeout =') &&
    devServerSrc.includes('server.headersTimeout =') &&
    devServerSrc.includes('server.keepAliveTimeout ='),
    'dev-server.mjs must configure explicit HTTP timeouts'
  );
});

test('companion SEO/GEO static pages (guide.html, about.html) and victory summary button hold invariants', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src', 'styles.css'), 'utf8');
  const twCss = fs.readFileSync(path.join(ROOT, 'src', 'tailwind.css'), 'utf8');
  const combinedCss = twCss + '\n' + css;

  // 1. Companion pages must opt into scrollable layout (overriding global html,body overflow:hidden)
  assert.ok(css.includes('html.doc-page') && css.includes('overflow-y: auto'), 'src/styles.css must allow vertical scrolling on .doc-page companion pages');

  for (const [page, cleanRoute] of [['guide.html', '/guide'], ['about.html', '/about']]) {
    const full = path.join(ROOT, page);
    assert.ok(fs.existsSync(full), `Missing companion page: ${page}`);
    const pageHtml = fs.readFileSync(full, 'utf8');
    assert.ok(/<html[^>]*class="[^"]*\bdoc-page\b/.test(pageHtml), `${page} must include class="doc-page" on <html> so the page scrolls`);
    assert.ok(pageHtml.includes(`rel="canonical" href="${cleanRoute}"`), `${page} canonical must use clean URL ${cleanRoute} matching vercel.json cleanUrls`);
    assert.ok(!/google-analytics|googletagmanager|gtag|plausible|umami/i.test(pageHtml), `Unexpected analytics in ${page}`);
    const ld = pageHtml.match(/<script\s+type=["']application\/ld\+json["']>\s*([\s\S]*?)\s*<\/script>/i);
    assert.ok(ld, `${page} missing JSON-LD`);
    const parsed = JSON.parse(ld[1]);
    assert.ok(parsed['@context'] === 'https://schema.org' && parsed['@type'], `${page} invalid JSON-LD`);

    // 2. Every utility class on companion pages must exist in src/tailwind.css or src/styles.css
    const missingClasses = [];
    for (const m of pageHtml.matchAll(/class="([^"]+)"/g)) {
      for (const cls of m[1].trim().split(/\s+/)) {
        if (!cls || cls === 'doc-page' || cls === 'group') continue;
        const esc = cls.replace(/([:\[\]\/.#%(),])/g, '\\$1');
        if (!combinedCss.includes('.' + esc) && !combinedCss.includes('.' + cls)) {
          missingClasses.push(cls);
        }
      }
    }
    assert.deepEqual([...new Set(missingClasses)], [], `${page} uses uncompiled utility classes missing from src/tailwind.css: ${[...new Set(missingClasses)].join(', ')}`);
  }

  // 3. index.html links and dev-server.mjs must support clean URLs (/guide, /about) and 404.html
  assert.ok(html.includes('href="/guide"') && html.includes('href="/about"'), 'index.html must link to clean URLs /guide and /about matching vercel.json cleanUrls');
  assert.ok(combinedCss.includes('.underline'), 'src/tailwind.css missing .underline utility used in index.html');
  const devServerSrc = fs.readFileSync(path.join(ROOT, 'scripts', 'dev-server.mjs'), 'utf8');
  assert.ok(devServerSrc.includes(".html'") || devServerSrc.includes('.html`'), 'dev-server.mjs must resolve clean URLs (e.g. /guide -> guide.html)');
  assert.ok(devServerSrc.includes('404.html'), 'dev-server.mjs must serve themed 404.html on missing routes');
  assert.ok(modalsSrc.includes('btnWinCopySummary'), 'Missing Copy Run Summary button in src/modals.js');

  // 4. Custom 404.html and about.html non-affiliation notice invariants
  const notFoundHtml = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
  assert.ok(/<html[^>]*class="[^"]*\bdoc-page\b/.test(notFoundHtml), '404.html must include class="doc-page"');
  assert.ok(notFoundHtml.includes('href="/"'), '404.html must link back to /');
  assert.ok(!/google-analytics|googletagmanager|gtag|plausible|umami/i.test(notFoundHtml), 'Unexpected analytics in 404.html');
  const aboutHtml = fs.readFileSync(path.join(ROOT, 'about.html'), 'utf8');
  assert.ok(aboutHtml.includes('not affiliated with') && aboutHtml.includes('provided as-is'), 'about.html must include non-affiliation and as-is notice');
});

console.log(`\nSmoke suite finished: ${passed} checks passed.`);
