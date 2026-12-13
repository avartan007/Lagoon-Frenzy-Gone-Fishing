/* Lagoon Frenzy: Gone Fishing — Save Bundle Codec, Schema Sanitizer & HTML Escaping */
(function (root) {
  'use strict';

  const MAX_SAVE_STRING_LENGTH = 512 * 1024;
  const VALID_AMBIENCES = new Set(['day', 'sunset', 'night']);
  const VALID_MEDALS = new Set(['Bronze', 'Silver', 'Gold']);

  function isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
  }

  function toFiniteNumber(val, fallback, min, max) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
    return Math.min(max, Math.max(min, val));
  }

  function toFiniteInt(val, fallback, min, max) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
    return Math.min(max, Math.max(min, Math.floor(val)));
  }

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function encodeSaveBundle(bundle) {
    const json = JSON.stringify(bundle);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

  function decodeSaveBundle(rawStr) {
    if (typeof rawStr !== 'string') return null;
    const clean = rawStr.trim();
    if (!clean || clean.length > MAX_SAVE_STRING_LENGTH) return null;

    try {
      let jsonText = clean;
      if (!clean.startsWith('{')) {
        const binary = atob(clean);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        jsonText = new TextDecoder().decode(bytes);
      }

      const parsed = JSON.parse(jsonText);
      return isPlainObject(parsed) ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function sanitizeProfile(raw, data) {
    const def = data.DEFAULT_PROFILE;
    const maxLevels = Array.isArray(data.CAREER_LEVELS) ? data.CAREER_LEVELS.length : 36;
    const validAwardIds = new Set((data.AWARDS_LIST || []).map((a) => a.id));
    const src = isPlainObject(raw) ? raw : {};

    let playerName = typeof src.playerName === 'string'
      ? src.playerName.replace(/[\r\n\t]/g, ' ').trim().slice(0, 18)
      : def.playerName;
    if (!playerName || playerName === "Scarlett's Cove") {
      playerName = def.playerName;
    }

    const upgrades = {};
    const srcUpgrades = isPlainObject(src.upgrades) ? src.upgrades : {};
    for (const key of Object.keys(def.upgrades)) {
      upgrades[key] = toFiniteInt(srcUpgrades[key], def.upgrades[key], 1, 5);
    }

    const srcAudio = isPlainObject(src.audio) ? src.audio : {};
    const audio = {
      sfxEnabled: typeof srcAudio.sfxEnabled === 'boolean' ? srcAudio.sfxEnabled : def.audio.sfxEnabled,
      bgmEnabled: typeof srcAudio.bgmEnabled === 'boolean' ? srcAudio.bgmEnabled : def.audio.bgmEnabled,
      volume: toFiniteNumber(srcAudio.volume, def.audio.volume, 0, 1)
    };

    const srcGraphics = isPlainObject(src.graphics) ? src.graphics : {};
    const graphics = {
      webglWater: srcGraphics.webglWater !== false
    };

    const awards = {};
    const srcAwards = isPlainObject(src.awards) ? src.awards : {};
    for (const [k, v] of Object.entries(srcAwards)) {
      if (validAwardIds.has(k) && v === true) {
        awards[k] = true;
      }
    }

    const levelMedals = {};
    const srcMedals = isPlainObject(src.levelMedals) ? src.levelMedals : {};
    for (const [k, v] of Object.entries(srcMedals)) {
      const lvlNum = Number(k);
      if (Number.isInteger(lvlNum) && lvlNum >= 1 && lvlNum <= maxLevels && VALID_MEDALS.has(v)) {
        levelMedals[lvlNum] = v;
      }
    }

    return {
      playerName,
      stars: toFiniteInt(src.stars, def.stars, 0, 999999),
      unlockedLevel: toFiniteInt(src.unlockedLevel, def.unlockedLevel, 1, maxLevels),
      levelMedals,
      totalBearsCaged: toFiniteInt(src.totalBearsCaged, 0, 0, 10000000),
      totalCaviarCrafted: toFiniteInt(src.totalCaviarCrafted, 0, 0, 10000000),
      totalJewelryCrafted: toFiniteInt(src.totalJewelryCrafted, 0, 0, 10000000),
      totalTreasureFound: toFiniteInt(src.totalTreasureFound, 0, 0, 10000000),
      ambience: VALID_AMBIENCES.has(src.ambience) ? src.ambience : def.ambience,
      audio,
      graphics,
      awards,
      upgrades
    };
  }

  function sanitizeSession(raw, data) {
    if (!isPlainObject(raw)) return null;
    const maxLevels = Array.isArray(data.CAREER_LEVELS) ? data.CAREER_LEVELS.length : 36;
    const validAnimals = new Set(Object.keys(data.ANIMALS_DATA || {}));
    const validItems = new Set(Object.keys(data.ITEMS_DATA || {}));
    const validBuildings = new Set((data.BUILDINGS_CONFIG || []).map((b) => b.id));

    if (typeof raw.currentLevelNum !== 'number' || !Number.isFinite(raw.currentLevelNum)) {
      return null;
    }

    const mode = raw.mode === 'endless' ? 'endless' : 'career';
    const currentLevelNum = mode === 'endless'
      ? 99
      : toFiniteInt(raw.currentLevelNum, 1, 1, maxLevels);

    const sanitizeItemMap = (obj) => {
      const out = {};
      if (!isPlainObject(obj)) return out;
      for (const [k, v] of Object.entries(obj)) {
        if (validItems.has(k)) {
          const qty = toFiniteInt(v, 0, 0, 100000);
          if (qty > 0) out[k] = qty;
        }
      }
      return out;
    };

    const currentGoals = {};
    if (isPlainObject(raw.currentGoals)) {
      for (const [k, v] of Object.entries(raw.currentGoals)) {
        if (k === 'coins' || validItems.has(k) || validAnimals.has(k)) {
          const qty = toFiniteInt(v, 0, 1, 10000000);
          if (qty > 0) currentGoals[k] = qty;
        }
      }
    }

    const srcBoat = isPlainObject(raw.boat) ? raw.boat : {};
    const boat = {
      active: Boolean(srcBoat.active),
      timer: toFiniteNumber(srcBoat.timer, 0, 0, 600),
      duration: toFiniteNumber(srcBoat.duration, 8, 0.5, 600),
      pendingCoins: toFiniteInt(srcBoat.pendingCoins, 0, 0, 100000000)
    };

    const srcHeli = isPlainObject(raw.heli) ? raw.heli : {};
    const pendingItem = typeof srcHeli.pendingItem === 'string' && validItems.has(srcHeli.pendingItem)
      ? srcHeli.pendingItem
      : null;
    const heli = {
      active: Boolean(srcHeli.active) && pendingItem !== null,
      timer: toFiniteNumber(srcHeli.timer, 0, 0, 600),
      duration: toFiniteNumber(srcHeli.duration, 6, 0.5, 600),
      pendingItem,
      pendingQty: pendingItem ? toFiniteInt(srcHeli.pendingQty, 0, 0, 1000) : 0
    };

    const animals = Array.isArray(raw.animals)
      ? raw.animals
          .filter((a) => isPlainObject(a) && validAnimals.has(a.type))
          .slice(0, 200)
          .map((a) => ({
            id: typeof a.id === 'string' ? a.id.slice(0, 32) : undefined,
            type: a.type,
            xRatio: toFiniteNumber(a.xRatio, 0.5, 0.05, 0.95),
            yRatio: toFiniteNumber(a.yRatio, 0.5, 0.05, 0.95),
            vx: toFiniteNumber(a.vx, 40, -500, 500),
            vy: toFiniteNumber(a.vy, 20, -500, 500),
            hunger: toFiniteNumber(a.hunger, 100, 1, 100),
            dropTimer: toFiniteNumber(a.dropTimer, 10, 0, 120),
            facing: a.facing === -1 ? -1 : 1,
            bobPhase: toFiniteNumber(a.bobPhase, 0, -1000, 1000)
          }))
      : [];

    const drops = Array.isArray(raw.drops)
      ? raw.drops
          .filter((d) => isPlainObject(d) && validItems.has(d.itemKey))
          .slice(0, 200)
          .map((d) => ({
            id: typeof d.id === 'string' ? d.id.slice(0, 32) : undefined,
            itemKey: d.itemKey,
            xRatio: toFiniteNumber(d.xRatio, 0.5, 0.05, 0.95),
            yRatio: toFiniteNumber(d.yRatio, 0.5, 0.05, 0.95),
            life: toFiniteNumber(d.life, 20, 0.1, 120),
            maxLife: toFiniteNumber(d.maxLife, 24, 1, 120),
            bob: toFiniteNumber(d.bob, 0, -1000, 1000)
          }))
      : [];

    const bears = Array.isArray(raw.bears)
      ? raw.bears
          .filter((b) => isPlainObject(b))
          .slice(0, 50)
          .map((b) => ({
            id: typeof b.id === 'string' ? b.id.slice(0, 32) : undefined,
            xRatio: toFiniteNumber(b.xRatio, 0.5, 0.05, 0.95),
            yRatio: toFiniteNumber(b.yRatio, 0.5, 0.05, 0.95),
            vx: toFiniteNumber(b.vx, 40, -500, 500),
            vy: toFiniteNumber(b.vy, 30, -500, 500),
            clicks: toFiniteInt(b.clicks, 0, 0, 10),
            maxClicks: toFiniteInt(b.maxClicks, 4, 1, 10),
            cageDecay: toFiniteNumber(b.cageDecay, 0, 0, 60),
            caged: Boolean(b.caged),
            life: toFiniteNumber(b.life, 15, 0.1, 120),
            facing: b.facing === -1 ? -1 : 1
          }))
      : [];

    const buildings = Array.isArray(raw.buildings)
      ? raw.buildings
          .filter((b) => isPlainObject(b) && validBuildings.has(b.id))
          .slice(0, 16)
          .map((b) => ({
            id: b.id,
            level: toFiniteInt(b.level, 0, 0, 10),
            busy: Boolean(b.busy),
            progress: toFiniteNumber(b.progress, 0, 0, 120),
            batchCount: toFiniteInt(b.batchCount, 1, 1, 20),
            activeOutput:
              b.activeOutput === 'SPAWN_SALMON' || validItems.has(b.activeOutput)
                ? b.activeOutput
                : undefined
          }))
      : [];

    return {
      version: 2,
      savedAt: toFiniteInt(raw.savedAt, Date.now(), 0, 9999999999999),
      mode,
      currentLevelNum,
      coins: toFiniteInt(raw.coins, 250, 0, 100000000),
      elapsedTime: toFiniteNumber(raw.elapsedTime, 0, 0, 864000),
      frenzyCharge: toFiniteNumber(raw.frenzyCharge, 35, 0, 100),
      frenzyActiveTimer: toFiniteNumber(raw.frenzyActiveTimer, 0, 0, 60),
      goldTargetTime: toFiniteNumber(raw.goldTargetTime, 150, 10, 99999),
      silverTargetTime: toFiniteNumber(raw.silverTargetTime, 220, 10, 99999),
      bearSpawnTimer: toFiniteNumber(raw.bearSpawnTimer, 15, 0, 600),
      bearInterval: toFiniteNumber(raw.bearInterval, 22, 2, 600),
      currentGoals,
      warehouse: sanitizeItemMap(raw.warehouse),
      harvestedTotals: sanitizeItemMap(raw.harvestedTotals),
      boat,
      heli,
      animals,
      drops,
      bears,
      buildings
    };
  }

  const exportsObj = {
    MAX_SAVE_STRING_LENGTH,
    escapeHtml,
    encodeSaveBundle,
    decodeSaveBundle,
    sanitizeProfile,
    sanitizeSession
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.LagoonSave = exportsObj;
  }
})(typeof window !== 'undefined' ? window : globalThis);
