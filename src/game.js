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
  const coinAnimProxy = { value: -1 };
  let lastComboShown = 0;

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

  function saveProfile() {
    try {
      const str = JSON.stringify(profile);
      localStorage.setItem(SAVE_PROFILE_KEY, str);
      localStorage.setItem(LEGACY_PROFILE_KEY, str);
    } catch (_) {}
    updateTitleAndMapUI();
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
        { opacity: 0, y: -12, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: 'back.out(1.7)' }
      );
      banner._hideTimer = setTimeout(() => {
        window.gsap.to(banner, {
          opacity: 0,
          y: -8,
          duration: 0.26,
          ease: 'power2.in',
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
      showToast(`Golden Fever Frenzy active (${Math.ceil(gameState.frenzyActiveTimer)}s left)!`);
      return;
    }
    if (gameState.frenzyCharge < 100) {
      showToast(`Charge Frenzy to 100% by collecting drops & caging bears (${Math.round(gameState.frenzyCharge)}%).`);
      return;
    }
    gameState.frenzyCharge = 0;
    gameState.frenzyActiveTimer = 12.0;
    sfx.frenzyChord();
    addTrauma(0.55);
    triggerHitStop(0.05);
    const { cx, cy } = getPondCenterAndRadii();
    spawnParticles(cx, cy, '#fde047', 22, 140);
    addFloatingText(cx, cy - 30, '2X GOLDEN FEVER FRENZY! (12s)', '#fde047');
    addRipple(cx, cy, 145, 'rgba(250, 204, 21, 0.9)');
    showToast('2X Golden Fever Frenzy activated! Fish produce 2.2x faster + $25 bonus per drop!');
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
      if (fill) fill.style.width = `${Math.round((gameState.frenzyActiveTimer / 12) * 100)}%`;
    } else if (gameState.frenzyCharge >= 100) {
      lbl.textContent = 'Frenzy READY!';
      btn.classList.add('frenzy-ready-glow');
      if (fill) fill.style.width = '100%';
    } else {
      lbl.textContent = `Frenzy ${Math.round(gameState.frenzyCharge)}%`;
      btn.classList.remove('frenzy-ready-glow');
      if (fill) fill.style.width = `${Math.round(gameState.frenzyCharge)}%`;
    }
  }

  function unlockAward(awardId) {
    if (!profile.awards[awardId]) {
      profile.awards[awardId] = true;
      const aw = AWARDS_LIST.find((a) => a.id === awardId);
      if (aw) {
        sfx.fanfare();
        showToast(`Award Unlocked: ${aw.title}!`);
      }
      saveProfile();
    }
  }

  function performEquipmentUpgrade(upgKey, currency = 'coins') {
    const def = UPGRADE_DEFS[upgKey];
    if (!def) return false;
    const curLv = getUpgradeLevel(upgKey);
    if (curLv >= 5) {
      showToast(`${def.name} is already at Maximum Level (Lv.5)!`);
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
  function saveActiveSession(showNotification = false) {
    if (gameState.screen !== 'pond' || gameState.levelCompleteTriggered) return false;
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
      const str = JSON.stringify(snapshot);
      localStorage.setItem(SAVE_SESSION_KEY, str);
      localStorage.setItem(LEGACY_SESSION_KEY, str);
      const badge = document.getElementById('hudAutoSaveBadge');
      if (badge) badge.textContent = `Saved ${formatTime(gameState.elapsedTime)}`;
      if (showNotification) {
        showToast(`Progress Saved! Island ${gameState.currentLevelNum} • ${formatTime(gameState.elapsedTime)} • $${gameState.coins}`);
      }
      updateContinueButtonsUI();
      return true;
    } catch (_) {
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
      if (lblEl) lblEl.textContent = `Continue ${modeTitle} (${formatTime(snap.elapsedTime)} • $${snap.coins})`;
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

  function importSaveBundleString(str) {
    try {
      const parsed = decodeSaveBundle(str);
      if (!parsed || (!parsed.profile && !parsed.playerName)) throw new Error('Invalid save format');
      const newProf = parsed.profile || parsed;
      profile = sanitizeProfile(newProf, window.LagoonData);
      syncProfileVisualsAndAudio();
      saveProfile();

      if (parsed.session) {
        const cleanSession = sanitizeSession(parsed.session, window.LagoonData);
        if (cleanSession) {
          const sStr = JSON.stringify(cleanSession);
          localStorage.setItem(SAVE_SESSION_KEY, sStr);
          localStorage.setItem(LEGACY_SESSION_KEY, sStr);
        }
      }
      updateContinueButtonsUI();
      updateTitleAndMapUI();
      return true;
    } catch (_) {
      return false;
    }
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
          subtitle: 'Build every factory, upgrade Boat & Helicopter to Lv.5, and raise Dolphins!',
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
    renderTopAnimalBar();
    updateFrenzyButtonUI();
    updatePondHud();
    if (!skipInitialSave) {
      saveActiveSession(false);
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
        showToast('Pier Warehouse is FULL! Sell cargo on the Speedboat or upgrade your Shed.');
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
    showToast('Bear incoming! Watch the red splash radar ring!');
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
      addFloatingText(cx, cy - 20, 'Coast Guard Rescue: +$120 & 1 Salmon!', '#86efac');
      showToast('Coast Guard Rescue deployed! +$120 coins & 1 free Salmon to prevent soft-lock.');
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
  function updatePondSimulation(rawDt) {
    if (gameState.screen !== 'pond' || gameState.paused) return;
    if (gameState.hitStopTimer > 0) {
      gameState.hitStopTimer = Math.max(0, gameState.hitStopTimer - rawDt);
      return;
    }

    const dt = rawDt * gameState.speedMultiplier;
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

    // Drifting Bonus Starfish / Mystery Clam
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

    // Auto-save live pond checkpoint every 3.5 real seconds
    if (gameState.autoSaveAccum >= 3.5) {
      gameState.autoSaveAccum = 0;
      saveActiveSession(false);
    }

    const { cx, cy, rx, ry } = getPondCenterAndRadii();
    const frenzyMult = gameState.frenzyActiveTimer > 0 ? 1.65 : 1.0;

    // 1. Bear Telegraph & Spawner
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

    // 2. Boat Transit
    if (gameState.boat.active) {
      gameState.boat.timer -= dt;
      if (gameState.boat.timer <= 0) {
        completeBoatArrival();
      }
    }

    // 3. Helicopter Transit
    if (gameState.heli.active) {
      gameState.heli.timer -= dt;
      if (gameState.heli.timer <= 0) {
        completeHeliArrival();
      }
    }

    // 4. Foods
    for (let i = gameState.foods.length - 1; i >= 0; i--) {
      gameState.foods[i].life -= dt;
      if (gameState.foods[i].life <= 0) gameState.foods.splice(i, 1);
    }

    // 5. Floating Drops
    for (let i = gameState.drops.length - 1; i >= 0; i--) {
      const d = gameState.drops[i];
      d.life -= dt;
      d.bob += dt * 3;
      if (d.life <= 0) gameState.drops.splice(i, 1);
    }

    // 6. Shore Factories
    for (const b of gameState.buildings) {
      if (b.busy) {
        const speedMult = (1 + (b.level - 1) * 0.28) * frenzyMult;
        b.progress += dt * speedMult;
        if (b.progress >= b.processTime) {
          b.busy = false;
          b.progress = 0;
          sfx.factoryDone();
          if (b.activeOutput === 'SPAWN_SALMON') {
            for (let k = 0; k < b.batchCount; k++) spawnAnimalInPond('salmon', false);
            addFloatingText(b.x, b.y - 20, `+${b.batchCount} Salmon Hatched!`, '#93c5fd');
          } else {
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
      }
    }

    // 7. Bears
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

      if (bear.graceTimer <= 0) {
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

    // 8. Animals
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
      }

      if (data.role === 'collector' && getWarehouseUsed() < getWarehouseCapacity()) {
        if (gameState.drops.length > 0) {
          let nearest = gameState.drops[0];
          let minDist = Math.hypot(nearest.x - a.x, nearest.y - a.y);
          for (const d of gameState.drops) {
            const dist = Math.hypot(d.x - a.x, d.y - a.y);
            if (dist < minDist) {
              minDist = dist;
              nearest = d;
            }
          }
          const ang = Math.atan2(nearest.y - a.y, nearest.x - a.x);
          a.vx = Math.cos(ang) * data.speed * 1.2 * frenzyMult;
          a.vy = Math.sin(ang) * data.speed * 1.2 * frenzyMult;
          if (minDist < 28) collectDrop(nearest, true);
        }
      }

      if (data.role === 'producer') {
        a.hunger -= data.hungerRate * dt;
        if (a.hunger <= 0) {
          addFloatingText(a.x, a.y, `${data.name} starved!`, '#fca5a5');
          gameState.animals.splice(i, 1);
          updatePondHud();
          continue;
        }

        if (a.hunger < 68) {
          const matchingFoods = gameState.foods.filter((f) => f.type === data.foodType);
          if (matchingFoods.length > 0) {
            let nearestF = matchingFoods[0];
            let minDist = Math.hypot(nearestF.x - a.x, nearestF.y - a.y);
            for (const f of matchingFoods) {
              const d = Math.hypot(f.x - a.x, f.y - a.y);
              if (d < minDist) {
                minDist = d;
                nearestF = f;
              }
            }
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
          a.dropTimer -= dt * (gameState.frenzyActiveTimer > 0 ? 2.2 : 1.0);
          if (a.dropTimer <= 0) {
            a.dropTimer = data.dropInterval;
            a.popScale = 1.18;
            spawnPondDrop(data.dropItem, a.x, a.y + 10);
          }
        }
      }

      a.x += a.vx * dt * (gameState.frenzyActiveTimer > 0 ? 1.35 : 1.0);
      a.y += a.vy * dt * (gameState.frenzyActiveTimer > 0 ? 1.35 : 1.0);
      if (Math.abs(a.vx) > 1) a.facing = a.vx >= 0 ? 1 : -1;

      const nx = (a.x - cx) / (rx * 0.84);
      const ny = (a.y - cy) / (ry * 0.84);
      if (nx * nx + ny * ny > 1) {
        const ang = Math.atan2(cy - a.y, cx - a.x) + (Math.random() - 0.5) * 0.5;
        a.vx = Math.cos(ang) * data.speed;
        a.vy = Math.sin(ang) * data.speed;
      }
    }

    // 9. Bubbles, Ripples, Particles & Floating Texts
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

      clearSavedSession();
      unlockAward('first_catch');
      if (isGold) unlockAward('gold_angler');
      if (gameState.currentLevelNum >= 24) unlockAward('sea_emperor');
      saveProfile();
      openLevelCompleteModal(medal, bonusStars);
    }
  }

  // --- 10. CANVAS RENDERING (Trauma Shake, Ready-Factory Glow, Bear Radar, Swim Wakes, Particles) ---
  function drawPondScene() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { cx, cy, rx, ry, w, h } = getPondCenterAndRadii();
    const t = performance.now() * 0.001;

    ctx.clearRect(0, 0, w, h);
    ctx.save();

    // Trauma Screen Shake
    if (gameState.shakeTrauma > 0.01) {
      const mag = gameState.shakeTrauma * gameState.shakeTrauma * 9;
      ctx.translate((Math.random() - 0.5) * 2 * mag, (Math.random() - 0.5) * 2 * mag);
    }

    // 1. Original 2.5D Painted Pond Backdrop (feathered water cutout reveals live 3D Three.js Ocean Shader)
    const bgImg = SPRITES.pond_bg;
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.drawImage(bgImg, 0, 0, w, h);
    } else {
      const grassGrad = ctx.createRadialGradient(cx, cy, rx * 0.7, cx, cy, Math.max(w, h) * 0.75);
      grassGrad.addColorStop(0, '#4ea82f');
      grassGrad.addColorStop(1, '#194d0b');
      ctx.fillStyle = grassGrad;
      ctx.fillRect(0, 0, w, h);
    }

    if (backdrop && backdrop.isActive()) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(1, rx));
      const cutGrad = ctx.createRadialGradient(0, 0, rx * 0.58, 0, 0, rx * 0.96);
      cutGrad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
      cutGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.65)');
      cutGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cutGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 1b. Time-of-Day Ambience Lighting
    const ambience = profile.ambience || 'day';
    if (ambience === 'sunset') {
      ctx.save();
      const sunGrad = ctx.createLinearGradient(0, 0, w, h);
      sunGrad.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
      sunGrad.addColorStop(0.5, 'rgba(217, 119, 6, 0.14)');
      sunGrad.addColorStop(1, 'rgba(124, 45, 18, 0.24)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (ambience === 'night') {
      ctx.save();
      ctx.fillStyle = 'rgba(6, 20, 48, 0.42)';
      ctx.fillRect(0, 0, w, h);
      const bioGrad = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx * 0.95);
      bioGrad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      bioGrad.addColorStop(0.6, 'rgba(16, 185, 129, 0.16)');
      bioGrad.addColorStop(1, 'rgba(6, 20, 48, 0)');
      ctx.fillStyle = bioGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Underwater Sunbeams, Frenzy Shimmer, Caustics & Bubbles
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
    ctx.clip();

    if (gameState.frenzyActiveTimer > 0) {
      const fGrad = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx * 0.95);
      fGrad.addColorStop(0, 'rgba(253, 224, 71, 0.30)');
      fGrad.addColorStop(1, 'rgba(245, 158, 11, 0.05)');
      ctx.fillStyle = fGrad;
      ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
    }

    for (let s = 0; s < 3; s++) {
      const beamX = cx - rx * 0.45 + s * (rx * 0.45) + Math.sin(t * 0.6 + s) * 22;
      const grad = ctx.createLinearGradient(beamX - 30, cy - ry, beamX + 40, cy + ry);
      const beamColor = gameState.frenzyActiveTimer > 0
        ? 'rgba(254, 240, 138, 0.28)'
        : (ambience === 'sunset'
          ? 'rgba(253, 224, 71, 0.20)'
          : (ambience === 'night' ? 'rgba(45, 212, 191, 0.18)' : 'rgba(224, 242, 254, 0.16)'));
      grad.addColorStop(0, beamColor);
      grad.addColorStop(1, 'rgba(224, 242, 254, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(beamX - 35, cy - ry);
      ctx.lineTo(beamX + 35, cy - ry);
      ctx.lineTo(beamX + 95, cy + ry);
      ctx.lineTo(beamX - 15, cy + ry);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = gameState.frenzyActiveTimer > 0
      ? 'rgba(253, 224, 71, 0.42)'
      : (ambience === 'night' ? 'rgba(94, 234, 212, 0.28)' : 'rgba(186, 230, 253, 0.22)');
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.sin(t + i) * 18,
        cy + Math.cos(t * 0.8 + i) * 12,
        rx * (0.38 + i * 0.2),
        ry * (0.38 + i * 0.2),
        0, 0, Math.PI * 2
      );
      ctx.stroke();
    }

    for (const b of gameState.bubbles) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = ambience === 'night' ? 'rgba(94, 234, 212, 0.45)' : 'rgba(224, 242, 254, 0.35)';
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.stroke();
    }
    ctx.restore();

    // 3. Draw 7 Shore Building Pads & Factories with Live "READY" Glow & Recipe Indicators
    for (const b of gameState.buildings) {
      b.x = w * b.xRatio;
      b.y = h * b.yRatio;
      const padR = Math.min(w, h) * 0.082;
      b.padR = padR;

      ctx.save();
      if (b.level === 0) {
        ctx.beginPath();
        ctx.ellipse(b.x, b.y + 4, padR * 0.92, padR * 0.56, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(246, 224, 166, 0.38)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(120, 74, 21, 0.65)';
        ctx.stroke();

        drawCanvasLabel(ctx, b.x, b.y - 11, b.shortName, '#fff8dc', 11);
        drawCanvasLabel(ctx, b.x, b.y + 4, b.recipeBadge, '#fef08a', 9.5, 'rgba(30, 41, 59, 0.82)');
        drawPricePill(ctx, b.x, b.y + 22, `Build $${b.baseCost}`, gameState.coins >= b.baseCost, false);
      } else {
        const isReady = canFactoryRun(b);
        const facImg = SPRITES.factory;
        const sprW = Math.round(padR * 1.85);
        const sprH = Math.round(padR * 1.85);

        // Pulsing emerald halo when ingredients are ready in warehouse!
        if (isReady) {
          const pulse = 1 + Math.sin(t * 6) * 0.07;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y + 8, padR * 1.08 * pulse, padR * 0.64 * pulse, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(34, 197, 94, 0.32)';
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#4ade80';
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.ellipse(b.x, b.y + 8, padR * 0.95, padR * 0.55, 0, 0, Math.PI * 2);
          ctx.fillStyle = b.roofColor + '50';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = b.roofColor;
          ctx.stroke();
        }

        if (facImg && facImg.complete && facImg.naturalWidth > 0) {
          const bounceY = b.busy ? Math.sin(t * 10) * 2.5 : 0;
          ctx.drawImage(facImg, b.x - sprW / 2, b.y - sprH * 0.62 + bounceY, sprW, sprH);
        }

        const headerText = isReady ? `▶ READY • ${b.shortName} Lv.${b.level}` : `${b.shortName} Lv.${b.level}`;
        drawCanvasLabel(ctx, b.x, b.y - sprH * 0.58, headerText, isReady ? '#dcfce7' : '#ffef7a', 10.5, isReady ? '#15803d' : b.roofColor);

        if (b.busy) {
          const pct = Math.min(1, b.progress / b.processTime);
          const barW = 68;
          const barH = 10;
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.roundRect(b.x - barW / 2, b.y + 18, barW, barH, 5);
          ctx.fill();
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.roundRect(b.x - barW / 2 + 1.5, b.y + 19.5, (barW - 3) * pct, barH - 3, 3.5);
          ctx.fill();
        } else {
          const upgCost = Math.round(b.baseCost * (b.level * 1.1));
          drawPricePill(ctx, b.x, b.y + 26, `Up $${upgCost}`, gameState.coins >= upgCost, true);
        }
      }
      ctx.restore();
    }

    // 4. Water Ripples
    for (const rp of gameState.ripples) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.6, 0, 0, Math.PI * 2);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 4b. Bear Splash Warning Telegraphs
    for (const warn of gameState.bearWarnings) {
      const pct = 1 - warn.timer / warn.maxTimer;
      const rad = 18 + Math.sin(t * 14) * 5 + pct * 20;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(warn.x, warn.y, rad, rad * 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ef4444';
      ctx.stroke();
      drawCanvasLabel(ctx, warn.x, warn.y - 24, `Bear Splash ${warn.timer.toFixed(1)}s!`, '#fecaca', 10.5, 'rgba(127, 29, 29, 0.92)');
      ctx.restore();
    }

    // 5. Food Pellets & Mackerel
    for (const f of gameState.foods) {
      ctx.save();
      if (f.type === 'mackerel') {
        const salImg = SPRITES.salmon;
        if (salImg && salImg.complete && salImg.naturalWidth > 0) {
          ctx.drawImage(salImg, f.x - 14, f.y - 14, 28, 28);
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, 7, 0, Math.PI * 2);
          ctx.fillStyle = '#38bdf8';
          ctx.fill();
        }
      } else {
        const radGrad = ctx.createRadialGradient(f.x - 1.5, f.y - 1.5, 1, f.x, f.y, 6);
        radGrad.addColorStop(0, '#fef08a');
        radGrad.addColorStop(0.6, '#facc15');
        radGrad.addColorStop(1, '#a16207');
        ctx.beginPath();
        ctx.arc(f.x, f.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = radGrad;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Swimming Aquatic Animals (with Swim Wakes & Squash/Stretch Pop)
    for (const a of gameState.animals) {
      const data = ANIMALS_DATA[a.type];
      const bobY = Math.sin(a.bobPhase) * 3.5;
      const spr = SPRITES[data.spriteKey];
      const pop = a.popScale || 1;
      const drawR = data.size * 1.55 * pop;

      ctx.save();
      ctx.translate(a.x, a.y + bobY);

      // Soft water V-wake behind swimming creature
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.32)';
      ctx.lineWidth = 1.6;
      const wakeDir = -a.facing;
      ctx.beginPath();
      ctx.moveTo(wakeDir * drawR * 0.25, 4);
      ctx.lineTo(wakeDir * drawR * 0.62, -4);
      ctx.moveTo(wakeDir * drawR * 0.25, 4);
      ctx.lineTo(wakeDir * drawR * 0.62, 12);
      ctx.stroke();
      ctx.restore();

      // Shadow
      ctx.beginPath();
      ctx.ellipse(0, drawR * 0.36, drawR * 0.42, drawR * 0.18, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 22, 46, 0.42)';
      ctx.fill();

      // Sprite
      ctx.save();
      ctx.scale(a.facing, 1);
      if (spr && spr.complete && spr.naturalWidth > 0) {
        ctx.drawImage(spr, -drawR / 2, -drawR / 2, drawR, drawR);
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, data.size * 0.8, data.size * 0.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = data.color;
        ctx.fill();
      }
      ctx.restore();

      if (data.role === 'producer') {
        const hpW = 36;
        const pct = Math.max(0, Math.min(1, a.hunger / 100));
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.beginPath();
        ctx.roundRect(-hpW / 2, -drawR * 0.52, hpW, 6, 3);
        ctx.fill();
        ctx.fillStyle = pct > 0.5 ? '#4ade80' : (pct > 0.25 ? '#facc15' : '#ef4444');
        ctx.beginPath();
        ctx.roundRect(-hpW / 2 + 1, -drawR * 0.52 + 1, (hpW - 2) * pct, 4, 2);
        ctx.fill();

        if (a.hunger < 35) {
          drawCanvasLabel(ctx, 0, -drawR * 0.68, data.foodType === 'mackerel' ? 'Hungry (Mackerel)!' : 'Hungry!', '#fef08a', 10);
        }
      }
      ctx.restore();
    }

    // 6b. Drifting Golden Starfish & Mystery Clams
    for (const bns of gameState.bonusChests) {
      const bobY = Math.sin(bns.bob) * 4;
      ctx.save();
      ctx.translate(bns.x, bns.y + bobY);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#fde047');
      g.addColorStop(1, '#d97706');
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bns.emoji, 0, 1);
      drawCanvasLabel(ctx, 0, -28, `${bns.label} (+$${bns.rewardCoins})`, '#fef08a', 10);
      ctx.restore();
    }

    // 7. Floating Drops (with urgent blink when < 5s remaining)
    for (const d of gameState.drops) {
      const item = ITEMS_DATA[d.itemKey];
      if (!item) continue;
      if (d.life < 4.5 && Math.floor(t * 10) % 2 === 0) continue;
      const bobY = Math.sin(d.bob) * 3.2;
      ctx.save();
      ctx.translate(d.x, d.y + bobY);

      const orbGrad = ctx.createRadialGradient(-5, -5, 2, 0, 0, 19);
      orbGrad.addColorStop(0, '#ffffff');
      orbGrad.addColorStop(0.35, item.rim || '#fef08a');
      orbGrad.addColorStop(1, item.color || '#ca8a04');

      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fillStyle = orbGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.emoji, 0, 1);
      ctx.restore();
    }

    // 8. Bears
    for (const bear of gameState.bears) {
      ctx.save();
      ctx.translate(bear.x, bear.y);
      const bScale = bear.hitScale || 1;
      ctx.scale(bScale, bScale);

      ctx.beginPath();
      ctx.ellipse(0, 18, 28, 13, 0, 0, Math.PI * 2);
      ctx.fillStyle = bear.caged ? 'rgba(250, 204, 21, 0.5)' : 'rgba(239, 68, 68, 0.5)';
      ctx.fill();

      const bearImg = bear.caged ? SPRITES.bear_caged : SPRITES.bear_swim;
      const bSize = 66;
      ctx.save();
      ctx.scale(bear.facing, 1);
      if (bearImg && bearImg.complete && bearImg.naturalWidth > 0) {
        ctx.drawImage(bearImg, -bSize / 2, -bSize / 2, bSize, bSize);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fillStyle = '#78350f';
        ctx.fill();
      }
      ctx.restore();

      if (bear.clicks > 0 && !bear.caged) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.strokeRect(-24, -24, 48, 48);
        for (let bIdx = 1; bIdx <= bear.clicks; bIdx++) {
          const bx = -24 + (bIdx * 48) / 5;
          ctx.beginPath();
          ctx.moveTo(bx, -24);
          ctx.lineTo(bx, 24);
          ctx.stroke();
        }
      }

      drawCanvasLabel(
        ctx,
        0,
        -36,
        bear.caged ? 'Tap/Swipe to Store!' : `Cage (${bear.clicks}/${bear.maxClicks})`,
        bear.caged ? '#bbf7d0' : '#fecaca',
        11
      );
      ctx.restore();
    }

    // 8b. Particle Bursts
    for (const p of gameState.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 9. Floating Texts
    for (const ft of gameState.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      drawCanvasLabel(ctx, ft.x, ft.y, ft.text, ft.color, 12.5);
      ctx.restore();
    }

    // 9b. Interactive Hover Target Ring
    if (gameState.hoverTarget && !gameState.paused) {
      const ht = gameState.hoverTarget;
      ctx.save();
      ctx.beginPath();
      ctx.arc(ht.x, ht.y, ht.r + Math.sin(t * 9) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = ht.color || 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }

    // 9c. Touch/Mouse Swipe Collection Trail Ribbon
    if (gameState.swipeTrail.length > 1 && !prefersReducedMotion()) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < gameState.swipeTrail.length; i++) {
        const prev = gameState.swipeTrail[i - 1];
        const curr = gameState.swipeTrail[i];
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.strokeStyle = gameState.frenzyActiveTimer > 0
          ? `rgba(253, 224, 71, ${Math.max(0, curr.life * 0.85)})`
          : `rgba(125, 211, 252, ${Math.max(0, curr.life * 0.78)})`;
        ctx.lineWidth = Math.max(1.5, curr.life * 9);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();

    // 10. Pause Overlay Banner (when paused without an open modal)
    if (gameState.paused && !isModalOpen()) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 24, 46, 0.48)';
      ctx.fillRect(0, 0, w, h);
      drawCanvasLabel(ctx, cx, cy, 'PAUSED — Tap Pond or Press P / Esc to Resume', '#fff3a1', 15, 'rgba(43, 23, 4, 0.94)');
      ctx.restore();
    }
  }

  function drawCanvasLabel(ctx, x, y, text, textColor = '#ffffff', fontSize = 11, badgeColor = 'rgba(20, 36, 58, 0.88)') {
    ctx.save();
    ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const metrics = ctx.measureText(text);
    const padX = 7;
    const boxW = metrics.width + padX * 2;
    const boxH = fontSize + 7;

    ctx.fillStyle = badgeColor;
    ctx.beginPath();
    ctx.roundRect(x - boxW / 2, y - boxH / 2, boxW, boxH, 6);
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  function drawPricePill(ctx, x, y, text, affordable, small = false) {
    const w = small ? 68 : 82;
    const h = small ? 20 : 23;
    ctx.save();
    const grad = ctx.createLinearGradient(x, y - h / 2, x, y + h / 2);
    if (affordable) {
      grad.addColorStop(0, '#5ec4ff');
      grad.addColorStop(0.5, '#0284c7');
      grad.addColorStop(1, '#034c8c');
    } else {
      grad.addColorStop(0, '#64748b');
      grad.addColorStop(1, '#334155');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h / 2, w, h, 11);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = affordable ? '#fde047' : '#94a3b8';
    ctx.stroke();

    ctx.fillStyle = affordable ? '#fff8b8' : '#cbd5e1';
    ctx.font = `800 ${small ? 10.5 : 11.5}px "Plus Jakarta Sans", "Inter", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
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
            showToast('Need 2 free Warehouse slots to store a Caged Bear!');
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

  function updateDirectPierUpgradeButtons() {
    const boatLv = getUpgradeLevel('boatLevel');
    const shedLv = getUpgradeLevel('warehouseLevel');
    const heliLv = getUpgradeLevel('heliLevel');

    const boatBadge = document.getElementById('boatLevelBadge');
    if (boatBadge) boatBadge.textContent = `Lv.${boatLv}`;
    const shedLabel = document.getElementById('warehouseTitleLabel');
    if (shedLabel) shedLabel.textContent = `Pier Shed Lv.${shedLv}`;
    const heliBadge = document.getElementById('heliLevelBadge');
    if (heliBadge) heliBadge.textContent = `Lv.${heliLv}`;

    const btnBoatUpg = document.getElementById('btnQuickUpgBoat');
    if (btnBoatUpg) {
      if (boatLv >= 5) {
        btnBoatUpg.textContent = 'Boat MAX (Lv.5)';
        btnBoatUpg.disabled = true;
      } else {
        const cost = UPGRADE_DEFS.boatLevel.coinCosts[boatLv];
        btnBoatUpg.textContent = `Boat Lv.${boatLv + 1} ($${cost})`;
        btnBoatUpg.disabled = gameState.coins < cost;
      }
    }

    const btnShedUpg = document.getElementById('btnQuickUpgWarehouse');
    if (btnShedUpg) {
      if (shedLv >= 5) {
        btnShedUpg.textContent = 'Shed MAX (Lv.5)';
        btnShedUpg.disabled = true;
      } else {
        const cost = UPGRADE_DEFS.warehouseLevel.coinCosts[shedLv];
        btnShedUpg.textContent = `Shed Lv.${shedLv + 1} ($${cost})`;
        btnShedUpg.disabled = gameState.coins < cost;
      }
    }

    const btnHeliUpg = document.getElementById('btnQuickUpgHeli');
    if (btnHeliUpg) {
      if (heliLv >= 5) {
        btnHeliUpg.textContent = 'Heli MAX (Lv.5)';
        btnHeliUpg.disabled = true;
      } else {
        const cost = UPGRADE_DEFS.heliLevel.coinCosts[heliLv];
        btnHeliUpg.textContent = `Heli Lv.${heliLv + 1} ($${cost})`;
        btnHeliUpg.disabled = gameState.coins < cost;
      }
    }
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
      fillEl.style.width = `${pct}%`;
      fillEl.className = `h-full rounded-full transition-all duration-200 ${pct >= 95 ? 'cap-full' : (pct >= 75 ? 'cap-warn' : 'cap-ok')}`;
    }

    const wList = document.getElementById('warehouseItemsList');
    wList.innerHTML = '';
    const entries = Object.entries(gameState.warehouse).filter(([, q]) => q > 0);
    if (entries.length === 0) {
      wList.innerHTML = '<span class="text-[#e6c88a] text-[10px] sm:text-xs font-semibold italic mx-auto">Empty Shed — Collect Drops!</span>';
    } else {
      entries.forEach(([k, q]) => {
        const item = ITEMS_DATA[k];
        if (!item) return;
        const badge = document.createElement('div');
        badge.className = 'flex items-center gap-1 px-1.5 sm:px-2 py-0.5 rounded-md bg-[#fff8dc] border border-[#8c5d25] text-[#261403] text-[10px] sm:text-xs font-extrabold whitespace-nowrap';
        if (item.spriteKey && SPRITE_URLS[item.spriteKey]) {
          badge.innerHTML = `<img src="${SPRITE_URLS[item.spriteKey]}" class="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain" alt="${item.name}"/><span>x${q}</span>`;
        } else {
          badge.textContent = `${item.emoji} x${q}`;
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
      let iconHtml = '<span class="text-xs font-black text-[#b45309]">$</span>';
      let label = 'Coins';

      if (k !== 'coins') {
        if (ANIMALS_DATA[k] && SPRITE_URLS[ANIMALS_DATA[k].spriteKey]) {
          iconHtml = `<img src="${SPRITE_URLS[ANIMALS_DATA[k].spriteKey]}" class="w-4 h-4 sm:w-5 sm:h-5 object-contain" alt="${ANIMALS_DATA[k].name}" />`;
          label = ANIMALS_DATA[k].name;
        } else if (ITEMS_DATA[k]?.spriteKey && SPRITE_URLS[ITEMS_DATA[k].spriteKey]) {
          iconHtml = `<img src="${SPRITE_URLS[ITEMS_DATA[k].spriteKey]}" class="w-4 h-4 sm:w-5 sm:h-5 object-contain" alt="${ITEMS_DATA[k].name}" />`;
          label = ITEMS_DATA[k].name;
        } else {
          iconHtml = `<span class="text-xs sm:text-sm">${ITEMS_DATA[k]?.emoji || ANIMALS_DATA[k]?.emoji || '•'}</span>`;
          label = ITEMS_DATA[k]?.name || ANIMALS_DATA[k]?.name || k;
        }
      }

      const div = document.createElement('div');
      div.className = `relative overflow-hidden flex items-center justify-between gap-1 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-lg border ${done ? 'bg-[#dcfce7] border-[#22c55e] text-[#14532d]' : 'bg-[#fffdf7] border-[#c9a96e] text-[#261403]'}`;
      div.title = `${label}: ${cur} / ${target}`;
      div.innerHTML = `
        <div class="absolute bottom-0 left-0 h-0.5 bg-[#22c55e]/70" style="width:${pct}%"></div>
        <div class="flex items-center gap-1 relative z-10">
          ${iconHtml}
          <span class="text-[10px] sm:text-xs font-extrabold tabular-nums">${cur}/${target}</span>
        </div>
        ${done ? '<span class="relative z-10 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-green-600 text-white flex items-center justify-center" aria-label="Completed"><svg width="10" height="10" class="ui-icon" style="width:10px;height:10px;" aria-hidden="true"><use href="#ico-check"/></svg></span>' : ''}
      `;
      goalsEl.appendChild(div);
    }

    document.getElementById('hudGoldTarget').textContent = formatTime(gameState.goldTargetTime);
  }

  function updateRealtimeCounters() {
    if (gameState.screen !== 'pond') return;
    document.getElementById('hudTimer').textContent = formatTime(gameState.elapsedTime);

    // Live Medal Pace indicator
    const paceLabel = document.getElementById('hudPaceLabel');
    const paceBadge = document.getElementById('hudPaceBadge');
    if (paceLabel && paceBadge) {
      if (gameState.mode === 'endless') {
        paceLabel.textContent = 'Sandbox';
      } else if (gameState.elapsedTime <= gameState.goldTargetTime) {
        paceLabel.textContent = 'Gold';
        paceBadge.style.background = 'linear-gradient(180deg, #f59f00, #b45309)';
      } else if (gameState.elapsedTime <= gameState.silverTargetTime) {
        paceLabel.textContent = 'Silver';
        paceBadge.style.background = 'linear-gradient(180deg, #94a3b8, #475569)';
      } else {
        paceLabel.textContent = 'Bronze';
        paceBadge.style.background = 'linear-gradient(180deg, #c2410c, #7c2d12)';
      }
    }

    // Combo badge
    const comboEl = document.getElementById('hudComboBadge');
    if (comboEl) {
      if (gameState.comboCount >= 2 && gameState.comboTimer > 0) {
        comboEl.textContent = `Combo x${gameState.comboCount}`;
        comboEl.classList.remove('hidden');
        if (lastComboShown !== gameState.comboCount && window.gsap && !prefersReducedMotion()) {
          lastComboShown = gameState.comboCount;
          window.gsap.fromTo(comboEl, { scale: 1.25 }, { scale: 1, duration: 0.24, ease: 'back.out(2)' });
        }
      } else {
        lastComboShown = 0;
        comboEl.classList.add('hidden');
      }
    }

    const boatTxt = document.getElementById('boatStatusText');
    const boatBadge = document.getElementById('boatSailBadge');
    const boatProgWrap = document.getElementById('boatProgressWrap');
    const boatProgBar = document.getElementById('boatProgressBar');
    if (gameState.boat.active) {
      boatTxt.textContent = `${Math.ceil(gameState.boat.timer)}s (+$${gameState.boat.pendingCoins})`;
      if (boatBadge) boatBadge.classList.remove('hidden');
      if (boatProgWrap && boatProgBar) {
        boatProgWrap.classList.remove('hidden');
        const pct = Math.min(100, Math.max(0, Math.round(((gameState.boat.duration - gameState.boat.timer) / Math.max(0.1, gameState.boat.duration)) * 100)));
        boatProgBar.style.width = `${pct}%`;
      }
    } else {
      boatTxt.textContent = 'Boat: Ready (Sell)';
      if (boatBadge) boatBadge.classList.add('hidden');
      if (boatProgWrap) boatProgWrap.classList.add('hidden');
    }

    const heliTxt = document.getElementById('heliStatusText');
    const heliBadge = document.getElementById('heliFlyBadge');
    const heliProgWrap = document.getElementById('heliProgressWrap');
    const heliProgBar = document.getElementById('heliProgressBar');
    if (gameState.heli.active) {
      heliTxt.textContent = `Flying (${Math.ceil(gameState.heli.timer)}s)`;
      if (heliBadge) heliBadge.classList.remove('hidden');
      if (heliProgWrap && heliProgBar) {
        heliProgWrap.classList.remove('hidden');
        const pct = Math.min(100, Math.max(0, Math.round(((gameState.heli.duration - gameState.heli.timer) / Math.max(0.1, gameState.heli.duration)) * 100)));
        heliProgBar.style.width = `${pct}%`;
      }
    } else {
      heliTxt.textContent = 'Helicopter: Import';
      if (heliBadge) heliBadge.classList.add('hidden');
      if (heliProgWrap) heliProgWrap.classList.add('hidden');
    }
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

  // --- 13. ACCESSIBLE MODALS ---
  function isModalOpen() {
    return !document.getElementById('modalOverlay').classList.contains('hidden');
  }

  let lastFocusedBeforeModal = null;
  let pausedBeforeModal = false;

  function completeBoatArrival() {
    if (!gameState.boat.active) return;
    const earned = gameState.boat.pendingCoins;
    gameState.boat.active = false;
    gameState.boat.timer = 0;
    gameState.boat.pendingCoins = 0;
    gameState.coins += earned;
    sfx.coin();
    showToast(`Speedboat returned from market with +$${earned}!`);
    updatePondHud();
    checkLevelGoals();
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
      showToast(`Helicopter delivered +${q} ${ITEMS_DATA[k].name} to Warehouse!`);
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

  function showModal(title, htmlContent) {
    if (!isModalOpen()) {
      lastFocusedBeforeModal = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      pausedBeforeModal = gameState.paused;
    }
    gameState.paused = true;
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = htmlContent;
    const overlay = document.getElementById('modalOverlay');
    overlay.classList.remove('hidden');
    const card = overlay.firstElementChild;
    if (card && window.gsap && !prefersReducedMotion()) {
      window.gsap.killTweensOf(card);
      window.gsap.fromTo(card, { y: 20, scale: 0.96, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.26, ease: 'power3.out' });
    }
    const closeBtn = document.getElementById('btnCloseModal');
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    const overlay = document.getElementById('modalOverlay');
    const card = overlay ? overlay.firstElementChild : null;
    const finishClose = () => {
      if (overlay) overlay.classList.add('hidden');
      if (!gameState.levelCompleteTriggered) {
        gameState.paused = pausedBeforeModal;
      }
      pausedBeforeModal = false;
      updatePauseButtonUI();
      updatePondHud();
      if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
        lastFocusedBeforeModal.focus();
        lastFocusedBeforeModal = null;
      }
    };
    if (card && window.gsap && !prefersReducedMotion() && !overlay.classList.contains('hidden')) {
      window.gsap.killTweensOf(card);
      window.gsap.to(card, { y: 12, scale: 0.97, opacity: 0, duration: 0.16, ease: 'power2.in', onComplete: finishClose });
    } else {
      finishClose();
    }
  }

  function openBoatMarketModal() {
    const boatLv = getUpgradeLevel('boatLevel');
    const shedLv = getUpgradeLevel('warehouseLevel');
    const bonusMult = getBoatSaleBonusMult();
    const bonusPct = Math.round((bonusMult - 1) * 100);
    const boatCoinCost = boatLv < 5 ? UPGRADE_DEFS.boatLevel.coinCosts[boatLv] : 0;
    const boatStarCost = boatLv < 5 ? UPGRADE_DEFS.boatLevel.starCosts[boatLv] : 0;
    const shedCoinCost = shedLv < 5 ? UPGRADE_DEFS.warehouseLevel.coinCosts[shedLv] : 0;

    const warehouseEntries = Object.entries(gameState.warehouse).filter(([, q]) => q > 0);
    let totalWarehouseValue = 0;
    warehouseEntries.forEach(([k, q]) => {
      totalWarehouseValue += Math.round((ITEMS_DATA[k]?.price || 0) * bonusMult) * q;
    });

    const activeTransitBanner = gameState.boat.active ? `
      <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-emerald-900/95 border-2 border-yellow-300 text-white">
        <div class="text-xs sm:text-sm font-extrabold">
          Speedboat is sailing to market — arrives in <b>${escapeHtml(Math.ceil(gameState.boat.timer))}s</b> with <b>+$${escapeHtml(gameState.boat.pendingCoins)}</b>.
        </div>
        <button id="btnInstantBoatReturn" type="button" ${gameState.coins < 25 ? 'disabled' : ''} class="glossy-amber-btn px-3.5 py-1.5 rounded-lg text-xs font-extrabold">
          Instant Return ($25)
        </button>
      </div>
    ` : '';

    const upgradeBannerHtml = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-[#f7e7c4] p-3 rounded-xl border-2 border-[#8c5d25]">
        <div class="flex flex-col justify-between gap-1.5 p-2.5 rounded-lg bg-[#ffffff] border border-[#b5894c]">
          <div>
            <div class="font-extrabold text-xs sm:text-sm text-[#261403]">Speedboat Engine (Lv.${boatLv}/5)</div>
            <div class="text-[11px] font-bold text-[#0369a1]">${UPGRADE_DEFS.boatLevel.levels[boatLv - 1]}</div>
            ${boatLv < 5 ? `<div class="text-[11px] text-[#5a340b]">Next: <b>${UPGRADE_DEFS.boatLevel.levels[boatLv]}</b></div>` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mt-1">
            ${boatLv < 5 ? `
              <button id="btnModalBoatUpgCoin" type="button" ${gameState.coins < boatCoinCost ? 'disabled' : ''} class="glossy-green-btn px-2.5 py-1 rounded-lg text-xs font-extrabold">Upgrade ($${boatCoinCost})</button>
              <button id="btnModalBoatUpgStar" type="button" ${profile.stars < boatStarCost ? 'disabled' : ''} class="glossy-blue-btn px-2.5 py-1 rounded-lg text-xs font-extrabold">Use ${boatStarCost} Stars</button>
            ` : `<span class="text-xs font-extrabold text-emerald-700">Max Level Reached</span>`}
          </div>
        </div>
        <div class="flex flex-col justify-between gap-1.5 p-2.5 rounded-lg bg-[#ffffff] border border-[#b5894c]">
          <div>
            <div class="font-extrabold text-xs sm:text-sm text-[#261403]">Pier Warehouse Shed (Lv.${shedLv}/5)</div>
            <div class="text-[11px] font-bold text-[#0369a1]">Capacity: ${getWarehouseUsed()} / ${getWarehouseCapacity()} Slots</div>
            ${shedLv < 5 ? `<div class="text-[11px] text-[#5a340b]">Next: <b>${UPGRADE_DEFS.warehouseLevel.levels[shedLv]}</b></div>` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-1.5 mt-1">
            ${shedLv < 5 ? `
              <button id="btnModalShedUpgCoin" type="button" ${gameState.coins < shedCoinCost ? 'disabled' : ''} class="glossy-green-btn px-2.5 py-1 rounded-lg text-xs font-extrabold">Upgrade ($${shedCoinCost})</button>
            ` : `<span class="text-xs font-extrabold text-emerald-700">Max Level Reached</span>`}
          </div>
        </div>
      </div>
    `;

    const rowsHtml = warehouseEntries.length === 0
      ? `<div class="p-4 text-center text-[#5a340b] font-bold bg-[#fffdf7] rounded-xl border border-[#c9a96e]">Your Pier Warehouse is empty. Collect Caviar, Pearls, or Caged Bears from the pond first.</div>`
      : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-2">` +
        warehouseEntries.map(([k, q]) => {
          const it = ITEMS_DATA[k];
          const unitPrice = Math.round(it.price * bonusMult);
          const val = unitPrice * q;
          return `
            <div class="flex items-center justify-between p-2.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
              <div class="flex items-center gap-2.5">
                <span class="text-2xl">${it.emoji}</span>
                <div>
                  <div class="font-extrabold text-[#261403]">${it.name} (x${q})</div>
                  <div class="text-xs font-semibold text-[#5a340b]">$${unitPrice} each = <b>$${val}</b></div>
                </div>
              </div>
              <button type="button" data-sell-item="${k}" ${gameState.boat.active ? 'disabled' : ''} class="glossy-green-btn px-3 py-1.5 rounded-lg text-xs font-extrabold">Sell (+$${val})</button>
            </div>
          `;
        }).join('') + `</div>`;

    const animalCounts = {};
    gameState.animals.forEach((a) => {
      animalCounts[a.type] = (animalCounts[a.type] || 0) + 1;
    });
    const animalRows = Object.entries(animalCounts).map(([type, count]) => {
      const ad = ANIMALS_DATA[type];
      const sellVal = Math.round(ad.sellPrice * bonusMult);
      return `
        <div class="flex items-center justify-between p-2.5 rounded-xl bg-[#fff8dc] border border-[#b5894c]">
          <div class="flex items-center gap-2">
            <img src="${SPRITE_URLS[ad.spriteKey] || ''}" class="w-7 h-7 object-contain" alt="${ad.name}" />
            <span class="text-xs font-extrabold text-[#261403]">${ad.name} in Pond (x${count})</span>
          </div>
          <button type="button" data-sell-animal="${type}" ${gameState.boat.active ? 'disabled' : ''} class="glossy-blue-btn px-3 py-1 rounded-lg text-xs font-extrabold">Sell 1 (+$${sellVal})</button>
        </div>
      `;
    }).join('');

    showModal('Speedboat Market & Pier Upgrades', `
      <div class="flex flex-col gap-3">
        ${activeTransitBanner}
        ${upgradeBannerHtml}
        <div class="flex flex-wrap items-center justify-between gap-2 bg-[#e6c88a] p-3 rounded-xl border-2 border-[#8c5d25]">
          <div class="flex items-center gap-3">
            <img src="${SPRITE_URLS.boat}" class="w-11 h-11 object-contain" alt="Speedboat" />
            <div>
              <div class="font-extrabold text-[#261403]">Market Cargo Manifest (VIP Bonus: +${bonusPct}%)</div>
              <div class="text-xs font-semibold text-[#5a340b]">Trip Time: <b>${getBoatDuration()}s</b> | Cargo Value: <b>$${totalWarehouseValue}</b></div>
            </div>
          </div>
          <button id="btnSellAllWarehouse" type="button" ${totalWarehouseValue === 0 || gameState.boat.active ? 'disabled' : ''} class="glossy-green-btn px-4 py-2 rounded-xl text-sm font-extrabold">
            Ship Entire Cargo (+$${totalWarehouseValue})
          </button>
        </div>
        ${rowsHtml}
        ${animalRows ? `<div class="font-extrabold text-xs uppercase tracking-wider text-[#5a340b] mt-1">Sell Live Pond Animals</div><div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${animalRows}</div>` : ''}
      </div>
    `);

    const modalBody = document.getElementById('modalBody');
    modalBody.querySelector('#btnInstantBoatReturn')?.addEventListener('click', () => {
      if (gameState.coins < 25 || !gameState.boat.active) return;
      gameState.coins -= 25;
      completeBoatArrival();
      if (!gameState.levelCompleteTriggered) openBoatMarketModal();
    });
    modalBody.querySelector('#btnModalBoatUpgCoin')?.addEventListener('click', () => {
      if (performEquipmentUpgrade('boatLevel', 'coins')) openBoatMarketModal();
    });
    modalBody.querySelector('#btnModalBoatUpgStar')?.addEventListener('click', () => {
      if (performEquipmentUpgrade('boatLevel', 'stars')) openBoatMarketModal();
    });
    modalBody.querySelector('#btnModalShedUpgCoin')?.addEventListener('click', () => {
      if (performEquipmentUpgrade('warehouseLevel', 'coins')) openBoatMarketModal();
    });
    modalBody.querySelector('#btnSellAllWarehouse')?.addEventListener('click', () => {
      if (totalWarehouseValue <= 0 || gameState.boat.active) return;
      gameState.warehouse = {};
      dispatchBoatWithCoins(totalWarehouseValue);
      closeModal();
    });
    modalBody.querySelectorAll('[data-sell-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (gameState.boat.active) return;
        const k = btn.dataset.sellItem;
        const q = gameState.warehouse[k] || 0;
        if (q <= 0) return;
        const earned = q * Math.round((ITEMS_DATA[k]?.price || 0) * bonusMult);
        delete gameState.warehouse[k];
        dispatchBoatWithCoins(earned);
        closeModal();
      });
    });
    modalBody.querySelectorAll('[data-sell-animal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (gameState.boat.active) return;
        const type = btn.dataset.sellAnimal;
        const idx = gameState.animals.findIndex((a) => a.type === type);
        if (idx !== -1) {
          gameState.animals.splice(idx, 1);
          dispatchBoatWithCoins(Math.round(ANIMALS_DATA[type].sellPrice * bonusMult));
          closeModal();
        }
      });
    });
  }

  function dispatchBoatWithCoins(coinsEarned) {
    gameState.boat.active = true;
    gameState.boat.duration = getBoatDuration();
    gameState.boat.timer = gameState.boat.duration;
    gameState.boat.pendingCoins = coinsEarned;
    sfx.splash();
    showToast(`Speedboat departed for market (+$${coinsEarned} in ${gameState.boat.duration}s)`);
    updatePondHud();
  }

  function openHelicopterModal() {
    const heliLv = getUpgradeLevel('heliLevel');
    const heliCoinCost = heliLv < 5 ? UPGRADE_DEFS.heliLevel.coinCosts[heliLv] : 0;
    const heliStarCost = heliLv < 5 ? UPGRADE_DEFS.heliLevel.starCosts[heliLv] : 0;
    const discPct = Math.round((1 - getHeliCostMult()) * 100);

    const activeFlightBanner = gameState.heli.active ? `
      <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-900/95 border-2 border-yellow-300 text-white">
        <div class="text-xs sm:text-sm font-extrabold">
          Helicopter in flight delivering <b>x${escapeHtml(gameState.heli.pendingQty)} ${escapeHtml(ITEMS_DATA[gameState.heli.pendingItem]?.name || '')}</b> — lands in <b>${escapeHtml(Math.ceil(gameState.heli.timer))}s</b>.
        </div>
        <button id="btnInstantHeliLand" type="button" ${gameState.coins < 20 ? 'disabled' : ''} class="glossy-green-btn px-3.5 py-1.5 rounded-lg text-xs font-extrabold">
          Instant Delivery ($20)
        </button>
      </div>
    ` : '';

    const upgradeCardHtml = `
      <div class="flex flex-wrap items-center justify-between gap-2 bg-[#f7e7c4] p-3 rounded-xl border-2 border-[#8c5d25]">
        <div class="flex items-center gap-3">
          <img src="${SPRITE_URLS.heli}" class="w-12 h-12 object-contain" alt="Helicopter" />
          <div>
            <div class="font-extrabold text-[#261403]">Supply Helicopter Rotor (Lv.${heliLv}/5)</div>
            <div class="text-xs font-bold text-[#0369a1]">Flight Time: ${getHeliDuration()}s | Bulk Discount: -${discPct}%</div>
            ${heliLv < 5 ? `<div class="text-[11px] font-semibold text-[#5a340b]">Next: <b>${UPGRADE_DEFS.heliLevel.levels[heliLv]}</b></div>` : ''}
          </div>
        </div>
        <div class="flex items-center gap-1.5">
          ${heliLv < 5 ? `
            <button id="btnModalHeliUpgCoin" type="button" ${gameState.coins < heliCoinCost ? 'disabled' : ''} class="glossy-green-btn px-3 py-1.5 rounded-xl text-xs font-extrabold">Upgrade ($${heliCoinCost})</button>
            <button id="btnModalHeliUpgStar" type="button" ${profile.stars < heliStarCost ? 'disabled' : ''} class="glossy-blue-btn px-3 py-1.5 rounded-xl text-xs font-extrabold">Use ${heliStarCost} Stars</button>
          ` : `<span class="text-xs font-extrabold text-emerald-700">Max Level (Lv.5)</span>`}
        </div>
      </div>
    `;

    const importKeys = ['butter', 'jar', 'sushi_supply', 'gold_bar', 'chemical'];
    const cardsHtml = importKeys.map((k) => {
      const it = ITEMS_DATA[k];
      const unitCost = getItemImportCost(k);
      return `
        <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
          <div class="flex items-center gap-2.5">
            <span class="text-2xl">${it.emoji}</span>
            <div>
              <div class="font-extrabold text-[#261403]">${it.name}</div>
              <div class="text-xs font-semibold text-[#5a340b]">Cost: <b>$${unitCost}</b> | In Storage: <b>${gameState.warehouse[k] || 0}</b></div>
            </div>
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" data-import-key="${k}" data-import-qty="1" ${gameState.coins < unitCost || gameState.heli.active ? 'disabled' : ''} class="glossy-blue-btn px-2.5 py-1.5 rounded-lg text-xs font-extrabold">Buy x1 ($${unitCost})</button>
            <button type="button" data-import-key="${k}" data-import-qty="3" ${gameState.coins < unitCost * 3 || gameState.heli.active ? 'disabled' : ''} class="glossy-amber-btn px-2.5 py-1.5 rounded-lg text-xs font-extrabold">Buy x3 ($${unitCost * 3})</button>
            <button type="button" data-import-key="${k}" data-import-qty="5" ${gameState.coins < unitCost * 5 || gameState.heli.active ? 'disabled' : ''} class="glossy-green-btn px-2.5 py-1.5 rounded-lg text-xs font-extrabold">Buy x5 ($${unitCost * 5})</button>
          </div>
        </div>
      `;
    }).join('');

    showModal('Supply Helicopter Dock — Import & Upgrade', `
      <div class="flex flex-col gap-3">
        ${activeFlightBanner}
        ${upgradeCardHtml}
        <div class="flex flex-col gap-2">${cardsHtml}</div>
      </div>
    `);

    const modalBody = document.getElementById('modalBody');
    modalBody.querySelector('#btnInstantHeliLand')?.addEventListener('click', () => {
      if (gameState.coins < 20 || !gameState.heli.active) return;
      gameState.coins -= 20;
      completeHeliArrival();
      if (!gameState.levelCompleteTriggered) openHelicopterModal();
    });
    modalBody.querySelector('#btnModalHeliUpgCoin')?.addEventListener('click', () => {
      if (performEquipmentUpgrade('heliLevel', 'coins')) openHelicopterModal();
    });
    modalBody.querySelector('#btnModalHeliUpgStar')?.addEventListener('click', () => {
      if (performEquipmentUpgrade('heliLevel', 'stars')) openHelicopterModal();
    });
    modalBody.querySelectorAll('[data-import-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (gameState.heli.active) return;
        const k = btn.dataset.importKey;
        const q = parseInt(btn.dataset.importQty, 10);
        const totalCost = getItemImportCost(k) * q;
        if (gameState.coins < totalCost) return;
        if (getWarehouseUsed() + q > getWarehouseCapacity()) {
          showToast('Not enough Pier Warehouse space! Upgrade your Shed first.');
          return;
        }
        gameState.coins -= totalCost;
        gameState.heli.active = true;
        gameState.heli.duration = getHeliDuration();
        gameState.heli.timer = gameState.heli.duration;
        gameState.heli.pendingItem = k;
        gameState.heli.pendingQty = q;
        sfx.splash();
        closeModal();
        showToast(`Helicopter dispatched for x${q} ${ITEMS_DATA[k].name}!`);
      });
    });
  }

  function openUpgradeShopModal() {
    const inPond = gameState.screen === 'pond';
    const rows = Object.values(UPGRADE_DEFS).map((u) => {
      const curLv = getUpgradeLevel(u.key);
      const isMax = curLv >= 5;
      const starCost = isMax ? 0 : u.starCosts[curLv];
      const coinCost = isMax ? 0 : u.coinCosts[curLv];
      return `
        <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
          <div class="max-w-md">
            <div class="font-extrabold text-[#261403]">${u.name} <span class="text-xs px-2 py-0.5 rounded bg-amber-300 text-[#261403]">Lv.${curLv}/5</span></div>
            <div class="text-xs font-medium text-[#5a340b]">${u.desc}</div>
            <div class="text-xs font-extrabold text-[#0369a1] mt-0.5">Current: ${u.levels[curLv - 1]} ${!isMax ? `→ Next: ${u.levels[curLv]}` : '(MAXED)'}</div>
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            ${isMax ? `<button type="button" disabled class="glossy-green-btn px-4 py-2 rounded-xl text-xs font-extrabold">Max Level</button>` : `
              ${inPond ? `<button type="button" data-upg-coin="${u.key}" ${gameState.coins < coinCost ? 'disabled' : ''} class="glossy-amber-btn px-3.5 py-2 rounded-xl text-xs font-extrabold">Upgrade ($${coinCost})</button>` : ''}
              <button type="button" data-upg-star="${u.key}" ${profile.stars < starCost ? 'disabled' : ''} class="glossy-green-btn px-3.5 py-2 rounded-xl text-xs font-extrabold">${starCost} Stars</button>
            `}
          </div>
        </div>
      `;
    }).join('');

    showModal('Harbor Equipment Upgrade Shop', `
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2 bg-[#e6c88a] p-3.5 rounded-xl border-2 border-[#8c5d25]">
          <span class="font-extrabold text-[#261403] text-xs sm:text-sm">Upgrade your Speedboat, Helicopter, Warehouse & Feeder using ${inPond ? 'Pond Coins or ' : ''}Career Stars.</span>
          <div class="flex items-center gap-2">
            ${inPond ? `<span class="px-3 py-1 rounded-full bg-[#3d2105] text-[#ffef7a] font-extrabold text-xs">$${escapeHtml(gameState.coins)}</span>` : ''}
            <span class="px-3.5 py-1 rounded-full bg-[#0284c7] text-[#fef047] font-extrabold text-xs sm:text-sm">${escapeHtml(profile.stars)} Stars</span>
          </div>
        </div>
        <div class="flex flex-col gap-2.5">${rows}</div>
      </div>
    `);

    const modalBody = document.getElementById('modalBody');
    modalBody.querySelectorAll('[data-upg-star]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (performEquipmentUpgrade(btn.dataset.upgStar, 'stars')) openUpgradeShopModal();
      });
    });
    modalBody.querySelectorAll('[data-upg-coin]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (performEquipmentUpgrade(btn.dataset.upgCoin, 'coins')) openUpgradeShopModal();
      });
    });
  }

  function openSaveLoadModal() {
    if (gameState.screen === 'pond' && !gameState.levelCompleteTriggered) saveActiveSession(false);
    const snap = getSavedSessionMetadata();
    const saveCode = exportSaveBundleString();
    const savedTimeStr = escapeHtml(snap && snap.savedAt ? new Date(snap.savedAt).toLocaleTimeString() : 'None');
    const checkpointDesc = snap
      ? `<b>${snap.mode === 'endless' ? 'Endless Pond' : `Island ${escapeHtml(snap.currentLevelNum)}`}</b> • Timer: <b>${escapeHtml(formatTime(snap.elapsedTime))}</b> • Coins: <b>$${escapeHtml(snap.coins)}</b> • Animals: <b>${escapeHtml((snap.animals || []).length)}</b> (Saved locally at ${savedTimeStr})`
      : 'No active mid-level pond checkpoint yet. Start any island and your pond state saves automatically.';

    showModal('Client-Side Save & Continue Manager', `
      <div class="flex flex-col gap-3 text-xs sm:text-sm">
        <div class="p-3.5 rounded-xl bg-[#e6c88a] border-2 border-[#8c5d25] flex flex-col gap-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="font-extrabold text-base text-[#261403]">100% Client-Side Browser Save (Zero External DB)</div>
              <div class="text-xs font-medium text-[#3d2105]">${checkpointDesc}</div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              ${gameState.screen === 'pond' ? `<button id="btnManualSaveNow" type="button" class="glossy-green-btn px-3.5 py-1.5 rounded-xl text-xs font-extrabold">Save Checkpoint Now</button>` : ''}
              <button id="btnResumeCheckpointNow" type="button" class="glossy-amber-btn px-3.5 py-1.5 rounded-xl text-xs font-extrabold">
                ${snap ? 'Resume Saved Checkpoint' : `Play Island ${escapeHtml(profile.unlockedLevel || 1)}`}
              </button>
            </div>
          </div>
        </div>

        <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c] flex flex-col gap-2">
          <div class="font-extrabold text-[#261403]">Cross-Device Save Code (Laptop, iPad & Mobile)</div>
          <p class="text-xs text-[#5a340b]">Copy this Base64 save string to transfer unlocked islands, stars, upgrades, and your mid-level checkpoint to another device:</p>
          <div class="flex items-center gap-2">
            <input id="saveCodeOutput" type="text" readonly value="${escapeHtml(saveCode)}" aria-label="Exported save code" class="flex-1 px-3 py-1.5 rounded-lg border-2 border-[#8c5a20] bg-[#fff8e7] text-[#261403] text-xs font-mono" />
            <button id="btnCopySaveCode" type="button" class="glossy-blue-btn px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap">Copy Code</button>
          </div>
          <div class="flex items-center gap-2 mt-1">
            <input id="saveCodeInput" type="text" placeholder="Paste save code from another device..." aria-label="Import save code" class="flex-1 px-3 py-1.5 rounded-lg border-2 border-[#8c5a20] bg-[#ffffff] text-[#261403] text-xs font-mono" />
            <button id="btnLoadSaveCode" type="button" class="glossy-green-btn px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap">Load Code</button>
          </div>
        </div>

        <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="font-extrabold text-[#261403]">Offline Backup File (.json)</div>
            <div class="text-xs text-[#5a340b]">Download a permanent JSON snapshot to your device or restore a local backup.</div>
          </div>
          <div class="flex items-center gap-2">
            <button id="btnDownloadSaveJson" type="button" class="glossy-blue-btn px-3.5 py-1.5 rounded-xl text-xs font-extrabold">Download .JSON</button>
            <label class="glossy-amber-btn px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer">
              Upload .JSON
              <input id="inputUploadSaveJson" type="file" accept=".json,application/json" class="hidden" />
            </label>
          </div>
        </div>
      </div>
    `);

    const body = document.getElementById('modalBody');
    body.querySelector('#btnManualSaveNow')?.addEventListener('click', () => {
      saveProfile();
      saveActiveSession(true);
      openSaveLoadModal();
    });
    body.querySelector('#btnResumeCheckpointNow')?.addEventListener('click', () => {
      closeModal();
      resumeSavedSession();
    });
    body.querySelector('#btnCopySaveCode')?.addEventListener('click', () => {
      const out = body.querySelector('#saveCodeOutput');
      out.select();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value);
      else document.execCommand('copy');
      sfx.coin();
      showToast('Portable Save Code copied to clipboard!');
    });
    body.querySelector('#btnLoadSaveCode')?.addEventListener('click', () => {
      const val = body.querySelector('#saveCodeInput').value;
      if (!val) {
        showToast('Paste a Save Code first.');
        return;
      }
      if (importSaveBundleString(val)) {
        sfx.fanfare();
        closeModal();
        showToast('Save Code loaded! Click Continue Saved Game to resume.');
      } else {
        showToast('Invalid Save Code. Please check and try again.');
      }
    });
    body.querySelector('#btnDownloadSaveJson')?.addEventListener('click', () => {
      const payload = JSON.stringify({
        magic: 'LAGOON_FRENZY_V2',
        exportedAt: new Date().toISOString(),
        profile,
        session: getSavedSessionMetadata()
      }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lagoon_frenzy_save_${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      sfx.coin();
      showToast('Downloaded Save File (.json).');
    });
    body.querySelector('#inputUploadSaveJson')?.addEventListener('change', (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (importSaveBundleString(String(reader.result || ''))) {
          sfx.fanfare();
          closeModal();
          showToast('Save File (.json) restored!');
        } else {
          showToast('Could not parse that JSON save file.');
        }
      };
      reader.readAsText(file);
    });
  }

  function openGuideModal() {
    showModal('Aquatic Almanac, Recipes & Hotkeys', `
      <div class="flex flex-col gap-3 text-xs sm:text-sm">
        <div class="p-3.5 rounded-xl bg-[#e6c88a] border-2 border-[#8c5d25]">
          <h4 class="font-extrabold text-base text-[#261403] mb-1">How to Play (Mobile, iPad & Desktop)</h4>
          <p class="font-medium text-[#3d2105]">Tap or click the lagoon water (or press <code>Space</code>) to scatter pellets. <b>Swipe across the pond</b> to collect floating Caviar, Pearls, Treasure Chests, and Golden Starfish—and swipe across Bears to cage them after the red splash warning! Built factories glow <b>green (READY)</b> whenever you have their ingredients in the Pier Warehouse.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
            <div class="font-extrabold text-[#261403] mb-1.5">Shore Factory Recipes</div>
            <ul class="space-y-1.5 text-xs font-medium text-[#3d2105]">
              <li><b>Incubator:</b> 🔴 Red Caviar → 🐟 Live Salmon</li>
              <li><b>Refinery:</b> 🔴 Red Caviar → 🥣 Refined Red ($110)</li>
              <li><b>Salting Plant:</b> 🥣 Refined Red → 🛢️ Salted Barrel ($210)</li>
              <li><b>Bakery:</b> 🛢️ Barrel + 🧈 Butter (Heli) → 🥪 Caviar Sandwich ($380)</li>
              <li><b>Cannery:</b> ⚫ Black Caviar + 🫙 Jar (Heli) → 🏺 Luxury Jar ($890)</li>
              <li><b>Jewelry Studio:</b> ⚪ Pearl + 🪙 Gold Bar (Heli) → 📿 Pearl Necklace ($2,400)</li>
              <li><b>Sushi & Relics:</b> 🔴 Caviar + 🍙 Rice → 🍣 Sushi ($1,850) <i>or</i> 🧰 Chest + 🧪 Vial → 🎟️ Ticket ($3,600)</li>
            </ul>
          </div>

          <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
            <div class="font-extrabold text-[#261403] mb-1.5">Desktop Keyboard Shortcuts & Rules</div>
            <ul class="space-y-1.5 text-xs font-medium text-[#3d2105]">
              <li><b>1–6:</b> Spawn Salmon, Sturgeon, Clam, Shark, Seahorse, Dolphin.</li>
              <li><b>Space / M / F:</b> Feed Pellets, Toss Mackerel, Activate 2x Golden Frenzy.</li>
              <li><b>B / H:</b> Open Speedboat Market (B) or Helicopter Import (H).</li>
              <li><b>P / R / S / Esc:</b> Pause (P), Restart Island (R), Quick-Save (S), Close Modal (Esc).</li>
              <li><b>Coast Guard Rescue:</b> If all fish are lost with under $100 and empty stock, a free care package prevents soft-locks.</li>
            </ul>
          </div>
        </div>
      </div>
    `);
  }

  function openAwardsModal() {
    const cards = AWARDS_LIST.map((aw) => {
      const earned = !!profile.awards[aw.id];
      return `
        <div class="flex items-center gap-3 p-3 rounded-xl border-2 ${earned ? 'bg-[#ffffff] border-[#d97706]' : 'bg-[#e5d5b5]/60 border-[#9e7339] opacity-70'}">
          <div class="w-11 h-11 rounded-full flex items-center justify-center text-xl ${earned ? 'bg-amber-300 border-2 border-amber-600' : 'bg-stone-300'}">${aw.icon}</div>
          <div>
            <div class="font-extrabold text-[#261403]">${aw.title} ${earned ? '• Unlocked' : '• Locked'}</div>
            <div class="text-xs font-medium text-[#5a340b]">${aw.desc}</div>
          </div>
        </div>
      `;
    }).join('');
    showModal('Royal Aquarium Awards & Trophies', `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">${cards}</div>`);
  }

  function openOptionsModal() {
    const volPct = Math.round((profile.audio?.volume ?? 0.75) * 100);
    showModal('Game Options & Audio Controls', `
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
          <div>
            <div class="font-extrabold text-[#261403]">Save & Load / Cross-Device Transfer</div>
            <div class="text-xs font-medium text-[#5a340b]">Manage local browser checkpoints, portable Base64 codes, and JSON backups.</div>
          </div>
          <button id="btnModalOpenSaveManager" type="button" class="glossy-green-btn px-4 py-2 rounded-xl text-xs font-extrabold">Open Save Manager</button>
        </div>

        <div class="p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c] flex flex-col gap-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="font-extrabold text-[#261403]">Audio Mixer (SFX & Tropical BGM)</div>
              <div class="text-xs font-medium text-[#5a340b]">Toggle sound effects or marimba music independently.</div>
            </div>
            <div class="flex items-center gap-1.5">
              <button id="btnToggleSfx" type="button" class="${sfx.sfxEnabled ? 'glossy-green-btn' : 'glossy-blue-btn'} px-3 py-1.5 rounded-xl text-xs font-extrabold">SFX: ${sfx.sfxEnabled ? 'ON' : 'OFF'}</button>
              <button id="btnToggleBgm" type="button" class="${sfx.bgmEnabled ? 'glossy-green-btn' : 'glossy-blue-btn'} px-3 py-1.5 rounded-xl text-xs font-extrabold">Music: ${sfx.bgmEnabled ? 'ON' : 'OFF'}</button>
            </div>
          </div>
          <div class="flex items-center gap-3">
            <label for="rngMasterVolume" class="text-xs font-bold text-[#261403] whitespace-nowrap">Volume (<span id="lblMasterVol">${volPct}%</span>)</label>
            <input id="rngMasterVolume" type="range" min="0" max="100" value="${volPct}" class="flex-1 accent-[#0284c7]" />
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
          <div>
            <div class="font-extrabold text-[#261403]">WebGL 3D Ocean Shader (Three.js)</div>
            <div class="text-xs font-medium text-[#5a340b]">Real-time wave caustics, sun-glitter &amp; 3D sparkles (turn OFF for battery saver).</div>
          </div>
          <button id="btnToggleWebgl" type="button" class="${profile.graphics?.webglWater !== false ? 'glossy-green-btn' : 'glossy-blue-btn'} px-3.5 py-1.5 rounded-xl text-xs font-extrabold">${profile.graphics?.webglWater !== false ? '3D Water: ON' : '3D Water: OFF'}</button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
          <div>
            <div class="font-extrabold text-[#261403]">Unlock All ${CAREER_LEVELS.length} Islands (6 Acts) + 60 Bonus Stars</div>
            <div class="text-xs font-medium text-[#5a340b]">Jump directly to Sunken Atlantis or Poseidon's Odyssey and test Lv.5 fleet upgrades.</div>
          </div>
          <button id="btnUnlockAllSandbox" type="button" class="glossy-amber-btn px-4 py-2 rounded-xl text-xs font-extrabold">Unlock All 36 & +60 Stars</button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-[#ffffff] border-2 border-[#b5894c]">
          <div>
            <div class="font-extrabold text-[#261403]">Reset Local Browser Save</div>
            <div class="text-xs font-medium text-[#5a340b]">Reset career stars, upgrades, and unlocked islands back to Island 1.</div>
          </div>
          <button id="btnResetProfile" type="button" class="glossy-red-btn px-4 py-2 rounded-xl text-xs font-extrabold">Reset Save</button>
        </div>
      </div>
    `);

    const body = document.getElementById('modalBody');
    body.querySelector('#btnModalOpenSaveManager')?.addEventListener('click', openSaveLoadModal);
    body.querySelector('#btnToggleWebgl')?.addEventListener('click', () => {
      profile.graphics = profile.graphics || { webglWater: true };
      profile.graphics.webglWater = profile.graphics.webglWater === false;
      if (backdrop) backdrop.setEnabled(profile.graphics.webglWater);
      saveProfile();
      drawPondScene();
      openOptionsModal();
    });
    body.querySelector('#btnToggleSfx')?.addEventListener('click', () => {
      profile.audio.sfxEnabled = !profile.audio.sfxEnabled;
      sfx.configure(profile.audio);
      updateAudioButtonUI();
      saveProfile();
      openOptionsModal();
    });
    body.querySelector('#btnToggleBgm')?.addEventListener('click', () => {
      profile.audio.bgmEnabled = !profile.audio.bgmEnabled;
      sfx.configure(profile.audio);
      updateAudioButtonUI();
      saveProfile();
      openOptionsModal();
    });
    body.querySelector('#rngMasterVolume')?.addEventListener('input', (ev) => {
      const pct = parseInt(ev.target.value, 10);
      profile.audio.volume = pct / 100;
      sfx.configure(profile.audio);
      const lbl = body.querySelector('#lblMasterVol');
      if (lbl) lbl.textContent = `${pct}%`;
      saveProfile();
    });
    body.querySelector('#btnUnlockAllSandbox')?.addEventListener('click', () => {
      profile.unlockedLevel = CAREER_LEVELS.length;
      profile.stars += 60;
      sfx.fanfare();
      saveProfile();
      showToast(`All ${CAREER_LEVELS.length} Islands unlocked + 60 Stars added!`);
      closeModal();
    });
    body.querySelector('#btnResetProfile')?.addEventListener('click', () => {
      profile = JSON.parse(JSON.stringify(DEFAULT_PROFILE));
      syncProfileVisualsAndAudio();
      clearSavedSession();
      saveProfile();
      showToast('Local save profile reset to Island 1.');
      closeModal();
    });
  }

  function openLevelCompleteModal(medal, bonusStars) {
    const nextLvl = gameState.currentLevelNum + 1;
    const hasNext = nextLvl <= CAREER_LEVELS.length;
    const medalIcon = medal === 'Gold' ? '🥇' : (medal === 'Silver' ? '🥈' : '🥉');

    showModal('Pond Victory!', `
      <div class="flex flex-col items-center text-center gap-3 py-2">
        <div id="victoryMedalIcon" class="text-5xl inline-block">${medalIcon}</div>
        <h4 class="text-2xl font-extrabold text-[#261403]">Island ${escapeHtml(gameState.currentLevelNum)} Complete — ${escapeHtml(medal)} Medal!</h4>
        <p class="text-sm font-medium text-[#5a340b]">Your Time: <b>${escapeHtml(formatTime(gameState.elapsedTime))}</b> (Gold Target: ${escapeHtml(formatTime(gameState.goldTargetTime))})</p>
        <div class="px-4 py-2 rounded-full bg-amber-300 border-2 border-amber-600 font-extrabold text-[#261403]">
          +${escapeHtml(bonusStars)} Career Stars Earned (Total: ${escapeHtml(profile.stars)} Stars)
        </div>
        <div class="flex flex-wrap items-center justify-center gap-3 mt-2">
          <button id="btnWinMap" type="button" class="glossy-blue-btn px-5 py-2.5 rounded-full text-sm font-extrabold">Island Map</button>
          <button id="btnWinShop" type="button" class="glossy-amber-btn px-5 py-2.5 rounded-full text-sm font-extrabold">Upgrade Shop</button>
          ${hasNext ? `<button id="btnWinNext" type="button" class="glossy-green-btn px-6 py-2.5 rounded-full text-sm font-extrabold">Play Island ${nextLvl}</button>` : ''}
        </div>
      </div>
    `);

    const body = document.getElementById('modalBody');
    const medalEl = body.querySelector('#victoryMedalIcon');
    if (medalEl && window.gsap && !prefersReducedMotion()) {
      window.gsap.fromTo(medalEl, { scale: 0.3, rotate: -18 }, { scale: 1, rotate: 0, duration: 0.6, ease: 'elastic.out(1, 0.5)' });
    }
    body.querySelector('#btnWinMap')?.addEventListener('click', () => {
      closeModal();
      showMapScreen();
    });
    body.querySelector('#btnWinShop')?.addEventListener('click', openUpgradeShopModal);
    body.querySelector('#btnWinNext')?.addEventListener('click', () => {
      closeModal();
      startPondLevel(nextLvl, 'career');
    });
  }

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
              : '<span class="inline-flex items-center gap-0.5 text-amber-100/75" aria-label="Locked"><svg width="13" height="13" class="ui-icon ui-icon-sm" aria-hidden="true"><use href="#ico-lock"/></svg></span>')));
      const hasCheckpointHere = savedSnap && savedSnap.mode === 'career' && savedSnap.currentLevelNum === lvl.level;

      const goalIcons = Object.keys(lvl.goals).map((k) => {
        if (k === 'coins') return '$';
        return ITEMS_DATA[k]?.emoji || ANIMALS_DATA[k]?.emoji || '•';
      }).join(' ');

      const card = document.createElement('div');
      card.className = `island-card wood-frame rounded-xl p-2.5 flex flex-col justify-between gap-1.5 ${unlocked ? 'cursor-pointer' : 'opacity-65 cursor-not-allowed'}`;
      card.dataset.unlocked = unlocked ? 'true' : 'false';
      if (unlocked) {
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `${hasCheckpointHere ? 'Resume' : 'Play'} Island ${lvl.level}: ${lvl.title}`);
      }
      card.innerHTML = `
        <div class="flex items-center justify-between gap-1">
          <span class="px-2 py-0.5 rounded-full bg-[#3d2105] text-[#ffef7a] text-[11px] font-extrabold">Island ${lvl.level} • ${(ACT_NAMES[lvl.act] || 'Act').split(':')[0]}</span>
          <span class="text-[11px] font-extrabold text-[#ffef7a]">${hasCheckpointHere ? 'Saved' : medalBadge}</span>
        </div>
        <div>
          <div class="font-extrabold text-sm text-[#ffffff] leading-snug">${lvl.title}</div>
          <div class="text-xs font-medium text-[#ffebb3] line-clamp-1">${lvl.subtitle}</div>
        </div>
        <div class="flex items-center justify-between pt-1.5 border-t border-[#784614]">
          <span class="text-xs font-bold text-[#fff8dc] tabular-nums" title="Gold Target: ${formatTime(lvl.goldTime)}">${goalIcons} • ${formatTime(lvl.goldTime)}</span>
          <button type="button" tabindex="-1" class="${unlocked ? 'glossy-green-btn' : 'glossy-blue-btn'} px-3 py-0.5 rounded-full text-xs font-extrabold" ${!unlocked ? 'disabled' : ''}>
            ${hasCheckpointHere ? 'Resume' : (unlocked ? 'Play' : 'Locked')}
          </button>
        </div>
      `;
      if (unlocked) {
        const launch = () => {
          sfx.uiClick();
          if (hasCheckpointHere) resumeSavedSession();
          else startPondLevel(lvl.level, 'career');
        };
        card.addEventListener('click', launch);
        card.addEventListener('keydown', (ev) => {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            launch();
          }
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
          { opacity: 0, y: 12, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.28, stagger: { amount: 0.22, from: 'start' }, ease: 'back.out(1.3)', clearProps: 'transform,opacity' }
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
    const webglCanvas = document.getElementById('webglBackdrop');
    if (BackdropRenderer && webglCanvas) {
      backdrop = new BackdropRenderer(webglCanvas);
      if (backdrop.init()) {
        backdrop.setEnabled(profile.graphics?.webglWater !== false);
        backdrop.setAmbience(profile.ambience || 'day', true);
      }
    }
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
        const focusables = [...overlay.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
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
        saveProfile();
        saveActiveSession(true);
      } else if (lower === 'p') {
        gameState.paused = !gameState.paused;
        if (gameState.paused) saveActiveSession(false);
        updatePauseButtonUI();
        showToast(gameState.paused ? 'Game Paused & Saved' : 'Game Resumed');
      } else if (lower === 'r') {
        startPondLevel(gameState.currentLevelNum, gameState.mode);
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

    document.querySelectorAll('#mapActFilterBar button').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedMapActFilter = btn.dataset.actFilter;
        document.querySelectorAll('#mapActFilterBar button').forEach((b) => {
          const active = b.dataset.actFilter === selectedMapActFilter;
          b.setAttribute('aria-selected', active ? 'true' : 'false');
          b.className = active
            ? 'glossy-amber-btn px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-extrabold'
            : 'glossy-blue-btn px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-extrabold';
        });
        updateTitleAndMapUI();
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
      saveProfile();
      saveActiveSession(true);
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
    document.getElementById('btnRestartLevel').addEventListener('click', () => {
      startPondLevel(gameState.currentLevelNum, gameState.mode);
    });

    // Pier dock click + keyboard Enter/Space support
    const bindDockTrigger = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', fn);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          fn();
        }
      });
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
