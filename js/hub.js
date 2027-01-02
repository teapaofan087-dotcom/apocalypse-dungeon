(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});
  const C = XLY.CONST;

  const HUB_ZONES = {
    hub: { key: 'hub', title: '🏕 避难所主广场', sub: '营地核心 · 裂隙出征、特殊事件与武装休整', color: '#f59e0b' },
    hub_fishing: { key: 'hub_fishing', title: '🌊 暗河钓港', sub: '荧光暗河 · 三处钓位实时抛竿提钓', color: '#38bdf8' },
    hub_kitchen: { key: 'hub_kitchen', title: '🍲 末世灶坊', sub: '烟火暖炉 · 备菜加料与铁锅爆炒烹制', color: '#fb923c' },
    hub_citadel: { key: 'hub_citadel', title: '🏰 末世聚落广场', sub: '自由建造营地 · 像咩咩启示录一样随心摆放建筑、对话子民与举行仪式', color: '#fde047' }
  };

  const CITADEL_COLS_X = [215, 345, 475, 615, 745, 875];
  const CITADEL_ROWS_Y = [196, 356, 526];

  function makeEmptyTiles() {
    return Array.from({ length: C.ROOM_ROWS }, (_, r) =>
      Array.from({ length: C.ROOM_COLS }, (_, c) => {
        if (r === 0 || r === C.ROOM_ROWS - 1 || c === 0 || c === C.ROOM_COLS - 1) {
          return C.TILE.WALL;
        }
        return C.TILE.FLOOR;
      })
    );
  }

  function makeTileVariants() {
    return Array.from({ length: C.ROOM_ROWS }, (_, r) =>
      Array.from({ length: C.ROOM_COLS }, (_, c) => (r * 3 + c) % 4)
    );
  }

  function createHubRoom(hasSavedRun) {
    const tiles = makeEmptyTiles();
    const tileVariants = makeTileVariants();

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
        label: '东门向导 · 末世聚落',
        desc: '前往右侧「末世聚落广场」实地建造 18 块地块、鼓舞居民与举行仪式！',
        speech: '往东走穿过大门就是咱们的末世之城，亲手敲锤建房吧！',
        color: '#fde047',
        taken: false
      },
      {
        id: 'hub_leisure',
        isHubStation: true,
        npcType: 'angler',
        x: C.CENTER_X - 188,
        y: 162,
        label: '西门向导 · 暗河钓港',
        desc: '前往左侧「暗河钓港」实地抛竿垂钓，或向南前往「末世灶坊」开火做菜！',
        speech: '往西就是暗河钓港，往南就是烟火灶坊，别只看面板啦！',
        color: '#38bdf8',
        taken: false
      },
      {
        id: 'hub_upgrade',
        isHubStation: true,
        npcType: 'blacksmith',
        x: 225,
        y: 278,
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
        label: '军械师 · 零（武器升级）',
        desc: '打开军械改造工坊永久升级武器（Lv.1–5 解锁特性），或切换试装测试木桩',
        speech: '带上碎片和合金来找我，给你把心爱的家伙改到传奇满改！',
        color: '#38bdf8',
        taken: false
      },
      {
        id: 'hub_codex',
        isHubStation: true,
        npcType: 'archivist',
        x: 862,
        y: 248,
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
        x: 366,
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
        x: 722,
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
      doors: {
        W: { target: 'hub_fishing', revealed: true, type: 'hub_fishing', label: '暗河钓港' },
        E: { target: 'hub_citadel', revealed: true, type: 'hub_citadel', label: '末世聚落' },
        S: { target: 'hub_kitchen', revealed: true, type: 'hub_kitchen', label: '末世灶坊' }
      },
      tiles,
      tileVariants,
      props: [
        {
          id: 'hub_fire',
          type: 'campfire',
          interactive: true,
          label: '营地暖炉篝火',
          desc: '烤火休整回复状态并激发温暖余烬动效',
          x: C.CENTER_X,
          y: C.CENTER_Y + 18,
          hp: 999,
          broken: false,
          cooldown: 0
        },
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

  function createFishingRoom() {
    const tiles = makeEmptyTiles();
    const tileVariants = makeTileVariants();

    // Carve subterranean bioluminescent river across cols 1..8, leaving 3 wooden piers at rows 2, 5, 8
    for (let r = 1; r <= C.MAX_ROW; r++) {
      for (let c = 1; c <= 8; c++) {
        tiles[r][c] = C.TILE.PIT;
      }
    }
    [2, 5, 8].forEach((pr) => {
      tiles[pr][6] = C.TILE.FLOOR;
      tiles[pr][7] = C.TILE.FLOOR;
      tiles[pr][8] = C.TILE.FLOOR;
    });

    const fishColors = ['#67e8f9', '#38bdf8', '#fbbf24', '#fb7185', '#c084fc', '#fde047', '#34d399'];
    const swimFish = Array.from({ length: 7 }, (_, i) => {
      const fx = 120 + (i % 3) * 115 + Math.random() * 40;
      const fy = 125 + i * 70 + (Math.random() - 0.5) * 20;
      const vx = (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 18);
      const vy = (Math.random() - 0.5) * 12;
      return {
        id: `fish_sw_${i}`,
        x: fx,
        y: Math.max(100, Math.min(595, fy)),
        vx,
        vy,
        angle: Math.atan2(vy, vx),
        size: i === 6 ? 15 : 8 + (i % 4) * 2.2,
        color: fishColors[i % fishColors.length],
        rarity: i === 6 ? 'legendary' : (i >= 4 ? 'epic' : 'rare'),
        phase: Math.random() * Math.PI * 2,
        attracted: false
      };
    });

    const pedestals = [
      {
        id: 'fish_spot_shallows',
        isHubStation: true,
        npcType: 'fish_spot',
        spotType: 'shallows',
        castX: 312,
        castY: 160,
        x: 424,
        y: 160,
        label: '🌊 浅滩荧光钓点',
        desc: '水流平缓适合新手，盛产荧光沙丁鱼与锈铁电鳗',
        speech: '这里的荧光鱼最爱咬钩！',
        color: '#38bdf8',
        taken: false
      },
      {
        id: 'fish_spot_deep',
        isHubStation: true,
        npcType: 'fish_spot',
        spotType: 'deep',
        castX: 292,
        castY: 352,
        x: 424,
        y: 352,
        label: '⚓ 暗河深潭栈桥',
        desc: '深水鱼群出没，高概率钓起红螯虾、黄金锦鲤与旧纪元宝箱',
        speech: '沉稳下竿，深潭藏着金鳞大货！',
        color: '#fbbf24',
        taken: false
      },
      {
        id: 'fish_spot_abyss',
        isHubStation: true,
        npcType: 'fish_spot',
        spotType: 'abyss',
        castX: 310,
        castY: 544,
        x: 424,
        y: 544,
        label: '🌀 晶核漩涡钓点',
        desc: '高风险激流漩涡：浮标速度更快，但可钓起虚空利维坦幼体！',
        speech: '漩涡里偶尔会浮起传说中的虚空巨兽！',
        color: '#c084fc',
        taken: false
      },
      {
        id: 'fish_bait_crate',
        isHubStation: true,
        npcType: 'bait_crate',
        x: 764,
        y: 204,
        label: '✨ 发光诱饵箱',
        desc: '免费补充 3 次发光诱饵：加宽金色完美区并提高稀有鱼概率',
        speech: '带上发光诱饵，大鱼自己往钩上撞！',
        color: '#fde047',
        taken: false
      },
      {
        id: 'fish_bucket',
        isHubStation: true,
        npcType: 'fish_bucket',
        x: 764,
        y: 498,
        label: '🪣 活鱼保鲜桶 · 图鉴',
        desc: '查看全部渔获图鉴、神话进化配方与旅者生涯',
        speech: '这里养着你一路钓回来的宝贝鱼群！',
        color: '#34d399',
        taken: false
      },
      {
        id: 'angler_npc',
        isHubStation: true,
        npcType: 'angler',
        x: 874,
        y: 296,
        label: '🎣 老钓手 · 沧',
        desc: '听取暗河垂钓秘诀与各处钓位情报',
        speech: '站上木栈桥按 [E] 抛竿，等鱼咬钩亮感叹号再精准拉竿！',
        color: '#38bdf8',
        taken: false
      }
    ];

    return {
      key: 'hub_fishing',
      gx: -1,
      gy: 0,
      type: 'hub_fishing',
      doors: {
        E: { target: 'hub', revealed: true, type: 'hub', label: '返回广场' }
      },
      tiles,
      tileVariants,
      props: [],
      decals: [],
      enemies: [],
      bullets: [],
      pickups: [],
      pedestals,
      swimFish,
      ripples: [],
      portal: null,
      visited: true,
      cleared: true,
      hasExit: false
    };
  }

  function createKitchenRoom() {
    const tiles = makeEmptyTiles();
    const tileVariants = makeTileVariants();

    const pedestals = [
      {
        id: 'kitchen_pantry',
        isHubStation: true,
        npcType: 'pantry',
        x: 248,
        y: 266,
        label: '🥩 备菜食材架',
        desc: '挑选待烹制料理并将生鲜食材端到中央铁锅',
        speech: '新鲜的荧光鱼排和红螯虾都在架子上！',
        color: '#fbbf24',
        taken: false
      },
      {
        id: 'kitchen_spice',
        isHubStation: true,
        npcType: 'spice_rack',
        x: 248,
        y: 468,
        label: '🌶 废土秘制香料台',
        desc: '抓一把秘制香料：下次掌勺火候区加宽，完美出锅额外获 🙏 信念',
        speech: '火候旺的时候撒一把椒粉，香气能飘满整座避难所！',
        color: '#fb7185',
        taken: false
      },
      {
        id: 'kitchen_cauldron',
        isHubStation: true,
        npcType: 'cauldron',
        x: 544,
        y: 348,
        label: '🍲 中央巨型铁锅灶台',
        desc: '投料下锅，掌握金黄火候翻炒 2 次烹制特级料理！',
        speech: '锅烧热啦，看准金黄火候翻炒两次就能出锅！',
        color: '#fb923c',
        taken: false
      },
      {
        id: 'kitchen_table',
        isHubStation: true,
        npcType: 'banquet_table',
        x: 842,
        y: 348,
        label: '🍽 聚落长餐桌',
        desc: '查看已出锅的出征料理，或摇铃举办全城大锅饭盛宴',
        speech: '热腾腾的料理已经摆上桌啦，趁热享用！',
        color: '#34d399',
        taken: false
      },
      {
        id: 'kitchen_cookbook',
        isHubStation: true,
        npcType: 'cookbook',
        x: 842,
        y: 526,
        label: '📖 末世食谱与神话图鉴',
        desc: '展开完整食谱面板、渔获图鉴与武器神话进化公式',
        speech: '翻开食谱，看看下一锅该研究哪道大餐！',
        color: '#c084fc',
        taken: false
      },
      {
        id: 'kitchen_chef',
        isHubStation: true,
        npcType: 'chef',
        x: 392,
        y: 204,
        label: '👩‍🍳 灶娘 · 阿暖',
        desc: '请教烹饪火候技巧与出征料理搭配',
        speech: '先去左边食材架挑好菜、抓把香料，再到大铁锅前大展身手！',
        color: '#fde047',
        taken: false
      }
    ];

    return {
      key: 'hub_kitchen',
      gx: 0,
      gy: 1,
      type: 'hub_kitchen',
      doors: {
        N: { target: 'hub', revealed: true, type: 'hub', label: '返回广场' }
      },
      tiles,
      tileVariants,
      props: [],
      decals: [],
      enemies: [],
      bullets: [],
      pickups: [],
      pedestals,
      diningCheers: 0,
      portal: null,
      visited: true,
      cleared: true,
      hasExit: false
    };
  }

  function createCitadelRoom() {
    const tiles = makeEmptyTiles();
    const tileVariants = makeTileVariants();

    const pedestals = [
      {
        id: 'citadel_ritual_altar',
        isHubStation: true,
        npcType: 'ritual_altar',
        x: 544,
        y: 108,
        label: '🔥 聚落仪式圣坛',
        desc: '凝聚信念举行末世仪式，现场祈福激活强力出征赐福',
        speech: '信念沸腾之时，圣坛将降下划破末世的赐福！',
        color: '#c084fc',
        taken: false
      },
      {
        id: 'citadel_harvest',
        isHubStation: true,
        npcType: 'harvest_crate',
        x: 970,
        y: 242,
        label: '📦 聚落丰收仓',
        desc: '打开丰收物资仓，飞散磁吸收获全部建筑产出',
        speech: '积累了满满的建材产出，快来一键收走！',
        color: '#fbbf24',
        taken: false
      },
      {
        id: 'citadel_expedition',
        isHubStation: true,
        npcType: 'expedition_gate',
        x: 970,
        y: 472,
        label: '🧭 荒原远征哨岗',
        desc: '亲自派遣幸存者出发远征或开启凯旋战利品箱',
        speech: '哨岗随时待命，派人去荒原搜刮高阶建材吧！',
        color: '#38bdf8',
        taken: false
      },
      {
        id: 'citadel_blueprint_board',
        isHubStation: true,
        npcType: 'blueprint_board',
        x: 130,
        y: 176,
        label: '🏗 建造工坊台',
        desc: '开启自由摆放模式在广场随心建房，或查看聚落总览',
        speech: '挑一座建筑，直接在广场上随便选个喜欢的位置摆下来吧！',
        color: '#34d399',
        taken: false
      }
    ];

    const room = {
      key: 'hub_citadel',
      gx: 1,
      gy: 0,
      type: 'hub_citadel',
      doors: {
        W: { target: 'hub', revealed: true, type: 'hub', label: '返回广场' }
      },
      tiles,
      tileVariants,
      props: [],
      decals: [],
      enemies: [],
      bullets: [],
      pickups: [],
      pedestals,
      citadelSurvivors: [],
      portal: null,
      visited: true,
      cleared: true,
      hasExit: false
    };
    if (XLY.City && XLY.Save && XLY.Save.data) {
      syncCitadelRoom(room, XLY.Save.data);
    }
    return room;
  }

  function syncCitadelRoom(room, saveData) {
    if (!room || (room.type !== 'hub_citadel' && room.type !== 'hub') || !XLY.City) return;
    const city = XLY.City.ensureCity(saveData);
    XLY.City.tickProduction(saveData, 0);

    if (room.type === 'hub_citadel') {
      // Rebuild freeform placed buildings from saveData (no fixed grid empty pads)
      room.pedestals = room.pedestals.filter((pd) => pd.npcType !== 'citadel_building' && pd.npcType !== 'citadel_plot');
      for (let i = 0; i < city.plots.length; i++) {
        const plot = city.plots[i];
        if (!plot || !XLY.City.BUILDINGS[plot.id]) continue;
        const def = XLY.City.BUILDINGS[plot.id];
        const fallback = XLY.City.defaultPosForPlot ? XLY.City.defaultPosForPlot(i) : { x: 544, y: 352 };
        const px = Number.isFinite(plot.x) ? plot.x : fallback.x;
        const py = Number.isFinite(plot.y) ? plot.y : fallback.y;
        room.pedestals.push({
          id: `citadel_bldg_${i}`,
          isHubStation: true,
          npcType: 'citadel_building',
          plotIdx: i,
          x: px,
          y: py,
          built: { id: plot.id, level: plot.level, icon: def.icon, name: def.name, color: def.color, maxLevel: def.maxLevel, combatDesc: def.combatDesc, cat: def.cat },
          label: `${def.icon} ${def.name} Lv.${plot.level}`,
          desc: `${def.combatDesc} · 按 [E] 升级、自由移动或拆除`,
          color: def.color || '#fde047',
          taken: false
        });
      }
      for (const ped of room.pedestals) {
        if (ped.npcType === 'harvest_crate') {
          const cyc = city.pendingCycles || 0;
          ped.pendingCycles = cyc;
          ped.label = cyc > 0 ? `📦 丰收仓 (${cyc}轮可领!)` : '📦 聚落丰收仓';
          ped.desc = cyc > 0 ? `积累了 ${cyc} 轮建材产出，按 [E] 磁吸收获！` : '暂无可领产出，稍候或闯关即可积累';
        } else if (ped.npcType === 'expedition_gate') {
          if (city.expedition) {
            const left = Math.max(0, Math.ceil(city.expedition.durationSec - (Date.now() - city.expedition.startedAt) / 1000));
            ped.label = left <= 0 ? `🎁 远征凯旋 (${city.expedition.survivorName})` : `🧭 远征中 (${left}s)`;
            ped.desc = left <= 0 ? '按 [E] 开启凯旋战利品箱！' : `${city.expedition.survivorName} 正在荒原探索（剩余 ${left}s）`;
          } else {
            ped.label = '🧭 荒原远征哨岗';
            ped.desc = '按 [E] 立刻派遣幸存者前往荒原搜刮物资与碎片！';
          }
        }
      }
    }

    // Sync wandering interactive citizen entities (all in hub_citadel, up to 4 around central campfire in hub)
    const prevMap = {};
    for (const s of (room.citadelSurvivors || [])) prevMap[s.id] = s;
    const sourceList = room.type === 'hub' ? city.survivors.slice(0, 4) : city.survivors;
    room.citadelSurvivors = sourceList.map((s, idx) => {
      const prev = prevMap[s.id];
      const ang = (idx * 2.1 + 0.6) % (Math.PI * 2);
      const sx = prev ? prev.x : (room.type === 'hub'
        ? C.CENTER_X + Math.cos(ang) * 140
        : Math.max(180, Math.min(900, 544 + Math.cos(ang) * (120 + (idx % 3) * 55))));
      const sy = prev ? prev.y : (room.type === 'hub'
        ? C.CENTER_Y + 24 + Math.sin(ang) * 76
        : Math.max(170, Math.min(590, 352 + Math.sin(ang) * (90 + (idx % 2) * 55))));
      return {
        id: s.id,
        name: s.name,
        trait: s.trait || 'artisan',
        color: s.color || '#fbbf24',
        role: s.role || 'gather',
        mood: s.mood || 80,
        loyalty: s.loyalty || 70,
        level: s.level || 1,
        giftedThisVisit: Boolean(prev && prev.giftedThisVisit),
        x: sx,
        y: sy,
        targetX: prev ? prev.targetX : sx,
        targetY: prev ? prev.targetY : sy,
        waitTimer: prev ? prev.waitTimer : (0.5 + Math.random() * 1.6),
        speed: room.type === 'hub' ? 32 : (44 + (idx % 3) * 8),
        hopTimer: prev ? prev.hopTimer : 0,
        inspireCd: prev ? prev.inspireCd : 0,
        speech: prev ? prev.speech : '',
        speechTimer: prev ? prev.speechTimer : 0,
        phase: prev ? prev.phase : idx * 1.3
      };
    });
  }

  function createHubFloor(hasSavedRun) {
    const main = createHubRoom(hasSavedRun);
    const fishing = createFishingRoom();
    const kitchen = createKitchenRoom();
    const citadel = createCitadelRoom();
    return {
      biomeId: 'hub',
      nodeType: 'hub',
      depth: 0,
      mutator: null,
      rooms: {
        hub: main,
        hub_fishing: fishing,
        hub_kitchen: kitchen,
        hub_citadel: citadel
      },
      currentKey: 'hub',
      exitRoomKey: 'hub'
    };
  }

  function getNearbySpeech(room, player) {
    if (!room || !player) return null;
    const isHubType = room.type === 'hub' || room.type === 'hub_fishing' || room.type === 'hub_kitchen' || room.type === 'hub_citadel';
    if (!isHubType) return null;
    let best = null;
    let bestD = 148;
    for (const ped of (room.pedestals || [])) {
      if (!ped.isHubStation || !ped.speech) continue;
      const d = Math.hypot(ped.x - player.x, ped.y - player.y);
      if (d < bestD) {
        bestD = d;
        best = ped;
      }
    }
    if ((room.type === 'hub_citadel' || room.type === 'hub') && Array.isArray(room.citadelSurvivors)) {
      for (const s of room.citadelSurvivors) {
        if (!s.speech || s.speechTimer <= 0) continue;
        const d = Math.hypot(s.x - player.x, s.y - player.y);
        if (d < 130 && d < bestD) {
          bestD = d;
          best = { x: s.x, y: s.y - 16, speech: s.speech, color: s.color || '#fde047' };
        }
      }
    }
    return best;
  }

  // ==================== Juice Helpers: Loot Orbs & Interact FX ====================
  function spawnInteractFx(state, x, y, color) {
    if (!state) return;
    if (!state.fx) state.fx = [];
    if (!state.rings) state.rings = [];
    const col = color || '#fde047';
    state.fx.push({ kind: 'interact_ring', x, y, r: 44, color: col, life: 0.36, maxLife: 0.36 });
    state.rings.push({ x, y, r: 10, maxR: 62, color: col, life: 0.32 });
    if (XLY.Combat && XLY.Combat.spawnBurst) {
      XLY.Combat.spawnBurst(state, x, y, col, 10, 145);
    }
  }

  function spawnLootOrbs(state, fromX, fromY, items) {
    if (!state || !Array.isArray(items) || items.length === 0) return;
    if (!state.lootOrbs) state.lootOrbs = [];
    let idx = 0;
    for (const it of items) {
      const count = Math.max(1, Math.min(4, Math.floor(Number(it.count) || 1)));
      for (let k = 0; k < count; k++) {
        const ang = (Math.PI * 2 * (idx + 0.5)) / Math.max(3, items.length * 2) + (Math.random() - 0.5) * 0.45;
        const spd = 75 + Math.random() * 85;
        state.lootOrbs.push({
          icon: it.icon || '✦',
          color: it.color || '#fde047',
          x: fromX,
          y: fromY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          z: 8,
          vz: 145 + Math.random() * 65,
          age: 0,
          delay: 0.24 + idx * 0.055,
          pitchIdx: idx
        });
        idx++;
      }
    }
  }

  // ==================== Live On-Canvas Fishing State Machine ====================
  function isFishingActive(state) {
    return Boolean(state && state.fishing && state.fishing.phase);
  }

  function startFishing(state, spotPed) {
    if (!state || !state.player || !spotPed) return false;
    const spotType = spotPed.spotType || 'shallows';
    const baitActive = (state.fishingBaitLeft || 0) > 0;
    if (baitActive) state.fishingBaitLeft = Math.max(0, state.fishingBaitLeft - 1);
    const bobX = spotPed.castX || (spotPed.x - 120);
    const bobY = spotPed.castY || spotPed.y;
    const speedMap = { shallows: 98, deep: 124, abyss: 146 };

    state.fishing = {
      phase: 'casting',
      spotId: spotPed.id,
      spotType,
      spotLabel: spotPed.label,
      baitActive,
      fromX: state.player.x,
      fromY: state.player.y - 6,
      targetX: bobX,
      targetY: bobY,
      bobX: state.player.x,
      bobY: state.player.y - 6,
      timer: 0,
      waitDuration: 1.05 + Math.random() * 1.1,
      nibbleDone: false,
      earlyHookBonus: false,
      cursor: 18,
      cursorDir: 1,
      cursorSpeed: speedMap[spotType] || 110,
      goldHalf: baitActive ? 10 : 7,
      goodHalf: baitActive ? 24 : 20,
      catchResult: null,
      fishLeapProgress: 0
    };
    state.player.aimAngle = Math.atan2(bobY - state.player.y, bobX - state.player.x);
    spotPed.bounceTimer = 0.28;
    if (XLY.Audio && XLY.Audio.playFishingCast) XLY.Audio.playFishingCast();
    spawnInteractFx(state, spotPed.x, spotPed.y, spotPed.color || '#38bdf8');
    return true;
  }

  function cancelFishing(state) {
    if (!state || !state.fishing) return false;
    state.fishing = null;
    return true;
  }

  function handleFishingAction(state) {
    const f = state && state.fishing;
    if (!f) return false;
    if (f.phase === 'waiting') {
      if (XLY.Combat && XLY.Combat.addFloat) {
        XLY.Combat.addFloat(state, f.bobX, f.bobY - 22, '太早啦，等鱼咬钩！', '#94a3b8', 13);
      }
      if (XLY.Audio) XLY.Audio.playUiClick();
      return true;
    }
    if (f.phase === 'bite') {
      f.phase = 'reeling';
      f.timer = 0;
      f.earlyHookBonus = true;
      f.goldHalf = Math.min(14, f.goldHalf + 2.5);
      f.cursor = 20;
      f.cursorDir = 1;
      if (XLY.Audio && XLY.Audio.playSplash) XLY.Audio.playSplash();
      if (XLY.Combat && XLY.Combat.spawnBurst) XLY.Combat.spawnBurst(state, f.bobX, f.bobY, '#fde047', 14, 150);
      if (XLY.Combat && XLY.Combat.addFloat) XLY.Combat.addFloat(state, f.bobX, f.bobY - 32, '🎯 稳准咬钩！', '#fde047', 16);
      return true;
    }
    if (f.phase === 'reeling') {
      const distMid = Math.abs(f.cursor - 50);
      const quality = distMid <= f.goldHalf ? 'perfect' : (distMid <= f.goodHalf ? 'good' : 'miss');
      const res = XLY.Indie ? XLY.Indie.resolveFishCatch(XLY.Save.data, quality, { spotType: f.spotType, baitActive: f.baitActive }) : { ok: false, message: '未加载渔获模块' };
      f.catchResult = res;
      f.phase = 'catch_reveal';
      f.timer = 1.32;
      f.fishLeapProgress = 0;
      if (res.ok) {
        if (XLY.Audio) {
          if (quality === 'perfect' && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(3);
          else if (XLY.Audio.playRelic) XLY.Audio.playRelic();
        }
        if (XLY.Combat && XLY.Combat.spawnBurst) {
          XLY.Combat.spawnBurst(state, f.bobX, f.bobY, quality === 'perfect' ? '#fde047' : '#38bdf8', 22, 220);
        }
        const orbs = [{ icon: '🍖', color: '#fb923c', count: Math.min(3, Math.max(1, Math.ceil(res.ingredientsGain / 3))) }];
        if (res.bonus) {
          if (res.bonus.wood) orbs.push({ icon: '🪵', color: '#d97706', count: 1 });
          if (res.bonus.alloy) orbs.push({ icon: '🔩', color: '#94a3b8', count: 1 });
          if (res.bonus.crystal) orbs.push({ icon: '⚡', color: '#38bdf8', count: 1 });
          if (res.bonus.shards) orbs.push({ icon: '✦', color: '#c084fc', count: 2 });
          if (res.bonus.faith) orbs.push({ icon: '🙏', color: '#fde047', count: 1 });
        }
        spawnLootOrbs(state, f.bobX, f.bobY, orbs);
        const bucket = state.currentRoom && state.currentRoom.pedestals.find((p) => p.npcType === 'fish_bucket');
        if (bucket) bucket.bounceTimer = 0.45;
        if (XLY.Combat && XLY.Combat.addFloat) {
          const tag = quality === 'perfect' ? '🌟 完美提竿！' : '✨ 成功上钩！';
          XLY.Combat.addFloat(state, state.player.x, state.player.y - 54, `${tag} ${res.fish.icon} ${res.fish.name} (+${res.ingredientsGain}食材)`, quality === 'perfect' ? '#fde047' : '#6ee7b7', 16);
        }
      } else {
        if (XLY.Audio) XLY.Audio.playUiClick();
        if (XLY.Combat && XLY.Combat.addFloat) {
          XLY.Combat.addFloat(state, f.bobX, f.bobY - 28, '脱钩逃跑啦…', '#fb7185', 15);
        }
      }
      return true;
    }
    if (f.phase === 'catch_reveal') {
      state.fishing = null;
      return true;
    }
    return false;
  }

  function updateFishing(state, dt) {
    const f = state.fishing;
    if (!f) return;
    const room = state.currentRoom;
    f.timer += dt;

    if (f.phase === 'casting') {
      const p = Math.min(1, f.timer / 0.42);
      f.bobX = f.fromX + (f.targetX - f.fromX) * p;
      f.bobY = f.fromY + (f.targetY - f.fromY) * p - Math.sin(p * Math.PI) * 68;
      if (p >= 1) {
        f.bobX = f.targetX;
        f.bobY = f.targetY;
        f.phase = 'waiting';
        f.timer = 0;
        if (XLY.Audio && XLY.Audio.playSplash) XLY.Audio.playSplash();
        if (room && room.ripples) room.ripples.push({ x: f.bobX, y: f.bobY, r: 6, maxR: 48, life: 0.85, maxLife: 0.85, color: '#67e8f9' });
        if (XLY.Combat && XLY.Combat.spawnBurst) XLY.Combat.spawnBurst(state, f.bobX, f.bobY, '#bae6fd', 10, 95);
      }
    } else if (f.phase === 'waiting') {
      if (room && Array.isArray(room.swimFish)) {
        let closest = null;
        let minD = 9999;
        for (const sf of room.swimFish) {
          const d = Math.hypot(sf.x - f.bobX, sf.y - f.bobY);
          if (d < minD) { minD = d; closest = sf; }
        }
        if (closest) {
          const ang = Math.atan2(f.bobY - closest.y, f.bobX - closest.x);
          closest.vx += Math.cos(ang) * dt * 65;
          closest.vy += Math.sin(ang) * dt * 65;
          closest.attracted = true;
        }
      }
      if (!f.nibbleDone && f.timer >= f.waitDuration * 0.55) {
        f.nibbleDone = true;
        if (room && room.ripples) room.ripples.push({ x: f.bobX, y: f.bobY, r: 4, maxR: 34, life: 0.65, maxLife: 0.65, color: '#fde047' });
      }
      if (f.timer >= f.waitDuration) {
        f.phase = 'bite';
        f.timer = 0;
        if (XLY.Audio && XLY.Audio.playBiteAlert) XLY.Audio.playBiteAlert();
        if (room && room.ripples) room.ripples.push({ x: f.bobX, y: f.bobY, r: 6, maxR: 58, life: 0.75, maxLife: 0.75, color: '#fde047' });
      }
    } else if (f.phase === 'bite') {
      if (f.timer >= 0.95) {
        // Auto-transition to reeling even if player blinked, without early bonus
        f.phase = 'reeling';
        f.timer = 0;
        f.cursor = 14;
        f.cursorDir = 1;
      }
    } else if (f.phase === 'reeling') {
      f.cursor += f.cursorDir * dt * f.cursorSpeed;
      if (f.cursor >= 95) { f.cursor = 95; f.cursorDir = -1; }
      else if (f.cursor <= 5) { f.cursor = 5; f.cursorDir = 1; }
    } else if (f.phase === 'catch_reveal') {
      f.fishLeapProgress = Math.min(1, f.fishLeapProgress + dt * 1.45);
      // Note: timer counts down from 1.32 in handleFishingAction, so adjust cleanly
      f.timer -= dt * 2; // undo +dt added at top of updateFishing -> net -dt
      if (f.timer <= 0) {
        state.fishing = null;
      }
    }
  }

  // ==================== Live On-Canvas Cooking State Machine ====================
  function isCookingActive(state) {
    return Boolean(state && state.cooking && state.cooking.phase);
  }

  function selectKitchenMeal(state, mealId) {
    if (!state || !XLY.Indie) return { ok: false, error: '未加载食谱' };
    const meal = XLY.Indie.MEALS.find((m) => m.id === mealId);
    if (!meal) return { ok: false, error: '未知料理' };
    if (!state.kitchenPrep) state.kitchenPrep = { mealId: null, spiced: false };
    state.kitchenPrep.mealId = mealId;
    if (XLY.Audio && XLY.Audio.playUiClick) XLY.Audio.playUiClick();
    if (state.player) {
      spawnInteractFx(state, state.player.x, state.player.y - 10, meal.color || '#fbbf24');
      if (XLY.Combat && XLY.Combat.addFloat) {
        XLY.Combat.addFloat(state, state.player.x, state.player.y - 48, `端起备菜：${meal.icon} ${meal.name}`, meal.color || '#fde047', 14);
      }
    }
    return { ok: true, meal };
  }

  function grabKitchenSpice(state) {
    if (!state) return false;
    if (!state.kitchenPrep) state.kitchenPrep = { mealId: null, spiced: false };
    state.kitchenPrep.spiced = true;
    const rack = state.currentRoom && state.currentRoom.pedestals.find((p) => p.npcType === 'spice_rack');
    if (rack) rack.bounceTimer = 0.35;
    if (XLY.Audio && XLY.Audio.playOrbPop) XLY.Audio.playOrbPop(3);
    spawnInteractFx(state, rack ? rack.x : state.player.x, rack ? rack.y : state.player.y, '#fb7185');
    if (XLY.Combat && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, state.player.x, state.player.y - 48, '🌶 秘制香料就绪！（火候区加宽 & 额外信仰）', '#fb7185', 14);
    }
    return true;
  }

  function startCooking(state, mealId) {
    if (!state || !XLY.Indie || !state.player) return { ok: false, error: '不可烹饪' };
    const ind = XLY.Indie.ensureIndie(XLY.Save.data);
    const chosenId = mealId || (state.kitchenPrep && state.kitchenPrep.mealId);
    const meal = XLY.Indie.MEALS.find((m) => m.id === chosenId);
    if (!meal) return { ok: false, error: '请先选择要烹制的料理' };
    if ((ind.ingredients || 0) < meal.costIngredients) {
      if (XLY.Combat && XLY.Combat.addFloat) {
        XLY.Combat.addFloat(state, state.player.x, state.player.y - 44, `食材不足（需 🍖${meal.costIngredients}，先去钓港吧！）`, '#fb7185', 14);
      }
      return { ok: false, error: `鲜鱼食材不足（需 🍖${meal.costIngredients}）` };
    }
    const spiced = Boolean(state.kitchenPrep && state.kitchenPrep.spiced);
    const pot = state.currentRoom && state.currentRoom.pedestals.find((p) => p.npcType === 'cauldron');
    const potX = pot ? pot.x : 544;
    const potY = pot ? pot.y : 348;

    state.cooking = {
      phase: 'toss_in',
      mealId: meal.id,
      meal,
      spiced,
      potX,
      potY,
      fromX: state.player.x,
      fromY: state.player.y - 16,
      timer: 0,
      stage: 1,
      totalStages: 2,
      perfectHits: 0,
      cursor: 16,
      cursorDir: 1,
      cursorSpeed: 108,
      zoneHalf: spiced ? 20 : 14,
      result: null,
      lidOffset: 0
    };
    if (pot) pot.bounceTimer = 0.35;
    if (XLY.Audio && XLY.Audio.playSizzle) XLY.Audio.playSizzle();
    spawnInteractFx(state, potX, potY, '#fb923c');
    return { ok: true, meal };
  }

  function cancelCooking(state) {
    if (!state || !state.cooking) return false;
    state.cooking = null;
    return true;
  }

  function handleCookingAction(state) {
    const ck = state && state.cooking;
    if (!ck) return false;
    if (ck.phase === 'simmer_flip') {
      const distMid = Math.abs(ck.cursor - 50);
      const isPerfect = distMid <= ck.zoneHalf;
      if (isPerfect) ck.perfectHits++;
      const pot = state.currentRoom && state.currentRoom.pedestals.find((p) => p.npcType === 'cauldron');
      if (pot) pot.bounceTimer = 0.42;
      ck.lidOffset = 22;
      if (XLY.Audio && XLY.Audio.playWokToss) XLY.Audio.playWokToss();
      if (XLY.Combat && XLY.Combat.spawnBurst) {
        XLY.Combat.spawnBurst(state, ck.potX, ck.potY - 12, isPerfect ? '#fde047' : '#fb923c', isPerfect ? 20 : 12, 190);
      }
      if (XLY.Combat && XLY.Combat.addFloat) {
        XLY.Combat.addFloat(state, ck.potX, ck.potY - 62, isPerfect ? '🔥 火候绝佳！' : '👌 稳稳翻炒！', isPerfect ? '#fde047' : '#fdba74', 16);
      }
      if (ck.stage < ck.totalStages) {
        ck.stage++;
        ck.cursor = 14;
        ck.cursorDir = 1;
        ck.cursorSpeed += 26;
      } else {
        const perfect = ck.perfectHits >= ck.totalStages;
        const res = XLY.Indie.cookMeal(XLY.Save.data, ck.mealId, { perfect, spiced: ck.spiced });
        ck.result = res;
        ck.phase = 'plate_reveal';
        ck.timer = 1.38;
        state.kitchenPrep = { mealId: null, spiced: false };
        if (state.currentRoom && state.currentRoom.type === 'hub_kitchen') {
          state.currentRoom.diningCheers = 2.6;
        }
        const tbl = state.currentRoom && state.currentRoom.pedestals.find((p) => p.npcType === 'banquet_table');
        if (tbl) tbl.bounceTimer = 0.5;
        if (res.ok) {
          if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(perfect ? 3 : 2);
          const orbs = [{ icon: ck.meal.icon, color: ck.meal.color, count: 1 }];
          if (res.faithBonus > 0) orbs.push({ icon: '🙏', color: '#fde047', count: 2 });
          if (res.refunded > 0) orbs.push({ icon: '🍖', color: '#fb923c', count: 1 });
          spawnLootOrbs(state, ck.potX, ck.potY - 10, orbs);
          if (XLY.Combat && XLY.Combat.addFloat) {
            const pTxt = perfect ? `★特级出锅！${ck.meal.name}` : `出锅啦！${ck.meal.name}`;
            const extra = res.faithBonus > 0 ? ` · 🙏+${res.faithBonus}` : '';
            XLY.Combat.addFloat(state, ck.potX, ck.potY - 76, `${pTxt}${extra}`, perfect ? '#fde047' : '#6ee7b7', 17);
          }
          if (state.player && XLY.Combat && XLY.Combat.recomputeStats) {
            XLY.Combat.recomputeStats(state.player, XLY.Save.data);
          }
        }
      }
      return true;
    }
    if (ck.phase === 'plate_reveal') {
      state.cooking = null;
      return true;
    }
    return false;
  }

  function updateCooking(state, dt) {
    const ck = state.cooking;
    if (!ck) return;
    ck.lidOffset = Math.max(0, (ck.lidOffset || 0) - dt * 65);
    if (ck.phase === 'toss_in') {
      ck.timer += dt;
      if (ck.timer >= 0.62) {
        ck.phase = 'simmer_flip';
        ck.timer = 0;
        if (XLY.Audio && XLY.Audio.playSizzle) XLY.Audio.playSizzle();
      }
    } else if (ck.phase === 'simmer_flip') {
      ck.cursor += ck.cursorDir * dt * ck.cursorSpeed;
      if (ck.cursor >= 94) { ck.cursor = 94; ck.cursorDir = -1; }
      else if (ck.cursor <= 6) { ck.cursor = 6; ck.cursorDir = 1; }
    } else if (ck.phase === 'plate_reveal') {
      ck.timer -= dt;
      if (ck.timer <= 0) state.cooking = null;
    }
  }

  // ==================== Live In-World Citadel Actions ====================
  function pushWorldAnim(state, anim) {
    if (!state.worldAnims) state.worldAnims = [];
    state.worldAnims.push({ ...anim, timer: 0, hitCount: 0 });
  }

  function buildPlotInWorld(state, plotIdx, buildingId) {
    if (!XLY.City) return { ok: false, error: '未加载聚落系统' };
    const res = XLY.City.buildOnPlot(XLY.Save.data, plotIdx, buildingId);
    if (!res.ok) return res;
    syncCitadelRoom(state.currentRoom, XLY.Save.data);
    const ped = state.currentRoom && state.currentRoom.pedestals.find((p) => (p.npcType === 'citadel_building' || p.npcType === 'citadel_plot') && p.plotIdx === plotIdx);
    if (ped) {
      ped.bounceTimer = 0.55;
      pushWorldAnim(state, { kind: 'build_hammer', x: ped.x, y: ped.y, duration: 0.68, color: res.def.color || '#fde047' });
      spawnInteractFx(state, ped.x, ped.y, res.def.color || '#fde047');
    }
    if (XLY.Audio && XLY.Audio.playHammer) XLY.Audio.playHammer();
    if (state.player && XLY.Combat && XLY.Combat.recomputeStats) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
    if (XLY.Combat && XLY.Combat.addFloat && ped) {
      XLY.Combat.addFloat(state, ped.x, ped.y - 46, `🔨 建成 ${res.def.icon} ${res.def.name}！`, '#fde047', 16);
    }
    return res;
  }

  function upgradePlotInWorld(state, plotIdx) {
    if (!XLY.City) return { ok: false, error: '未加载聚落系统' };
    const res = XLY.City.upgradePlot(XLY.Save.data, plotIdx);
    if (!res.ok) return res;
    syncCitadelRoom(state.currentRoom, XLY.Save.data);
    const ped = state.currentRoom && state.currentRoom.pedestals.find((p) => (p.npcType === 'citadel_building' || p.npcType === 'citadel_plot') && p.plotIdx === plotIdx);
    if (ped) {
      ped.bounceTimer = 0.6;
      pushWorldAnim(state, { kind: 'build_hammer', x: ped.x, y: ped.y, duration: 0.68, color: '#fde047' });
      spawnInteractFx(state, ped.x, ped.y, '#fde047');
    }
    if (XLY.Audio && XLY.Audio.playHammer) XLY.Audio.playHammer();
    if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(2);
    if (state.player && XLY.Combat && XLY.Combat.recomputeStats) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
    if (XLY.Combat && XLY.Combat.addFloat && ped) {
      XLY.Combat.addFloat(state, ped.x, ped.y - 48, `⬆ ${res.def.name} 升至 Lv.${res.plot.level}！`, '#fde047', 16);
    }
    return res;
  }

  function demolishPlotInWorld(state, plotIdx) {
    if (!XLY.City) return { ok: false, error: '未加载聚落系统' };
    const oldPed = state.currentRoom && state.currentRoom.pedestals.find((p) => (p.npcType === 'citadel_building' || p.npcType === 'citadel_plot') && p.plotIdx === plotIdx);
    const ox = oldPed ? oldPed.x : (state.player ? state.player.x : 544);
    const oy = oldPed ? oldPed.y : (state.player ? state.player.y : 352);
    const res = XLY.City.demolishPlot(XLY.Save.data, plotIdx);
    if (!res.ok) return res;
    syncCitadelRoom(state.currentRoom, XLY.Save.data);
    spawnInteractFx(state, ox, oy, '#94a3b8');
    spawnLootOrbs(state, ox, oy, [
      { icon: '🪵', color: '#d97706', count: 1 },
      { icon: '🔩', color: '#94a3b8', count: 1 }
    ]);
    if (XLY.Audio) XLY.Audio.playUiClick();
    if (state.player && XLY.Combat && XLY.Combat.recomputeStats) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
    return res;
  }

  // ==================== Cult-of-the-Lamb Freeform Citadel Placement ====================
  function startFreeBuild(state, buildingId) {
    if (!XLY.City || !XLY.City.BUILDINGS[buildingId]) return false;
    const p = state.player;
    const tx = p ? Math.round(p.x + Math.cos(p.aimAngle || 0) * 72) : 544;
    const ty = p ? Math.round(p.y + Math.sin(p.aimAngle || 0) * 72) : 352;
    const v = XLY.City.validatePlacement(XLY.Save.data, tx, ty, -1);
    state.citadelBuild = { mode: 'place', buildingId, plotIdx: -1, x: v.x, y: v.y, valid: v.ok, reason: v.reason || '' };
    return true;
  }

  function startMoveBuilding(state, plotIdx) {
    if (!XLY.City) return false;
    const city = XLY.City.ensureCity(XLY.Save.data);
    const plot = city.plots[plotIdx];
    if (!plot || !XLY.City.BUILDINGS[plot.id]) return false;
    state.citadelBuild = { mode: 'move', buildingId: plot.id, plotIdx, x: plot.x || 544, y: plot.y || 352, valid: true, reason: '' };
    return true;
  }

  function cancelFreeBuild(state) {
    if (!state || !state.citadelBuild) return false;
    state.citadelBuild = null;
    return true;
  }

  function updateFreeBuildCursor(state, targetX, targetY) {
    const cb = state && state.citadelBuild;
    if (!cb || !XLY.City) return;
    const v = XLY.City.validatePlacement(XLY.Save.data, targetX, targetY, cb.mode === 'move' ? cb.plotIdx : -1);
    cb.x = v.x;
    cb.y = v.y;
    cb.valid = v.ok;
    cb.reason = v.reason || '';
  }

  function confirmFreeBuild(state) {
    const cb = state && state.citadelBuild;
    if (!cb || !XLY.City) return { ok: false, error: '未处于建造模式' };
    if (!cb.valid) {
      if (XLY.Combat && XLY.Combat.addFloat) XLY.Combat.addFloat(state, cb.x, cb.y - 44, cb.reason || '该位置不可建造', '#fb7185', 14);
      if (XLY.Audio) XLY.Audio.playUiClick();
      return { ok: false, error: cb.reason || '该位置不可建造' };
    }
    let res;
    if (cb.mode === 'move') {
      res = XLY.City.movePlot(XLY.Save.data, cb.plotIdx, cb.x, cb.y);
    } else {
      res = XLY.City.buildAtPosition(XLY.Save.data, cb.buildingId, cb.x, cb.y);
    }
    if (!res.ok) {
      if (XLY.Combat && XLY.Combat.addFloat) XLY.Combat.addFloat(state, cb.x, cb.y - 44, res.error || '操作失败', '#fb7185', 14);
      return res;
    }
    state.citadelBuild = null;
    syncCitadelRoom(state.currentRoom, XLY.Save.data);
    pushWorldAnim(state, { kind: 'build_hammer', x: cb.x, y: cb.y, duration: 0.68, color: res.def.color || '#fde047' });
    spawnInteractFx(state, cb.x, cb.y, res.def.color || '#fde047');
    if (XLY.Audio && XLY.Audio.playHammer) XLY.Audio.playHammer();
    if (state.player && XLY.Combat && XLY.Combat.recomputeStats) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
    if (XLY.Combat && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, cb.x, cb.y - 46, cb.mode === 'move' ? `✋ 已迁移 ${res.def.icon} ${res.def.name}` : `🔨 自由建成 ${res.def.icon} ${res.def.name}！`, '#fde047', 16);
    }
    return res;
  }

  function harvestInWorld(state) {
    if (!XLY.City) return { ok: false, error: '未加载聚落系统' };
    const res = XLY.City.harvestProduction(XLY.Save.data);
    const crate = state.currentRoom && state.currentRoom.pedestals.find((p) => p.npcType === 'harvest_crate');
    if (crate) crate.bounceTimer = 0.45;
    if (!res.ok) {
      if (XLY.Combat && XLY.Combat.addFloat && crate) {
        XLY.Combat.addFloat(state, crate.x, crate.y - 38, '暂无新产出，稍后再来！', '#94a3b8', 13);
      }
      if (XLY.Audio) XLY.Audio.playUiClick();
      return res;
    }
    syncCitadelRoom(state.currentRoom, XLY.Save.data);
    const ox = crate ? crate.x : state.player.x;
    const oy = crate ? crate.y : state.player.y;
    spawnInteractFx(state, ox, oy, '#fbbf24');
    spawnLootOrbs(state, ox, oy, [
      { icon: '🪵', color: '#d97706', count: 2 },
      { icon: '🔩', color: '#94a3b8', count: 2 },
      { icon: '⚡', color: '#38bdf8', count: 1 },
      { icon: '🙏', color: '#fde047', count: 1 }
    ]);
    if (XLY.Audio && XLY.Audio.playVictoryFanfare) XLY.Audio.playVictoryFanfare();
    if (XLY.Combat && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, ox, oy - 48, `📦 收获 🪵+${res.gain.wood} 🔩+${res.gain.alloy} ⚡+${res.gain.crystal} 🙏+${res.gain.faith}`, '#6ee7b7', 15);
    }
    return res;
  }

  function inspireSurvivorInWorld(state, surv) {
    if (!XLY.City || !surv) return false;
    if ((surv.inspireCd || 0) > 0) {
      if (XLY.Combat && XLY.Combat.addFloat) {
        XLY.Combat.addFloat(state, surv.x, surv.y - 34, `${surv.name} 正干劲满满！`, '#fde68a', 13);
      }
      return true;
    }
    const r = XLY.City.inspireSurvivor(XLY.Save.data, surv.id);
    if (!r.ok) return false;
    surv.mood = r.survivor.mood;
    surv.loyalty = r.survivor.loyalty;
    surv.level = r.survivor.level;
    surv.hopTimer = 0.72;
    surv.inspireCd = 3.0;
    const lines = ['谢谢首领！干活更有劲啦！', '今天一定多搬点建材！', '只要有你在，末世就不冷！', '为了避难所，加油！'];
    surv.speech = lines[Math.floor(Math.random() * lines.length)];
    surv.speechTimer = 2.6;
    spawnInteractFx(state, surv.x, surv.y, '#fb7185');
    spawnLootOrbs(state, surv.x, surv.y - 8, [
      { icon: '🙏', color: '#fde047', count: 1 },
      { icon: '❤', color: '#fb7185', count: 1 }
    ]);
    if (XLY.Audio && XLY.Audio.playInspire) XLY.Audio.playInspire();
    if (XLY.Combat && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, surv.x, surv.y - 42, `✨ 鼓舞 ${surv.name}！🙏+${r.faithGain}`, '#fde047', 14);
    }
    return true;
  }

  function expeditionInteractInWorld(state) {
    if (!XLY.City) return { ok: false, error: '未加载聚落系统' };
    const city = XLY.City.ensureCity(XLY.Save.data);
    const gate = state.currentRoom && state.currentRoom.pedestals.find((p) => p.npcType === 'expedition_gate');
    const gx = gate ? gate.x : 970;
    const gy = gate ? gate.y : 472;
    if (gate) gate.bounceTimer = 0.45;

    if (city.expedition) {
      const cl = XLY.City.claimExpedition(XLY.Save.data, false);
      if (cl.ok) {
        syncCitadelRoom(state.currentRoom, XLY.Save.data);
        spawnInteractFx(state, gx, gy, '#fde047');
        spawnLootOrbs(state, gx, gy, [
          { icon: '🪵', color: '#d97706', count: 2 },
          { icon: '🔩', color: '#94a3b8', count: 2 },
          { icon: '⚡', color: '#38bdf8', count: 1 },
          { icon: '✦', color: '#c084fc', count: 2 }
        ]);
        if (XLY.Audio && XLY.Audio.playVictoryFanfare) XLY.Audio.playVictoryFanfare();
        if (XLY.Combat && XLY.Combat.addFloat) {
          XLY.Combat.addFloat(state, gx - 40, gy - 48, `🎁 凯旋！🪵${cl.reward.wood} 🔩${cl.reward.alloy} ⚡${cl.reward.crystal} ✦${cl.reward.shards}`, '#fde047', 15);
        }
        return cl;
      }
      if (XLY.Combat && XLY.Combat.addFloat) XLY.Combat.addFloat(state, gx - 30, gy - 42, cl.error, '#38bdf8', 13);
      if (XLY.Audio) XLY.Audio.playUiClick();
      return cl;
    }

    const st = XLY.City.startExpedition(XLY.Save.data);
    if (st.ok) {
      syncCitadelRoom(state.currentRoom, XLY.Save.data);
      pushWorldAnim(state, { kind: 'scout_sprint', x: gx - 110, y: gy, toX: gx + 30, duration: 0.65, color: '#38bdf8' });
      spawnInteractFx(state, gx, gy, '#38bdf8');
      if (XLY.Audio && XLY.Audio.playZoneWarp) XLY.Audio.playZoneWarp();
      if (XLY.Combat && XLY.Combat.addFloat) {
        XLY.Combat.addFloat(state, gx - 40, gy - 48, `🧭 已派遣 ${st.expedition.survivorName} 出发远征！`, '#38bdf8', 15);
      }
    }
    return st;
  }

  function channelRitualInWorld(state, ritualId) {
    if (!XLY.City) return { ok: false, error: '未加载聚落系统' };
    const r = XLY.City.enactRitual(XLY.Save.data, ritualId);
    if (!r.ok) return r;
    const altar = state.currentRoom && state.currentRoom.pedestals.find((p) => p.npcType === 'ritual_altar');
    const ax = altar ? altar.x : 544;
    const ay = altar ? altar.y : 108;
    if (altar) altar.bounceTimer = 0.65;
    pushWorldAnim(state, { kind: 'ritual_channel', x: ax, y: ay, duration: 1.15, color: r.ritual.color || '#c084fc' });
    spawnInteractFx(state, ax, ay, r.ritual.color || '#c084fc');
    if (r.ritual.instant && r.gain) {
      spawnLootOrbs(state, ax, ay, [
        { icon: '🪵', color: '#d97706', count: 2 },
        { icon: '🔩', color: '#94a3b8', count: 2 },
        { icon: '⚡', color: '#38bdf8', count: 2 }
      ]);
    }
    if (state.currentRoom && Array.isArray(state.currentRoom.citadelSurvivors)) {
      for (const s of state.currentRoom.citadelSurvivors) {
        s.hopTimer = 0.9;
        s.speech = '🙏 赐福降临！';
        s.speechTimer = 2.0;
      }
    }
    if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(3);
    if (state.player && XLY.Combat && XLY.Combat.recomputeStats) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
    if (XLY.Combat && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, ax, ay + 46, `✨ 仪式「${r.ritual.name}」已激活！`, r.ritual.color || '#fde047', 17);
    }
    syncCitadelRoom(state.currentRoom, XLY.Save.data);
    return r;
  }

  // ==================== Unified Activity & World Update ====================
  function isActivityActive(state) {
    return isFishingActive(state) || isCookingActive(state) || Boolean(state && state.citadelBuild);
  }

  function handleActivityAction(state) {
    if (state && state.citadelBuild) return Boolean(confirmFreeBuild(state).ok);
    if (isFishingActive(state)) return handleFishingAction(state);
    if (isCookingActive(state)) return handleCookingAction(state);
    return false;
  }

  function cancelActiveActivity(state) {
    const did = isActivityActive(state);
    cancelFishing(state);
    cancelCooking(state);
    cancelFreeBuild(state);
    return did;
  }

  function updateAmbientEffects(state, dt) {
    // Zone transition iris/ribbon
    if (state.zoneTransition) {
      state.zoneTransition.timer += dt;
      if (state.zoneTransition.timer >= state.zoneTransition.duration) {
        state.zoneTransition = null;
      }
    }

    // Magnetized loot orbs flying smoothly into hero
    if (Array.isArray(state.lootOrbs) && state.lootOrbs.length > 0 && state.player) {
      const p = state.player;
      state.lootOrbs = state.lootOrbs.filter((orb) => {
        orb.age += dt;
        if (orb.age < orb.delay) {
          orb.x += orb.vx * dt;
          orb.y += orb.vy * dt;
          orb.vx *= Math.pow(0.18, dt);
          orb.vy *= Math.pow(0.18, dt);
          orb.vz -= 440 * dt;
          orb.z = Math.max(0, orb.z + orb.vz * dt);
          return true;
        }
        const dx = p.x - orb.x;
        const dy = (p.y - 8) - orb.y;
        const d = Math.hypot(dx, dy);
        if (d < 22) {
          if (XLY.Audio && XLY.Audio.playOrbPop) XLY.Audio.playOrbPop(orb.pitchIdx);
          if (XLY.Combat && XLY.Combat.spawnBurst) XLY.Combat.spawnBurst(state, p.x, p.y - 8, orb.color, 5, 85);
          return false;
        }
        const pullSpd = 340 + (orb.age - orb.delay) * 900;
        orb.x += (dx / d) * pullSpd * dt;
        orb.y += (dy / d) * pullSpd * dt;
        orb.z *= Math.pow(0.05, dt);
        return true;
      });
    }

    // In-world scripted animations (hammering, ritual beam, scout sprint, campfire warmth)
    if (Array.isArray(state.worldAnims) && state.worldAnims.length > 0) {
      state.worldAnims = state.worldAnims.filter((a) => {
        a.timer += dt;
        if (a.kind === 'build_hammer') {
          const swingIdx = Math.floor(a.timer / 0.21);
          if (swingIdx > a.hitCount && swingIdx <= 2) {
            a.hitCount = swingIdx;
            if (XLY.Audio && XLY.Audio.playHammer) XLY.Audio.playHammer();
            if (XLY.Combat && XLY.Combat.spawnBurst) XLY.Combat.spawnBurst(state, a.x, a.y - 4, '#fde047', 10, 120);
          }
        }
        return a.timer < a.duration;
      });
    }
  }

  function updateHubWorld(state, rawDt) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt || 0.016));
    updateAmbientEffects(state, dt);

    const room = state.currentRoom;
    if (!room) return;

    // Pedestal squash-and-stretch bounce decay
    for (const ped of (room.pedestals || [])) {
      if (ped.bounceTimer && ped.bounceTimer > 0) {
        ped.bounceTimer = Math.max(0, ped.bounceTimer - dt);
      }
    }

    if (room.type === 'hub_fishing') {
      // Swimming fish & ripples
      if (Array.isArray(room.swimFish)) {
        for (const sf of room.swimFish) {
          sf.phase += dt * (sf.attracted ? 8.5 : 4.2);
          sf.attracted = false;
          sf.x += sf.vx * dt;
          sf.y += sf.vy * dt;
          if (sf.x < 92) { sf.x = 92; sf.vx = Math.abs(sf.vx); }
          else if (sf.x > 372) { sf.x = 372; sf.vx = -Math.abs(sf.vx); }
          if (sf.y < 102) { sf.y = 102; sf.vy = Math.abs(sf.vy); }
          else if (sf.y > 596) { sf.y = 596; sf.vy = -Math.abs(sf.vy); }
          const spd = Math.hypot(sf.vx, sf.vy);
          if (spd > 42) { sf.vx *= 42 / spd; sf.vy *= 42 / spd; }
          sf.angle = Math.atan2(sf.vy, sf.vx);
        }
      }
      if (Array.isArray(room.ripples)) {
        if (Math.random() < dt * 1.4) {
          room.ripples.push({
            x: 110 + Math.random() * 260,
            y: 110 + Math.random() * 480,
            r: 3,
            maxR: 26 + Math.random() * 18,
            life: 0.9,
            maxLife: 0.9,
            color: 'rgba(125, 211, 252, 0.5)'
          });
        }
        room.ripples = room.ripples.filter((rp) => {
          rp.life -= dt;
          rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 3.8);
          return rp.life > 0;
        });
      }
      updateFishing(state, dt);
    } else if (room.type === 'hub_kitchen') {
      if (room.diningCheers && room.diningCheers > 0) {
        room.diningCheers = Math.max(0, room.diningCheers - dt);
      }
      updateCooking(state, dt);
    } else if (room.type === 'hub_citadel' || room.type === 'hub') {
      if (room.type === 'hub_citadel' && state.citadelBuild && state.player && Math.hypot(state.player.vx || 0, state.player.vy || 0) > 15) {
        updateFreeBuildCursor(state, state.player.x + Math.cos(state.player.aimAngle || 0) * 76, state.player.y + Math.sin(state.player.aimAngle || 0) * 76);
      }
      if (Array.isArray(room.citadelSurvivors)) {
        for (const s of room.citadelSurvivors) {
          s.phase += dt * 4.5;
          if (s.hopTimer > 0) s.hopTimer = Math.max(0, s.hopTimer - dt);
          if (s.inspireCd > 0) s.inspireCd = Math.max(0, s.inspireCd - dt);
          if (s.speechTimer > 0) s.speechTimer = Math.max(0, s.speechTimer - dt);
          const dx = s.targetX - s.x;
          const dy = s.targetY - s.y;
          const d = Math.hypot(dx, dy);
          if (d < 8) {
            s.waitTimer -= dt;
            if (s.waitTimer <= 0) {
              if (room.type === 'hub') {
                const ang = Math.random() * Math.PI * 2;
                const rad = 115 + Math.random() * 75;
                s.targetX = C.CENTER_X + Math.cos(ang) * rad * 1.15;
                s.targetY = C.CENTER_Y + 24 + Math.sin(ang) * rad * 0.62;
              } else {
                s.targetX = 180 + Math.random() * 720;
                s.targetY = 168 + Math.random() * 420;
              }
              s.waitTimer = 1.6 + Math.random() * 2.8;
            }
          } else {
            s.x += (dx / d) * s.speed * dt;
            s.y += (dy / d) * s.speed * dt;
          }
        }
      }
    }
  }

  function grantCitizenGiftInWorld(state, surv) {
    if (!state || !surv || surv.giftedThisVisit) return false;
    const save = XLY.Save && XLY.Save.data;
    if (!save) return false;
    surv.giftedThisVisit = true;
    surv.hopTimer = 0.85;
    surv.speech = '一点小心意，请务必收下！';
    surv.speechTimer = 2.6;
    const tr = surv.trait || 'artisan';
    let label = '🪵+10 木材';
    let orbs = [{ icon: '🪵', color: '#d97706', count: 2 }];
    if (tr === 'mechanic') {
      if (XLY.City) XLY.City.addResources(save, { alloy: 8 });
      label = '🔩+8 合金'; orbs = [{ icon: '🔩', color: '#94a3b8', count: 2 }];
    } else if (tr === 'scavenger') {
      save.shards = (save.shards || 0) + 8;
      if (XLY.Save.persist) XLY.Save.persist(save);
      label = '✦+8 灵魂碎片'; orbs = [{ icon: '✦', color: '#c084fc', count: 2 }];
    } else if (tr === 'oracle') {
      if (XLY.City) XLY.City.addResources(save, { crystal: 4 });
      label = '⚡+4 晶核'; orbs = [{ icon: '⚡', color: '#38bdf8', count: 2 }];
    } else if (tr === 'medic' && XLY.Indie) {
      XLY.Indie.ensureIndie(save).ingredients += 3;
      if (XLY.Save.persist) XLY.Save.persist(save);
      label = '🍖+3 鲜鱼食材'; orbs = [{ icon: '🍖', color: '#fb923c', count: 2 }];
    } else if (tr === 'zealot') {
      if (XLY.City) XLY.City.addResources(save, { faith: 14 });
      label = '🙏+14 信念'; orbs = [{ icon: '🙏', color: '#fde047', count: 2 }];
    } else {
      if (XLY.City) XLY.City.addResources(save, { wood: 10 });
    }
    spawnInteractFx(state, surv.x, surv.y, '#fde047');
    spawnLootOrbs(state, surv.x, surv.y - 8, orbs);
    if (XLY.Audio && XLY.Audio.playInspire) XLY.Audio.playInspire();
    if (XLY.Combat && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, surv.x, surv.y - 44, `🎁 收到 ${surv.name} 的赠礼：${label}`, '#fde047', 14);
    }
    return true;
  }

  function treatCitizenInWorld(state, surv) {
    if (!state || !surv || !XLY.Indie || !XLY.City) return { ok: false, error: '不可加餐' };
    const save = XLY.Save && XLY.Save.data;
    const ind = XLY.Indie.ensureIndie(save);
    if ((ind.ingredients || 0) < 2) {
      if (XLY.Combat && XLY.Combat.addFloat) XLY.Combat.addFloat(state, surv.x, surv.y - 38, '食材不足（需 🍖2）', '#fb7185', 13);
      return { ok: false, error: '鲜鱼食材不足（需 🍖2）' };
    }
    ind.ingredients -= 2;
    const city = XLY.City.ensureCity(save);
    const target = city.survivors.find((x) => x.id === surv.id);
    if (target) {
      target.mood = 100;
      target.loyalty = Math.min(100, (target.loyalty || 70) + 22);
      surv.mood = target.mood;
      surv.loyalty = target.loyalty;
    }
    XLY.City.addResources(save, { faith: 14 });
    if (XLY.Save.persist) XLY.Save.persist(save);
    surv.hopTimer = 0.9;
    surv.speech = '哇——太好吃啦！谢谢首领！';
    surv.speechTimer = 2.8;
    spawnInteractFx(state, surv.x, surv.y, '#fb7185');
    spawnLootOrbs(state, surv.x, surv.y - 8, [
      { icon: '❤', color: '#fb7185', count: 2 },
      { icon: '🙏', color: '#fde047', count: 2 }
    ]);
    if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(2);
    if (XLY.Combat && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, surv.x, surv.y - 46, `🍖 投喂 ${surv.name}！士气100% · 忠诚+22 · 🙏+14`, '#6ee7b7', 14);
    }
    return { ok: true };
  }

  // ==================== Live Hub Special Events (8 Sanctuary Encounters) ====================
  function spawnHubEvent(state, forcedId) {
    if (!state || !state.floor || !state.floor.rooms || !XLY.StoryData || !Array.isArray(XLY.StoryData.HUB_EVENTS)) return null;
    const list = XLY.StoryData.HUB_EVENTS;
    let ev = null;
    if (forcedId) {
      ev = list.find((x) => x.id === forcedId);
    } else {
      const zoneFeatMap = { hub_fishing: 'fishing', hub_kitchen: 'kitchen', hub_citadel: 'citadel' };
      const avail = list.filter((x) => {
        const fid = zoneFeatMap[x.zoneKey];
        if (!fid || !XLY.Progression || !XLY.Progression.getHubFeatureUnlockState) return true;
        return XLY.Progression.getHubFeatureUnlockState(fid, XLY.Save && XLY.Save.data).unlocked;
      });
      const pool = avail.length > 0 ? avail : list.filter((x) => x.zoneKey === 'hub');
      ev = pool[Math.floor(Math.random() * pool.length)] || list[0];
    }
    if (!ev) return null;
    Object.keys(state.floor.rooms).forEach((rk) => {
      const rm = state.floor.rooms[rk];
      if (rm && Array.isArray(rm.pedestals)) {
        rm.pedestals = rm.pedestals.filter((pd) => pd.npcType !== 'hub_event');
      }
    });
    const targetRoom = state.floor.rooms[ev.zoneKey] || state.floor.rooms.hub;
    if (!targetRoom) return null;
    targetRoom.pedestals.push({
      id: 'hub_event_actor',
      isHubStation: true,
      npcType: 'hub_event',
      eventId: ev.id,
      x: ev.x,
      y: ev.y,
      icon: ev.icon,
      label: `⚡ ${ev.title}`,
      desc: `${ev.desc} · 按 [E] 处理事件`,
      color: ev.color || '#fde047',
      taken: false
    });
    state.hubEvent = { id: ev.id, def: ev, zoneKey: targetRoom.key || ev.zoneKey, x: ev.x, y: ev.y, resolved: false };
    return state.hubEvent;
  }

  function resolveHubEventChoice(state, choiceIdx) {
    const he = state && state.hubEvent;
    if (!he || he.resolved || !XLY.Save || !XLY.Save.data) return { ok: false, error: '无活跃事件' };
    const save = XLY.Save.data;
    const city = XLY.City ? XLY.City.ensureCity(save) : null;
    const ind = XLY.Indie ? XLY.Indie.ensureIndie(save) : null;
    const idx = Math.max(0, Math.min(2, Math.floor(Number(choiceIdx) || 0)));
    let summary = '事件已处理';
    let orbs = [{ icon: '✦', color: '#fde047', count: 2 }];

    if (he.id === 'wandering_smuggler') {
      if (idx === 0 && (save.shards || 0) >= 20 && city) {
        save.shards -= 20; XLY.City.addResources(save, { wood: 32, alloy: 24, crystal: 8 });
        summary = '交易达成：🪵+32 🔩+24 ⚡+8'; orbs = [{ icon: '🪵', color: '#d97706', count: 2 }, { icon: '🔩', color: '#94a3b8', count: 2 }];
      } else if (idx === 2 && city) {
        XLY.City.addResources(save, { faith: 22 }); city.survivors.forEach((s) => { s.mood = Math.min(100, (s.mood || 80) + 15); });
        summary = '已驱离走私客：🙏+22 · 士气+15';
      } else {
        save.shards = (save.shards || 0) + 18; summary = '获得废土情报：✦+18 碎片';
      }
    } else if (he.id === 'refugee_knock') {
      if (idx === 0 && city) {
        const rec = XLY.City.recruitSurvivor(save, true);
        if (rec.ok) summary = `欢迎新子民「${rec.survivor.name}」加入聚落！`;
        else { XLY.City.addResources(save, { wood: 24, faith: 18 }); summary = '营舍已满，流民赠礼：🪵+24 🙏+18'; }
      } else if (idx === 1 && ind && (ind.ingredients || 0) >= 2 && city) {
        ind.ingredients -= 2; save.shards = (save.shards || 0) + 30; XLY.City.addResources(save, { faith: 24 });
        city.survivors.forEach((s) => { s.mood = 100; });
        summary = '暖汤款待：全员士气100% · ✦+30 🙏+24';
      } else if (city) {
        XLY.City.addResources(save, { wood: 14, alloy: 10 }); summary = '赠礼：🪵+14 🔩+10';
      }
    } else if (he.id === 'meteor_fall') {
      if (idx === 0 && city) { XLY.City.addResources(save, { crystal: 12 }); save.shards = (save.shards || 0) + 24; summary = '开采星陨：⚡+12 ✦+24'; }
      else if (idx === 1) { save.activeBlessing = 'blessing_crit'; save.shards = (save.shards || 0) + 16; summary = '解析星陨：暴击赐福激活 · ✦+16'; }
      else if (city) { XLY.City.addResources(save, { faith: 26, alloy: 14 }); summary = '安全封印：🙏+26 🔩+14'; }
    } else if (he.id === 'citizen_dispute' && city) {
      if (idx === 0) { XLY.City.addResources(save, { wood: 32, alloy: 20 }); summary = '扩建工坊：🪵+32 🔩+20'; }
      else if (idx === 1) { XLY.City.addResources(save, { faith: 36 }); city.survivors.forEach((s) => { s.loyalty = Math.min(100, (s.loyalty || 70) + 8); }); summary = '圣坛祈愿：🙏+36 · 忠诚+8'; }
      else if (ind && (ind.ingredients || 0) >= 2) {
        ind.ingredients -= 2; save.shards = (save.shards || 0) + 25;
        city.survivors.forEach((s) => { s.mood = 100; s.loyalty = Math.min(100, (s.loyalty || 70) + 15); });
        summary = '和解宴：士气100% · 忠诚+15 · ✦+25';
      } else { XLY.City.addResources(save, { faith: 18 }); summary = '平息争执：🙏+18'; }
    } else if (he.id === 'abyss_whisperer') {
      if (idx === 0 && city && (city.resources.faith || 0) >= 18) {
        city.resources.faith -= 18; save.shards = (save.shards || 0) + 48; save.activeBlessing = 'blessing_fury';
        summary = '暗影契约：✦+48 · 狂怒赐福激活！';
      } else if (idx === 1 && city) {
        XLY.City.addResources(save, { crystal: 8, faith: 16 }); summary = '驱散低语：⚡+8 🙏+16';
      } else { save.shards = (save.shards || 0) + 10; summary = '淡然拒绝：✦+10'; }
    } else if (he.id === 'bountiful_shoal') {
      if (idx === 0 && ind) { state.fishingBaitLeft = (state.fishingBaitLeft || 0) + 5; ind.ingredients = (ind.ingredients || 0) + 4; summary = '鱼汛收获：✨诱饵+5 · 🍖+4'; }
      else if (idx === 1 && ind && city) { ind.ingredients = (ind.ingredients || 0) + 6; XLY.City.addResources(save, { wood: 15 }); summary = '撒网丰收：🍖+6 🪵+15'; }
      else if (city) { XLY.City.addResources(save, { faith: 24 }); city.survivors.forEach((s) => { s.mood = Math.min(100, (s.mood || 80) + 12); }); summary = '全营共享：🙏+24 · 士气+12'; }
    } else if (he.id === 'master_chef_visit') {
      if (idx === 0 && city && (city.resources.wood || 0) >= 14 && ind) {
        city.resources.wood -= 14;
        const m = XLY.Indie.MEALS.find((x) => x.id === 'meal_crimson_pot') || XLY.Indie.MEALS[0];
        ind.activeMeal = { id: m.id, name: m.name, icon: m.icon, desc: m.desc, mods: m.mods, badge: '★厨神' };
        XLY.City.addResources(save, { faith: 15 });
        summary = '厨神秘制：获「赤焰炖锅」出征增益 · 🙏+15';
      } else if (idx === 1 && ind && (ind.ingredients || 0) >= 2 && city) {
        ind.ingredients -= 2; save.shards = (save.shards || 0) + 36; XLY.City.addResources(save, { faith: 16 });
        summary = '交换秘料：✦+36 · 🙏+16';
      } else if (ind) { ind.ingredients = (ind.ingredients || 0) + 3; summary = '旁观偷师：🍖+3 鲜鱼食材'; }
    } else if (he.id === 'relic_appraiser') {
      if (idx === 0 && city) { XLY.City.addResources(save, { wood: 26, alloy: 22, crystal: 6 }); summary = '聚落补给箱：🪵+26 🔩+22 ⚡+6'; }
      else if (idx === 1) { save.shards = (save.shards || 0) + 34; summary = '密封灵魂匣：✦+34 碎片'; }
      else {
        const pool = Object.keys(XLY.RELICS || {}).filter((rid) => {
          const r = XLY.RELICS[rid]; return r && (r.rarity === 'rare' || r.rarity === 'epic');
        });
        const rid = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : null;
        if (rid && save.stash && Array.isArray(save.stash.relics) && !save.stash.relics.includes(rid)) save.stash.relics.push(rid);
        save.shards = (save.shards || 0) + 14;
        summary = `鉴定遗物：${rid && XLY.RELICS[rid] ? XLY.RELICS[rid].name : '珍宝'}已入仓 · ✦+14`;
      }
    }

    if (XLY.Save.persist) XLY.Save.persist(save);
    he.resolved = true;
    if (state.floor && state.floor.rooms) {
      Object.keys(state.floor.rooms).forEach((rk) => {
        const rm = state.floor.rooms[rk];
        if (rm && Array.isArray(rm.pedestals)) {
          rm.pedestals = rm.pedestals.filter((pd) => pd.npcType !== 'hub_event');
        }
      });
      if (state.floor.rooms.hub) syncCitadelRoom(state.floor.rooms.hub, save);
      if (state.floor.rooms.hub_citadel) syncCitadelRoom(state.floor.rooms.hub_citadel, save);
    }
    spawnInteractFx(state, he.x, he.y, he.def.color || '#fde047');
    spawnLootOrbs(state, he.x, he.y - 8, orbs);
    if (XLY.Audio && XLY.Audio.playVictoryFanfare) XLY.Audio.playVictoryFanfare();
    if (XLY.Combat && XLY.Combat.addFloat) XLY.Combat.addFloat(state, he.x, he.y - 46, summary, '#fde047', 15);
    if (state.player && XLY.Combat && XLY.Combat.recomputeStats) XLY.Combat.recomputeStats(state.player, save);
    return { ok: true, summary };
  }

  XLY.Hub = {
    HUB_ZONES,
    createHubRoom,
    createHubFloor,
    createFishingRoom,
    createKitchenRoom,
    createCitadelRoom,
    syncCitadelRoom,
    getNearbySpeech,
    spawnInteractFx,
    spawnLootOrbs,
    pushWorldAnim,
    isFishingActive,
    startFishing,
    cancelFishing,
    handleFishingAction,
    isCookingActive,
    selectKitchenMeal,
    grabKitchenSpice,
    startCooking,
    cancelCooking,
    handleCookingAction,
    buildPlotInWorld,
    upgradePlotInWorld,
    demolishPlotInWorld,
    startFreeBuild,
    startMoveBuilding,
    cancelFreeBuild,
    updateFreeBuildCursor,
    confirmFreeBuild,
    harvestInWorld,
    inspireSurvivorInWorld,
    grantCitizenGiftInWorld,
    treatCitizenInWorld,
    spawnHubEvent,
    resolveHubEventChoice,
    expeditionInteractInWorld,
    channelRitualInWorld,
    isActivityActive,
    handleActivityAction,
    cancelActiveActivity,
    updateAmbientEffects,
    updateHubWorld
  };
})(globalThis);
