(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  const GRID_COLS = 6;
  const GRID_ROWS = 3;
  const PLOT_COUNT = GRID_COLS * GRID_ROWS; // 18 buildable slots
  const CITADEL_BOUNDS = { minX: 168, maxX: 904, minY: 168, maxY: 576 };
  const BUILDING_RADIUS = 36;
  const BUILDING_MIN_DIST = 78;
  const CITADEL_FIXTURES = [
    { id: 'west_gate', x: 96, y: 352, r: 86, label: '西门通道' },
    { id: 'ritual_altar', x: 544, y: 108, r: 76, label: '仪式圣坛' },
    { id: 'harvest_crate', x: 970, y: 242, r: 72, label: '丰收仓' },
    { id: 'expedition_gate', x: 970, y: 472, r: 72, label: '远征哨岗' },
    { id: 'blueprint_board', x: 130, y: 176, r: 72, label: '建造工坊' }
  ];

  function defaultPosForPlot(i) {
    const idx = Math.max(0, Math.min(PLOT_COUNT - 1, Math.floor(Number(i) || 0)));
    if (idx === 2) return { x: 544, y: 248 };
    const cols = [235, 355, 475, 615, 735, 855];
    const rows = [232, 368, 504];
    const col = idx % 6;
    const row = Math.floor(idx / 6);
    return { x: cols[col], y: rows[row] };
  }

  const BUILDINGS = {
    lumber_mill: {
      id: 'lumber_mill',
      name: '废土锯木厂',
      icon: '🪵',
      cat: 'prod',
      maxLevel: 3,
      color: '#d97706',
      desc: '自动加工废土木材，并使地牢木材掉落每级 +20%。',
      cost: { wood: 18, alloy: 6, crystal: 0 },
      prodPerCycle: { wood: 14, alloy: 0, crystal: 0, faith: 0 },
      prosperity: 12,
      combatDesc: '地牢木材掉落 +20%/级'
    },
    alloy_foundry: {
      id: 'alloy_foundry',
      name: '合金冶炼炉',
      icon: '⛏',
      cat: 'prod',
      maxLevel: 3,
      color: '#fb923c',
      desc: '熔炼精炼合金，并强化近战斩击与炸弹伤害（+12%/级）。',
      cost: { wood: 24, alloy: 10, crystal: 0 },
      prodPerCycle: { wood: 0, alloy: 10, crystal: 0, faith: 0 },
      prosperity: 16,
      combatDesc: '斩击与炸弹伤害 +12%/级'
    },
    fusion_reactor: {
      id: 'fusion_reactor',
      name: '聚变反应堆',
      icon: '⚡',
      cat: 'prod',
      maxLevel: 3,
      color: '#38bdf8',
      desc: '提炼高能聚变晶核，并提升地牢熵能充能速度（+12%/级）。',
      cost: { wood: 26, alloy: 20, crystal: 6 },
      prodPerCycle: { wood: 0, alloy: 0, crystal: 6, faith: 2 },
      prosperity: 24,
      combatDesc: '熵能获取 +12%/级'
    },
    hydro_farm: {
      id: 'hydro_farm',
      name: '温室水培舱',
      icon: '🌾',
      cat: 'prod',
      maxLevel: 3,
      color: '#34d399',
      desc: '稳定供应聚落口粮，维持幸存者士气并额外产出信念；2级起增加生命上限。',
      cost: { wood: 20, alloy: 8, crystal: 2 },
      prodPerCycle: { wood: 4, alloy: 0, crystal: 0, faith: 8 },
      prosperity: 15,
      combatDesc: 'Lv.2+ 最大生命 +2'
    },
    citadel_altar: {
      id: 'citadel_altar',
      name: '聚落圣坛',
      icon: '🏛',
      cat: 'combat',
      maxLevel: 3,
      color: '#c084fc',
      desc: '凝聚聚落信念并解锁「末世仪式」；每级永久提升全伤害 +7%。',
      cost: { wood: 22, alloy: 14, crystal: 6 },
      prodPerCycle: { wood: 0, alloy: 0, crystal: 0, faith: 12 },
      prosperity: 26,
      combatDesc: '全伤害 +7%/级 · 解锁仪式'
    },
    war_armory: {
      id: 'war_armory',
      name: '战术兵工厂',
      icon: '⚔',
      cat: 'combat',
      maxLevel: 3,
      color: '#f43f5e',
      desc: '精校枪械与弹药：每级攻击 +9%、暴击率 +4%；满级额外开局 +2 护盾。',
      cost: { wood: 28, alloy: 22, crystal: 6 },
      prodPerCycle: { wood: 0, alloy: 3, crystal: 0, faith: 0 },
      prosperity: 24,
      combatDesc: '攻击 +9% · 暴击 +4%/级'
    },
    med_bay: {
      id: 'med_bay',
      name: '基因医疗站',
      icon: '🧪',
      cat: 'combat',
      maxLevel: 3,
      color: '#10b981',
      desc: '强化体魄与战后修复：每级开局最大生命 +2，击杀回血概率 +2%。',
      cost: { wood: 22, alloy: 16, crystal: 5 },
      prodPerCycle: { wood: 0, alloy: 0, crystal: 0, faith: 4 },
      prosperity: 20,
      combatDesc: '生命上限 +2 · 击杀回血 +2%/级'
    },
    relic_observatory: {
      id: 'relic_observatory',
      name: '遗物星象台',
      icon: '🔮',
      cat: 'combat',
      maxLevel: 3,
      color: '#a855f7',
      desc: '观测高维裂隙：每级暴击倍率 +0.16x，并提高局内三选一祝福的史诗/传说概率与重抽次数。',
      cost: { wood: 24, alloy: 18, crystal: 12 },
      prodPerCycle: { wood: 0, alloy: 0, crystal: 2, faith: 6 },
      prosperity: 28,
      combatDesc: '暴击倍率 +0.16x · 祝福重抽+1'
    },
    shelter_dorm: {
      id: 'shelter_dorm',
      name: '幸存者营舍',
      icon: '🏠',
      cat: 'folk',
      maxLevel: 3,
      color: '#fbbf24',
      desc: '为废土流浪者提供温暖居所：每级提升幸存者上限 +2，并略微加快搜刮收益。',
      cost: { wood: 20, alloy: 8, crystal: 0 },
      prodPerCycle: { wood: 0, alloy: 0, crystal: 0, faith: 4 },
      prosperity: 14,
      combatDesc: '聚落人口上限 +2/级'
    },
    scout_tower: {
      id: 'scout_tower',
      name: '荒原侦察塔',
      icon: '🧭',
      cat: 'folk',
      maxLevel: 3,
      color: '#06b6d4',
      desc: '扩展荒原视野：幸存者远征收益每级 +35%，并提升局内金币获取 +10%/级。',
      cost: { wood: 26, alloy: 14, crystal: 4 },
      prodPerCycle: { wood: 4, alloy: 3, crystal: 0, faith: 0 },
      prosperity: 18,
      combatDesc: '远征战利品 +35% · 金币 +10%/级'
    },
    bonfire_plaza: {
      id: 'bonfire_plaza',
      name: '末世篝火广场',
      icon: '🔥',
      cat: 'folk',
      maxLevel: 3,
      color: '#f97316',
      desc: '燃起不灭聚落篝火：每级移速 +4%、开局金币 +15，大幅提升幸存者忠诚度。',
      cost: { wood: 22, alloy: 10, crystal: 3 },
      prodPerCycle: { wood: 0, alloy: 0, crystal: 0, faith: 10 },
      prosperity: 20,
      combatDesc: '移速 +4% · 开局金币 +15/级'
    },
    colossus_monument: {
      id: 'colossus_monument',
      name: '巨神雕像',
      icon: '🗿',
      cat: 'folk',
      maxLevel: 3,
      color: '#fde047',
      desc: '震撼废土的末世奇观！每级提供攻击 +14%、开局蓝盾 +1、海量繁荣度与信念产出。',
      cost: { wood: 50, alloy: 42, crystal: 24 },
      prodPerCycle: { wood: 0, alloy: 0, crystal: 2, faith: 22 },
      prosperity: 55,
      combatDesc: '攻击 +14% · 蓝盾 +1/级 · 奇观'
    }
  };

  const BUILDING_ORDER = Object.keys(BUILDINGS);

  const RITUALS = [
    {
      id: 'blood_feast',
      name: '血月狂宴',
      icon: '🔥',
      color: '#f43f5e',
      faithCost: 30,
      desc: '下次出征全伤害 +35%、暴击率 +15%，角色周身燃起血月战意！',
      mods: { dmgMult: 0.35, critChance: 0.15 }
    },
    {
      id: 'aegis_vow',
      name: '圣盾祝圣',
      icon: '🛡',
      color: '#38bdf8',
      faithCost: 25,
      desc: '下次出征直接获得 +6 蓝色护盾心与 +2 战术炸弹，容错拉满！',
      mods: { shield: 6, bombs: 2 }
    },
    {
      id: 'golden_harvest',
      name: '黄金丰饶',
      icon: '💰',
      color: '#fbbf24',
      faithCost: 22,
      desc: '下次出征开局 +60 金币，且地牢金币与城市建材掉落翻倍（×2.0）！',
      mods: { coins: 60, lootMult: 2.0 }
    },
    {
      id: 'entropy_awakening',
      name: '熵能启示',
      icon: '⚡',
      color: '#c084fc',
      faithCost: 28,
      desc: '下次出征开局直接满 100% 熵能（随时秒开灾变超载）且充能速度 +40%！',
      mods: { startEntropy: 100, entropyMult: 0.4 }
    },
    {
      id: 'celestial_bounty',
      name: '群星丰收祭',
      icon: '🌟',
      color: '#34d399',
      faithCost: 35,
      instant: true,
      desc: '立刻结算 3 倍全城建筑产出，并令所有幸存者士气与忠诚度飙升 +25！',
      mods: {}
    }
  ];

  const SURVIVOR_NAMES = [
    '阿灰', '铃铛', '铁手', '霜叶', '小炉', '赤羽', '麦穗', '夜岚',
    '扳手', '星瞳', '老锚', '绒尾', '白鸦', '火花', '青苔', '孤狼'
  ];

  const SURVIVOR_TRAITS = [
    { id: 'artisan', name: '巧手工匠', desc: '采集产出 +25%', prodBonus: 0.25, faithBonus: 0, scoutBonus: 0 },
    { id: 'zealot', name: '虔诚燃火者', desc: '祭坛祈祷信念 +35%', prodBonus: 0, faithBonus: 0.35, scoutBonus: 0 },
    { id: 'scavenger', name: '荒原寻宝人', desc: '远征战利品 +30%', prodBonus: 0.1, faithBonus: 0, scoutBonus: 0.3 },
    { id: 'medic', name: '战地医官', desc: '鼓舞聚落士气，提升最大生命潜能', prodBonus: 0.08, faithBonus: 0.15, scoutBonus: 0.08 },
    { id: 'mechanic', name: '机械狂人', desc: '合金与能源提炼 +25%', prodBonus: 0.25, faithBonus: 0, scoutBonus: 0.12 },
    { id: 'oracle', name: '星象观测者', desc: '祈祷 +25% · 远征发现碎片', prodBonus: 0, faithBonus: 0.25, scoutBonus: 0.2 }
  ];

  const SURVIVOR_COLORS = ['#fbbf24', '#38bdf8', '#fb7185', '#34d399', '#c084fc', '#fb923c', '#2dd4bf', '#f472b6'];

  const ABYSS_BOONS = [
    { id: 'boon_thunder_barrage', name: '苍穹雷暴', icon: '⚡', rarity: 'epic', color: '#38bdf8', desc: '本局攻击 +24%，攻击附带连锁闪电 +1 跳！', apply: (p) => { p.runDamageBonus = (p.runDamageBonus || 0) + 0.24; p.boonMods.chainLightning = (p.boonMods.chainLightning || 0) + 1; } },
    { id: 'boon_blood_frenzy', name: '嗜血狂潮', icon: '🩸', rarity: 'rare', color: '#fb7185', desc: '本局攻速 +28%，击杀回血概率 +6%！', apply: (p) => { p.boonMods.fireRateMult = (p.boonMods.fireRateMult || 0) + 0.28; p.boonMods.killHealChance = (p.boonMods.killHealChance || 0) + 0.06; } },
    { id: 'boon_twin_barrels', name: '双联超频', icon: '🔫', rarity: 'legendary', color: '#fbbf24', desc: '全武器额外弹道 +1，子弹体积 +18%！', apply: (p) => { p.boonMods.extraProjectiles = (p.boonMods.extraProjectiles || 0) + 1; p.boonMods.bulletSizeMult = (p.boonMods.bulletSizeMult || 0) + 0.18; } },
    { id: 'boon_frost_nova', name: '极寒破冰', icon: '❄', rarity: 'rare', color: '#67e8f9', desc: '攻击附带冰霜减速，对冰冻目标伤害 +35%！', apply: (p) => { p.boonMods.frost = (p.boonMods.frost || 0) + 1; p.boonMods.frostDmgBonus = (p.boonMods.frostDmgBonus || 0) + 0.35; } },
    { id: 'boon_citadel_airdrop', name: '聚落空投补给', icon: '📦', rarity: 'epic', color: '#34d399', desc: '立即回复 4 血 +2 蓝盾 +25 金币，并直送 🪵15 🔩10 回聚落！', apply: (p, state) => { p.hp = Math.min(p.maxHp, p.hp + 4); p.shield += 2; p.coins += 25; if (XLY.Save && XLY.Save.data) addResources(XLY.Save.data, { wood: 15, alloy: 10 }); if (state && state.runCityLoot) { state.runCityLoot.wood += 15; state.runCityLoot.alloy += 10; } } },
    { id: 'boon_reaper_edge', name: '死神镰锋', icon: '💀', rarity: 'epic', color: '#f43f5e', desc: '暴击率 +18%，暴击伤害倍率 +0.45x！', apply: (p) => { p.boonMods.critChance = (p.boonMods.critChance || 0) + 0.18; p.boonMods.critMult = (p.boonMods.critMult || 0) + 0.45; } },
    { id: 'boon_ricochet_storm', name: '霓虹弹射网', icon: '💠', rarity: 'epic', color: '#e879f9', desc: '子弹墙壁弹射 +2 次，并附加穿透 +1！', apply: (p) => { p.boonMods.bounces = (p.boonMods.bounces || 0) + 2; p.boonMods.pierce = (p.boonMods.pierce || 0) + 1; } },
    { id: 'boon_entropy_surge', name: '熵能暴走', icon: '🔥', rarity: 'rare', color: '#f97316', desc: '立刻充能 +75 熵能，灾变超载持续时间 +3 秒！', apply: (p) => { p.entropy = Math.min(100, (p.entropy || 0) + 75); p.boonMods.overdriveBonus = (p.boonMods.overdriveBonus || 0) + 3; } },
    { id: 'boon_phantom_step', name: '幻影迅步', icon: '💨', rarity: 'rare', color: '#2dd4bf', desc: '移速 +16%，闪避冷却 -25%，翻滚释放电弧新星！', apply: (p) => { p.boonMods.moveSpeedPct = (p.boonMods.moveSpeedPct || 0) + 0.16; p.boonMods.dodgeCdPct = (p.boonMods.dodgeCdPct || 0) - 0.25; p.boonMods.dashNova = (p.boonMods.dashNova || 0) + 1; } },
    { id: 'boon_orbital_wrath', name: '天基轨道炮', icon: '☄', rarity: 'legendary', color: '#fde047', desc: '暴击概率召唤天基轰炸，且对领主/精英伤害 +32%！', apply: (p) => { p.boonMods.orbitalStrike = (p.boonMods.orbitalStrike || 0) + 1; p.boonMods.bossDmgMult = (p.boonMods.bossDmgMult || 0) + 0.32; } },
    { id: 'boon_execution_oath', name: '终焉处刑誓约', icon: '⚔', rarity: 'legendary', color: '#fb7185', desc: '本局攻击 +35%，获得 15% 低血斩杀处刑能力！', apply: (p) => { p.runDamageBonus = (p.runDamageBonus || 0) + 0.35; p.boonMods.executeThreshold = (p.boonMods.executeThreshold || 0) + 0.15; } },
    { id: 'boon_golden_vault', name: '黄金劫掠', icon: '👑', rarity: 'epic', color: '#f59e0b', desc: '立刻获得 +50 金币、✦ 20 灵魂碎片与聚落全资源 +12！', apply: (p, state) => { p.coins += 50; p.runShards += 20; if (XLY.Save && XLY.Save.data) addResources(XLY.Save.data, { wood: 12, alloy: 12, crystal: 8 }); if (state && state.runCityLoot) { state.runCityLoot.wood += 12; state.runCityLoot.alloy += 12; state.runCityLoot.crystal += 8; } } }
  ];

  const BOUNTY_DEFS = [
    { id: 'no_hit_room', icon: '🛡', title: '无伤清场', desc: '无伤肃清任意 1 个战斗房', target: 1, reward: { shards: 18, wood: 16, alloy: 10, crystal: 4 } },
    { id: 'combo_6', icon: '🔥', title: '连杀狂潮', desc: '本层达成 6 连杀', target: 6, reward: { shards: 16, wood: 14, alloy: 12, crystal: 4 } },
    { id: 'perfect_dodge', icon: '💨', title: '极限擦弹', desc: '触发 1 次极限闪避', target: 1, reward: { shards: 20, wood: 12, alloy: 10, crystal: 6 } },
    { id: 'kill_8', icon: '💀', title: '清扫废土', desc: '本层累计击败 8 名敌人', target: 8, reward: { shards: 15, wood: 18, alloy: 10, crystal: 3 } },
    { id: 'use_slash_3', icon: '⚔', title: '刃舞交响', desc: '施放 3 次主动斩击技', target: 3, reward: { shards: 15, wood: 14, alloy: 14, crystal: 3 } }
  ];

  const WEATHERS = {
    clear: { id: 'clear', name: '晴朗余尘', icon: '☀', color: '#fde68a', tint: 'rgba(251, 191, 36, 0.04)' },
    ember_storm: { id: 'ember_storm', name: '余烬风暴', icon: '🔥', color: '#fb923c', tint: 'rgba(234, 88, 12, 0.08)' },
    blood_rain: { id: 'blood_rain', name: '猩红酸雨', icon: '🌧', color: '#fb7185', tint: 'rgba(225, 29, 72, 0.08)' },
    cyber_rain: { id: 'cyber_rain', name: '霓虹暴雨', icon: '⚡', color: '#38bdf8', tint: 'rgba(14, 165, 233, 0.08)' },
    acid_mist: { id: 'acid_mist', name: '荧光毒雾', icon: '🌫', color: '#4ade80', tint: 'rgba(22, 163, 74, 0.07)' },
    aurora_pulse: { id: 'aurora_pulse', name: '奇点极光', icon: '🌌', color: '#c084fc', tint: 'rgba(168, 85, 247, 0.08)' }
  };

  function defaultCityData() {
    const plots = Array.from({ length: PLOT_COUNT }, () => null);
    plots[2] = { id: 'citadel_altar', level: 1, builtAt: Date.now(), x: 544, y: 248 };
    return {
      resources: { wood: 48, alloy: 28, crystal: 12, faith: 35 },
      plots,
      survivors: [
        { id: 'surv_init_1', name: '阿灰', trait: 'artisan', color: '#fbbf24', role: 'gather', loyalty: 78, mood: 86, level: 1 },
        { id: 'surv_init_2', name: '铃铛', trait: 'zealot', color: '#38bdf8', role: 'pray', loyalty: 84, mood: 90, level: 1 }
      ],
      activeRitual: null,
      expedition: null,
      pendingCycles: 0,
      lastTickAt: Date.now(),
      totalBuilt: 1,
      totalRescued: 2,
      totalRituals: 0
    };
  }

  function hydrateCityData(raw) {
    const base = defaultCityData();
    if (!raw || typeof raw !== 'object') return base;
    const res = raw.resources || {};
    const plots = Array.from({ length: PLOT_COUNT }, (_, i) => {
      const p = Array.isArray(raw.plots) ? raw.plots[i] : null;
      if (!p || !p.id || !BUILDINGS[p.id]) return null;
      const fallback = defaultPosForPlot(i);
      const px = Number.isFinite(Number(p.x)) ? Math.max(CITADEL_BOUNDS.minX, Math.min(CITADEL_BOUNDS.maxX, Math.round(Number(p.x)))) : fallback.x;
      const py = Number.isFinite(Number(p.y)) ? Math.max(CITADEL_BOUNDS.minY, Math.min(CITADEL_BOUNDS.maxY, Math.round(Number(p.y)))) : fallback.y;
      return {
        id: p.id,
        level: Math.max(1, Math.min(BUILDINGS[p.id].maxLevel, Math.floor(Number(p.level) || 1))),
        builtAt: p.builtAt || Date.now(),
        x: px,
        y: py
      };
    });
    const survivors = Array.isArray(raw.survivors)
      ? raw.survivors.filter((s) => s && s.id && s.name).slice(0, 16).map((s) => ({
          id: String(s.id),
          name: String(s.name).slice(0, 8),
          trait: SURVIVOR_TRAITS.some((t) => t.id === s.trait) ? s.trait : 'artisan',
          color: s.color || '#fbbf24',
          role: ['gather', 'pray', 'scout', 'idle'].includes(s.role) ? s.role : 'gather',
          loyalty: Math.max(10, Math.min(100, Math.round(Number(s.loyalty) || 70))),
          mood: Math.max(10, Math.min(100, Math.round(Number(s.mood) || 80))),
          level: Math.max(1, Math.min(5, Math.floor(Number(s.level) || 1)))
        }))
      : base.survivors;

    return {
      resources: {
        wood: Math.max(0, Math.floor(Number(res.wood) || 0)),
        alloy: Math.max(0, Math.floor(Number(res.alloy) || 0)),
        crystal: Math.max(0, Math.floor(Number(res.crystal) || 0)),
        faith: Math.max(0, Math.floor(Number(res.faith) || 0))
      },
      plots,
      survivors,
      activeRitual: raw.activeRitual && RITUALS.some((r) => r.id === raw.activeRitual.id) ? { ...raw.activeRitual } : null,
      expedition: raw.expedition && raw.expedition.survivorId ? { ...raw.expedition } : null,
      pendingCycles: Math.max(0, Math.min(12, Number(raw.pendingCycles) || 0)),
      lastTickAt: Number(raw.lastTickAt) || Date.now(),
      totalBuilt: Math.max(0, Math.floor(Number(raw.totalBuilt) || 0)),
      totalRescued: Math.max(0, Math.floor(Number(raw.totalRescued) || survivors.length)),
      totalRituals: Math.max(0, Math.floor(Number(raw.totalRituals) || 0))
    };
  }

  function ensureCity(saveData) {
    if (!saveData) return defaultCityData();
    if (!saveData.city || !Array.isArray(saveData.city.plots)) {
      saveData.city = hydrateCityData(saveData.city);
    }
    return saveData.city;
  }

  function getBuildCost(buildingId, targetLevel) {
    const def = BUILDINGS[buildingId];
    if (!def) return null;
    const lv = Math.max(1, Math.floor(Number(targetLevel) || 1));
    const mult = lv === 1 ? 1 : (lv === 2 ? 1.65 : 2.55);
    return {
      wood: Math.round(def.cost.wood * mult),
      alloy: Math.round(def.cost.alloy * mult),
      crystal: Math.round(def.cost.crystal * mult)
    };
  }

  function canAfford(city, cost) {
    if (!city || !cost) return false;
    return (city.resources.wood || 0) >= (cost.wood || 0) &&
      (city.resources.alloy || 0) >= (cost.alloy || 0) &&
      (city.resources.crystal || 0) >= (cost.crystal || 0);
  }

  function spendResources(city, cost) {
    city.resources.wood = Math.max(0, (city.resources.wood || 0) - (cost.wood || 0));
    city.resources.alloy = Math.max(0, (city.resources.alloy || 0) - (cost.alloy || 0));
    city.resources.crystal = Math.max(0, (city.resources.crystal || 0) - (cost.crystal || 0));
  }

  function addResources(saveData, delta) {
    const city = ensureCity(saveData);
    if (!delta) return city.resources;
    city.resources.wood += Math.max(0, Math.round(delta.wood || 0));
    city.resources.alloy += Math.max(0, Math.round(delta.alloy || 0));
    city.resources.crystal += Math.max(0, Math.round(delta.crystal || 0));
    city.resources.faith += Math.max(0, Math.round(delta.faith || 0));
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) {
      XLY.Save.persist(saveData);
    }
    return city.resources;
  }

  function getMaxSurvivors(saveData) {
    const city = ensureCity(saveData);
    let cap = 3;
    for (const plot of city.plots) {
      if (plot && plot.id === 'shelter_dorm') cap += plot.level * 2;
    }
    return Math.min(16, cap);
  }

  function getCitadelSummary(saveData) {
    const city = ensureCity(saveData);
    let prosperity = 0;
    let builtCount = 0;
    let hasAltar = false;
    const perCycle = { wood: 4, alloy: 2, crystal: 1, faith: 4 };

    for (const plot of city.plots) {
      if (!plot || !BUILDINGS[plot.id]) continue;
      const def = BUILDINGS[plot.id];
      builtCount++;
      if (plot.id === 'citadel_altar') hasAltar = true;
      const lvMult = 1 + (plot.level - 1) * 0.65;
      prosperity += Math.round(def.prosperity * lvMult);
      perCycle.wood += Math.round((def.prodPerCycle.wood || 0) * lvMult);
      perCycle.alloy += Math.round((def.prodPerCycle.alloy || 0) * lvMult);
      perCycle.crystal += Math.round((def.prodPerCycle.crystal || 0) * lvMult);
      perCycle.faith += Math.round((def.prodPerCycle.faith || 0) * lvMult);
    }

    // Survivor role contributions
    let gatherBonus = 1;
    let faithBonus = 1;
    let avgMood = 85;
    if (city.survivors.length > 0) {
      let moodSum = 0;
      for (const s of city.survivors) {
        moodSum += s.mood || 80;
        prosperity += 8 + (s.level || 1) * 4;
        const tr = SURVIVOR_TRAITS.find((t) => t.id === s.trait) || SURVIVOR_TRAITS[0];
        if (s.role === 'gather') {
          gatherBonus += 0.16 + (tr.prodBonus || 0) + (s.level - 1) * 0.05;
        } else if (s.role === 'pray') {
          faithBonus += 0.22 + (tr.faithBonus || 0) + (s.level - 1) * 0.06;
        }
      }
      avgMood = Math.round(moodSum / city.survivors.length);
    }
    const moodMult = 0.7 + (avgMood / 100) * 0.5;
    perCycle.wood = Math.round(perCycle.wood * gatherBonus * moodMult);
    perCycle.alloy = Math.round(perCycle.alloy * gatherBonus * moodMult);
    perCycle.crystal = Math.round(perCycle.crystal * gatherBonus * moodMult);
    perCycle.faith = Math.round(perCycle.faith * faithBonus * moodMult);

    const level = Math.max(1, Math.min(10, 1 + Math.floor(prosperity / 45)));
    const titles = ['荒原营地', '木栅据点', '余烬村落', '铁壁哨站', '聚变堡垒', '钢铁要塞', '黎明之城', '不朽圣都', '苍穹王庭', '新纪元神国'];
    return {
      level,
      title: titles[level - 1] || titles[0],
      prosperity,
      builtCount,
      maxPlots: PLOT_COUNT,
      hasAltar,
      survivorCount: city.survivors.length,
      maxSurvivors: getMaxSurvivors(saveData),
      avgMood,
      perCycle
    };
  }

  function getCitadelBonuses(saveData) {
    const city = ensureCity(saveData);
    const out = {
      dmgMult: 0,
      critChance: 0,
      critMult: 0,
      maxHpBonus: 0,
      shieldBonus: 0,
      moveSpeedPct: 0,
      entropyMult: 0,
      slashDmgMult: 0,
      bombDmgMult: 0,
      killHealChance: 0,
      coinMult: 0,
      startCoins: 0,
      startBombs: 0,
      startEntropy: 0,
      lootMult: 1,
      woodDropMult: 1,
      boonRerolls: 1,
      boonLuck: 0,
      scoutYieldMult: 1
    };

    for (const plot of city.plots) {
      if (!plot) continue;
      const lv = plot.level || 1;
      if (plot.id === 'lumber_mill') out.woodDropMult += 0.2 * lv;
      else if (plot.id === 'alloy_foundry') { out.slashDmgMult += 0.12 * lv; out.bombDmgMult += 0.12 * lv; }
      else if (plot.id === 'fusion_reactor') out.entropyMult += 0.12 * lv;
      else if (plot.id === 'hydro_farm' && lv >= 2) out.maxHpBonus += (lv === 3 ? 4 : 2);
      else if (plot.id === 'citadel_altar') out.dmgMult += 0.07 * lv;
      else if (plot.id === 'war_armory') { out.dmgMult += 0.09 * lv; out.critChance += 0.04 * lv; if (lv >= 3) out.shieldBonus += 2; }
      else if (plot.id === 'med_bay') { out.maxHpBonus += 2 * lv; out.killHealChance += 0.02 * lv; }
      else if (plot.id === 'relic_observatory') { out.critMult += 0.16 * lv; out.boonRerolls += lv; out.boonLuck += lv; }
      else if (plot.id === 'scout_tower') { out.scoutYieldMult += 0.35 * lv; out.coinMult += 0.1 * lv; }
      else if (plot.id === 'bonfire_plaza') { out.moveSpeedPct += 0.04 * lv; out.startCoins += 15 * lv; }
      else if (plot.id === 'colossus_monument') { out.dmgMult += 0.14 * lv; out.shieldBonus += lv; }
    }

    // Active Ritual next-run buff
    const rit = city.activeRitual ? RITUALS.find((r) => r.id === city.activeRitual.id) : null;
    if (rit && rit.mods) {
      if (rit.mods.dmgMult) out.dmgMult += rit.mods.dmgMult;
      if (rit.mods.critChance) out.critChance += rit.mods.critChance;
      if (rit.mods.shield) out.shieldBonus += rit.mods.shield;
      if (rit.mods.bombs) out.startBombs += rit.mods.bombs;
      if (rit.mods.coins) out.startCoins += rit.mods.coins;
      if (rit.mods.lootMult) out.lootMult *= rit.mods.lootMult;
      if (rit.mods.startEntropy) out.startEntropy = Math.max(out.startEntropy, rit.mods.startEntropy);
      if (rit.mods.entropyMult) out.entropyMult += rit.mods.entropyMult;
    }

    return out;
  }

  function validatePlacement(saveData, x, y, ignorePlotIdx) {
    const city = ensureCity(saveData);
    const rx = Math.round(Number(x) || 544);
    const ry = Math.round(Number(y) || 352);
    if (rx < CITADEL_BOUNDS.minX || rx > CITADEL_BOUNDS.maxX || ry < CITADEL_BOUNDS.minY || ry > CITADEL_BOUNDS.maxY) {
      return {
        ok: false,
        x: Math.max(CITADEL_BOUNDS.minX, Math.min(CITADEL_BOUNDS.maxX, rx)),
        y: Math.max(CITADEL_BOUNDS.minY, Math.min(CITADEL_BOUNDS.maxY, ry)),
        reason: '超出广场可建造区域'
      };
    }
    for (const fx of CITADEL_FIXTURES) {
      if (Math.hypot(rx - fx.x, ry - fx.y) < fx.r) {
        return { ok: false, x: rx, y: ry, reason: `距「${fx.label}」过近` };
      }
    }
    for (let i = 0; i < city.plots.length; i++) {
      if (i === ignorePlotIdx) continue;
      const pl = city.plots[i];
      if (!pl || !BUILDINGS[pl.id]) continue;
      const bx = Number.isFinite(pl.x) ? pl.x : defaultPosForPlot(i).x;
      const by = Number.isFinite(pl.y) ? pl.y : defaultPosForPlot(i).y;
      if (Math.hypot(rx - bx, ry - by) < BUILDING_MIN_DIST) {
        return { ok: false, x: rx, y: ry, reason: `与「${BUILDINGS[pl.id].name}」重叠` };
      }
    }
    return { ok: true, x: rx, y: ry, reason: '' };
  }

  function findOpenSpot(saveData) {
    const candidates = [
      [544, 380], [410, 290], [678, 290], [410, 440], [678, 440],
      [285, 290], [800, 290], [285, 440], [800, 440], [544, 515],
      [340, 220], [748, 220], [340, 520], [748, 520]
    ];
    for (const [cx, cy] of candidates) {
      const v = validatePlacement(saveData, cx, cy, -1);
      if (v.ok) return { x: v.x, y: v.y };
    }
    for (let y = CITADEL_BOUNDS.minY + 12; y <= CITADEL_BOUNDS.maxY - 12; y += 36) {
      for (let x = CITADEL_BOUNDS.minX + 12; x <= CITADEL_BOUNDS.maxX - 12; x += 36) {
        const v = validatePlacement(saveData, x, y, -1);
        if (v.ok) return { x: v.x, y: v.y };
      }
    }
    return { x: 544, y: 360 };
  }

  function buildAtPosition(saveData, buildingId, x, y) {
    const city = ensureCity(saveData);
    const plotIdx = city.plots.findIndex((p) => !p);
    if (plotIdx < 0) return { ok: false, error: `建筑数量已达上限（${PLOT_COUNT} 座）` };
    const def = BUILDINGS[buildingId];
    if (!def) return { ok: false, error: '未知建筑类型' };
    const v = validatePlacement(saveData, x, y, -1);
    if (!v.ok) return { ok: false, error: v.reason || '该位置不可建造' };
    const cost = getBuildCost(buildingId, 1);
    if (!canAfford(city, cost)) return { ok: false, error: '建材不足' };
    spendResources(city, cost);
    city.plots[plotIdx] = { id: buildingId, level: 1, builtAt: Date.now(), x: v.x, y: v.y };
    city.totalBuilt = (city.totalBuilt || 0) + 1;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, plotIdx, plot: city.plots[plotIdx], def };
  }

  function movePlot(saveData, plotIdx, x, y) {
    const city = ensureCity(saveData);
    const plot = city.plots[plotIdx];
    if (!plot || !BUILDINGS[plot.id]) return { ok: false, error: '建筑不存在' };
    const v = validatePlacement(saveData, x, y, plotIdx);
    if (!v.ok) return { ok: false, error: v.reason || '该位置不可摆放' };
    plot.x = v.x;
    plot.y = v.y;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, plot, def: BUILDINGS[plot.id] };
  }

  function getBuiltPlots(saveData) {
    const city = ensureCity(saveData);
    const list = [];
    for (let i = 0; i < city.plots.length; i++) {
      const plot = city.plots[i];
      if (!plot || !BUILDINGS[plot.id]) continue;
      list.push({ plotIdx: i, plot, def: BUILDINGS[plot.id] });
    }
    return list;
  }

  function buildOnPlot(saveData, plotIdx, buildingId, coords) {
    const city = ensureCity(saveData);
    if (plotIdx < 0 || plotIdx >= PLOT_COUNT) return { ok: false, error: '无效地块' };
    if (city.plots[plotIdx]) return { ok: false, error: '该地块已有建筑' };
    const def = BUILDINGS[buildingId];
    if (!def) return { ok: false, error: '未知建筑类型' };
    const cost = getBuildCost(buildingId, 1);
    if (!canAfford(city, cost)) return { ok: false, error: '建材不足' };
    const spot = (coords && Number.isFinite(coords.x) && Number.isFinite(coords.y))
      ? { x: Math.round(coords.x), y: Math.round(coords.y) }
      : findOpenSpot(saveData);
    spendResources(city, cost);
    city.plots[plotIdx] = { id: buildingId, level: 1, builtAt: Date.now(), x: spot.x, y: spot.y };
    city.totalBuilt = (city.totalBuilt || 0) + 1;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, plot: city.plots[plotIdx], def };
  }

  function upgradePlot(saveData, plotIdx) {
    const city = ensureCity(saveData);
    const plot = city.plots[plotIdx];
    if (!plot || !BUILDINGS[plot.id]) return { ok: false, error: '该地块为空' };
    const def = BUILDINGS[plot.id];
    if (plot.level >= def.maxLevel) return { ok: false, error: '已达最高等级' };
    const cost = getBuildCost(plot.id, plot.level + 1);
    if (!canAfford(city, cost)) return { ok: false, error: '升级建材不足' };
    spendResources(city, cost);
    plot.level++;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, plot, def };
  }

  function demolishPlot(saveData, plotIdx) {
    const city = ensureCity(saveData);
    const plot = city.plots[plotIdx];
    if (!plot || !BUILDINGS[plot.id]) return { ok: false, error: '该地块为空' };
    const cost = getBuildCost(plot.id, plot.level);
    const refund = {
      wood: Math.round(cost.wood * 0.6),
      alloy: Math.round(cost.alloy * 0.6),
      crystal: Math.round(cost.crystal * 0.6)
    };
    addResources(saveData, refund);
    city.plots[plotIdx] = null;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, refund };
  }

  function tickProduction(saveData, bonusCycles) {
    const city = ensureCity(saveData);
    const now = Date.now();
    const elapsedSec = Math.max(0, (now - (city.lastTickAt || now)) / 1000);
    const timeCycles = Math.floor(elapsedSec / 30);
    if (timeCycles > 0) {
      city.pendingCycles = Math.min(12, (city.pendingCycles || 0) + timeCycles);
      city.lastTickAt = now;
    }
    if (bonusCycles && bonusCycles > 0) {
      city.pendingCycles = Math.min(12, (city.pendingCycles || 0) + bonusCycles);
    }
    return city.pendingCycles || 0;
  }

  function harvestProduction(saveData, forceMultiplier) {
    const city = ensureCity(saveData);
    tickProduction(saveData, 0);
    const cycles = forceMultiplier ? forceMultiplier : Math.max(0, city.pendingCycles || 0);
    if (cycles <= 0) return { ok: false, error: '暂无可收取产出，打一局地牢或稍等片刻即可积累！' };
    const sum = getCitadelSummary(saveData);
    const gain = {
      wood: Math.round(sum.perCycle.wood * cycles),
      alloy: Math.round(sum.perCycle.alloy * cycles),
      crystal: Math.round(sum.perCycle.crystal * cycles),
      faith: Math.round(sum.perCycle.faith * cycles)
    };
    if (!forceMultiplier) city.pendingCycles = 0;
    addResources(saveData, gain);
    return { ok: true, gain, cycles };
  }

  function createRandomSurvivor(existingNames) {
    const used = new Set(existingNames || []);
    const pool = SURVIVOR_NAMES.filter((n) => !used.has(n));
    const name = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : `幸存者${Math.floor(10 + Math.random() * 89)}`;
    const trait = SURVIVOR_TRAITS[Math.floor(Math.random() * SURVIVOR_TRAITS.length)];
    const color = SURVIVOR_COLORS[Math.floor(Math.random() * SURVIVOR_COLORS.length)];
    return {
      id: `surv_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      name,
      trait: trait.id,
      color,
      role: 'gather',
      loyalty: 72 + Math.floor(Math.random() * 18),
      mood: 80 + Math.floor(Math.random() * 16),
      level: 1
    };
  }

  function recruitSurvivor(saveData, freeRescue) {
    const city = ensureCity(saveData);
    const cap = getMaxSurvivors(saveData);
    if (city.survivors.length >= cap) {
      return { ok: false, error: `人口已达上限（${cap}），请先建造或升级「幸存者营舍」！` };
    }
    const cost = { wood: 16, alloy: 6, crystal: 0 };
    if (!freeRescue) {
      if (!canAfford(city, cost)) return { ok: false, error: '招募需 🪵16 🔩6' };
      spendResources(city, cost);
    }
    const surv = createRandomSurvivor(city.survivors.map((s) => s.name));
    city.survivors.push(surv);
    city.totalRescued = (city.totalRescued || 0) + 1;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, survivor: surv };
  }

  function assignSurvivorRole(saveData, survivorId, role) {
    const city = ensureCity(saveData);
    const s = city.survivors.find((x) => x.id === survivorId);
    if (!s || !['gather', 'pray', 'scout', 'idle'].includes(role)) return false;
    s.role = role;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return true;
  }

  function inspireSurvivor(saveData, survivorId) {
    const city = ensureCity(saveData);
    const s = city.survivors.find((x) => x.id === survivorId);
    if (!s) return { ok: false, error: '未找到幸存者' };
    s.mood = Math.min(100, (s.mood || 75) + 14);
    s.loyalty = Math.min(100, (s.loyalty || 70) + 10);
    if (s.loyalty >= 100 && (s.level || 1) < 5) {
      s.level = (s.level || 1) + 1;
      s.loyalty = 65;
    }
    city.resources.faith = (city.resources.faith || 0) + 4;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, survivor: s, faithGain: 4 };
  }

  function startExpedition(saveData, survivorId) {
    const city = ensureCity(saveData);
    if (city.expedition) return { ok: false, error: '已有远征队正在荒原探索！' };
    const s = city.survivors.find((x) => x.id === survivorId) || city.survivors[0];
    if (!s) return { ok: false, error: '没有可派遣的幸存者' };
    const bon = getCitadelBonuses(saveData);
    const tr = SURVIVOR_TRAITS.find((t) => t.id === s.trait) || SURVIVOR_TRAITS[0];
    const mult = bon.scoutYieldMult * (1 + (tr.scoutBonus || 0)) * (1 + ((s.level || 1) - 1) * 0.15);
    const durationSec = Math.max(12, Math.round(28 / Math.max(1, bon.scoutYieldMult * 0.85)));
    city.expedition = {
      survivorId: s.id,
      survivorName: s.name,
      startedAt: Date.now(),
      durationSec,
      reward: {
        wood: Math.round(24 * mult),
        alloy: Math.round(16 * mult),
        crystal: Math.round(8 * mult),
        shards: Math.round(18 * mult)
      }
    };
    s.role = 'scout';
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, expedition: city.expedition };
  }

  function claimExpedition(saveData, forceReady) {
    const city = ensureCity(saveData);
    const exp = city.expedition;
    if (!exp) return { ok: false, error: '当前没有远征队' };
    const elapsed = (Date.now() - exp.startedAt) / 1000;
    if (!forceReady && elapsed < exp.durationSec) {
      return { ok: false, remaining: Math.ceil(exp.durationSec - elapsed), error: `远征队预计 ${Math.ceil(exp.durationSec - elapsed)} 秒后归来` };
    }
    const reward = exp.reward || { wood: 20, alloy: 12, crystal: 6, shards: 15 };
    addResources(saveData, reward);
    saveData.shards = (saveData.shards || 0) + (reward.shards || 0);
    city.expedition = null;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, reward };
  }

  function enactRitual(saveData, ritualId) {
    const city = ensureCity(saveData);
    const sum = getCitadelSummary(saveData);
    if (!sum.hasAltar) return { ok: false, error: '请先建造「聚落圣坛」才能举行末世仪式！' };
    const rit = RITUALS.find((r) => r.id === ritualId);
    if (!rit) return { ok: false, error: '未知仪式' };
    if ((city.resources.faith || 0) < rit.faithCost) return { ok: false, error: `信念值不足（需 🙏${rit.faithCost}）` };
    city.resources.faith -= rit.faithCost;
    city.totalRituals = (city.totalRituals || 0) + 1;

    if (rit.instant) {
      const hRes = harvestProduction(saveData, 3);
      for (const s of city.survivors) {
        s.mood = Math.min(100, (s.mood || 80) + 25);
        s.loyalty = Math.min(100, (s.loyalty || 70) + 20);
      }
      if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
      return { ok: true, ritual: rit, gain: hRes.gain };
    }

    city.activeRitual = { id: rit.id, name: rit.name, icon: rit.icon, color: rit.color, desc: rit.desc };
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, ritual: rit };
  }

  function rollBoonChoices(count, luck) {
    const n = Math.max(1, Math.min(4, count || 3));
    const pool = ABYSS_BOONS.slice();
    const picked = [];
    for (let i = 0; i < n && pool.length > 0; i++) {
      // Weight epic/legendary slightly higher when Observatory luck > 0
      const weights = pool.map((b) => {
        if (b.rarity === 'legendary') return 1 + (luck || 0) * 0.65;
        if (b.rarity === 'epic') return 2 + (luck || 0) * 0.4;
        return 3;
      });
      const total = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      let idx = 0;
      for (let k = 0; k < weights.length; k++) {
        r -= weights[k];
        if (r <= 0) { idx = k; break; }
      }
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }

  function rollFloorBounty() {
    const def = BOUNTY_DEFS[Math.floor(Math.random() * BOUNTY_DEFS.length)];
    return {
      ...def,
      progress: 0,
      completed: false
    };
  }

  function pickWeatherForBiome(biomeId) {
    if (biomeId === 'hub') {
      const list = ['clear', 'ember_storm', 'aurora_pulse'];
      return WEATHERS[list[Math.floor(Date.now() / 60000) % list.length]];
    }
    if (biomeId === 'foundry' || biomeId === 'core' || biomeId === 'side_eclipse_spire') return WEATHERS.ember_storm;
    if (biomeId === 'crimson' || biomeId === 'abyss' || biomeId === 'side_crimson_arena') return WEATHERS.blood_rain;
    if (biomeId === 'cyber' || biomeId === 'clockwork' || biomeId === 'side_clock_vault') return WEATHERS.cyber_rain;
    if (biomeId === 'fungal' || biomeId === 'radiant' || biomeId === 'sunken') return WEATHERS.acid_mist;
    if (biomeId === 'sanctum' || biomeId === 'astral' || biomeId === 'mirror' || biomeId === 'singularity') return WEATHERS.aurora_pulse;
    return WEATHERS.clear;
  }

  XLY.City = {
    GRID_COLS,
    GRID_ROWS,
    PLOT_COUNT,
    CITADEL_BOUNDS,
    BUILDING_RADIUS,
    BUILDING_MIN_DIST,
    CITADEL_FIXTURES,
    BUILDINGS,
    BUILDING_ORDER,
    RITUALS,
    SURVIVOR_TRAITS,
    ABYSS_BOONS,
    BOUNTY_DEFS,
    WEATHERS,
    defaultCityData,
    hydrateCityData,
    ensureCity,
    defaultPosForPlot,
    validatePlacement,
    findOpenSpot,
    buildAtPosition,
    movePlot,
    getBuiltPlots,
    getBuildCost,
    canAfford,
    addResources,
    getMaxSurvivors,
    getCitadelSummary,
    getCitadelBonuses,
    buildOnPlot,
    upgradePlot,
    demolishPlot,
    tickProduction,
    harvestProduction,
    recruitSurvivor,
    assignSurvivorRole,
    inspireSurvivor,
    startExpedition,
    claimExpedition,
    enactRitual,
    rollBoonChoices,
    rollFloorBounty,
    pickWeatherForBiome
  };
})(globalThis);
