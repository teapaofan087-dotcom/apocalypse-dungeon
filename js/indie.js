(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  // ==================== 1. Mythic Weapon Evolution System ====================
  const EVOLVED_WEAPONS = {
    starlight_twin_pistol: {
      id: 'starlight_twin_pistol',
      name: '✦神话·黎明星辉铳',
      rarity: 'legendary',
      icon: '🌟',
      typeLabel: '神话进化 · 三连追踪光束',
      desc: '脉冲手枪与高维棱镜融合蜕变：三连发高穿追踪金光，弹幕如星河倾泻！',
      damage: 28,
      fireRate: 5.4,
      bulletSpeed: 790,
      spread: 0.14,
      count: 3,
      range: 680,
      bulletSize: 7.5,
      color: '#fde047',
      glow: '#38bdf8',
      behavior: 'bullet',
      extraHoming: true,
      recoil: 3.5,
      soundType: 'rail',
      isEvolved: true,
      price: 99
    },
    dragonbreath_cannon: {
      id: 'dragonbreath_cannon',
      name: '✦神话·炼狱龙息炮',
      rarity: 'legendary',
      icon: '🐉',
      typeLabel: '神话进化 · 十联龙炎重霰',
      desc: '废铁霰弹超频蜕变：一次轰出 10 发灼热日炎爆裂弹丸，近身瞬间蒸发 Boss！',
      damage: 16,
      fireRate: 2.15,
      bulletSpeed: 620,
      spread: 0.42,
      count: 10,
      range: 420,
      bulletSize: 7,
      color: '#fb923c',
      glow: '#ef4444',
      behavior: 'shotgun',
      recoil: 9.5,
      soundType: 'shotgun',
      isEvolved: true,
      price: 99
    },
    starbreaker_greatsword: {
      id: 'starbreaker_greatsword',
      name: '✦神话·斩星断界巨剑',
      rarity: 'legendary',
      icon: '🗡',
      typeLabel: '神话进化 · 230px 灭世剑气',
      desc: '龙牙链锯蜕变为猩红断界巨剑：230px 超巨幅新月剑气劈碎全屏弹幕！',
      damage: 58,
      fireRate: 2.85,
      bulletSpeed: 520,
      spread: 0.04,
      count: 1,
      range: 230,
      bulletSize: 26,
      color: '#fb7185',
      glow: '#fde047',
      behavior: 'melee_wave',
      recoil: 4,
      soundType: 'melee',
      isEvolved: true,
      price: 99
    },
    divine_singularity_rail: {
      id: 'divine_singularity_rail',
      name: '✦神话·天罚奇点轨炮',
      rarity: 'legendary',
      icon: '⚡',
      typeLabel: '神话进化 · 天罚贯穿+4追踪核',
      desc: '电磁轨炮终极进化：贯穿全房的紫金天罚激光并同步释放 4 枚追踪奇点星核！',
      damage: 74,
      fireRate: 1.7,
      bulletSpeed: 1400,
      spread: 0.01,
      count: 1,
      range: 960,
      bulletSize: 14,
      color: '#fde047',
      glow: '#c084fc',
      behavior: 'rail',
      bonusHoming: 4,
      recoil: 10,
      soundType: 'rail',
      isEvolved: true,
      price: 99
    },
    reaper_twin_chakram: {
      id: 'reaper_twin_chakram',
      name: '✦神话·霜毒双月轮刃',
      rarity: 'legendary',
      icon: '🌙',
      typeLabel: '神话进化 · 双重冰毒巨轮',
      desc: '辐射回旋镰觉醒为双月轮刃：齐掷 2 枚附带寒霜与剧毒的巨型贯穿能量环刃！',
      damage: 34,
      fireRate: 2.45,
      bulletSpeed: 640,
      spread: 0.24,
      count: 2,
      range: 640,
      bulletSize: 15,
      color: '#67e8f9',
      glow: '#4ade80',
      behavior: 'boomerang',
      extraFrost: true,
      extraPoison: true,
      recoil: 4,
      soundType: 'melee',
      isEvolved: true,
      price: 99
    }
  };

  const EVOLUTION_RECIPES = [
    { baseWeapon: 'pulse_pistol', catalysts: ['double_barrel', 'split_prism', 'homing_chip'], resultId: 'starlight_twin_pistol', title: '星辉觉醒' },
    { baseWeapon: 'scrap_shotgun', catalysts: ['blast_powder', 'ammo_overload', 'double_barrel'], resultId: 'dragonbreath_cannon', title: '龙息暴燃' },
    { baseWeapon: 'chainsaw_blade', catalysts: ['executioner_blade', 'dragon_heart', 'parry_gauntlet'], resultId: 'starbreaker_greatsword', title: '断界斩星' },
    { baseWeapon: 'arc_railgun', catalysts: ['tesla_coil', 'laser_prism', 'piercing_needle'], resultId: 'divine_singularity_rail', title: '天罚降临' },
    { baseWeapon: 'rad_scythe', catalysts: ['venom_gland', 'frost_prism', 'chain_frost'], resultId: 'reaper_twin_chakram', title: '双月死神' }
  ];

  function createUniversalOverclock(weapon) {
    if (!weapon || weapon.isEvolved) return null;
    return {
      ...weapon,
      id: `${weapon.id}_mythic`,
      baseId: weapon.id,
      name: `✦神话·${weapon.name}`,
      rarity: 'legendary',
      typeLabel: `神话超频 · ${weapon.typeLabel || '强化'}`,
      damage: Math.round((weapon.damage || 15) * 1.48),
      fireRate: Math.round((weapon.fireRate || 2) * 1.24 * 100) / 100,
      count: weapon.behavior === 'rail' || weapon.behavior === 'melee_wave' || weapon.behavior === 'gravity_slam'
        ? (weapon.count || 1)
        : (weapon.count || 1) + 1,
      range: Math.round((weapon.range || 500) * 1.15),
      bulletSize: Math.round(((weapon.bulletSize || 6) * 1.2) * 10) / 10,
      color: '#fde047',
      glow: weapon.color || '#f43f5e',
      isEvolved: true
    };
  }

  function checkAndApplyEvolution(state) {
    const p = state && state.player;
    if (!p || !Array.isArray(p.weapons) || !Array.isArray(p.relics)) return null;
    const relicSet = new Set(p.relics);
    for (let wi = 0; wi < p.weapons.length; wi++) {
      const w = p.weapons[wi];
      if (!w || w.isEvolved) continue;
      for (const rec of EVOLUTION_RECIPES) {
        if (w.id === rec.baseWeapon && rec.catalysts.some((cid) => relicSet.has(cid))) {
          const evo = EVOLVED_WEAPONS[rec.resultId];
          if (!evo) continue;
          p.weapons[wi] = { ...evo };
          if (XLY.Save && XLY.Save.data) {
            const ind = ensureIndie(XLY.Save.data);
            ind.weaponsEvolved = (ind.weaponsEvolved || 0) + 1;
            if (!ind.evolvedSeen) ind.evolvedSeen = {};
            ind.evolvedSeen[evo.id] = (ind.evolvedSeen[evo.id] || 0) + 1;
            if (XLY.Save.persist) XLY.Save.persist(XLY.Save.data);
          }
          if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(4);
          if (XLY.Combat && XLY.Combat.addShake) XLY.Combat.addShake(state, 11);
          if (state.rings) state.rings.push({ x: p.x, y: p.y, r: 14, maxR: 185, color: '#fde047', life: 0.42 });
          if (XLY.Combat && XLY.Combat.spawnBurst) XLY.Combat.spawnBurst(state, p.x, p.y, '#fde047', 30, 260);
          if (XLY.Combat && XLY.Combat.addFloat) XLY.Combat.addFloat(state, p.x, p.y - 62, `🌟 武器神话进化：${evo.name}！`, '#fde047', 22);
          if (state.onBanner) {
            state.onBanner('MYTHIC EVOLUTION', `武器进化 · ${evo.name}`, `${rec.title}！${evo.desc}`, 'legendary');
          }
          return evo;
        }
      }
    }
    return null;
  }

  function overclockActiveWeapon(state) {
    const p = state && state.player;
    if (!p || !p.weapons || !p.weapons[p.activeWeaponIdx]) return null;
    const w = p.weapons[p.activeWeaponIdx];
    if (w.isEvolved) return null;
    // Prefer recipe evolution if available
    const rec = EVOLUTION_RECIPES.find((r) => r.baseWeapon === w.id);
    const evo = rec && EVOLVED_WEAPONS[rec.resultId] ? { ...EVOLVED_WEAPONS[rec.resultId] } : createUniversalOverclock(w);
    if (!evo) return null;
    p.weapons[p.activeWeaponIdx] = evo;
    if (XLY.Save && XLY.Save.data) {
      const ind = ensureIndie(XLY.Save.data);
      ind.weaponsEvolved = (ind.weaponsEvolved || 0) + 1;
      if (XLY.Save.persist) XLY.Save.persist(XLY.Save.data);
    }
    if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(4);
    if (state.onBanner) {
      state.onBanner('MYTHIC OVERCLOCK', `武器蜕变 · ${evo.name}`, evo.desc, 'legendary');
    }
    return evo;
  }

  // ==================== 2. Apocalypse Fishing & Feast Cooking ====================
  const FISH_CATALOG = [
    { id: 'glow_sardine', name: '荧光沙丁鱼', icon: '🐟', rarity: 'common', color: '#94a3b8', ingredients: 2, bonus: { wood: 4 }, desc: '地下暗河里最常见的发光小鱼，烤起来脆香可口。' },
    { id: 'rust_eel', name: '锈铁电鳗', icon: '⚡', rarity: 'rare', color: '#38bdf8', ingredients: 4, bonus: { alloy: 4 }, desc: '体内储存微弱高压电流，是提神浓汤的绝佳主料。' },
    { id: 'crimson_lobster', name: '深渊红螯虾', icon: '🦞', rarity: 'rare', color: '#fb7185', ingredients: 5, bonus: { wood: 5, alloy: 3 }, desc: '肉质紧实鲜辣，吃下后浑身充满狂战热血！' },
    { id: 'clockwork_koi', name: '机械黄金锦鲤', icon: '🐠', rarity: 'epic', color: '#fbbf24', ingredients: 7, bonus: { alloy: 6, crystal: 3 }, desc: '旧纪元仿生观赏鱼，鳞片闪耀招财金光。' },
    { id: 'crystal_angler', name: '晶核灯笼鱼', icon: '🏮', rarity: 'epic', color: '#c084fc', ingredients: 8, bonus: { crystal: 5, faith: 6 }, desc: '额前悬着高纯度聚变晶珠，照亮暗渊。' },
    { id: 'void_leviathan', name: '虚空利维坦幼体', icon: '🐋', rarity: 'legendary', color: '#fde047', ingredients: 14, bonus: { crystal: 10, shards: 25, faith: 12 }, desc: '传说级深渊巨兽幼体！极其罕见的钓鱼大满贯！' },
    { id: 'sunken_chest', name: '沉没旧纪元宝箱', icon: '🧰', rarity: 'epic', color: '#34d399', ingredients: 4, bonus: { wood: 14, alloy: 12, crystal: 4, shards: 15 }, desc: '从暗河淤泥中钓起的完好补给箱，满载建材！' }
  ];

  const MEALS = [
    {
      id: 'meal_grilled_fillet',
      name: '荧光炙烤鱼排',
      icon: '🐟',
      costIngredients: 4,
      color: '#34d399',
      desc: '下次出征最大生命 +4、初始蓝色护盾 +2，稳健开荒首选！',
      mods: { maxHpBonus: 4, shieldBonus: 2 }
    },
    {
      id: 'meal_crimson_pot',
      name: '红螯狂暴辣味煲',
      icon: '🦞',
      costIngredients: 6,
      color: '#fb7185',
      desc: '下次出征攻击 +28%、射击攻速 +16%，火力全开！',
      mods: { dmgMult: 0.28, fireRateMult: 0.16 }
    },
    {
      id: 'meal_eel_soup',
      name: '雷鳗高能浓汤',
      icon: '⚡',
      costIngredients: 6,
      color: '#38bdf8',
      desc: '下次出征移速 +14%、熵能充能速度 +50%，丝滑无限超载！',
      mods: { moveSpeedPct: 0.14, entropyMult: 0.5 }
    },
    {
      id: 'meal_koi_feast',
      name: '黄金锦鲤满汉全席',
      icon: '👑',
      costIngredients: 10,
      color: '#fbbf24',
      desc: '下次出征暴击率 +20%、暴击倍率 +0.40x、开局金币 +45！',
      mods: { critChance: 0.2, critMult: 0.4, startCoins: 45 }
    },
    {
      id: 'meal_citadel_banquet',
      name: '聚落共享大锅饭',
      icon: '🍲',
      costIngredients: 5,
      color: '#c084fc',
      instant: true,
      desc: '立刻举办全城聚餐！所有幸存者士气回满 100%、忠诚 +15，并获得 🙏+25 信念！',
      mods: {}
    }
  ];

  // ==================== 3. Slay-the-Spire Style Narrative Choice Events ====================
  const NARRATIVE_EVENTS = [
    {
      id: 'ev_gene_clinic',
      icon: '🧬',
      title: '地下黑市基因手术台',
      desc: '一台仍在低鸣运转的旧纪元自动手术舱。全息屏闪烁着警告：“高风险基因超频协议待确认。”',
      choices: [
        {
          label: '接受基因超频（扣除 2 生命 → 攻击 +40% & 随机精良以上遗物）',
          accent: '#fb7185',
          run: (state) => {
            const p = state.player;
            p.hp = Math.max(1, p.hp - 2);
            p.runDamageBonus = (p.runDamageBonus || 0) + 0.4;
            const rid = XLY.Dungeon.pickRelicId(['rare', 'epic', 'legendary'], p.relics, 2);
            XLY.Combat.grantRelic(state, rid, true);
            XLY.Combat.recomputeStats(p, XLY.Save.data);
            return '基因链瞬间重塑！攻击飙升 +40% 并获得强力遗物！';
          }
        },
        {
          label: '拆解手术舱零件（无伤获得 🔩+18 合金 & ✦+14 碎片）',
          accent: '#38bdf8',
          run: (state) => {
            state.player.runShards += 14;
            if (XLY.City) XLY.City.addResources(XLY.Save.data, { alloy: 18 });
            if (state.runCityLoot) state.runCityLoot.alloy += 18;
            return '精准拆解完好零件，带回 🔩18 合金与 ✦14 灵魂碎片！';
          }
        },
        {
          label: '启动医疗扫描（回复 4 生命并清除隐患）',
          accent: '#34d399',
          run: (state) => {
            state.player.hp = Math.min(state.player.maxHp, state.player.hp + 4);
            return '微弱的修复光束抚平了创伤，生命回复 +4！';
          }
        }
      ]
    },
    {
      id: 'ev_sos_beacon',
      icon: '📻',
      title: '废墟中的求救电台',
      desc: '坍塌的掩体下传来微弱敲击声，一名迷路的废土工匠正被碎石困住，身旁散落着一箱补给。',
      choices: [
        {
          label: '花费 12 金币炸开碎石救人（幸存者加入城市 + 🙏20 信念 + 蓝盾 +2）',
          accent: '#fbbf24',
          run: (state) => {
            const p = state.player;
            p.coins = Math.max(0, p.coins - 12);
            p.shield += 2;
            let txt = '成功救出被困者！获得 🙏20 信念与 2 护盾';
            if (XLY.City) {
              XLY.City.addResources(XLY.Save.data, { faith: 20 });
              const r = XLY.City.recruitSurvivor(XLY.Save.data, true);
              if (r.ok) txt = `成功救出「${r.survivor.name}」加入末世之城，并获 🙏20 信念与 +2 护盾！`;
            }
            return txt;
          }
        },
        {
          label: '直接搬走外围补给箱（+45 金币 · 🪵+20 木材）',
          accent: '#fb923c',
          run: (state) => {
            state.player.coins += 45;
            if (XLY.City) XLY.City.addResources(XLY.Save.data, { wood: 20 });
            if (state.runCityLoot) state.runCityLoot.wood += 20;
            return '搜刮了整箱废土物资：金币 +45、木材 +20！';
          }
        }
      ]
    },
    {
      id: 'ev_mythic_shrine',
      icon: '🗿',
      title: '古代兵装蜕变神龛',
      desc: '一座燃着金紫火焰的武器锻台浮现眼前，铭文写着：“献上战意，唤醒兵装沉睡的神话形态。”',
      choices: [
        {
          label: '超频进化当前主武器（升级为 ✦神话进化 形态！）',
          accent: '#fde047',
          run: (state) => {
            const evo = overclockActiveWeapon(state);
            if (evo) return `锻台轰鸣！当前武器已蜕变为【${evo.name}】！`;
            state.player.runDamageBonus = (state.player.runDamageBonus || 0) + 0.3;
            XLY.Combat.recomputeStats(state.player, XLY.Save.data);
            return '你的武器已是神话形态！神龛额外赐予 +30% 伤害共鸣！';
          }
        },
        {
          label: '祈求神龛庇佑（生命回满 + 蓝盾 +4）',
          accent: '#38bdf8',
          run: (state) => {
            state.player.hp = state.player.maxHp;
            state.player.shield += 4;
            return '圣光洒满全身，红心回满并获得 +4 蓝色护盾！';
          }
        }
      ]
    },
    {
      id: 'ev_mech_hound',
      icon: '🐺',
      title: '受损的旧纪元机械猎犬',
      desc: '一只断了能源线的自律追踪猎犬蜷缩在墙角，光学眼仍闪烁着微弱蓝光。',
      choices: [
        {
          label: '修好它的核心（本局永久获得 +1 浮游无人机 & 攻速 +15%）',
          accent: '#38bdf8',
          run: (state) => {
            const p = state.player;
            if (!p.boonMods) p.boonMods = {};
            p.boonMods.orbitalCount = (p.boonMods.orbitalCount || 0) + 1;
            p.boonMods.fireRateMult = (p.boonMods.fireRateMult || 0) + 0.15;
            XLY.Combat.recomputeStats(p, XLY.Save.data);
            return '猎犬化作浮游战术无人机紧随身侧！攻速 +15%！';
          }
        },
        {
          label: '回收聚变电池（⚡+14 晶核 · 熵能直接回满 100%）',
          accent: '#c084fc',
          run: (state) => {
            state.player.entropy = 100;
            if (XLY.City) XLY.City.addResources(XLY.Save.data, { crystal: 14 });
            if (state.runCityLoot) state.runCityLoot.crystal += 14;
            return '提取出完整聚变晶核 ⚡+14，并瞬间充满 100% 熵能！';
          }
        }
      ]
    },
    {
      id: 'ev_forbidden_codex',
      icon: '📜',
      title: '禁断熵能法典',
      desc: '一本悬浮在半空的暗红典籍翻开扉页：“签下血契，换取撕裂深渊的毁灭之力。”',
      choices: [
        {
          label: '签下深渊血契（最大生命 -2 → 攻击 +55%、暴击率 +22%、额外弹道 +1）',
          accent: '#f43f5e',
          run: (state) => {
            const p = state.player;
            p.maxHp = Math.max(2, p.maxHp - 2);
            p.hp = Math.min(p.hp, p.maxHp);
            p.runDamageBonus = (p.runDamageBonus || 0) + 0.55;
            if (!p.boonMods) p.boonMods = {};
            p.boonMods.critChance = (p.boonMods.critChance || 0) + 0.22;
            p.boonMods.extraProjectiles = (p.boonMods.extraProjectiles || 0) + 1;
            XLY.Combat.recomputeStats(p, XLY.Save.data);
            return '暗红铭文烙入双臂！火力获得毁灭性飙升！';
          }
        },
        {
          label: '焚毁法典净化熵污（✦+28 灵魂碎片 · 🙏+20 信念）',
          accent: '#fbbf24',
          run: (state) => {
            state.player.runShards += 28;
            if (XLY.City) XLY.City.addResources(XLY.Save.data, { faith: 20 });
            return '净化了禁断典籍！收获 ✦28 碎片与 🙏20 聚落信念！';
          }
        }
      ]
    },
    {
      id: 'ev_roulette_table',
      icon: '🎰',
      title: '灰烬命运轮盘',
      desc: '废弃赌场中央的镀金轮盘突然亮起，戴着小丑面具的投影机械师向你鞠躬邀请。',
      choices: [
        {
          label: '豪赌一局（65% 大奖：传说遗物 + 65 金币｜35% 炸弹惊吓 -1 血但赠 +2 炸弹）',
          accent: '#fbbf24',
          run: (state) => {
            const p = state.player;
            if (Math.random() < 0.65) {
              p.coins += 65;
              const rid = XLY.Dungeon.pickRelicId(['epic', 'legendary'], p.relics, 3);
              XLY.Combat.grantRelic(state, rid, true);
              return 'JACKPOT！轮盘金光四射，豪取传说遗物与 +65 金币！';
            }
            p.hp = Math.max(1, p.hp - 1);
            p.bombs += 2;
            return '砰！弹簧礼盒炸飞了帽子（-1 血），不过顺走 2 颗战术炸弹！';
          }
        },
        {
          label: '见好就收，换取筹码（+22 金币 · 🪵12 🔩8）',
          accent: '#34d399',
          run: (state) => {
            state.player.coins += 22;
            if (XLY.City) XLY.City.addResources(XLY.Save.data, { wood: 12, alloy: 8 });
            if (state.runCityLoot) { state.runCityLoot.wood += 12; state.runCityLoot.alloy += 8; }
            return '稳稳落袋 +22 金币与聚落建材！';
          }
        }
      ]
    }
  ];

  // ==================== 4. Save State & Logic Helpers ====================
  function defaultIndieData() {
    return {
      ingredients: 8,
      activeMeal: null,
      fishCaught: {},
      totalFish: 0,
      mealsCooked: 0,
      weaponsEvolved: 0,
      eventsResolved: 0,
      evolvedSeen: {}
    };
  }

  function hydrateIndieData(raw) {
    const base = defaultIndieData();
    if (!raw || typeof raw !== 'object') return base;
    return {
      ingredients: Math.max(0, Math.floor(Number(raw.ingredients) || 0)),
      activeMeal: raw.activeMeal && MEALS.some((m) => m.id === raw.activeMeal.id) ? { ...raw.activeMeal } : null,
      fishCaught: { ...(raw.fishCaught || {}) },
      totalFish: Math.max(0, Math.floor(Number(raw.totalFish) || 0)),
      mealsCooked: Math.max(0, Math.floor(Number(raw.mealsCooked) || 0)),
      weaponsEvolved: Math.max(0, Math.floor(Number(raw.weaponsEvolved) || 0)),
      eventsResolved: Math.max(0, Math.floor(Number(raw.eventsResolved) || 0)),
      evolvedSeen: { ...(raw.evolvedSeen || {}) }
    };
  }

  function ensureIndie(saveData) {
    if (!saveData) return defaultIndieData();
    if (!saveData.indie || typeof saveData.indie !== 'object') {
      saveData.indie = hydrateIndieData(saveData.indie);
    }
    return saveData.indie;
  }

  function getMealBonuses(saveData) {
    const ind = ensureIndie(saveData);
    const meal = ind.activeMeal ? MEALS.find((m) => m.id === ind.activeMeal.id) : null;
    return (meal && meal.mods) ? { ...meal.mods } : {};
  }

  // Quality: 'perfect' (center gold zone), 'good' (cyan zone), 'miss'
  // Optional opts: { spotType: 'shallows' | 'deep' | 'abyss', baitActive: boolean }
  function resolveFishCatch(saveData, quality, opts) {
    const ind = ensureIndie(saveData);
    if (quality === 'miss') {
      return { ok: false, message: '脱钩啦！看准亮区再拉竿试试！' };
    }
    const o = opts || {};
    const spotType = o.spotType || null;
    const baitActive = Boolean(o.baitActive);
    let pool = FISH_CATALOG.filter((f) => {
      if (quality === 'perfect') return f.rarity === 'epic' || f.rarity === 'legendary' || f.rarity === 'rare';
      return f.rarity === 'common' || f.rarity === 'rare' || f.rarity === 'epic';
    });
    if (spotType) {
      const weights = pool.map((f) => {
        let w = 1;
        if (spotType === 'shallows') {
          if (f.id === 'glow_sardine') w = 4.5;
          else if (f.id === 'rust_eel') w = 3.5;
          else if (f.id === 'crimson_lobster') w = 2.6;
          else if (f.id === 'clockwork_koi') w = quality === 'perfect' ? 2.2 : 0.7;
          else if (f.id === 'void_leviathan') w = baitActive ? 0.35 : 0.1;
          else w = 0.8;
        } else if (spotType === 'deep') {
          if (f.id === 'crimson_lobster' || f.id === 'clockwork_koi') w = 3.6;
          else if (f.id === 'sunken_chest' || f.id === 'crystal_angler') w = 3.0;
          else if (f.id === 'void_leviathan') w = quality === 'perfect' ? 1.4 : 0.4;
          else w = 1.1;
        } else if (spotType === 'abyss') {
          if (f.id === 'crystal_angler') w = 4.0;
          else if (f.id === 'clockwork_koi') w = 3.2;
          else if (f.id === 'void_leviathan') w = (quality === 'perfect' ? 3.8 : 1.5) * (baitActive ? 1.9 : 1);
          else if (f.id === 'sunken_chest') w = 3.4 * (baitActive ? 1.7 : 1);
          else w = 0.7;
        }
        if (baitActive && (f.rarity === 'epic' || f.rarity === 'legendary')) w *= 1.45;
        return w;
      });
      const total = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * total;
      let picked = pool[0];
      for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) { picked = pool[i]; break; }
      }
      pool = [picked];
    }
    const fish = pool[Math.floor(Math.random() * pool.length)] || FISH_CATALOG[0];
    const ingGain = fish.ingredients + (quality === 'perfect' ? 2 : 0) + ((baitActive && quality === 'perfect') ? 1 : 0);
    ind.ingredients += ingGain;
    ind.totalFish = (ind.totalFish || 0) + 1;
    ind.fishCaught[fish.id] = (ind.fishCaught[fish.id] || 0) + 1;
    if (fish.bonus) {
      if (fish.bonus.shards) saveData.shards = (saveData.shards || 0) + fish.bonus.shards;
      if (XLY.City) XLY.City.addResources(saveData, fish.bonus);
    }
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, fish, quality, spotType, baitActive, ingredientsGain: ingGain, bonus: fish.bonus || {} };
  }

  function cookMeal(saveData, mealId, opts) {
    const ind = ensureIndie(saveData);
    const meal = MEALS.find((m) => m.id === mealId);
    if (!meal) return { ok: false, error: '未知料理' };
    if ((ind.ingredients || 0) < meal.costIngredients) {
      return { ok: false, error: `鲜鱼食材不足（需 🍖${meal.costIngredients}，先去钓几条鱼吧！）` };
    }
    const o = opts || {};
    const isPerfect = Boolean(o.perfect);
    const isSpiced = Boolean(o.spiced);
    const refunded = (isPerfect && meal.costIngredients >= 2) ? 1 : 0;
    const faithBonus = isPerfect ? (isSpiced ? 12 : 8) : 0;

    ind.ingredients -= (meal.costIngredients - refunded);
    ind.mealsCooked = (ind.mealsCooked || 0) + 1;
    if (faithBonus > 0 && XLY.City) {
      XLY.City.addResources(saveData, { faith: faithBonus });
    }
    if (meal.instant) {
      if (XLY.City) {
        const city = XLY.City.ensureCity(saveData);
        for (const s of city.survivors) {
          s.mood = 100;
          s.loyalty = Math.min(100, (s.loyalty || 70) + (isPerfect ? 20 : 15));
        }
        XLY.City.addResources(saveData, { faith: 25 });
      }
      if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
      return { ok: true, meal, instant: true, perfect: isPerfect, faithBonus, refunded };
    }
    ind.activeMeal = {
      id: meal.id,
      name: meal.name,
      icon: meal.icon,
      color: meal.color,
      desc: meal.desc,
      quality: isPerfect ? 'perfect' : 'normal',
      badge: isPerfect ? '★特级' : ''
    };
    if (XLY.Save && XLY.Save.persist && saveData === XLY.Save.data) XLY.Save.persist(saveData);
    return { ok: true, meal, instant: false, perfect: isPerfect, faithBonus, refunded };
  }

  function pickRandomEvent(seenIds) {
    const seen = new Set(seenIds || []);
    const fresh = NARRATIVE_EVENTS.filter((e) => !seen.has(e.id));
    const pool = fresh.length > 0 ? fresh : NARRATIVE_EVENTS;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  XLY.Indie = {
    EVOLVED_WEAPONS,
    EVOLUTION_RECIPES,
    FISH_CATALOG,
    MEALS,
    NARRATIVE_EVENTS,
    defaultIndieData,
    hydrateIndieData,
    ensureIndie,
    getMealBonuses,
    createUniversalOverclock,
    checkAndApplyEvolution,
    overclockActiveWeapon,
    resolveFishCatch,
    cookMeal,
    pickRandomEvent
  };
})(globalThis);
