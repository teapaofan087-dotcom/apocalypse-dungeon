(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  const CONST = {
    TILE_SIZE: 64,
    ROOM_COLS: 17,
    ROOM_ROWS: 11,
    CANVAS_W: 1088,
    CANVAS_H: 704,
    MINIMAP_W: 168,
    MINIMAP_H: 126,
    MIN_COL: 1,
    MAX_COL: 15,
    MIN_ROW: 1,
    MAX_ROW: 9,
    CENTER_COL: 8,
    CENTER_ROW: 5,
    DOORS: {
      N: { col: 8, row: 0, opp: 'S', dx: 0, dy: -1, spawnX: 8 * 64 + 32, spawnY: 9 * 64 + 14 },
      S: { col: 8, row: 10, opp: 'N', dx: 0, dy: 1, spawnX: 8 * 64 + 32, spawnY: 1 * 64 + 50 },
      W: { col: 0, row: 5, opp: 'E', dx: -1, dy: 0, spawnX: 15 * 64 + 14, spawnY: 5 * 64 + 32 },
      E: { col: 16, row: 5, opp: 'W', dx: 1, dy: 0, spawnX: 1 * 64 + 50, spawnY: 5 * 64 + 32 }
    },
    TILE: {
      FLOOR: 0,
      WALL: 1,
      ROCK: 2,
      PIT: 3,
      TOXIC: 4,
      LAVA: 5,
      SPIKE: 6
    },
    RARITY_LABEL: {
      common: '普通 COMMON',
      rare: '精良 RARE',
      epic: '史诗 EPIC',
      legendary: '传说 LEGENDARY',
      cursed: '灾厄 CURSED'
    },
    RARITY_COLOR: {
      common: '#cbd5e1',
      rare: '#38bdf8',
      epic: '#c084fc',
      legendary: '#fbbf24',
      cursed: '#fb7185'
    },
    POWER_TIERS: [
      { tier: 0, minScore: 0, name: '残火 · 凡躯', short: '凡躯', color: '#94a3b8', dmgMult: 1.0, fireRateMult: 1.0, extraProj: 0, pierce: 0, bounces: 0, critChance: 0, critMult: 0, bulletSize: 0, moveSpeed: 0 },
      { tier: 1, minScore: 3, name: '燃魂 · 觉醒', short: '觉醒', color: '#38bdf8', dmgMult: 1.12, fireRateMult: 1.06, extraProj: 0, pierce: 0, bounces: 0, critChance: 0.04, critMult: 0.08, bulletSize: 0.08, moveSpeed: 0.03 },
      { tier: 2, minScore: 7, name: '裂界 · 狂潮', short: '裂界', color: '#c084fc', dmgMult: 1.28, fireRateMult: 1.14, extraProj: 1, pierce: 1, bounces: 0, critChance: 0.09, critMult: 0.18, bulletSize: 0.15, moveSpeed: 0.06 },
      { tier: 3, minScore: 12, name: '湮灭 · 霸主', short: '湮灭', color: '#fbbf24', dmgMult: 1.48, fireRateMult: 1.24, extraProj: 1, pierce: 1, bounces: 1, critChance: 0.15, critMult: 0.30, bulletSize: 0.24, moveSpeed: 0.09 },
      { tier: 4, minScore: 18, name: '灾厄神格 · 终焉', short: '神格', color: '#fb7185', dmgMult: 1.75, fireRateMult: 1.35, extraProj: 2, pierce: 2, bounces: 1, critChance: 0.22, critMult: 0.48, bulletSize: 0.34, moveSpeed: 0.12 }
    ],
    DISPLAY_DAMAGE_SCALE: 3680,
    DIFFICULTIES: {
      normal: { id: 'normal', label: '标准', hpMult: 1.95, dmgMult: 1.0, armorDR: 0, singleHitCap: 0, bossHitCap: 0.14, speedMult: 1.16, bulletSpdMult: 1.22, skillCdMult: 0.78, eliteChanceBonus: 0.14, extraEnemies: 1, bossAggro: 1.28, shardMult: 1.0 },
      cataclysm: { id: 'cataclysm', label: '灾变', hpMult: 3.1, dmgMult: 1.4, armorDR: 0.10, singleHitCap: 0.55, bossHitCap: 0.12, speedMult: 1.28, bulletSpdMult: 1.36, skillCdMult: 0.64, eliteChanceBonus: 0.28, extraEnemies: 2, bossAggro: 1.45, shardMult: 1.6 },
      nightmare: { id: 'nightmare', label: '噩梦', hpMult: 4.9, dmgMult: 1.75, armorDR: 0.20, singleHitCap: 0.42, bossHitCap: 0.10, speedMult: 1.40, bulletSpdMult: 1.50, skillCdMult: 0.52, eliteChanceBonus: 0.44, extraEnemies: 2, bossAggro: 1.62, shardMult: 2.4 },
      hell: { id: 'hell', label: '炼狱', hpMult: 7.8, dmgMult: 2.0, armorDR: 0.30, singleHitCap: 0.32, bossHitCap: 0.085, speedMult: 1.52, bulletSpdMult: 1.66, skillCdMult: 0.42, eliteChanceBonus: 0.62, extraEnemies: 3, bossAggro: 1.82, shardMult: 3.4 },
      abyssal: { id: 'abyssal', label: '终末', hpMult: 12.5, dmgMult: 3.0, armorDR: 0.42, singleHitCap: 0.22, bossHitCap: 0.065, speedMult: 1.66, bulletSpdMult: 1.82, skillCdMult: 0.34, eliteChanceBonus: 0.82, extraEnemies: 3, bossAggro: 2.05, shardMult: 5.0 }
    }
  };

  CONST.ROOM_MIN_X = CONST.MIN_COL * CONST.TILE_SIZE;
  CONST.ROOM_MAX_X = (CONST.MAX_COL + 1) * CONST.TILE_SIZE;
  CONST.ROOM_MIN_Y = CONST.MIN_ROW * CONST.TILE_SIZE;
  CONST.ROOM_MAX_Y = (CONST.MAX_ROW + 1) * CONST.TILE_SIZE;
  CONST.CENTER_X = CONST.CANVAS_W / 2;
  CONST.CENTER_Y = CONST.CANVAS_H / 2;

  const SAVE_KEY = 'xly_apocalypse_dungeon_v1';
  const RUN_KEY = 'xly_apocalypse_run_v1';
  const SLOT_KEY = 'xly_apocalypse_active_slot';
  const MAX_SLOTS = 4;

  const ALL_CHAPTER_KEY_IDS = [
    'vault_pass', 'spore_filter', 'slag_core', 'observer_key',
    'cryo_override', 'omega_cipher', 'crimson_seal', 'chrono_escapement',
    'hydro_valve_key', 'isotope_matrix', 'abyss_scepter', 'liturgy_bell',
    'dawn_ember', 'astral_halo', 'paradox_lens', 'genesis_spark',
    'bazaar_token', 'vault_cipher', 'gladiator_crest', 'eclipse_sigil'
  ];

  function formatDisplayDamage(trueDmg, opts) {
    const o = opts || {};
    const raw = Math.max(1, Number(trueDmg) || 1);
    let scaled;
    if (raw < 3) {
      scaled = 10800 + raw * CONST.DISPLAY_DAMAGE_SCALE;
    } else if (raw <= 120) {
      scaled = raw * CONST.DISPLAY_DAMAGE_SCALE;
    } else {
      scaled = 120 * CONST.DISPLAY_DAMAGE_SCALE + Math.min(548000, (raw - 120) * 1450);
    }
    if (o.jitter) {
      scaled *= (0.975 + Math.random() * 0.05);
    }
    const val = Math.max(10000, Math.min(999999, Math.round(scaled)));
    return {
      value: val,
      text: val.toLocaleString('en-US')
    };
  }

  const DEFAULT_KEYBINDS = {
    up: 'w', down: 's', left: 'a', right: 'd',
    dodge: ' ', overdrive: 'q', secret: 'r', bomb: 'f',
    interact: 'e', weapon1: '1', weapon2: '2', route: 'm'
  };

  function defaultTouchLayout() {
    return {
      opacity: 0.85,
      landscape: null,
      portrait: null
    };
  }

  function sanitizeLayoutMap(map) {
    if (!map || typeof map !== 'object') return null;
    const out = {};
    let count = 0;
    Object.keys(map).forEach((k) => {
      const e = map[k];
      if (!e || typeof e !== 'object') return;
      const x = Number(e.x);
      const y = Number(e.y);
      const s = e.s === undefined ? 1 : Number(e.s);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const cx = Math.max(4, Math.min(96, x));
      const cy = Math.max(6, Math.min(94, y));
      const cs = Number.isFinite(s) ? Math.max(0.7, Math.min(1.45, s)) : 1;
      out[k] = {
        x: Math.round(cx * 10) / 10,
        y: Math.round(cy * 10) / 10,
        s: Math.round(cs * 100) / 100
      };
      count++;
    });
    return count > 0 ? out : null;
  }

  function mergeTouchLayout(raw) {
    const base = defaultTouchLayout();
    if (!raw || typeof raw !== 'object') return base;
    const op = Number(raw.opacity);
    base.opacity = Number.isFinite(op) ? Math.round(Math.max(0.3, Math.min(1.0, op)) * 100) / 100 : 0.85;
    base.landscape = sanitizeLayoutMap(raw.landscape);
    base.portrait = sanitizeLayoutMap(raw.portrait);
    return base;
  }

  function mergeKeybinds(raw) {
    const out = { ...DEFAULT_KEYBINDS };
    if (!raw || typeof raw !== 'object') return out;
    const forbidden = new Set(['escape', 'tab', 'meta', 'control', 'alt', '']);
    const used = new Set();
    Object.keys(DEFAULT_KEYBINDS).forEach((act) => {
      if (typeof raw[act] === 'string') {
        const k = raw[act].toLowerCase();
        if (!forbidden.has(k) && !used.has(k)) {
          out[act] = k;
          used.add(k);
        }
      }
    });
    // Ensure uniqueness across defaulted/merged values
    const seen = new Set();
    Object.keys(DEFAULT_KEYBINDS).forEach((act) => {
      if (seen.has(out[act])) {
        const fallback = DEFAULT_KEYBINDS[act];
        if (!seen.has(fallback)) out[act] = fallback;
      }
      seen.add(out[act]);
    });
    return out;
  }

  function sanitizeRenderQuality(v) {
    return (v === 'ultra' || v === 'high' || v === 'standard') ? v : 'ultra';
  }

  function formatKeyLabel(key) {
    const k = String(key || '').toLowerCase();
    if (k === ' ') return 'Space';
    if (k === 'shift') return 'Shift';
    if (k === 'arrowup') return '↑';
    if (k === 'arrowdown') return '↓';
    if (k === 'arrowleft') return '←';
    if (k === 'arrowright') return '→';
    if (k === 'enter') return 'Enter';
    if (k.length === 1) return k.toUpperCase();
    if (!k) return '—';
    return k.charAt(0).toUpperCase() + k.slice(1, 6);
  }

  function defaultCodex() {
    return {
      weapons: { pulse_pistol: 1, chainsaw_blade: 1 },
      relics: {},
      synergies: {},
      enemies: {},
      bosses: {},
      biomes: {},
      mutators: {}
    };
  }

  function defaultSaveData() {
    return {
      heroName: '末世行者',
      characterId: 'vanguard',
      shards: 0,
      upgrades: {
        vitality: 0,
        arsenal: 0,
        agility: 0,
        precision: 0,
        scavenger: 0,
        demolition: 0,
        entropy_core: 0,
        fortune: 0,
        fire_rate: 0,
        crit_power: 0,
        skill_haste: 0,
        vampiric_edge: 0,
        stash_slots: 0,
        key_mastery: 0
      },
      clearedBiomes: {},
      unlockedKeys: {},
      creatorUnlocked: false,
      redeemedCodes: {},
      heatLevel: 0,
      bestHeat: {},
      dailyBest: {},
      endlessBest: { floor: 0, kills: 0, characterId: 'vanguard', updatedAt: null },
      skills: {
        owned: { dragon_slash: 1 },
        equippedPrimary: 'dragon_slash',
        equippedSecret: null
      },
      stash: {
        weapons: [],
        relics: [],
        equippedWeapon: null,
        equippedRelics: []
      },
      weaponUpgrades: {},
      achievements: {},
      stats: {
        propsTriggered: 0,
        chestsOpened: 0,
        perfectDodges: 0,
        extractedItems: 0,
        forgeRolls: 0,
        weaponUpgradesDone: 0,
        nightmareClears: 0,
        hellClears: 0,
        abyssalClears: 0,
        dailyClears: 0,
        sRankClears: 0,
        maxHeatClear: 0
      },
      activeBlessing: null,
      bestRuns: {},
      codex: defaultCodex(),
      story: { seen: {} },
      tutorialDone: false,
      city: null,
      indie: null,
      lastSavedAt: null,
      totalKills: 0,
      totalRuns: 0,
      settings: {
        sfxVol: 0.7,
        bgmVol: 0.35,
        muted: false,
        difficulty: 'normal',
        touchMode: 'auto',
        autoAim: true,
        renderQuality: 'ultra',
        lightingEnabled: true,
        touchLayout: defaultTouchLayout(),
        keybinds: { ...DEFAULT_KEYBINDS }
      }
    };
  }

  const memorySlots = {};
  const runSlots = {};

  function normalizeSlot(slot) {
    const n = Math.floor(Number(slot) || 1);
    return Math.max(1, Math.min(MAX_SLOTS, n));
  }

  function saveKeyFor(slot) {
    const s = normalizeSlot(slot);
    return s === 1 ? SAVE_KEY : `${SAVE_KEY}_s${s}`;
  }

  function runKeyFor(slot) {
    const s = normalizeSlot(slot);
    return s === 1 ? RUN_KEY : `${RUN_KEY}_s${s}`;
  }

  function loadActiveSlot() {
    try {
      if (global.localStorage) {
        const raw = global.localStorage.getItem(SLOT_KEY);
        if (raw) return normalizeSlot(raw);
      }
    } catch (_) {
      // Ignore storage restrictions
    }
    return 1;
  }

  function persistActiveSlot(slot) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(SLOT_KEY, String(normalizeSlot(slot)));
      }
    } catch (_) {
      // Ignore storage restrictions
    }
  }

  let activeSlot = loadActiveSlot();

  function mergeCodex(raw) {
    const base = defaultCodex();
    if (!raw || typeof raw !== 'object') return base;
    Object.keys(base).forEach((k) => {
      if (raw[k] && typeof raw[k] === 'object') {
        base[k] = { ...base[k], ...raw[k] };
      }
    });
    return base;
  }

  function encodeUtf8Base64(str) {
    if (typeof global.btoa === 'function') {
      return global.btoa(unescape(encodeURIComponent(str)));
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(str, 'utf8').toString('base64');
    }
    throw new Error('Base64 encode unavailable');
  }

  function decodeUtf8Base64(b64) {
    if (typeof global.atob === 'function') {
      return decodeURIComponent(escape(global.atob(b64)));
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(b64, 'base64').toString('utf8');
    }
    throw new Error('Base64 decode unavailable');
  }

  function hydrateSaveObj(parsed) {
    const base = defaultSaveData();
    if (!parsed || typeof parsed !== 'object') return base;
    const validCharIds = ['vanguard', 'blade_saint', 'technomancer', 'juggernaut', 'phantom'];
    const charId = validCharIds.includes(parsed.characterId) ? parsed.characterId : 'vanguard';
    return {
      ...base,
      ...parsed,
      characterId: charId,
      upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
      clearedBiomes: { ...(parsed.clearedBiomes || {}) },
      unlockedKeys: { ...(parsed.unlockedKeys || {}) },
      creatorUnlocked: Boolean(parsed.creatorUnlocked),
      redeemedCodes: { ...(parsed.redeemedCodes || {}) },
      heatLevel: Math.max(0, Math.min(10, Number(parsed.heatLevel) || 0)),
      bestHeat: { ...(parsed.bestHeat || {}) },
      dailyBest: { ...(parsed.dailyBest || {}) },
      endlessBest: {
        floor: Math.max(0, Math.floor(Number(parsed.endlessBest && parsed.endlessBest.floor) || 0)),
        kills: Math.max(0, Math.floor(Number(parsed.endlessBest && parsed.endlessBest.kills) || 0)),
        characterId: (parsed.endlessBest && parsed.endlessBest.characterId) || 'vanguard',
        updatedAt: (parsed.endlessBest && parsed.endlessBest.updatedAt) || null
      },
      skills: {
        owned: { dragon_slash: 1, ...((parsed.skills && parsed.skills.owned) || {}) },
        equippedPrimary: (parsed.skills && parsed.skills.equippedPrimary) || 'dragon_slash',
        equippedSecret: (parsed.skills && parsed.skills.equippedSecret) || null
      },
      stash: {
        weapons: Array.isArray(parsed.stash && parsed.stash.weapons) ? parsed.stash.weapons.slice() : [],
        relics: Array.isArray(parsed.stash && parsed.stash.relics) ? parsed.stash.relics.slice() : [],
        equippedWeapon: (parsed.stash && parsed.stash.equippedWeapon) || null,
        equippedRelics: Array.isArray(parsed.stash && parsed.stash.equippedRelics) ? parsed.stash.equippedRelics.slice() : []
      },
      weaponUpgrades: (() => {
        const out = {};
        const raw = parsed.weaponUpgrades;
        if (raw && typeof raw === 'object') {
          Object.keys(raw).forEach((k) => {
            const lv = Math.max(0, Math.min(5, Math.floor(Number(raw[k]) || 0)));
            if (lv > 0) out[k] = lv;
          });
        }
        return out;
      })(),
      achievements: { ...(parsed.achievements || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
      activeBlessing: parsed.activeBlessing || null,
      bestRuns: { ...(parsed.bestRuns || {}) },
      codex: mergeCodex(parsed.codex),
      story: { seen: { ...((parsed.story && parsed.story.seen) || {}) } },
      tutorialDone: Boolean(parsed.tutorialDone),
      city: parsed.city ? (XLY.City && XLY.City.hydrateCityData ? XLY.City.hydrateCityData(parsed.city) : JSON.parse(JSON.stringify(parsed.city))) : null,
      indie: parsed.indie ? (XLY.Indie && XLY.Indie.hydrateIndieData ? XLY.Indie.hydrateIndieData(parsed.indie) : JSON.parse(JSON.stringify(parsed.indie))) : null,
      settings: {
        ...base.settings,
        ...(parsed.settings || {}),
        renderQuality: sanitizeRenderQuality(parsed.settings && parsed.settings.renderQuality),
        lightingEnabled: !(parsed.settings && parsed.settings.lightingEnabled === false),
        touchLayout: mergeTouchLayout(parsed.settings && parsed.settings.touchLayout),
        keybinds: mergeKeybinds(parsed.settings && parsed.settings.keybinds)
      }
    };
  }

  function readRawSave(slot) {
    const s = normalizeSlot(slot === undefined ? activeSlot : slot);
    const key = saveKeyFor(s);
    try {
      const storage = global.localStorage;
      if (storage) return storage.getItem(key);
    } catch (_) {
      // Ignore storage errors
    }
    return Object.prototype.hasOwnProperty.call(memorySlots, s) ? memorySlots[s] : null;
  }

  function loadSave(slot) {
    const base = defaultSaveData();
    try {
      const raw = readRawSave(slot);
      if (!raw) return base;
      return hydrateSaveObj(JSON.parse(raw));
    } catch (_) {
      return base;
    }
  }

  function persistSave(data, slot) {
    const s = normalizeSlot(slot === undefined ? activeSlot : slot);
    const key = saveKeyFor(s);
    try {
      const serialized = JSON.stringify(data);
      memorySlots[s] = serialized;
      if (global.localStorage) {
        global.localStorage.setItem(key, serialized);
      }
    } catch (_) {
      // Ignore storage quota or sandbox restrictions
    }
  }

  function serializeFloor(floor) {
    if (!floor || !floor.rooms) return null;
    const roomsCopy = {};
    Object.keys(floor.rooms).forEach((k) => {
      const r = floor.rooms[k];
      roomsCopy[k] = {
        ...r,
        bullets: [],
        enemies: r.cleared ? [] : []
      };
    });
    return {
      biomeId: floor.biomeId,
      nodeType: floor.nodeType,
      depth: floor.depth,
      mutator: floor.mutator || null,
      mysteryKind: floor.mysteryKind || null,
      currentKey: floor.currentKey,
      exitRoomKey: floor.exitRoomKey,
      rooms: roomsCopy
    };
  }

  function sanitizeHeroName(name) {
    if (typeof name !== 'string') return '末世行者';
    const trimmed = name.trim().slice(0, 12);
    return trimmed || '末世行者';
  }

  const Save = {
    DEFAULT_KEYBINDS,
    MAX_SLOTS,
    KEY: SAVE_KEY,
    RUN_KEY,
    load: loadSave,
    persist: persistSave,
    defaultData: defaultSaveData,
    data: loadSave(),
    getActiveSlot() {
      return activeSlot;
    },
    getSlotSummary(slot) {
      const s = normalizeSlot(slot);
      const raw = readRawSave(s);
      const hasRun = Boolean(this.loadActiveRun(s));
      if (!raw) {
        return {
          slot: s,
          active: s === activeSlot,
          exists: false,
          heroName: '空存档',
          shards: 0,
          clearedCount: 0,
          hasActiveRun: hasRun,
          lastSavedAt: null,
          creatorUnlocked: false
        };
      }
      try {
        const d = hydrateSaveObj(JSON.parse(raw));
        return {
          slot: s,
          active: s === activeSlot,
          exists: true,
          heroName: sanitizeHeroName(d.heroName),
          shards: Number(d.shards) || 0,
          clearedCount: Object.keys(d.clearedBiomes || {}).filter((k) => (d.clearedBiomes[k] || 0) > 0).length,
          hasActiveRun: hasRun,
          lastSavedAt: d.lastSavedAt || null,
          creatorUnlocked: Boolean(d.creatorUnlocked)
        };
      } catch (_) {
        return { slot: s, active: s === activeSlot, exists: false, heroName: '损坏存档', shards: 0, clearedCount: 0, hasActiveRun: false, lastSavedAt: null, creatorUnlocked: false };
      }
    },
    listSlots() {
      const arr = [];
      for (let s = 1; s <= MAX_SLOTS; s++) arr.push(this.getSlotSummary(s));
      return arr;
    },
    switchSlot(slot) {
      const target = normalizeSlot(slot);
      if (target !== activeSlot) {
        persistSave(this.data, activeSlot);
        activeSlot = target;
        persistActiveSlot(activeSlot);
      }
      this.data = loadSave(activeSlot);
      return { ok: true, slot: activeSlot, data: this.data };
    },
    copySlot(fromSlot, toSlot) {
      const src = normalizeSlot(fromSlot);
      const dst = normalizeSlot(toSlot);
      if (src === dst) return { ok: false, error: '不能复制到同一槽位' };
      const srcData = src === activeSlot ? this.data : loadSave(src);
      const copyObj = hydrateSaveObj(JSON.parse(JSON.stringify(srcData)));
      copyObj.lastSavedAt = Date.now();
      persistSave(copyObj, dst);
      const srcRunRaw = (() => {
        try {
          if (global.localStorage) return global.localStorage.getItem(runKeyFor(src));
        } catch (_) {}
        return Object.prototype.hasOwnProperty.call(runSlots, src) ? runSlots[src] : null;
      })();
      if (srcRunRaw) {
        runSlots[dst] = srcRunRaw;
        try {
          if (global.localStorage) global.localStorage.setItem(runKeyFor(dst), srcRunRaw);
        } catch (_) {}
      } else {
        this.clearActiveRun(dst);
      }
      if (dst === activeSlot) this.data = loadSave(dst);
      return { ok: true, from: src, to: dst };
    },
    deleteSlot(slot) {
      const s = normalizeSlot(slot);
      delete memorySlots[s];
      try {
        if (global.localStorage) global.localStorage.removeItem(saveKeyFor(s));
      } catch (_) {}
      this.clearActiveRun(s);
      if (s === activeSlot) {
        this.data = defaultSaveData();
        persistSave(this.data, activeSlot);
      }
      return { ok: true, slot: s };
    },
    redeemCode(rawCode) {
      const code = String(rawCode || '').trim().toUpperCase();
      if (!code) return { ok: false, error: '请输入兑换码。' };
      const allKeys = (XLY.CHAPTER_KEYS && Object.keys(XLY.CHAPTER_KEYS).length > 0)
        ? Object.keys(XLY.CHAPTER_KEYS)
        : ALL_CHAPTER_KEY_IDS;
      const grantAllChapters = () => {
        this.data.creatorUnlocked = true;
        if (!this.data.unlockedKeys || typeof this.data.unlockedKeys !== 'object') this.data.unlockedKeys = {};
        allKeys.forEach((kid) => { this.data.unlockedKeys[kid] = true; });
      };
      const grantCreatorMaxArsenal = (data) => {
        grantAllChapters();
        if (!data.codex) data.codex = defaultCodex();
        if (!data.codex.weapons) data.codex.weapons = {};
        if (!data.codex.relics) data.codex.relics = {};
        if (!data.stash) data.stash = { weapons: [], relics: [], equippedWeapon: null, equippedRelics: [] };
        if (!Array.isArray(data.stash.weapons)) data.stash.weapons = [];
        if (!Array.isArray(data.stash.relics)) data.stash.relics = [];
        if (!data.weaponUpgrades || typeof data.weaponUpgrades !== 'object') data.weaponUpgrades = {};
        if (XLY.WEAPONS) {
          Object.keys(XLY.WEAPONS).forEach((wid) => {
            data.codex.weapons[wid] = Math.max(1, Number(data.codex.weapons[wid]) || 0);
            if (!data.stash.weapons.includes(wid)) data.stash.weapons.push(wid);
            data.weaponUpgrades[wid] = 5;
          });
        }
        if (XLY.RELICS) {
          Object.keys(XLY.RELICS).forEach((rid) => {
            data.codex.relics[rid] = Math.max(1, Number(data.codex.relics[rid]) || 0);
            if (!data.stash.relics.includes(rid)) data.stash.relics.push(rid);
          });
        }
        if (!data.skills) data.skills = { owned: { dragon_slash: 5 }, equippedPrimary: 'dragon_slash', equippedSecret: null };
        if (!data.skills.owned) data.skills.owned = {};
        if (XLY.SKILLS) {
          Object.keys(XLY.SKILLS).forEach((sid) => { data.skills.owned[sid] = 5; });
        }
        if (!data.upgrades || typeof data.upgrades !== 'object') data.upgrades = {};
        if (Array.isArray(XLY.META_UPGRADES)) {
          XLY.META_UPGRADES.forEach((u) => { data.upgrades[u.id] = u.maxRank || u.maxLevel || 5; });
        }
      };
      if (!this.data.redeemedCodes || typeof this.data.redeemedCodes !== 'object') {
        this.data.redeemedCodes = {};
      }
      if (code === 'CREATOR-ALL' || code === 'DEV-ALL' || code === 'MAKER-ALL') {
        grantCreatorMaxArsenal(this.data);
        this.data.redeemedCodes['CREATOR-ALL'] = Date.now();
        persistSave(this.data, activeSlot);
        return {
          ok: true,
          code: 'CREATOR-ALL',
          title: '制作者全满级权限已激活',
          message: '已解锁全部主线/支线章节与功能区域、全 34 把武器 Lv.5 满改、全技能 Lv.5 满级与全 14 项强化满级！'
        };
      }
      if (code === 'CREATOR-GOD' || code === 'DEV-GOD') {
        grantCreatorMaxArsenal(this.data);
        this.data.shards = Math.max(Number(this.data.shards) || 0, 99999);
        if (XLY.City && XLY.City.ensureCity) {
          const res = XLY.City.ensureCity(this.data).resources;
          res.wood = Math.max(res.wood || 0, 9999);
          res.alloy = Math.max(res.alloy || 0, 9999);
          res.crystal = Math.max(res.crystal || 0, 9999);
          res.faith = Math.max(res.faith || 0, 9999);
        }
        if (XLY.Indie && XLY.Indie.ensureIndie) {
          const ind = XLY.Indie.ensureIndie(this.data);
          ind.ingredients = Math.max(ind.ingredients || 0, 99);
        }
        if (!this.data.codex) this.data.codex = defaultCodex();
        const markAll = (cat, obj) => {
          if (!obj) return;
          if (!this.data.codex[cat]) this.data.codex[cat] = {};
          const keys = Array.isArray(obj) ? obj : Object.keys(obj);
          keys.forEach((k) => { this.data.codex[cat][k] = Math.max(1, Number(this.data.codex[cat][k]) || 0); });
        };
        markAll('synergies', XLY.SYNERGIES ? XLY.SYNERGIES.map((s) => s.id) : null);
        markAll('enemies', XLY.ENEMIES);
        markAll('bosses', XLY.BOSSES);
        markAll('biomes', XLY.ALL_BIOME_ORDER || XLY.BIOME_ORDER);
        markAll('mutators', XLY.MUTATORS);
        this.data.redeemedCodes['CREATOR-GOD'] = Date.now();
        persistSave(this.data, activeSlot);
        return {
          ok: true,
          code: 'CREATOR-GOD',
          title: '制作者神级测试包已激活',
          message: '已解锁全章节/全功能、全武器 Lv.5、全技能 Lv.5、全强化满级、完整图鉴与海量资源（99999 碎片）！'
        };
      }
      return { ok: false, error: '无效的兑换码，请检查拼写后重试。' };
    },
    getTouchLayoutRaw(orientation) {
      const ori = orientation === 'portrait' ? 'portrait' : 'landscape';
      if (!this.data.settings) this.data.settings = defaultSaveData().settings;
      const tl = mergeTouchLayout(this.data.settings.touchLayout);
      return { layout: tl[ori] ? { ...tl[ori] } : null, opacity: tl.opacity };
    },
    setTouchLayout(orientation, layoutMap, opacity) {
      const ori = orientation === 'portrait' ? 'portrait' : 'landscape';
      if (!this.data.settings) this.data.settings = defaultSaveData().settings;
      const tl = mergeTouchLayout(this.data.settings.touchLayout);
      const cleanMap = sanitizeLayoutMap(layoutMap);
      tl[ori] = cleanMap;
      if (opacity !== undefined) {
        const op = Number(opacity);
        tl.opacity = Number.isFinite(op) ? Math.round(Math.max(0.3, Math.min(1.0, op)) * 100) / 100 : tl.opacity;
      }
      this.data.settings.touchLayout = tl;
      persistSave(this.data);
      return { layout: tl[ori], opacity: tl.opacity };
    },
    resetTouchLayout(orientation) {
      const ori = orientation === 'portrait' ? 'portrait' : 'landscape';
      if (!this.data.settings) this.data.settings = defaultSaveData().settings;
      const tl = mergeTouchLayout(this.data.settings.touchLayout);
      tl[ori] = null;
      tl.opacity = 0.85;
      this.data.settings.touchLayout = tl;
      persistSave(this.data);
      return { layout: null, opacity: tl.opacity };
    },
    getKeybinds() {
      const raw = this.data && this.data.settings && this.data.settings.keybinds;
      return mergeKeybinds(raw);
    },
    setKeybind(action, rawKey) {
      if (!(action in DEFAULT_KEYBINDS)) return { ok: false, error: '无效的按键动作' };
      const key = String(rawKey || '').toLowerCase();
      const forbidden = new Set(['escape', 'tab', 'meta', 'control', 'alt', '']);
      if (forbidden.has(key)) return { ok: false, error: '该按键不可绑定' };
      if (!this.data.settings) this.data.settings = defaultSaveData().settings;
      const kb = this.getKeybinds();
      const prev = kb[action];
      let swappedWith = null;
      if (prev !== key) {
        Object.keys(kb).forEach((other) => {
          if (other !== action && kb[other] === key) {
            kb[other] = prev;
            swappedWith = other;
          }
        });
        kb[action] = key;
      }
      this.data.settings.keybinds = kb;
      persistSave(this.data);
      return { ok: true, keybinds: kb, swappedWith };
    },
    resetKeybinds() {
      if (!this.data.settings) this.data.settings = defaultSaveData().settings;
      this.data.settings.keybinds = { ...DEFAULT_KEYBINDS };
      persistSave(this.data);
      return { ...DEFAULT_KEYBINDS };
    },
    formatKeyLabel,
    setRenderQuality(q) {
      const clean = sanitizeRenderQuality(q);
      if (!this.data.settings) this.data.settings = defaultSaveData().settings;
      this.data.settings.renderQuality = clean;
      persistSave(this.data);
      return clean;
    },
    setLightingEnabled(enabled) {
      if (!this.data.settings) this.data.settings = defaultSaveData().settings;
      const val = Boolean(enabled);
      this.data.settings.lightingEnabled = val;
      persistSave(this.data);
      return val;
    },
    getHeroName() {
      return sanitizeHeroName(this.data && this.data.heroName);
    },
    setHeroName(name) {
      const clean = sanitizeHeroName(name);
      this.data.heroName = clean;
      persistSave(this.data);
      return clean;
    },
    getCharacterId() {
      const cid = this.data && this.data.characterId;
      if (XLY.CHARACTERS && XLY.CHARACTERS[cid]) return cid;
      return cid || 'vanguard';
    },
    setCharacter(charId) {
      const chars = XLY.CHARACTERS || {};
      if (!chars[charId]) return { ok: false, error: '无效角色' };
      const def = chars[charId];
      this.data.characterId = charId;
      if (!this.data.skills) this.data.skills = { owned: { dragon_slash: 1 }, equippedPrimary: 'dragon_slash', equippedSecret: null };
      if (!this.data.skills.owned) this.data.skills.owned = { dragon_slash: 1 };
      if (def.primarySkill) {
        this.data.skills.owned[def.primarySkill] = Math.max(1, Number(this.data.skills.owned[def.primarySkill]) || 0);
        this.data.skills.equippedPrimary = def.primarySkill;
      }
      if (def.secretSkill) {
        this.data.skills.owned[def.secretSkill] = Math.max(1, Number(this.data.skills.owned[def.secretSkill]) || 0);
        this.data.skills.equippedSecret = def.secretSkill;
      }
      persistSave(this.data, activeSlot);
      return { ok: true, characterId: charId, character: def };
    },
    setHeatLevel(lv) {
      const clamped = Math.max(0, Math.min(10, Math.floor(Number(lv) || 0)));
      this.data.heatLevel = clamped;
      persistSave(this.data);
      return clamped;
    },
    recordEndlessProgress(floorNum, kills, charId) {
      const fl = Math.max(1, Math.floor(Number(floorNum) || 1));
      const kl = Math.max(0, Math.floor(Number(kills) || 0));
      if (!this.data.endlessBest || typeof this.data.endlessBest !== 'object') {
        this.data.endlessBest = { floor: 0, kills: 0, characterId: 'vanguard', updatedAt: null };
      }
      const prev = this.data.endlessBest;
      const isNewRecord = fl > (prev.floor || 0) || (fl === (prev.floor || 0) && kl > (prev.kills || 0));
      if (isNewRecord) {
        this.data.endlessBest = {
          floor: fl,
          kills: kl,
          characterId: charId || this.getCharacterId(),
          updatedAt: Date.now()
        };
        persistSave(this.data, activeSlot);
      }
      return { isNewRecord, best: this.data.endlessBest };
    },
    recordCodex(category, id, inc) {
      if (!category || !id) return;
      if (!this.data.codex) this.data.codex = defaultCodex();
      if (!this.data.codex[category]) this.data.codex[category] = {};
      const amount = typeof inc === 'number' ? inc : 1;
      const cur = Number(this.data.codex[category][id]) || 0;
      if (amount === 0 && cur > 0) return;
      this.data.codex[category][id] = amount === 0 ? Math.max(1, cur) : cur + amount;
      persistSave(this.data);
    },
    hasSeenStory(sceneId) {
      if (!sceneId) return false;
      return Boolean(this.data && this.data.story && this.data.story.seen && this.data.story.seen[sceneId]);
    },
    markStorySeen(sceneId) {
      if (!sceneId) return;
      if (!this.data.story || typeof this.data.story !== 'object') this.data.story = { seen: {} };
      if (!this.data.story.seen || typeof this.data.story.seen !== 'object') this.data.story.seen = {};
      this.data.story.seen[sceneId] = true;
      persistSave(this.data);
    },
    addStat(key, inc) {
      if (!key) return;
      if (!this.data.stats || typeof this.data.stats !== 'object') this.data.stats = {};
      this.data.stats[key] = (Number(this.data.stats[key]) || 0) + (typeof inc === 'number' ? inc : 1);
      persistSave(this.data);
    },
    grantKey(keyId) {
      if (!keyId) return false;
      if (!this.data.unlockedKeys) this.data.unlockedKeys = {};
      const isNew = !this.data.unlockedKeys[keyId];
      this.data.unlockedKeys[keyId] = true;
      persistSave(this.data);
      return isNew;
    },
    extractToStash(kind, itemId) {
      if (!itemId) return { ok: false, alreadyOwned: false };
      if (!this.data.stash) this.data.stash = { weapons: [], relics: [], equippedWeapon: null, equippedRelics: [] };
      const listKey = kind === 'weapon' ? 'weapons' : 'relics';
      if (!Array.isArray(this.data.stash[listKey])) this.data.stash[listKey] = [];
      const alreadyOwned = this.data.stash[listKey].includes(itemId);
      if (!alreadyOwned) {
        this.data.stash[listKey].push(itemId);
        this.addStat('extractedItems', 1);
        persistSave(this.data);
      }
      return { ok: true, alreadyOwned };
    },
    toggleStashEquip(kind, itemId) {
      if (!this.data.stash) this.data.stash = { weapons: [], relics: [], equippedWeapon: null, equippedRelics: [] };
      const st = this.data.stash;
      if (kind === 'weapon') {
        if (!st.weapons.includes(itemId)) return false;
        st.equippedWeapon = st.equippedWeapon === itemId ? null : itemId;
        persistSave(this.data);
        return true;
      }
      if (!st.relics.includes(itemId)) return false;
      if (!Array.isArray(st.equippedRelics)) st.equippedRelics = [];
      const idx = st.equippedRelics.indexOf(itemId);
      if (idx >= 0) {
        st.equippedRelics.splice(idx, 1);
        persistSave(this.data);
        return true;
      }
      const maxSlots = 1 + ((this.data.upgrades && this.data.upgrades.stash_slots) || 0);
      if (st.equippedRelics.length >= maxSlots) {
        st.equippedRelics.shift();
      }
      st.equippedRelics.push(itemId);
      persistSave(this.data);
      return true;
    },
    buyOrUpgradeSkill(skillId) {
      const sk = XLY.SKILLS && XLY.SKILLS[skillId];
      if (!sk) return { ok: false, error: '技能不存在' };
      if (!this.data.skills) this.data.skills = { owned: { dragon_slash: 1 }, equippedPrimary: 'dragon_slash', equippedSecret: null };
      if (!this.data.skills.owned) this.data.skills.owned = { dragon_slash: 1 };
      const curLv = Number(this.data.skills.owned[skillId]) || 0;
      if (curLv === 0) {
        const cost = sk.cost || 0;
        if ((this.data.shards || 0) < cost) return { ok: false, error: `碎片不足（需要 ✦ ${cost}）` };
        this.data.shards -= cost;
        this.data.skills.owned[skillId] = 1;
        if (sk.slot === 'secret' && !this.data.skills.equippedSecret) {
          this.data.skills.equippedSecret = skillId;
        }
        persistSave(this.data);
        return { ok: true, level: 1, bought: true };
      }
      if (curLv >= 5) return { ok: false, error: '技能已满级' };
      const stats = XLY.Progression ? XLY.Progression.getSkillStats(skillId, curLv) : { upgradeCost: 30 + curLv * 25 };
      if ((this.data.shards || 0) < stats.upgradeCost) return { ok: false, error: `碎片不足（需要 ✦ ${stats.upgradeCost}）` };
      this.data.shards -= stats.upgradeCost;
      this.data.skills.owned[skillId] = curLv + 1;
      persistSave(this.data);
      return { ok: true, level: curLv + 1, bought: false };
    },
    equipSkill(skillId) {
      const sk = XLY.SKILLS && XLY.SKILLS[skillId];
      if (!sk || !this.data.skills || !this.data.skills.owned || !(this.data.skills.owned[skillId] > 0)) return false;
      if (sk.slot === 'primary') this.data.skills.equippedPrimary = skillId;
      else this.data.skills.equippedSecret = skillId;
      persistSave(this.data);
      return true;
    },
    saveActiveRun(state) {
      if (!state || !state.player || (!state.route && !state.isEndless)) return false;
      const p = state.player;
      const snap = {
        version: 1,
        savedAt: Date.now(),
        biomeId: state.biomeId,
        difficulty: state.difficulty || 'normal',
        heatLevel: Math.max(0, Math.min(10, Number(state.heatLevel) || 0)),
        isDaily: Boolean(state.isDaily),
        isEndless: Boolean(state.isEndless),
        endlessFloor: Math.max(1, Math.floor(Number(state.endlessFloor) || 1)),
        endless: state.endless ? {
          wave: Math.max(1, Math.floor(Number(state.endless.wave) || 1)),
          level: Math.max(1, Math.floor(Number(state.endless.level) || 1)),
          xp: Math.max(0, Number(state.endless.xp) || 0),
          xpToNext: Math.max(10, Number(state.endless.xpToNext) || 22),
          totalTime: Math.max(0, Number(state.endless.totalTime) || 0),
          biomeCycleIdx: Math.max(0, Math.floor(Number(state.endless.biomeCycleIdx) || 0))
        } : null,
        dailyDateKey: state.dailyDateKey || null,
        dailySeed: state.dailySeed || null,
        dailyMutator: state.dailyMutator || null,
        kills: state.kills || 0,
        mode: state.isEndless ? 'playing' : (state.mode === 'playing' || state.mode === 'pause' || state.mode === 'route_preview' ? 'playing' : 'route'),
        route: state.route || null,
        floor: serializeFloor(state.floor),
        player: {
          characterId: p.characterId || this.getCharacterId(),
          x: p.x,
          y: p.y,
          hp: p.hp,
          maxHp: p.maxHp,
          shield: p.shield,
          coins: p.coins,
          bombs: p.bombs,
          keys: p.keys,
          runShards: p.runShards,
          entropy: p.entropy,
          activeWeaponIdx: p.activeWeaponIdx || 0,
          weaponIds: (p.weapons || []).map((w) => w.id),
          weaponRefines: (p.weapons || []).map((w) => Math.max(0, Math.min(3, Math.floor((w && w.runRefine) || 0)))),
          relics: (p.relics || []).slice(),
          runDamageBonus: p.runDamageBonus || 0,
          phoenixUsed: Boolean(p.phoenixUsed)
        }
      };
      try {
        const serialized = JSON.stringify(snap);
        runSlots[activeSlot] = serialized;
        if (global.localStorage) {
          global.localStorage.setItem(runKeyFor(activeSlot), serialized);
        }
        this.data.lastSavedAt = snap.savedAt;
        persistSave(this.data, activeSlot);
        return true;
      } catch (_) {
        return false;
      }
    },
    loadActiveRun(slot) {
      const s = normalizeSlot(slot === undefined ? activeSlot : slot);
      try {
        const storage = global.localStorage;
        const raw = storage ? storage.getItem(runKeyFor(s)) : (Object.prototype.hasOwnProperty.call(runSlots, s) ? runSlots[s] : null);
        if (!raw) return null;
        const snap = JSON.parse(raw);
        if (!snap || !snap.biomeId || !snap.player) return null;
        if (!snap.isEndless && (!snap.route || !Array.isArray(snap.route.layers) || snap.route.layers.length === 0)) return null;
        return snap;
      } catch (_) {
        return null;
      }
    },
    clearActiveRun(slot) {
      const s = normalizeSlot(slot === undefined ? activeSlot : slot);
      delete runSlots[s];
      try {
        if (global.localStorage) {
          global.localStorage.removeItem(runKeyFor(s));
        }
      } catch (_) {
        // Ignore storage restrictions
      }
    },
    exportCode() {
      const payload = {
        v: 1,
        meta: this.data,
        run: this.loadActiveRun()
      };
      return 'XLY1:' + encodeUtf8Base64(JSON.stringify(payload));
    },
    importCode(code) {
      if (typeof code !== 'string') return { ok: false, error: '存档码格式无效' };
      const trimmed = code.trim();
      if (!trimmed.startsWith('XLY1:')) {
        return { ok: false, error: '存档码必须以 XLY1: 开头' };
      }
      try {
        const jsonStr = decodeUtf8Base64(trimmed.slice(5));
        const parsed = JSON.parse(jsonStr);
        if (!parsed || !parsed.meta || typeof parsed.meta !== 'object') {
          return { ok: false, error: '存档内容缺失或已损坏' };
        }
        this.data = hydrateSaveObj(parsed.meta);
        persistSave(this.data, activeSlot);
        if (parsed.run && parsed.run.biomeId && parsed.run.route && parsed.run.player) {
          const runStr = JSON.stringify(parsed.run);
          runSlots[activeSlot] = runStr;
          if (global.localStorage) global.localStorage.setItem(runKeyFor(activeSlot), runStr);
        } else {
          this.clearActiveRun(activeSlot);
        }
        return { ok: true, hasRun: Boolean(parsed.run) };
      } catch (_) {
        return { ok: false, error: '存档码解析失败，请检查是否复制完整' };
      }
    },
    reset() {
      this.data = defaultSaveData();
      this.clearActiveRun(activeSlot);
      persistSave(this.data, activeSlot);
      return this.data;
    }
  };

  XLY.CONST = CONST;
  XLY.Save = Save;
  XLY.formatDisplayDamage = formatDisplayDamage;
})(globalThis);
