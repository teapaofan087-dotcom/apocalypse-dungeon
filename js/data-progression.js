(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  const CHAPTER_KEYS = {
    vault_pass: {
      id: 'vault_pass',
      name: '外环防空通行证',
      icon: '🗝',
      fromBiome: 'vault',
      desc: '从第一章「铁颚屠夫」夺取，可开启菌林通道与星骸密门。'
    },
    spore_filter: {
      id: 'spore_filter',
      name: '荧光抗毒滤芯',
      icon: '🧪',
      fromBiome: 'fungal',
      desc: '从第二章「菌王母体」提取，抵御熔核毒烟与猩红瘴气。'
    },
    slag_core: {
      id: 'slag_core',
      name: '高炉泄压核心',
      icon: '🔥',
      fromBiome: 'foundry',
      desc: '从第三章「熔炉巨像」拆解，是突破星骸圣殿与地核聚变闸门的关键。'
    },
    observer_key: {
      id: 'observer_key',
      name: '零号观测密钥',
      icon: '🔮',
      fromBiome: 'sanctum',
      desc: '从第四章「零号观测者」缴获，解锁异变禁区与深渊王座阶梯。'
    },
    cryo_override: {
      id: 'cryo_override',
      name: '极寒解码模块',
      icon: '❄',
      fromBiome: 'cryo',
      desc: '从第五章「零度霜王」夺取，可绕过赛博算力中心低温防火墙。'
    },
    omega_cipher: {
      id: 'omega_cipher',
      name: '欧米茄权限密文',
      icon: '💾',
      fromBiome: 'cyber',
      desc: '从第六章「欧米茄主脑」提取，解封猩红巢穴与终末反应堆主控锁。'
    },
    crimson_seal: {
      id: 'crimson_seal',
      name: '猩红隔离血印',
      icon: '🩸',
      fromBiome: 'crimson',
      desc: '从第七章「绯红始祖」获得，开启通往深水地铁与深渊王座的血肉封门。'
    },
    chrono_escapement: {
      id: 'chrono_escapement',
      name: '时序擒纵轮',
      icon: '⚙',
      fromBiome: 'clockwork',
      desc: '从第八章「时钟发条主宰」拆解，校准辐射废都与碎星高维闸门。'
    },
    hydro_valve_key: {
      id: 'hydro_valve_key',
      name: '深水闸门密钥',
      icon: '🌊',
      fromBiome: 'sunken',
      desc: '从第九章「深渊掘进巨兽」夺取，可打开朽骨灾厄圣堂的地下暗门。'
    },
    isotope_matrix: {
      id: 'isotope_matrix',
      name: '同位素矩阵核',
      icon: '☢',
      fromBiome: 'radiant',
      desc: '从第十章「烈阳辐射巨像」提取，解锁镜渊悖论回廊的折射核心。'
    },
    abyss_scepter: {
      id: 'abyss_scepter',
      name: '黑曜王座权印',
      icon: '👑',
      fromBiome: 'abyss',
      desc: '从第十一章「深渊君主」夺得，叩响朽骨灾厄圣堂的封尘大门。'
    },
    liturgy_bell: {
      id: 'liturgy_bell',
      name: '终末圣咏调谐器',
      icon: '🔔',
      fromBiome: 'cathedral',
      desc: '从第十二章「灾厄大主教」缴获，与高炉核心、主脑密文合力开启灭世反应堆。'
    },
    dawn_ember: {
      id: 'dawn_ember',
      name: '地核黎明火种',
      icon: '☀',
      fromBiome: 'core',
      desc: '击败第十三章「末日泰坦」夺得，照亮通往高维第四幕的裂隙通路。'
    },
    astral_halo: {
      id: 'astral_halo',
      name: '碎星高维光环',
      icon: '☄',
      fromBiome: 'astral',
      desc: '从第十四章「碎星炽天使」缴获，稳定通往零点奇点的星轨锚锁。'
    },
    paradox_lens: {
      id: 'paradox_lens',
      name: '悖论折射晶镜',
      icon: '💎',
      fromBiome: 'mirror',
      desc: '从第十五章「镜渊悖论影王」夺取，映照出零点奇点圣域的真容。'
    },
    genesis_spark: {
      id: 'genesis_spark',
      name: '新纪元创世火种',
      icon: '✨',
      fromBiome: 'singularity',
      desc: '击败真终局领主「灰烬奇点构筑者」的永恒印记，重塑人类纪元。'
    },
    bazaar_token: {
      id: 'bazaar_token',
      name: '黑市黄金密令',
      icon: '🪙',
      fromBiome: 'side_ashen_market',
      desc: '从支线一「黄金掮客」手中夺取的地下黑市通行印记。'
    },
    vault_cipher: {
      id: 'vault_cipher',
      name: '悖论金库秘钥',
      icon: '💠',
      fromBiome: 'side_clock_vault',
      desc: '击败支线二「金库终极守卫」解锁的时序密码核。'
    },
    gladiator_crest: {
      id: 'gladiator_crest',
      name: '血渊角斗纹章',
      icon: '🛡',
      fromBiome: 'side_crimson_arena',
      desc: '击败支线三「猩红角斗皇」赢得的角斗冠军勋章。'
    },
    eclipse_sigil: {
      id: 'eclipse_sigil',
      name: '黑日日蚀圣印',
      icon: '🌘',
      fromBiome: 'side_eclipse_spire',
      desc: '击败支线四「日蚀先驱」夺取的禁忌黑日纹章。'
    }
  };

  const CHAPTER_UNLOCK_RULES = {
    vault: { requires: [], dropsKey: 'vault_pass' },
    fungal: { requires: ['vault_pass'], dropsKey: 'spore_filter' },
    foundry: { requires: ['spore_filter'], dropsKey: 'slag_core' },
    sanctum: { requires: ['vault_pass', 'slag_core'], dropsKey: 'observer_key' },
    cryo: { requires: ['observer_key'], dropsKey: 'cryo_override' },
    cyber: { requires: ['cryo_override'], dropsKey: 'omega_cipher' },
    crimson: { requires: ['spore_filter', 'omega_cipher'], dropsKey: 'crimson_seal' },
    clockwork: { requires: ['slag_core', 'cryo_override'], dropsKey: 'chrono_escapement' },
    sunken: { requires: ['spore_filter', 'crimson_seal'], dropsKey: 'hydro_valve_key' },
    radiant: { requires: ['omega_cipher', 'chrono_escapement'], dropsKey: 'isotope_matrix' },
    abyss: { requires: ['observer_key', 'crimson_seal'], dropsKey: 'abyss_scepter' },
    cathedral: { requires: ['abyss_scepter', 'hydro_valve_key'], dropsKey: 'liturgy_bell' },
    core: { requires: ['slag_core', 'omega_cipher', 'liturgy_bell'], dropsKey: 'dawn_ember' },
    astral: { requires: ['dawn_ember', 'chrono_escapement'], dropsKey: 'astral_halo' },
    mirror: { requires: ['dawn_ember', 'isotope_matrix'], dropsKey: 'paradox_lens' },
    singularity: { requires: ['dawn_ember', 'astral_halo', 'paradox_lens'], dropsKey: 'genesis_spark' },
    side_ashen_market: { requires: ['vault_pass'], dropsKey: 'bazaar_token' },
    side_clock_vault: { requires: ['observer_key'], dropsKey: 'vault_cipher' },
    side_crimson_arena: { requires: ['crimson_seal'], dropsKey: 'gladiator_crest' },
    side_eclipse_spire: { requires: ['abyss_scepter'], dropsKey: 'eclipse_sigil' }
  };

  const WORLD_MAP = {
    width: 1000,
    height: 720,
    NODES: {
      vault: { x: 130, y: 98 },
      fungal: { x: 375, y: 88 },
      foundry: { x: 625, y: 106 },
      sanctum: { x: 870, y: 94 },
      cryo: { x: 130, y: 270 },
      cyber: { x: 375, y: 260 },
      crimson: { x: 625, y: 278 },
      clockwork: { x: 870, y: 266 },
      sunken: { x: 130, y: 444 },
      radiant: { x: 375, y: 434 },
      abyss: { x: 625, y: 452 },
      cathedral: { x: 870, y: 440 },
      core: { x: 130, y: 620 },
      astral: { x: 375, y: 610 },
      mirror: { x: 625, y: 626 },
      singularity: { x: 870, y: 616 }
    },
    EDGES: [
      ['vault', 'fungal'],
      ['fungal', 'foundry'],
      ['foundry', 'sanctum'],
      ['sanctum', 'cryo'],
      ['cryo', 'cyber'],
      ['cyber', 'crimson'],
      ['cryo', 'clockwork'],
      ['crimson', 'sunken'],
      ['clockwork', 'radiant'],
      ['crimson', 'abyss'],
      ['abyss', 'cathedral'],
      ['sunken', 'cathedral'],
      ['cathedral', 'core'],
      ['core', 'astral'],
      ['core', 'mirror'],
      ['astral', 'singularity'],
      ['mirror', 'singularity']
    ]
  };

  const SKILLS = {
    // Primary active skills (Right Click / E fallback / touch-btn-slash)
    dragon_slash: {
      id: 'dragon_slash',
      slot: 'primary',
      name: '龙炎斩',
      icon: '⚔',
      color: '#f43f5e',
      cost: 0,
      baseCd: 0.72,
      baseDmg: 34,
      baseRadius: 112,
      baseDuration: 0,
      desc: '向前挥出炽烈弧斩，劈碎敌弹，配合反击拳套可弹反。'
    },
    frost_nova: {
      id: 'frost_nova',
      slot: 'primary',
      name: '极寒新星',
      icon: '❄',
      color: '#38bdf8',
      cost: 45,
      baseCd: 3.2,
      baseDmg: 38,
      baseRadius: 165,
      baseDuration: 3.0,
      desc: '释放环形冰暴，重创并冻结周围敌群 3 秒，同时清除近身弹幕。'
    },
    phase_blink: {
      id: 'phase_blink',
      slot: 'primary',
      name: '虚空闪袭',
      icon: '✦',
      color: '#a78bfa',
      cost: 55,
      baseCd: 3.6,
      baseDmg: 46,
      baseRadius: 120,
      baseDuration: 0.45,
      desc: '沿瞄准方向瞬移 170px 并短暂无敌，落点引爆虚空冲击波。'
    },
    arc_turret: {
      id: 'arc_turret',
      slot: 'primary',
      name: '雷霆哨塔',
      icon: '🗼',
      color: '#22d3ee',
      cost: 65,
      baseCd: 6.5,
      baseDmg: 16,
      baseRadius: 380,
      baseDuration: 7.0,
      desc: '部署自动索敌电弧炮台（最多同时 2 座），持续倾泻压制火力。'
    },
    blood_siphon: {
      id: 'blood_siphon',
      slot: 'primary',
      name: '猩红虹吸',
      icon: '🩸',
      color: '#fb7185',
      cost: 75,
      baseCd: 4.2,
      baseDmg: 36,
      baseRadius: 175,
      baseDuration: 0,
      achUnlock: 'ach_prop_master',
      desc: '向范围内所有敌人发射猩红虹吸射线；命中 2 名以上目标可回复半颗红心。'
    },

    // Secret skills (Key [R] / touch-btn-secret)
    aegis_dome: {
      id: 'aegis_dome',
      slot: 'secret',
      name: '圣盾力场',
      icon: '🛡',
      color: '#60a5fa',
      cost: 55,
      baseCd: 10.0,
      baseDmg: 32,
      baseRadius: 210,
      baseDuration: 0,
      desc: '展开力场震退敌人、清空周围敌弹，并立刻获得 1 颗蓝色护盾心。'
    },
    orbital_barrage: {
      id: 'orbital_barrage',
      slot: 'secret',
      name: '轨道轰炸',
      icon: '💥',
      color: '#f97316',
      cost: 70,
      baseCd: 11.5,
      baseDmg: 65,
      baseRadius: 96,
      baseDuration: 0,
      desc: '锁定场上最多 3 名目标呼叫连续三发轨道聚变轰炸。'
    },
    time_dilation: {
      id: 'time_dilation',
      slot: 'secret',
      name: '时停力场',
      icon: '⏳',
      color: '#c084fc',
      cost: 80,
      baseCd: 13.0,
      baseDmg: 0,
      baseRadius: 460,
      baseDuration: 2.8,
      desc: '释放全场子弹时间减速，并在持续期间赋予勇者必暴状态！'
    },
    gravity_well: {
      id: 'gravity_well',
      slot: 'secret',
      name: '奇点黑洞',
      icon: '🌀',
      color: '#818cf8',
      cost: 85,
      baseCd: 12.0,
      baseDmg: 18,
      baseRadius: 170,
      baseDuration: 3.6,
      desc: '投掷黑洞力场牵引非领主敌人聚拢，并造成持续高额撕裂伤害。'
    },
    solar_judgement: {
      id: 'solar_judgement',
      slot: 'secret',
      name: '烈阳裁决',
      icon: '☀',
      color: '#facc15',
      cost: 110,
      baseCd: 11.0,
      baseDmg: 115,
      baseRadius: 980,
      baseDuration: 0,
      achUnlock: 'ach_act2',
      desc: '发射贯穿全房的双联聚变太阳光束，无视护盾并瞬间回复 +20 熵能！'
    },
    // --- Character-Exclusive Signature Skill Kits ---
    iaido_flash: {
      id: 'iaido_flash',
      slot: 'primary',
      characterId: 'blade_saint',
      name: '居合瞬斩',
      icon: '⚔',
      color: '#22d3ee',
      cost: 0,
      baseCd: 2.1,
      baseDmg: 56,
      baseRadius: 195,
      baseDuration: 0.35,
      desc: '【星穹圣刃专属】瞬闪突刺 195px 斩裂沿途全部敌军并清空弹幕，必定触发暴击！'
    },
    blade_storm: {
      id: 'blade_storm',
      slot: 'secret',
      characterId: 'blade_saint',
      name: '万剑天阵',
      icon: '🗡',
      color: '#fbbf24',
      cost: 0,
      baseCd: 9.2,
      baseDmg: 28,
      baseRadius: 420,
      baseDuration: 0,
      desc: '【星穹圣刃专属】召唤 12 柄金色星穹飞剑自动追猎全房敌军并穿透斩杀！'
    },
    arcane_nova: {
      id: 'arcane_nova',
      slot: 'primary',
      characterId: 'technomancer',
      name: '奥术星爆',
      icon: '🔮',
      color: '#c084fc',
      cost: 0,
      baseCd: 2.6,
      baseDmg: 34,
      baseRadius: 175,
      baseDuration: 0,
      desc: '【霓虹秘术师专属】引爆双层奥术脉冲环并同时发射 6 枚自动追踪秘法飞弹！'
    },
    singularity_collapse: {
      id: 'singularity_collapse',
      slot: 'secret',
      characterId: 'technomancer',
      name: '虚空坍缩',
      icon: '🌌',
      color: '#e879f9',
      cost: 0,
      baseCd: 10.0,
      baseDmg: 82,
      baseRadius: 210,
      baseDuration: 3.4,
      desc: '【霓虹秘术师专属】投掷高引力虚空奇点吸附敌群并立刻引发虚空爆裂重创！'
    },
    quake_slam: {
      id: 'quake_slam',
      slot: 'primary',
      characterId: 'juggernaut',
      name: '震地重锤',
      icon: '🔨',
      color: '#fb923c',
      cost: 0,
      baseCd: 3.0,
      baseDmg: 48,
      baseRadius: 215,
      baseDuration: 2.2,
      desc: '【铁壁重装专属】重踏大地引爆 215px 震波震碎敌弹、强力击退并回复半颗护盾！'
    },
    fortress_cannon: {
      id: 'fortress_cannon',
      slot: 'secret',
      characterId: 'juggernaut',
      name: '要塞轨道炮',
      icon: '🛡',
      color: '#f97316',
      cost: 0,
      baseCd: 10.5,
      baseDmg: 88,
      baseRadius: 960,
      baseDuration: 0,
      desc: '【铁壁重装专属】展开堡垒护盾（+2 护盾心）并齐射三道贯穿全房的重型聚变光束！'
    },
    shadow_step: {
      id: 'shadow_step',
      slot: 'primary',
      characterId: 'phantom',
      name: '暗影袭杀',
      icon: '🌙',
      color: '#f43f5e',
      cost: 0,
      baseCd: 2.4,
      baseDmg: 58,
      baseRadius: 145,
      baseDuration: 0.4,
      desc: '【暗影猎手专属】瞬移至附近目标身侧挥出剧毒双斩，必暴击并短暂无敌！'
    },
    reaper_bloom: {
      id: 'reaper_bloom',
      slot: 'secret',
      characterId: 'phantom',
      name: '绝命收割',
      icon: '☠',
      color: '#e11d48',
      cost: 0,
      baseCd: 9.0,
      baseDmg: 32,
      baseRadius: 460,
      baseDuration: 0,
      desc: '【暗影猎手专属】向四周暴射 16 枚穿透剧毒影刃，对低血量目标触发高额斩杀！'
    }
  };

  const CHARACTER_ORDER = ['vanguard', 'blade_saint', 'technomancer', 'juggernaut', 'phantom'];

  const CHARACTERS = {
    vanguard: {
      id: 'vanguard',
      name: '荒原游侠',
      title: '全能枪刃先驱',
      english: 'WASTELAND VANGUARD',
      icon: '🔫',
      color: '#38bdf8',
      accent: '#e11d48',
      coatColor: '#1e293b',
      scarfColor: '#e11d48',
      eyeColor: '#38bdf8',
      primarySkill: 'dragon_slash',
      secretSkill: 'orbital_barrage',
      startWeapons: ['pulse_pistol', 'chainsaw_blade'],
      passiveName: '战地直觉',
      passiveDesc: '暴击率 +4%，全武器均衡强化，击杀额外回复 +4 熵能。',
      desc: '身经百战的废土突击手，兼具精准射击、龙炎斩劈弹与轨道火力支援。',
      mods: { maxHpBonus: 0, shieldBonus: 0, dmgMult: 0, fireRateMult: 0.04, moveSpeedPct: 0, critChance: 0.04, critMult: 0, skillCdPct: 0, dodgeCdPct: 0, poison: 0, entropyMult: 0.15 }
    },
    blade_saint: {
      id: 'blade_saint',
      name: '星穹圣刃',
      title: '高爆居合剑客',
      english: 'ASTRAL BLADE SAINT',
      icon: '⚔',
      color: '#22d3ee',
      accent: '#fbbf24',
      coatColor: '#1e293b',
      scarfColor: '#fbbf24',
      eyeColor: '#fde047',
      primarySkill: 'iaido_flash',
      secretSkill: 'blade_storm',
      startWeapons: ['chainsaw_blade', 'dragon_bow'],
      passiveName: '剑心通明',
      passiveDesc: '暴击率 +12%，暴击伤害 +0.35x，移动速度 +10%。',
      desc: '驾驭高能剑气的疾风剑圣，凭借【居合瞬斩】与【万剑天阵】在弹幕中翩然收割。',
      mods: { maxHpBonus: 0, shieldBonus: 0, dmgMult: 0.06, fireRateMult: 0.08, moveSpeedPct: 0.1, critChance: 0.12, critMult: 0.35, skillCdPct: -0.08, dodgeCdPct: -0.1, poison: 0, entropyMult: 0.05 }
    },
    technomancer: {
      id: 'technomancer',
      name: '霓虹秘术师',
      title: '高维奥术骇客',
      english: 'NEON TECHNOMANCER',
      icon: '🔮',
      color: '#a78bfa',
      accent: '#e879f9',
      coatColor: '#2e1065',
      scarfColor: '#e879f9',
      eyeColor: '#f0abfc',
      primarySkill: 'arcane_nova',
      secretSkill: 'singularity_collapse',
      startWeapons: ['void_staff', 'tesla_cannon'],
      passiveName: '过载回路',
      passiveDesc: '技能冷却 -22%，全伤害 +12%，开局自带 +2 蓝色护盾心。',
      desc: '掌控虚空法阵与霓虹电弧的秘术天才，擅长高频倾泻【奥术星爆】与【虚空坍缩】。',
      mods: { maxHpBonus: 0, shieldBonus: 4, dmgMult: 0.12, fireRateMult: 0.04, moveSpeedPct: 0.03, critChance: 0.05, critMult: 0.1, skillCdPct: -0.22, dodgeCdPct: 0, poison: 0, entropyMult: 0.2 }
    },
    juggernaut: {
      id: 'juggernaut',
      name: '铁壁重装',
      title: '堡垒攻坚泰坦',
      english: 'IRON JUGGERNAUT',
      icon: '🛡',
      color: '#f97316',
      accent: '#fbbf24',
      coatColor: '#3f2318',
      scarfColor: '#f97316',
      eyeColor: '#fbbf24',
      primarySkill: 'quake_slam',
      secretSkill: 'fortress_cannon',
      startWeapons: ['scrap_shotgun', 'gravity_hammer'],
      passiveName: '钢铁堡垒',
      passiveDesc: '红心上限 +2 颗，开局护盾 +1 颗，重装基础伤害 +14%。',
      desc: '披挂重型聚变装甲的攻坚巨汉，以【震地重锤】与【要塞轨道炮】碾碎一切防线。',
      mods: { maxHpBonus: 4, shieldBonus: 2, dmgMult: 0.14, fireRateMult: -0.04, moveSpeedPct: -0.05, critChance: 0.02, critMult: 0.15, skillCdPct: -0.05, dodgeCdPct: 0.05, poison: 0, entropyMult: 0.1 }
    },
    phantom: {
      id: 'phantom',
      name: '暗影猎手',
      title: '剧毒疾影刺客',
      english: 'PHANTOM ASSASSIN',
      icon: '🌙',
      color: '#f43f5e',
      accent: '#c084fc',
      coatColor: '#181024',
      scarfColor: '#f43f5e',
      eyeColor: '#fb7185',
      primarySkill: 'shadow_step',
      secretSkill: 'reaper_bloom',
      startWeapons: ['twin_smg', 'rad_scythe'],
      passiveName: '致命暗影',
      passiveDesc: '移速 +14%，闪避冷却 -25%，暴击率 +10%，攻击天生附带剧毒。',
      desc: '隐匿于废土暗影中的死神，靠【暗影袭杀】切入敌后并以【绝命收割】终结战场。',
      mods: { maxHpBonus: -2, shieldBonus: 2, dmgMult: 0.08, fireRateMult: 0.12, moveSpeedPct: 0.14, critChance: 0.1, critMult: 0.25, skillCdPct: -0.1, dodgeCdPct: -0.25, poison: 1, entropyMult: 0.1 }
    }
  };

  const BLESSINGS = {
    blessing_fury: { id: 'blessing_fury', name: '狂怒祝圣', icon: '🔥', color: '#f97316', desc: '下次出征基础伤害 +20%。' },
    blessing_haste: { id: 'blessing_haste', name: '疾风祝圣', icon: '⚡', color: '#38bdf8', desc: '下次出征攻速与移速 +15%。' },
    blessing_crit: { id: 'blessing_crit', name: '鹰眼祝圣', icon: '🎯', color: '#fbbf24', desc: '下次出征暴击率 +14%。' },
    blessing_aegis: { id: 'blessing_aegis', name: '圣盾祝圣', icon: '🛡', color: '#60a5fa', desc: '下次出征开局额外 +2 颗蓝色护盾心。' },
    blessing_greed: { id: 'blessing_greed', name: '黄金祝圣', icon: '💰', color: '#fde047', desc: '下次出征开局额外 +30 废土金币。' },
    blessing_stash: { id: 'blessing_stash', name: '军需祝圣', icon: '💣', color: '#34d399', desc: '下次出征开局额外 +2 炸弹与 +2 钥匙。' }
  };

  function countCleared(saveData, ids) {
    const c = (saveData && saveData.clearedBiomes) || {};
    let n = 0;
    for (const id of ids) if ((c[id] || 0) > 0) n++;
    return n;
  }

  function totalUpgradeRanks(saveData) {
    const u = (saveData && saveData.upgrades) || {};
    return Object.values(u).reduce((sum, v) => sum + (Number(v) || 0), 0);
  }

  function countCodexFound(saveData) {
    const cx = (saveData && saveData.codex) || {};
    let n = 0;
    Object.values(cx).forEach((cat) => {
      if (cat && typeof cat === 'object') {
        Object.values(cat).forEach((v) => { if ((Number(v) || 0) > 0) n++; });
      }
    });
    return n;
  }

  function countStashItems(saveData) {
    const st = (saveData && saveData.stash) || {};
    return (Array.isArray(st.weapons) ? st.weapons.length : 0) + (Array.isArray(st.relics) ? st.relics.length : 0);
  }

  const ACHIEVEMENTS = [
    { id: 'ach_first_clear', name: '首战告捷', icon: '🏅', desc: '通关任意 1 座地下城章节。', rewardShards: 35, check: (d) => countCleared(d, XLY.BIOME_ORDER) >= 1 },
    { id: 'ach_act1', name: '外层破壁', icon: '🧱', desc: '通关第一幕全部章节（第 1–4 章）。', rewardShards: 60, check: (d) => countCleared(d, ['vault', 'fungal', 'foundry', 'sanctum']) >= 4 },
    { id: 'ach_act2', name: '禁区猎手', icon: '🔥', desc: '通关第二幕全部章节（第 5–8 章），解锁秘技【烈阳裁决】。', rewardShards: 80, rewardSkill: 'solar_judgement', check: (d) => countCleared(d, ['cryo', 'cyber', 'crimson', 'clockwork']) >= 4 },
    { id: 'ach_act3', name: '深渊破壁者', icon: '🌅', desc: '通关第三幕全部章节（第 9–12 章）。', rewardShards: 120, check: (d) => countCleared(d, ['sunken', 'radiant', 'abyss', 'cathedral']) >= 4 },
    { id: 'ach_act4', name: '高维破晓', icon: '🌌', desc: '通关第四幕全部章节（第 13–16 章）。', rewardShards: 180, check: (d) => countCleared(d, ['core', 'astral', 'mirror', 'singularity']) >= 4 },
    { id: 'ach_true_end', name: '新纪元缔造者', icon: '✨', desc: '通关最终真终局「零点奇点圣域」。', rewardShards: 220, check: (d) => ((d.clearedBiomes && d.clearedBiomes.singularity) || 0) >= 1 },
    { id: 'ach_all_10', name: '十层制霸', icon: '👑', desc: '累计通关至少 10 座地下城。', rewardShards: 180, check: (d) => countCleared(d, XLY.BIOME_ORDER) >= 10 },
    { id: 'ach_all_16', name: '十六层全制霸', icon: '🏆', desc: '累计通关全部 16 座地下城章节。', rewardShards: 320, check: (d) => countCleared(d, XLY.BIOME_ORDER) >= 16 },
    { id: 'ach_daily_clear', name: '裂隙竞速者', icon: '📅', desc: '完成任意 1 次「每日裂隙挑战」。', rewardShards: 90, check: (d) => ((d.stats && d.stats.dailyClears) || 0) >= 1 },
    { id: 'ach_heat_5', name: '灾变炼狱行者', icon: '🔥', desc: '在热度 Lv.5 及以上通关任意章节。', rewardShards: 140, check: (d) => ((d.stats && d.stats.maxHeatClear) || 0) >= 5 },
    { id: 'ach_rank_s', name: '完美远征勋章', icon: '⭐', desc: '以 S 或 S+ 评价通关任意章节。', rewardShards: 110, check: (d) => ((d.stats && d.stats.sRankClears) || 0) >= 1 },
    { id: 'ach_kills_50', name: '废土清道夫', icon: '⚔', desc: '累计击败 50 名敌人。', rewardShards: 25, check: (d) => (d.totalKills || 0) >= 50 },
    { id: 'ach_kills_250', name: '百斩行者', icon: '💀', desc: '累计击败 250 名敌人。', rewardShards: 55, check: (d) => (d.totalKills || 0) >= 250 },
    { id: 'ach_kills_1000', name: '末日收割者', icon: '☠', desc: '累计击败 1000 名敌人。', rewardShards: 100, check: (d) => (d.totalKills || 0) >= 1000 },
    { id: 'ach_dodge_5', name: '擦弹舞者', icon: '💨', desc: '累计触发 5 次极限闪避。', rewardShards: 35, check: (d) => ((d.stats && d.stats.perfectDodges) || 0) >= 5 },
    { id: 'ach_prop_master', name: '机关爆破手', icon: '💥', desc: '累计触发 10 次场景交互机关，解锁主动技【猩红虹吸】。', rewardShards: 45, rewardSkill: 'blood_siphon', check: (d) => ((d.stats && d.stats.propsTriggered) || 0) >= 10 },
    { id: 'ach_chests_3', name: '寻宝专家', icon: '🗝', desc: '累计开启 3 个上锁补给箱。', rewardShards: 40, check: (d) => ((d.stats && d.stats.chestsOpened) || 0) >= 3 },
    { id: 'ach_extract_1', name: '满载而归', icon: '🎒', desc: '首次将武器或遗物带出对局存入仓库。', rewardShards: 30, check: (d) => Math.max((d.stats && d.stats.extractedItems) || 0, countStashItems(d)) >= 1 },
    { id: 'ach_extract_8', name: '军火大亨', icon: '💎', desc: '仓库累计收集 8 件带出的武器或遗物。', rewardShards: 70, check: (d) => countStashItems(d) >= 8 },
    { id: 'ach_skills_4', name: '战术大师', icon: '🎯', desc: '解锁至少 4 种主动技或秘技。', rewardShards: 50, check: (d) => Object.values((d.skills && d.skills.owned) || {}).filter((lv) => lv > 0).length >= 4 },
    { id: 'ach_skill_max', name: '登峰造极', icon: '⭐', desc: '将任意 1 个技能升至 Lv.5 满级。', rewardShards: 75, check: (d) => Object.values((d.skills && d.skills.owned) || {}).some((lv) => lv >= 5) },
    { id: 'ach_upgrades_10', name: '工坊常客', icon: '🔨', desc: '避难所属性强化累计达到 10 级。', rewardShards: 45, check: (d) => totalUpgradeRanks(d) >= 10 },
    { id: 'ach_upgrades_30', name: '钢铁之躯', icon: '🛡', desc: '避难所属性强化累计达到 30 级。', rewardShards: 95, check: (d) => totalUpgradeRanks(d) >= 30 },
    { id: 'ach_forge_3', name: '熔炉祈愿者', icon: '🔮', desc: '在灵魂熔炉淬炼祈愿 3 次。', rewardShards: 45, check: (d) => ((d.stats && d.stats.forgeRolls) || 0) >= 3 },
    { id: 'ach_codex_30', name: '末世学者', icon: '📖', desc: '末世图鉴累计发现 30 个条目。', rewardShards: 65, check: (d) => countCodexFound(d) >= 30 },
    { id: 'ach_nightmare', name: '噩梦征服者', icon: '🩸', desc: '在「噩梦」难度通关任意章节。', rewardShards: 150, check: (d) => ((d.stats && d.stats.nightmareClears) || 0) >= 1 },
    { id: 'ach_hell', name: '炼狱行者', icon: '🔥', desc: '在「炼狱」或更高难度通关任意章节。', rewardShards: 220, check: (d) => ((d.stats && d.stats.hellClears) || 0) >= 1 },
    { id: 'ach_abyssal', name: '终末主宰', icon: '💀', desc: '在「终末」难度通关任意章节。', rewardShards: 360, check: (d) => ((d.stats && d.stats.abyssalClears) || 0) >= 1 },
    { id: 'ach_side_1', name: '秘境探险家', icon: '🧭', desc: '通关任意 1 座支线秘境章节。', rewardShards: 95, check: (d) => countCleared(d, XLY.SIDE_BIOME_ORDER || []) >= 1 },
    { id: 'ach_side_all', name: '番外全制霸', icon: '🌘', desc: '通关全部 4 座支线秘境章节。', rewardShards: 260, check: (d) => countCleared(d, XLY.SIDE_BIOME_ORDER || []) >= 4 },
    { id: 'ach_endless_5', name: '无尽初探', icon: '♾', desc: '在无尽狂潮模式中守住第 5 波攻势。', rewardShards: 120, check: (d) => ((d.endlessBest && d.endlessBest.floor) || 0) >= 5 },
    { id: 'ach_endless_15', name: '无尽深渊主宰', icon: '🌌', desc: '在无尽狂潮模式中突破第 15 波攻势。', rewardShards: 320, check: (d) => ((d.endlessBest && d.endlessBest.floor) || 0) >= 15 }
  ];

  const RANK_TITLES = [
    '灰烬新兵', '拾荒行者', '裂隙斥候', '废铁猎手', '禁区先锋',
    '星骸卫士', '深渊讨伐者', '圣咏破除者', '方舟守护者', '黎明主宰'
  ];

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function syncKeysFromClears(saveData) {
    if (!saveData) return;
    if (!saveData.unlockedKeys || typeof saveData.unlockedKeys !== 'object') saveData.unlockedKeys = {};
    const cleared = saveData.clearedBiomes || {};
    let changed = false;
    Object.keys(CHAPTER_UNLOCK_RULES).forEach((biomeId) => {
      const rule = CHAPTER_UNLOCK_RULES[biomeId];
      if ((cleared[biomeId] || 0) > 0 && rule.dropsKey && !saveData.unlockedKeys[rule.dropsKey]) {
        saveData.unlockedKeys[rule.dropsKey] = true;
        changed = true;
      }
    });
    if (changed && XLY.Save && XLY.Save.persist) XLY.Save.persist(saveData);
  }

  function getChapterUnlockState(biomeId, saveData) {
    const rule = CHAPTER_UNLOCK_RULES[biomeId] || { requires: [], dropsKey: null };
    const isCreator = Boolean(saveData && saveData.creatorUnlocked);
    const keys = (saveData && saveData.unlockedKeys) || {};
    const cleared = (saveData && saveData.clearedBiomes) || {};
    const requires = rule.requires.map((keyId) => {
      const k = CHAPTER_KEYS[keyId];
      const fromBiome = k ? k.fromBiome : null;
      const b = fromBiome && XLY.BIOMES ? XLY.BIOMES[fromBiome] : null;
      const owned = Boolean(isCreator || keys[keyId] || (fromBiome && (cleared[fromBiome] || 0) > 0));
      return {
        keyId,
        name: k ? k.name : keyId,
        icon: k ? k.icon : '🗝',
        fromBiome,
        fromLabel: b ? `${b.chapterLabel} · ${b.name}` : (fromBiome || ''),
        owned
      };
    });
    const missing = requires.filter((r) => !r.owned);
    return {
      unlocked: isCreator || missing.length === 0,
      requires,
      missing,
      dropsKey: rule.dropsKey ? CHAPTER_KEYS[rule.dropsKey] : null
    };
  }

  function getSkillStats(skillId, level) {
    const sk = SKILLS[skillId];
    if (!sk) return null;
    const lv = Math.max(1, Math.min(5, Math.floor(Number(level) || 1)));
    return {
      id: sk.id,
      slot: sk.slot,
      level: lv,
      baseCd: sk.baseCd,
      cd: round2(sk.baseCd * (1 - (lv - 1) * 0.08)),
      dmg: Math.round((sk.baseDmg || 0) * (1 + (lv - 1) * 0.24)),
      radius: Math.round((sk.baseRadius || 0) * (1 + (lv - 1) * 0.07)),
      duration: round2((sk.baseDuration || 0) * (1 + (lv - 1) * 0.16)),
      upgradeCost: 30 + lv * 25
    };
  }

  function getHunterRank(saveData) {
    const score =
      totalUpgradeRanks(saveData) +
      countCleared(saveData, XLY.BIOME_ORDER || []) * 4 +
      Object.keys((saveData && saveData.achievements) || {}).length * 2;
    const level = Math.max(1, Math.min(10, 1 + Math.floor(score / 8)));
    return { level, title: RANK_TITLES[level - 1] || RANK_TITLES[0], score };
  }

  function rollSoulForge(saveData) {
    const cost = 35;
    if (!saveData || (saveData.shards || 0) < cost) {
      return { ok: false, error: `碎片不足（需要 ✦ ${cost}）` };
    }
    saveData.shards -= cost;
    if (XLY.Save && XLY.Save.addStat) XLY.Save.addStat('forgeRolls', 1);
    else {
      if (!saveData.stats) saveData.stats = {};
      saveData.stats.forgeRolls = (saveData.stats.forgeRolls || 0) + 1;
    }

    const r = Math.random();
    let result;
    if (r < 0.55) {
      const bList = Object.values(BLESSINGS);
      const picked = bList[Math.floor(Math.random() * bList.length)];
      saveData.activeBlessing = picked.id;
      result = {
        ok: true,
        kind: 'blessing',
        blessingId: picked.id,
        title: `${picked.icon} 获得赐福：${picked.name}`,
        desc: picked.desc,
        color: picked.color
      };
    } else if (r < 0.90) {
      const st = saveData.stash || { weapons: [], relics: [], equippedWeapon: null, equippedRelics: [] };
      const ownedW = new Set(st.weapons || []);
      const ownedR = new Set(st.relics || []);
      const candW = Object.values(XLY.WEAPONS || {}).filter((w) => (w.rarity === 'rare' || w.rarity === 'epic' || w.rarity === 'legendary') && !ownedW.has(w.id));
      const candR = Object.values(XLY.RELICS || {}).filter((rel) => (rel.rarity === 'rare' || rel.rarity === 'epic' || rel.rarity === 'legendary') && !ownedR.has(rel.id));
      if (candW.length > 0 && (candR.length === 0 || Math.random() < 0.5)) {
        const w = candW[Math.floor(Math.random() * candW.length)];
        if (XLY.Save && XLY.Save.extractToStash) XLY.Save.extractToStash('weapon', w.id);
        else {
          if (!saveData.stash) saveData.stash = { weapons: [], relics: [], equippedWeapon: null, equippedRelics: [] };
          saveData.stash.weapons.push(w.id);
        }
        result = { ok: true, kind: 'weapon', itemId: w.id, title: `${w.icon} 锻造出武器：${w.name}`, desc: '已自动存入战利品仓库，出征前可自由装配！', color: w.color || '#38bdf8' };
      } else if (candR.length > 0) {
        const rel = candR[Math.floor(Math.random() * candR.length)];
        if (XLY.Save && XLY.Save.extractToStash) XLY.Save.extractToStash('relic', rel.id);
        else {
          if (!saveData.stash) saveData.stash = { weapons: [], relics: [], equippedWeapon: null, equippedRelics: [] };
          saveData.stash.relics.push(rel.id);
        }
        result = { ok: true, kind: 'relic', itemId: rel.id, title: `${rel.icon} 淬炼出遗物：${rel.name}`, desc: '已自动存入战利品仓库，出征前可自由携带！', color: rel.color || '#c084fc' };
      } else {
        saveData.shards += 65;
        result = { ok: true, kind: 'shards', amount: 65, title: '✦ 仓库已满 · 碎片反哺 +65', desc: '灵魂熔炉将多余能量返还为 65 灵魂碎片！', color: '#fde047' };
      }
    } else {
      saveData.shards += 70;
      result = { ok: true, kind: 'shards', amount: 70, title: '✦ 灵魂暴击！碎片涌泉 +70', desc: '熔炉共振爆发出双倍回馈，净赚 35 灵魂碎片！', color: '#fde047' };
    }

    if (XLY.Save && XLY.Save.persist) XLY.Save.persist(saveData);
    return result;
  }

  function evaluateAchievements(saveData) {
    if (!saveData) return [];
    if (!saveData.achievements || typeof saveData.achievements !== 'object') saveData.achievements = {};
    if (!saveData.skills) saveData.skills = { owned: { dragon_slash: 1 }, equippedPrimary: 'dragon_slash', equippedSecret: null };
    if (!saveData.skills.owned) saveData.skills.owned = { dragon_slash: 1 };

    const newlyUnlocked = [];
    for (const ach of ACHIEVEMENTS) {
      if (saveData.achievements[ach.id]) continue;
      let ok = false;
      try { ok = Boolean(ach.check(saveData)); } catch (_) { ok = false; }
      if (!ok) continue;

      saveData.achievements[ach.id] = Date.now();
      saveData.shards = (saveData.shards || 0) + (ach.rewardShards || 0);
      if (ach.rewardSkill && !saveData.skills.owned[ach.rewardSkill]) {
        saveData.skills.owned[ach.rewardSkill] = 1;
      }
      newlyUnlocked.push(ach);
    }

    if (newlyUnlocked.length > 0 && XLY.Save && XLY.Save.persist) {
      XLY.Save.persist(saveData);
    }
    return newlyUnlocked;
  }

  function getTodayDateKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function hashSeedStr(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'XLY');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function getDailyChallenge(dateKey) {
    const key = dateKey || getTodayDateKey();
    let h = hashSeedStr(`DAILY:${key}`);
    const nextInt = (max) => {
      h = (Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0;
      return max > 0 ? h % max : 0;
    };
    const biomes = XLY.BIOME_ORDER || ['vault'];
    const mutators = Object.keys(XLY.MUTATORS || {});
    const weapons = Object.keys(XLY.WEAPONS || {}).filter((id) => id !== 'pulse_pistol');
    const relics = Object.keys(XLY.RELICS || {});
    return {
      dateKey: key,
      seed: `DAILY-${key}`,
      biomeId: biomes[nextInt(biomes.length)],
      mutatorId: mutators.length > 0 ? mutators[nextInt(mutators.length)] : null,
      weaponId: weapons.length > 0 ? weapons[nextInt(weapons.length)] : 'pulse_pistol',
      relicId: relics.length > 0 ? relics[nextInt(relics.length)] : null,
      heatLevel: 1 + nextInt(4)
    };
  }

  function computeRunRank(victory, state) {
    const p = (state && state.player) || {};
    const kills = (state && state.kills) || 0;
    const relicsCount = Array.isArray(p.relics) ? p.relics.length : 0;
    const synCount = Array.isArray(p.synergies) ? p.synergies.length : 0;
    const hpRatio = p.maxHp > 0 ? Math.max(0, Math.min(1, (p.hp || 0) / p.maxHp)) : 0;
    const heat = Math.max(0, Math.min(10, Number(state && state.heatLevel) || 0));
    const diff = (state && state.difficulty) || 'normal';
    const diffBonus = diff === 'abyssal' ? 380 : (diff === 'hell' ? 260 : (diff === 'nightmare' ? 180 : (diff === 'cataclysm' ? 80 : 0)));
    const dailyBonus = state && state.isDaily ? 60 : 0;

    const score = Math.round(
      (victory ? 400 : 0) +
      Math.min(260, kills * 4) +
      relicsCount * 18 +
      synCount * 55 +
      hpRatio * 120 +
      heat * 38 +
      diffBonus +
      dailyBonus
    );

    if (victory && score >= 920) return { grade: 'S+', score, color: '#fde047', title: '传说级远征' };
    if (victory && score >= 740) return { grade: 'S', score, color: '#f59e0b', title: '完美征服' };
    if (victory && score >= 560) return { grade: 'A', score, color: '#38bdf8', title: '精锐猎手' };
    if (victory || score >= 360) return { grade: 'B', score, color: '#34d399', title: '稳健推进' };
    return { grade: 'C', score, color: '#94a3b8', title: '灰烬初试' };
  }

  // ==================== Weapon Upgrade System (Permanent Lv.0-5 + In-Run Refine +0-3) ====================
  const WEAPON_UPGRADE_MAX_LEVEL = 5;
  const WEAPON_RUN_REFINE_MAX = 3;
  const WEAPON_LEVEL_TABLE = [
    { level: 0, dmgMult: 1.00, fireRateMult: 1.00, rangeMult: 1.00, critChance: 0, critMult: 0, label: '制式' },
    { level: 1, dmgMult: 1.07, fireRateMult: 1.03, rangeMult: 1.04, critChance: 0, critMult: 0, label: '精校 +1' },
    { level: 2, dmgMult: 1.14, fireRateMult: 1.06, rangeMult: 1.08, critChance: 0.02, critMult: 0, label: '淬火 +2' },
    { level: 3, dmgMult: 1.22, fireRateMult: 1.09, rangeMult: 1.14, critChance: 0.04, critMult: 0.08, label: '突破 +3' },
    { level: 4, dmgMult: 1.30, fireRateMult: 1.12, rangeMult: 1.20, critChance: 0.06, critMult: 0.15, label: '超载 +4' },
    { level: 5, dmgMult: 1.40, fireRateMult: 1.15, rangeMult: 1.26, critChance: 0.09, critMult: 0.25, label: '传奇满改 ✦' }
  ];
  const WEAPON_UPGRADE_COSTS = [
    { shards: 18, alloy: 6, crystal: 0 },
    { shards: 32, alloy: 12, crystal: 0 },
    { shards: 50, alloy: 20, crystal: 4 },
    { shards: 75, alloy: 30, crystal: 8 },
    { shards: 110, alloy: 45, crystal: 14 }
  ];
  const WEAPON_RUN_REFINE_COSTS = [25, 45, 70];
  const EVOLVED_TO_BASE = {
    starlight_twin_pistol: 'pulse_pistol',
    dragonbreath_cannon: 'scrap_shotgun',
    starbreaker_greatsword: 'chainsaw_blade',
    divine_singularity_rail: 'arc_railgun',
    reaper_twin_chakram: 'rad_scythe'
  };

  function getBaseWeaponId(weaponOrId) {
    if (!weaponOrId) return '';
    if (typeof weaponOrId === 'object') {
      if (weaponOrId.baseId) return String(weaponOrId.baseId);
      return getBaseWeaponId(weaponOrId.id || '');
    }
    const id = String(weaponOrId);
    if (EVOLVED_TO_BASE[id]) return EVOLVED_TO_BASE[id];
    if (id.endsWith('_mythic')) return id.slice(0, -7);
    return id;
  }

  function getWeaponLevel(saveData, weaponOrId) {
    const baseId = getBaseWeaponId(weaponOrId);
    if (!baseId) return 0;
    const map = (saveData && saveData.weaponUpgrades) || {};
    return Math.max(0, Math.min(WEAPON_UPGRADE_MAX_LEVEL, Math.floor(Number(map[baseId]) || 0)));
  }

  function isWeaponUnlocked(saveData, weaponId) {
    const baseId = getBaseWeaponId(weaponId);
    if (!baseId) return false;
    if (baseId === 'pulse_pistol' || baseId === 'chainsaw_blade') return true;
    if (!saveData) return false;
    if (saveData.creatorUnlocked) return true;
    if (saveData.codex && saveData.codex.weapons && saveData.codex.weapons[baseId] > 0) return true;
    if (saveData.stash && Array.isArray(saveData.stash.weapons) && saveData.stash.weapons.includes(baseId)) return true;
    return false;
  }

  function getUpgradeCost(curLevel) {
    const lv = Math.floor(Number(curLevel) || 0);
    if (lv < 0 || lv >= WEAPON_UPGRADE_MAX_LEVEL) return null;
    const c = WEAPON_UPGRADE_COSTS[lv];
    return c ? { ...c } : null;
  }

  function getRunRefineCost(curRefine) {
    const rf = Math.floor(Number(curRefine) || 0);
    if (rf < 0 || rf >= WEAPON_RUN_REFINE_MAX) return null;
    return WEAPON_RUN_REFINE_COSTS[rf];
  }

  function getMilestoneTrait(weapon) {
    const bh = (weapon && weapon.behavior) || 'bullet';
    if (bh === 'bullet' || bh === 'twin_smg' || bh === 'minigun') {
      return { name: '穿甲膛线', desc: '穿透 +1', bonusPierce: 1, bonusBounces: 0, critBonus: 0, critMultBonus: 0, rangeBonus: 0 };
    }
    if (bh === 'shotgun' || bh === 'ricochet_fan') {
      return { name: '跳弹收束', desc: '跳弹 +1', bonusPierce: 0, bonusBounces: 1, critBonus: 0, critMultBonus: 0, rangeBonus: 0 };
    }
    if (bh === 'rail' || bh === 'melee_wave' || bh === 'gravity_slam') {
      return { name: '弱点共振', desc: '暴击率 +10%', bonusPierce: 0, bonusBounces: 0, critBonus: 0.10, critMultBonus: 0, rangeBonus: 0 };
    }
    if (bh === 'homing' || bh === 'boomerang' || bh === 'pierce_fan' || bh === 'tesla_orb') {
      return { name: '超距导引', desc: '射程与弹速 +18%', bonusPierce: 0, bonusBounces: 0, critBonus: 0, critMultBonus: 0, rangeBonus: 0.18 };
    }
    return { name: '高能装药', desc: '暴击倍率 +0.18x', bonusPierce: 0, bonusBounces: 0, critBonus: 0, critMultBonus: 0.18, rangeBonus: 0 };
  }

  function cloneWeapon(weapon, runRefine) {
    if (!weapon) return null;
    const rf = runRefine === undefined ? (weapon.runRefine || 0) : runRefine;
    return {
      ...weapon,
      runRefine: Math.max(0, Math.min(WEAPON_RUN_REFINE_MAX, Math.floor(Number(rf) || 0)))
    };
  }

  function getEffectiveWeapon(weapon, saveData, overrideLevel) {
    if (!weapon) return null;
    const baseId = getBaseWeaponId(weapon);
    const upgradeLevel = overrideLevel !== undefined
      ? Math.max(0, Math.min(WEAPON_UPGRADE_MAX_LEVEL, Math.floor(Number(overrideLevel) || 0)))
      : getWeaponLevel(saveData, baseId);
    const runRefine = Math.max(0, Math.min(WEAPON_RUN_REFINE_MAX, Math.floor(Number(weapon.runRefine) || 0)));
    const row = WEAPON_LEVEL_TABLE[upgradeLevel] || WEAPON_LEVEL_TABLE[0];
    const trait = getMilestoneTrait(weapon);
    const traitUnlocked = upgradeLevel >= 3;

    const refineDmgMult = 1 + runRefine * 0.10;
    const refineRateMult = 1 + runRefine * 0.05;
    const refineRangeMult = 1 + runRefine * 0.06;
    const traitRangeMult = 1 + (traitUnlocked ? trait.rangeBonus : 0);

    const effectiveDamage = Math.round((weapon.damage || 1) * row.dmgMult * refineDmgMult * 10) / 10;
    const effectiveFireRate = Math.round((weapon.fireRate || 1) * row.fireRateMult * refineRateMult * 100) / 100;
    const effectiveRange = Math.round((weapon.range || 300) * row.rangeMult * refineRangeMult * traitRangeMult);
    const effectiveBulletSpeed = Math.round((weapon.bulletSpeed || 500) * refineRangeMult * traitRangeMult);
    const bonusPierce = (weapon.bonusPierce || 0) + (traitUnlocked ? trait.bonusPierce : 0);
    const bonusBounces = traitUnlocked ? trait.bonusBounces : 0;
    const bonusCritChance = row.critChance + (traitUnlocked ? trait.critBonus : 0);
    const bonusCritMult = row.critMult + (traitUnlocked ? trait.critMultBonus : 0);

    let badge = '';
    if (upgradeLevel > 0 && runRefine > 0) badge = `+${upgradeLevel}·精炼+${runRefine}`;
    else if (upgradeLevel > 0) badge = `+${upgradeLevel}`;
    else if (runRefine > 0) badge = `精炼+${runRefine}`;

    return {
      ...weapon,
      baseId,
      upgradeLevel,
      runRefine,
      totalTier: upgradeLevel + runRefine,
      levelLabel: row.label,
      effectiveDamage,
      effectiveFireRate,
      effectiveRange,
      effectiveBulletSpeed,
      bonusPierce,
      bonusBounces,
      bonusCritChance,
      bonusCritMult,
      trait,
      traitUnlocked,
      displayBadge: badge,
      displayName: badge ? `${weapon.name} ${badge}` : weapon.name
    };
  }

  function canUpgradeWeapon(saveData, weaponId) {
    const baseId = getBaseWeaponId(weaponId);
    const w = XLY.WEAPONS && XLY.WEAPONS[baseId];
    if (!w) return { ok: false, level: 0, nextLevel: 0, cost: null, reason: '未知武器' };
    const level = getWeaponLevel(saveData, baseId);
    if (!isWeaponUnlocked(saveData, baseId)) {
      return { ok: false, level, nextLevel: level + 1, cost: getUpgradeCost(level), reason: '需先在图鉴收集或仓库获得' };
    }
    if (level >= WEAPON_UPGRADE_MAX_LEVEL) {
      return { ok: false, level, nextLevel: WEAPON_UPGRADE_MAX_LEVEL, cost: null, reason: '已达传奇满改上限' };
    }
    const cost = getUpgradeCost(level);
    const shards = (saveData && saveData.shards) || 0;
    const cityRes = (XLY.City && XLY.City.ensureCity && saveData) ? XLY.City.ensureCity(saveData).resources : { alloy: 0, crystal: 0 };
    if (shards < cost.shards) return { ok: false, level, nextLevel: level + 1, cost, reason: `灵魂碎片不足（需 ✦${cost.shards}）` };
    if ((cityRes.alloy || 0) < cost.alloy) return { ok: false, level, nextLevel: level + 1, cost, reason: `精炼合金不足（需 🔩${cost.alloy}）` };
    if ((cityRes.crystal || 0) < cost.crystal) return { ok: false, level, nextLevel: level + 1, cost, reason: `聚变晶核不足（需 ⚡${cost.crystal}）` };
    return { ok: true, level, nextLevel: level + 1, cost, reason: '' };
  }

  function upgradeWeapon(saveData, weaponId) {
    const baseId = getBaseWeaponId(weaponId);
    const check = canUpgradeWeapon(saveData, baseId);
    if (!check.ok) return { ok: false, error: check.reason, level: check.level };
    const cost = check.cost;
    saveData.shards = Math.max(0, (saveData.shards || 0) - cost.shards);
    if (XLY.City && XLY.City.ensureCity) {
      const res = XLY.City.ensureCity(saveData).resources;
      res.alloy = Math.max(0, (res.alloy || 0) - cost.alloy);
      res.crystal = Math.max(0, (res.crystal || 0) - cost.crystal);
    }
    if (!saveData.weaponUpgrades || typeof saveData.weaponUpgrades !== 'object') saveData.weaponUpgrades = {};
    saveData.weaponUpgrades[baseId] = check.nextLevel;
    if (!saveData.stats || typeof saveData.stats !== 'object') saveData.stats = {};
    saveData.stats.weaponUpgradesDone = (saveData.stats.weaponUpgradesDone || 0) + 1;
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return {
      ok: true,
      level: check.nextLevel,
      baseId,
      cost,
      weapon: getEffectiveWeapon(XLY.WEAPONS[baseId], saveData)
    };
  }

  function refineRunWeapon(state, slotIdx, free) {
    const p = state && state.player;
    if (!p || !Array.isArray(p.weapons)) return { ok: false, error: '无效武器槽' };
    const w = p.weapons[slotIdx];
    if (!w) return { ok: false, error: '槽位为空' };
    const curRefine = Math.max(0, Math.min(WEAPON_RUN_REFINE_MAX, Math.floor(Number(w.runRefine) || 0)));
    if (curRefine >= WEAPON_RUN_REFINE_MAX) {
      return { ok: false, error: '已达战地精炼上限 (+3)', runRefine: curRefine };
    }
    const cost = free ? 0 : getRunRefineCost(curRefine);
    if (!free && (p.coins || 0) < cost) {
      return { ok: false, error: `本局金币不足（需 ●${cost}）`, runRefine: curRefine, cost };
    }
    if (!free) p.coins -= cost;
    const upgraded = cloneWeapon(w, curRefine + 1);
    p.weapons[slotIdx] = upgraded;
    if (XLY.Audio && XLY.Audio.playHammer) XLY.Audio.playHammer();
    else if (XLY.Audio && XLY.Audio.playRelic) XLY.Audio.playRelic();
    if (XLY.Combat && XLY.Combat.spawnBurst) XLY.Combat.spawnBurst(state, p.x, p.y - 8, '#fde047', 12, 140);
    if (XLY.Combat && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, p.x, p.y - 38, `⚒ ${w.name} 精炼+${curRefine + 1}！`, '#fde047', 16);
    }
    return { ok: true, runRefine: curRefine + 1, cost, weapon: upgraded };
  }

  XLY.WeaponUpgrade = {
    MAX_LEVEL: WEAPON_UPGRADE_MAX_LEVEL,
    MAX_RUN_REFINE: WEAPON_RUN_REFINE_MAX,
    LEVEL_TABLE: WEAPON_LEVEL_TABLE,
    UPGRADE_COSTS: WEAPON_UPGRADE_COSTS,
    RUN_REFINE_COSTS: WEAPON_RUN_REFINE_COSTS,
    EVOLVED_TO_BASE,
    getBaseWeaponId,
    getWeaponLevel,
    isWeaponUnlocked,
    getUpgradeCost,
    getRunRefineCost,
    getMilestoneTrait,
    cloneWeapon,
    getEffectiveWeapon,
    canUpgradeWeapon,
    upgradeWeapon,
    refineRunWeapon
  };

  XLY.CHAPTER_KEYS = CHAPTER_KEYS;
  XLY.CHAPTER_UNLOCK_RULES = CHAPTER_UNLOCK_RULES;
  XLY.WORLD_MAP = WORLD_MAP;
  XLY.SKILLS = SKILLS;
  XLY.CHARACTERS = CHARACTERS;
  XLY.CHARACTER_ORDER = CHARACTER_ORDER;
  XLY.BLESSINGS = BLESSINGS;
  XLY.ACHIEVEMENTS = ACHIEVEMENTS;
  XLY.Progression = {
    CHAPTER_KEYS,
    CHAPTER_UNLOCK_RULES,
    WORLD_MAP,
    SKILLS,
    CHARACTERS,
    CHARACTER_ORDER,
    BLESSINGS,
    ACHIEVEMENTS,
    syncKeysFromClears,
    getChapterUnlockState,
    getSkillStats,
    getHunterRank,
    rollSoulForge,
    evaluateAchievements,
    getTodayDateKey,
    getDailyChallenge,
    computeRunRank
  };
})(globalThis);
