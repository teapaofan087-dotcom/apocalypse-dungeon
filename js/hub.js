(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});
  const C = XLY.CONST;

  function createHubRoom(hasSavedRun) {
    const tiles = Array.from({ length: C.ROOM_ROWS }, (_, r) =>
      Array.from({ length: C.ROOM_COLS }, (_, c) => {
        if (r === 0 || r === C.ROOM_ROWS - 1 || c === 0 || c === C.ROOM_COLS - 1) {
          return C.TILE.WALL;
        }
        return C.TILE.FLOOR;
      })
    );

    const tileVariants = Array.from({ length: C.ROOM_ROWS }, (_, r) =>
      Array.from({ length: C.ROOM_COLS }, (_, c) => (r * 3 + c) % 4)
    );

    const pedestals = [
      {
        id: 'hub_chapters',
        isHubStation: true,
        npcType: 'gate',
        x: C.CENTER_X,
        y: 148,
        label: '出征裂隙门',
        desc: '选择二十座末世地下城章节并开启新的远征',
        speech: '裂隙稳定，随时可以选关出征！',
        color: '#f59e0b',
        taken: false
      },
      {
        id: 'hub_city',
        isHubStation: true,
        npcType: 'architect',
        x: C.CENTER_X + 188,
        y: 162,
        label: '聚落规划台 · 城市建造',
        desc: '建造与升级 12 种末世建筑、指派幸存者采集/远征、举行末世仪式！',
        speech: '来规划你的末世之城吧！建筑与仪式都能直接强化战斗力！',
        color: '#fde047',
        taken: false
      },
      {
        id: 'hub_leisure',
        isHubStation: true,
        npcType: 'angler',
        x: C.CENTER_X - 188,
        y: 162,
        label: '暗河钓台 · 末世灶台',
        desc: '暗河垂钓收集稀有渔获与宝箱，烹饪强力出征料理或聚落盛宴！',
        speech: '打累了就来钓条发光大鱼，煮一锅出征料理再下地牢！',
        color: '#38bdf8',
        taken: false
      },
      {
        id: 'hub_upgrade',
        isHubStation: true,
        npcType: 'blacksmith',
        x: 225,
        y: 332,
        label: '强化导师 · 老铁',
        desc: '消耗灵魂碎片永久强化生命、攻击、暴击与爆破',
        speech: '带上碎片来找我，我给你把装备狠狠拉满！',
        color: '#fb923c',
        taken: false
      },
      {
        id: 'hub_armory',
        isHubStation: true,
        npcType: 'armorer',
        x: 225,
        y: 498,
        label: '军械师 · 零',
        desc: '切换已解锁的图鉴武器，对着右侧木桩试手感',
        speech: '点我切换已收录的武器，随便拿木桩试刀！',
        color: '#38bdf8',
        taken: false
      },
      {
        id: 'hub_codex',
        isHubStation: true,
        npcType: 'archivist',
        x: 862,
        y: 264,
        label: '档案官 · 墨',
        desc: '查阅已收集的武器、遗物、共鸣、领主与灾变词缀图鉴',
        speech: '每一次远征的发现，我都记在档案里啦。',
        color: '#c084fc',
        taken: false
      },
      {
        id: 'hub_terminal',
        isHubStation: true,
        npcType: 'terminal',
        x: 862,
        y: 486,
        label: '档案终端 · 改名/存档',
        desc: '自定义勇者名称、导出/导入跨设备存档码',
        speech: '想换代号或者备份存档码，直接操作我就行。',
        color: '#34d399',
        taken: false
      },
      {
        id: 'hub_skills',
        isHubStation: true,
        npcType: 'instructor',
        x: 392,
        y: 548,
        label: '战术教官 · 烬',
        desc: '购买、升级与自由装配主动技和秘技 [R]，查阅成就殿堂',
        speech: '来选配你的主动技和秘技 [R]，升到 Lv.5 威力炸裂！',
        color: '#ef4444',
        taken: false
      },
      {
        id: 'hub_stash',
        isHubStation: true,
        npcType: 'quartermaster',
        x: 696,
        y: 548,
        label: '储藏官 · 汐',
        desc: '管理从关卡带出的武器与遗物，出征前自由装配携带',
        speech: '地牢带回来的武器和遗物都在我这儿，出发前挑一件带上吧！',
        color: '#10b981',
        taken: false
      }
    ];

    if (hasSavedRun) {
      pedestals.push({
        id: 'hub_continue',
        isHubStation: true,
        npcType: 'continue_gate',
        x: 356,
        y: 162,
        label: '继续远征裂隙',
        desc: '立即回到上次自动存档的关卡进度',
        speech: '你还有未完的远征，随时能接着打！',
        color: '#10b981',
        taken: false
      });
    }

    return {
      key: 'hub',
      gx: 0,
      gy: 0,
      type: 'hub',
      doors: {},
      tiles,
      tileVariants,
      props: [
        { id: 'hub_fire', type: 'campfire', x: C.CENTER_X, y: C.CENTER_Y + 18, hp: 999, broken: false },
        { id: 'hub_crate_1', type: 'crate', x: 140, y: 168, hp: 999, broken: false },
        { id: 'hub_crate_2', type: 'crate', x: 944, y: 168, hp: 999, broken: false }
      ],
      decals: [],
      enemies: [
        {
          id: 'hub_dummy',
          isDummy: true,
          name: '训练木桩',
          x: 696,
          y: C.CENTER_Y + 12,
          homeX: 696,
          homeY: C.CENTER_Y + 12,
          vx: 0,
          vy: 0,
          radius: 22,
          speed: 0,
          hp: 999999,
          maxHp: 999999,
          damage: 0,
          color: '#78350f',
          accent: '#fbbf24',
          hitFlash: 0,
          poisonTimer: 0,
          frostTimer: 0,
          spawnTimer: 0,
          seed: 0
        }
      ],
      bullets: [],
      pickups: [],
      pedestals,
      portal: null,
      visited: true,
      cleared: true,
      hasExit: false
    };
  }

  function getNearbySpeech(room, player) {
    if (!room || !player || room.type !== 'hub') return null;
    let best = null;
    let bestD = 148;
    for (const ped of room.pedestals) {
      if (!ped.isHubStation || !ped.speech) continue;
      const d = Math.hypot(ped.x - player.x, ped.y - player.y);
      if (d < bestD) {
        bestD = d;
        best = ped;
      }
    }
    return best;
  }

  XLY.Hub = {
    createHubRoom,
    getNearbySpeech
  };
})(globalThis);
