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
  assert.ok(!gameSrc.includes('unescape(') && !gameSrc.includes('escape(atob('), 'Deprecated escape/unescape should not appear in src/game.js');
});

test('security hardening invariants hold in index.html, vercel.json, and CI workflow', () => {
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const globalHeaders = vercelCfg.headers.find((h) => h.source === '/(.*)')?.headers || [];
  const headerMap = Object.fromEntries(globalHeaders.map((h) => [h.key, h.value]));
  assert.ok(headerMap['Content-Security-Policy']?.includes("frame-ancestors 'none'"), 'Missing CSP frame-ancestors in vercel.json');
  assert.equal(headerMap['X-Frame-Options'], 'DENY');
  assert.equal(headerMap['X-Content-Type-Options'], 'nosniff');
  assert.equal(headerMap['Referrer-Policy'], 'strict-origin-when-cross-origin');

  assert.ok(/three\.min\.js["'][^>]*integrity=["']sha512-/.test(html), 'Missing SHA-512 SRI hash on three.min.js');
  assert.ok(/gsap\.min\.js["'][^>]*integrity=["']sha512-/.test(html), 'Missing SHA-512 SRI hash on gsap.min.js');
  assert.ok(!/<script\b(?![^>]*\bsrc=)[^>]*>/i.test(html), 'Unexpected inline <script> block in index.html');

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
  assert.ok(gameSrc.includes('let pausedBeforeModal = false;'), 'Missing pausedBeforeModal preservation');
  assert.ok(gameSrc.includes('function syncProfileVisualsAndAudio()'), 'Missing syncProfileVisualsAndAudio helper');
  assert.ok(gameSrc.includes('backdrop.dispose()'), 'Missing WebGL backdrop.dispose() on beforeunload');
});

test('renderer.js exports modular 2D Canvas drawing helpers', () => {
  const renderer = require(path.join(ROOT, 'src', 'renderer.js'));
  assert.equal(typeof renderer.drawPondScene, 'function');
  assert.equal(typeof renderer.drawCanvasLabel, 'function');
  assert.equal(typeof renderer.drawPricePill, 'function');
});

console.log(`\nSmoke suite finished: ${passed} checks passed.`);
