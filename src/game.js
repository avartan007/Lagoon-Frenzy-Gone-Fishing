/* Lagoon Frenzy: Gone Fishing — Core Simulation Engine, Game Feel & UI Controller */
(function () {
  'use strict';

  const {
    SPRITE_URLS,
    ANIMALS_DATA,
    ITEMS_DATA,
    BUILDINGS_CONFIG,
    UPGRADE_DEFS,
    ACT_NAMES,
    CAREER_LEVELS,
    AWARDS_LIST,
    DEFAULT_PROFILE
  } = window.LagoonData;

  const { SoundEngine } = window.LagoonAudio;
  const { escapeHtml, encodeSaveBundle, decodeSaveBundle, sanitizeProfile, sanitizeSession } = window.LagoonSave;
  const BackdropRenderer = window.LagoonWebGL ? window.LagoonWebGL.BackdropRenderer : null;
  const { drawPondScene: renderPondScene } = window.LagoonRenderer;
  const { createModalController } = window.LagoonModals;

  // --- 0. PRELOAD ILLUSTRATED 2.5D SPRITES & BACKDROP ---
  const SPRITES = {};
  for (const [key, url] of Object.entries(SPRITE_URLS)) {
    const img = new Image();
    img.src = url;
    SPRITES[key] = img;
  }

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- 1. PERSISTENT CLIENT-SIDE STORAGE ---
  const SAVE_PROFILE_KEY = 'lagoon_frenzy_save_v1';
  const LEGACY_PROFILE_KEY = 'ff_gone_fishing_save_v1';
  const SAVE_SESSION_KEY = 'lagoon_frenzy_active_session_v2';
  const LEGACY_SESSION_KEY = 'ff_gone_fishing_active_session_v2';

  let profile = JSON.parse(JSON.stringify(DEFAULT_PROFILE));
  let selectedMapActFilter = 'all';

  const sfx = new SoundEngine();
  let backdrop = null;
  let threeLoadPromise = null;
  const THREE_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/0.160.0/three.min.js';
  const THREE_CDN_INTEGRITY = 'sha512-vnmn/Qqn6aG0POAc9mIGzjq0IybrvxJXYDafNvp9JSnDGxeF3pbkSqLvf+YGd5ku63pT7sa/jxHn7/d0mU8+tA==';
  const THREE_LOAD_TIMEOUT_MS = 10000;

  function loadThreeJs() {
    if (typeof window.THREE !== 'undefined') return Promise.resolve(true);
    if (threeLoadPromise) return threeLoadPromise;
    threeLoadPromise = new Promise((resolve) => {
      let settled = false;
      const script = document.createElement('script');
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (!ok) {
          threeLoadPromise = null;
          if (script.parentNode) script.parentNode.removeChild(script);
        }
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), THREE_LOAD_TIMEOUT_MS);
      script.src = THREE_CDN_URL;
      script.integrity = THREE_CDN_INTEGRITY;
      script.crossOrigin = 'anonymous';
      script.referrerPolicy = 'no-referrer';
      script.async = true;
      script.onload = () => finish(typeof window.THREE !== 'undefined');
      script.onerror = () => finish(false);
      document.head.appendChild(script);
    });
    return threeLoadPromise;
  }

  function ensureWebglBackdrop() {
    if (!BackdropRenderer || profile.graphics?.webglWater === false) return;
    if (backdrop) {
      backdrop.setEnabled(true);
      return;
    }
    const webglCanvas = document.getElementById('webglBackdrop');
    if (!webglCanvas) return;
    loadThreeJs().then((ok) => {
      if (!ok || backdrop || profile.graphics?.webglWater === false) return;
      const inst = new BackdropRenderer(webglCanvas);
      if (inst.init()) {
        backdrop = inst;
        backdrop.setEnabled(true);
        backdrop.setAmbience(profile.ambience || 'day', true);
        const { w, h } = getPondCenterAndRadii();
        backdrop.resize(w, h);
        if (gameState.screen === 'pond') drawPondScene();
      }
    });
  }
  const coinAnimProxy = { value: -1 };
  let lastComboShown = 0;
  let storageWriteFailed = false;
  let storageConflictDetected = false;

  function updateAutoSaveBadge(state, text) {
    const badge = document.getElementById('hudAutoSaveBadge');
    if (!badge) return;
    badge.classList.remove('text-[#bbf7d0]', 'text-[#fca5a5]', 'text-[#fde047]');
    if (state === 'error') {
      badge.textContent = text || 'Save Failed';
      badge.classList.add('text-[#fca5a5]');
      badge.title = 'Browser storage write failed (quota full or private browsing)';
    } else if (state === 'conflict') {
      badge.textContent = text || 'Tab Conflict';
      badge.classList.add('text-[#fde047]');
      badge.title = 'Another tab updated your save. Reload or Save manually to take over.';
    } else {
      badge.textContent = text || 'Auto-Saved';
      badge.classList.add('text-[#bbf7d0]');
      badge.title = 'Progress auto-saved locally';
    }
  }

  function handleStorageWriteError(notify = false) {
    const wasFailed = storageWriteFailed;
    storageWriteFailed = true;
    updateAutoSaveBadge('error', 'Save Failed');
    if (!wasFailed || notify) {
      showToast('Browser storage full or blocked — export a Save Code or .JSON backup.');
    }
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(SAVE_PROFILE_KEY) || localStorage.getItem(LEGACY_PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        profile = sanitizeProfile(parsed, window.LagoonData);
      }
    } catch (_) {}
    sfx.configure(profile.audio);
  }

  function saveProfile(force = false) {
    let ok = false;
    try {
      localStorage.setItem(SAVE_PROFILE_KEY, JSON.stringify(profile));
      storageWriteFailed = false;
      if (force) storageConflictDetected = false;
      ok = true;
    } catch (_) {
      handleStorageWriteError(force);
    }
    updateTitleAndMapUI();
    return ok;
  }

  // --- 2. RUNTIME POND GAME STATE ---
  const gameState = {
    screen: 'title',
    mode: 'career',
    currentLevelNum: 1,
    paused: false,
    speedMultiplier: 1.0,
    coins: 250,
    elapsedTime: 0,
    autoSaveAccum: 0,
    frenzyCharge: 40,
    frenzyActiveTimer: 0,
    bonusStarfishTimer: 16,
    goldTargetTime: 150,
    silverTargetTime: 220,
    bearSpawnTimer: 0,
    bearInterval: 22,
    comboCount: 0,
    comboTimer: 0,
    shakeTrauma: 0,
    hitStopTimer: 0,
    rescueCooldown: 0,
    animals: [],
    foods: [],
    drops: [],
    bonusChests: [],
    bearWarnings: [],
    bears: [],
    buildings: [],
    bubbles: [],
    particles: [],
    floatingTexts: [],
    ripples: [],
    swipeTrail: [],
    hoverTarget: null,
    warehouse: {},
    harvestedTotals: {},
    boat: { active: false, timer: 0, duration: 8, pendingCoins: 0 },
    heli: { active: false, timer: 0, duration: 6, pendingItem: null, pendingQty: 0 },
    levelCompleteTriggered: false
  };

  // --- 3. GAME FEEL HELPERS (Trauma Shake, Particles, Ripples, Floating Text) ---
  function addTrauma(amount) {
    if (prefersReducedMotion()) return;
    gameState.shakeTrauma = Math.min(1, gameState.shakeTrauma + amount);
  }

  function spawnParticles(x, y, color, count = 8, speed = 85) {
    if (prefersReducedMotion()) return;
    const cap = 90;
    for (let i = 0; i < count; i++) {
      if (gameState.particles.length >= cap) gameState.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      gameState.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 22,
        r: 2.2 + Math.random() * 2.8,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function addFloatingText(x, y, text, color = '#fff3a1') {
    gameState.floatingTexts.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
  }

  function addRipple(x, y, maxR = 38, color = 'rgba(186, 230, 253, 0.7)') {
    gameState.ripples.push({ x, y, r: 4, maxR, color, alpha: 0.85 });
    if (backdrop && backdrop.isActive()) {
      const { w, h } = getPondCenterAndRadii();
      const u = x / Math.max(1, w);
      const v = 1 - y / Math.max(1, h);
      const strength = Math.min(1.4, Math.max(0.35, maxR / 60));
      backdrop.addRipple(u, v, strength);
    }
  }

  function triggerHitStop(sec = 0.04) {
    if (prefersReducedMotion()) return;
    gameState.hitStopTimer = Math.max(gameState.hitStopTimer, sec);
  }

  function showToast(msg) {
    const banner = document.getElementById('toastBanner');
    if (!banner) return;
    banner.textContent = msg;
    clearTimeout(banner._hideTimer);
    if (window.gsap && !prefersReducedMotion()) {
      window.gsap.killTweensOf(banner);
      banner.classList.remove('opacity-0', '-translate-y-2');
      window.gsap.fromTo(
        banner,
        { opacity: 0, y: -10, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.22, ease: 'power3.out' }
      );
      banner._hideTimer = setTimeout(() => {
        window.gsap.to(banner, {
          opacity: 0,
          y: -6,
          duration: 0.2,
          ease: 'power2.out',
          onComplete: () => banner.classList.add('opacity-0', '-translate-y-2')
        });
      }, 2500);
    } else {
      banner.classList.remove('opacity-0', '-translate-y-2');
      banner.classList.add('opacity-100', 'translate-y-0');
      banner._hideTimer = setTimeout(() => {
        banner.classList.remove('opacity-100', 'translate-y-0');
        banner.classList.add('opacity-0', '-translate-y-2');
      }, 2600);
    }
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  // --- 4. UPGRADE & CAPACITY HELPERS ---
  function getUpgradeLevel(key) {
    return Math.max(1, Math.min(5, profile.upgrades[key] || 1));
  }
  function getWarehouseCapacity() {
    return UPGRADE_DEFS.warehouseLevel.caps[getUpgradeLevel('warehouseLevel') - 1];
  }
  function getWarehouseUsed() {
    let used = 0;
    for (const [k, qty] of Object.entries(gameState.warehouse)) {
      const item = ITEMS_DATA[k];
      if (item && qty > 0) used += qty * (item.size || 1);
    }
    return used;
  }
  function getBoatDuration() {
    return UPGRADE_DEFS.boatLevel.durations[getUpgradeLevel('boatLevel') - 1];
  }
  function getBoatSaleBonusMult() {
    return UPGRADE_DEFS.boatLevel.saleBonusMult[getUpgradeLevel('boatLevel') - 1];
  }
  function getHeliDuration() {
    return UPGRADE_DEFS.heliLevel.durations[getUpgradeLevel('heliLevel') - 1];
  }
  function getHeliCostMult() {
    return UPGRADE_DEFS.heliLevel.costMult[getUpgradeLevel('heliLevel') - 1];
  }
  function getItemImportCost(itemKey) {
    const base = ITEMS_DATA[itemKey]?.importCost || 50;
    return Math.max(10, Math.round(base * getHeliCostMult()));
  }
  function getPelletBatchCount() {
    return UPGRADE_DEFS.feederLevel.counts[getUpgradeLevel('feederLevel') - 1];
  }

  function canFactoryRun(b) {
    if (!b || b.level <= 0 || b.busy) return false;
    const hasPrimary = b.input.every((k) => (gameState.warehouse[k] || 0) >= 1);
    const hasAlt = b.altInput ? b.altInput.every((k) => (gameState.warehouse[k] || 0) >= 1) : false;
    return hasPrimary || hasAlt;
  }

  function addFrenzyCharge(amount) {
    if (gameState.frenzyActiveTimer > 0) return;
    gameState.frenzyCharge = Math.min(100, (gameState.frenzyCharge || 0) + amount);
    updateFrenzyButtonUI();
  }

  function triggerGoldenFrenzy() {
    if (gameState.screen !== 'pond') return;
    if (gameState.frenzyActiveTimer > 0) {
      showToast(`Golden Fever Frenzy active (${Math.ceil(gameState.frenzyActiveTimer)}s left).`);
      return;
    }
    if (gameState.frenzyCharge < 100) {
      showToast(`Charge Frenzy to 100% by collecting drops and caging bears (${Math.round(gameState.frenzyCharge)}%).`);
      return;
    }
    gameState.frenzyCharge = 0;
    gameState.frenzyActiveTimer = 12.0;
    sfx.frenzyChord();
    addTrauma(0.55);
    triggerHitStop(0.05);
    const { cx, cy } = getPondCenterAndRadii();
    spawnParticles(cx, cy, '#fde047', 22, 140);
    addFloatingText(cx, cy - 30, '2X Golden Fever Frenzy (12s)', '#fde047');
    addRipple(cx, cy, 145, 'rgba(250, 204, 21, 0.9)');
    showToast('2X Golden Fever Frenzy active — fish produce 2.2x faster with +$25 per drop.');
    updateFrenzyButtonUI();
  }

  function updateFrenzyButtonUI() {
    const btn = document.getElementById('btnTriggerFrenzy');
    const lbl = document.getElementById('frenzyBtnLabel');
    const fill = document.getElementById('frenzyFillBar');
    if (!btn || !lbl) return;
    if (gameState.frenzyActiveTimer > 0) {
      lbl.textContent = `FEVER ${Math.ceil(gameState.frenzyActiveTimer)}s`;
      btn.classList.add('frenzy-ready-glow');
      if (fill) fill.style.transform = `scaleX(${Math.max(0, Math.min(1, gameState.frenzyActiveTimer / 12))})`;
    } else if (gameState.frenzyCharge >= 100) {
      lbl.textContent = 'Frenzy Ready';
      btn.classList.add('frenzy-ready-glow');
      if (fill) fill.style.transform = 'scaleX(1)';
    } else {
      lbl.textContent = `Frenzy ${Math.round(gameState.frenzyCharge)}%`;
      btn.classList.remove('frenzy-ready-glow');
      if (fill) fill.style.transform = `scaleX(${Math.max(0, Math.min(1, gameState.frenzyCharge / 100))})`;
    }
  }

  function unlockAward(awardId) {
    if (!profile.awards[awardId]) {
      profile.awards[awardId] = true;
      const aw = AWARDS_LIST.find((a) => a.id === awardId);
      if (aw) {
        sfx.fanfare();
        showToast(`Award unlocked: ${aw.title}.`);
      }
      saveProfile();
    }
  }

  function performEquipmentUpgrade(upgKey, currency = 'coins') {
    const def = UPGRADE_DEFS[upgKey];
    if (!def) return false;
    const curLv = getUpgradeLevel(upgKey);
    if (curLv >= 5) {
      showToast(`${def.name} is already at Maximum Level (Lv.5).`);
      return false;
    }
    if (currency === 'coins') {
      const cost = def.coinCosts[curLv];
      if (gameState.coins < cost) {
        showToast(`Need $${cost} in-level coins to upgrade ${def.shortLabel} to Lv.${curLv + 1}.`);
        return false;
      }
      gameState.coins -= cost;
    } else {
      const cost = def.starCosts[curLv];
      if (profile.stars < cost) {
        showToast(`Need ${cost} Career Stars to upgrade ${def.shortLabel} to Lv.${curLv + 1}.`);
        return false;
      }
      profile.stars -= cost;
    }

    profile.upgrades[upgKey] = curLv + 1;
    const newLv = profile.upgrades[upgKey];

    if (upgKey === 'boatLevel' && gameState.boat.active) {
      gameState.boat.duration = getBoatDuration();
      gameState.boat.timer = Math.min(gameState.boat.timer, gameState.boat.duration);
    }
    if (upgKey === 'heliLevel' && gameState.heli.active) {
      gameState.heli.duration = getHeliDuration();
      gameState.heli.timer = Math.min(gameState.heli.timer, gameState.heli.duration);
    }

    if (newLv >= 3 && (upgKey === 'boatLevel' || upgKey === 'heliLevel')) {
      unlockAward('fleet_admiral');
    }

    sfx.upgradeChime();
    saveProfile();
    saveActiveSession(false);
    updatePondHud();
    showToast(`Upgraded ${def.shortLabel} to Lv.${newLv}: ${def.levels[newLv - 1]}`);
    return true;
  }

  // --- 5. MID-LEVEL CHECKPOINT SAVE / RESUME / PORTABLE CODE ---
  function saveActiveSession(showNotification = false, force = false) {
    if (gameState.screen !== 'pond' || gameState.levelCompleteTriggered) return false;
    if (storageConflictDetected && !force) {
      updateAutoSaveBadge('conflict', 'Tab Conflict');
      return false;
    }
    try {
      const { w, h } = getPondCenterAndRadii();
      const snapshot = {
        version: 2,
        savedAt: Date.now(),
        mode: gameState.mode,
        currentLevelNum: gameState.currentLevelNum,
        coins: gameState.coins,
        elapsedTime: gameState.elapsedTime,
        frenzyCharge: gameState.frenzyCharge,
        frenzyActiveTimer: gameState.frenzyActiveTimer,
        goldTargetTime: gameState.goldTargetTime,
        silverTargetTime: gameState.silverTargetTime,
        bearSpawnTimer: gameState.bearSpawnTimer,
        bearInterval: gameState.bearInterval,
        currentGoals: gameState.currentGoals,
        warehouse: gameState.warehouse,
        harvestedTotals: gameState.harvestedTotals,
        boat: gameState.boat,
        heli: gameState.heli,
        animals: gameState.animals.map((a) => ({
          id: a.id,
          type: a.type,
          xRatio: a.x / Math.max(1, w),
          yRatio: a.y / Math.max(1, h),
          vx: a.vx,
          vy: a.vy,
          hunger: a.hunger,
          dropTimer: a.dropTimer,
          facing: a.facing,
          bobPhase: a.bobPhase
        })),
        drops: gameState.drops.map((d) => ({
          id: d.id,
          itemKey: d.itemKey,
          xRatio: d.x / Math.max(1, w),
          yRatio: d.y / Math.max(1, h),
          life: d.life,
          maxLife: d.maxLife,
          bob: d.bob
        })),
        bears: gameState.bears.map((b) => ({
          id: b.id,
          xRatio: b.x / Math.max(1, w),
          yRatio: b.y / Math.max(1, h),
          vx: b.vx,
          vy: b.vy,
          clicks: b.clicks,
          maxClicks: b.maxClicks,
          cageDecay: b.cageDecay,
          caged: b.caged,
          life: b.life,
          facing: b.facing
        })),
        buildings: gameState.buildings.map((b) => ({
          id: b.id,
          level: b.level,
          busy: b.busy,
          progress: b.progress,
          batchCount: b.batchCount,
          activeOutput: b.activeOutput
        }))
      };
      localStorage.setItem(SAVE_SESSION_KEY, JSON.stringify(snapshot));
      storageWriteFailed = false;
      if (force) storageConflictDetected = false;
      updateAutoSaveBadge('ok', `Saved ${formatTime(gameState.elapsedTime)}`);
      if (showNotification) {
        showToast(`Progress saved: Island ${gameState.currentLevelNum}, ${formatTime(gameState.elapsedTime)}, $${gameState.coins}`);
      }
      updateContinueButtonsUI();
      return true;
    } catch (_) {
      handleStorageWriteError(showNotification || force);
      return false;
    }
  }

  function getSavedSessionMetadata() {
    try {
      const raw = localStorage.getItem(SAVE_SESSION_KEY) || localStorage.getItem(LEGACY_SESSION_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return sanitizeSession(data, window.LagoonData);
    } catch (_) {
      return null;
    }
  }

  function clearSavedSession() {
    try {
      localStorage.removeItem(SAVE_SESSION_KEY);
      localStorage.removeItem(LEGACY_SESSION_KEY);
    } catch (_) {}
    updateContinueButtonsUI();
  }

  function resumeSavedSession() {
    const snap = getSavedSessionMetadata();
    if (!snap) {
      startPondLevel(profile.unlockedLevel || 1, 'career');
      return;
    }
    startPondLevel(snap.currentLevelNum, snap.mode || 'career', true);

    const { w, h } = getPondCenterAndRadii();
    gameState.coins = snap.coins ?? gameState.coins;
    gameState.elapsedTime = snap.elapsedTime ?? 0;
    gameState.frenzyCharge = snap.frenzyCharge ?? 35;
    gameState.frenzyActiveTimer = snap.frenzyActiveTimer ?? 0;
    gameState.bearSpawnTimer = snap.bearSpawnTimer ?? 15;
    gameState.warehouse = Object.assign({}, snap.warehouse || {});
    gameState.harvestedTotals = Object.assign({}, snap.harvestedTotals || {});
    if (snap.boat) gameState.boat = Object.assign({}, gameState.boat, snap.boat);
    if (snap.heli) gameState.heli = Object.assign({}, gameState.heli, snap.heli);

    if (Array.isArray(snap.animals)) {
      gameState.animals = snap.animals.map((a) => ({
        id: a.id || ('anim_' + Math.random().toString(36).slice(2)),
        type: a.type,
        x: (a.xRatio ?? 0.5) * w,
        y: (a.yRatio ?? 0.5) * h,
        vx: a.vx ?? 40,
        vy: a.vy ?? 20,
        hunger: a.hunger ?? 100,
        dropTimer: a.dropTimer ?? 10,
        facing: a.facing ?? 1,
        bobPhase: a.bobPhase ?? 0,
        popScale: 1
      }));
    }

    if (Array.isArray(snap.drops)) {
      gameState.drops = snap.drops.map((d) => ({
        id: d.id || ('drp_' + Math.random().toString(36).slice(2)),
        itemKey: d.itemKey,
        x: (d.xRatio ?? 0.5) * w,
        y: (d.yRatio ?? 0.5) * h,
        life: d.life ?? 20,
        maxLife: d.maxLife ?? 24,
        bob: d.bob ?? 0
      }));
    }

    if (Array.isArray(snap.bears)) {
      gameState.bears = snap.bears.map((b) => ({
        id: b.id || ('bear_' + Math.random().toString(36).slice(2)),
        x: (b.xRatio ?? 0.5) * w,
        y: (b.yRatio ?? 0.5) * h,
        vx: b.vx ?? 40,
        vy: b.vy ?? 30,
        clicks: b.clicks ?? 0,
        maxClicks: b.maxClicks ?? 4,
        cageDecay: b.cageDecay ?? 0,
        caged: !!b.caged,
        life: b.life ?? 15,
        facing: b.facing ?? 1,
        graceTimer: 0,
        hitScale: 1
      }));
    }

    if (Array.isArray(snap.buildings)) {
      snap.buildings.forEach((savedB) => {
        const target = gameState.buildings.find((b) => b.id === savedB.id);
        if (target) {
          target.level = savedB.level ?? target.level;
          target.busy = !!savedB.busy;
          target.progress = savedB.progress ?? 0;
          target.batchCount = savedB.batchCount ?? 1;
          target.activeOutput = savedB.activeOutput || target.output;
        }
      });
    }

    updatePondHud();
    drawPondScene();
    const label = snap.mode === 'endless' ? 'Endless Mode' : `Island ${snap.currentLevelNum}`;
    showToast(`Resumed Checkpoint: ${label} at ${formatTime(gameState.elapsedTime)} ($${gameState.coins})`);
  }

  function updateContinueButtonsUI() {
    const snap = getSavedSessionMetadata();
    const lblEl = document.getElementById('continueSavedLabel');
    const mapContBtn = document.getElementById('btnMapContinueSaved');
    if (snap) {
      const modeTitle = snap.mode === 'endless' ? 'Endless Pond' : `Island ${snap.currentLevelNum}`;
      if (lblEl) lblEl.textContent = `Continue ${modeTitle} (${formatTime(snap.elapsedTime)} | $${snap.coins})`;
      if (mapContBtn) mapContBtn.textContent = `Resume ${modeTitle} (${formatTime(snap.elapsedTime)})`;
    } else {
      const nextLv = profile.unlockedLevel || 1;
      if (lblEl) lblEl.textContent = `Continue Career (Island ${nextLv} / ${CAREER_LEVELS.length})`;
      if (mapContBtn) mapContBtn.textContent = `Play Island ${nextLv}`;
    }
  }

  function exportSaveBundleString() {
    const bundle = {
      magic: 'LAGOON_FRENZY_V2',
      exportedAt: new Date().toISOString(),
      profile,
      session: getSavedSessionMetadata()
    };
    return encodeSaveBundle(bundle);
  }

  function parseSaveBundleString(str) {
    try {
      const parsed = decodeSaveBundle(str);
      if (!parsed || (!parsed.profile && !parsed.playerName)) return null;
      const cleanProfile = sanitizeProfile(parsed.profile || parsed, window.LagoonData);
      const cleanSession = parsed.session ? sanitizeSession(parsed.session, window.LagoonData) : null;
      return { profile: cleanProfile, session: cleanSession };
    } catch (_) {
      return null;
    }
  }

  function applySaveBundle(bundle) {
    if (!bundle || !bundle.profile) return false;
    const prevProfile = profile;
    profile = bundle.profile;
    if (!saveProfile(true)) {
      profile = prevProfile;
      syncProfileVisualsAndAudio();
      updateContinueButtonsUI();
      updateTitleAndMapUI();
      return false;
    }
    if (bundle.session) {
      try {
        localStorage.setItem(SAVE_SESSION_KEY, JSON.stringify(bundle.session));
      } catch (_) {
        profile = prevProfile;
        try {
          localStorage.setItem(SAVE_PROFILE_KEY, JSON.stringify(prevProfile));
        } catch (_) {}
        handleStorageWriteError(true);
        syncProfileVisualsAndAudio();
        updateContinueButtonsUI();
        updateTitleAndMapUI();
        return false;
      }
    }
    syncProfileVisualsAndAudio();
    updateContinueButtonsUI();
    updateTitleAndMapUI();
    return true;
  }


  // --- 6. LEVEL INITIALIZATION & POND GEOMETRY ---
  function startPondLevel(levelNum, mode = 'career', skipInitialSave = false) {
    sfx.init();
    sfx.startBgm(() => gameState.screen === 'pond' && !gameState.paused);
    gameState.screen = 'pond';
    gameState.mode = mode;
    gameState.currentLevelNum = levelNum;
    gameState.paused = false;
    gameState.elapsedTime = 0;
    gameState.autoSaveAccum = 0;
    gameState.frenzyCharge = 50;
    gameState.frenzyActiveTimer = 0;
    gameState.bonusStarfishTimer = 14;
    gameState.comboCount = 0;
    gameState.comboTimer = 0;
    gameState.shakeTrauma = 0;
    gameState.hitStopTimer = 0;
    coinAnimProxy.value = -1;
    gameState.rescueCooldown = 0;
    gameState.levelCompleteTriggered = false;
    gameState.animals = [];
    gameState.foods = [];
    gameState.drops = [];
    gameState.bonusChests = [];
    gameState.bearWarnings = [];
    gameState.bears = [];
    gameState.bubbles = [];
    gameState.particles = [];
    gameState.floatingTexts = [];
    gameState.ripples = [];
    gameState.swipeTrail = [];
    gameState.hoverTarget = null;
    gameState.warehouse = {};
    gameState.harvestedTotals = {};
    gameState.boat = { active: false, timer: 0, duration: getBoatDuration(), pendingCoins: 0 };
    gameState.heli = { active: false, timer: 0, duration: getHeliDuration(), pendingItem: null, pendingQty: 0 };

    const lvlConfig = mode === 'endless'
      ? {
          level: 99,
          title: 'Endless Archipelago Sandbox',
          subtitle: 'Build every factory, upgrade Boat & Helicopter to Lv.5, and raise Dolphins.',
          startCoins: 1800,
          startAnimals: { salmon: 3, sturgeon: 1, seahorse: 1 },
          startBuildings: ['incubator', 'red_refinery'],
          bearInterval: 18,
          goldTime: 9999,
          silverTime: 9999,
          rewardStars: 5,
          goals: { coins: 50000, sushi_platter: 10, fine_jewelry: 10 }
        }
      : (CAREER_LEVELS.find((l) => l.level === levelNum) || CAREER_LEVELS[0]);

    gameState.coins = lvlConfig.startCoins;
    gameState.bearInterval = lvlConfig.bearInterval;
    gameState.bearSpawnTimer = lvlConfig.bearInterval * 0.75;
    gameState.goldTargetTime = lvlConfig.goldTime;
    gameState.silverTargetTime = lvlConfig.silverTime;
    gameState.currentGoals = Object.assign({}, lvlConfig.goals);

    const lvBadge = document.getElementById('hudLevelBadge');
    if (lvBadge) lvBadge.textContent = mode === 'endless' ? 'Endless' : `Island ${lvlConfig.level}/${CAREER_LEVELS.length}`;

    gameState.buildings = BUILDINGS_CONFIG.map((cfg) => ({
      ...cfg,
      level: (lvlConfig.startBuildings || []).includes(cfg.id) ? 1 : 0,
      busy: false,
      progress: 0,
      batchCount: 1,
      activeOutput: cfg.output
    }));

    for (const [type, count] of Object.entries(lvlConfig.startAnimals || {})) {
      for (let i = 0; i < count; i++) spawnAnimalInPond(type, false);
    }

    for (let i = 0; i < 14; i++) {
      const pt = randomPointInPond();
      gameState.bubbles.push({
        x: pt.x,
        y: pt.y,
        r: 2 + Math.random() * 3.5,
        speed: 10 + Math.random() * 14,
        wobble: Math.random() * Math.PI * 2
      });
    }

    document.getElementById('screenTitle').classList.add('hidden');
    document.getElementById('screenMap').classList.add('hidden');
    document.getElementById('pondTopHud').classList.remove('hidden');
    document.getElementById('pondBottomHud').classList.remove('hidden');
    updatePauseButtonUI();

    resizeCanvas();
    ensureWebglBackdrop();
    renderTopAnimalBar();
    updateFrenzyButtonUI();
    updatePondHud();
    storageConflictDetected = false;
    if (!skipInitialSave) {
      saveActiveSession(false, true);
      showToast(`Island ${lvlConfig.level}: ${lvlConfig.title} — ${lvlConfig.subtitle}`);
    }
  }

  function getPondCenterAndRadii() {
    const canvas = document.getElementById('gameCanvas');
    const w = canvas.width || 960;
    const h = canvas.height || 540;
    return { cx: w * 0.50, cy: h * 0.52, rx: w * 0.285, ry: h * 0.285, w, h };
  }

  function randomPointInPond() {
    const { cx, cy, rx, ry } = getPondCenterAndRadii();
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * 0.78;
    return {
      x: cx + Math.cos(angle) * rx * dist,
      y: cy + Math.sin(angle) * ry * dist
    };
  }

  function spawnAnimalInPond(type, chargeCoins = true) {
    const data = ANIMALS_DATA[type];
    if (!data) return;
    if (chargeCoins) {
      if (gameState.coins < data.cost) {
        showToast(`Need $${data.cost} to buy ${data.name}.`);
        return;
      }
      gameState.coins -= data.cost;
      sfx.splash();
    }
    const pt = randomPointInPond();
    const angle = Math.random() * Math.PI * 2;
    gameState.animals.push({
      id: 'anim_' + Math.random().toString(36).slice(2),
      type,
      x: pt.x,
      y: pt.y,
      vx: Math.cos(angle) * data.speed,
      vy: Math.sin(angle) * data.speed,
      hunger: 100,
      dropTimer: data.dropInterval * (0.6 + Math.random() * 0.4),
      facing: Math.cos(angle) >= 0 ? 1 : -1,
      bobPhase: Math.random() * Math.PI * 2,
      popScale: 1.25
    });
    addRipple(pt.x, pt.y, 44);
    spawnParticles(pt.x, pt.y, '#bae6fd', 6, 70);
    updatePondHud();
  }

  function dropFoodInPond(foodType, customX = null, customY = null) {
    const cost = foodType === 'mackerel' ? 60 : 5;
    if (gameState.coins < cost) {
      showToast(`Need $${cost} to drop ${foodType === 'mackerel' ? 'Mackerel' : 'Fish Pellets'}.`);
      return;
    }
    gameState.coins -= cost;
    sfx.splash();
    addFrenzyCharge(4);
    const count = foodType === 'mackerel' ? 2 : getPelletBatchCount();
    for (let i = 0; i < count; i++) {
      const pt = (customX !== null && customY !== null)
        ? { x: customX + (Math.random() - 0.5) * 55, y: customY + (Math.random() - 0.5) * 40 }
        : randomPointInPond();
      gameState.foods.push({
        id: 'fd_' + Math.random().toString(36).slice(2),
        type: foodType,
        x: pt.x,
        y: pt.y,
        life: 26
      });
      addRipple(pt.x, pt.y, 24);
    }
    if (customX !== null && customY !== null) {
      spawnParticles(customX, customY, '#fef08a', 5, 55);
    }
    updatePondHud();
  }

  function spawnPondDrop(itemKey, x, y) {
    const item = ITEMS_DATA[itemKey];
    if (!item) return;
    sfx.pop(1);
    gameState.drops.push({
      id: 'drp_' + Math.random().toString(36).slice(2),
      itemKey,
      x,
      y,
      life: 24,
      maxLife: 24,
      bob: Math.random() * Math.PI * 2
    });
    addRipple(x, y, 28, 'rgba(253, 224, 71, 0.65)');
    spawnParticles(x, y, item.rim || '#fde047', 5, 60);
  }

  function spawnDriftingBonusStarfish() {
    const pt = randomPointInPond();
    const isClam = Math.random() > 0.5;
    gameState.bonusChests.push({
      id: 'bns_' + Math.random().toString(36).slice(2),
      emoji: isClam ? '🎁' : '🌟',
      label: isClam ? 'Mystery Clam' : 'Golden Starfish',
      rewardCoins: isClam ? 220 : 150,
      x: pt.x,
      y: pt.y,
      life: 14,
      bob: Math.random() * Math.PI * 2
    });
    addRipple(pt.x, pt.y, 44, 'rgba(250, 204, 21, 0.85)');
  }

  function collectBonusStarfish(bns) {
    sfx.coin();
    addTrauma(0.22);
    gameState.coins += bns.rewardCoins;
    addFrenzyCharge(25);
    spawnParticles(bns.x, bns.y, '#fde047', 14, 110);
    addFloatingText(bns.x, bns.y - 16, `+$${bns.rewardCoins} & +25% Frenzy!`, '#fde047');
    gameState.bonusChests = gameState.bonusChests.filter((item) => item.id !== bns.id);
    updatePondHud();
    checkLevelGoals();
  }

  function collectDrop(dropObj, bySeahorse = false) {
    const item = ITEMS_DATA[dropObj.itemKey];
    if (!item) return false;
    const used = getWarehouseUsed();
    const cap = getWarehouseCapacity();
    if (used + (item.size || 1) > cap) {
      if (!bySeahorse) {
        showToast('Pier Warehouse is full. Sell cargo on the Speedboat or upgrade your Shed.');
      }
      return false;
    }
    gameState.warehouse[dropObj.itemKey] = (gameState.warehouse[dropObj.itemKey] || 0) + 1;
    gameState.harvestedTotals[dropObj.itemKey] = (gameState.harvestedTotals[dropObj.itemKey] || 0) + 1;

    if (dropObj.itemKey === 'treasure_chest') {
      profile.totalTreasureFound = (profile.totalTreasureFound || 0) + 1;
      if (profile.totalTreasureFound >= 5) unlockAward('dolphin_diver');
    }

    addFrenzyCharge(10);

    if (gameState.frenzyActiveTimer > 0) {
      gameState.coins += 25;
      addFloatingText(dropObj.x, dropObj.y - 36, '+$25 Frenzy!', '#fef08a');
    }

    if (!bySeahorse) {
      gameState.comboCount = gameState.comboTimer > 0 ? gameState.comboCount + 1 : 1;
      gameState.comboTimer = 1.75;
      if (gameState.comboCount >= 5) unlockAward('combo_master');
      if (gameState.comboCount >= 2) {
        const comboBonus = Math.min(60, gameState.comboCount * 6);
        gameState.coins += comboBonus;
        addFloatingText(dropObj.x, dropObj.y - 28, `Combo x${gameState.comboCount}! +$${comboBonus}`, '#fb923c');
      }
    }

    sfx.pop(bySeahorse ? 1 : gameState.comboCount);
    spawnParticles(dropObj.x, dropObj.y, item.rim || '#fde047', 6, 75);
    addFloatingText(dropObj.x, dropObj.y - 12, `+1 ${item.name}`, '#fde047');
    gameState.drops = gameState.drops.filter((d) => d.id !== dropObj.id);
    updatePondHud();
    checkLevelGoals();
    return true;
  }

  // Telegraph bear arrival 2.2s before splash so player can react fairly
  function scheduleBearWarning() {
    const pt = randomPointInPond();
    sfx.bearWarn();
    gameState.bearWarnings.push({
      id: 'warn_' + Math.random().toString(36).slice(2),
      x: pt.x,
      y: pt.y,
      timer: 2.2,
      maxTimer: 2.2
    });
    showToast('Bear incoming — watch the red splash radar ring.');
  }

  function spawnBearAt(x, y) {
    sfx.bearRoar();
    addTrauma(0.35);
    const angle = Math.random() * Math.PI * 2;
    gameState.bears.push({
      id: 'bear_' + Math.random().toString(36).slice(2),
      x,
      y,
      vx: Math.cos(angle) * 44,
      vy: Math.sin(angle) * 44,
      clicks: 0,
      maxClicks: 4,
      cageDecay: 0,
      caged: false,
      life: 20,
      facing: 1,
      graceTimer: 1.0, // 1s splash grace before it can toss fish
      hitScale: 1.25
    });
    addRipple(x, y, 64, 'rgba(248, 113, 113, 0.9)');
    spawnParticles(x, y, '#fca5a5', 10, 95);
  }

  // Soft-lock prevention: Coast Guard Care Package if player has 0 producers & cannot buy a Salmon
  function checkSoftLockBailout() {
    if (gameState.rescueCooldown > 0 || gameState.levelCompleteTriggered) return;
    const producers = gameState.animals.filter((a) => ANIMALS_DATA[a.type]?.role === 'producer').length;
    const hasCargo = getWarehouseUsed() > 0;
    const hasDrops = gameState.drops.length > 0;
    const busyFactories = gameState.buildings.some((b) => b.busy);
    if (producers === 0 && !hasCargo && !hasDrops && !busyFactories && !gameState.boat.active && gameState.coins < 100) {
      gameState.rescueCooldown = 15;
      gameState.coins += 120;
      spawnAnimalInPond('salmon', false);
      sfx.rescueChime();
      const { cx, cy } = getPondCenterAndRadii();
      addFloatingText(cx, cy - 20, 'Coast Guard Rescue: +$120 & 1 Salmon', '#86efac');
      showToast('Coast Guard Rescue deployed — +$120 coins and 1 free Salmon added.');
      updatePondHud();
    }
  }

  // --- 7. BUILDING CLICK & PRODUCTION LOGIC ---
  function handleBuildingClick(b) {
    if (b.level === 0) {
      if (gameState.coins < b.baseCost) {
        showToast(`Need $${b.baseCost} to build ${b.name}.`);
        return;
      }
      gameState.coins -= b.baseCost;
      b.level = 1;
      sfx.coin();
      spawnParticles(b.x, b.y, '#86efac', 12, 85);
      addFloatingText(b.x, b.y - 25, `Built ${b.name}!`, '#86efac');
      updatePondHud();
      return;
    }

    if (b.busy) {
      b.progress += 0.55;
      sfx.pop(2);
      spawnParticles(b.x, b.y - 6, '#93c5fd', 4, 50);
      addFloatingText(b.x, b.y - 18, 'Boost!', '#93c5fd');
      return;
    }

    const canRunRecipe = (inputs) => inputs.every((k) => (gameState.warehouse[k] || 0) >= 1);
    let chosenInputs = null;
    let chosenOutput = null;

    if (canRunRecipe(b.input)) {
      chosenInputs = b.input;
      chosenOutput = b.output;
    } else if (b.altInput && canRunRecipe(b.altInput)) {
      chosenInputs = b.altInput;
      chosenOutput = b.altOutput;
    }

    if (!chosenInputs) {
      const neededNames = b.input.map((k) => `${ITEMS_DATA[k].emoji} ${ITEMS_DATA[k].name}`).join(' + ');
      const altNames = b.altInput
        ? ` OR ${b.altInput.map((k) => `${ITEMS_DATA[k].emoji} ${ITEMS_DATA[k].name}`).join(' + ')}`
        : '';
      showToast(`${b.name} needs ${neededNames}${altNames} in Warehouse (use Helicopter [H] for imports).`);
      return;
    }

    let batch = 0;
    for (let i = 0; i < b.level; i++) {
      if (chosenInputs.every((k) => (gameState.warehouse[k] || 0) >= 1)) {
        chosenInputs.forEach((k) => {
          gameState.warehouse[k] -= 1;
        });
        batch++;
      }
    }

    if (batch > 0) {
      b.busy = true;
      b.batchCount = batch;
      b.activeOutput = chosenOutput;
      b.progress = 0;
      sfx.splash();
      spawnParticles(b.x, b.y, b.roofColor, 8, 70);
      addFloatingText(b.x, b.y - 22, `Processing x${batch}`, '#fde047');
      updatePondHud();
    }
  }

  function upgradeBuildingInPond(b) {
    if (b.level === 0) return;
    const upgCost = Math.round(b.baseCost * (b.level * 1.1));
    if (gameState.coins < upgCost) {
      showToast(`Need $${upgCost} to upgrade ${b.name} to Lv.${b.level + 1}.`);
      return;
    }
    gameState.coins -= upgCost;
    b.level += 1;
    sfx.upgradeChime();
    spawnParticles(b.x, b.y, '#fde047', 12, 95);
    addFloatingText(b.x, b.y - 25, `${b.shortName} Lv.${b.level}!`, '#fde047');
    updatePondHud();
  }

  // --- 8. FIXED-STEP SIMULATION UPDATE LOOP ---
  function findNearest(items, x, y) {
    let best = null;
    let minDist = Infinity;
    for (const item of items) {
      const dist = Math.hypot(item.x - x, item.y - y);
      if (dist < minDist) {
        minDist = dist;
        best = item;
      }
    }
    return { item: best, dist: minDist };
  }

  function stepTimersAndTransit(dt, rawDt) {
    gameState.elapsedTime += dt;
    gameState.autoSaveAccum += rawDt;
    if (gameState.rescueCooldown > 0) gameState.rescueCooldown = Math.max(0, gameState.rescueCooldown - rawDt);
    if (gameState.shakeTrauma > 0) gameState.shakeTrauma = Math.max(0, gameState.shakeTrauma - rawDt * 2.4);

    if (gameState.comboTimer > 0) {
      gameState.comboTimer = Math.max(0, gameState.comboTimer - rawDt);
      if (gameState.comboTimer === 0) gameState.comboCount = 0;
    }

    if (gameState.frenzyActiveTimer > 0) {
      gameState.frenzyActiveTimer = Math.max(0, gameState.frenzyActiveTimer - dt);
      updateFrenzyButtonUI();
    }

    gameState.bonusStarfishTimer -= dt;
    if (gameState.bonusStarfishTimer <= 0) {
      gameState.bonusStarfishTimer = 18 + Math.random() * 8;
      spawnDriftingBonusStarfish();
    }
    for (let i = gameState.bonusChests.length - 1; i >= 0; i--) {
      const bns = gameState.bonusChests[i];
      bns.life -= dt;
      bns.bob += dt * 4;
      if (bns.life <= 0) gameState.bonusChests.splice(i, 1);
    }

    if (gameState.autoSaveAccum >= 3.5) {
      gameState.autoSaveAccum = 0;
      saveActiveSession(false);
    }

    gameState.bearSpawnTimer -= dt;
    if (gameState.bearSpawnTimer <= 0) {
      gameState.bearSpawnTimer = gameState.bearInterval * (0.85 + Math.random() * 0.35);
      scheduleBearWarning();
    }
    for (let i = gameState.bearWarnings.length - 1; i >= 0; i--) {
      const wObj = gameState.bearWarnings[i];
      wObj.timer -= dt;
      if (wObj.timer <= 0) {
        gameState.bearWarnings.splice(i, 1);
        spawnBearAt(wObj.x, wObj.y);
      }
    }

    if (gameState.boat.active) {
      gameState.boat.timer -= dt;
      if (gameState.boat.timer <= 0) completeBoatArrival();
    }
    if (gameState.heli.active) {
      gameState.heli.timer -= dt;
      if (gameState.heli.timer <= 0) completeHeliArrival();
    }

    for (let i = gameState.foods.length - 1; i >= 0; i--) {
      gameState.foods[i].life -= dt;
      if (gameState.foods[i].life <= 0) gameState.foods.splice(i, 1);
    }
    for (let i = gameState.drops.length - 1; i >= 0; i--) {
      const d = gameState.drops[i];
      d.life -= dt;
      d.bob += dt * 3;
      if (d.life <= 0) gameState.drops.splice(i, 1);
    }
  }

  function stepFactories(dt, cx, frenzyMult) {
    for (const b of gameState.buildings) {
      if (!b.busy) continue;
      const speedMult = (1 + (b.level - 1) * 0.28) * frenzyMult;
      b.progress += dt * speedMult;
      if (b.progress < b.processTime) continue;

      b.busy = false;
      b.progress = 0;
      sfx.factoryDone();
      if (b.activeOutput === 'SPAWN_SALMON') {
        for (let k = 0; k < b.batchCount; k++) spawnAnimalInPond('salmon', false);
        addFloatingText(b.x, b.y - 20, `+${b.batchCount} Salmon Hatched!`, '#93c5fd');
        continue;
      }

      for (let k = 0; k < b.batchCount; k++) {
        const offsetAngle = (k / Math.max(1, b.batchCount)) * Math.PI;
        const dropX = b.x + (b.x < cx ? 50 : -50) + Math.cos(offsetAngle) * 14;
        const dropY = b.y + 14 + Math.sin(offsetAngle) * 12;
        spawnPondDrop(b.activeOutput, dropX, dropY);
      }
      if (b.activeOutput === 'caviar_butter' || b.activeOutput === 'packaged_caviar') {
        profile.totalCaviarCrafted = (profile.totalCaviarCrafted || 0) + b.batchCount;
        if (profile.totalCaviarCrafted >= 10) unlockAward('caviar_chef');
      }
      if (b.activeOutput === 'fine_jewelry') {
        profile.totalJewelryCrafted = (profile.totalJewelryCrafted || 0) + b.batchCount;
        if (profile.totalJewelryCrafted >= 5) unlockAward('pearl_jeweler');
      }
    }
  }

  function stepBears(dt, rawDt, { cx, cy, rx, ry }) {
    for (let i = gameState.bears.length - 1; i >= 0; i--) {
      const bear = gameState.bears[i];
      if (bear.hitScale && bear.hitScale > 1) {
        bear.hitScale = Math.max(1, bear.hitScale - rawDt * 2.5);
      }
      if (bear.caged) {
        bear.life -= dt;
        if (bear.life <= 0) gameState.bears.splice(i, 1);
        continue;
      }
      if (bear.graceTimer > 0) bear.graceTimer = Math.max(0, bear.graceTimer - dt);

      if (bear.clicks > 0) {
        bear.cageDecay += dt;
        if (bear.cageDecay > 2.4) {
          bear.clicks = Math.max(0, bear.clicks - 1);
          bear.cageDecay = 0;
        }
      }

      bear.x += bear.vx * dt;
      bear.y += bear.vy * dt;
      bear.facing = bear.vx >= 0 ? 1 : -1;

      const normX = (bear.x - cx) / (rx * 0.82);
      const normY = (bear.y - cy) / (ry * 0.82);
      if (normX * normX + normY * normY > 1) {
        const ang = Math.atan2(cy - bear.y, cx - bear.x);
        bear.vx = Math.cos(ang) * 45;
        bear.vy = Math.sin(ang) * 45;
      }

      if (bear.graceTimer > 0) continue;

      for (let j = gameState.drops.length - 1; j >= 0; j--) {
        const d = gameState.drops[j];
        if (Math.hypot(d.x - bear.x, d.y - bear.y) < 30) {
          addFloatingText(d.x, d.y, 'Chomp!', '#f87171');
          gameState.drops.splice(j, 1);
        }
      }
      for (let j = gameState.animals.length - 1; j >= 0; j--) {
        const anim = gameState.animals[j];
        if (anim.type !== 'shark' && Math.hypot(anim.x - bear.x, anim.y - bear.y) < 28) {
          addFloatingText(anim.x, anim.y, `Bear tossed ${ANIMALS_DATA[anim.type].name}!`, '#f87171');
          sfx.bearRoar();
          addTrauma(0.28);
          spawnParticles(anim.x, anim.y, '#fca5a5', 8, 90);
          gameState.animals.splice(j, 1);
          updatePondHud();
          break;
        }
      }
    }
  }

  function stepAnimals(dt, rawDt, { cx, cy, rx, ry }, frenzyMult) {
    const swimSpeedMult = gameState.frenzyActiveTimer > 0 ? 1.35 : 1.0;
    const dropRateMult = gameState.frenzyActiveTimer > 0 ? 2.2 : 1.0;

    for (let i = gameState.animals.length - 1; i >= 0; i--) {
      const a = gameState.animals[i];
      const data = ANIMALS_DATA[a.type];
      a.bobPhase += dt * 4 * frenzyMult;
      if (a.popScale && a.popScale > 1) {
        a.popScale = Math.max(1, a.popScale - rawDt * 2.2);
      }

      if (data.role === 'guard') {
        const targetBear = gameState.bears.find((b) => !b.caged);
        if (targetBear) {
          const ang = Math.atan2(targetBear.y - a.y, targetBear.x - a.x);
          a.vx = Math.cos(ang) * data.speed * 1.35;
          a.vy = Math.sin(ang) * data.speed * 1.35;
          if (Math.hypot(targetBear.x - a.x, targetBear.y - a.y) < 36) {
            targetBear.caged = true;
            targetBear.clicks = targetBear.maxClicks;
            targetBear.life = 15;
            targetBear.hitScale = 1.25;
            sfx.cageHit();
            addTrauma(0.2);
            spawnParticles(targetBear.x, targetBear.y, '#fde047', 10, 90);
            addFloatingText(targetBear.x, targetBear.y - 15, 'Shark Caged Bear!', '#38bdf8');
          }
        }
      } else if (data.role === 'collector' && getWarehouseUsed() < getWarehouseCapacity() && gameState.drops.length > 0) {
        const { item: nearest, dist: minDist } = findNearest(gameState.drops, a.x, a.y);
        if (nearest) {
          const ang = Math.atan2(nearest.y - a.y, nearest.x - a.x);
          a.vx = Math.cos(ang) * data.speed * 1.2 * frenzyMult;
          a.vy = Math.sin(ang) * data.speed * 1.2 * frenzyMult;
          if (minDist < 28) collectDrop(nearest, true);
        }
      } else if (data.role === 'producer') {
        a.hunger -= data.hungerRate * dt;
        if (a.hunger <= 0) {
          addFloatingText(a.x, a.y, `${data.name} starved!`, '#fca5a5');
          gameState.animals.splice(i, 1);
          updatePondHud();
          continue;
        }

        if (a.hunger < 68) {
          const matchingFoods = gameState.foods.filter((f) => f.type === data.foodType);
          const { item: nearestF, dist: minDist } = findNearest(matchingFoods, a.x, a.y);
          if (nearestF) {
            const ang = Math.atan2(nearestF.y - a.y, nearestF.x - a.x);
            a.vx = Math.cos(ang) * data.speed * 1.25 * frenzyMult;
            a.vy = Math.sin(ang) * data.speed * 1.25 * frenzyMult;
            if (minDist < 26) {
              a.hunger = 100;
              a.popScale = 1.22;
              gameState.foods = gameState.foods.filter((f) => f.id !== nearestF.id);
              sfx.pop(1);
              spawnParticles(a.x, a.y, '#86efac', 5, 55);
              addFloatingText(a.x, a.y - 16, 'Fed!', '#86efac');
            }
          }
        }

        if (a.hunger > 25 && data.dropItem) {
          a.dropTimer -= dt * dropRateMult;
          if (a.dropTimer <= 0) {
            a.dropTimer = data.dropInterval;
            a.popScale = 1.18;
            spawnPondDrop(data.dropItem, a.x, a.y + 10);
          }
        }
      }

      a.x += a.vx * dt * swimSpeedMult;
      a.y += a.vy * dt * swimSpeedMult;
      if (Math.abs(a.vx) > 1) a.facing = a.vx >= 0 ? 1 : -1;

      const nx = (a.x - cx) / (rx * 0.84);
      const ny = (a.y - cy) / (ry * 0.84);
      if (nx * nx + ny * ny > 1) {
        const ang = Math.atan2(cy - a.y, cx - a.x) + (Math.random() - 0.5) * 0.5;
        a.vx = Math.cos(ang) * data.speed;
        a.vy = Math.sin(ang) * data.speed;
      }
    }
  }

  function stepAmbientEffects(dt, rawDt, { cy, ry }) {
    for (const b of gameState.bubbles) {
      b.y -= b.speed * dt;
      b.wobble += dt * 3;
      b.x += Math.sin(b.wobble) * 8 * dt;
      if ((b.y - cy) / (ry * 0.8) < -0.85) {
        const pt = randomPointInPond();
        b.x = pt.x;
        b.y = cy + ry * 0.65;
      }
    }
    for (let i = gameState.ripples.length - 1; i >= 0; i--) {
      const rp = gameState.ripples[i];
      rp.r += rawDt * 34;
      rp.alpha -= rawDt * 0.72;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) gameState.ripples.splice(i, 1);
    }
    for (let i = gameState.particles.length - 1; i >= 0; i--) {
      const p = gameState.particles[i];
      p.x += p.vx * rawDt;
      p.y += p.vy * rawDt;
      p.vy += 120 * rawDt;
      p.life -= rawDt;
      if (p.life <= 0) gameState.particles.splice(i, 1);
    }
    for (let i = gameState.floatingTexts.length - 1; i >= 0; i--) {
      const ft = gameState.floatingTexts[i];
      ft.y -= rawDt * 26;
      ft.life -= rawDt;
      if (ft.life <= 0) gameState.floatingTexts.splice(i, 1);
    }
    for (let i = gameState.swipeTrail.length - 1; i >= 0; i--) {
      gameState.swipeTrail[i].life -= rawDt * 3.8;
      if (gameState.swipeTrail[i].life <= 0) gameState.swipeTrail.splice(i, 1);
    }
  }

  function updatePondSimulation(rawDt) {
    if (gameState.screen !== 'pond' || gameState.paused) return;
    if (gameState.hitStopTimer > 0) {
      gameState.hitStopTimer = Math.max(0, gameState.hitStopTimer - rawDt);
      return;
    }

    const dt = rawDt * gameState.speedMultiplier;
    const geom = getPondCenterAndRadii();
    const frenzyMult = gameState.frenzyActiveTimer > 0 ? 1.65 : 1.0;

    stepTimersAndTransit(dt, rawDt);
    stepFactories(dt, geom.cx, frenzyMult);
    stepBears(dt, rawDt, geom);
    stepAnimals(dt, rawDt, geom, frenzyMult);
    stepAmbientEffects(dt, rawDt, geom);

    checkSoftLockBailout();
    updateRealtimeCounters();
    checkLevelGoals();
  }

  // --- 9. GOAL CHECKING & LEVEL COMPLETION ---
  function getGoalCurrentValue(goalKey) {
    if (goalKey === 'coins') return gameState.coins;
    if (ANIMALS_DATA[goalKey]) {
      return gameState.animals.filter((a) => a.type === goalKey).length;
    }
    return Math.max(gameState.warehouse[goalKey] || 0, gameState.harvestedTotals[goalKey] || 0);
  }

  function checkLevelGoals() {
    if (gameState.levelCompleteTriggered || gameState.mode === 'endless') return;
    const goals = gameState.currentGoals || {};
    const keys = Object.keys(goals);
    if (keys.length === 0) return;

    if (keys.every((k) => getGoalCurrentValue(k) >= goals[k])) {
      gameState.levelCompleteTriggered = true;
      gameState.paused = true;
      sfx.fanfare();

      const isGold = gameState.elapsedTime <= gameState.goldTargetTime;
      const isSilver = !isGold && gameState.elapsedTime <= gameState.silverTargetTime;
      const medal = isGold ? 'Gold' : (isSilver ? 'Silver' : 'Bronze');
      const bonusStars = isGold ? 3 : (isSilver ? 2 : 1);

      profile.stars = (profile.stars || 0) + bonusStars;
      if (gameState.currentLevelNum >= profile.unlockedLevel && profile.unlockedLevel < CAREER_LEVELS.length) {
        profile.unlockedLevel = gameState.currentLevelNum + 1;
      }
      // Preserve highest medal earned for this island
      const rank = { Bronze: 1, Silver: 2, Gold: 3 };
      const prev = profile.levelMedals[gameState.currentLevelNum];
      if (!prev || rank[medal] > (rank[prev] || 0)) {
        profile.levelMedals[gameState.currentLevelNum] = medal;
      }

      unlockAward('first_catch');
      if (isGold) unlockAward('gold_angler');
      if (gameState.currentLevelNum >= 24) unlockAward('sea_emperor');
      const saved = saveProfile(true);
      if (saved) {
        clearSavedSession();
      } else {
        showToast('Victory could not be saved to browser storage — keeping checkpoint.');
      }
      openLevelCompleteModal(medal, bonusStars);
    }
  }

  // --- 10. CANVAS RENDERING (Delegated to src/renderer.js) ---
  function drawPondScene() {
    renderPondScene({
      canvas: document.getElementById('gameCanvas'),
      geom: getPondCenterAndRadii(),
      gameState,
      profile,
      sprites: SPRITES,
      backdrop,
      animalsData: ANIMALS_DATA,
      itemsData: ITEMS_DATA,
      canFactoryRun,
      reducedMotion: prefersReducedMotion(),
      modalOpen: isModalOpen()
    });
  }

  // --- 11. POINTER & TOUCH-SWIPE INTERACTION ---
  let isPointerDownOnCanvas = false;
  let lastSwipeBearHitTime = 0;

  function getCanvasCoordinates(e) {
    const canvas = document.getElementById('gameCanvas');
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
      hitMult: e.pointerType === 'touch' ? 1.35 : 1.0
    };
  }

  function interactWithBearAt(x, y, hitMult = 1.0) {
    for (let i = gameState.bears.length - 1; i >= 0; i--) {
      const bear = gameState.bears[i];
      if (Math.hypot(bear.x - x, bear.y - y) <= 38 * hitMult) {
        if (bear.caged) {
          const used = getWarehouseUsed();
          const cap = getWarehouseCapacity();
          if (used + 2 > cap) {
            showToast('Need 2 free Warehouse slots to store a Caged Bear.');
            return true;
          }
          gameState.warehouse.caged_bear = (gameState.warehouse.caged_bear || 0) + 1;
          gameState.harvestedTotals.caged_bear = (gameState.harvestedTotals.caged_bear || 0) + 1;
          profile.totalBearsCaged = (profile.totalBearsCaged || 0) + 1;
          if (profile.totalBearsCaged >= 10) unlockAward('bear_wrangler');
          addFrenzyCharge(15);
          sfx.pop(3);
          spawnParticles(bear.x, bear.y, '#fde047', 10, 90);
          addFloatingText(bear.x, bear.y, '+1 Caged Bear!', '#fde047');
          gameState.bears.splice(i, 1);
          updatePondHud();
          checkLevelGoals();
        } else {
          bear.clicks += 1;
          bear.cageDecay = 0;
          bear.hitScale = 1.18;
          addFrenzyCharge(5);
          sfx.cageHit();
          spawnParticles(bear.x, bear.y, '#fbbf24', 5, 65);
          if (bear.clicks >= bear.maxClicks) {
            bear.caged = true;
            bear.life = 15;
            addTrauma(0.22);
            triggerHitStop(0.04);
            spawnParticles(bear.x, bear.y, '#86efac', 12, 95);
            addFloatingText(bear.x, bear.y - 16, 'Caged! Tap/Swipe to store!', '#86efac');
          }
        }
        return true;
      }
    }
    return false;
  }

  function detectCanvasHover(x, y) {
    for (let i = gameState.bonusChests.length - 1; i >= 0; i--) {
      const bns = gameState.bonusChests[i];
      if (Math.hypot(bns.x - x, bns.y - y) <= 34) return { x: bns.x, y: bns.y, r: 27, color: 'rgba(253, 224, 71, 0.95)', cursor: 'pointer' };
    }
    for (let i = gameState.bears.length - 1; i >= 0; i--) {
      const bear = gameState.bears[i];
      if (Math.hypot(bear.x - x, bear.y - y) <= 38) {
        return { x: bear.x, y: bear.y, r: 34, color: bear.caged ? 'rgba(74, 222, 128, 0.9)' : 'rgba(248, 113, 113, 0.95)', cursor: 'pointer' };
      }
    }
    for (let i = gameState.drops.length - 1; i >= 0; i--) {
      const d = gameState.drops[i];
      if (Math.hypot(d.x - x, d.y - y) <= 30) return { x: d.x, y: d.y, r: 24, color: 'rgba(253, 224, 71, 0.9)', cursor: 'pointer' };
    }
    for (const b of gameState.buildings) {
      if (Math.hypot(b.x - x, b.y - y) <= (b.padR || 46)) {
        const ready = canFactoryRun(b);
        return { x: b.x, y: b.y, r: (b.padR || 46) * 0.95, color: ready ? 'rgba(74, 222, 128, 0.9)' : 'rgba(125, 211, 252, 0.75)', cursor: 'pointer' };
      }
    }
    const { cx, cy, rx, ry } = getPondCenterAndRadii();
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    if (nx * nx + ny * ny <= 1.05) return { x: 0, y: 0, r: 0, cursor: 'crosshair' };
    return null;
  }

  function handleCanvasPointerDown(e) {
    if (gameState.screen !== 'pond') return;
    if (gameState.paused && !isModalOpen() && !gameState.levelCompleteTriggered) {
      gameState.paused = false;
      sfx.uiClick();
      updatePauseButtonUI();
      showToast('Game Resumed');
      return;
    }
    if (gameState.paused) return;
    isPointerDownOnCanvas = true;
    const { x, y, hitMult } = getCanvasCoordinates(e);
    gameState.swipeTrail = [{ x, y, life: 1 }];

    for (let i = gameState.bonusChests.length - 1; i >= 0; i--) {
      const bns = gameState.bonusChests[i];
      if (Math.hypot(bns.x - x, bns.y - y) <= 34 * hitMult) {
        collectBonusStarfish(bns);
        return;
      }
    }

    if (interactWithBearAt(x, y, hitMult)) return;

    for (let i = gameState.drops.length - 1; i >= 0; i--) {
      const d = gameState.drops[i];
      if (Math.hypot(d.x - x, d.y - y) <= 30 * hitMult) {
        collectDrop(d, false);
        return;
      }
    }

    for (const b of gameState.buildings) {
      if (b.level > 0 && !b.busy && Math.abs(x - b.x) <= 42 * hitMult && Math.abs(y - (b.y + 26)) <= 18 * hitMult) {
        upgradeBuildingInPond(b);
        return;
      }
      if (Math.hypot(b.x - x, b.y - y) <= (b.padR || 46) * hitMult) {
        handleBuildingClick(b);
        return;
      }
    }

    const { cx, cy, rx, ry } = getPondCenterAndRadii();
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;
    if (nx * nx + ny * ny <= 1.05) {
      dropFoodInPond('pellet', x, y);
    }
  }

  function handleCanvasPointerMove(e) {
    if (gameState.screen !== 'pond' || gameState.paused) return;
    const { x, y, hitMult } = getCanvasCoordinates(e);
    const canvasEl = document.getElementById('gameCanvas');

    if (!isPointerDownOnCanvas) {
      if (e.pointerType !== 'touch') {
        const hit = detectCanvasHover(x, y);
        gameState.hoverTarget = hit && hit.r > 0 ? hit : null;
        if (canvasEl) canvasEl.style.cursor = hit ? hit.cursor : 'default';
      }
      return;
    }

    gameState.hoverTarget = null;
    gameState.swipeTrail.push({ x, y, life: 1 });
    if (gameState.swipeTrail.length > 18) gameState.swipeTrail.shift();

    for (let i = gameState.bonusChests.length - 1; i >= 0; i--) {
      const bns = gameState.bonusChests[i];
      if (Math.hypot(bns.x - x, bns.y - y) <= 34 * hitMult) collectBonusStarfish(bns);
    }

    for (let i = gameState.drops.length - 1; i >= 0; i--) {
      const d = gameState.drops[i];
      if (Math.hypot(d.x - x, d.y - y) <= 32 * hitMult) collectDrop(d, false);
    }

    const now = performance.now();
    if (now - lastSwipeBearHitTime > 140) {
      if (interactWithBearAt(x, y, hitMult)) lastSwipeBearHitTime = now;
    }
  }

  function handleCanvasPointerUp() {
    isPointerDownOnCanvas = false;
  }

  // --- 12. HUD RENDERERS ---
  function renderTopAnimalBar() {
    const container = document.getElementById('animalBuyBar');
    if (!container) return;
    container.innerHTML = '';
    Object.values(ANIMALS_DATA).forEach((anim) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'medallion-wrap';
      btn.dataset.animalId = anim.id;
      btn.title = `Buy ${anim.name} ($${anim.cost}) — ${anim.desc}`;
      btn.setAttribute('aria-label', `Buy ${anim.name} for $${anim.cost}`);
      const sprSrc = SPRITE_URLS[anim.spriteKey] || '';
      btn.innerHTML = `
        <div class="medallion-circle">
          <img src="${sprSrc}" alt="" aria-hidden="true" class="w-8 h-8 sm:w-10 sm:h-10 object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]" />
        </div>
        <span class="medallion-hotkey" aria-hidden="true">${anim.hotkey}</span>
        <div class="medallion-ribbon">$${anim.cost}</div>
      `;
      btn.addEventListener('click', () => spawnAnimalInPond(anim.id, true));
      container.appendChild(btn);
    });
  }

  function updateQuickUpgradeBtn(btnId, upgKey, label) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    const lv = getUpgradeLevel(upgKey);
    if (lv >= 5) {
      btn.textContent = `${label} MAX (Lv.5)`;
      btn.disabled = true;
    } else {
      const cost = UPGRADE_DEFS[upgKey].coinCosts[lv];
      btn.textContent = `${label} Lv.${lv + 1} ($${cost})`;
      btn.disabled = gameState.coins < cost;
    }
  }

  function updateDirectPierUpgradeButtons() {
    const boatBadge = document.getElementById('boatLevelBadge');
    if (boatBadge) boatBadge.textContent = `Lv.${getUpgradeLevel('boatLevel')}`;
    const shedLabel = document.getElementById('warehouseTitleLabel');
    if (shedLabel) shedLabel.textContent = `Pier Shed Lv.${getUpgradeLevel('warehouseLevel')}`;
    const heliBadge = document.getElementById('heliLevelBadge');
    if (heliBadge) heliBadge.textContent = `Lv.${getUpgradeLevel('heliLevel')}`;

    updateQuickUpgradeBtn('btnQuickUpgBoat', 'boatLevel', 'Boat');
    updateQuickUpgradeBtn('btnQuickUpgWarehouse', 'warehouseLevel', 'Shed');
    updateQuickUpgradeBtn('btnQuickUpgHeli', 'heliLevel', 'Heli');
  }

  function updatePondHud() {
    if (gameState.screen !== 'pond') return;

    const coinsEl = document.getElementById('hudCoins');
    if (coinsEl) {
      if (window.gsap && !prefersReducedMotion() && coinAnimProxy.value >= 0 && coinAnimProxy.value !== gameState.coins) {
        const gained = gameState.coins > coinAnimProxy.value;
        window.gsap.killTweensOf(coinAnimProxy);
        window.gsap.to(coinAnimProxy, {
          value: gameState.coins,
          duration: 0.35,
          ease: 'power2.out',
          onUpdate: () => {
            coinsEl.textContent = Math.round(coinAnimProxy.value).toLocaleString('en-US');
          }
        });
        if (gained) {
          window.gsap.fromTo(coinsEl, { scale: 1.14 }, { scale: 1, duration: 0.25, ease: 'back.out(2)' });
        }
      } else {
        coinAnimProxy.value = gameState.coins;
        coinsEl.textContent = gameState.coins.toLocaleString('en-US');
      }
    }
    updateFrenzyButtonUI();

    document.querySelectorAll('#animalBuyBar button').forEach((btn) => {
      const cost = ANIMALS_DATA[btn.dataset.animalId]?.cost || 0;
      const disabled = gameState.coins < cost;
      btn.disabled = disabled;
      btn.classList.toggle('disabled', disabled);
    });
    const btnPellet = document.getElementById('btnPelletWell');
    if (btnPellet) btnPellet.disabled = gameState.coins < 5;
    const btnMackerel = document.getElementById('btnDolphinMackerel');
    if (btnMackerel) btnMackerel.disabled = gameState.coins < 60;

    const used = getWarehouseUsed();
    const cap = getWarehouseCapacity();
    document.getElementById('warehouseCount').textContent = `${used}/${cap}`;
    const fillEl = document.getElementById('warehouseCapFill');
    if (fillEl) {
      const pct = Math.min(100, Math.round((used / Math.max(1, cap)) * 100));
      fillEl.style.transform = `scaleX(${pct / 100})`;
      fillEl.className = `progress-fill block h-full rounded-full ${pct >= 95 ? 'cap-full' : (pct >= 75 ? 'cap-warn' : 'cap-ok')}`;
    }

    const wList = document.getElementById('warehouseItemsList');
    wList.innerHTML = '';
    const entries = Object.entries(gameState.warehouse).filter(([, q]) => q > 0);
    if (entries.length === 0) {
      wList.innerHTML = '<span class="text-[#fff9eb] text-xs font-medium mx-auto">Empty shed — collect drops</span>';
    } else {
      entries.forEach(([k, q]) => {
        const item = ITEMS_DATA[k];
        if (!item) return;
        const badge = document.createElement('span');
        badge.className = 'inline-flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-[#fff9eb] border border-[#8c5d25] text-[#261403] text-xs font-semibold whitespace-nowrap tabular-nums';
        if (item.spriteKey && SPRITE_URLS[item.spriteKey]) {
          badge.innerHTML = `<img src="${SPRITE_URLS[item.spriteKey]}" class="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain" alt="${escapeHtml(item.name)}"/><span>x${q}</span>`;
        } else {
          badge.innerHTML = `<svg width="13" height="13" class="ui-icon ui-icon-sm text-[#78440e]" aria-hidden="true"><use href="#ico-package"/></svg><span>${escapeHtml(item.name)} x${q}</span>`;
        }
        badge.title = `${item.name} ($${item.price} each)`;
        wList.appendChild(badge);
      });
    }

    updateDirectPierUpgradeButtons();

    const goalsEl = document.getElementById('hudGoalsList');
    goalsEl.innerHTML = '';
    for (const [k, target] of Object.entries(gameState.currentGoals || {})) {
      const cur = getGoalCurrentValue(k);
      const done = cur >= target;
      const pct = Math.min(100, Math.round((cur / Math.max(1, target)) * 100));
      let iconHtml = '<span class="text-xs font-bold text-[#92400e]">$</span>';
      let label = 'Coins';

      if (k !== 'coins') {
        if (ANIMALS_DATA[k] && SPRITE_URLS[ANIMALS_DATA[k].spriteKey]) {
          iconHtml = `<img src="${SPRITE_URLS[ANIMALS_DATA[k].spriteKey]}" class="w-4 h-4 sm:w-5 sm:h-5 object-contain" alt="${escapeHtml(ANIMALS_DATA[k].name)}" />`;
          label = ANIMALS_DATA[k].name;
        } else if (ITEMS_DATA[k]?.spriteKey && SPRITE_URLS[ITEMS_DATA[k].spriteKey]) {
          iconHtml = `<img src="${SPRITE_URLS[ITEMS_DATA[k].spriteKey]}" class="w-4 h-4 sm:w-5 sm:h-5 object-contain" alt="${escapeHtml(ITEMS_DATA[k].name)}" />`;
          label = ITEMS_DATA[k].name;
        } else {
          iconHtml = '<svg width="13" height="13" class="ui-icon ui-icon-sm text-[#78440e]" aria-hidden="true"><use href="#ico-package"/></svg>';
          label = ITEMS_DATA[k]?.name || ANIMALS_DATA[k]?.name || k;
        }
      }

      const div = document.createElement('div');
      div.className = `relative overflow-hidden flex items-center justify-between gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg border ${done ? 'bg-[#dcfce7] border-[#16a34a] text-[#14532d]' : 'bg-[#fffdf7] border-[#c9a96e] text-[#261403]'}`;
      div.title = `${label}: ${cur} / ${target}`;
      div.innerHTML = `
        <div class="absolute bottom-0 left-0 h-0.5 bg-[#16a34a]/70" style="width:${pct}%"></div>
        <div class="flex items-center gap-1 relative z-10">
          ${iconHtml}
          <span class="text-xs font-semibold tabular-nums">${cur}/${target}</span>
        </div>
        ${done ? '<span class="relative z-10 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-green-700 text-white flex items-center justify-center" aria-label="Completed"><svg width="10" height="10" class="ui-icon" style="width:10px;height:10px;" aria-hidden="true"><use href="#ico-check"/></svg></span>' : ''}
      `;
      goalsEl.appendChild(div);
    }

    document.getElementById('hudGoldTarget').textContent = formatTime(gameState.goldTargetTime);
  }

  function updateTransitWidget({ active, timer, duration, statusElId, badgeElId, wrapElId, barElId, activeText, idleText }) {
    const statusEl = document.getElementById(statusElId);
    const badgeEl = document.getElementById(badgeElId);
    const wrapEl = document.getElementById(wrapElId);
    const barEl = document.getElementById(barElId);
    if (active) {
      if (statusEl) statusEl.textContent = activeText;
      if (badgeEl) badgeEl.classList.remove('hidden');
      if (wrapEl && barEl) {
        wrapEl.classList.remove('hidden');
        const ratio = Math.min(1, Math.max(0, (duration - timer) / Math.max(0.1, duration)));
        barEl.style.transform = `scaleX(${ratio})`;
      }
    } else {
      if (statusEl) statusEl.textContent = idleText;
      if (badgeEl) badgeEl.classList.add('hidden');
      if (wrapEl) wrapEl.classList.add('hidden');
    }
  }

  function updateRealtimeCounters() {
    if (gameState.screen !== 'pond') return;
    document.getElementById('hudTimer').textContent = formatTime(gameState.elapsedTime);

    const paceLabel = document.getElementById('hudPaceLabel');
    const paceBadge = document.getElementById('hudPaceBadge');
    if (paceLabel && paceBadge) {
      if (gameState.mode === 'endless') {
        paceLabel.textContent = 'Sandbox';
      } else if (gameState.elapsedTime <= gameState.goldTargetTime) {
        paceLabel.textContent = 'Gold';
        paceBadge.style.background = 'linear-gradient(180deg, #b45309, #92400e)';
      } else if (gameState.elapsedTime <= gameState.silverTargetTime) {
        paceLabel.textContent = 'Silver';
        paceBadge.style.background = 'linear-gradient(180deg, #64748b, #475569)';
      } else {
        paceLabel.textContent = 'Bronze';
        paceBadge.style.background = 'linear-gradient(180deg, #9a3412, #7c2d12)';
      }
    }

    const comboEl = document.getElementById('hudComboBadge');
    if (comboEl) {
      if (gameState.comboCount >= 2 && gameState.comboTimer > 0) {
        comboEl.textContent = `Combo x${gameState.comboCount}`;
        comboEl.classList.remove('hidden');
        if (lastComboShown !== gameState.comboCount && window.gsap && !prefersReducedMotion()) {
          lastComboShown = gameState.comboCount;
          window.gsap.fromTo(comboEl, { scale: 1.16 }, { scale: 1, duration: 0.2, ease: 'power3.out' });
        }
      } else {
        lastComboShown = 0;
        comboEl.classList.add('hidden');
      }
    }

    updateTransitWidget({
      active: gameState.boat.active,
      timer: gameState.boat.timer,
      duration: gameState.boat.duration,
      statusElId: 'boatStatusText',
      badgeElId: 'boatSailBadge',
      wrapElId: 'boatProgressWrap',
      barElId: 'boatProgressBar',
      activeText: `${Math.ceil(gameState.boat.timer)}s (+$${gameState.boat.pendingCoins})`,
      idleText: 'Boat: Ready'
    });

    updateTransitWidget({
      active: gameState.heli.active,
      timer: gameState.heli.timer,
      duration: gameState.heli.duration,
      statusElId: 'heliStatusText',
      badgeElId: 'heliFlyBadge',
      wrapElId: 'heliProgressWrap',
      barElId: 'heliProgressBar',
      activeText: `Flying (${Math.ceil(gameState.heli.timer)}s)`,
      idleText: 'Helicopter: Import'
    });
  }

  function updatePauseButtonUI() {
    const btn = document.getElementById('btnPauseGame');
    const txt = document.getElementById('pauseBtnText');
    const icon = document.getElementById('pauseBtnIcon');
    if (btn) btn.setAttribute('aria-pressed', gameState.paused ? 'true' : 'false');
    if (txt) txt.textContent = gameState.paused ? 'Resume' : 'Pause';
    if (icon) icon.innerHTML = gameState.paused ? '<use href="#ico-play"/>' : '<use href="#ico-pause"/>';
  }

  function updateAudioButtonUI() {
    const btn = document.getElementById('btnAudioToggle');
    const icon = document.getElementById('audioToggleIcon');
    if (btn) btn.setAttribute('aria-pressed', sfx.isMuted() ? 'true' : 'false');
    if (icon) icon.innerHTML = sfx.isMuted() ? '<use href="#ico-mute"/>' : '<use href="#ico-volume"/>';
  }

  // --- 13. ACCESSIBLE MODALS (Delegated to src/modals.js) ---
  function completeBoatArrival() {
    if (!gameState.boat.active) return;
    const earned = gameState.boat.pendingCoins;
    gameState.boat.active = false;
    gameState.boat.timer = 0;
    gameState.boat.pendingCoins = 0;
    gameState.coins += earned;
    sfx.coin();
    showToast(`Speedboat returned from market with +$${earned}.`);
    updatePondHud();
    checkLevelGoals();
  }

  function dispatchBoatWithCoins(coinsEarned) {
    gameState.boat.active = true;
    gameState.boat.duration = getBoatDuration();
    gameState.boat.timer = gameState.boat.duration;
    gameState.boat.pendingCoins = coinsEarned;
    sfx.splash();
    showToast(`Speedboat departed for market (+$${coinsEarned} in ${gameState.boat.duration}s).`);
    updatePondHud();
  }

  function completeHeliArrival() {
    if (!gameState.heli.active) return;
    const k = gameState.heli.pendingItem;
    const q = gameState.heli.pendingQty;
    gameState.heli.active = false;
    gameState.heli.timer = 0;
    gameState.heli.pendingItem = null;
    gameState.heli.pendingQty = 0;
    if (k && q > 0 && ITEMS_DATA[k]) {
      gameState.warehouse[k] = (gameState.warehouse[k] || 0) + q;
      gameState.harvestedTotals[k] = (gameState.harvestedTotals[k] || 0) + q;
      sfx.pop(2);
      showToast(`Helicopter delivered +${q} ${ITEMS_DATA[k].name} to Warehouse.`);
    }
    updatePondHud();
    checkLevelGoals();
  }

  function syncProfileVisualsAndAudio() {
    sfx.configure(profile.audio);
    updateAudioButtonUI();
    const ambLabels = { day: 'Day', sunset: 'Sunset', night: 'Night' };
    const ambLbl = document.getElementById('ambienceLabel');
    if (ambLbl) ambLbl.textContent = ambLabels[profile.ambience || 'day'] || 'Day';
    if (backdrop) {
      backdrop.setEnabled(profile.graphics?.webglWater !== false);
      backdrop.setAmbience(profile.ambience || 'day', true);
    }
    if (gameState.screen === 'pond') drawPondScene();
  }

  const {
    isModalOpen,
    closeModal,
    requestRestartLevel,
    openBoatMarketModal,
    openHelicopterModal,
    openUpgradeShopModal,
    openSaveLoadModal,
    openGuideModal,
    openAwardsModal,
    openOptionsModal,
    openLevelCompleteModal
  } = createModalController({
    data: window.LagoonData,
    save: window.LagoonSave,
    sfx,
    gameState,
    getProfile: () => profile,
    setProfile: (next) => { profile = next; },
    getBackdrop: () => backdrop,
    prefersReducedMotion,
    formatTime,
    showToast,
    getUpgradeLevel,
    getWarehouseUsed,
    getWarehouseCapacity,
    getBoatDuration,
    getBoatSaleBonusMult,
    getHeliDuration,
    getHeliCostMult,
    getItemImportCost,
    performEquipmentUpgrade,
    saveProfile,
    saveActiveSession,
    getSavedSessionMetadata,
    clearSavedSession,
    resumeSavedSession,
    exportSaveBundleString,
    parseSaveBundleString,
    applySaveBundle,
    startPondLevel,
    completeBoatArrival,
    completeHeliArrival,
    dispatchBoatWithCoins,
    syncProfileVisualsAndAudio,
    ensureWebglBackdrop,
    updatePauseButtonUI,
    updateAudioButtonUI,
    updatePondHud,
    drawPondScene,
    showMapScreen
  });

  // --- 14. NAVIGATION & CAREER MAP ---
  function updateTitleAndMapUI() {
    document.getElementById('playerNameDisplay').textContent = profile.playerName;
    document.getElementById('titleProgressSummary').textContent =
      `Stars Earned: ${profile.stars} | Islands Unlocked: ${profile.unlockedLevel} / ${CAREER_LEVELS.length}`;
    document.getElementById('mapStarCount').textContent = profile.stars;
    updateContinueButtonsUI();

    const mapGrid = document.getElementById('mapNodesContainer');
    if (!mapGrid) return;
    mapGrid.innerHTML = '';

    const savedSnap = getSavedSessionMetadata();
    const filteredLevels = CAREER_LEVELS.filter((lvl) =>
      selectedMapActFilter === 'all' ? true : String(lvl.act) === String(selectedMapActFilter)
    );

    filteredLevels.forEach((lvl) => {
      const unlocked = lvl.level <= profile.unlockedLevel;
      const medal = profile.levelMedals[lvl.level];
      const medalBadge = medal === 'Gold'
        ? '<span class="inline-flex items-center gap-0.5 text-[#fde047]" title="Gold Medal"><svg width="13" height="13" class="ui-icon ui-icon-sm" aria-hidden="true"><use href="#ico-star"/></svg>Gold</span>'
        : (medal === 'Silver'
          ? '<span class="inline-flex items-center gap-0.5 text-slate-200" title="Silver Medal"><svg width="13" height="13" class="ui-icon ui-icon-sm" aria-hidden="true"><use href="#ico-star"/></svg>Silver</span>'
          : (medal === 'Bronze'
            ? '<span class="inline-flex items-center gap-0.5 text-amber-300" title="Bronze Medal"><svg width="13" height="13" class="ui-icon ui-icon-sm" aria-hidden="true"><use href="#ico-star"/></svg>Bronze</span>'
            : (unlocked
              ? '<span class="inline-flex items-center gap-0.5 text-[#7ce8ff]"><svg width="13" height="13" class="ui-icon ui-icon-sm" aria-hidden="true"><use href="#ico-play"/></svg>Open</span>'
              : '<span class="inline-flex items-center gap-0.5 text-[#fff9eb]" aria-label="Locked"><svg width="13" height="13" class="ui-icon ui-icon-sm" aria-hidden="true"><use href="#ico-lock"/></svg></span>')));
      const hasCheckpointHere = savedSnap && savedSnap.mode === 'career' && savedSnap.currentLevelNum === lvl.level;
      const actLabel = (ACT_NAMES[lvl.act] || 'Act').split(':')[0];
      const goalCount = Object.keys(lvl.goals).length;

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `island-card wood-frame rounded-xl p-3 text-left flex flex-col justify-between gap-2 ${unlocked ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'}`;
      card.dataset.unlocked = unlocked ? 'true' : 'false';
      card.disabled = !unlocked;
      card.setAttribute('aria-label', `${unlocked ? (hasCheckpointHere ? 'Resume' : 'Play') : 'Locked'} Island ${lvl.level}: ${lvl.title}`);
      card.innerHTML = `
        <div class="flex items-center justify-between gap-1 w-full">
          <span class="px-2 py-0.5 rounded-full bg-[#3d2105] text-[#ffef7a] text-xs font-semibold">Island ${lvl.level} | ${escapeHtml(actLabel)}</span>
          <span class="text-xs font-semibold text-[#ffef7a]">${hasCheckpointHere ? 'Saved' : medalBadge}</span>
        </div>
        <div class="w-full">
          <div class="font-bold text-sm text-[#ffffff] leading-snug">${escapeHtml(lvl.title)}</div>
          <div class="text-xs font-medium text-[#ffebb3] line-clamp-1">${escapeHtml(lvl.subtitle)}</div>
        </div>
        <div class="flex items-center justify-between w-full pt-1.5 border-t border-[#784614]">
          <span class="text-xs font-semibold text-[#fff9eb] tabular-nums" title="Gold Target: ${formatTime(lvl.goldTime)}">${goalCount} ${goalCount === 1 ? 'goal' : 'goals'} | Gold ${formatTime(lvl.goldTime)}</span>
          <span class="${unlocked ? 'glossy-green-btn' : 'glossy-blue-btn'} px-3 py-0.5 rounded-full text-xs font-semibold">
            ${hasCheckpointHere ? 'Resume' : (unlocked ? 'Play' : 'Locked')}
          </span>
        </div>
      `;
      if (unlocked) {
        card.addEventListener('click', () => {
          sfx.uiClick();
          if (hasCheckpointHere) resumeSavedSession();
          else startPondLevel(lvl.level, 'career');
        });
      }
      mapGrid.appendChild(card);
    });

    if (gameState.screen === 'map' && window.gsap && !prefersReducedMotion()) {
      const cards = mapGrid.querySelectorAll('.island-card');
      if (cards.length > 0) {
        window.gsap.killTweensOf(cards);
        window.gsap.fromTo(
          cards,
          { opacity: 0, y: 10, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.24, stagger: { amount: 0.18, from: 'start' }, ease: 'power3.out', clearProps: 'transform,opacity' }
        );
      }
    }
  }

  function showTitleScreen() {
    if (gameState.screen === 'pond' && !gameState.levelCompleteTriggered) saveActiveSession(false);
    gameState.screen = 'title';
    gameState.paused = true;
    document.getElementById('screenTitle').classList.remove('hidden');
    document.getElementById('screenMap').classList.add('hidden');
    document.getElementById('pondTopHud').classList.add('hidden');
    document.getElementById('pondBottomHud').classList.add('hidden');
    updateTitleAndMapUI();
  }

  function showMapScreen() {
    if (gameState.screen === 'pond' && !gameState.levelCompleteTriggered) saveActiveSession(false);
    gameState.screen = 'map';
    gameState.paused = true;
    document.getElementById('screenTitle').classList.add('hidden');
    document.getElementById('screenMap').classList.remove('hidden');
    document.getElementById('pondTopHud').classList.add('hidden');
    document.getElementById('pondBottomHud').classList.add('hidden');
    updateTitleAndMapUI();
  }

  function cycleAmbienceMode() {
    const order = ['day', 'sunset', 'night'];
    const labels = { day: 'Day', sunset: 'Sunset', night: 'Night' };
    const next = order[(order.indexOf(profile.ambience || 'day') + 1) % order.length];
    profile.ambience = next;
    const lbl = document.getElementById('ambienceLabel');
    if (lbl) lbl.textContent = labels[next];
    if (backdrop) backdrop.setAmbience(next, prefersReducedMotion());
    saveProfile();
    drawPondScene();
    showToast(`Lagoon lighting switched to ${labels[next]} mode.`);
  }

  function cycleGameSpeed() {
    const speeds = [1.0, 1.5, 2.0];
    const next = speeds[(speeds.indexOf(gameState.speedMultiplier) + 1) % speeds.length];
    gameState.speedMultiplier = next;
    const lbl = document.getElementById('speedLabel');
    if (lbl) lbl.textContent = `${next}x`;
    showToast(`Game speed set to ${next}x.`);
  }

  function toggleFullscreenMode() {
    const root = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
      showToast('Entered Fullscreen Mode');
    } else {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      showToast('Exited Fullscreen Mode');
    }
  }

  // --- 15. RESIZE & MAIN LOOP ---
  function resizeCanvas() {
    const wrapper = document.getElementById('canvasWrapper');
    const canvas = document.getElementById('gameCanvas');
    if (!wrapper || !canvas) return;
    const w = Math.max(640, wrapper.clientWidth);
    const h = Math.max(380, wrapper.clientHeight);
    canvas.width = w;
    canvas.height = h;
    if (backdrop) backdrop.resize(w, h);
    if (gameState.screen === 'pond') drawPondScene();
  }

  const FIXED_DT = 1 / 60;
  let simAccumulator = 0;
  let lastFrameTime = performance.now();
  function mainLoop(now) {
    const frameDt = Math.min(0.1, Math.max(0, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    if (gameState.screen === 'pond' && !document.hidden) {
      if (!gameState.paused) {
        simAccumulator = Math.min(simAccumulator + frameDt, FIXED_DT * 5);
        while (simAccumulator >= FIXED_DT) {
          updatePondSimulation(FIXED_DT);
          simAccumulator -= FIXED_DT;
        }
      } else {
        simAccumulator = 0;
      }
      if (backdrop && backdrop.isActive()) {
        backdrop.render(frameDt * gameState.speedMultiplier, gameState.frenzyActiveTimer > 0, prefersReducedMotion());
      }
      drawPondScene();
    }
    requestAnimationFrame(mainLoop);
  }

  // --- 16. WIRE UP ALL CONTROLS & KEYBOARD SHORTCUTS ---
  window.addEventListener('load', () => {
    loadProfile();
    updateAudioButtonUI();
    const ambLabels = { day: 'Day', sunset: 'Sunset', night: 'Night' };
    const ambLbl = document.getElementById('ambienceLabel');
    if (ambLbl) ambLbl.textContent = ambLabels[profile.ambience || 'day'];

    updateTitleAndMapUI();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        sfx.setSuspended(true);
        if (gameState.screen === 'pond' && !gameState.paused && !gameState.levelCompleteTriggered) {
          gameState.paused = true;
          saveActiveSession(false);
          updatePauseButtonUI();
        }
      } else {
        lastFrameTime = performance.now();
        simAccumulator = 0;
        sfx.setSuspended(false);
      }
    });
    window.addEventListener('storage', (e) => {
      if (e.key !== SAVE_PROFILE_KEY && e.key !== SAVE_SESSION_KEY) return;
      if (!storageConflictDetected) {
        storageConflictDetected = true;
        updateAutoSaveBadge('conflict', 'Tab Conflict');
        showToast('Save updated in another tab — auto-save paused here. Reload or Save manually to take over.');
      }
    });
    window.addEventListener('beforeunload', () => {
      if (gameState.screen === 'pond' && !gameState.levelCompleteTriggered) saveActiveSession(false);
      if (backdrop) backdrop.dispose();
    });

    const canvasEl = document.getElementById('gameCanvas');
    canvasEl.addEventListener('pointerdown', handleCanvasPointerDown);
    canvasEl.addEventListener('pointermove', handleCanvasPointerMove);
    window.addEventListener('pointerup', handleCanvasPointerUp);
    window.addEventListener('pointercancel', handleCanvasPointerUp);

    // Click backdrop to close modal
    document.getElementById('modalOverlay').addEventListener('click', (e) => {
      if (e.target === e.currentTarget && !gameState.levelCompleteTriggered) closeModal();
    });

    // Complete Desktop Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Tab' && isModalOpen()) {
        const overlay = document.getElementById('modalOverlay');
        const focusables = [...overlay.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => {
          const style = window.getComputedStyle(el);
          return style.display !== 'none' && style.visibility !== 'hidden';
        });
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (!overlay.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          } else if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }

      if (e.key === 'Escape') {
        if (isModalOpen() && !gameState.levelCompleteTriggered) {
          closeModal();
          return;
        }
        if (gameState.screen === 'pond') {
          gameState.paused = !gameState.paused;
          if (gameState.paused) saveActiveSession(false);
          updatePauseButtonUI();
          showToast(gameState.paused ? 'Game Paused & Saved' : 'Game Resumed');
        }
        return;
      }

      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (gameState.screen !== 'pond' || isModalOpen()) return;

      const keyMap = { '1': 'salmon', '2': 'sturgeon', '3': 'shellfish', '4': 'shark', '5': 'seahorse', '6': 'dolphin' };
      const lower = e.key.toLowerCase();
      if (keyMap[e.key]) {
        spawnAnimalInPond(keyMap[e.key], true);
      } else if (e.code === 'Space') {
        e.preventDefault();
        dropFoodInPond('pellet');
      } else if (lower === 'm') {
        dropFoodInPond('mackerel');
      } else if (lower === 'f') {
        triggerGoldenFrenzy();
      } else if (lower === 'b') {
        openBoatMarketModal();
      } else if (lower === 'h') {
        openHelicopterModal();
      } else if (lower === 's') {
        saveProfile(true);
        saveActiveSession(true, true);
      } else if (lower === 'p') {
        gameState.paused = !gameState.paused;
        if (gameState.paused) saveActiveSession(false);
        updatePauseButtonUI();
        showToast(gameState.paused ? 'Game Paused & Saved' : 'Game Resumed');
      } else if (lower === 'r') {
        requestRestartLevel();
      }
    });

    const nameInput = document.getElementById('playerNameInput');
    const nameDisplay = document.getElementById('playerNameDisplay');
    const btnChangePlayer = document.getElementById('btnChangePlayer');
    const commitPlayerName = () => {
      const val = nameInput.value.trim();
      if (val) profile.playerName = val;
      nameInput.classList.add('hidden');
      nameDisplay.classList.remove('hidden');
      btnChangePlayer.textContent = 'Change Player Name';
      saveProfile();
    };
    btnChangePlayer.addEventListener('click', () => {
      if (nameInput.classList.contains('hidden')) {
        nameInput.value = profile.playerName;
        nameInput.classList.remove('hidden');
        nameDisplay.classList.add('hidden');
        nameInput.focus();
        btnChangePlayer.textContent = 'Save Angler Name';
      } else {
        commitPlayerName();
      }
    });
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (e.isComposing || e.keyCode === 229) return;
        commitPlayerName();
        btnChangePlayer.focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        nameInput.classList.add('hidden');
        nameDisplay.classList.remove('hidden');
        btnChangePlayer.textContent = 'Change Player Name';
        btnChangePlayer.focus();
      }
    });

    document.getElementById('btnContinueSaved').addEventListener('click', resumeSavedSession);
    document.getElementById('btnStartCareer').addEventListener('click', showMapScreen);
    document.getElementById('btnStartEndless').addEventListener('click', () => startPondLevel(99, 'endless'));
    document.getElementById('btnMenuSaveLoad').addEventListener('click', openSaveLoadModal);
    document.getElementById('btnMenuOptions').addEventListener('click', openOptionsModal);
    document.getElementById('btnMenuAwards').addEventListener('click', openAwardsModal);
    document.getElementById('btnMenuCredits').addEventListener('click', openGuideModal);
    document.getElementById('btnMenuQuickPlay').addEventListener('click', () => startPondLevel(profile.unlockedLevel || 1, 'career'));

    document.getElementById('btnMapContinueSaved').addEventListener('click', resumeSavedSession);
    document.getElementById('btnMapSaveManager').addEventListener('click', openSaveLoadModal);
    document.getElementById('btnMapShop').addEventListener('click', openUpgradeShopModal);
    document.getElementById('btnMapToTitle').addEventListener('click', showTitleScreen);
    document.getElementById('btnMapEndless').addEventListener('click', () => startPondLevel(99, 'endless'));

    const actFilterBtns = [...document.querySelectorAll('#mapActFilterBar button')];
    const activateActTab = (btn) => {
      selectedMapActFilter = btn.dataset.actFilter;
      actFilterBtns.forEach((b) => {
        const active = b.dataset.actFilter === selectedMapActFilter;
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.className = active
          ? 'hud-compact-btn glossy-amber-btn px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold'
          : 'hud-compact-btn glossy-blue-btn px-2.5 sm:px-3 py-1 rounded-full text-xs font-semibold';
      });
      updateTitleAndMapUI();
    };
    actFilterBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => activateActTab(btn));
      btn.addEventListener('keydown', (e) => {
        let nextIdx = -1;
        if (e.key === 'ArrowRight') nextIdx = (idx + 1) % actFilterBtns.length;
        else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + actFilterBtns.length) % actFilterBtns.length;
        else if (e.key === 'Home') nextIdx = 0;
        else if (e.key === 'End') nextIdx = actFilterBtns.length - 1;
        if (nextIdx !== -1) {
          e.preventDefault();
          actFilterBtns[nextIdx].focus();
          activateActTab(actFilterBtns[nextIdx]);
        }
      });
    });

    document.getElementById('btnPelletWell').addEventListener('click', () => dropFoodInPond('pellet'));
    document.getElementById('btnTriggerFrenzy').addEventListener('click', triggerGoldenFrenzy);
    document.getElementById('btnDolphinMackerel').addEventListener('click', () => dropFoodInPond('mackerel'));
    document.getElementById('btnSpeedToggle').addEventListener('click', cycleGameSpeed);
    document.getElementById('btnAudioToggle').addEventListener('click', () => {
      const nextMuted = !sfx.isMuted();
      profile.audio.sfxEnabled = !nextMuted;
      profile.audio.bgmEnabled = !nextMuted;
      sfx.configure(profile.audio);
      updateAudioButtonUI();
      saveProfile();
      showToast(nextMuted ? 'Audio Muted' : 'Audio Enabled');
    });
    document.getElementById('btnAmbienceToggle').addEventListener('click', cycleAmbienceMode);
    document.getElementById('btnQuickSavePond').addEventListener('click', () => {
      saveProfile(true);
      saveActiveSession(true, true);
      openSaveLoadModal();
    });
    document.getElementById('btnFullscreenToggle').addEventListener('click', toggleFullscreenMode);
    document.getElementById('btnHudUpgrades').addEventListener('click', openUpgradeShopModal);
    document.getElementById('btnOpenGuide').addEventListener('click', openGuideModal);
    document.getElementById('btnBackToMap').addEventListener('click', showMapScreen);
    document.getElementById('btnPondMenu').addEventListener('click', openOptionsModal);
    document.getElementById('btnPauseGame').addEventListener('click', () => {
      gameState.paused = !gameState.paused;
      if (gameState.paused) saveActiveSession(false);
      updatePauseButtonUI();
      showToast(gameState.paused ? 'Game Paused & Checkpoint Saved' : 'Game Resumed');
    });
    document.getElementById('btnRestartLevel').addEventListener('click', requestRestartLevel);

    // Native <button> dock triggers handle keyboard Enter/Space automatically
    const bindDockTrigger = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };
    bindDockTrigger('boatDockWidget', openBoatMarketModal);
    bindDockTrigger('warehouseBar', openBoatMarketModal);
    bindDockTrigger('heliDockWidget', openHelicopterModal);

    document.getElementById('btnQuickUpgBoat').addEventListener('click', (e) => {
      e.stopPropagation();
      performEquipmentUpgrade('boatLevel', 'coins');
    });
    document.getElementById('btnQuickUpgWarehouse').addEventListener('click', (e) => {
      e.stopPropagation();
      performEquipmentUpgrade('warehouseLevel', 'coins');
    });
    document.getElementById('btnQuickUpgHeli').addEventListener('click', (e) => {
      e.stopPropagation();
      performEquipmentUpgrade('heliLevel', 'coins');
    });

    document.getElementById('btnCloseModal').addEventListener('click', closeModal);

    requestAnimationFrame(mainLoop);
  });
})();
