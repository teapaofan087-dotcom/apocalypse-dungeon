(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  const BIOME_ORDER = [
    'vault', 'fungal', 'foundry', 'sanctum',
    'cryo', 'cyber', 'crimson', 'clockwork',
    'sunken', 'radiant', 'abyss', 'cathedral',
    'core', 'astral', 'mirror', 'singularity'
  ];

  const CHAPTER_ACTS = [
    { id: 1, title: '第一幕', sub: '废土深层', range: '第 1–4 章', biomeIds: ['vault', 'fungal', 'foundry', 'sanctum'] },
    { id: 2, title: '第二幕', sub: '异变禁区', range: '第 5–8 章', biomeIds: ['cryo', 'cyber', 'crimson', 'clockwork'] },
    { id: 3, title: '第三幕', sub: '失落灾层', range: '第 9–12 章', biomeIds: ['sunken', 'radiant', 'abyss', 'cathedral'] },
    { id: 4, title: '第四幕', sub: '高维终焉', range: '第 13–16 章', biomeIds: ['core', 'astral', 'mirror', 'singularity'] }
  ];

  const BIOMES = {
    vault: {
      id: 'vault',
      index: 1,
      act: 1,
      name: '锈蚀避难所',
      chapterLabel: '第一章',
      english: 'RUSTED VAULT',
      desc: '坍塌的旧世代地下防空堡垒，锈蚀管道渗漏着腐蚀酸液，狂暴的机械与畸变者盘踞其中。',
      mechanic: '毒酸泄漏池 · 爆裂油桶 · 隐藏裂纹墙',
      interactProp: {
        type: 'steam_valve',
        name: '高压蒸汽阀',
        icon: '♨',
        trigger: '射击 / [E]',
        color: '#fb923c',
        desc: '引爆 165px 灼热蒸汽波，震退并灼伤周围敌群，清空范围内敌方弹幕。'
      },
      bossId: 'ironjaw_butcher',
      ambientType: 'dust',
      hazardTile: 'TOXIC',
      bannerGrad: 'linear-gradient(120deg, #3b2618 0%, #5c3a21 48%, #252c22 100%)',
      palette: {
        bg: '#100c09',
        floorA: '#2b241d',
        floorB: '#26201a',
        floorAccent: '#3d3328',
        wallTop: '#1c1814',
        wallFace: '#3d342c',
        wallTrim: '#7c5332',
        torchColor: '#fb923c',
        fogColor: 'rgba(18, 12, 8, 0.28)',
        particleColor: 'rgba(251, 191, 36, 0.55)',
        hazardA: '#4d7c0f',
        hazardB: '#84cc16'
      },
      enemyPool: ['rust_hound', 'scrap_drone', 'acid_crawler', 'raider_gunner'],
      elitePool: ['rust_hound', 'raider_gunner', 'scrap_drone']
    },
    fungal: {
      id: 'fungal',
      index: 2,
      act: 1,
      name: '孢子菌林地窟',
      chapterLabel: '第二章',
      english: 'SPORE CATACOMBS',
      desc: '被荧光菌丝吞噬的废弃地铁溶洞，漂浮着致幻孢子云，暗影潜伏者随时发起突袭。',
      mechanic: '剧毒孢子囊 · 荧光毒沼 · 突袭潜伏者',
      interactProp: {
        type: 'glow_shroom',
        name: '荧光孢子菇',
        icon: '🍄',
        trigger: '射击 / [E]',
        color: '#2dd4bf',
        desc: '爆开 160px 荧光毒雾令敌群持续中毒，并为勇者恢复半颗红心（满血转护盾）。'
      },
      bossId: 'mycelium_sovereign',
      ambientType: 'spores',
      hazardTile: 'TOXIC',
      bannerGrad: 'linear-gradient(120deg, #0d2b2b 0%, #164e44 50%, #2b183d 100%)',
      palette: {
        bg: '#061110',
        floorA: '#132825',
        floorB: '#102320',
        floorAccent: '#1f403b',
        wallTop: '#0d191a',
        wallFace: '#1e3a37',
        wallTrim: '#2dd4bf',
        torchColor: '#2dd4bf',
        fogColor: 'rgba(6, 28, 24, 0.30)',
        particleColor: 'rgba(94, 234, 212, 0.65)',
        hazardA: '#6b21a8',
        hazardB: '#a855f7'
      },
      enemyPool: ['spore_hopper', 'myco_turret', 'toxic_sludge', 'shadow_stalker'],
      elitePool: ['myco_turret', 'shadow_stalker', 'spore_matriarch']
    },
    foundry: {
      id: 'foundry',
      index: 3,
      act: 1,
      name: '熔核废铁炼狱',
      chapterLabel: '第三章',
      english: 'SLAG FOUNDRY',
      desc: '赤红岩浆奔流的重工业地下熔炉，重甲护卫与迫击炮构筑起密集火力网。',
      mechanic: '灼烧熔岩沟 · 定时地刺 · 持盾重卫',
      interactProp: {
        type: 'furnace_lever',
        name: '熔炉泄压杆',
        icon: '⚙',
        trigger: '[E] 交互',
        color: '#f97316',
        desc: '排干本房全部熔岩与地刺，并沿横向喷射双道高热烈焰横扫敌阵。'
      },
      bossId: 'furnace_colossus',
      ambientType: 'embers',
      hazardTile: 'LAVA',
      bannerGrad: 'linear-gradient(120deg, #3b0d0d 0%, #7c2d12 50%, #1f1410 100%)',
      palette: {
        bg: '#120706',
        floorA: '#2a1a18',
        floorB: '#241614',
        floorAccent: '#3d2420',
        wallTop: '#1b100f',
        wallFace: '#432520',
        wallTrim: '#f97316',
        torchColor: '#ff6b35',
        fogColor: 'rgba(30, 8, 4, 0.25)',
        particleColor: 'rgba(251, 146, 60, 0.78)',
        hazardA: '#b91c1c',
        hazardB: '#fb923c'
      },
      enemyPool: ['slag_shielder', 'ember_imp', 'mortar_walker'],
      elitePool: ['slag_shielder', 'mortar_walker', 'iron_juggernaut']
    },
    sanctum: {
      id: 'sanctum',
      index: 4,
      act: 1,
      name: '虚空星骸圣殿',
      chapterLabel: '第四章',
      english: 'VOID SANCTUM',
      desc: '末世灾变的核心裂隙，破碎的星辰石板悬浮于虚空深渊之上，高维使徒守护着终极真相。',
      mechanic: '虚空深渊陷阱 · 棱镜射线 · 螺旋弹幕',
      interactProp: {
        type: 'warp_beacon',
        name: '折跃星辰信标',
        icon: '✦',
        trigger: '[E] 交互',
        color: '#a78bfa',
        desc: '成对出现；瞬间闪现至配对信标处，获得短暂无敌并释放虚空震波（2秒冷却）。'
      },
      bossId: 'zero_observer',
      ambientType: 'stars',
      hazardTile: 'PIT',
      bannerGrad: 'linear-gradient(120deg, #120d2e 0%, #2e1065 52%, #0c1f3a 100%)',
      palette: {
        bg: '#05040d',
        floorA: '#18152d',
        floorB: '#141126',
        floorAccent: '#282349',
        wallTop: '#0d0b1a',
        wallFace: '#252044',
        wallTrim: '#818cf8',
        torchColor: '#a78bfa',
        fogColor: 'rgba(10, 6, 26, 0.30)',
        particleColor: 'rgba(196, 181, 253, 0.75)',
        hazardA: '#020108',
        hazardB: '#312e81'
      },
      enemyPool: ['void_acolyte', 'prism_sentinel', 'abyss_knight'],
      elitePool: ['void_reaper', 'prism_sentinel', 'abyss_knight']
    },
    cryo: {
      id: 'cryo',
      index: 5,
      act: 2,
      name: '永冻寒霜冰库',
      chapterLabel: '第五章',
      english: 'CRYO VAULT',
      desc: '极寒核冬埋封的地下冷冻库，冰棱地刺潜伏在霜雾之下，持盾冰巨像封锁通道。',
      mechanic: '极寒冰刺 · 寒霜减速场 · 棱镜狙击',
      interactProp: {
        type: 'cryo_canister',
        name: '液氮冷冻罐',
        icon: '❄',
        trigger: '射击 / [E]',
        color: '#38bdf8',
        desc: '爆裂释放 185px 极寒冲击，造成碎冰伤害并冻结范围内敌群 3.5 秒。'
      },
      bossId: 'zero_frost_tyrant',
      ambientType: 'snow',
      hazardTile: 'SPIKE',
      bannerGrad: 'linear-gradient(120deg, #082f49 0%, #0e7490 52%, #1e293b 100%)',
      palette: {
        bg: '#040d14',
        floorA: '#132535',
        floorB: '#0f1f2d',
        floorAccent: '#1e3a52',
        wallTop: '#0b1824',
        wallFace: '#1e3a52',
        wallTrim: '#38bdf8',
        torchColor: '#7dd3fc',
        fogColor: 'rgba(6, 24, 40, 0.28)',
        particleColor: 'rgba(186, 230, 253, 0.8)',
        hazardA: '#0c4a6e',
        hazardB: '#38bdf8'
      },
      enemyPool: ['frost_wraith', 'glacier_golem', 'cryo_sniper'],
      elitePool: ['glacier_golem', 'cryo_sniper', 'blizzard_colossus']
    },
    cyber: {
      id: 'cyber',
      index: 6,
      act: 2,
      name: '霓虹赛博废墟',
      chapterLabel: '第六章',
      english: 'NEON CYBER RUINS',
      desc: '旧时代智械失控后的地下算力中心，霓虹电网与暗黑深渊交错，刺客与炮台环伺。',
      mechanic: '电路深渊 · 电磁脉冲波 · 高速刺客',
      interactProp: {
        type: 'emp_pylon',
        name: 'EMP 干扰塔',
        icon: '⚡',
        trigger: '射击 / [E]',
        color: '#22d3ee',
        desc: '释放全屏电磁脉冲，清除全场敌方弹幕、破除护盾并链式电击敌群。'
      },
      bossId: 'omega_overmind',
      ambientType: 'sparks',
      hazardTile: 'PIT',
      bannerGrad: 'linear-gradient(120deg, #0f172a 0%, #831843 50%, #164e63 100%)',
      palette: {
        bg: '#05060f',
        floorA: '#13162b',
        floorB: '#101225',
        floorAccent: '#1e2246',
        wallTop: '#090b19',
        wallFace: '#1e1b4b',
        wallTrim: '#f43f5e',
        torchColor: '#22d3ee',
        fogColor: 'rgba(8, 10, 28, 0.26)',
        particleColor: 'rgba(244, 114, 182, 0.78)',
        hazardA: '#020617',
        hazardB: '#06b6d4'
      },
      enemyPool: ['neon_assassin', 'emp_spider', 'cyber_turret'],
      elitePool: ['neon_assassin', 'cyber_turret', 'cyber_executioner']
    },
    crimson: {
      id: 'crimson',
      index: 7,
      act: 2,
      name: '猩红血肉巢穴',
      chapterLabel: '第七章',
      english: 'CRIMSON HIVE',
      desc: '末世异变最深处的活体巢穴，蠕动酸沼与猩红雾气弥漫，绯红母体在此孕育灾厄。',
      mechanic: '腐蚀血沼 · 爆裂虫群 · 终末母体',
      interactProp: {
        type: 'blood_font',
        name: '血脉涌泉',
        icon: '🩸',
        trigger: '[E] 交互',
        color: '#fb7185',
        desc: '受伤时回复 1 颗完整红心；满血时汲取血能获得 +35 熵能与半心蓝盾。'
      },
      bossId: 'scarlet_progenitor',
      ambientType: 'blood',
      hazardTile: 'TOXIC',
      bannerGrad: 'linear-gradient(120deg, #2a060e 0%, #7f1d1d 52%, #1c0512 100%)',
      palette: {
        bg: '#0f0306',
        floorA: '#2a1016',
        floorB: '#230d12',
        floorAccent: '#451822',
        wallTop: '#18070b',
        wallFace: '#45121d',
        wallTrim: '#fb7185',
        torchColor: '#e11d48',
        fogColor: 'rgba(32, 4, 10, 0.30)',
        particleColor: 'rgba(251, 113, 133, 0.72)',
        hazardA: '#701a75',
        hazardB: '#e11d48'
      },
      enemyPool: ['blood_leech', 'brood_spitter', 'flesh_behemoth'],
      elitePool: ['flesh_behemoth', 'brood_spitter', 'crimson_butcher']
    },
    clockwork: {
      id: 'clockwork',
      index: 8,
      act: 2,
      name: '齿轮发条墓穴',
      chapterLabel: '第八章',
      english: 'CLOCKWORK CATACOMB',
      desc: '失落工匠修筑的巨型黄铜钟表墓室，失控的发条锯刃与时序狙击者巡游在咬合齿轮之间。',
      mechanic: '锯刃地刺 · 时序减速 · 精准狙击',
      interactProp: {
        type: 'chrono_gear',
        name: '时序齿轮阀',
        icon: '⚙',
        trigger: '射击 / [E]',
        color: '#f59e0b',
        desc: '减速敌群 2.5 秒、清除周边敌弹并释放青铜震波。'
      },
      bossId: 'chronos_automaton',
      ambientType: 'sparks',
      hazardTile: 'SPIKE',
      bannerGrad: 'linear-gradient(120deg, #271a0c 0%, #78350f 52%, #1c1917 100%)',
      palette: {
        bg: '#0c0805',
        floorA: '#292017',
        floorB: '#221a12',
        floorAccent: '#42311f',
        wallTop: '#1a130c',
        wallFace: '#4a351e',
        wallTrim: '#d97706',
        torchColor: '#fbbf24',
        fogColor: 'rgba(20, 12, 4, 0.28)',
        particleColor: 'rgba(251, 191, 36, 0.65)',
        hazardA: '#451a03',
        hazardB: '#f59e0b'
      },
      enemyPool: ['clockwork_saw', 'chrono_sniper', 'cyber_turret', 'scrap_drone'],
      elitePool: ['clockwork_saw', 'chrono_sniper']
    },
    sunken: {
      id: 'sunken',
      index: 9,
      act: 3,
      name: '沉没毒水地铁',
      chapterLabel: '第九章',
      english: 'SUNKEN AQUEDUCT',
      desc: '被地下暗河吞没的旧城引水隧道，高压潮水混杂着荧光毒液，潜伏着带电的深渊异兽。',
      mechanic: '毒水漫灌 · 伏击猎手 · 潮汐冲退',
      interactProp: {
        type: 'hydro_turbine',
        name: '高压涡轮闸',
        icon: '🌊',
        trigger: '射击 / [E]',
        color: '#06b6d4',
        desc: '掀起全房潮汐击退敌群、冲散弹幕并附加高压电击。'
      },
      bossId: 'leviathan_dredger',
      ambientType: 'spores',
      hazardTile: 'TOXIC',
      bannerGrad: 'linear-gradient(120deg, #061820 0%, #0e7490 52%, #0f172a 100%)',
      palette: {
        bg: '#040c10',
        floorA: '#13262e',
        floorB: '#0f1f26',
        floorAccent: '#1c3b47',
        wallTop: '#08141a',
        wallFace: '#164252',
        wallTrim: '#22d3ee',
        torchColor: '#22d3ee',
        fogColor: 'rgba(4, 18, 24, 0.30)',
        particleColor: 'rgba(34, 211, 238, 0.58)',
        hazardA: '#083344',
        hazardB: '#06b6d4'
      },
      enemyPool: ['mire_stalker', 'abyssal_eel', 'acid_crawler', 'toxic_sludge'],
      elitePool: ['mire_stalker', 'abyssal_eel']
    },
    radiant: {
      id: 'radiant',
      index: 10,
      act: 3,
      name: '辐射沙暴废都',
      chapterLabel: '第十章',
      english: 'RADIANT WASTES',
      desc: '被核爆玻璃化的地下荒原穹顶，滚烫辐射流沙与同位素巨像封锁着通往深渊的古老桥梁。',
      mechanic: '辐射熔沙 · 重甲护盾 · 棱镜折射',
      interactProp: {
        type: 'rad_prism',
        name: '核能棱镜塔',
        icon: '☢',
        trigger: '射击 / [E]',
        color: '#a3e635',
        desc: '向四周折射 6 道弹射辐射光束并施加持续核毒。'
      },
      bossId: 'helios_colossus',
      ambientType: 'embers',
      hazardTile: 'LAVA',
      bannerGrad: 'linear-gradient(120deg, #1e1908 0%, #854d0e 50%, #365314 100%)',
      palette: {
        bg: '#0c0a04',
        floorA: '#2b2515',
        floorB: '#241f11',
        floorAccent: '#42391d',
        wallTop: '#1a160a',
        wallFace: '#4d411c',
        wallTrim: '#a3e635',
        torchColor: '#a3e635',
        fogColor: 'rgba(24, 22, 6, 0.28)',
        particleColor: 'rgba(163, 230, 53, 0.65)',
        hazardA: '#713f12',
        hazardB: '#a3e635'
      },
      enemyPool: ['dune_reaver', 'isotope_golem', 'mortar_walker', 'ember_imp'],
      elitePool: ['isotope_golem', 'dune_reaver']
    },
    abyss: {
      id: 'abyss',
      index: 11,
      act: 3,
      name: '终末深渊王座',
      chapterLabel: '第十一章',
      english: 'ABYSSAL THRONE',
      desc: '深渊裂隙尽头的黑曜石王座，虚空死神游荡在无底深坑之上，深渊君主俯视着每一位闯入者。',
      mechanic: '无底深渊 · 瞬移镰袭 · 扫射射线',
      interactProp: {
        type: 'abyss_brazier',
        name: '深渊祭火盆',
        icon: '🔥',
        trigger: '[E] 交互',
        color: '#f59e0b',
        desc: '点燃圣焰射出 4 枚追踪金焰弹，并使本局伤害永久提升 +10%。'
      },
      bossId: 'abyss_sovereign',
      ambientType: 'void_ash',
      hazardTile: 'PIT',
      bannerGrad: 'linear-gradient(120deg, #09030f 0%, #3b0764 52%, #7f1d1d 100%)',
      palette: {
        bg: '#040208',
        floorA: '#160d24',
        floorB: '#120a1e',
        floorAccent: '#2b163d',
        wallTop: '#0b0512',
        wallFace: '#2b1033',
        wallTrim: '#f59e0b',
        torchColor: '#e11d48',
        fogColor: 'rgba(8, 2, 16, 0.34)',
        particleColor: 'rgba(251, 191, 36, 0.58)',
        hazardA: '#020105',
        hazardB: '#7e22ce'
      },
      enemyPool: ['void_reaper', 'abyss_knight', 'void_acolyte', 'prism_sentinel'],
      elitePool: ['void_reaper', 'abyss_knight']
    },
    cathedral: {
      id: 'cathedral',
      index: 12,
      act: 3,
      name: '朽骨灾厄圣堂',
      chapterLabel: '第十二章',
      english: 'PLAGUE CATHEDRAL',
      desc: '倾颓的地下哥特大教堂，彩绘玻璃洒下暗红血光，灾厄大主教在腐沼祭坛后咏唱终末之歌。',
      mechanic: '瘟疫毒沼 · 剥皮狂奔 · 弹幕幕墙',
      interactProp: {
        type: 'sanctuary_bell',
        name: '圣咏钟铃',
        icon: '🔔',
        trigger: '射击 / [E]',
        color: '#fbbf24',
        desc: '敲响全房圣咏波，清除敌方弹幕、震退并迟缓敌群，赐予半心蓝盾。'
      },
      bossId: 'plague_archon',
      ambientType: 'spores',
      hazardTile: 'TOXIC',
      bannerGrad: 'linear-gradient(120deg, #1f1014 0%, #581c3a 52%, #1c1917 100%)',
      palette: {
        bg: '#0b0608',
        floorA: '#24181d',
        floorB: '#1f1419',
        floorAccent: '#3b242c',
        wallTop: '#140c10',
        wallFace: '#3d222a',
        wallTrim: '#fbbf24',
        torchColor: '#f43f5e',
        fogColor: 'rgba(20, 6, 12, 0.3)',
        particleColor: 'rgba(251, 113, 133, 0.65)',
        hazardA: '#3f6212',
        hazardB: '#a3e635'
      },
      enemyPool: ['crimson_butcher', 'spore_matriarch', 'void_reaper', 'brood_spitter'],
      elitePool: ['crimson_butcher', 'spore_matriarch']
    },
    core: {
      id: 'core',
      index: 13,
      act: 4,
      name: '灭世地核反应堆',
      chapterLabel: '第十三章',
      english: 'DOOMSDAY REACTOR',
      desc: '一切灾变的终极源头——过载运转的地下聚变炉，重装碾压机与末日泰坦守卫着毁灭核心。',
      mechanic: '聚变熔岩 · 碾压冲锋 · 灭世射线',
      interactProp: {
        type: 'reactor_coil',
        name: '过载电容柱',
        icon: '☢',
        trigger: '射击 / [E]',
        color: '#facc15',
        desc: '立即充能 +45 熵能，并锁定房内最高血量目标射出双道聚变射线。'
      },
      bossId: 'doomsday_titan',
      ambientType: 'sparks',
      hazardTile: 'LAVA',
      bannerGrad: 'linear-gradient(120deg, #18181b 0%, #b45309 48%, #991b1b 100%)',
      palette: {
        bg: '#0c0805',
        floorA: '#27201a',
        floorB: '#211b15',
        floorAccent: '#3f301e',
        wallTop: '#181410',
        wallFace: '#453520',
        wallTrim: '#facc15',
        torchColor: '#38bdf8',
        fogColor: 'rgba(24, 14, 4, 0.25)',
        particleColor: 'rgba(250, 204, 21, 0.8)',
        hazardA: '#991b1b',
        hazardB: '#facc15'
      },
      enemyPool: ['iron_juggernaut', 'cyber_executioner', 'blizzard_colossus', 'mortar_walker'],
      elitePool: ['iron_juggernaut', 'cyber_executioner']
    },
    astral: {
      id: 'astral',
      index: 14,
      act: 4,
      name: '碎星高维走廊',
      chapterLabel: '第十四章',
      english: 'ASTRAL RIFT',
      desc: '地核崩解后露出的高维星骸夹缝，崩塌的星光碎片悬停在真空中，碎星炽天使俯瞰尘世。',
      mechanic: '星海深渊 · 引力坍缩 · 瞬移星芒',
      interactProp: {
        type: 'star_obelisk',
        name: '碎星引力碑',
        icon: '☄',
        trigger: '射击 / [E]',
        color: '#818cf8',
        desc: '将周边敌人牵引聚拢，随即召唤 3 发陨星轰炸。'
      },
      bossId: 'astral_seraph',
      ambientType: 'stars',
      hazardTile: 'PIT',
      bannerGrad: 'linear-gradient(120deg, #0b0d29 0%, #3730a3 52%, #0c4a6e 100%)',
      palette: {
        bg: '#050614',
        floorA: '#171a3b',
        floorB: '#121530',
        floorAccent: '#282d5e',
        wallTop: '#0b0d21',
        wallFace: '#292e63',
        wallTrim: '#38bdf8',
        torchColor: '#818cf8',
        fogColor: 'rgba(10, 14, 42, 0.30)',
        particleColor: 'rgba(129, 140, 248, 0.72)',
        hazardA: '#03040d',
        hazardB: '#6366f1'
      },
      enemyPool: ['star_wraith', 'nebula_warden', 'prism_sentinel', 'void_acolyte'],
      elitePool: ['star_wraith', 'nebula_warden']
    },
    mirror: {
      id: 'mirror',
      index: 15,
      act: 4,
      name: '镜渊悖论回廊',
      chapterLabel: '第十五章',
      english: 'MIRROR LABYRINTH',
      desc: '无限反射的高维晶镜迷宫，时间与空间在此折叠交错，悖论影王编织着致命的折射光网。',
      mechanic: '虚空深坑 · 棱镜追光 · 高速突袭',
      interactProp: {
        type: 'prism_mirror',
        name: '折射棱镜柱',
        icon: '💎',
        trigger: '射击 / [E]',
        color: '#e879f9',
        desc: '赋予 1 颗护盾心，并齐射 8 道追踪晶刃弹幕。'
      },
      bossId: 'paradox_reflection',
      ambientType: 'sparks',
      hazardTile: 'PIT',
      bannerGrad: 'linear-gradient(120deg, #1b0a24 0%, #86198f 52%, #334155 100%)',
      palette: {
        bg: '#0b0510',
        floorA: '#261a30',
        floorB: '#1e1526',
        floorAccent: '#3d284a',
        wallTop: '#140c1a',
        wallFace: '#462657',
        wallTrim: '#e879f9',
        torchColor: '#e2e8f0',
        fogColor: 'rgba(26, 10, 34, 0.28)',
        particleColor: 'rgba(232, 121, 249, 0.72)',
        hazardA: '#09030f',
        hazardB: '#e879f9'
      },
      enemyPool: ['shard_assassin', 'mirror_weaver', 'cyber_executioner', 'abyss_knight'],
      elitePool: ['shard_assassin', 'mirror_weaver']
    },
    singularity: {
      id: 'singularity',
      index: 16,
      act: 4,
      name: '零点奇点圣域',
      chapterLabel: '第十六章',
      english: 'THE ZERO SINGULARITY',
      desc: '灰烬纪元的终极真相之地——万象法则在此坍缩为一点，灰烬奇点构筑者等待着最后的审判。',
      mechanic: '奇点虚无 · 现实锚定 · 终焉试炼',
      interactProp: {
        type: 'entropy_anchor',
        name: '现实锚定桩',
        icon: '⚡',
        trigger: '射击 / [E]',
        color: '#fde047',
        desc: '清空全场敌弹、释放现实震波，回复 +1 护盾与 +50 熵能！'
      },
      bossId: 'architect_of_ash',
      ambientType: 'void_ash',
      hazardTile: 'PIT',
      bannerGrad: 'linear-gradient(120deg, #09060e 0%, #881337 46%, #b45309 100%)',
      palette: {
        bg: '#040206',
        floorA: '#1c1521',
        floorB: '#16101a',
        floorAccent: '#332433',
        wallTop: '#0d0912',
        wallFace: '#3b242c',
        wallTrim: '#fbbf24',
        torchColor: '#f43f5e',
        fogColor: 'rgba(12, 4, 14, 0.34)',
        particleColor: 'rgba(253, 224, 71, 0.75)',
        hazardA: '#020105',
        hazardB: '#fbbf24'
      },
      enemyPool: ['entropy_harbinger', 'void_seraphim', 'iron_juggernaut', 'cyber_executioner'],
      elitePool: ['entropy_harbinger', 'void_seraphim']
    }
  };

  const HUB_THEME = {
    floorA: '#2c231c',
    floorB: '#261e18',
    floorAccent: '#3e3026',
    wallTop: '#171210',
    wallFace: '#3d3026',
    wallTrim: '#d97706',
    torchColor: '#fbbf24',
    particleColor: 'rgba(253, 224, 71, 0.55)'
  };

  const MUTATORS = {
    darkness: {
      id: 'darkness',
      name: '迷雾诅咒',
      icon: '🌑',
      color: '#94a3b8',
      desc: '视野收窄为提灯光圈，但灵魂碎片掉落 +25%。'
    },
    blind_map: {
      id: 'blind_map',
      name: '盲图迷宫',
      icon: '🧭',
      color: '#c084fc',
      desc: '小地图隐藏未探索房间图标，金币掉落 +20%。'
    },
    blood_moon: {
      id: 'blood_moon',
      name: '血月狂潮',
      icon: '🩸',
      color: '#f43f5e',
      desc: '敌人移速 +15% 且精英率上升，金币与碎片 +35%。'
    },
    gilded: {
      id: 'gilded',
      name: '黄金秘境',
      icon: '💰',
      color: '#fbbf24',
      desc: '金币掉落 +50%，并额外刷新补给木箱。'
    },
    entropy_storm: {
      id: 'entropy_storm',
      name: '熵能风暴',
      icon: '⚡',
      color: '#38bdf8',
      desc: '熵能充能速度翻倍，可高频释放灾变超载。'
    },
    blind_relics: {
      id: 'blind_relics',
      name: '盲盒诅咒',
      icon: '🎁',
      color: '#e879f9',
      desc: '宝库/密室遗物隐藏真身，但高稀有概率大幅提升。'
    },
    twin_surge: {
      id: 'twin_surge',
      name: '双生狂潮',
      icon: '🌀',
      color: '#38bdf8',
      desc: '更多战斗房会触发二段增援波次，金币与碎片掉落 +45%。'
    },
    volatile_floor: {
      id: 'volatile_floor',
      name: '易爆矿区',
      icon: '💥',
      color: '#fb923c',
      desc: '房间额外刷新爆裂油桶与机关，所有爆炸范围 +25%。'
    },
    glass_cannon: {
      id: 'glass_cannon',
      name: '玻璃大炮',
      icon: '🗡',
      color: '#facc15',
      desc: '勇者伤害 +35%，但敌方移速与攻势提升 12%。'
    },
    relic_echo: {
      id: 'relic_echo',
      name: '遗物回响',
      icon: '✨',
      color: '#a78bfa',
      desc: '勇者暴击率 +12%，精英与宝库更易出现高稀有战利品。'
    }
  };

  XLY.BIOME_ORDER = BIOME_ORDER;
  XLY.CHAPTER_ACTS = CHAPTER_ACTS;
  XLY.BIOMES = BIOMES;
  XLY.MUTATORS = MUTATORS;
  XLY.HUB_THEME = HUB_THEME;
})(globalThis);
