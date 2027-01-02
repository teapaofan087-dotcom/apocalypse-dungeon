(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});
  const C = XLY.CONST;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  const MAX_PARTICLES = 180;
  const MAX_SHELLS = 48;
  const MAX_FLOATING_TEXTS = 36;
  const MAX_DECALS = 40;
  const MAX_PLAYER_BULLETS = 120;
  const MAX_RINGS = 28;
  const MAX_BEAMS = 24;
  const MAX_FX = 56;

  function compactInPlace(arr, keepFn) {
    if (!Array.isArray(arr)) return;
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const item = arr[i];
      if (keepFn(item)) arr[w++] = item;
    }
    arr.length = w;
  }

  function mergeExcessXpGems(room) {
    if (!room || !Array.isArray(room.pickups)) return;
    let gemCount = 0;
    for (let i = 0; i < room.pickups.length; i++) {
      if (room.pickups[i].kind === 'xp_gem') gemCount++;
    }
    if (gemCount <= 85) return;
    let first = -1;
    let merged = 0;
    const targetMerges = gemCount - 68;
    const next = [];
    for (let i = 0; i < room.pickups.length; i++) {
      const pk = room.pickups[i];
      if (pk.kind === 'xp_gem' && !pk.magnetized && merged < targetMerges && (pk.tier || 1) < 3) {
        if (first === -1) {
          first = next.length;
          next.push(pk);
        } else {
          const base = next[first];
          base.value = (base.value || 3) + (pk.value || 3);
          base.tier = base.value >= 16 ? 3 : (base.value >= 6 ? 2 : 1);
          first = -1;
          merged++;
        }
      } else {
        next.push(pk);
      }
    }
    room.pickups = next;
  }

  function addFloat(state, x, y, text, color, size) {
    if (!state.floatingTexts) state.floatingTexts = [];
    if (state.floatingTexts.length >= MAX_FLOATING_TEXTS) state.floatingTexts.shift();
    state.floatingTexts.push({
      x, y, text, color: color || '#fff', size: size || 14, life: 0.78, maxLife: 0.78, vy: -42
    });
  }

  function spawnBurst(state, x, y, color, count, speed) {
    if (!state.particles) state.particles = [];
    const avail = MAX_PARTICLES - state.particles.length;
    if (avail <= 0) return;
    const n = Math.min(avail, count || 8);
    const sp = speed || 140;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = sp * (0.35 + Math.random() * 0.75);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        size: 2.5 + Math.random() * 3.5,
        color: color || '#fbbf24',
        life: 0.25 + Math.random() * 0.28,
        maxLife: 0.52
      });
    }
  }

  function addShake(state, amount) {
    state.shake = Math.min(18, Math.max(state.shake || 0, amount));
  }

  function addCamKick(state, angle, mag) {
    if (!state || !Number.isFinite(angle) || !mag) return;
    state.camKickX = clamp((state.camKickX || 0) + Math.cos(angle) * mag, -14, 14);
    state.camKickY = clamp((state.camKickY || 0) + Math.sin(angle) * mag, -14, 14);
  }

  function triggerHitstop(state, dur, force) {
    if (!state || dur <= 0) return;
    if (!force && (state.hitstopCd || 0) > 0) return;
    state.hitstop = Math.max(state.hitstop || 0, dur);
    state.hitstopCd = force ? 0.04 : 0.075;
  }

  function switchWeapon(state, targetIdx) {
    const p = state && state.player;
    if (!p || !p.weapons || p.weapons.length < 2) return false;
    const nextIdx = (typeof targetIdx === 'number')
      ? targetIdx
      : (p.activeWeaponIdx + 1) % p.weapons.length;
    if (nextIdx < 0 || nextIdx >= p.weapons.length || nextIdx === p.activeWeaponIdx) return false;
    p.activeWeaponIdx = nextIdx;
    p.fireCd = Math.min(p.fireCd || 0, 0.08);
    p.recoil = 5.5;
    p.swapFlash = 0.18;
    if (XLY.Audio && XLY.Audio.playWeaponSwap) XLY.Audio.playWeaponSwap();
    return true;
  }

  function spawnFx(state, fxObj) {
    if (!state) return;
    if (!state.fx) state.fx = [];
    state.fx.push(fxObj);
    if (state.fx.length > MAX_FX) state.fx.shift();
  }

  const CHARACTER_DEFEAT_THEMES = {
    vanguard: {
      quote: '防线失守……余烬未熄',
      primary: '#e11d48',
      secondary: '#38bdf8',
      shardShape: 'ribbon',
      ringColors: ['#e11d48', '#38bdf8', '#fbbf24']
    },
    blade_saint: {
      quote: '双刃断星……剑意归尘',
      primary: '#22d3ee',
      secondary: '#fbbf24',
      shardShape: 'blade_petal',
      ringColors: ['#22d3ee', '#fbbf24', '#ffffff']
    },
    technomancer: {
      quote: '回路过载……矩阵坍缩',
      primary: '#e879f9',
      secondary: '#818cf8',
      shardShape: 'glitch',
      ringColors: ['#e879f9', '#a855f7', '#38bdf8']
    },
    juggernaut: {
      quote: '核心熔毁……铁壁倾覆',
      primary: '#f97316',
      secondary: '#ef4444',
      shardShape: 'plate',
      ringColors: ['#f97316', '#ef4444', '#fde047']
    },
    phantom: {
      quote: '影归永夜……血月残痕',
      primary: '#f43f5e',
      secondary: '#c084fc',
      shardShape: 'feather',
      ringColors: ['#f43f5e', '#c084fc', '#1e1b4b']
    }
  };

  function triggerCharacterDefeatFx(state) {
    const p = state && state.player;
    if (!p) return null;
    const cid = p.characterId || (XLY.Save && XLY.Save.getCharacterId ? XLY.Save.getCharacterId() : 'vanguard');
    const theme = CHARACTER_DEFEAT_THEMES[cid] || CHARACTER_DEFEAT_THEMES.vanguard;
    const shards = [];
    for (let i = 0; i < 36; i++) {
      const a = (Math.PI * 2 / 36) * i + (Math.random() - 0.5) * 0.25;
      const spd = 70 + Math.random() * 210;
      shards.push({
        x: p.x,
        y: p.y - 6,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (cid === 'phantom' ? 35 : 15),
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        size: 5 + Math.random() * 7,
        color: i % 3 === 0 ? '#ffffff' : (i % 2 === 0 ? theme.primary : theme.secondary),
        shape: theme.shardShape,
        life: 1.05 + Math.random() * 0.35,
        maxLife: 1.4
      });
    }
    theme.ringColors.forEach((col, idx) => {
      if (state.rings) {
        state.rings.push({ x: p.x, y: p.y, r: 10 + idx * 14, maxR: 155 + idx * 75, color: col, life: 0.5 + idx * 0.14 });
      }
    });
    if (cid === 'blade_saint' && state.slashes) {
      state.slashes.push({ x: p.x, y: p.y, angle: -0.75, arc: 2.8, radius: 130, color: '#22d3ee', life: 0.45, maxLife: 0.45 });
      state.slashes.push({ x: p.x, y: p.y, angle: 2.4, arc: 2.8, radius: 110, color: '#fbbf24', life: 0.45, maxLife: 0.45 });
    } else if (cid === 'juggernaut' && state.beams) {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + 0.2;
        state.beams.push({ x1: p.x, y1: p.y, x2: p.x + Math.cos(a) * 160, y2: p.y + Math.sin(a) * 160, color: '#f97316', width: 6, life: 0.42 });
      }
    }
    spawnFx(state, { kind: 'defeat_ground', characterId: cid, x: p.x, y: p.y, r: 78, color: theme.primary, secondary: theme.secondary, life: 1.45, maxLife: 1.45 });
    state.defeatFx = {
      characterId: cid,
      x: p.x,
      y: p.y,
      quote: theme.quote,
      primary: theme.primary,
      secondary: theme.secondary,
      shards,
      timer: 1.35,
      maxTimer: 1.35
    };
    addShake(state, 16);
    if (XLY.Audio && XLY.Audio.playBossRoar) XLY.Audio.playBossRoar();
    return state.defeatFx;
  }

  function createPlayer(saveData, difficulty) {
    const up = (saveData && saveData.upgrades) || {};
    const blessing = (saveData && saveData.activeBlessing) || null;
    const charId = (saveData && saveData.characterId && XLY.CHARACTERS && XLY.CHARACTERS[saveData.characterId])
      ? saveData.characterId
      : 'vanguard';
    const charDef = (XLY.CHARACTERS && XLY.CHARACTERS[charId]) || null;
    const cMods = (charDef && charDef.mods) || {};
    const cityBon = (XLY.City && XLY.City.getCitadelBonuses) ? XLY.City.getCitadelBonuses(saveData) : {};
    const mealBon = (XLY.Indie && XLY.Indie.getMealBonuses) ? XLY.Indie.getMealBonuses(saveData) : {};
    const vitRank = up.vitality || 0;
    const vitHp = vitRank <= 0 ? 0 : Math.round(vitRank * 2 + Math.max(0, vitRank - 2) * 1.35);
    const maxHp = Math.max(4, 4 + vitHp + (cMods.maxHpBonus || 0) + (cityBon.maxHpBonus || 0) + (mealBon.maxHpBonus || 0));
    const shield = (up.fortune || 0) * 2 + (blessing === 'blessing_aegis' ? 4 : 0) + (cMods.shieldBonus || 0) + (cityBon.shieldBonus || 0) + (mealBon.shieldBonus || 0);
    const coins = 8 + (up.scavenger || 0) * 12 + (blessing === 'blessing_greed' ? 30 : 0) + (cityBon.startCoins || 0) + (mealBon.startCoins || 0);
    const bombs = 2 + (up.demolition || 0) + (blessing === 'blessing_stash' ? 2 : 0) + (cityBon.startBombs || 0);
    const keys = 1 + (up.key_mastery || 0) + (blessing === 'blessing_stash' ? 2 : 0);

    // Character default starting weapons (override with stash equipped weapon if set)
    const defaultPair = (charDef && Array.isArray(charDef.startWeapons) && charDef.startWeapons.length >= 2)
      ? charDef.startWeapons.map((wid) => XLY.WEAPONS[wid]).filter(Boolean)
      : [XLY.WEAPONS.pulse_pistol, XLY.WEAPONS.chainsaw_blade];
    let startWeapons = defaultPair.length >= 2 ? defaultPair.slice(0, 2) : [XLY.WEAPONS.pulse_pistol, XLY.WEAPONS.chainsaw_blade];
    const st = (saveData && saveData.stash) || {};
    if (st.equippedWeapon && Array.isArray(st.weapons) && st.weapons.includes(st.equippedWeapon) && XLY.WEAPONS[st.equippedWeapon]) {
      const ew = XLY.WEAPONS[st.equippedWeapon];
      const backup = ew.id === startWeapons[1].id ? startWeapons[0] : startWeapons[1];
      startWeapons = [ew, backup];
    }
    startWeapons = startWeapons.map((w) => (XLY.WeaponUpgrade && XLY.WeaponUpgrade.cloneWeapon) ? XLY.WeaponUpgrade.cloneWeapon(w, 0) : { ...w, runRefine: 0 });
    const maxRelicSlots = 1 + (up.stash_slots || 0);
    const startRelics = [];
    if (Array.isArray(st.equippedRelics) && Array.isArray(st.relics)) {
      for (const rid of st.equippedRelics) {
        if (startRelics.length >= maxRelicSlots) break;
        if (st.relics.includes(rid) && XLY.RELICS[rid]) startRelics.push(rid);
      }
    }

    const skState = (saveData && saveData.skills) || {};
    const primarySkillId = skState.equippedPrimary || (charDef && charDef.primarySkill) || 'dragon_slash';
    const secretSkillId = skState.equippedSecret || (charDef && charDef.secretSkill) || null;
    const p = {
      characterId: charId,
      x: C.CENTER_X,
      y: C.CENTER_Y,
      vx: 0,
      vy: 0,
      radius: 15,
      aimAngle: 0,
      hp: maxHp,
      maxHp,
      shield,
      coins,
      bombs,
      keys,
      runShards: 0,
      runKills: 0,
      powerTier: 0,
      powerScore: 0,
      entropy: cityBon.startEntropy || 0,
      boonMods: {},
      boonList: [],
      roomsClearedCount: 0,
      roomHitTaken: false,
      overdriveTimer: 0,
      weapons: startWeapons,
      activeWeaponIdx: 0,
      relics: startRelics,
      synergies: [],
      runDamageBonus: 0,
      activeBlessing: blessing,
      primarySkillId,
      secretSkillId,
      phoenixUsed: false,
      fireCd: 0,
      recoil: 0,
      muzzleFlash: 0,
      muzzleColor: '#fde047',
      fireBuffer: 0,
      dodgeTimer: 0,
      dodgeCd: 0,
      dodgeDirX: 1,
      dodgeDirY: 0,
      perfectCritTimer: 0,
      slashCd: 0,
      slashMaxCd: 0.72,
      secretCd: 0,
      secretMaxCd: 9.0,
      invulnTimer: 0,
      hitFlash: 0,
      shotCount: 0,
      orbitalCd: 0,
      hazardCd: 0,
      combo: 0,
      comboTimer: 0,
      killSurgeTimer: 0,
      frenzyStacks: 0,
      frenzyTimer: 0,
      openingRushTimer: 0,
      chillTimer: 0,
      critCounter: 0,
      afterimages: [],
      scarf: Array.from({ length: 5 }, () => ({ x: C.CENTER_X, y: C.CENTER_Y })),
      stats: null,
      difficulty: difficulty || 'normal'
    };
    for (const rid of startRelics) {
      const r = XLY.RELICS[rid];
      if (r && r.mods && r.mods.maxHpBonus) {
        p.maxHp = Math.max(2, p.maxHp + r.mods.maxHpBonus);
        p.hp = Math.min(p.maxHp, p.hp + Math.max(0, r.mods.maxHpBonus));
      }
      if (r && r.mods && r.mods.shieldGain) p.shield += r.mods.shieldGain;
    }
    recomputeStats(p, saveData);
    return p;
  }

  function convexRank(lv) {
    const n = Math.max(0, Number(lv) || 0);
    return n <= 0 ? 0 : n * (1 + (n - 1) * 0.12);
  }

  function computePowerTierInfo(player, up) {
    const tiers = (C && C.POWER_TIERS) || [];
    const totalUp = Object.values(up || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
    const relicsN = Array.isArray(player.relics) ? player.relics.length : 0;
    const synN = Array.isArray(player.synergies) ? player.synergies.length : 0;
    const killBonus = Math.floor((player.runKills || 0) / 14);
    const upBonus = Math.floor(totalUp / 5);
    const score = relicsN + synN * 2.5 + killBonus + upBonus;
    let picked = tiers[0] || { tier: 0, name: '残火 · 凡躯', short: '凡躯', color: '#94a3b8', dmgMult: 1, fireRateMult: 1, extraProj: 0, pierce: 0, bounces: 0, critChance: 0, critMult: 0, bulletSize: 0, moveSpeed: 0 };
    for (let i = 0; i < tiers.length; i++) {
      if (score >= tiers[i].minScore) picked = tiers[i];
    }
    return { score, info: picked };
  }

  function recomputeStats(player, saveData) {
    const up = (saveData && saveData.upgrades) || (XLY.Save && XLY.Save.data.upgrades) || {};
    const counts = {};
    for (const rid of player.relics) counts[rid] = (counts[rid] || 0) + 1;

    const bl = player.activeBlessing;
    const charDef = (XLY.CHARACTERS && XLY.CHARACTERS[player.characterId || 'vanguard']) || null;
    const cMods = (charDef && charDef.mods) || {};
    const cityBon = (XLY.City && XLY.City.getCitadelBonuses) ? XLY.City.getCitadelBonuses(saveData || (XLY.Save && XLY.Save.data)) : {};
    const mealBon = (XLY.Indie && XLY.Indie.getMealBonuses) ? XLY.Indie.getMealBonuses(saveData || (XLY.Save && XLY.Save.data)) : {};
    // Zero-to-god power curve: humble vulnerable start, explosive convex late-game scaling
    let dmgMult = 0.68 + convexRank(up.arsenal) * 0.09 + (player.runDamageBonus || 0) + (bl === 'blessing_fury' ? 0.22 : 0) + (cMods.dmgMult || 0) + (cityBon.dmgMult || 0) + (mealBon.dmgMult || 0);
    let fireRateMult = 0.8 + convexRank(up.fire_rate) * 0.065 + (bl === 'blessing_haste' ? 0.16 : 0) + (cMods.fireRateMult || 0) + (mealBon.fireRateMult || 0);
    let moveSpeedPct = convexRank(up.agility) * 0.055 + (bl === 'blessing_haste' ? 0.15 : 0) + (cMods.moveSpeedPct || 0) + (cityBon.moveSpeedPct || 0) + (mealBon.moveSpeedPct || 0);
    let critChance = 0.04 + convexRank(up.precision) * 0.04 + (bl === 'blessing_crit' ? 0.14 : 0) + (cMods.critChance || 0) + (cityBon.critChance || 0) + (mealBon.critChance || 0);
    let critMult = 1.65 + convexRank(up.crit_power) * 0.16 + (cMods.critMult || 0) + (cityBon.critMult || 0) + (mealBon.critMult || 0);
    let extraProjectiles = 0;
    let homing = 0;
    let homingBoost = 0;
    let bounces = 0;
    let pierce = 0;
    let chainLightning = 0;
    let orbitalCount = 0;
    let poison = cMods.poison || 0;
    let frost = 0;
    let killHealChance = (up.vampiric_edge || 0) * 0.02 + (cityBon.killHealChance || 0);
    let goldenGreed = 0;
    let explosiveCrit = 0;
    let bombDmgMult = 1 + (up.demolition || 0) * 0.2 + (cityBon.bombDmgMult || 0);
    let dodgeCdPct = -(up.agility || 0) * 0.08 + (cMods.dodgeCdPct || 0);
    let phantomMine = 0;
    let dragonHeart = 0;
    let entropyMult = 1 + (up.entropy_core || 0) * 0.15 + (cMods.entropyMult || 0) + (cityBon.entropyMult || 0) + (mealBon.entropyMult || 0);
    let overdriveBonus = 0;
    let parryReflect = 0;
    let parryEntropy = 0;
    let slashDmgMult = 1 + (up.entropy_core || 0) * 0.2 + (cityBon.slashDmgMult || 0);
    let coinMult = 1 + (up.scavenger || 0) * 0.1 + (bl === 'blessing_greed' ? 0.25 : 0) + (cityBon.coinMult || 0);
    let shardMult = 1 + (up.key_mastery || 0) * 0.1;
    let bossDmgMult = 1;
    let pickupRange = 76;
    let shopDiscount = 0;
    let singularity = 0;
    let brittleToxic = 0;
    let goldenNova = 0;
    let aegisBattery = 0;
    let evadeChance = 0;
    let phoenixRevive = 0;
    let entrySlow = 0;
    let roomEntropy = 0;
    let overhealShield = 0;
    let bulletSpeedMult = 0;
    let overdriveHeal = 0;
    let perfectDodgeBoost = 0;
    let splitOnHit = 0;
    let corpseExplosion = 0;
    let corpseExplosionBoost = 0;
    let executeThreshold = 0;
    let executeFrenzy = 0;
    let killFrenzy = 0;
    let microMissiles = 0;
    let dashNova = 0;
    let ricochetKill = 0;
    let novaBurst = 0;
    let bulletSizeMult = 0;
    let frostShatter = 0;
    let frostShatterBoost = 0;
    let frostDmgBonus = 0;
    let soulHarvest = 0;
    let orbitalStrike = 0;
    let openingRush = 0;
    let superShot = 0;
    let superOrbital = 0;
    let bonusRelicLuck = 0;

    const applyMods = (mods, mult) => {
      if (!mods) return;
      if (mods.damageMult) dmgMult += mods.damageMult * mult;
      if (mods.fireRateMult) fireRateMult += mods.fireRateMult * mult;
      if (mods.moveSpeedPct) moveSpeedPct += mods.moveSpeedPct * mult;
      if (mods.critChance) critChance += mods.critChance * mult;
      if (mods.critMult) critMult += mods.critMult * mult;
      if (mods.extraProjectiles) extraProjectiles += mods.extraProjectiles * mult;
      if (mods.homing) homing += mods.homing * mult;
      if (mods.homingBoost) homingBoost += mods.homingBoost * mult;
      if (mods.bounces) bounces += mods.bounces * mult;
      if (mods.pierce) pierce += mods.pierce * mult;
      if (mods.chainLightning) chainLightning += mods.chainLightning * mult;
      if (mods.orbitalCount) orbitalCount += mods.orbitalCount * mult;
      if (mods.poison) poison += mods.poison * mult;
      if (mods.frost) frost += mods.frost * mult;
      if (mods.killHealChance) killHealChance += mods.killHealChance * mult;
      if (mods.goldenGreed) goldenGreed += mods.goldenGreed * mult;
      if (mods.explosiveCrit) explosiveCrit += mods.explosiveCrit * mult;
      if (mods.bombDmgMult) bombDmgMult += mods.bombDmgMult * mult;
      if (mods.dodgeCdPct) dodgeCdPct += mods.dodgeCdPct * mult;
      if (mods.phantomMine) phantomMine += mods.phantomMine * mult;
      if (mods.dragonHeart) dragonHeart += mods.dragonHeart * mult;
      if (mods.entropyMult) entropyMult += mods.entropyMult * mult;
      if (mods.overdriveBonus) overdriveBonus += mods.overdriveBonus * mult;
      if (mods.parryReflect) parryReflect += mods.parryReflect * mult;
      if (mods.parryEntropy) parryEntropy += mods.parryEntropy * mult;
      if (mods.slashDmgMult) slashDmgMult += mods.slashDmgMult * mult;
      if (mods.coinMult) coinMult += mods.coinMult * mult;
      if (mods.shardMult) shardMult += mods.shardMult * mult;
      if (mods.bossDmgMult) bossDmgMult += mods.bossDmgMult * mult;
      if (mods.pickupRange) pickupRange += mods.pickupRange * mult;
      if (mods.shopDiscount) shopDiscount += mods.shopDiscount * mult;
      if (mods.singularity) singularity += mods.singularity * mult;
      if (mods.brittleToxic) brittleToxic += mods.brittleToxic * mult;
      if (mods.goldenNova) goldenNova += mods.goldenNova * mult;
      if (mods.aegisBattery) aegisBattery += mods.aegisBattery * mult;
      if (mods.evadeChance) evadeChance += mods.evadeChance * mult;
      if (mods.phoenixRevive) phoenixRevive += mods.phoenixRevive * mult;
      if (mods.entrySlow) entrySlow += mods.entrySlow * mult;
      if (mods.roomEntropy) roomEntropy += mods.roomEntropy * mult;
      if (mods.overhealShield) overhealShield += mods.overhealShield * mult;
      if (mods.bulletSpeedMult) bulletSpeedMult += mods.bulletSpeedMult * mult;
      if (mods.overdriveHeal) overdriveHeal += mods.overdriveHeal * mult;
      if (mods.perfectDodgeBoost) perfectDodgeBoost += mods.perfectDodgeBoost * mult;
      if (mods.splitOnHit) splitOnHit += mods.splitOnHit * mult;
      if (mods.corpseExplosion) corpseExplosion += mods.corpseExplosion * mult;
      if (mods.corpseExplosionBoost) corpseExplosionBoost += mods.corpseExplosionBoost * mult;
      if (mods.executeThreshold) executeThreshold += mods.executeThreshold * mult;
      if (mods.executeFrenzy) executeFrenzy += mods.executeFrenzy * mult;
      if (mods.killFrenzy) killFrenzy += mods.killFrenzy * mult;
      if (mods.microMissiles) microMissiles += mods.microMissiles * mult;
      if (mods.dashNova) dashNova += mods.dashNova * mult;
      if (mods.ricochetKill) ricochetKill += mods.ricochetKill * mult;
      if (mods.novaBurst) novaBurst += mods.novaBurst * mult;
      if (mods.bulletSizeMult) bulletSizeMult += mods.bulletSizeMult * mult;
      if (mods.frostShatter) frostShatter += mods.frostShatter * mult;
      if (mods.frostShatterBoost) frostShatterBoost += mods.frostShatterBoost * mult;
      if (mods.frostDmgBonus) frostDmgBonus += mods.frostDmgBonus * mult;
      if (mods.soulHarvest) soulHarvest += mods.soulHarvest * mult;
      if (mods.orbitalStrike) orbitalStrike += mods.orbitalStrike * mult;
      if (mods.openingRush) openingRush += mods.openingRush * mult;
      if (mods.superShot) superShot += mods.superShot * mult;
      if (mods.superOrbital) superOrbital += mods.superOrbital * mult;
      if (mods.bonusRelicLuck) bonusRelicLuck += mods.bonusRelicLuck * mult;
    };

    Object.keys(counts).forEach((rid) => {
      if (XLY.RELICS[rid]) applyMods(XLY.RELICS[rid].mods, counts[rid]);
    });
    if (player.boonMods) applyMods(player.boonMods, 1);

    // Compute active synergies
    const activeSyns = [];
    for (const syn of XLY.SYNERGIES) {
      if (syn.requires.every((req) => counts[req] > 0)) {
        activeSyns.push(syn);
        applyMods(syn.mods, 1);
      }
    }
    player.synergies = activeSyns;

    // Late-game exponential compounding: Ascension Tiers + Relic Resonance + Synergy Amplification
    const pTierData = computePowerTierInfo(player, up);
    const ptInfo = pTierData.info;
    player.powerScore = pTierData.score;
    player.powerTier = ptInfo.tier;
    player.powerTierInfo = ptInfo;

    dmgMult *= ptInfo.dmgMult;
    fireRateMult *= ptInfo.fireRateMult;
    extraProjectiles += ptInfo.extraProj;
    pierce += ptInfo.pierce;
    bounces += ptInfo.bounces;
    critChance += ptInfo.critChance;
    critMult += ptInfo.critMult;
    bulletSizeMult += ptInfo.bulletSize;
    moveSpeedPct += ptInfo.moveSpeed;

    const relicOverflow = Math.max(0, player.relics.length - 2);
    if (relicOverflow > 0) {
      dmgMult += Math.min(0.24, relicOverflow * 0.02);
      fireRateMult += Math.min(0.12, relicOverflow * 0.01);
    }
    if (activeSyns.length > 0) {
      dmgMult += activeSyns.length * 0.10;
      fireRateMult += activeSyns.length * 0.04;
    }

    if (goldenGreed > 0) {
      dmgMult += Math.min(0.6 * goldenGreed, Math.floor(player.coins / 10) * 0.06 * goldenGreed);
    }
    if (soulHarvest > 0) {
      dmgMult += Math.min(0.6 * soulHarvest, Math.floor((player.runShards || 0) / 10) * 0.05 * soulHarvest);
    }
    if (dragonHeart > 0 && player.hp <= 4) {
      dmgMult += 0.55;
    }
    // Kill-streak combo momentum
    const comboTier = Math.min(6, Math.floor((player.combo || 0) / 5));
    if (comboTier > 0) {
      fireRateMult += comboTier * 0.04;
      moveSpeedPct += comboTier * 0.035;
    }
    // Kill Frenzy stacks
    const fStacks = Math.min(10, player.frenzyStacks || 0);
    if (killFrenzy > 0 && fStacks > 0) {
      fireRateMult += fStacks * 0.06;
      moveSpeedPct += fStacks * 0.025;
      dmgMult += fStacks * 0.04;
    }
    // Opening Rush drum
    if (openingRush > 0 && (player.openingRushTimer || 0) > 0) {
      fireRateMult += 0.35;
      dmgMult += 0.25;
      critChance += 0.15;
    }
    if (player.overdriveTimer > 0) {
      dmgMult *= 1.28;
      fireRateMult *= 1.25;
      moveSpeedPct += 0.15;
    }
    if ((player.killSurgeTimer || 0) > 0) {
      moveSpeedPct += 0.15;
    }
    // Smooth late-game diminishing-returns soft caps (linear below 2.4 / 1.85 so early builds stay exact)
    if (dmgMult > 2.4) {
      dmgMult = 2.4 + Math.sqrt((dmgMult - 2.4) * 1.45);
    }
    dmgMult = Math.min(6.2, dmgMult);
    if (fireRateMult > 1.85) {
      fireRateMult = 1.85 + Math.sqrt((fireRateMult - 1.85) * 0.72);
    }
    fireRateMult = Math.min(3.2, fireRateMult);
    critMult = Math.min(3.4, critMult);
    extraProjectiles = Math.min(4, extraProjectiles);
    const chillMult = (player.chillTimer || 0) > 0 ? 0.78 : 1;

    player.stats = {
      damageMult: Math.max(0.4, dmgMult),
      fireRateMult: Math.max(0.5, fireRateMult),
      moveSpeed: Math.min(450, 228 * (1 + moveSpeedPct)) * chillMult,
      critChance: Math.min(0.95, critChance),
      critMult,
      powerTier: ptInfo.tier,
      powerScore: pTierData.score,
      extraProjectiles,
      homing: homing > 0,
      homingBoost: homingBoost > 0,
      bounces,
      pierce,
      chainLightning,
      orbitalCount: Math.min(4, orbitalCount),
      poison,
      frost,
      killHealChance: Math.min(0.45, killHealChance),
      explosiveCrit,
      bombDmgMult,
      dodgeCd: Math.max(0.42, 1.05 * (1 + dodgeCdPct)),
      phantomMine,
      entropyMult,
      overdriveBonus,
      parryReflect: parryReflect > 0,
      parryEntropy,
      slashDmgMult,
      coinMult,
      shardMult,
      bossDmgMult,
      pickupRange,
      shopDiscount: Math.min(0.45, shopDiscount),
      singularity: singularity > 0,
      brittleToxic: brittleToxic > 0,
      goldenNova: goldenNova > 0,
      aegisBattery,
      evadeChance: Math.min(0.55, evadeChance),
      phoenixRevive: phoenixRevive > 0,
      entrySlow,
      roomEntropy,
      overhealShield: overhealShield > 0,
      bulletSpeedMult,
      overdriveHeal,
      perfectDodgeBoost: perfectDodgeBoost > 0,
      splitOnHit,
      corpseExplosion,
      corpseExplosionBoost: corpseExplosionBoost > 0,
      executeThreshold: Math.min(0.42, executeThreshold),
      executeFrenzy: executeFrenzy > 0,
      killFrenzy,
      microMissiles,
      dashNova,
      ricochetKill: ricochetKill > 0,
      novaBurst: novaBurst > 0,
      bulletSizeMult,
      frostShatter,
      frostShatterBoost: frostShatterBoost > 0,
      frostDmgBonus,
      soulHarvest,
      orbitalStrike,
      openingRush,
      superShot: superShot > 0,
      superOrbital: superOrbital > 0,
      bonusRelicLuck: bonusRelicLuck > 0,
      skillCdMult: Math.max(0.42, 1 - (up.skill_haste || 0) * 0.07 + ((cMods && cMods.skillCdPct) || 0))
    };
    return player.stats;
  }

  function notifyPowerAscension(state, prevTier) {
    const p = state && state.player;
    if (!p || (p.powerTier || 0) <= prevTier) return;
    const info = p.powerTierInfo;
    if (!info) return;
    if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(info.tier);
    addShake(state, 7 + info.tier * 2);
    state.rings.push({ x: p.x, y: p.y, r: 12, maxR: 130 + info.tier * 26, color: info.color, life: 0.36 });
    spawnBurst(state, p.x, p.y, info.color, 22 + info.tier * 6, 220);
    addFloat(state, p.x, p.y - 54, `⚡ 战力跃迁：${info.name}!`, info.color, 21);
    if (state.onBanner) {
      state.onBanner(`POWER TIER ${info.tier}`, `战力跃迁 · ${info.name}`, `攻击×${info.dmgMult.toFixed(2)} · 射速×${info.fireRateMult.toFixed(2)}${info.extraProj > 0 ? ` · 额外弹道+${info.extraProj}` : ''}`, info.tier >= 3 ? 'legendary' : 'epic');
    }
  }

  function grantRelic(state, relicId, isBonus) {
    const r = XLY.RELICS[relicId];
    if (!r) return;
    const p = state.player;
    const prevSynCount = p.synergies.length;
    const prevTier = p.powerTier || 0;
    p.relics.push(relicId);
    if (XLY.Save && XLY.Save.recordCodex) XLY.Save.recordCodex('relics', relicId);
    if (r.mods && r.mods.maxHpBonus) {
      p.maxHp = Math.max(2, p.maxHp + r.mods.maxHpBonus);
      if (r.mods.maxHpBonus > 0) p.hp = Math.min(p.maxHp, p.hp + r.mods.maxHpBonus);
      else p.hp = Math.min(p.hp, p.maxHp);
    }
    if (r.mods && r.mods.shieldGain) {
      p.shield += r.mods.shieldGain;
    }
    recomputeStats(p, XLY.Save.data);
    XLY.Audio.playRelic();
    spawnBurst(state, p.x, p.y, r.color || '#fbbf24', 18, 180);
    if (state.onBanner) {
      state.onBanner(XLY.CONST.RARITY_LABEL[r.rarity] || 'RELIC', r.name, r.desc, r.rarity);
    }
    if (p.synergies.length > prevSynCount) {
      const latest = p.synergies[p.synergies.length - 1];
      if (XLY.Save && XLY.Save.recordCodex) XLY.Save.recordCodex('synergies', latest.id);
      addFloat(state, p.x, p.y - 44, `共鸣激活：${latest.name}!`, '#c084fc', 18);
    }
    notifyPowerAscension(state, prevTier);
    if (!isBonus && XLY.Indie && XLY.Indie.checkAndApplyEvolution) {
      XLY.Indie.checkAndApplyEvolution(state);
    }
    // Pandora mystery box spawns 2 bonus unowned relics
    if (!isBonus && r.mods && r.mods.pandoraBonus) {
      for (let i = 0; i < r.mods.pandoraBonus; i++) {
        const bonusPool = Object.keys(XLY.RELICS).filter((id) => id !== 'mystery_box' && !p.relics.includes(id));
        if (bonusPool.length > 0) {
          const picked = bonusPool[Math.floor(Math.random() * bonusPool.length)];
          grantRelic(state, picked, true);
        }
      }
    }
  }

  function grantWeapon(state, weaponId) {
    const w = XLY.WEAPONS[weaponId];
    if (!w) return;
    if (XLY.Save && XLY.Save.recordCodex) XLY.Save.recordCodex('weapons', weaponId);
    const p = state.player;
    const existingIdx = p.weapons.findIndex((x) => x.id === weaponId);
    if (existingIdx >= 0) {
      p.activeWeaponIdx = existingIdx;
      const curRf = (p.weapons[existingIdx] && p.weapons[existingIdx].runRefine) || 0;
      if (XLY.WeaponUpgrade && XLY.WeaponUpgrade.refineRunWeapon && curRf < XLY.WeaponUpgrade.MAX_RUN_REFINE) {
        XLY.WeaponUpgrade.refineRunWeapon(state, existingIdx, true);
      } else {
        p.runDamageBonus += 0.08;
        recomputeStats(p, XLY.Save.data);
        addFloat(state, p.x, p.y - 36, `${w.name} 强化 +8% 伤害`, '#fbbf24', 15);
      }
    } else if (p.weapons.length < 2) {
      p.weapons.push(XLY.WeaponUpgrade && XLY.WeaponUpgrade.cloneWeapon ? XLY.WeaponUpgrade.cloneWeapon(w, 0) : { ...w, runRefine: 0 });
      p.activeWeaponIdx = p.weapons.length - 1;
    } else {
      const dropped = p.weapons[p.activeWeaponIdx];
      p.weapons[p.activeWeaponIdx] = XLY.WeaponUpgrade && XLY.WeaponUpgrade.cloneWeapon ? XLY.WeaponUpgrade.cloneWeapon(w, 0) : { ...w, runRefine: 0 };
      if (state.currentRoom) {
        state.currentRoom.pedestals.push({
          id: `drop_${dropped.id}_${Date.now()}`,
          kind: 'weapon',
          itemId: dropped.baseId || dropped.id,
          x: p.x + 28,
          y: p.y + 12,
          taken: false
        });
      }
    }
    XLY.Audio.playRelic();
    if (state.onBanner) {
      state.onBanner(XLY.CONST.RARITY_LABEL[w.rarity] || 'WEAPON', `获得武器：${w.name}`, w.desc, w.rarity);
    }
    if (XLY.Indie && XLY.Indie.checkAndApplyEvolution) {
      XLY.Indie.checkAndApplyEvolution(state);
    }
  }

  function tileAt(room, wx, wy) {
    const c = Math.floor(wx / C.TILE_SIZE);
    const r = Math.floor(wy / C.TILE_SIZE);
    if (r < 0 || r >= C.ROOM_ROWS || c < 0 || c >= C.ROOM_COLS) return C.TILE.WALL;
    return room.tiles[r][c];
  }

  function isSolidForEntity(room, wx, wy, flying) {
    const t = tileAt(room, wx, wy);
    if (t === C.TILE.WALL) return true;
    if (flying) return false;
    return t === C.TILE.ROCK || t === C.TILE.PIT;
  }

  function resolveEntityWalls(room, ent) {
    const r = ent.radius;
    const minX = C.ROOM_MIN_X + r;
    const maxX = C.ROOM_MAX_X - r;
    const minY = C.ROOM_MIN_Y + r;
    const maxY = C.ROOM_MAX_Y - r;

    // Allow players into open doorway corridors slightly for seamless room transitions
    let inOpenDoorX = false;
    let inOpenDoorY = false;
    if (ent.isPlayer && room.cleared) {
      const nearMidY = Math.abs(ent.y - C.CENTER_Y) < 26;
      const nearMidX = Math.abs(ent.x - C.CENTER_X) < 26;
      if (nearMidY && ((room.doors.W && room.doors.W.revealed) || (room.doors.E && room.doors.E.revealed))) {
        inOpenDoorX = true;
      }
      if (nearMidX && ((room.doors.N && room.doors.N.revealed) || (room.doors.S && room.doors.S.revealed))) {
        inOpenDoorY = true;
      }
    }

    if (!inOpenDoorX) ent.x = clamp(ent.x, minX, maxX);
    if (!inOpenDoorY) ent.y = clamp(ent.y, minY, maxY);

    // Tile-based circle pushout for ROCK and PIT
    if (ent.flying) return;
    const c0 = Math.max(C.MIN_COL, Math.floor((ent.x - r) / C.TILE_SIZE));
    const c1 = Math.min(C.MAX_COL, Math.floor((ent.x + r) / C.TILE_SIZE));
    const r0 = Math.max(C.MIN_ROW, Math.floor((ent.y - r) / C.TILE_SIZE));
    const r1 = Math.min(C.MAX_ROW, Math.floor((ent.y + r) / C.TILE_SIZE));
    for (let gy = r0; gy <= r1; gy++) {
      for (let gx = c0; gx <= c1; gx++) {
        const t = room.tiles[gy][gx];
        if (t !== C.TILE.ROCK && t !== C.TILE.PIT) continue;
        const rx = gx * C.TILE_SIZE;
        const ry = gy * C.TILE_SIZE;
        const nearX = clamp(ent.x, rx, rx + C.TILE_SIZE);
        const nearY = clamp(ent.y, ry, ry + C.TILE_SIZE);
        const dx = ent.x - nearX;
        const dy = ent.y - nearY;
        const d = Math.hypot(dx, dy);
        if (d < r) {
          if (d > 0.001) {
            ent.x += (dx / d) * (r - d);
            ent.y += (dy / d) * (r - d);
          } else {
            ent.y -= r;
          }
        }
      }
    }
  }

  function spawnEnemiesForRoom(state, room, isReinforcement) {
    if (room.cleared || (!isReinforcement && room.enemies.length > 0)) return;
    const biome = XLY.BIOMES[state.floor.biomeId] || XLY.BIOMES.vault;
    const diff = C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
    const heat = Math.max(0, Math.min(10, Number(state.heatLevel) || 0));
    const heatHpMult = 1 + heat * 0.10;
    const heatSpdMult = 1 + heat * 0.025;
    const endlessFloor = state.isEndless ? Math.max(1, Math.floor(Number(state.endlessFloor) || 1)) : 0;
    const endlessHpMult = endlessFloor > 0 ? (1 + (endlessFloor - 1) * 0.34) : 1;
    const endlessSpdMult = endlessFloor > 0 ? (1 + Math.min(0.75, (endlessFloor - 1) * 0.045)) : 1;
    const allBiomes = XLY.ALL_BIOME_ORDER || XLY.BIOME_ORDER || [];
    const biomeIdx = Math.max(0, allBiomes.indexOf(state.floor.biomeId));
    const chapterHpMult = state.isEndless ? 1 : (1 + biomeIdx * 0.18 + Math.pow(biomeIdx, 1.55) * 0.045);
    const mpCoopMult = (state.mp && state.mp.active && state.mp.mode === 'coop')
      ? ((XLY.Multiplayer && XLY.Multiplayer.COOP_HP_MULT) || 1.55)
      : 1;

    if (room.type === 'boss') {
      const def = XLY.BOSSES[room.bossId || biome.bossId];
      const maxHp = Math.round(def.hp * 1.38 * chapterHpMult * diff.hpMult * heatHpMult * endlessHpMult * mpCoopMult);
      room.enemies.push({
        id: `boss_${def.id}`,
        isBoss: true,
        bossId: def.id,
        name: def.name,
        subtitle: def.subtitle,
        x: C.CENTER_X,
        y: C.CENTER_Y - 120,
        vx: 0, vy: 0,
        radius: def.radius,
        speed: def.speed * diff.speedMult * heatSpdMult * endlessSpdMult,
        hp: maxHp,
        maxHp,
        _coopScaled: mpCoopMult > 1,
        damage: def.damage,
        color: def.color,
        accent: def.accent,
        patterns: def.patterns,
        shardReward: def.shardReward,
        phase: 1,
        patternTimer: 1.4,
        patternIdx: 0,
        hitFlash: 0,
        poisonTimer: 0,
        frostTimer: state.player.stats.entrySlow || 0,
        spawnTimer: 0.45,
        seed: Math.random() * 100
      });
      if (XLY.Save && XLY.Save.recordCodex) XLY.Save.recordCodex('bosses', def.id, 0);
      XLY.Audio.playBossRoar();
      return;
    }

    const mut = state.floor.mutator;
    const bloodMoon = mut === 'blood_moon';
    const glassCannon = mut === 'glass_cannon';
    const isSwarm = room.roomTag === 'swarm';
    const isHorde = room.type === 'horde';
    const isBounty = room.roomTag === 'bounty';
    const baseCount = room.spawnCount || 4;
    const endlessExtra = endlessFloor >= 3 ? Math.min(4, Math.floor((endlessFloor - 1) / 3)) : 0;
    const count = isReinforcement
      ? Math.max(3, Math.ceil(baseCount * (isHorde ? 0.9 : 0.78)))
      : baseCount + (isSwarm ? 2 : 0) + (isHorde ? 1 : 0) + (diff.extraEnemies || 0) + endlessExtra;
    if (!isReinforcement && state.player && state.player.stats.openingRush > 0) {
      state.player.openingRushTimer = state.player.stats.openingRush;
      recomputeStats(state.player, XLY.Save.data);
      addFloat(state, state.player.x, state.player.y - 40, '战鼓狂潮！', '#fb923c', 17);
    }
    for (let i = 0; i < count; i++) {
      const extraElite = (heat >= 3 && i === 1 && Math.random() < heat * 0.04) || (i === 1 && Math.random() < (diff.eliteChanceBonus || 0) * 0.55);
      const isElite = ((room.type === 'elite' || room.type === 'gauntlet' || (isHorde && isReinforcement)) && i === 0) ||
        (state.floor.depth >= 1 && i === 0 && Math.random() < ((bloodMoon ? 0.5 : 0.25) + (diff.eliteChanceBonus || 0) + (heat >= 3 ? heat * 0.04 : 0))) ||
        extraElite;
      let pool = isElite ? biome.elitePool : biome.enemyPool;
      let isRiftInvader = false;
      if (isElite && !isReinforcement && state.floor.depth >= 3 && Math.random() < 0.25 && XLY.BIOME_ORDER) {
        const others = XLY.BIOME_ORDER.filter((id) => id !== state.floor.biomeId);
        const otherBiome = XLY.BIOMES[others[Math.floor(Math.random() * others.length)]];
        if (otherBiome && otherBiome.elitePool && otherBiome.elitePool.length > 0) {
          pool = otherBiome.elitePool;
          isRiftInvader = true;
        }
      }
      const eid = pool[Math.floor(Math.random() * pool.length)];
      const def = XLY.ENEMIES[eid];
      let sx = C.CENTER_X;
      let sy = C.CENTER_Y;
      for (let attempt = 0; attempt < 25; attempt++) {
        const cx = C.ROOM_MIN_X + 70 + Math.random() * (C.ROOM_MAX_X - C.ROOM_MIN_X - 140);
        const cy = C.ROOM_MIN_Y + 70 + Math.random() * (C.ROOM_MAX_Y - C.ROOM_MIN_Y - 140);
        if (dist(cx, cy, state.player.x, state.player.y) < 170) continue;
        if (!isSolidForEntity(room, cx, cy, def.flying)) {
          sx = cx; sy = cy; break;
        }
      }
      const depthScale = 1 + state.floor.depth * 0.22;
      let maxHp = Math.round(def.hp * depthScale * chapterHpMult * diff.hpMult * heatHpMult * endlessHpMult * mpCoopMult * (isElite ? 2.1 : 1) * (isSwarm ? 0.75 : 1));
      let eSpeed = def.speed * diff.speedMult * heatSpdMult * endlessSpdMult * (isElite ? 1.08 : 1) * (bloodMoon ? 1.15 : 1) * (glassCannon ? 1.12 : 1) * (isSwarm ? 1.1 : 1);
      let eSkillCd = (2.2 + Math.random() * 2.0) * (diff.skillCdMult || 1);
      let eliteAffix = null;
      let energyShield = 0;
      let kbResist = 0;
      if (isElite) {
        const affixes = ['shielded_aegis', 'juggernaut', 'vanguard_haste', 'berserker'];
        eliteAffix = affixes[Math.floor(Math.random() * affixes.length)];
        if (eliteAffix === 'shielded_aegis') {
          energyShield = Math.max(12, Math.round(maxHp * 0.35));
        } else if (eliteAffix === 'juggernaut') {
          maxHp = Math.round(maxHp * 1.4);
          kbResist = 0.65;
        } else if (eliteAffix === 'vanguard_haste') {
          eSpeed *= 1.22;
          eSkillCd *= 0.72;
        }
      }
      if (isReinforcement && state.rings) {
        state.rings.push({ x: sx, y: sy, r: 8, maxR: 46, color: '#fb923c', life: 0.35 });
      }
      room.enemies.push({
        id: `e_${eid}_${i}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        defId: eid,
        name: isRiftInvader ? `裂隙·${def.name}` : def.name,
        x: sx, y: sy,
        vx: 0, vy: 0,
        radius: isElite ? def.radius * 1.18 : def.radius,
        speed: eSpeed,
        hp: maxHp, maxHp,
        _coopScaled: mpCoopMult > 1,
        damage: def.damage,
        score: def.score,
        coinDrop: def.coinDrop,
        ai: def.ai,
        color: def.color,
        accent: isBounty ? '#fbbf24' : (isRiftInvader ? '#c084fc' : def.accent),
        visualType: def.visualType,
        flying: Boolean(def.flying),
        shielded: Boolean(def.shielded),
        isElite,
        eliteAffix,
        energyShield,
        maxEnergyShield: energyShield,
        shieldRegenDelay: 0,
        kbResist,
        bountyTag: isBounty,
        isRiftInvader,
        facing: 0,
        aiTimer: 0.7 + Math.random() * 1.2,
        biome: def.biome || state.floor.biomeId,
        skillCd: eSkillCd,
        skillCastFlash: 0,
        buffTimer: 0,
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        hitFlash: 0,
        poisonTimer: 0,
        frostTimer: state.player.stats.entrySlow || 0,
        spawnTimer: isHorde ? 0.38 : (isReinforcement ? 0.55 : 0.42),
        seed: Math.random() * 100
      });
      if (XLY.Save && XLY.Save.recordCodex) XLY.Save.recordCodex('enemies', eid, 0);
    }
  }

  function gainEntropy(stateOrPlayer, amount) {
    const p = stateOrPlayer && stateOrPlayer.player ? stateOrPlayer.player : stateOrPlayer;
    const mut = stateOrPlayer && stateOrPlayer.floor ? stateOrPlayer.floor.mutator : null;
    if (!p || p.overdriveTimer > 0) return;
    const mult = p.stats.entropyMult * (mut === 'entropy_storm' ? 2.0 : 1.0);
    p.entropy = Math.min(100, p.entropy + amount * mult);
  }

  function damagePlayer(state, amount, sourceX, sourceY) {
    if (state.mp && state.mp.active && state.mp.mode === 'pvp' && XLY.Multiplayer && XLY.Multiplayer.damageLocalPlayerPvp) {
      return XLY.Multiplayer.damageLocalPlayerPvp(state, amount, sourceX, sourceY);
    }
    const p = state.player;
    if (p.invulnTimer > 0 || p.dodgeTimer > 0) return false;
    // Mirror Cloak evade chance
    if (p.stats.evadeChance > 0 && Math.random() < p.stats.evadeChance) {
      p.invulnTimer = 0.55;
      state.rings.push({ x: p.x, y: p.y, r: 8, maxR: 72, color: '#67e8f9', life: 0.24 });
      addFloat(state, p.x, p.y - 28, '镜像闪避!', '#67e8f9', 15);
      XLY.Audio.playParry();
      return false;
    }
    const diff = C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
    const finalAmt = Math.max(1, Math.round(amount * (diff.dmgMult || 1)));
    p.roomHitTaken = true;
    p.invulnTimer = (state.difficulty === 'hell' || state.difficulty === 'abyssal') ? 0.48 : (state.difficulty === 'nightmare' ? 0.56 : 0.64);
    p.hitFlash = 0.2;
    let rem = finalAmt;
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, rem);
      p.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      p.hp = Math.max(0, p.hp - rem);
      recomputeStats(p, XLY.Save.data);
    }
    XLY.Audio.playPlayerHurt();
    addShake(state, 9);
    spawnBurst(state, p.x, p.y, '#ef4444', 12, 170);
    addFloat(state, p.x, p.y - 26, `-${finalAmt}`, '#f87171', 16);
    if (sourceX !== undefined) {
      const a = Math.atan2(p.y - sourceY, p.x - sourceX);
      p.vx += Math.cos(a) * 180;
      p.vy += Math.sin(a) * 180;
    }
    if (p.hp <= 0) {
      if (p.stats.phoenixRevive && !p.phoenixUsed) {
        p.phoenixUsed = true;
        p.hp = Math.max(2, Math.ceil(p.maxHp * 0.5));
        p.shield += 2;
        p.invulnTimer = 2.0;
        if (state.currentRoom) {
          state.currentRoom.bullets = state.currentRoom.bullets.filter((b) => b.fromPlayer);
        }
        state.rings.push({ x: p.x, y: p.y, r: 16, maxR: 280, color: '#fb923c', life: 0.45 });
        spawnBurst(state, p.x, p.y, '#fbbf24', 28, 260);
        addFloat(state, p.x, p.y - 42, '不死鸟涅槃！', '#fde047', 22);
        XLY.Audio.playOverdrive();
        recomputeStats(p, XLY.Save.data);
        return true;
      }
      if (state.mp && state.mp.active && state.mp.mode === 'coop' && XLY.Multiplayer && XLY.Multiplayer.handleCoopPlayerDown && XLY.Multiplayer.handleCoopPlayerDown(state)) {
        return true;
      }
      if (state.onGameOver) state.onGameOver();
    }
    return true;
  }

  function enforcePlayerBulletCap(bullets, maxAllowed) {
    if (!Array.isArray(bullets)) return;
    const cap = maxAllowed === undefined ? MAX_PLAYER_BULLETS : maxAllowed;
    let playerCount = 0;
    for (let i = 0; i < bullets.length; i++) {
      if (bullets[i].fromPlayer) playerCount++;
    }
    if (playerCount <= cap) return;
    let toDrop = playerCount - cap;
    let w = 0;
    for (let i = 0; i < bullets.length; i++) {
      if (toDrop > 0 && bullets[i].fromPlayer) {
        toDrop--;
        continue;
      }
      bullets[w++] = bullets[i];
    }
    bullets.length = w;
  }

  function pushBullet(state, bullet) {
    if (state._inBulletLoop) {
      if (!state._queuedBullets) state._queuedBullets = [];
      if (bullet && bullet.fromPlayer) {
        const roomBullets = (state.currentRoom && state.currentRoom.bullets) || [];
        let playerCount = 0;
        for (let i = 0; i < roomBullets.length; i++) {
          if (roomBullets[i].fromPlayer) playerCount++;
        }
        for (let i = 0; i < state._queuedBullets.length; i++) {
          if (state._queuedBullets[i].fromPlayer) playerCount++;
        }
        if (playerCount >= MAX_PLAYER_BULLETS) {
          const qIdx = state._queuedBullets.findIndex((b) => b.fromPlayer);
          if (qIdx >= 0) state._queuedBullets.splice(qIdx, 1);
        }
      }
      state._queuedBullets.push(bullet);
    } else if (state.currentRoom && state.currentRoom.bullets) {
      const arr = state.currentRoom.bullets;
      if (bullet && bullet.fromPlayer) {
        let playerCount = 0;
        let oldestIdx = -1;
        for (let i = 0; i < arr.length; i++) {
          if (arr[i].fromPlayer) {
            if (oldestIdx === -1) oldestIdx = i;
            playerCount++;
          }
        }
        if (playerCount >= MAX_PLAYER_BULLETS && oldestIdx !== -1) {
          arr.splice(oldestIdx, 1);
        }
      }
      arr.push(bullet);
    }
  }

  function triggerOrbitalStrike(state, x, y, baseDmg) {
    const room = state.currentRoom;
    if (!room) return;
    state.beams.push({ x1: x, y1: 0, x2: x, y2: y, color: '#fde047', width: 16, life: 0.28 });
    state.rings.push({ x, y, r: 10, maxR: 82, color: '#fde047', life: 0.3 });
    addShake(state, 7);
    XLY.Audio.playExplosion();
    spawnBurst(state, x, y, '#fde047', 16, 200);
    for (const e of room.enemies) {
      if (e.hp > 0 && dist(x, y, e.x, e.y) <= 78 + e.radius) {
        damageEnemy(state, e, baseDmg, { fromX: x, fromY: y, ignoreShield: true, noChain: true });
      }
    }
    room.bullets = room.bullets.filter((b) => b.fromPlayer || dist(x, y, b.x, b.y) > 92);
  }

  function triggerCrimsonNova(state) {
    const p = state.player;
    if (!p || !state.currentRoom) return;
    state.rings.push({ x: p.x, y: p.y, r: 12, maxR: 120, color: '#fb7185', life: 0.28 });
    XLY.Audio.playShoot('bow');
    const dmg = 18 * p.stats.damageMult;
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 / 12) * i;
      pushBullet(state, {
        fromPlayer: true,
        isSplit: true,
        x: p.x + Math.cos(a) * 18,
        y: p.y + Math.sin(a) * 18,
        vx: Math.cos(a) * 520,
        vy: Math.sin(a) * 520,
        radius: 6,
        color: '#fb7185',
        glow: '#e11d48',
        damage: dmg,
        life: 0.85,
        pierce: 2,
        hitIds: new Set()
      });
    }
  }

  function damageEnemy(state, e, baseDmg, options) {
    if (!e || e.hp <= 0) return;
    const opts = options || {};
    const p = state.player;
    const room = state.currentRoom;

    // Front shield mitigation on slag shielder
    if (e.shielded && opts.fromX !== undefined && !opts.ignoreShield) {
      const angToSrc = Math.atan2(opts.fromY - e.y, opts.fromX - e.x);
      let diff = angToSrc - e.facing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < 0.95) {
        baseDmg *= 0.35;
        addFloat(state, e.x, e.y - e.radius, '格挡', '#fde047', 11);
      }
    }

    let dmg = baseDmg;
    const diff = C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
    if (!e.isDummy && diff.armorDR > 0) dmg *= (1 - diff.armorDR);
    if (e.isBoss && (e.bossArmorTimer || 0) > 0) dmg *= 0.65;
    const floorMut = state.floor ? state.floor.mutator : null;
    if (floorMut === 'glass_cannon') dmg *= 1.35;
    if ((e.isBoss || e.isElite) && p.stats.bossDmgMult > 1) dmg *= p.stats.bossDmgMult;
    if (p.stats.brittleToxic && e.poisonTimer > 0 && e.frostTimer > 0) dmg *= 1.3;
    if (e.frostTimer > 0 && p.stats.frostDmgBonus > 0) dmg *= (1 + p.stats.frostDmgBonus);
    if (e.isBoss && p.stats.executeThreshold > 0 && e.hp / e.maxHp <= 0.25) dmg *= 1.4;

    const guaranteedCrit = p.perfectCritTimer > 0;
    const critProb = p.stats.critChance + (opts.extraCritChance || 0) + (floorMut === 'relic_echo' ? 0.12 : 0);
    const isCrit = opts.forceCrit || guaranteedCrit || Math.random() < critProb;
    if (isCrit) {
      let mult = p.stats.critMult + (opts.extraCritMult || 0);
      if (p.stats.goldenNova && Math.random() < 0.2) mult *= 2;
      dmg *= mult;
    }

    let finalDmg = Math.max(1, Math.round(dmg));
    let executed = false;
    if (!e.isDummy && !e.isBoss && p.stats.executeThreshold > 0 && e.hp > 0 && (e.hp / e.maxHp) <= p.stats.executeThreshold) {
      finalDmg = Math.max(finalDmg, e.hp);
      executed = true;
    }
    // Difficulty-scaled single-hit armor cap prevents late-game instant one-shots
    if (e.isBoss && !executed) {
      const bossCap = Math.max(12, Math.round(e.maxHp * (diff.bossHitCap || 0.14)));
      if (finalDmg > bossCap) finalDmg = bossCap;
    } else if (!e.isDummy && !e.isBoss && !executed && diff.singleHitCap > 0) {
      const mobCap = Math.max(8, Math.round(e.maxHp * diff.singleHitCap));
      if (finalDmg > mobCap) finalDmg = mobCap;
    }
    const prevHp = e.hp;
    // Boss adaptive burst hardening
    if (e.isBoss && !e.isDummy) {
      e.bossBurstAccum = (e.bossBurstAccum || 0) + finalDmg;
      if ((e.bossArmorTimer || 0) <= 0 && e.bossBurstAccum > e.maxHp * 0.22) {
        e.bossArmorTimer = 1.8;
        e.bossBurstAccum = 0;
        addFloat(state, e.x, e.y - e.radius - 26, '护甲过载!', '#c084fc', 15);
        state.rings.push({ x: e.x, y: e.y, r: 16, maxR: e.radius + 42, color: '#a855f7', life: 0.26 });
      }
    }
    // Elite Aegis energy shield absorption
    if (!e.isDummy && (e.energyShield || 0) > 0) {
      e.shieldRegenDelay = 3.5;
      const absorbed = Math.min(e.energyShield, finalDmg);
      e.energyShield -= absorbed;
      const remain = finalDmg - absorbed;
      spawnBurst(state, e.x, e.y, '#38bdf8', 5, 130);
      if (e.energyShield <= 0) {
        addFloat(state, e.x, e.y - e.radius - 16, '护盾破损!', '#38bdf8', 15);
        state.rings.push({ x: e.x, y: e.y, r: 8, maxR: e.radius + 36, color: '#38bdf8', life: 0.24 });
        triggerHitstop(state, 0.025, true);
      }
      e.hp -= remain;
    } else {
      e.hp -= finalDmg;
    }
    e.hitFlash = 0.09;
    if (!opts.dot) {
      e.hitSquash = Math.min(1.15, (e.hitSquash || 0) + (isCrit ? 0.92 : 0.58));
      e.hitAngle = opts.fromX !== undefined
        ? Math.atan2(e.y - opts.fromY, e.x - opts.fromX)
        : (p.aimAngle || 0);
    }
    if (executed) {
      state.rings.push({ x: e.x, y: e.y, r: 8, maxR: 54, color: '#fb7185', life: 0.24 });
      addFloat(state, e.x, e.y - e.radius - 18, '处刑!', '#fb7185', 16);
      triggerHitstop(state, 0.036, true);
      addShake(state, 5.5);
      if (p.stats.executeFrenzy) {
        p.frenzyStacks = Math.min(10, (p.frenzyStacks || 0) + 3);
        p.frenzyTimer = 4.5;
        gainEntropy(state, 12);
        recomputeStats(p, XLY.Save.data);
      }
    }

    if ((p.stats.poison > 0 || opts.poison) && !opts.dot) e.poisonTimer = 3.2;
    if ((p.stats.frost > 0 || opts.frost) && !opts.dot) e.frostTimer = 2.2;

    if (opts.knockback && opts.fromX !== undefined && !e.isBoss) {
      const a = Math.atan2(e.y - opts.fromY, e.x - opts.fromX);
      const kbScale = 1 - (e.kbResist || 0);
      e.vx += Math.cos(a) * opts.knockback * kbScale;
      e.vy += Math.sin(a) * opts.knockback * kbScale;
    }

    if (!opts.dot) {
      XLY.Audio.playHit(isCrit);
      state.hitMarker = { x: e.x, y: e.y, timer: isCrit ? 0.2 : 0.13, maxTimer: isCrit ? 0.2 : 0.13, crit: isCrit };
      const disp = XLY.formatDisplayDamage ? XLY.formatDisplayDamage(finalDmg, { jitter: true }) : { value: finalDmg, text: String(finalDmg) };
      const isSixDigit = disp.value >= 100000;
      addFloat(
        state,
        e.x + (Math.random() - 0.5) * 20,
        e.y - e.radius - 6,
        isCrit ? `${disp.text}!` : disp.text,
        isCrit ? '#fde047' : (isSixDigit ? '#fed7aa' : '#f8fafc'),
        isCrit ? (isSixDigit ? 19 : 16) : (isSixDigit ? 15 : 13)
      );
      const heavyParticles = Boolean(state.particles && state.particles.length > 110);
      spawnBurst(state, e.x, e.y, isCrit ? '#fbbf24' : e.accent, heavyParticles ? 2 : (isCrit ? 9 : 4), isCrit ? 145 : 115);
      const impactAngle = opts.fromX !== undefined
        ? Math.atan2(e.y - opts.fromY, e.x - opts.fromX)
        : (p.aimAngle || 0);
      if (isCrit || !state.fx || state.fx.length <= 28) {
        spawnFx(state, {
          kind: 'impact_star',
          x: e.x - Math.cos(impactAngle) * (e.radius * 0.32),
          y: e.y - Math.sin(impactAngle) * (e.radius * 0.32),
          r: isCrit ? 19 : 11,
          angle: impactAngle + (Math.random() - 0.5) * 0.4,
          color: isCrit ? '#fde047' : (e.accent || '#fb923c'),
          life: isCrit ? 0.14 : 0.09,
          maxLife: isCrit ? 0.14 : 0.09
        });
      }
      if (isCrit) {
        state.rings.push({ x: e.x, y: e.y, r: 6, maxR: 38, color: '#fde047', life: 0.16 });
      }
      if (opts.fromX !== undefined && state.particles) {
        const sparkCount = heavyParticles ? 2 : (isCrit ? 7 : 4);
        const avail = MAX_PARTICLES - state.particles.length;
        const nSparks = Math.min(Math.max(0, avail), sparkCount);
        for (let i = 0; i < nSparks; i++) {
          const a = impactAngle + (Math.random() - 0.5) * (isCrit ? 1.05 : 0.85);
          const spd = (isCrit ? 185 : 145) + Math.random() * 175;
          state.particles.push({
            x: e.x, y: e.y,
            vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
            color: isCrit ? '#fef08a' : '#ffffff',
            size: isCrit ? 3.5 : 2.6,
            streak: true,
            life: 0.14 + Math.random() * 0.08,
            maxLife: 0.22
          });
        }
      }
      addCamKick(state, impactAngle, isCrit ? 4.2 : 1.9);
      if (!e.isDummy) {
        if (isCrit && finalDmg >= 42) triggerHitstop(state, 0.028, false);
        else if (isCrit) triggerHitstop(state, 0.018, false);
        else if (finalDmg >= 55) triggerHitstop(state, 0.014, false);
      }
      gainEntropy(p, e.isBoss ? 2.6 : 4);
    }

    if (isCrit && p.stats.explosiveCrit > 0 && !opts.noChain) {
      triggerExplosion(state, e.x, e.y, 72, 22 * p.stats.bombDmgMult, false);
    }
    if (isCrit && p.stats.goldenNova && Math.random() < 0.22 && !opts.noChain) {
      room.pickups.push({ id: `gn_${Math.random()}`, kind: 'coin', x: e.x, y: e.y, value: 1 });
    }
    if (isCrit && p.stats.novaBurst && !opts.dot && !opts.noChain) {
      p.critCounter = (p.critCounter || 0) + 1;
      if (p.critCounter % 6 === 0) triggerCrimsonNova(state);
    }
    if (!opts.dot && !opts.noChain && ((opts.superOrbital && p.stats.superOrbital) || (isCrit && p.stats.orbitalStrike > 0 && Math.random() < 0.35))) {
      triggerOrbitalStrike(state, e.x, e.y, Math.max(24, finalDmg * 0.85));
    }

    // Chain lightning
    if (p.stats.chainLightning > 0 && !opts.noChain && Math.random() < (0.35 + p.stats.chainLightning * 0.12)) {
      let cur = e;
      const hitSet = new Set([e.id]);
      for (let hop = 0; hop < 2; hop++) {
        const next = room.enemies.find((cand) => cand.hp > 0 && !hitSet.has(cand.id) && dist(cur.x, cur.y, cand.x, cand.y) < 165);
        if (!next) break;
        hitSet.add(next.id);
        state.beams.push({ x1: cur.x, y1: cur.y, x2: next.x, y2: next.y, color: '#60a5fa', width: 3, life: 0.14 });
        damageEnemy(state, next, finalDmg * 0.55, { noChain: true, ignoreShield: true });
        cur = next;
      }
    }

    // Boss Phase 2 transition
    if (e.isBoss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.55) {
      e.phase = 2;
      e.speed *= 1.25;
      addShake(state, 12);
      state.hitstop = 0.08;
      XLY.Audio.playBossRoar();
      if (state.onBossPhase2) state.onBossPhase2(e);
      addFloat(state, e.x, e.y - 54, '狂暴二阶段！', '#ef4444', 22);
      spawnBurst(state, e.x, e.y, '#ef4444', 26, 240);
      fireRadial(room, e.x, e.y, 12, 230, e.accent, 8);
    }

    if (e.isDummy) {
      e.hp = e.maxHp;
      return;
    }

    if (e.hp <= 0) {
      const overkill = !e.isBoss && (isCrit || finalDmg >= prevHp * 1.8);
      onEnemyKilled(state, e, { isCrit, finalDmg, overkill });
    }
  }

  function onEnemyKilled(state, e, killMeta) {
    if (!e || e._killed) return;
    e._killed = true;
    const km = killMeta || {};
    const isOverkill = Boolean(km.overkill);
    const p = state.player;
    const room = state.currentRoom;
    state.kills++;
    p.runKills = (p.runKills || 0) + 1;
    if (state.onBountyEvent) state.onBountyEvent('kill_8', 1);
    if (p.runKills % 14 === 0) {
      const prevTier = p.powerTier || 0;
      recomputeStats(p, XLY.Save.data);
      notifyPowerAscension(state, prevTier);
    }
    XLY.Save.data.totalKills = (XLY.Save.data.totalKills || 0) + 1;
    XLY.Audio.playEnemyDie();
    if (XLY.Audio.playKillConfirm) XLY.Audio.playKillConfirm((p.combo || 0) + 1, e.isElite, e.isBoss, isOverkill);

    // Directional shatter fragments & spark cone along killing blow vector
    const killAng = Number.isFinite(e.hitAngle) ? e.hitAngle : (p.aimAngle || 0);
    spawnBurst(state, e.x, e.y, e.accent || '#fb923c', e.isBoss ? 42 : (e.isElite ? 22 : 16), e.isBoss ? 290 : 185);
    if (state.particles) {
      const shardN = e.isBoss ? 14 : (e.isElite ? 9 : 5);
      for (let si = 0; si < shardN; si++) {
        const a = killAng + (Math.random() - 0.5) * 1.25;
        const spd = 160 + Math.random() * 240;
        state.particles.push({
          x: e.x, y: e.y,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          vz: 110 + Math.random() * 140, z: 6,
          rot: Math.random() * 6.28, vrot: (Math.random() - 0.5) * 16,
          color: si % 3 === 0 ? '#fde047' : (e.accent || e.color || '#fb923c'),
          size: 4 + Math.random() * 3.5,
          kind: 'kill_shard',
          life: 0.42 + Math.random() * 0.24,
          maxLife: 0.66
        });
      }
      const sparkN = e.isElite ? 12 : 7;
      for (let ki = 0; ki < sparkN; ki++) {
        const a = killAng + (Math.random() - 0.5) * 0.9;
        const spd = 240 + Math.random() * 260;
        state.particles.push({
          x: e.x, y: e.y,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          color: '#fef08a', size: 3.2, streak: true,
          life: 0.16 + Math.random() * 0.08, maxLife: 0.24
        });
      }
    }
    addCamKick(state, killAng, e.isBoss ? 10 : (e.isElite ? 6.5 : 3.2));
    spawnFx(state, {
      kind: 'kill_pop',
      x: e.x, y: e.y,
      r: e.isBoss ? 78 : (e.isElite ? 48 : 30),
      color: e.isElite ? '#fde047' : (e.accent || '#fb923c'),
      life: e.isBoss ? 0.36 : 0.22,
      maxLife: e.isBoss ? 0.36 : 0.22
    });

    // Multi-kill burst tracking
    if ((state.multiKillTimer || 0) > 0) state.multiKillCount = (state.multiKillCount || 0) + 1;
    else state.multiKillCount = 1;
    state.multiKillTimer = 0.55;
    if (state.multiKillCount >= 2 && !e.isBoss) {
      const mkLabel = state.multiKillCount === 2 ? '双杀!' : (state.multiKillCount === 3 ? '三杀!' : (state.multiKillCount === 4 ? '四连暴杀!' : '横扫千军!'));
      addFloat(state, e.x, e.y - 26, mkLabel, '#fde047', 17 + Math.min(4, state.multiKillCount));
      state.killPulse = { timer: 0.24, maxTimer: 0.24, color: '#fbbf24', intensity: 0.22 };
      gainEntropy(state, 4);
    }
    if (isOverkill && !e.isBoss) {
      addFloat(state, e.x, e.y - 10, '💥 粉碎击杀!', '#fb923c', 15);
      state.rings.push({ x: e.x, y: e.y, r: 6, maxR: 58, color: '#fde047', life: 0.2 });
      gainEntropy(state, 3);
    }

    if (e.isBoss) {
      state.slowMoTimer = Math.max(state.slowMoTimer || 0, 0.72);
      addShake(state, 16);
      state.bossKillCam = { timer: 1.45, maxTimer: 1.45, name: e.name || '领主', x: e.x, y: e.y, color: e.accent || '#fde047' };
      state.killPulse = { timer: 0.55, maxTimer: 0.55, color: '#fde047', intensity: 0.45 };
      state.rings.push({ x: e.x, y: e.y, r: 16, maxR: 260, color: '#fde047', life: 0.45 });
      state.rings.push({ x: e.x, y: e.y, r: 8, maxR: 170, color: '#fb7185', life: 0.36 });
    } else if (e.isElite) {
      triggerHitstop(state, 0.048, true);
      addShake(state, 8.5);
      addFloat(state, e.x, e.y - 44, '★ 精英讨伐！', '#fde047', 19);
      state.rings.push({ x: e.x, y: e.y, r: 10, maxR: 120, color: '#fde047', life: 0.3 });
      state.killPulse = { timer: 0.38, maxTimer: 0.38, color: '#fde047', intensity: 0.34 };
      p.killSurgeTimer = 1.8;
      recomputeStats(p, XLY.Save.data);
      gainEntropy(state, 12);
      if (XLY.Hub && XLY.Hub.spawnLootOrbs) {
        XLY.Hub.spawnLootOrbs(state, e.x, e.y, [
          { icon: '✦', color: '#c084fc', count: 2 },
          { icon: '●', color: '#fde047', count: 2 }
        ]);
      }
    } else {
      triggerHitstop(state, 0.016, false);
    }
    room.decals.push({ type: 'ichor', x: e.x, y: e.y, r: e.isBoss ? 36 : 16, color: e.color, alpha: 0.35 });
    gainEntropy(state, e.isBoss ? 40 : (9 + ((p.combo || 0) >= 5 ? 2 : 0)));

    // Kill-Streak Combo momentum
    const prevTier = Math.min(6, Math.floor((p.combo || 0) / 5));
    p.combo = (p.combo || 0) + 1;
    p.comboTimer = 4.0;
    if (state.onBountyEvent) state.onBountyEvent('combo_6', p.combo);
    if (p.combo === 5 || p.combo === 10 || p.combo === 15 || p.combo === 20 || p.combo === 30 || p.combo === 40) {
      addFloat(state, p.x, p.y - 46, `${p.combo} 连杀!`, '#fde047', 19);
      state.rings.push({ x: p.x, y: p.y, r: 10, maxR: 84, color: '#fde047', life: 0.26 });
      state.killPulse = { timer: 0.3, maxTimer: 0.3, color: '#fde047', intensity: 0.28 };
      p.killSurgeTimer = Math.max(p.killSurgeTimer || 0, 2.4);
      recomputeStats(p, XLY.Save.data);
    }
    if (p.stats.killFrenzy > 0) {
      p.frenzyStacks = Math.min(10, (p.frenzyStacks || 0) + 1);
      p.frenzyTimer = 4.5;
      recomputeStats(p, XLY.Save.data);
    } else if (Math.min(6, Math.floor(p.combo / 5)) !== prevTier) {
      recomputeStats(p, XLY.Save.data);
    }

    // Corpse Detonator relic + Chain Apocalypse synergy
    if (p.stats.corpseExplosion > 0 && !e._detonated && (state._chainDepth || 0) < 4) {
      e._detonated = true;
      state._chainDepth = (state._chainDepth || 0) + 1;
      try {
        const expR = p.stats.corpseExplosionBoost ? 138 : 95;
        const expDmg = Math.max(24, e.maxHp * 0.32) * p.stats.damageMult;
        triggerExplosion(state, e.x, e.y, expR, expDmg, false);
        if (p.stats.corpseExplosionBoost) {
          for (let i = 0; i < 4; i++) {
            const a = (Math.PI / 2) * i + Math.random() * 0.5;
            pushBullet(state, {
              fromPlayer: true, isSplit: true, homing: true,
              x: e.x, y: e.y, vx: Math.cos(a) * 440, vy: Math.sin(a) * 440,
              radius: 5.5, color: '#fb923c', glow: '#ef4444', damage: 16 * p.stats.damageMult, life: 0.75, hitIds: new Set()
            });
          }
        }
      } finally {
        state._chainDepth--;
      }
    }

    // Chain Frost shatter + Absolute Zero synergy
    if (p.stats.frostShatter > 0 && e.frostTimer > 0 && !e._shattered) {
      e._shattered = true;
      const frR = p.stats.frostShatterBoost ? 160 : 120;
      state.rings.push({ x: e.x, y: e.y, r: 10, maxR: frR, color: '#67e8f9', life: 0.3 });
      for (const other of room.enemies) {
        if (other.id !== e.id && other.hp > 0 && dist(e.x, e.y, other.x, other.y) <= frR + other.radius) {
          other.frostTimer = Math.max(other.frostTimer || 0, 2.8);
          damageEnemy(state, other, 32 * p.stats.damageMult, { dot: true, frost: true, noChain: true, ignoreShield: true });
        }
      }
    }

    // Soul Harvester bonus loot
    if (p.stats.soulHarvest > 0 && Math.random() < 0.25) {
      room.pickups.push({ id: `sh_s_${Math.random()}`, kind: 'shard', x: e.x - 8, y: e.y - 8, value: 2 });
      room.pickups.push({ id: `sh_c_${Math.random()}`, kind: 'coin', x: e.x + 8, y: e.y + 8, value: 2 });
    }

    if (p.stats.killHealChance > 0 && Math.random() < p.stats.killHealChance && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + 1);
      addFloat(state, p.x, p.y - 24, '+0.5心', '#4ade80', 13);
    }

    const diff = C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
    const heat = Math.max(0, Math.min(10, Number(state.heatLevel) || 0));
    const heatRewardMult = 1 + heat * 0.15;
    const mut = state.floor ? state.floor.mutator : null;
    const mutCoinMult = mut === 'gilded' ? 1.5 : (mut === 'twin_surge' ? 1.45 : (mut === 'blood_moon' ? 1.35 : (mut === 'blind_map' ? 1.2 : 1.0)));
    const mutShardMult = mut === 'twin_surge' ? 1.45 : (mut === 'blood_moon' ? 1.35 : (mut === 'darkness' ? 1.25 : 1.0));
    if (e.isBoss) {
      if (XLY.Save && XLY.Save.recordCodex) XLY.Save.recordCodex('bosses', e.bossId, 1);
      const shardAmt = Math.round((e.shardReward || 40) * diff.shardMult * p.stats.shardMult * mutShardMult * heatRewardMult);
      p.runShards += shardAmt;
      addShake(state, 16);
      state.hitstop = 0.12;
      addFloat(state, e.x, e.y - 40, `击败领主！+${shardAmt}碎片`, '#fde047', 22);
      for (let i = 0; i < 10; i++) {
        room.pickups.push({
          id: `bc_${i}_${Math.random()}`,
          kind: 'coin',
          x: e.x + (Math.random() - 0.5) * 90,
          y: e.y + (Math.random() - 0.5) * 70,
          value: 4
        });
      }
      if (state.isEndless && room.type === 'endless_arena') {
        if (state.endless) state.endless.bossActive = false;
        room.pickups.push({ id: `emag_${Math.random()}`, kind: 'magnet', x: e.x, y: e.y - 16 });
        room.pickups.push({ id: `emeat_${Math.random()}`, kind: 'meat', x: e.x + 28, y: e.y + 12 });
        for (let k = 0; k < 5; k++) {
          room.pickups.push({ id: `bxp_${k}_${Math.random()}`, kind: 'xp_gem', tier: 3, value: 16, x: e.x + (Math.random() - 0.5) * 95, y: e.y + (Math.random() - 0.5) * 70 });
        }
        if (state.endless) {
          state.endless.pendingLevelUps = (state.endless.pendingLevelUps || 0) + 1;
          if (state.onEndlessLevelUp) state.onEndlessLevelUp(true);
        }
      } else {
        room.pickups.push({ id: `bh_${Math.random()}`, kind: 'heart', x: e.x - 24, y: e.y + 10 });
        room.pickups.push({ id: `bs_${Math.random()}`, kind: 'shield', x: e.x + 24, y: e.y + 10 });
        // Drop legendary/epic relic pedestal + biome-exclusive special weapon pedestal
        const bRel = XLY.Dungeon.pickRelicId(['legendary', 'epic'], p.relics, 3);
        const biomeObj = state.floor && XLY.BIOMES ? XLY.BIOMES[state.floor.biomeId] : null;
        const specWepId = biomeObj && biomeObj.specialWeapon && XLY.WEAPONS[biomeObj.specialWeapon] ? biomeObj.specialWeapon : null;
        const alreadyHasSpec = specWepId && (p.weapons || []).some((w) => w && w.id === specWepId);
        room.pedestals.push({
          id: `boss_rel_${Date.now()}`,
          kind: 'relic',
          itemId: bRel,
          x: specWepId && !alreadyHasSpec ? C.CENTER_X - 86 : C.CENTER_X,
          y: C.CENTER_Y + 75,
          taken: false
        });
        if (specWepId && !alreadyHasSpec) {
          room.pedestals.push({
            id: `boss_spec_wep_${Date.now()}`,
            kind: 'weapon',
            itemId: specWepId,
            x: C.CENTER_X + 86,
            y: C.CENTER_Y + 75,
            taken: false
          });
        }
      }
    } else {
      if (XLY.Save && XLY.Save.recordCodex && e.defId) XLY.Save.recordCodex('enemies', e.defId, 1);
      if (state.isEndless && room.type === 'endless_arena') {
        if (state.endless) state.endless.waveKills = (state.endless.waveKills || 0) + 1;
        const tier = e.isElite ? 2 : 1;
        room.pickups.push({
          id: `xp_${Math.random()}`,
          kind: 'xp_gem',
          tier,
          value: e.isElite ? 8 : 3,
          x: e.x + (Math.random() - 0.5) * 14,
          y: e.y + (Math.random() - 0.5) * 14
        });
        const dropRoll = Math.random();
        if (e.isElite && dropRoll < 0.24) {
          room.pickups.push({ id: `em_${Math.random()}`, kind: 'magnet', x: e.x - 10, y: e.y + 8 });
        } else if (e.isElite && dropRoll < 0.48) {
          room.pickups.push({ id: `emt_${Math.random()}`, kind: 'meat', x: e.x - 10, y: e.y + 8 });
        } else if (dropRoll < (e.isElite ? 0.64 : 0.025)) {
          room.pickups.push({ id: `enk_${Math.random()}`, kind: 'nuke', x: e.x + 12, y: e.y - 8 });
        }
      }
      const coins = Math.max(1, Math.round((e.coinDrop || 2) * p.stats.coinMult * mutCoinMult * heatRewardMult * (e.bountyTag ? 2 : 1)));
      room.pickups.push({
        id: `c_${Math.random()}`,
        kind: 'coin',
        x: e.x + (Math.random() - 0.5) * 16,
        y: e.y + (Math.random() - 0.5) * 16,
        value: coins
      });
      if (Math.random() < (e.isElite ? 0.9 : 0.25)) {
        const shardVal = Math.max(1, Math.round((e.isElite ? 6 : 2) * diff.shardMult * p.stats.shardMult * mutShardMult * heatRewardMult));
        room.pickups.push({ id: `s_${Math.random()}`, kind: 'shard', x: e.x + 8, y: e.y - 6, value: shardVal });
      }
      if (Math.random() < (e.isElite ? 0.5 : 0.1)) {
        room.pickups.push({ id: `h_${Math.random()}`, kind: Math.random() < 0.35 ? 'shield' : 'heart', x: e.x - 10, y: e.y + 6 });
      }
      if (Math.random() < 0.08) {
        room.pickups.push({ id: `b_${Math.random()}`, kind: 'bomb', x: e.x + 10, y: e.y + 6 });
      }
    }
  }

  function breakDestructibleProp(state, prop, fromExplosion) {
    if (!prop || prop.broken) return false;
    const room = state.currentRoom;
    prop.broken = true;
    if (prop.type === 'barrel') {
      triggerExplosion(state, prop.x, prop.y, fromExplosion ? 105 : 108, fromExplosion ? 58 : 60, true);
      return true;
    }
    const p = state.player;
    const isCrystal = prop.type === 'crystal_cluster';
    const isUrn = prop.type === 'bone_urn';
    const isRack = prop.type === 'supply_rack';
    if (XLY.Audio && XLY.Audio.playPropBreak) XLY.Audio.playPropBreak(prop.type);
    const col = isCrystal ? '#67e8f9' : (isUrn ? '#d6d3d1' : (isRack ? '#fbbf24' : '#d97706'));
    spawnBurst(state, prop.x, prop.y, col, isCrystal ? 12 : 8, 145);
    if (room && Array.isArray(room.decals)) {
      room.decals.push({ type: 'crack', x: prop.x, y: prop.y + 4, r: 14, color: col, alpha: 0.42 });
      if (room.decals.length > MAX_DECALS) room.decals.splice(0, room.decals.length - MAX_DECALS);
    }
    if (Math.random() < (isCrystal ? 0.55 : 0.48)) {
      if (isCrystal) {
        room.pickups.push({ id: `pc_${Math.random()}`, kind: Math.random() < 0.48 ? 'shard' : 'coin', x: prop.x, y: prop.y, value: 2 });
      } else if (isUrn) {
        const dropHeart = p && p.hp < p.maxHp && Math.random() < 0.3;
        room.pickups.push({ id: `pu_${Math.random()}`, kind: dropHeart ? 'heart' : 'coin', x: prop.x, y: prop.y, value: 2 });
      } else if (isRack) {
        if (Math.random() < 0.42 && XLY.City && XLY.Save && XLY.Save.data) {
          XLY.City.addResources(XLY.Save.data, { wood: 1 });
          addFloat(state, prop.x, prop.y - 18, '🪵+1', '#d97706', 12);
        } else {
          room.pickups.push({ id: `pr_${Math.random()}`, kind: 'coin', x: prop.x, y: prop.y, value: 2 });
        }
      } else {
        room.pickups.push({ id: `cr_${Math.random()}`, kind: Math.random() < 0.7 ? 'coin' : 'heart', x: prop.x, y: prop.y, value: 3 });
      }
    }
    return true;
  }

  function triggerExplosion(state, x, y, radius, damage, hurtPlayer) {
    const room = state.currentRoom;
    if (state.floor && state.floor.mutator === 'volatile_floor') {
      radius = Math.round(radius * 1.25);
    }
    XLY.Audio.playExplosion();
    addShake(state, 10);
    spawnBurst(state, x, y, '#fb923c', 22, 240);
    spawnBurst(state, x, y, '#fef08a', 10, 140);
    room.decals.push({ type: 'scorch', x, y, r: radius * 0.65, alpha: 0.6 });
    state.rings.push({ x, y, r: 10, maxR: radius, color: '#fb923c', life: 0.28 });

    // Break ROCK tiles & open secret cracked walls
    for (let r = 0; r < C.ROOM_ROWS; r++) {
      for (let c = 0; c < C.ROOM_COLS; c++) {
        const cx = c * C.TILE_SIZE + 32;
        const cy = r * C.TILE_SIZE + 32;
        if (dist(x, y, cx, cy) <= radius + 24) {
          if (room.tiles[r][c] === C.TILE.ROCK && r >= C.MIN_ROW && r <= C.MAX_ROW && c >= C.MIN_COL && c <= C.MAX_COL) {
            room.tiles[r][c] = C.TILE.FLOOR;
            spawnBurst(state, cx, cy, '#94a3b8', 8, 120);
          }
        }
      }
    }
    // Reveal secret wall doors
    Object.keys(room.doors).forEach((dir) => {
      const info = room.doors[dir];
      if (info.secret && !info.revealed) {
        const d = C.DOORS[dir];
        if (dist(x, y, d.col * C.TILE_SIZE + 32, d.row * C.TILE_SIZE + 32) <= radius + 68) {
          info.revealed = true;
          room.tiles[d.row][d.col] = C.TILE.FLOOR;
          const targetRoom = state.floor.rooms[info.target];
          if (targetRoom && targetRoom.doors[d.opp]) {
            targetRoom.doors[d.opp].revealed = true;
            targetRoom.tiles[C.DOORS[d.opp].row][C.DOORS[d.opp].col] = C.TILE.FLOOR;
          }
          XLY.Audio.playRelic();
          addFloat(state, d.col * C.TILE_SIZE + 32, d.row * C.TILE_SIZE + 32, '发现隐藏密室！', '#fde047', 18);
        }
      }
    });

    // Break crates, barrels & biome destructible props
    for (const prop of room.props) {
      if (prop.broken) continue;
      const isDestructible = prop.type === 'crate' || prop.type === 'barrel' || prop.type === 'bone_urn' || prop.type === 'crystal_cluster' || prop.type === 'supply_rack';
      if (isDestructible && dist(x, y, prop.x, prop.y) <= radius + 20) {
        breakDestructibleProp(state, prop, true);
      }
    }

    // Damage enemies
    for (const e of room.enemies) {
      if (e.hp > 0 && dist(x, y, e.x, e.y) <= radius + e.radius) {
        damageEnemy(state, e, damage, { fromX: x, fromY: y, knockback: 260, ignoreShield: true, noChain: true });
      }
    }

    // Optional player damage
    if (hurtPlayer && dist(x, y, state.player.x, state.player.y) <= radius * 0.78) {
      damagePlayer(state, 1, x, y);
    }
  }

  function fireRadial(room, x, y, count, speed, color, size, offset) {
    const off = offset || 0;
    for (let i = 0; i < count; i++) {
      const a = off + (Math.PI * 2 / count) * i;
      room.bullets.push({
        fromPlayer: false,
        x, y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: size || 7,
        color: color || '#ef4444',
        life: 3.4,
        damage: 1
      });
    }
  }

  function spawnShell(state, x, y, aimAngle, color) {
    if (!state.shells) state.shells = [];
    const side = Math.random() < 0.5 ? 1.45 : -1.45;
    const ejAngle = aimAngle + side + (Math.random() - 0.5) * 0.45;
    const spd = 75 + Math.random() * 60;
    state.shells.push({
      x, y,
      z: 8,
      vx: Math.cos(ejAngle) * spd,
      vy: Math.sin(ejAngle) * spd,
      vz: 95 + Math.random() * 45,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 20,
      life: 1.8,
      maxLife: 1.8,
      color: color || '#f59e0b'
    });
    if (state.shells.length > 45) state.shells.shift();
  }

  function fireWeapon(state) {
    const p = state.player;
    const room = state.currentRoom;
    const w = p.weapons[p.activeWeaponIdx];
    if (!w || p.fireCd > 0) return;

    const eff = (XLY.WeaponUpgrade && XLY.WeaponUpgrade.getEffectiveWeapon)
      ? XLY.WeaponUpgrade.getEffectiveWeapon(w, XLY.Save && XLY.Save.data)
      : null;
    const effDmgBase = eff ? eff.effectiveDamage : w.damage;
    const effRateBase = eff ? eff.effectiveFireRate : w.fireRate;
    const effRange = eff ? eff.effectiveRange : w.range;
    const effSpdBase = eff ? eff.effectiveBulletSpeed : w.bulletSpeed;
    const wPierce = eff ? eff.bonusPierce : (w.bonusPierce || 0);
    const wBounce = eff ? eff.bonusBounces : 0;
    const wCritChance = eff ? eff.bonusCritChance : 0;
    const wCritMult = eff ? eff.bonusCritMult : 0;
    const isMastered = Boolean(eff && eff.totalTier >= 5);

    const rate = effRateBase * p.stats.fireRateMult;
    p.fireCd = 1 / Math.max(0.5, rate);
    p.recoil = w.recoil || 5;
    p.muzzleFlash = 0.068;
    p.muzzleColor = isMastered ? '#fde047' : (w.color || '#fde047');
    p.shotCount++;
    XLY.Audio.playShoot(w.soundType);

    const count = Math.max(1, w.count + p.stats.extraProjectiles);
    const pelletScale = count > 4 ? Math.max(0.55, 4 / count + 0.25) : 1;
    const dmg = effDmgBase * p.stats.damageMult * pelletScale;
    const baseAngle = p.aimAngle;
    const isSuper = Boolean(p.stats.superShot && p.shotCount % 5 === 0);
    const sizeScale = (1 + (p.stats.bulletSizeMult || 0)) * (isSuper ? 1.65 : 1);

    // Tactile recoil kickback, melee lunge & directional camera kick
    if (p.dodgeTimer <= 0) {
      if (w.behavior === 'melee_wave') {
        p.vx += Math.cos(baseAngle) * 95;
        p.vy += Math.sin(baseAngle) * 95;
        addCamKick(state, baseAngle, 3.5);
      } else if (w.behavior === 'gravity_slam') {
        p.vx += Math.cos(baseAngle) * 125;
        p.vy += Math.sin(baseAngle) * 125;
        addCamKick(state, baseAngle, 6.5);
      } else {
        const kick = Math.min(46, (w.recoil || 4) * 4.5);
        p.vx -= Math.cos(baseAngle) * kick;
        p.vy -= Math.sin(baseAngle) * kick;
        const camMag = w.behavior === 'rail' ? 7.2
          : (w.behavior === 'shotgun' || w.behavior === 'solar_meteor') ? 5.2
          : (w.behavior === 'frost_mortar' ? 3.8 : 1.7);
        addCamKick(state, baseAngle + Math.PI, camMag);
      }
    }
    if (w.behavior === 'rail') addShake(state, 6);
    else if (w.behavior === 'shotgun' || w.behavior === 'solar_meteor') addShake(state, 4.2);
    else if (w.behavior === 'frost_mortar') addShake(state, 3.2);
    else if (w.behavior === 'bullet' || w.behavior === 'twin_smg' || w.behavior === 'minigun') addShake(state, 1.4);

    const emitCosmetic = rate <= 8 || (p.shotCount % 2 === 0);

    if (emitCosmetic && state.particles && (w.behavior === 'shotgun' || w.behavior === 'rail' || w.behavior === 'solar_meteor' || w.behavior === 'frost_mortar')) {
      const mx = p.x + Math.cos(baseAngle) * 20;
      const my = p.y + Math.sin(baseAngle) * 20;
      const smokeN = w.behavior === 'shotgun' ? 5 : 4;
      for (let si = 0; si < smokeN; si++) {
        const sa = baseAngle + (Math.random() - 0.5) * 0.75;
        const sSpd = 65 + Math.random() * 110;
        state.particles.push({
          x: mx, y: my,
          vx: Math.cos(sa) * sSpd, vy: Math.sin(sa) * sSpd,
          color: si === 0 ? (w.color || '#fde047') : '#cbd5e1',
          size: 3.2 + Math.random() * 2.2,
          life: 0.16 + Math.random() * 0.08,
          maxLife: 0.24
        });
      }
    }

    if (emitCosmetic) {
      if (w.behavior === 'bullet' || w.behavior === 'shotgun' || w.behavior === 'twin_smg' || w.behavior === 'minigun' || w.behavior === 'ricochet_fan') {
        spawnShell(state, p.x + Math.cos(baseAngle) * 8, p.y + Math.sin(baseAngle) * 8, baseAngle, '#f59e0b');
      } else if (w.behavior === 'rail') {
        spawnShell(state, p.x + Math.cos(baseAngle) * 8, p.y + Math.sin(baseAngle) * 8, baseAngle, '#38bdf8');
      }
    }

    // Spectacular muzzle shock-ring & directional flare FX
    const pTier = p.powerTier || 0;
    if (w.behavior !== 'melee_wave' && w.behavior !== 'gravity_slam') {
      const mDist = w.behavior === 'rail' ? 24 : 21;
      const mx = p.x + Math.cos(baseAngle) * mDist;
      const my = p.y + Math.sin(baseAngle) * mDist;
      const heavyWep = w.behavior === 'rail' || w.behavior === 'shotgun' || w.behavior === 'solar_meteor' || w.behavior === 'frost_mortar';
      spawnFx(state, {
        kind: 'muzzle_flare',
        x: mx, y: my,
        angle: baseAngle,
        r: (heavyWep ? 24 : 15) + pTier * 3.5 + (isSuper ? 8 : 0),
        color: isSuper ? '#fde047' : (w.color || '#fde047'),
        glow: isSuper ? '#f59e0b' : (w.glow || w.color || '#f59e0b'),
        life: heavyWep ? 0.11 : 0.075,
        maxLife: heavyWep ? 0.11 : 0.075
      });
      if ((heavyWep || isSuper || pTier >= 2) && (!state.fx || state.fx.length <= 28)) {
        spawnFx(state, {
          kind: 'muzzle_ring',
          x: mx + Math.cos(baseAngle) * 4,
          y: my + Math.sin(baseAngle) * 4,
          angle: baseAngle,
          r: (heavyWep ? 24 : 16) + pTier * 3 + (isSuper ? 6 : 0),
          color: isSuper ? '#fde047' : (w.color || '#38bdf8'),
          life: 0.14,
          maxLife: 0.14
        });
      }
    }

    if (w.behavior === 'rail') {
      const maxLen = effRange;
      let ex = p.x + Math.cos(baseAngle) * maxLen;
      let ey = p.y + Math.sin(baseAngle) * maxLen;
      for (let d = 20; d < maxLen; d += 12) {
        const tx = p.x + Math.cos(baseAngle) * d;
        const ty = p.y + Math.sin(baseAngle) * d;
        if (tileAt(room, tx, ty) === C.TILE.WALL) {
          ex = tx; ey = ty; break;
        }
      }
      state.beams.push({ x1: p.x + Math.cos(baseAngle) * 18, y1: p.y + Math.sin(baseAngle) * 18, x2: ex, y2: ey, color: isSuper ? '#fde047' : w.color, width: 10 + pTier * 1.5 + (isSuper ? 4 : 0), life: 0.25, maxLife: 0.25, isRail: true });
      spawnFx(state, { kind: 'impact_star', x: ex, y: ey, r: 22 + pTier * 3, angle: baseAngle, color: w.color, life: 0.16, maxLife: 0.16 });
      state.rings.push({ x: ex, y: ey, r: 6, maxR: 38 + pTier * 5, color: w.color, life: 0.2 });
      // Hit every enemy along the rail segment
      const segX = ex - p.x;
      const segY = ey - p.y;
      const lenSq = segX * segX + segY * segY || 1;
      for (const e of room.enemies) {
        if (e.hp <= 0) continue;
        const t = clamp(((e.x - p.x) * segX + (e.y - p.y) * segY) / lenSq, 0, 1);
        const px = p.x + segX * t;
        const py = p.y + segY * t;
        if (dist(px, py, e.x, e.y) <= e.radius + 14) {
          damageEnemy(state, e, dmg * (1 + p.stats.extraProjectiles * 0.25) * (isSuper ? 1.55 : 1), {
            fromX: p.x, fromY: p.y, ignoreShield: true, forceCrit: isSuper, superOrbital: isSuper,
            extraCritChance: wCritChance, extraCritMult: wCritMult,
            frost: Boolean(w.extraFrost), poison: Boolean(w.extraPoison)
          });
        }
      }
      if (w.bonusHoming > 0) {
        for (let hi = 0; hi < w.bonusHoming; hi++) {
          const ha = baseAngle + (hi - (w.bonusHoming - 1) / 2) * 0.36;
          pushBullet(state, {
            fromPlayer: true, homing: true,
            x: p.x + Math.cos(ha) * 20, y: p.y + Math.sin(ha) * 20,
            vx: Math.cos(ha) * 460, vy: Math.sin(ha) * 460,
            radius: 7, color: w.color, glow: isMastered ? '#fde047' : w.glow,
            damage: dmg * 0.42, life: 1.7, pierce: 1 + p.stats.pierce + wPierce, bounces: p.stats.bounces + wBounce,
            extraCritChance: wCritChance, extraCritMult: wCritMult,
            frostSplash: Boolean(w.extraFrost), extraPoison: Boolean(w.extraPoison), trail: [{ x: p.x, y: p.y }], hitIds: new Set()
          });
        }
      }
      // Trigger shootable interactive props along the rail
      for (const pr of (room.props || [])) {
        if (!pr.shootable || pr.used || pr.broken || (pr.cooldown || 0) > 0) continue;
        const t = clamp(((pr.x - p.x) * segX + (pr.y - p.y) * segY) / lenSq, 0, 1);
        if (dist(p.x + segX * t, p.y + segY * t, pr.x, pr.y) <= 20) {
          activateProp(state, pr);
        }
      }
    } else if (w.behavior === 'melee_wave') {
      state.slashes.push({ x: p.x, y: p.y, angle: baseAngle, arc: 1.5, radius: effRange, color: isMastered ? '#fde047' : w.color, life: 0.2, maxLife: 0.2 });
      // Cleave nearby enemies & bullets
      for (const e of room.enemies) {
        if (e.hp <= 0) continue;
        if (dist(p.x, p.y, e.x, e.y) <= effRange + e.radius) {
          let diff = Math.atan2(e.y - p.y, e.x - p.x) - baseAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) < 0.95) {
            damageEnemy(state, e, dmg * (isSuper ? 1.55 : 1), { fromX: p.x, fromY: p.y, knockback: 210, forceCrit: isSuper, superOrbital: isSuper, extraCritChance: wCritChance, extraCritMult: wCritMult });
          }
        }
      }
      for (const pr of (room.props || [])) {
        if (!pr.shootable || pr.used || pr.broken || (pr.cooldown || 0) > 0) continue;
        if (dist(p.x, p.y, pr.x, pr.y) <= effRange + 18) {
          let diff = Math.atan2(pr.y - p.y, pr.x - p.x) - baseAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) < 1.0) activateProp(state, pr);
        }
      }
      // Destroy bullets inside arc
      room.bullets = room.bullets.filter((b) => {
        if (b.fromPlayer) return true;
        if (dist(p.x, p.y, b.x, b.y) <= effRange) {
          spawnBurst(state, b.x, b.y, w.color, 3, 70);
          return false;
        }
        return true;
      });
    } else if (w.behavior === 'gravity_slam') {
      // 360-degree seismic gravity shockwave
      state.rings.push({ x: p.x, y: p.y, r: 14, maxR: effRange, color: isMastered ? '#fde047' : w.color, life: 0.3 });
      addShake(state, 9);
      for (const e of room.enemies) {
        if (e.hp <= 0) continue;
        if (dist(p.x, p.y, e.x, e.y) <= effRange + e.radius) {
          damageEnemy(state, e, dmg * (isSuper ? 1.55 : 1), {
            fromX: p.x, fromY: p.y, knockback: 310, ignoreShield: true, forceCrit: isSuper, superOrbital: isSuper,
            extraCritChance: wCritChance, extraCritMult: wCritMult,
            poison: Boolean(w.extraPoison), frost: Boolean(w.extraFrost)
          });
        }
      }
      room.bullets = room.bullets.filter((b) => b.fromPlayer || dist(p.x, p.y, b.x, b.y) > effRange);
    } else if (w.behavior === 'twin_smg') {
      const spd = effSpdBase * (1 + (p.stats.bulletSpeedMult || 0));
      const perpX = -Math.sin(baseAngle);
      const perpY = Math.cos(baseAngle);
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * 11;
        const a = baseAngle + (Math.random() - 0.5) * w.spread;
        const sx = p.x + Math.cos(baseAngle) * 18 + perpX * off;
        const sy = p.y + Math.sin(baseAngle) * 18 + perpY * off;
        pushBullet(state, {
          fromPlayer: true,
          isSuperShot: isSuper,
          powerTier: pTier,
          wStyle: w.behavior,
          x: sx,
          y: sy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          radius: w.bulletSize * sizeScale,
          color: isSuper ? '#fde047' : w.color,
          glow: isSuper || isMastered ? '#fde047' : w.glow,
          damage: dmg * (isSuper ? 1.55 : 1),
          life: effRange / spd,
          pierce: p.stats.pierce + wPierce + (isSuper ? 2 : 0),
          bounces: p.stats.bounces + wBounce,
          extraCritChance: wCritChance,
          extraCritMult: wCritMult,
          homing: p.stats.homing,
          trail: [{ x: sx, y: sy }],
          hitIds: new Set()
        });
      }
    } else {
      const spd = effSpdBase * (1 + (p.stats.bulletSpeedMult || 0));
      for (let i = 0; i < count; i++) {
        const spreadOffset = count === 1
          ? (Math.random() - 0.5) * w.spread
          : ((i / (count - 1)) - 0.5) * Math.max(0.18, w.spread) + (Math.random() - 0.5) * 0.05;
        const a = baseAngle + spreadOffset;
        const sx = p.x + Math.cos(a) * 20;
        const sy = p.y + Math.sin(a) * 20;
        pushBullet(state, {
          fromPlayer: true,
          isSuperShot: isSuper,
          powerTier: pTier,
          wStyle: w.behavior,
          x: sx,
          y: sy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          radius: w.bulletSize * sizeScale,
          color: isSuper ? '#fde047' : w.color,
          glow: isSuper || isMastered ? '#fde047' : w.glow,
          damage: dmg * (isSuper ? 1.55 : 1),
          life: effRange / spd,
          pierce: (w.behavior === 'boomerang' ? 99 : (w.behavior === 'pierce_fan' ? 3 + p.stats.pierce : (w.behavior === 'ricochet_fan' ? 1 + p.stats.pierce : (w.behavior === 'flame' ? 4 + p.stats.pierce : (w.behavior === 'tesla_orb' ? 99 : p.stats.pierce))))) + wPierce + (isSuper ? 2 : 0),
          bounces: (w.behavior === 'boomerang' ? 0 : (w.behavior === 'ricochet_fan' ? 2 + p.stats.bounces : p.stats.bounces)) + wBounce,
          extraCritChance: wCritChance,
          extraCritMult: wCritMult,
          homing: w.behavior === 'homing' || Boolean(w.extraHoming) || p.stats.homing,
          boomerang: w.behavior === 'boomerang',
          frostSplash: w.behavior === 'frost_mortar' || Boolean(w.extraFrost),
          extraPoison: Boolean(w.extraPoison),
          teslaOrb: w.behavior === 'tesla_orb',
          flame: w.behavior === 'flame',
          solarBlast: w.behavior === 'solar_meteor',
          isArrow: w.behavior === 'pierce_fan',
          zapCd: w.behavior === 'tesla_orb' ? 0.05 : 0,
          returnTimer: w.behavior === 'boomerang' ? 0.36 : 0,
          trail: [{ x: sx, y: sy }],
          hitIds: new Set()
        });
      }
    }

    // Singularity Orb relic bonus every 4 shots
    if (p.stats.singularity && p.shotCount % 4 === 0) {
      pushBullet(state, {
        fromPlayer: true,
        singularity: true,
        x: p.x + Math.cos(baseAngle) * 22,
        y: p.y + Math.sin(baseAngle) * 22,
        vx: Math.cos(baseAngle) * 240,
        vy: Math.sin(baseAngle) * 240,
        radius: 14,
        color: '#a855f7',
        damage: 14 * p.stats.damageMult,
        life: 2.3,
        pierce: 99,
        bounces: 0,
        hitIds: new Set()
      });
    }

    // Micro-Missiles relic salvo every 3 shots
    if (p.stats.microMissiles > 0 && p.shotCount % 3 === 0) {
      const mCount = 1 + p.stats.microMissiles;
      for (let i = 0; i < mCount; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const ma = baseAngle + side * (0.45 + Math.floor(i / 2) * 0.22);
        pushBullet(state, {
          fromPlayer: true,
          isMissile: true,
          homing: true,
          x: p.x + Math.cos(ma) * 18,
          y: p.y + Math.sin(ma) * 18,
          vx: Math.cos(ma) * 390,
          vy: Math.sin(ma) * 390,
          radius: 7,
          color: '#fb923c',
          glow: '#ef4444',
          damage: 20 * p.stats.damageMult,
          life: 1.8,
          pierce: 0,
          bounces: 0,
          trail: [{ x: p.x, y: p.y }],
          hitIds: new Set()
        });
      }
    }
  }

  function triggerSlash(state) {
    const p = state.player;
    const room = state.currentRoom;
    if (!p || !room || p.slashCd > 0) return;
    const skId = p.primarySkillId || 'dragon_slash';
    const owned = (XLY.Save && XLY.Save.data && XLY.Save.data.skills && XLY.Save.data.skills.owned) || {};
    const lv = owned[skId] || 1;
    const sk = (XLY.Progression && XLY.Progression.getSkillStats)
      ? XLY.Progression.getSkillStats(skId, lv)
      : { id: 'dragon_slash', baseCd: 0.72, cd: 0.72, dmg: 34, radius: 112, duration: 7 };
    const cdMult = (p.stats && p.stats.skillCdMult) || 1;
    const finalCd = Math.max(0.35, sk.cd * cdMult);
    p.slashMaxCd = finalCd;
    if (state.onBountyEvent) state.onBountyEvent('use_slash_3', 1);
    p.slashCd = finalCd;
    const dmgMult = (p.stats && p.stats.damageMult) || 1;
    if (p.stats && p.stats.novaBurst) triggerCrimsonNova(state);

    if (skId === 'frost_nova') {
      const r = sk.radius || 165;
      XLY.Audio.playHit(true);
      addShake(state, 6);
      state.rings.push({ x: p.x, y: p.y, r: 12, maxR: r, color: '#38bdf8', life: 0.34 });
      spawnBurst(state, p.x, p.y, '#bae6fd', 20, 200);
      for (const e of room.enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= r + e.radius) {
          damageEnemy(state, e, sk.dmg * dmgMult, { fromX: p.x, fromY: p.y, frost: true, knockback: 180, ignoreShield: true });
          e.frostTimer = Math.max(e.frostTimer || 0, 3.0);
        }
      }
      room.bullets = room.bullets.filter((b) => b.fromPlayer || dist(p.x, p.y, b.x, b.y) > r * 0.85);
      addFloat(state, p.x, p.y - 34, '极寒新星!', '#7dd3fc', 16);
      return;
    }

    if (skId === 'phase_blink') {
      const oldX = p.x;
      const oldY = p.y;
      const r = sk.radius || 120;
      const jump = 170;
      state.rings.push({ x: oldX, y: oldY, r: 8, maxR: 60, color: '#a78bfa', life: 0.25 });
      p.x = clamp(p.x + Math.cos(p.aimAngle) * jump, C.ROOM_MIN_X + p.radius + 4, C.ROOM_MAX_X - p.radius - 4);
      p.y = clamp(p.y + Math.sin(p.aimAngle) * jump, C.ROOM_MIN_Y + p.radius + 4, C.ROOM_MAX_Y - p.radius - 4);
      if (p.scarf) p.scarf.forEach((pt) => { pt.x = p.x; pt.y = p.y; });
      p.invulnTimer = Math.max(p.invulnTimer || 0, 0.45);
      state.beams.push({ x1: oldX, y1: oldY, x2: p.x, y2: p.y, color: '#a78bfa', width: 9, life: 0.22 });
      state.rings.push({ x: p.x, y: p.y, r: 10, maxR: r, color: '#c4b5fd', life: 0.3 });
      for (const e of room.enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= r + e.radius) {
          damageEnemy(state, e, sk.dmg * dmgMult, { fromX: p.x, fromY: p.y, knockback: 220, ignoreShield: true });
        }
      }
      XLY.Audio.playPerfectDodge();
      addFloat(state, p.x, p.y - 34, '虚空闪袭!', '#c4b5fd', 16);
      return;
    }

    if (skId === 'arc_turret') {
      if (!state.turrets) state.turrets = [];
      if (state.turrets.length >= 2) state.turrets.shift();
      state.turrets.push({
        x: p.x + Math.cos(p.aimAngle) * 26,
        y: p.y + Math.sin(p.aimAngle) * 26,
        life: sk.duration || 7.0,
        maxLife: sk.duration || 7.0,
        fireCd: 0.2,
        dmg: sk.dmg * dmgMult,
        angle: p.aimAngle
      });
      XLY.Audio.playBuy();
      addFloat(state, p.x, p.y - 34, '部署雷霆哨塔!', '#22d3ee', 15);
      return;
    }

    if (skId === 'blood_siphon') {
      const r = sk.radius || 175;
      let hitCount = 0;
      state.rings.push({ x: p.x, y: p.y, r: 12, maxR: r, color: '#fb7185', life: 0.34 });
      spawnBurst(state, p.x, p.y, '#fb7185', 18, 170);
      for (const e of room.enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= r + e.radius) {
          hitCount++;
          state.beams.push({ x1: p.x, y1: p.y, x2: e.x, y2: e.y, color: '#fb7185', width: 4, life: 0.2 });
          damageEnemy(state, e, sk.dmg * dmgMult, { fromX: p.x, fromY: p.y, ignoreShield: true });
        }
      }
      if (hitCount >= 2 && p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 1);
        addFloat(state, p.x, p.y - 44, '虹吸回血 +0.5心', '#4ade80', 14);
      }
      XLY.Audio.playSlash();
      return;
    }

    if (skId === 'iaido_flash') {
      const oldX = p.x; const oldY = p.y;
      const jump = sk.radius || 195;
      const ang = p.aimAngle;
      const nx = clamp(p.x + Math.cos(ang) * jump, C.ROOM_MIN_X + p.radius + 4, C.ROOM_MAX_X - p.radius - 4);
      const ny = clamp(p.y + Math.sin(ang) * jump, C.ROOM_MIN_Y + p.radius + 4, C.ROOM_MAX_Y - p.radius - 4);
      p.x = nx; p.y = ny;
      p.invulnTimer = Math.max(p.invulnTimer || 0, 0.38);
      if (p.scarf) p.scarf.forEach((pt) => { pt.x = p.x; pt.y = p.y; });
      state.beams.push({ x1: oldX, y1: oldY, x2: nx, y2: ny, color: '#22d3ee', width: 18, life: 0.28 });
      state.slashes.push({ x: nx, y: ny, angle: ang, arc: 2.2, radius: 115, color: '#fbbf24', life: 0.26, maxLife: 0.26 });
      const segX = nx - oldX; const segY = ny - oldY; const lenSq = segX * segX + segY * segY || 1;
      for (const e of room.enemies) {
        if (e.hp <= 0) continue;
        const t = clamp(((e.x - oldX) * segX + (e.y - oldY) * segY) / lenSq, 0, 1);
        if (dist(oldX + segX * t, oldY + segY * t, e.x, e.y) <= e.radius + 44) {
          damageEnemy(state, e, sk.dmg * dmgMult, { fromX: oldX, fromY: oldY, forceCrit: true, ignoreShield: true, knockback: 220 });
        }
      }
      room.bullets = room.bullets.filter((b) => {
        if (b.fromPlayer) return true;
        const t = clamp(((b.x - oldX) * segX + (b.y - oldY) * segY) / lenSq, 0, 1);
        return dist(oldX + segX * t, oldY + segY * t, b.x, b.y) > 48;
      });
      XLY.Audio.playSlash();
      addShake(state, 6);
      addFloat(state, p.x, p.y - 36, '居合瞬斩!', '#22d3ee', 17);
      return;
    }

    if (skId === 'arcane_nova') {
      const r = sk.radius || 175;
      state.rings.push({ x: p.x, y: p.y, r: 12, maxR: r, color: '#c084fc', life: 0.34 });
      state.rings.push({ x: p.x, y: p.y, r: 24, maxR: r * 0.72, color: '#e879f9', life: 0.26 });
      spawnBurst(state, p.x, p.y, '#e879f9', 20, 210);
      for (const e of room.enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= r + e.radius) {
          damageEnemy(state, e, sk.dmg * dmgMult, { fromX: p.x, fromY: p.y, ignoreShield: true, knockback: 180 });
        }
      }
      for (let i = 0; i < 6; i++) {
        const a = p.aimAngle + (Math.PI * 2 / 6) * i;
        room.bullets.push({
          fromPlayer: true, homing: true,
          x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 430, vy: Math.sin(a) * 430,
          radius: 7, color: '#e879f9', glow: '#a855f7',
          damage: sk.dmg * 0.55 * dmgMult, life: 2.0, pierce: 1, bounces: 0,
          trail: [{ x: p.x, y: p.y }], hitIds: new Set()
        });
      }
      XLY.Audio.playHit(true);
      addFloat(state, p.x, p.y - 36, '奥术星爆!', '#e879f9', 17);
      return;
    }

    if (skId === 'quake_slam') {
      const r = sk.radius || 215;
      p.shield = Math.min(12, (p.shield || 0) + 1);
      state.rings.push({ x: p.x, y: p.y, r: 16, maxR: r, color: '#fb923c', life: 0.38 });
      spawnBurst(state, p.x, p.y, '#f97316', 24, 240);
      for (const e of room.enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= r + e.radius) {
          damageEnemy(state, e, sk.dmg * dmgMult, { fromX: p.x, fromY: p.y, frost: true, knockback: 340, ignoreShield: true });
        }
      }
      room.bullets = room.bullets.filter((b) => b.fromPlayer || dist(p.x, p.y, b.x, b.y) > r);
      XLY.Audio.playExplosion();
      addShake(state, 9);
      addFloat(state, p.x, p.y - 36, '震地重锤 +护盾!', '#fb923c', 17);
      return;
    }

    if (skId === 'shadow_step') {
      let target = null; let bestD = 420;
      for (const e of room.enemies) {
        if (e.hp <= 0) continue;
        const d = dist(p.x, p.y, e.x, e.y);
        if (d < bestD) { bestD = d; target = e; }
      }
      const oldX = p.x; const oldY = p.y;
      if (target) {
        const ang = Math.atan2(target.y - p.y, target.x - p.x);
        p.x = clamp(target.x + Math.cos(ang) * (target.radius + 26), C.ROOM_MIN_X + 24, C.ROOM_MAX_X - 24);
        p.y = clamp(target.y + Math.sin(ang) * (target.radius + 26), C.ROOM_MIN_Y + 24, C.ROOM_MAX_Y - 24);
        p.aimAngle = Math.atan2(target.y - p.y, target.x - p.x);
      } else {
        p.x = clamp(p.x + Math.cos(p.aimAngle) * 165, C.ROOM_MIN_X + 24, C.ROOM_MAX_X - 24);
        p.y = clamp(p.y + Math.sin(p.aimAngle) * 165, C.ROOM_MIN_Y + 24, C.ROOM_MAX_Y - 24);
      }
      if (p.scarf) p.scarf.forEach((pt) => { pt.x = p.x; pt.y = p.y; });
      p.invulnTimer = Math.max(p.invulnTimer || 0, 0.42);
      state.beams.push({ x1: oldX, y1: oldY, x2: p.x, y2: p.y, color: '#f43f5e', width: 8, life: 0.22 });
      state.slashes.push({ x: p.x, y: p.y, angle: p.aimAngle, arc: 2.3, radius: sk.radius || 145, color: '#f43f5e', life: 0.24, maxLife: 0.24 });
      for (const e of room.enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= (sk.radius || 145) + e.radius) {
          damageEnemy(state, e, sk.dmg * dmgMult, { fromX: p.x, fromY: p.y, forceCrit: true, poison: true, ignoreShield: true });
        }
      }
      XLY.Audio.playPerfectDodge();
      addFloat(state, p.x, p.y - 36, '暗影袭杀!', '#f43f5e', 17);
      return;
    }

    // Default: dragon_slash
    XLY.Audio.playSlash();
    const reach = sk.radius || 112;
    const slashDmg = sk.dmg * dmgMult * p.stats.slashDmgMult;
    state.slashes.push({ x: p.x, y: p.y, angle: p.aimAngle, arc: 1.9, radius: reach, color: p.overdriveTimer > 0 ? '#fbbf24' : '#f43f5e', life: 0.24, maxLife: 0.24 });

    for (const e of room.enemies) {
      if (e.hp <= 0) continue;
      if (dist(p.x, p.y, e.x, e.y) <= reach + e.radius) {
        let diff = Math.atan2(e.y - p.y, e.x - p.x) - p.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 1.1) {
          damageEnemy(state, e, slashDmg, { fromX: p.x, fromY: p.y, knockback: 260, ignoreShield: true });
        }
      }
    }
    for (const pr of (room.props || [])) {
      if (!pr.shootable || pr.used || pr.broken || (pr.cooldown || 0) > 0) continue;
      if (dist(p.x, p.y, pr.x, pr.y) <= reach + 18) {
        let diff = Math.atan2(pr.y - p.y, pr.x - p.x) - p.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < 1.15) activateProp(state, pr);
      }
    }

    // Cleave or Parry enemy bullets!
    let parried = 0;
    const kept = [];
    for (const b of room.bullets) {
      if (b.fromPlayer) { kept.push(b); continue; }
      if (dist(p.x, p.y, b.x, b.y) <= reach + b.radius) {
        parried++;
        if (p.stats.parryReflect) {
          const speed = Math.hypot(b.vx, b.vy) * 1.65;
          kept.push({
            fromPlayer: true,
            x: b.x, y: b.y,
            vx: Math.cos(p.aimAngle) * speed,
            vy: Math.sin(p.aimAngle) * speed,
            radius: b.radius + 2,
            color: '#fbbf24',
            damage: 30 * p.stats.damageMult * (p.stats.parryEntropy > 0 ? 1.8 : 1),
            homing: true,
            life: 2.2,
            pierce: 0,
            bounces: 0,
            hitIds: new Set()
          });
        }
        spawnBurst(state, b.x, b.y, '#fde047', 5, 110);
      } else {
        kept.push(b);
      }
    }
    room.bullets = kept;
    if (parried > 0) {
      XLY.Audio.playParry();
      addShake(state, 5);
      gainEntropy(p, p.stats.parryEntropy > 0 ? p.stats.parryEntropy : 6 * parried);
      addFloat(state, p.x, p.y - 32, p.stats.parryReflect ? '弹反!' : '斩弹!', '#fde047', 15);
    }
  }

  function triggerSecretSkill(state) {
    const p = state.player;
    const room = state.currentRoom;
    if (!p || !room || !p.secretSkillId || (p.secretCd || 0) > 0) return false;
    const skId = p.secretSkillId;
    const owned = (XLY.Save && XLY.Save.data && XLY.Save.data.skills && XLY.Save.data.skills.owned) || {};
    const lv = owned[skId] || 1;
    const sk = (XLY.Progression && XLY.Progression.getSkillStats)
      ? XLY.Progression.getSkillStats(skId, lv)
      : null;
    if (!sk) return false;
    const cdMult = (p.stats && p.stats.skillCdMult) || 1;
    const finalCd = Math.max(1.5, sk.cd * cdMult);
    p.secretMaxCd = finalCd;
    p.secretCd = finalCd;
    const dmgMult = (p.stats && p.stats.damageMult) || 1;

    if (skId === 'aegis_dome') {
      const r = sk.radius || 210;
      p.shield += 2;
      room.bullets = room.bullets.filter((b) => b.fromPlayer || dist(p.x, p.y, b.x, b.y) > r);
      state.rings.push({ x: p.x, y: p.y, r: 16, maxR: r, color: '#60a5fa', life: 0.4 });
      for (const e of room.enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= r + e.radius) {
          damageEnemy(state, e, sk.dmg * dmgMult, { fromX: p.x, fromY: p.y, knockback: 320, ignoreShield: true });
        }
      }
      XLY.Audio.playHeal();
      addFloat(state, p.x, p.y - 36, '圣盾力场 +1护盾!', '#60a5fa', 17);
    } else if (skId === 'orbital_barrage') {
      const targets = room.enemies.filter((e) => e.hp > 0).slice(0, 3);
      for (let i = 0; i < 3; i++) {
        const tgt = targets[i];
        const tx = tgt ? tgt.x : clamp(p.x + Math.cos(p.aimAngle + (i - 1) * 0.4) * 160, C.ROOM_MIN_X + 48, C.ROOM_MAX_X - 48);
        const ty = tgt ? tgt.y : clamp(p.y + Math.sin(p.aimAngle + (i - 1) * 0.4) * 160, C.ROOM_MIN_Y + 48, C.ROOM_MAX_Y - 48);
        triggerExplosion(state, tx, ty, sk.radius || 96, sk.dmg * dmgMult, false);
      }
      addFloat(state, p.x, p.y - 36, '轨道轰炸!', '#f97316', 18);
    } else if (skId === 'time_dilation') {
      const dur = sk.duration || 2.8;
      state.slowMoTimer = Math.max(state.slowMoTimer || 0, dur);
      p.perfectCritTimer = Math.max(p.perfectCritTimer || 0, dur);
      state.rings.push({ x: p.x, y: p.y, r: 16, maxR: 460, color: '#c084fc', life: 0.45 });
      XLY.Audio.playPerfectDodge();
      addFloat(state, p.x, p.y - 36, '时停力场！全员必暴', '#e9d5ff', 18);
    } else if (skId === 'gravity_well') {
      if (!state.wells) state.wells = [];
      state.wells.push({
        x: clamp(p.x + Math.cos(p.aimAngle) * 150, C.ROOM_MIN_X + 64, C.ROOM_MAX_X - 64),
        y: clamp(p.y + Math.sin(p.aimAngle) * 150, C.ROOM_MIN_Y + 64, C.ROOM_MAX_Y - 64),
        radius: sk.radius || 170,
        dmg: sk.dmg * dmgMult,
        life: sk.duration || 3.6,
        maxLife: sk.duration || 3.6,
        tickCd: 0.25
      });
      XLY.Audio.playOverdrive();
      addFloat(state, p.x, p.y - 36, '奇点黑洞!', '#818cf8', 17);
    } else if (skId === 'solar_judgement') {
      const ang = p.aimAngle;
      const perpX = -Math.sin(ang) * 20;
      const perpY = Math.cos(ang) * 20;
      const len = 980;
      state.beams.push({ x1: p.x + perpX, y1: p.y + perpY, x2: p.x + perpX + Math.cos(ang) * len, y2: p.y + perpY + Math.sin(ang) * len, color: '#facc15', width: 16, life: 0.34 });
      state.beams.push({ x1: p.x - perpX, y1: p.y - perpY, x2: p.x - perpX + Math.cos(ang) * len, y2: p.y - perpY + Math.sin(ang) * len, color: '#fff7ed', width: 10, life: 0.32 });
      const segX = Math.cos(ang) * len;
      const segY = Math.sin(ang) * len;
      for (const e of room.enemies) {
        if (e.hp <= 0) continue;
        const t = clamp(((e.x - p.x) * segX + (e.y - p.y) * segY) / (len * len), 0, 1);
        if (dist(p.x + segX * t, p.y + segY * t, e.x, e.y) <= e.radius + 36) {
          damageEnemy(state, e, sk.dmg * dmgMult, { fromX: p.x, fromY: p.y, ignoreShield: true });
        }
      }
      gainEntropy(state, 20);
      addShake(state, 10);
      XLY.Audio.playShoot('rail');
      addFloat(state, p.x, p.y - 36, '烈阳裁决!', '#fde047', 19);
    } else if (skId === 'blade_storm') {
      const swordCount = 12;
      for (let i = 0; i < swordCount; i++) {
        const a = (Math.PI * 2 / swordCount) * i + p.aimAngle;
        room.bullets.push({
          fromPlayer: true, homing: true, isArrow: true,
          x: p.x + Math.cos(a) * 28, y: p.y + Math.sin(a) * 28,
          vx: Math.cos(a) * 560, vy: Math.sin(a) * 560,
          radius: 8, color: '#fbbf24', glow: '#22d3ee',
          damage: sk.dmg * dmgMult, life: 2.2, pierce: 2, bounces: 0,
          trail: [{ x: p.x, y: p.y }], hitIds: new Set()
        });
      }
      state.rings.push({ x: p.x, y: p.y, r: 16, maxR: 220, color: '#22d3ee', life: 0.35 });
      XLY.Audio.playSlash();
      addShake(state, 7);
      addFloat(state, p.x, p.y - 36, '万剑天阵!', '#fbbf24', 19);
    } else if (skId === 'singularity_collapse') {
      const tx = clamp(p.x + Math.cos(p.aimAngle) * 160, C.ROOM_MIN_X + 64, C.ROOM_MAX_X - 64);
      const ty = clamp(p.y + Math.sin(p.aimAngle) * 160, C.ROOM_MIN_Y + 64, C.ROOM_MAX_Y - 64);
      if (!state.wells) state.wells = [];
      state.wells.push({
        x: tx, y: ty, radius: sk.radius || 210, dmg: sk.dmg * 0.28 * dmgMult,
        life: sk.duration || 3.4, maxLife: sk.duration || 3.4, tickCd: 0.2
      });
      triggerExplosion(state, tx, ty, 140, sk.dmg * dmgMult, false);
      XLY.Audio.playOverdrive();
      addFloat(state, p.x, p.y - 36, '虚空坍缩!', '#e879f9', 19);
    } else if (skId === 'fortress_cannon') {
      p.shield = Math.min(14, (p.shield || 0) + 4);
      const len = 960;
      [-0.18, 0, 0.18].forEach((off) => {
        const ang = p.aimAngle + off;
        const segX = Math.cos(ang) * len;
        const segY = Math.sin(ang) * len;
        state.beams.push({ x1: p.x, y1: p.y, x2: p.x + segX, y2: p.y + segY, color: off === 0 ? '#f97316' : '#fde047', width: off === 0 ? 18 : 11, life: 0.34 });
        for (const e of room.enemies) {
          if (e.hp <= 0) continue;
          const t = clamp(((e.x - p.x) * segX + (e.y - p.y) * segY) / (len * len), 0, 1);
          if (dist(p.x + segX * t, p.y + segY * t, e.x, e.y) <= e.radius + 32) {
            damageEnemy(state, e, sk.dmg * dmgMult, { fromX: p.x, fromY: p.y, ignoreShield: true });
          }
        }
      });
      addShake(state, 11);
      XLY.Audio.playShoot('rail');
      addFloat(state, p.x, p.y - 36, '要塞轨道炮 +2护盾!', '#f97316', 19);
    } else if (skId === 'reaper_bloom') {
      const cnt = 16;
      for (let i = 0; i < cnt; i++) {
        const a = (Math.PI * 2 / cnt) * i;
        room.bullets.push({
          fromPlayer: true, isArrow: true, extraPoison: true,
          x: p.x + Math.cos(a) * 18, y: p.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 600, vy: Math.sin(a) * 600,
          radius: 7.5, color: '#f43f5e', glow: '#c084fc',
          damage: sk.dmg * dmgMult, life: 1.5, pierce: 3, bounces: 1,
          trail: [{ x: p.x, y: p.y }], hitIds: new Set()
        });
      }
      for (const e of room.enemies) {
        if (e.hp > 0 && !e.isBoss && e.hp / e.maxHp <= 0.35) {
          damageEnemy(state, e, e.hp + 10, { fromX: p.x, fromY: p.y, forceCrit: true, poison: true, ignoreShield: true });
        }
      }
      state.rings.push({ x: p.x, y: p.y, r: 16, maxR: 260, color: '#f43f5e', life: 0.34 });
      XLY.Audio.playSlash();
      addShake(state, 8);
      addFloat(state, p.x, p.y - 36, '绝命收割!', '#fb7185', 19);
    }
    return true;
  }

  function triggerDodge(state, moveX, moveY) {
    const p = state.player;
    const room = state.currentRoom;
    if (p.dodgeCd > 0 || p.dodgeTimer > 0) return;
    p.dodgeTimer = 0.24;
    p.dodgeCd = p.stats.dodgeCd;
    const len = Math.hypot(moveX, moveY);
    if (len > 0.1) {
      p.dodgeDirX = moveX / len;
      p.dodgeDirY = moveY / len;
    } else {
      p.dodgeDirX = Math.cos(p.aimAngle);
      p.dodgeDirY = Math.sin(p.aimAngle);
    }
    XLY.Audio.playDodge();

    // Check Perfect Dodge graze against enemy bullets!
    const grazed = room.bullets.some((b) => !b.fromPlayer && dist(p.x, p.y, b.x, b.y) < 58);
    if (grazed) {
      const boost = p.stats.perfectDodgeBoost ? 2 : 1;
      p.perfectCritTimer = 1.6 * boost;
      p.fireCd = 0;
      state.slowMoTimer = 0.42 * boost;
      gainEntropy(state, 26);
      XLY.Audio.playPerfectDodge();
      addFloat(state, p.x, p.y - 34, '极限闪避!', '#38bdf8', 19);
      state.rings.push({ x: p.x, y: p.y, r: 10, maxR: 88, color: '#38bdf8', life: 0.28 });
      if (XLY.Save && XLY.Save.addStat) XLY.Save.addStat('perfectDodges', 1);
      if (state.onBountyEvent) state.onBountyEvent('perfect_dodge', 1);
      if (state.onCheckAchievements) state.onCheckAchievements();
    }

    // Phantom Cloak mine
    if (p.stats.phantomMine > 0) {
      state.bombs.push({ x: p.x, y: p.y, timer: 0.75, radius: 95, damage: 45 * p.stats.bombDmgMult, fromMine: true });
    }

    // Lightning Dash Nova
    if (p.stats.dashNova > 0) {
      state.rings.push({ x: p.x, y: p.y, r: 12, maxR: 135, color: '#38bdf8', life: 0.28 });
      XLY.Audio.playHit(false);
      let zapped = 0;
      for (const e of room.enemies) {
        if (zapped >= 5) break;
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= 140 + e.radius) {
          state.beams.push({ x1: p.x, y1: p.y, x2: e.x, y2: e.y, color: '#38bdf8', width: 4, life: 0.16 });
          damageEnemy(state, e, 28 * p.stats.damageMult, { fromX: p.x, fromY: p.y, knockback: 180, ignoreShield: true });
          zapped++;
        }
      }
    }
  }

  function triggerOverdrive(state) {
    const p = state.player;
    const room = state.currentRoom;
    if (p.entropy < 100) return;
    p.entropy = 0;
    p.overdriveTimer = 6 + p.stats.overdriveBonus;
    if (p.stats.overdriveHeal > 0) {
      p.hp = Math.min(p.maxHp, p.hp + p.stats.overdriveHeal);
    }
    recomputeStats(p, XLY.Save.data);
    XLY.Audio.playOverdrive();
    addShake(state, 14);
    state.rings.push({ x: p.x, y: p.y, r: 20, maxR: 320, color: '#fbbf24', life: 0.42 });
    addFloat(state, p.x, p.y - 42, '灾变超载！', '#fde047', 24);
    // Clear enemy bullets & damage nearby enemies
    room.bullets = room.bullets.filter((b) => b.fromPlayer);
    for (const e of room.enemies) {
      if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) < 280) {
        damageEnemy(state, e, 48 * p.stats.damageMult, { fromX: p.x, fromY: p.y, knockback: 320, ignoreShield: true });
      }
    }
  }

  function triggerBomb(state) {
    const p = state.player;
    if (p.bombs <= 0) return;
    p.bombs--;
    state.bombs.push({ x: p.x, y: p.y, timer: 1.05, radius: 132, damage: 110 * p.stats.bombDmgMult, fromMine: false });
    XLY.Audio.playUiClick();
  }

  function hasLineOfSight(room, x1, y1, x2, y2) {
    if (!room || !room.tiles) return true;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const d = Math.hypot(dx, dy);
    if (d <= 24) return true;
    const steps = Math.ceil(d / 24);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const tile = tileAt(room, x1 + dx * t, y1 + dy * t);
      if (tile === C.TILE.WALL || tile === C.TILE.ROCK) return false;
    }
    return true;
  }

  function smoothAngleToward(cur, target, maxStep) {
    if (!Number.isFinite(cur)) return target;
    if (!Number.isFinite(target)) return cur;
    let diff = target - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const step = Math.max(0, maxStep || 0);
    if (Math.abs(diff) <= step) return target;
    return cur + Math.sign(diff) * step;
  }

  function findAutoAimAngle(state) {
    const p = state && state.player;
    const room = state && state.currentRoom;
    const w = p && p.weapons && p.weapons[p.activeWeaponIdx];
    const ignoresWall = Boolean(
      (w && (w.behavior === 'boomerang' || w.behavior === 'homing' || w.extraHoming))
      || (p && p.stats && p.stats.homing)
    );
    if (p && room && state.mp && state.mp.active && state.mp.mode === 'pvp' && state.mp.partner && state.mp.partner.hp > 0) {
      const rival = state.mp.partner;
      state.lockedEnemyId = rival.id || 'mp_partner';
      let aimX = rival.x;
      let aimY = rival.y;
      const isProjectile = !w || (w.behavior !== 'rail' && w.behavior !== 'melee_wave' && w.behavior !== 'gravity_slam');
      if (isProjectile && (rival.vx || rival.vy)) {
        const eff = (w && XLY.WeaponUpgrade && XLY.WeaponUpgrade.getEffectiveWeapon)
          ? XLY.WeaponUpgrade.getEffectiveWeapon(w, XLY.Save && XLY.Save.data)
          : null;
        const rawSpd = (eff && eff.effectiveBulletSpeed) || (w && w.bulletSpeed) || 520;
        const bulletSpeed = rawSpd * (1 + ((p.stats && p.stats.bulletSpeedMult) || 0));
        const dRival = dist(p.x, p.y, rival.x, rival.y);
        const tLead = clamp(dRival / Math.max(260, bulletSpeed), 0, 0.28);
        const predX = clamp(rival.x + (rival.vx || 0) * tLead, C.ROOM_MIN_X + 16, C.ROOM_MAX_X - 16);
        const predY = clamp(rival.y + (rival.vy || 0) * tLead, C.ROOM_MIN_Y + 16, C.ROOM_MAX_Y - 16);
        if (ignoresWall || hasLineOfSight(room, p.x, p.y, predX, predY)) {
          aimX = predX;
          aimY = predY;
        }
      }
      return Math.atan2(aimY - p.y, aimX - p.x);
    }
    if (!p || !room || !room.enemies || room.enemies.length === 0) {
      if (state) state.lockedEnemyId = null;
      return null;
    }
    let best = null;
    let bestScore = Infinity;
    let bestDist = 0;
    for (const e of room.enemies) {
      if (e.hp <= 0 || e.spawnTimer > 0) continue;
      const d = dist(p.x, p.y, e.x, e.y);
      let score = d;
      if (!ignoresWall && !hasLineOfSight(room, p.x, p.y, e.x, e.y)) {
        score += 360;
      }
      if (state.lockedEnemyId !== undefined && state.lockedEnemyId !== null && e.id === state.lockedEnemyId) {
        score *= 0.82;
      }
      if (e.isBoss || e.isElite) score -= 32;
      if (e.maxHp > 0 && (e.hp / e.maxHp) <= 0.3) score -= 26;
      if (score < bestScore) {
        bestScore = score;
        best = e;
        bestDist = d;
      }
    }
    if (!best) {
      state.lockedEnemyId = null;
      return null;
    }
    state.lockedEnemyId = best.id;
    let aimX = best.x;
    let aimY = best.y;
    const isProjectile = !w || (w.behavior !== 'rail' && w.behavior !== 'melee_wave' && w.behavior !== 'gravity_slam');
    if (isProjectile && (best.vx || best.vy)) {
      const eff = (w && XLY.WeaponUpgrade && XLY.WeaponUpgrade.getEffectiveWeapon)
        ? XLY.WeaponUpgrade.getEffectiveWeapon(w, XLY.Save && XLY.Save.data)
        : null;
      const rawSpd = (eff && eff.effectiveBulletSpeed) || (w && w.bulletSpeed) || 520;
      const bulletSpeed = rawSpd * (1 + ((p.stats && p.stats.bulletSpeedMult) || 0));
      const tLead = clamp(bestDist / Math.max(260, bulletSpeed), 0, 0.28);
      const minX = C.ROOM_MIN_X + 16;
      const maxX = C.ROOM_MAX_X - 16;
      const minY = C.ROOM_MIN_Y + 16;
      const maxY = C.ROOM_MAX_Y - 16;
      const predX = clamp(best.x + (best.vx || 0) * tLead, minX, maxX);
      const predY = clamp(best.y + (best.vy || 0) * tLead, minY, maxY);
      if (ignoresWall || hasLineOfSight(room, p.x, p.y, predX, predY)) {
        aimX = predX;
        aimY = predY;
      }
    }
    return Math.atan2(aimY - p.y, aimX - p.x);
  }

  function findNearestInteractable(state) {
    const p = state.player;
    const room = state.currentRoom;
    if (!room) return null;
    let best = null;
    let bestD = 72;
    for (const ped of (room.pedestals || [])) {
      if (ped.taken) continue;
      const d = dist(p.x, p.y, ped.x, ped.y);
      if (d < bestD) { bestD = d; best = { kind: 'pedestal', obj: ped }; }
    }
    for (const pr of (room.props || [])) {
      if (!pr.interactive || pr.broken || pr.used || (pr.cooldown || 0) > 0) continue;
      const d = dist(p.x, p.y, pr.x, pr.y);
      if (d < 76 && d < bestD) { bestD = d; best = { kind: 'prop', obj: pr }; }
    }
    if (room.portal && room.portal.active) {
      const d = dist(p.x, p.y, room.portal.x, room.portal.y);
      if (d < 78 && d < bestD + 16) { best = { kind: 'portal', obj: room.portal }; }
    }
    if ((room.type === 'hub_citadel' || room.type === 'hub') && Array.isArray(room.citadelSurvivors)) {
      for (const s of room.citadelSurvivors) {
        const d = dist(p.x, p.y, s.x, s.y);
        if (d < 68 && d < bestD) { bestD = d; best = { kind: 'survivor', obj: s }; }
      }
    }
    return best;
  }

  function activateProp(state, prop) {
    if (!state || !prop || prop.broken || prop.used || (prop.cooldown || 0) > 0) return false;
    const p = state.player;
    const room = state.currentRoom;
    if (!p || !room) return false;
    const dmgMult = (p.stats && p.stats.damageMult) || 1;
    const enemies = room.enemies || [];
    const bullets = room.bullets || [];
    if (prop.type !== 'locked_chest' && XLY.Save && XLY.Save.addStat) {
      XLY.Save.addStat('propsTriggered', 1);
      if (state.onCheckAchievements) state.onCheckAchievements();
    }

    if (prop.type === 'steam_valve') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 12, maxR: 165, color: '#fb923c', life: 0.34 });
      spawnBurst(state, prop.x, prop.y, '#fed7aa', 22, 220);
      for (const e of enemies) {
        if (e.hp > 0 && dist(prop.x, prop.y, e.x, e.y) <= 165 + e.radius) {
          damageEnemy(state, e, 42 * dmgMult, { fromX: prop.x, fromY: prop.y, knockback: 280, ignoreShield: true });
        }
      }
      room.bullets = bullets.filter((b) => b.fromPlayer || dist(prop.x, prop.y, b.x, b.y) > 185);
      XLY.Audio.playExplosion();
      addShake(state, 7);
      addFloat(state, prop.x, prop.y - 28, '高压蒸汽喷发!', '#fb923c', 16);
      return true;
    }

    if (prop.type === 'glow_shroom') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 12, maxR: 160, color: '#2dd4bf', life: 0.36 });
      spawnBurst(state, prop.x, prop.y, '#5eead4', 20, 180);
      for (const e of enemies) {
        if (e.hp > 0 && dist(prop.x, prop.y, e.x, e.y) <= 165 + e.radius) {
          damageEnemy(state, e, 26 * dmgMult, { fromX: prop.x, fromY: prop.y, ignoreShield: true });
          e.poisonTimer = 5.0;
        }
      }
      if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 1);
      else p.shield += 1;
      XLY.Audio.playHeal();
      addFloat(state, prop.x, prop.y - 28, '孢子毒雾 + 回复!', '#2dd4bf', 15);
      return true;
    }

    if (prop.type === 'furnace_lever') {
      prop.used = true;
      if (room.tiles) {
        for (let r = 0; r < room.tiles.length; r++) {
          for (let c = 0; c < room.tiles[r].length; c++) {
            if (room.tiles[r][c] === C.TILE.LAVA || room.tiles[r][c] === C.TILE.SPIKE) {
              room.tiles[r][c] = C.TILE.FLOOR;
            }
          }
        }
      }
      const ys = [
        clamp(prop.y - 38, C.ROOM_MIN_Y + 16, C.ROOM_MAX_Y - 16),
        clamp(prop.y + 38, C.ROOM_MIN_Y + 16, C.ROOM_MAX_Y - 16)
      ];
      for (const by of ys) {
        state.beams.push({ x1: C.ROOM_MIN_X, y1: by, x2: C.ROOM_MAX_X, y2: by, color: '#f97316', width: 18, life: 0.34 });
      }
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        if (ys.some((by) => Math.abs(e.y - by) <= 46 + e.radius)) {
          damageEnemy(state, e, 52 * dmgMult, { fromX: prop.x, fromY: prop.y, ignoreShield: true });
        }
      }
      spawnBurst(state, prop.x, prop.y, '#fb923c', 22, 200);
      XLY.Audio.playExplosion();
      addShake(state, 8);
      addFloat(state, prop.x, prop.y - 28, '熔炉泄压！陷阱解除!', '#fb923c', 16);
      return true;
    }

    if (prop.type === 'warp_beacon') {
      const other = (room.props || []).find((pr) => pr.type === 'warp_beacon' && pr.id !== prop.id && !pr.broken);
      prop.cooldown = 2.0;
      if (other) other.cooldown = 2.0;
      state.rings.push({ x: p.x, y: p.y, r: 8, maxR: 88, color: '#a78bfa', life: 0.28 });
      spawnBurst(state, p.x, p.y, '#c4b5fd', 14, 150);
      if (other) {
        p.x = other.x;
        p.y = other.y;
        p.vx = 0;
        p.vy = 0;
        if (p.scarf) p.scarf.forEach((pt) => { pt.x = p.x; pt.y = p.y; });
      }
      p.invulnTimer = Math.max(p.invulnTimer || 0, 0.55);
      state.rings.push({ x: p.x, y: p.y, r: 10, maxR: 130, color: '#a78bfa', life: 0.34 });
      for (const e of enemies) {
        if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= 130 + e.radius) {
          damageEnemy(state, e, 32 * dmgMult, { fromX: p.x, fromY: p.y, knockback: 220, ignoreShield: true });
        }
      }
      XLY.Audio.playPerfectDodge();
      addFloat(state, p.x, p.y - 30, '星辰折跃!', '#c4b5fd', 16);
      return true;
    }

    if (prop.type === 'cryo_canister') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 12, maxR: 185, color: '#38bdf8', life: 0.36 });
      spawnBurst(state, prop.x, prop.y, '#bae6fd', 24, 210);
      for (const e of enemies) {
        if (e.hp > 0 && dist(prop.x, prop.y, e.x, e.y) <= 185 + e.radius) {
          damageEnemy(state, e, 36 * dmgMult, { fromX: prop.x, fromY: prop.y, frost: true, ignoreShield: true });
          e.frostTimer = 3.5;
          e.vx = 0;
          e.vy = 0;
        }
      }
      XLY.Audio.playHit(true);
      addShake(state, 6);
      addFloat(state, prop.x, prop.y - 28, '液氮急冻！', '#7dd3fc', 16);
      return true;
    }

    if (prop.type === 'emp_pylon') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 16, maxR: 480, color: '#22d3ee', life: 0.38 });
      spawnBurst(state, prop.x, prop.y, '#67e8f9', 22, 240);
      room.bullets = bullets.filter((b) => b.fromPlayer);
      let zapped = 0;
      for (const e of enemies) {
        if (e.hp <= 0 || zapped >= 6) continue;
        zapped++;
        e.shielded = false;
        state.beams.push({ x1: prop.x, y1: prop.y, x2: e.x, y2: e.y, color: '#22d3ee', width: 5, life: 0.24 });
        damageEnemy(state, e, 34 * dmgMult, { fromX: prop.x, fromY: prop.y, ignoreShield: true });
      }
      XLY.Audio.playOverdrive();
      addShake(state, 8);
      addFloat(state, prop.x, prop.y - 28, 'EMP 全场清空!', '#22d3ee', 16);
      return true;
    }

    if (prop.type === 'blood_font') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 10, maxR: 110, color: '#fb7185', life: 0.3 });
      spawnBurst(state, prop.x, prop.y, '#fb7185', 16, 140);
      if (p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 2);
        addFloat(state, p.x, p.y - 30, '血脉涌泉 +1心', '#fb7185', 16);
      } else {
        gainEntropy(state, 35);
        p.shield += 1;
        addFloat(state, p.x, p.y - 30, '血能汲取 +35熵能 +护盾', '#fb7185', 16);
      }
      XLY.Audio.playHeal();
      return true;
    }

    if (prop.type === 'abyss_brazier') {
      prop.used = true;
      p.runDamageBonus = (p.runDamageBonus || 0) + 0.10;
      recomputeStats(p, XLY.Save.data);
      const nextDmg = ((p.stats && p.stats.damageMult) || dmgMult);
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i + Math.PI / 4;
        room.bullets.push({
          fromPlayer: true,
          x: prop.x + Math.cos(a) * 18,
          y: prop.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 290,
          vy: Math.sin(a) * 290,
          radius: 8,
          color: '#f59e0b',
          glow: '#fde68a',
          damage: 28 * nextDmg,
          homing: true,
          life: 2.2,
          pierce: 0,
          bounces: 0,
          trail: [{ x: prop.x, y: prop.y }],
          hitIds: new Set()
        });
      }
      state.rings.push({ x: prop.x, y: prop.y, r: 10, maxR: 140, color: '#f59e0b', life: 0.32 });
      spawnBurst(state, prop.x, prop.y, '#fbbf24', 18, 170);
      XLY.Audio.playRelic();
      addFloat(state, prop.x, prop.y - 28, '深渊圣焰！伤害 +10%', '#fbbf24', 16);
      return true;
    }

    if (prop.type === 'sanctuary_bell') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 16, maxR: 460, color: '#fbbf24', life: 0.42 });
      spawnBurst(state, prop.x, prop.y, '#fef08a', 20, 210);
      room.bullets = bullets.filter((b) => b.fromPlayer);
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        e.frostTimer = Math.max(e.frostTimer || 0, 1.8);
        damageEnemy(state, e, 28 * dmgMult, { fromX: prop.x, fromY: prop.y, knockback: 220, ignoreShield: true });
      }
      p.shield += 1;
      XLY.Audio.playParry();
      addShake(state, 7);
      addFloat(state, prop.x, prop.y - 28, '圣咏钟鸣！弹幕净化', '#fde047', 16);
      return true;
    }

    if (prop.type === 'reactor_coil') {
      prop.used = true;
      gainEntropy(state, 45);
      let tgt = null;
      for (const e of enemies) {
        if (e.hp > 0 && (!tgt || e.hp > tgt.hp)) tgt = e;
      }
      if (tgt) {
        state.beams.push({ x1: prop.x, y1: prop.y - 10, x2: tgt.x, y2: tgt.y, color: '#facc15', width: 10, life: 0.3 });
        state.beams.push({ x1: prop.x, y1: prop.y + 8, x2: tgt.x, y2: tgt.y, color: '#38bdf8', width: 6, life: 0.26 });
        damageEnemy(state, tgt, 68 * dmgMult, { fromX: prop.x, fromY: prop.y, ignoreShield: true });
        spawnBurst(state, tgt.x, tgt.y, '#facc15', 20, 200);
      } else {
        state.beams.push({ x1: prop.x - 10, y1: C.ROOM_MIN_Y, x2: prop.x - 10, y2: C.ROOM_MAX_Y, color: '#facc15', width: 6, life: 0.24 });
        state.beams.push({ x1: prop.x + 10, y1: C.ROOM_MIN_Y, x2: prop.x + 10, y2: C.ROOM_MAX_Y, color: '#38bdf8', width: 5, life: 0.24 });
      }
      XLY.Audio.playShoot('rail');
      addShake(state, 9);
      addFloat(state, prop.x, prop.y - 28, '聚变过载 +45熵能!', '#facc15', 16);
      return true;
    }

    if (prop.type === 'chrono_gear') {
      prop.used = true;
      state.slowMoTimer = Math.max(state.slowMoTimer || 0, 2.5);
      state.rings.push({ x: prop.x, y: prop.y, r: 12, maxR: 240, color: '#f59e0b', life: 0.42 });
      spawnBurst(state, prop.x, prop.y, '#fde68a', 22, 180);
      room.bullets = bullets.filter((b) => b.fromPlayer || dist(prop.x, prop.y, b.x, b.y) > 240);
      for (const e of enemies) {
        if (e.hp > 0 && dist(prop.x, prop.y, e.x, e.y) <= 220 + e.radius) {
          e.frostTimer = Math.max(e.frostTimer || 0, 2.5);
          damageEnemy(state, e, 34 * dmgMult, { fromX: prop.x, fromY: prop.y, ignoreShield: true });
        }
      }
      XLY.Audio.playOverdrive();
      addShake(state, 6);
      addFloat(state, prop.x, prop.y - 28, '时序缓流！弹幕清除', '#f59e0b', 16);
      return true;
    }

    if (prop.type === 'hydro_turbine') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 16, maxR: 460, color: '#06b6d4', life: 0.40 });
      spawnBurst(state, prop.x, prop.y, '#67e8f9', 26, 240);
      room.bullets = bullets.filter((b) => b.fromPlayer);
      for (const e of enemies) {
        if (e.hp > 0) {
          damageEnemy(state, e, 30 * dmgMult, { fromX: prop.x, fromY: prop.y, knockback: 360, ignoreShield: true });
        }
      }
      XLY.Audio.playExplosion();
      addShake(state, 8);
      addFloat(state, prop.x, prop.y - 28, '高压潮汐！全场冲退', '#22d3ee', 16);
      return true;
    }

    if (prop.type === 'rad_prism') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 10, maxR: 150, color: '#a3e635', life: 0.34 });
      spawnBurst(state, prop.x, prop.y, '#bef264', 20, 200);
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 / 6) * i;
        room.bullets.push({
          fromPlayer: true,
          x: prop.x + Math.cos(a) * 18,
          y: prop.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 340,
          vy: Math.sin(a) * 340,
          radius: 7,
          color: '#a3e635',
          glow: '#ecfccb',
          damage: 30 * dmgMult,
          life: 2.2,
          pierce: 1,
          bounces: 2,
          trail: [{ x: prop.x, y: prop.y }],
          hitIds: new Set()
        });
      }
      for (const e of enemies) {
        if (e.hp > 0 && dist(prop.x, prop.y, e.x, e.y) <= 240 + e.radius) {
          e.poisonTimer = Math.max(e.poisonTimer || 0, 5.0);
        }
      }
      XLY.Audio.playShoot('rail');
      addShake(state, 6);
      addFloat(state, prop.x, prop.y - 28, '核能棱镜折射！', '#a3e635', 16);
      return true;
    }

    if (prop.type === 'star_obelisk') {
      prop.used = true;
      for (const e of enemies) {
        if (e.hp > 0 && !e.isBoss && dist(prop.x, prop.y, e.x, e.y) <= 320) {
          e.x = clamp((e.x + prop.x) * 0.5, C.ROOM_MIN_X + 24, C.ROOM_MAX_X - 24);
          e.y = clamp((e.y + prop.y) * 0.5, C.ROOM_MIN_Y + 24, C.ROOM_MAX_Y - 24);
        }
      }
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 / 3) * i;
        const mx = prop.x + Math.cos(a) * 44;
        const my = prop.y + Math.sin(a) * 34;
        state.rings.push({ x: mx, y: my, r: 10, maxR: 135, color: '#818cf8', life: 0.38 });
        spawnBurst(state, mx, my, '#c7d2fe', 16, 190);
      }
      for (const e of enemies) {
        if (e.hp > 0 && dist(prop.x, prop.y, e.x, e.y) <= 190 + e.radius) {
          damageEnemy(state, e, 48 * dmgMult, { fromX: prop.x, fromY: prop.y, ignoreShield: true });
        }
      }
      XLY.Audio.playExplosion();
      addShake(state, 9);
      addFloat(state, prop.x, prop.y - 28, '碎星引力坍缩！', '#818cf8', 16);
      return true;
    }

    if (prop.type === 'prism_mirror') {
      prop.used = true;
      p.shield += 1;
      state.rings.push({ x: prop.x, y: prop.y, r: 10, maxR: 150, color: '#e879f9', life: 0.34 });
      spawnBurst(state, prop.x, prop.y, '#f5d0fe', 20, 190);
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 / 8) * i;
        room.bullets.push({
          fromPlayer: true,
          x: prop.x + Math.cos(a) * 18,
          y: prop.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 310,
          vy: Math.sin(a) * 310,
          radius: 7,
          color: '#e879f9',
          glow: '#fdf4ff',
          damage: 26 * dmgMult,
          homing: true,
          life: 2.2,
          pierce: 0,
          bounces: 0,
          trail: [{ x: prop.x, y: prop.y }],
          hitIds: new Set()
        });
      }
      XLY.Audio.playRelic();
      addFloat(state, prop.x, prop.y - 28, '棱镜折射！+护盾 & 追光齐射', '#e879f9', 16);
      return true;
    }

    if (prop.type === 'entropy_anchor') {
      prop.used = true;
      p.shield += 1;
      gainEntropy(state, 50);
      room.bullets = bullets.filter((b) => b.fromPlayer);
      state.rings.push({ x: prop.x, y: prop.y, r: 18, maxR: 520, color: '#fde047', life: 0.45 });
      spawnBurst(state, prop.x, prop.y, '#fef08a', 28, 250);
      for (const e of enemies) {
        if (e.hp > 0) {
          damageEnemy(state, e, 44 * dmgMult, { fromX: prop.x, fromY: prop.y, ignoreShield: true });
        }
      }
      XLY.Audio.playParry();
      addShake(state, 10);
      addFloat(state, prop.x, prop.y - 28, '现实锚定！+护盾 +50熵能', '#fde047', 16);
      return true;
    }

    if (prop.type === 'smuggler_crate') {
      prop.used = true;
      room.bullets = bullets.filter((b) => b.fromPlayer || dist(prop.x, prop.y, b.x, b.y) > 210);
      state.rings.push({ x: prop.x, y: prop.y, r: 14, maxR: 210, color: '#fbbf24', life: 0.35 });
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 / 8) * i;
        room.bullets.push({ fromPlayer: true, x: prop.x, y: prop.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, radius: 7, color: '#fbbf24', glow: '#d97706', damage: 28 * dmgMult, life: 1.1, pierce: 1, bounces: 1, hitIds: new Set() });
      }
      if (!room.pickups) room.pickups = [];
      for (let c = 0; c < 3; c++) room.pickups.push({ id: `sc_${Date.now()}_${c}`, kind: 'coin', x: prop.x + (c - 1) * 18, y: prop.y + 8, value: 3 });
      XLY.Audio.playExplosion();
      addFloat(state, prop.x, prop.y - 28, '走私军火引爆！', '#fbbf24', 16);
      return true;
    }

    if (prop.type === 'vault_prism') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 16, maxR: 380, color: '#2dd4bf', life: 0.38 });
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 / 6) * i;
        state.beams.push({ x1: prop.x, y1: prop.y, x2: prop.x + Math.cos(a) * 420, y2: prop.y + Math.sin(a) * 420, color: '#2dd4bf', width: 8, life: 0.28 });
      }
      for (const e of enemies) {
        if (e.hp > 0) {
          e.frostTimer = Math.max(e.frostTimer || 0, 3.2);
          damageEnemy(state, e, 36 * dmgMult, { fromX: prop.x, fromY: prop.y, frost: true, ignoreShield: true });
        }
      }
      XLY.Audio.playParry();
      addFloat(state, prop.x, prop.y - 28, '时空棱镜折射！', '#2dd4bf', 16);
      return true;
    }

    if (prop.type === 'blood_brazier') {
      prop.used = true;
      p.shield += 2;
      gainEntropy(state, 25);
      state.rings.push({ x: prop.x, y: prop.y, r: 14, maxR: 195, color: '#f43f5e', life: 0.36 });
      for (const e of enemies) {
        if (e.hp > 0 && dist(prop.x, prop.y, e.x, e.y) <= 195 + e.radius) {
          damageEnemy(state, e, 52 * dmgMult, { fromX: prop.x, fromY: prop.y, ignoreShield: true, knockback: 260 });
        }
      }
      XLY.Audio.playExplosion();
      addFloat(state, prop.x, prop.y - 28, '血誓火盆 +护盾 +25熵能', '#fb7185', 16);
      return true;
    }

    if (prop.type === 'eclipse_obelisk') {
      prop.used = true;
      gainEntropy(state, 40);
      room.bullets = bullets.filter((b) => b.fromPlayer);
      state.rings.push({ x: prop.x, y: prop.y, r: 18, maxR: 540, color: '#f59e0b', life: 0.44 });
      for (const e of enemies) {
        if (e.hp > 0) damageEnemy(state, e, 48 * dmgMult, { fromX: prop.x, fromY: prop.y, ignoreShield: true });
      }
      XLY.Audio.playOverdrive();
      addShake(state, 10);
      addFloat(state, prop.x, prop.y - 28, '日蚀脉冲！+40熵能', '#f59e0b', 16);
      return true;
    }

    if (prop.type === 'locked_chest') {
      if ((p.keys || 0) < 1) {
        addFloat(state, prop.x, prop.y - 28, '需要 1 把钥匙 ⚷', '#fbbf24', 14);
        return true;
      }
      p.keys -= 1;
      prop.used = true;
      XLY.Audio.playBuy();
      spawnBurst(state, prop.x, prop.y, '#fbbf24', 24, 190);
      if (!room.pickups) room.pickups = [];
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI * 2 / 3) * i + Math.random() * 0.4;
        room.pickups.push({ id: `lc_c_${Date.now()}_${i}`, kind: 'coin', x: prop.x + Math.cos(a) * 28, y: prop.y + Math.sin(a) * 24, value: 5 });
      }
      room.pickups.push({
        id: `lc_s_${Date.now()}`,
        kind: p.hp < p.maxHp ? 'heart' : 'shield',
        x: prop.x,
        y: clamp(prop.y + 30, C.ROOM_MIN_Y + 32, C.ROOM_MAX_Y - 32),
        value: 2
      });
      if (!room.pedestals) room.pedestals = [];
      const px = clamp(prop.x, C.ROOM_MIN_X + 56, C.ROOM_MAX_X - 56);
      const py = clamp(prop.y - 36, C.ROOM_MIN_Y + 56, C.ROOM_MAX_Y - 56);
      if (Math.random() < 0.6) {
        const rid = XLY.Dungeon.pickRelicId(['rare', 'epic', 'legendary'], p.relics || [], 2);
        room.pedestals.push({ id: `lc_r_${Date.now()}`, kind: 'relic', itemId: rid, x: px, y: py, taken: false });
      } else {
        const wid = XLY.Dungeon.pickWeaponId((p.weapons || []).map((w) => w.id), true);
        room.pedestals.push({ id: `lc_w_${Date.now()}`, kind: 'weapon', itemId: wid, x: px, y: py, taken: false });
      }
      addFloat(state, prop.x, prop.y - 32, '补给箱已开启!', '#fde047', 16);
      if (XLY.Save && XLY.Save.addStat) XLY.Save.addStat('chestsOpened', 1);
      if (state.onCheckAchievements) state.onCheckAchievements();
      return true;
    }

    if (prop.type === 'med_station') {
      prop.used = true;
      state.rings.push({ x: prop.x, y: prop.y, r: 10, maxR: 95, color: '#34d399', life: 0.28 });
      spawnBurst(state, prop.x, prop.y, '#6ee7b7', 16, 150);
      p.bombs = (p.bombs || 0) + 1;
      if (p.hp < p.maxHp) {
        p.hp = Math.min(p.maxHp, p.hp + 2);
        addFloat(state, p.x, p.y - 30, '急救回复 +1心 +1炸弹', '#34d399', 15);
      } else {
        p.shield += 2;
        addFloat(state, p.x, p.y - 30, '医疗护盾 +1心 +1炸弹', '#34d399', 15);
      }
      XLY.Audio.playHeal();
      return true;
    }

    return false;
  }

  function interactNearest(state) {
    if (XLY.Hub && XLY.Hub.isActivityActive && XLY.Hub.isActivityActive(state)) {
      return XLY.Hub.handleActivityAction(state);
    }
    const target = findNearestInteractable(state);
    if (!target) return false;
    const p = state.player;
    if (target.kind === 'survivor') {
      if (typeof state.onCitizenInteract === 'function') {
        state.onCitizenInteract(target.obj);
        return true;
      }
      if (XLY.Hub && XLY.Hub.inspireSurvivorInWorld) {
        return XLY.Hub.inspireSurvivorInWorld(state, target.obj);
      }
      return false;
    }
    if (target.kind === 'portal') {
      if (XLY.Hub && XLY.Hub.spawnInteractFx) XLY.Hub.spawnInteractFx(state, target.obj.x, target.obj.y, '#38bdf8');
      if (state.onEnterPortal) state.onEnterPortal(target.obj);
      return true;
    }
    if (target.kind === 'prop') {
      if (target.obj.type === 'campfire' && state.mode === 'hub') {
        target.obj.bounceTimer = 0.4;
        if (XLY.Hub && XLY.Hub.pushWorldAnim) {
          XLY.Hub.pushWorldAnim(state, { kind: 'campfire_warm', x: target.obj.x, y: target.obj.y, duration: 0.72, color: '#fb923c' });
          XLY.Hub.spawnInteractFx(state, target.obj.x, target.obj.y, '#fb923c');
        }
        p.hp = p.maxHp;
        if (XLY.Audio && XLY.Audio.playHeal) XLY.Audio.playHeal();
        addFloat(state, target.obj.x, target.obj.y - 40, '🔥 烤火暖身，精力满满！', '#fde68a', 15);
        return true;
      }
      if (XLY.Hub && XLY.Hub.spawnInteractFx) XLY.Hub.spawnInteractFx(state, target.obj.x, target.obj.y, '#fde047');
      return activateProp(state, target.obj);
    }
    const ped = target.obj;
    ped.bounceTimer = 0.35;
    if (XLY.Hub && XLY.Hub.spawnInteractFx) XLY.Hub.spawnInteractFx(state, ped.x, ped.y, ped.color || '#fde047');
    if (ped.isHubStation) {
      if (state.onHubInteract) state.onHubInteract(ped);
      return true;
    }
    // Price check
    if (ped.price) {
      if (ped.currency === 'gold') {
        if (p.coins < ped.price) {
          addFloat(state, ped.x, ped.y - 30, '金币不足', '#f87171', 13);
          return true;
        }
        p.coins -= ped.price;
        XLY.Audio.playBuy();
      } else if (ped.currency === 'maxhp') {
        if (p.maxHp <= ped.price) {
          addFloat(state, ped.x, ped.y - 30, '红心上限不足', '#f87171', 13);
          return true;
        }
        p.maxHp -= ped.price;
        p.hp = Math.min(p.hp, p.maxHp);
        XLY.Audio.playPlayerHurt();
      }
    }

    ped.taken = true;
    // If part of a choice group, hide siblings
    if (ped.groupId) {
      for (const other of state.currentRoom.pedestals) {
        if (other.groupId === ped.groupId) other.taken = true;
      }
    }

    if (ped.kind === 'relic') {
      grantRelic(state, ped.itemId);
    } else if (ped.kind === 'weapon') {
      grantWeapon(state, ped.itemId);
    } else if (ped.kind === 'heal_bundle') {
      p.hp = Math.min(p.maxHp, p.hp + 4);
      p.shield += 2;
      p.bombs += 1;
      XLY.Audio.playHeal();
      addFloat(state, p.x, p.y - 30, '补给完毕!', '#4ade80', 16);
    } else if (ped.kind === 'camp_heal') {
      p.hp = Math.min(p.maxHp, p.hp + Math.max(2, Math.round(p.maxHp * 0.5)));
      p.shield += 2;
      XLY.Audio.playHeal();
      addFloat(state, p.x, p.y - 30, '精力充沛!', '#34d399', 18);
    } else if (ped.kind === 'camp_forge') {
      const curW = p.weapons && p.weapons[p.activeWeaponIdx];
      if (XLY.WeaponUpgrade && curW && (curW.runRefine || 0) < XLY.WeaponUpgrade.MAX_RUN_REFINE) {
        XLY.WeaponUpgrade.refineRunWeapon(state, p.activeWeaponIdx, true);
      }
      p.runDamageBonus += 0.1;
      p.hp = Math.min(p.maxHp, p.hp + 2);
      recomputeStats(p, XLY.Save.data);
      XLY.Audio.playRelic();
      addFloat(state, p.x, p.y - 30, '武器淬炼 +10% 伤害 · 精炼提升!', '#fb923c', 17);
    } else if (ped.kind === 'gacha_spin') {
      const roll = Math.random();
      if (roll < 0.45) {
        const rid = XLY.Dungeon.pickRelicId(['rare', 'epic', 'legendary'], p.relics, 2);
        grantRelic(state, rid);
      } else if (roll < 0.7) {
        const wid = XLY.Dungeon.pickWeaponId(p.weapons.map((w) => w.id), true);
        grantWeapon(state, wid);
      } else if (roll < 0.9) {
        p.coins += 24; p.bombs += 2; p.shield += 2;
        XLY.Audio.playCoin();
        addFloat(state, p.x, p.y - 30, '扭蛋大奖！金币/炸弹/护盾!', '#fbbf24', 17);
      } else {
        // Surprise ambush!
        const r = state.currentRoom;
        r.cleared = false; r.spawnCount = 2;
        spawnEnemiesForRoom(state, r);
        addFloat(state, p.x, p.y - 30, '扭蛋故障！遭遇伏击!', '#ef4444', 18);
      }
    } else if (ped.kind === 'forge_upgrade') {
      const curW = p.weapons && p.weapons[p.activeWeaponIdx];
      if (XLY.WeaponUpgrade && curW && (curW.runRefine || 0) < XLY.WeaponUpgrade.MAX_RUN_REFINE) {
        XLY.WeaponUpgrade.refineRunWeapon(state, p.activeWeaponIdx, true);
      }
      p.runDamageBonus += 0.14;
      p.shield += 2;
      XLY.Audio.playRelic();
      addFloat(state, p.x, p.y - 30, '千锤百炼 +14% 伤害 · 精炼提升!', '#fb923c', 17);
    } else if (ped.kind === 'forge_reforge') {
      const pool = Object.values(XLY.WEAPONS).filter((w) => w.rarity === 'epic' || w.rarity === 'legendary');
      const pickW = pool[Math.floor(Math.random() * pool.length)];
      if (pickW) grantWeapon(state, pickW.id);
    } else if (ped.kind === 'mimic_chest') {
      const rid = XLY.Dungeon.pickRelicId(['epic', 'legendary'], p.relics, 3);
      grantRelic(state, rid);
      p.coins += 18;
      if (Math.random() < 0.45) {
        const r = state.currentRoom;
        r.cleared = false; r.spawnCount = 2; r.type = 'elite';
        spawnEnemiesForRoom(state, r);
        addFloat(state, p.x, p.y - 44, '宝箱怪苏醒！击退伏兵!', '#f43f5e', 18);
      }
    } else if (ped.kind === 'obelisk_shield') {
      p.shield += 4;
      p.runDamageBonus += 0.08;
      XLY.Audio.playHeal();
      addFloat(state, p.x, p.y - 30, '守护赐福！护盾 +2心', '#38bdf8', 18);
    } else if (ped.kind === 'obelisk_pandora') {
      const good = XLY.Dungeon.pickRelicId(['epic', 'legendary'], p.relics, 3);
      const cursed = XLY.Dungeon.pickRelicId(['cursed'], p.relics.concat([good]), 0);
      grantRelic(state, good);
      grantRelic(state, cursed);
    } else if (ped.kind === 'obelisk_wealth') {
      if (p.maxHp > 2) { p.maxHp -= 2; p.hp = Math.min(p.hp, p.maxHp); }
      p.coins += 45;
      p.runShards += 22;
      XLY.Audio.playCoin();
      addFloat(state, p.x, p.y - 30, '贪婪契约！+45金币 +22碎片', '#fbbf24', 17);
    } else if (ped.kind === 'smith_vitality') {
      p.maxHp += 2;
      p.hp = Math.min(p.maxHp, p.hp + 4);
      XLY.Audio.playHeal();
      addFloat(state, p.x, p.y - 30, '锻体强化！+1心上限', '#34d399', 18);
    } else if (ped.kind === 'smith_haste') {
      p.runDamageBonus = (p.runDamageBonus || 0) + 0.14;
      p.shield += 2;
      XLY.Audio.playRelic();
      addFloat(state, p.x, p.y - 30, '疾风铸造！+14%伤害 +1护盾', '#fb923c', 18);
    }
    recomputeStats(p, XLY.Save.data);
    if (state.onAutoSave) state.onAutoSave();
    return true;
  }

  function updateBossAI(state, b, dt) {
    const p = state.player;
    const room = state.currentRoom;
    const ang = Math.atan2(p.y - b.y, p.x - b.x);
    const dToP = dist(b.x, b.y, p.x, p.y);

    // Gentle pursue between patterns
    const moveScale = b.frostTimer > 0 ? 0.65 : 1;
    if (dToP > 140) {
      b.x += Math.cos(ang) * b.speed * 0.72 * moveScale * dt;
      b.y += Math.sin(ang) * b.speed * 0.72 * moveScale * dt;
    }

    if ((b.castGlow || 0) > 0) b.castGlow = Math.max(0, b.castGlow - dt);
    b.patternTimer -= dt;
    if (b.patternTimer <= 0) {
      const diffCfg = C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
      const bSpd = diffCfg.bulletSpdMult || 1;
      const pat = b.patterns[b.patternIdx % b.patterns.length];
      b.patternIdx++;
      b.castGlow = 0.65;
      b.patternTimer = (b.phase === 2 ? 1.18 : 1.65) / (diffCfg.bossAggro || 1);
      spawnFx(state, { kind: 'boss_sigil', x: b.x, y: b.y, r: b.radius * 1.9, color: b.phase === 2 ? '#ef4444' : (b.accent || '#fbbf24'), life: 0.55, maxLife: 0.55 });

      if (pat === 'charge') {
        state.beams.push({ x1: b.x, y1: b.y, x2: p.x, y2: p.y, color: '#ef4444', width: 3.5, life: 0.35 });
        state.slashes.push({ x: b.x, y: b.y, angle: ang, arc: 1.5, radius: b.radius * 2.1, color: b.accent || '#ef4444', life: 0.32, maxLife: 0.32 });
        spawnFx(state, { kind: 'dash_cone', x: b.x, y: b.y, angle: ang, r: b.radius * 2.2, color: b.accent || '#ef4444', life: 0.38, maxLife: 0.38 });
        b.vx += Math.cos(ang) * (b.phase === 2 ? 480 : 380);
        b.vy += Math.sin(ang) * (b.phase === 2 ? 480 : 380);
      } else if (pat === 'spread') {
        const cnt = b.phase === 2 ? 7 : 5;
        state.slashes.push({ x: b.x, y: b.y, angle: ang, arc: 1.2, radius: b.radius * 1.5, color: b.accent, life: 0.25, maxLife: 0.25 });
        for (let i = 0; i < cnt; i++) {
          const a = ang + (i - (cnt - 1) / 2) * 0.22;
          room.bullets.push({ fromPlayer: false, vfx: 'boss_orb', x: b.x, y: b.y, vx: Math.cos(a) * 260 * bSpd, vy: Math.sin(a) * 260 * bSpd, radius: 8, color: b.accent, life: 3 });
        }
      } else if (pat === 'radial') {
        state.rings.push({ x: b.x, y: b.y, r: b.radius * 0.6, maxR: b.radius * 2.5, color: b.accent, life: 0.3 });
        fireRadial(room, b.x, b.y, b.phase === 2 ? 16 : 12, 220 * bSpd, b.accent, 8, Math.random());
      } else if (pat === 'spiral') {
        const waves = b.phase === 2 ? 18 : 12;
        for (let i = 0; i < waves; i++) {
          const a = i * 0.55 + state.time;
          room.bullets.push({ fromPlayer: false, vfx: 'petal', x: b.x, y: b.y, vx: Math.cos(a) * (170 + i * 6) * bSpd, vy: Math.sin(a) * (170 + i * 6) * bSpd, radius: 7.5, color: b.accent, life: 3.4 });
        }
      } else if (pat === 'mortar') {
        const cnt = b.phase === 2 ? 4 : 2;
        for (let i = 0; i < cnt; i++) {
          state.hazards.push({
            x: p.x + (Math.random() - 0.5) * 140,
            y: p.y + (Math.random() - 0.5) * 140,
            r: 58,
            timer: 0.95,
            maxTimer: 0.95,
            color: b.accent
          });
        }
      } else if (pat === 'laser_cross') {
        const base = Math.random() * Math.PI * 0.5;
        for (let i = 0; i < 4; i++) {
          const a = base + (Math.PI / 2) * i;
          state.telegraphs.push({ x: b.x, y: b.y, angle: a, timer: 0.72, color: '#ef4444', bossLaser: true });
        }
      } else if (pat === 'teleport_burst') {
        spawnBurst(state, b.x, b.y, b.accent, 14, 150);
        b.x = C.ROOM_MIN_X + 120 + Math.random() * (C.ROOM_MAX_X - C.ROOM_MIN_X - 240);
        b.y = C.ROOM_MIN_Y + 110 + Math.random() * (C.ROOM_MAX_Y - C.ROOM_MIN_Y - 220);
        fireRadial(room, b.x, b.y, 12, 225, '#38bdf8', 7);
      } else if (pat === 'shockwave_slam') {
        state.hazards.push({
          x: b.x,
          y: b.y,
          r: b.phase === 2 ? 175 : 150,
          timer: 0.85,
          maxTimer: 0.85,
          color: '#ef4444',
          slamWave: true,
          waveCount: b.phase === 2 ? 16 : 12
        });
        addShake(state, 5);
        addFloat(state, b.x, b.y - b.radius - 16, '震地冲击！', '#fca5a5', 16);
      } else if (pat === 'beam_sweep') {
        const beams = b.phase === 2 ? 5 : 3;
        for (let i = 0; i < beams; i++) {
          const off = (i - (beams - 1) / 2) * 0.28;
          state.telegraphs.push({ x: b.x, y: b.y, angle: ang + off, timer: 0.78, color: b.accent || '#ef4444', bossLaser: true });
        }
      } else if (pat === 'bullet_curtain') {
        const cnt = b.phase === 2 ? 22 : 16;
        fireRadial(room, b.x, b.y, cnt, 200, b.accent, 7, state.time * 0.8);
        fireRadial(room, b.x, b.y, Math.floor(cnt * 0.6), 145, '#fde047', 6, -state.time * 0.8 + 0.2);
      } else if (pat === 'sweeping_laser') {
        const rays = b.phase === 2 ? 4 : 2;
        for (let i = 0; i < rays; i++) {
          const a = ang + (Math.PI * 2 / rays) * i + 0.15;
          state.telegraphs.push({ x: b.x, y: b.y, angle: a, timer: 0.72, color: b.accent || '#ef4444', bossLaser: true });
          state.telegraphs.push({ x: b.x, y: b.y, angle: a + 0.34, timer: 1.05, color: '#fde047', bossLaser: true });
        }
        addFloat(state, b.x, b.y - b.radius - 18, '【旋转死光】', b.accent || '#ef4444', 15);
      } else if (pat === 'meteor_rain') {
        const drops = b.phase === 2 ? 7 : 4;
        for (let i = 0; i < drops; i++) {
          const lead = i === 0 ? 0.2 : (Math.random() - 0.5) * 2.2;
          const mx = clamp(p.x + p.vx * lead + (Math.random() - 0.5) * 240, C.ROOM_MIN_X + 64, C.ROOM_MAX_X - 64);
          const my = clamp(p.y + p.vy * lead + (Math.random() - 0.5) * 190, C.ROOM_MIN_Y + 64, C.ROOM_MAX_Y - 64);
          state.hazards.push({ x: mx, y: my, r: 58, timer: 0.8 + i * 0.14, maxTimer: 0.8 + i * 0.14, color: b.accent || '#f97316', meteorBurst: true });
        }
        addFloat(state, b.x, b.y - b.radius - 18, '【陨星齐落】', '#fbbf24', 15);
      } else if (pat === 'gravity_vortex') {
        const pullA = Math.atan2(b.y - p.y, b.x - p.x);
        p.vx += Math.cos(pullA) * (b.phase === 2 ? 260 : 200);
        p.vy += Math.sin(pullA) * (b.phase === 2 ? 260 : 200);
        spawnFx(state, { kind: 'vortex', x: b.x, y: b.y, r: b.radius * 3.1, color: b.accent || '#a855f7', life: 1.35, maxLife: 1.35 });
        state.rings.push({ x: b.x, y: b.y, r: 220, maxR: 28, color: b.accent || '#a855f7', life: 0.42 });
        fireRadial(room, b.x, b.y, b.phase === 2 ? 14 : 10, 185 * bSpd, b.accent || '#c084fc', 7.5, ang);
        addFloat(state, b.x, b.y - b.radius - 18, '【引力黑洞】', '#c084fc', 15);
      } else if (pat === 'mirror_clones') {
        const clones = b.phase === 2 ? 3 : 2;
        for (let i = 0; i < clones; i++) {
          const ca = ang + Math.PI * 0.55 + (Math.PI * 2 / clones) * i;
          const cx = clamp(p.x + Math.cos(ca) * 210, C.ROOM_MIN_X + 60, C.ROOM_MAX_X - 60);
          const cy = clamp(p.y + Math.sin(ca) * 165, C.ROOM_MIN_Y + 60, C.ROOM_MAX_Y - 60);
          spawnFx(state, { kind: 'boss_phantom', x: cx, y: cy, r: b.radius * 0.85, color: b.accent || '#e879f9', life: 0.72, maxLife: 0.72 });
          state.rings.push({ x: cx, y: cy, r: 10, maxR: 48, color: b.accent || '#e879f9', life: 0.36 });
          const aimP = Math.atan2(p.y - cy, p.x - cx);
          [-0.22, 0, 0.22].forEach((off) => {
            room.bullets.push({ fromPlayer: false, vfx: 'prism', x: cx, y: cy, vx: Math.cos(aimP + off) * 245 * bSpd, vy: Math.sin(aimP + off) * 245 * bSpd, radius: 7.5, color: b.accent || '#e879f9', life: 2.8 });
          });
        }
        addFloat(state, b.x, b.y - b.radius - 18, '【幻影齐射】', '#e879f9', 15);
      } else if (pat === 'petal_bloom') {
        const petals = b.phase === 2 ? 16 : 12;
        for (let i = 0; i < petals; i++) {
          const a1 = (Math.PI * 2 / petals) * i + state.time * 0.7;
          const a2 = (Math.PI * 2 / petals) * i - state.time * 0.7 + 0.16;
          room.bullets.push({ fromPlayer: false, vfx: 'petal', x: b.x, y: b.y, vx: Math.cos(a1) * 210 * bSpd, vy: Math.sin(a1) * 210 * bSpd, radius: 7.5, color: b.accent, life: 3.1 });
          room.bullets.push({ fromPlayer: false, vfx: 'petal', x: b.x, y: b.y, vx: Math.cos(a2) * 155 * bSpd, vy: Math.sin(a2) * 155 * bSpd, radius: 6.5, color: '#fde047', life: 3.2 });
        }
        addFloat(state, b.x, b.y - b.radius - 18, '【双旋弹幕花】', '#fde047', 15);
      } else if (pat === 'ring_prison') {
        const count = b.phase === 2 ? 6 : 5;
        const rad = 145;
        for (let i = 0; i < count; i++) {
          const a = (Math.PI * 2 / count) * i + state.time * 0.3;
          const hx = clamp(p.x + Math.cos(a) * rad, C.ROOM_MIN_X + 54, C.ROOM_MAX_X - 54);
          const hy = clamp(p.y + Math.sin(a) * rad, C.ROOM_MIN_Y + 54, C.ROOM_MAX_Y - 54);
          state.hazards.push({ x: hx, y: hy, r: 48, timer: 0.95, maxTimer: 0.95, color: b.accent || '#ef4444' });
        }
        fireRadial(room, b.x, b.y, 8, 210 * bSpd, b.accent || '#ef4444', 7, ang);
        addFloat(state, b.x, b.y - b.radius - 18, '【雷霆牢笼】', '#fca5a5', 15);
      } else if (pat === 'summon' && room.enemies.length < 4) {
        const biome = XLY.BIOMES[state.floor.biomeId] || XLY.BIOMES.vault;
        const eid = biome.enemyPool[0];
        const def = XLY.ENEMIES[eid];
        room.enemies.push({
          id: `sum_${Date.now()}_${Math.random()}`,
          defId: eid, name: def.name,
          x: b.x + (Math.random() - 0.5) * 80, y: b.y + 45,
          vx: 0, vy: 0, radius: def.radius, speed: def.speed,
          hp: Math.round(def.hp * 0.7), maxHp: Math.round(def.hp * 0.7),
          damage: 1, coinDrop: 1, ai: def.ai, color: def.color, accent: def.accent,
          visualType: def.visualType, flying: Boolean(def.flying),
          aiTimer: 0.8, hitFlash: 0, poisonTimer: 0, frostTimer: 0, spawnTimer: 0.35, seed: Math.random() * 10
        });
      }
    }

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= Math.pow(0.08, dt);
    b.vy *= Math.pow(0.08, dt);
    resolveEntityWalls(room, b);
    if (dist(b.x, b.y, p.x, p.y) < b.radius + p.radius - 2) {
      damagePlayer(state, 1, b.x, b.y);
    }
  }

  function castBiomeSkill(state, e) {
    if (!e || e.hp <= 0 || e.isDummy || !state || !state.currentRoom || !state.player) return false;
    const room = state.currentRoom;
    const p = state.player;
    const biomeId = e.biome || (state.floor && state.floor.biomeId) || 'vault';
    const sk = XLY.BIOME_MONSTER_SKILLS && XLY.BIOME_MONSTER_SKILLS[biomeId];
    if (!sk) return false;
    const diff = C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
    const spdMult = (diff.bulletSpdMult || 1) * ((e.buffTimer || 0) > 0 ? 1.15 : 1);
    const ang = Math.atan2(p.y - e.y, p.x - e.x);
    e.skillCastFlash = 0.45;
    state.rings.push({ x: e.x, y: e.y, r: e.radius * 0.8, maxR: e.radius + 26, color: sk.color, life: 0.25 });
    spawnFx(state, { kind: 'cast_sigil', x: e.x, y: e.y, r: e.radius + 18, color: sk.color, life: 0.42, maxLife: 0.42 });

    const shoot = (a, speed, r, col, extra) => {
      room.bullets.push({
        fromPlayer: false,
        x: e.x + Math.cos(a) * 14,
        y: e.y + Math.sin(a) * 14,
        vx: Math.cos(a) * speed * spdMult,
        vy: Math.sin(a) * speed * spdMult,
        radius: r || 6,
        color: col || sk.color,
        life: 3.0,
        ...(extra || {})
      });
    };

    if (sk.id === 'rust_shrapnel') {
      state.slashes.push({ x: e.x, y: e.y, angle: ang, arc: 1.1, radius: 42, color: '#fb923c', life: 0.2, maxLife: 0.2 });
      [-0.28, 0, 0.28].forEach((off) => shoot(ang + off, 235, 6.5, '#fb923c', { vfx: 'blade' }));
    } else if (sk.id === 'spore_cloud') {
      state.hazards.push({ x: p.x, y: p.y, r: 54, timer: 1.05, maxTimer: 1.05, color: '#5eead4' });
    } else if (sk.id === 'magma_eruption') {
      state.hazards.push({ x: p.x, y: p.y, r: 58, timer: 0.95, maxTimer: 0.95, color: '#f97316', meteorBurst: true });
    } else if (sk.id === 'void_blink_ring') {
      const side = ang + (Math.random() < 0.5 ? 1 : -1) * 1.3;
      e.x = clamp(e.x + Math.cos(side) * 95, C.ROOM_MIN_X + 36, C.ROOM_MAX_X - 36);
      e.y = clamp(e.y + Math.sin(side) * 95, C.ROOM_MIN_Y + 36, C.ROOM_MAX_Y - 36);
      fireRadial(room, e.x, e.y, 6, 195 * spdMult, '#c4b5fd', 6.5, ang);
    } else if (sk.id === 'frost_lance') {
      shoot(ang, 315, 7.5, '#7dd3fc', { chill: true, vfx: 'ice_shard' });
    } else if (sk.id === 'cyber_lock_laser') {
      state.telegraphs.push({ x: e.x, y: e.y, angle: ang, timer: 0.78, color: '#22d3ee' });
    } else if (sk.id === 'blood_frenzy_leap') {
      e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.12));
      e.dashTimer = 0.26;
      e.dashVx = Math.cos(ang) * 340;
      e.dashVy = Math.sin(ang) * 340;
      state.slashes.push({ x: e.x, y: e.y, angle: ang, arc: 1.5, radius: 56, color: '#fb7185', life: 0.25, maxLife: 0.25 });
      fireRadial(room, e.x, e.y, 4, 210 * spdMult, '#fb7185', 6, ang);
    } else if (sk.id === 'gear_boomerang') {
      [-0.22, 0.22].forEach((off) => shoot(ang + off, 250, 8.5, '#fbbf24', { vfx: 'gear' }));
    } else if (sk.id === 'abyss_shockwave') {
      state.rings.push({ x: e.x, y: e.y, r: 10, maxR: 96, color: '#22d3ee', life: 0.3 });
      for (let i = -2; i <= 2; i++) shoot(ang + i * 0.2, 225, 6.5, '#67e8f9', { vfx: 'ice_shard' });
    } else if (sk.id === 'rad_fallout_cross') {
      for (let i = 0; i < 4; i++) {
        state.telegraphs.push({ x: e.x, y: e.y, angle: Math.PI / 4 + (Math.PI / 2) * i, timer: 0.85, color: '#a3e635' });
      }
    } else if (sk.id === 'abyss_gravity_pull') {
      const pullA = Math.atan2(e.y - p.y, e.x - p.x);
      p.vx += Math.cos(pullA) * 190;
      p.vy += Math.sin(pullA) * 190;
      spawnFx(state, { kind: 'vortex', x: e.x, y: e.y, r: 85, color: '#f59e0b', life: 0.7, maxLife: 0.7 });
      fireRadial(room, e.x, e.y, 8, 195 * spdMult, '#f59e0b', 6.5, ang);
    } else if (sk.id === 'plague_bell_curse') {
      state.rings.push({ x: e.x, y: e.y, r: 14, maxR: 170, color: '#a3e635', life: 0.35 });
      for (const ally of room.enemies) {
        if (ally.hp > 0 && !ally.isBoss && dist(e.x, e.y, ally.x, ally.y) < 190) {
          ally.buffTimer = Math.max(ally.buffTimer || 0, 4.0);
        }
      }
      fireRadial(room, e.x, e.y, 6, 185 * spdMult, '#a3e635', 6, state.time);
    } else if (sk.id === 'plasma_overload') {
      fireRadial(room, e.x, e.y, 10, 215 * spdMult, '#facc15', 7, ang);
    } else if (sk.id === 'meteor_call') {
      state.hazards.push({ x: p.x, y: p.y, r: 52, timer: 0.9, maxTimer: 0.9, color: '#818cf8', meteorBurst: true });
      state.hazards.push({ x: clamp(p.x + p.vx * 0.35, C.ROOM_MIN_X + 60, C.ROOM_MAX_X - 60), y: clamp(p.y + p.vy * 0.35, C.ROOM_MIN_Y + 60, C.ROOM_MAX_Y - 60), r: 52, timer: 1.15, maxTimer: 1.15, color: '#c4b5fd', meteorBurst: true });
    } else if (sk.id === 'prism_split_shot') {
      [-0.18, 0.18].forEach((off) => shoot(ang + off, 250, 7.5, '#e879f9', { bounces: 2, mirrorSplit: true, vfx: 'prism' }));
    } else if (sk.id === 'entropy_rift') {
      state.telegraphs.push({ x: e.x, y: e.y, angle: ang, timer: 0.82, color: '#fde047' });
      fireRadial(room, e.x, e.y, 6, 190 * spdMult, '#fde047', 6, state.time);
      fireRadial(room, e.x, e.y, 6, 145 * spdMult, '#c084fc', 6, -state.time + 0.4);
    } else if (sk.id === 'bazaar_coin_barrage') {
      for (let i = -2; i <= 2; i++) shoot(ang + i * 0.18, 240, 7, '#fbbf24', { bounces: 1, vfx: 'coin' });
    } else if (sk.id === 'vault_prism_cage') {
      state.telegraphs.push({ x: e.x, y: e.y, angle: ang - 0.16, timer: 0.8, color: '#2dd4bf' });
      state.telegraphs.push({ x: e.x, y: e.y, angle: ang + 0.16, timer: 0.8, color: '#2dd4bf' });
    } else if (sk.id === 'arena_blade_storm') {
      e.dashTimer = 0.25; e.dashVx = Math.cos(ang) * 320; e.dashVy = Math.sin(ang) * 320;
      state.slashes.push({ x: e.x, y: e.y, angle: ang, arc: 2.2, radius: 64, color: '#f43f5e', life: 0.26, maxLife: 0.26 });
      for (let i = 0; i < 8; i++) shoot(ang + (Math.PI * 2 / 8) * i, 215, 7, '#f43f5e', { vfx: 'blade' });
    } else if (sk.id === 'eclipse_corona') {
      state.hazards.push({ x: p.x, y: p.y, r: 54, timer: 0.92, maxTimer: 0.92, color: '#f59e0b', meteorBurst: true });
      for (let i = 0; i < 8; i++) shoot(state.time + (Math.PI * 2 / 8) * i, 195, 7, '#f59e0b', { vfx: 'petal' });
    }
    return true;
  }

  function updateEnemyAI(state, e, dt) {
    if (e.isDummy) {
      e.vx *= Math.pow(0.04, dt);
      e.vy *= Math.pow(0.04, dt);
      e.x += ((e.homeX || e.x) - e.x) * Math.min(1, dt * 8);
      e.y += ((e.homeY || e.y) - e.y) * Math.min(1, dt * 8);
      return;
    }
    if (e.isBoss) { updateBossAI(state, e, dt); return; }
    const p = state.player;
    const room = state.currentRoom;
    const diffCfg = C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
    if ((e.skillCastFlash || 0) > 0) e.skillCastFlash = Math.max(0, e.skillCastFlash - dt);
    if ((e.buffTimer || 0) > 0) e.buffTimer = Math.max(0, e.buffTimer - dt);
    const buffMult = (e.buffTimer || 0) > 0 ? 1.22 : 1;
    const slow = (e.frostTimer > 0 ? 0.65 : 1) * buffMult;
    const ang = Math.atan2(p.y - e.y, p.x - e.x);
    const dToP = dist(e.x, e.y, p.x, p.y);
    e.facing = ang;

    if (e.skillCd === undefined) e.skillCd = (2.6 + Math.random() * 1.8) * (diffCfg.skillCdMult || 1);
    e.skillCd -= dt;
    if (e.skillCd <= 0 && dToP < 480) {
      const bId = e.biome || (state.floor && state.floor.biomeId) || 'vault';
      const skDef = XLY.BIOME_MONSTER_SKILLS && XLY.BIOME_MONSTER_SKILLS[bId];
      if (skDef && castBiomeSkill(state, e)) {
        e.skillCd = skDef.cd * (e.isElite ? 0.75 : 1) * (diffCfg.skillCdMult || 1) * (0.85 + Math.random() * 0.3);
      } else {
        e.skillCd = 4.0;
      }
    }

    e.aiTimer -= dt;
    if (e.dashTimer > 0) {
      e.dashTimer -= dt;
      e.x += e.dashVx * slow * dt;
      e.y += e.dashVy * slow * dt;
    } else if (e.ai === 'chaser' || e.ai === 'toxic_walker' || e.ai === 'shield_guard') {
      e.x += Math.cos(ang) * e.speed * slow * dt;
      e.y += Math.sin(ang) * e.speed * slow * dt;
    } else if (e.ai === 'strafer' || e.ai === 'hover_shooter' || e.ai === 'spiral_mage' || e.ai === 'prism_beam') {
      const desired = e.ai === 'hover_shooter' ? 230 : 250;
      const moveA = dToP > desired + 30 ? ang : (dToP < desired - 30 ? ang + Math.PI : ang + Math.PI / 2);
      e.x += Math.cos(moveA) * e.speed * slow * dt;
      e.y += Math.sin(moveA) * e.speed * slow * dt;
      if (e.aiTimer <= 0) {
        const cdScale = Math.max(0.55, diffCfg.skillCdMult || 0.85);
        const bSpd = diffCfg.bulletSpdMult || 1.15;
        e.aiTimer = (1.65 + Math.random() * 0.6) * cdScale;
        if (e.ai === 'spiral_mage') {
          fireRadial(room, e.x, e.y, 6, 175 * bSpd, e.accent, 6, state.time);
        } else if (e.ai === 'prism_beam') {
          state.telegraphs.push({ x: e.x, y: e.y, angle: ang, timer: 0.58, color: '#38bdf8' });
        } else {
          room.bullets.push({ fromPlayer: false, x: e.x, y: e.y, vx: Math.cos(ang) * 230 * bSpd, vy: Math.sin(ang) * 230 * bSpd, radius: 6, color: e.accent, life: 2.8 });
        }
      }
    } else if (e.ai === 'cardinal_shooter') {
      if (e.aiTimer <= 0) {
        e.aiTimer = 1.8;
        fireRadial(room, e.x, e.y, 4, 210, e.accent, 7, e.seed);
        e.seed += Math.PI / 4;
      }
    } else if (e.ai === 'puff_bomber') {
      e.x += Math.cos(ang) * e.speed * slow * dt;
      e.y += Math.sin(ang) * e.speed * slow * dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = 2.0;
        fireRadial(room, e.x, e.y, 6, 155, e.accent, 6);
      }
    } else if (e.ai === 'stalker' || e.ai === 'dash_melee' || e.ai === 'abyss_knight') {
      e.x += Math.cos(ang) * e.speed * 0.6 * slow * dt;
      e.y += Math.sin(ang) * e.speed * 0.6 * slow * dt;
      if (e.aiTimer <= 0 && dToP < 310) {
        e.aiTimer = 1.8;
        e.dashTimer = 0.28;
        e.dashVx = Math.cos(ang) * 380;
        e.dashVy = Math.sin(ang) * 380;
        if (e.ai === 'abyss_knight') {
          fireRadial(room, e.x, e.y, 6, 190, e.accent, 6);
        }
      }
    } else if (e.ai === 'mortar') {
      if (dToP > 280) {
        e.x += Math.cos(ang) * e.speed * slow * dt;
        e.y += Math.sin(ang) * e.speed * slow * dt;
      }
      if (e.aiTimer <= 0) {
        e.aiTimer = 2.4;
        state.hazards.push({ x: p.x, y: p.y, r: 50, timer: 1.0, maxTimer: 1.0, color: '#fb923c' });
      }
    } else if (e.ai === 'juggernaut') {
      e.x += Math.cos(ang) * e.speed * 0.5 * slow * dt;
      e.y += Math.sin(ang) * e.speed * 0.5 * slow * dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = 2.3;
        state.beams.push({ x1: e.x, y1: e.y, x2: p.x, y2: p.y, color: '#facc15', width: 2.5, life: 0.4 });
        e.dashTimer = 0.42;
        e.dashVx = Math.cos(ang) * 420;
        e.dashVy = Math.sin(ang) * 420;
        state.rings.push({ x: e.x, y: e.y, r: 10, maxR: 72, color: '#facc15', life: 0.25 });
      }
    } else if (e.ai === 'brood_mother') {
      e.x += Math.cos(ang) * e.speed * 0.55 * slow * dt;
      e.y += Math.sin(ang) * e.speed * 0.55 * slow * dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = 2.6;
        fireRadial(room, e.x, e.y, 8, 170, e.accent, 6, state.time);
        if (room.enemies.length < 7 && XLY.ENEMIES.spore_hopper) {
          const def = XLY.ENEMIES.spore_hopper;
          room.enemies.push({
            id: `bm_${Date.now()}_${Math.random()}`,
            defId: def.id, name: def.name,
            x: e.x + (Math.random() - 0.5) * 40, y: e.y + 24,
            vx: 0, vy: 0, radius: 14, speed: def.speed * 1.1,
            hp: Math.round(def.hp * 0.55), maxHp: Math.round(def.hp * 0.55),
            damage: 1, coinDrop: 1, ai: 'chaser', color: def.color, accent: def.accent,
            visualType: def.visualType, aiTimer: 1, hitFlash: 0, poisonTimer: 0, frostTimer: 0, spawnTimer: 0.25, seed: Math.random() * 10
          });
        }
      }
    } else if (e.ai === 'reaper') {
      e.x += Math.cos(ang) * e.speed * 0.72 * slow * dt;
      e.y += Math.sin(ang) * e.speed * 0.72 * slow * dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = 2.2;
        const behindA = p.aimAngle + Math.PI;
        e.x = clamp(p.x + Math.cos(behindA) * 115, C.ROOM_MIN_X + 40, C.ROOM_MAX_X - 40);
        e.y = clamp(p.y + Math.sin(behindA) * 115, C.ROOM_MIN_Y + 40, C.ROOM_MAX_Y - 40);
        state.rings.push({ x: e.x, y: e.y, r: 8, maxR: 54, color: '#f43f5e', life: 0.24 });
        const na = Math.atan2(p.y - e.y, p.x - e.x);
        [-0.25, 0, 0.25].forEach((off) => {
          room.bullets.push({ fromPlayer: false, x: e.x, y: e.y, vx: Math.cos(na + off) * 265, vy: Math.sin(na + off) * 265, radius: 7, color: '#f43f5e', life: 2.2 });
        });
      }
    } else if (e.ai === 'nova_caster') {
      if (dToP > 240) {
        e.x += Math.cos(ang) * e.speed * slow * dt;
        e.y += Math.sin(ang) * e.speed * slow * dt;
      }
      if (e.aiTimer <= 0) {
        e.aiTimer = 2.1;
        fireRadial(room, e.x, e.y, 10, 185, '#7dd3fc', 7, e.seed);
        e.seed += 0.3;
      }
    } else if (e.ai === 'laser_hunter') {
      const strafe = ang + Math.PI / 2;
      e.x += Math.cos(strafe) * e.speed * 0.7 * slow * dt;
      e.y += Math.sin(strafe) * e.speed * 0.7 * slow * dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = 2.2;
        state.telegraphs.push({ x: e.x, y: e.y, angle: ang - 0.14, timer: 0.62, color: '#22d3ee' });
        state.telegraphs.push({ x: e.x, y: e.y, angle: ang + 0.14, timer: 0.62, color: '#f43f5e' });
      }
    } else if (e.ai === 'berserk_dasher') {
      e.x += Math.cos(ang) * e.speed * 0.65 * slow * dt;
      e.y += Math.sin(ang) * e.speed * 0.65 * slow * dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = 1.25;
        e.dashTimer = 0.28;
        e.dashVx = Math.cos(ang) * 430;
        e.dashVy = Math.sin(ang) * 430;
        fireRadial(room, e.x, e.y, 4, 190, '#fb7185', 6, ang);
      }
    }

    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.vx *= Math.pow(0.05, dt);
    e.vy *= Math.pow(0.05, dt);
    resolveEntityWalls(room, e);

    if (dist(e.x, e.y, p.x, p.y) < e.radius + p.radius - 3) {
      damagePlayer(state, e.damage || 1, e.x, e.y);
    }
  }

  function updateCombat(state, rawDt) {
    if (state.hitstop > 0) {
      state.hitstop = Math.max(0, state.hitstop - rawDt);
      return;
    }
    let timeScale = 1;
    if (state.slowMoTimer > 0) {
      state.slowMoTimer = Math.max(0, state.slowMoTimer - rawDt);
      timeScale = 0.42;
    }
    const dt = rawDt * timeScale;
    state.time += dt;
    state.shake = Math.max(0, (state.shake || 0) - rawDt * 28);
    if (state.bossKillCam && state.bossKillCam.timer > 0) {
      state.bossKillCam.timer = Math.max(0, state.bossKillCam.timer - rawDt);
    }
    if ((state.multiKillTimer || 0) > 0) {
      state.multiKillTimer = Math.max(0, state.multiKillTimer - rawDt);
      if (state.multiKillTimer <= 0) state.multiKillCount = 0;
    }
    if (state.killPulse && state.killPulse.timer > 0) {
      state.killPulse.timer = Math.max(0, state.killPulse.timer - rawDt);
      if (state.killPulse.timer <= 0) state.killPulse = null;
    }
    state.hitstopCd = Math.max(0, (state.hitstopCd || 0) - rawDt);
    const kickDecay = Math.exp(-24 * rawDt);
    state.camKickX = (state.camKickX || 0) * kickDecay;
    state.camKickY = (state.camKickY || 0) * kickDecay;
    if (Math.abs(state.camKickX) < 0.05) state.camKickX = 0;
    if (Math.abs(state.camKickY) < 0.05) state.camKickY = 0;

    const p = state.player;
    const room = state.currentRoom;
    if (!p || !room) return;

    // Timers
    p.fireCd = Math.max(0, p.fireCd - rawDt);
    p.recoil = Math.max(0, p.recoil - rawDt * 32);
    p.muzzleFlash = Math.max(0, (p.muzzleFlash || 0) - rawDt);
    p.swapFlash = Math.max(0, (p.swapFlash || 0) - rawDt);
    p.slashCd = Math.max(0, p.slashCd - rawDt);
    p.secretCd = Math.max(0, (p.secretCd || 0) - rawDt);
    p.dodgeCd = Math.max(0, p.dodgeCd - rawDt);
    p.invulnTimer = Math.max(0, p.invulnTimer - rawDt);
    p.hitFlash = Math.max(0, p.hitFlash - rawDt);
    p.perfectCritTimer = Math.max(0, p.perfectCritTimer - rawDt);
    p.hazardCd = Math.max(0, p.hazardCd - rawDt);
    if ((p.comboTimer || 0) > 0) {
      p.comboTimer = Math.max(0, p.comboTimer - rawDt);
      if (p.comboTimer <= 0 && (p.combo || 0) > 0) {
        p.combo = 0;
        recomputeStats(p, XLY.Save.data);
      }
    }
    if ((p.killSurgeTimer || 0) > 0) {
      p.killSurgeTimer = Math.max(0, p.killSurgeTimer - rawDt);
      if (p.killSurgeTimer <= 0) recomputeStats(p, XLY.Save.data);
    }
    if ((p.frenzyTimer || 0) > 0) {
      p.frenzyTimer = Math.max(0, p.frenzyTimer - rawDt);
      if (p.frenzyTimer <= 0 && (p.frenzyStacks || 0) > 0) {
        p.frenzyStacks = 0;
        recomputeStats(p, XLY.Save.data);
      }
    }
    if ((p.openingRushTimer || 0) > 0) {
      p.openingRushTimer = Math.max(0, p.openingRushTimer - rawDt);
      if (p.openingRushTimer <= 0) recomputeStats(p, XLY.Save.data);
    }
    if ((p.chillTimer || 0) > 0) {
      p.chillTimer = Math.max(0, p.chillTimer - rawDt);
      if (p.chillTimer <= 0) recomputeStats(p, XLY.Save.data);
    }
    for (const pr of (room.props || [])) {
      if (pr.cooldown > 0) pr.cooldown = Math.max(0, pr.cooldown - rawDt);
    }
    if (p.overdriveTimer > 0) {
      p.overdriveTimer = Math.max(0, p.overdriveTimer - rawDt);
      if (p.overdriveTimer <= 0) recomputeStats(p, XLY.Save.data);
    }

    // Movement (combine keyboard booleans + analog virtual joystick; allow walking while carrying citadel building ghost)
    const activityLocked = Boolean(XLY.Hub && ((XLY.Hub.isFishingActive && XLY.Hub.isFishingActive(state)) || (XLY.Hub.isCookingActive && XLY.Hub.isCookingActive(state))));
    const input = state.input || {};
    let mx = 0; let my = 0;
    if (!activityLocked) {
      if (input.left) mx -= 1;
      if (input.right) mx += 1;
      if (input.up) my -= 1;
      if (input.down) my += 1;
      mx += Number(input.moveX) || 0;
      my += Number(input.moveY) || 0;
    }
    const mLen = Math.hypot(mx, my);
    if (mLen > 1) { mx /= mLen; my /= mLen; }

    if (p.dodgeTimer > 0) {
      p.dodgeTimer = Math.max(0, p.dodgeTimer - rawDt);
      p.vx = p.dodgeDirX * 560;
      p.vy = p.dodgeDirY * 560;
      p.afterimages.push({ x: p.x, y: p.y, life: 0.22 });
    } else {
      const targetVx = mx * p.stats.moveSpeed;
      const targetVy = my * p.stats.moveSpeed;
      const lerp = 1 - Math.exp(-16 * rawDt);
      p.vx += (targetVx - p.vx) * lerp;
      p.vy += (targetVy - p.vy) * lerp;
    }

    p.x += p.vx * rawDt;
    p.y += p.vy * rawDt;
    p.isPlayer = true;
    resolveEntityWalls(room, p);

    // Scarf physics
    p.scarf[0].x = p.x;
    p.scarf[0].y = p.y;
    for (let i = 1; i < p.scarf.length; i++) {
      const prev = p.scarf[i - 1];
      const cur = p.scarf[i];
      cur.x += (prev.x - cur.x) * Math.min(1, rawDt * 20);
      cur.y += (prev.y - cur.y) * Math.min(1, rawDt * 20);
      cur.x -= p.vx * rawDt * 0.015;
    }
    p.afterimages = p.afterimages.filter((a) => { a.life -= rawDt; return a.life > 0; });

    // Hazard tile damage
    const under = tileAt(room, p.x, p.y);
    if (p.hazardCd <= 0 && (under === C.TILE.TOXIC || under === C.TILE.LAVA || (under === C.TILE.SPIKE && Math.sin(state.time * 2.1) > 0.15))) {
      p.hazardCd = 0.85;
      damagePlayer(state, 1);
    }

    // Arrow-key 8-way aim & firing (Isaac-style dual-stick keyboard)
    const ax = (input.arrowRight ? 1 : 0) - (input.arrowLeft ? 1 : 0);
    const ay = (input.arrowDown ? 1 : 0) - (input.arrowUp ? 1 : 0);
    const arrowFiring = ax !== 0 || ay !== 0;
    if (arrowFiring) {
      p.aimAngle = Math.atan2(ay, ax);
    }

    // Firing with responsive input buffer
    const wantsFire = !activityLocked && Boolean(input.firing || input.touchFiring || arrowFiring);
    if (wantsFire) p.fireBuffer = 0.085;
    else p.fireBuffer = Math.max(0, (p.fireBuffer || 0) - rawDt);
    if (p.fireBuffer > 0 && p.fireCd <= 0) {
      fireWeapon(state);
      if (!wantsFire) p.fireBuffer = 0;
    }

    // Orbital drones auto-shoot & block enemy bullets
    if (p.stats.orbitalCount > 0) {
      p.orbitalCd -= dt;
      for (let i = 0; i < p.stats.orbitalCount; i++) {
        const a = state.time * 2.8 + (Math.PI * 2 / p.stats.orbitalCount) * i;
        const ox = p.x + Math.cos(a) * 44;
        const oy = p.y + Math.sin(a) * 38;
        room.bullets = room.bullets.filter((b) => b.fromPlayer || dist(ox, oy, b.x, b.y) > 15);
        if (p.orbitalCd <= 0 && room.enemies.length > 0) {
          const tgt = room.enemies.find((e) => e.hp > 0 && dist(ox, oy, e.x, e.y) < 340);
          if (tgt) {
            const ta = Math.atan2(tgt.y - oy, tgt.x - ox);
            room.bullets.push({
              fromPlayer: true, x: ox, y: oy,
              vx: Math.cos(ta) * 520, vy: Math.sin(ta) * 520,
              radius: 5, color: '#22d3ee', damage: 8 * p.stats.damageMult, life: 1.0, hitIds: new Set()
            });
          }
        }
      }
      if (p.orbitalCd <= 0) p.orbitalCd = 0.65;
    }

    // Update bullets (use queued spawner so split/nova bullets survive array swap)
    const nextBullets = [];
    state._inBulletLoop = true;
    state._queuedBullets = [];
    for (const b of room.bullets) {
      b.life -= dt;
      if (b.life <= 0) {
        if (b.frostSplash) {
          state.rings.push({ x: b.x, y: b.y, r: 10, maxR: 86, color: '#67e8f9', life: 0.25 });
          for (const e of room.enemies) {
            if (e.hp > 0 && dist(b.x, b.y, e.x, e.y) <= 86 + e.radius) {
              damageEnemy(state, e, b.damage * 0.75, { frost: true, fromX: b.x, fromY: b.y });
            }
          }
        }
        if (b.solarBlast) {
          triggerExplosion(state, b.x, b.y, 108, b.damage * 1.15, false);
        }
        continue;
      }

      if (b.teslaOrb && b.fromPlayer) {
        b.zapCd -= dt;
        if (b.zapCd <= 0) {
          b.zapCd = 0.22;
          for (const e of room.enemies) {
            if (e.hp > 0 && e.spawnTimer <= 0 && dist(b.x, b.y, e.x, e.y) < 130) {
              state.beams.push({ x1: b.x, y1: b.y, x2: e.x, y2: e.y, color: '#38bdf8', width: 3.5, life: 0.12 });
              damageEnemy(state, e, b.damage * 0.65, { dot: true, noChain: true, ignoreShield: true });
            }
          }
        }
      }
      if (b.flame) {
        b.radius += dt * 16;
      }

      if (b.boomerang) {
        b.returnTimer -= dt;
        if (b.returnTimer <= 0) {
          const ra = Math.atan2(p.y - b.y, p.x - b.x);
          b.vx += Math.cos(ra) * 1650 * dt;
          b.vy += Math.sin(ra) * 1650 * dt;
          if (dist(b.x, b.y, p.x, p.y) < 26) continue;
        }
      } else if (b.homing && b.fromPlayer) {
        let tgt = null; let minD = 320;
        for (const e of room.enemies) {
          if (e.hp <= 0) continue;
          const d = dist(b.x, b.y, e.x, e.y);
          if (d < minD) { minD = d; tgt = e; }
        }
        if (tgt) {
          const curA = Math.atan2(b.vy, b.vx);
          const tgtA = Math.atan2(tgt.y - b.y, tgt.x - b.x);
          let diff = tgtA - curA;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turn = (p.stats.homingBoost ? 10 : 5) * dt;
          const spd = Math.hypot(b.vx, b.vy);
          const newA = curA + clamp(diff, -turn, turn);
          b.vx = Math.cos(newA) * spd;
          b.vy = Math.sin(newA) * spd;
        }
      }

      const prevX = b.x;
      const prevY = b.y;
      if (b.fromPlayer) {
        if (!b.trail) b.trail = [];
        const maxTrail = room.bullets.length > 55 ? 2 : 5;
        const lastPt = b.trail.length > 0 ? b.trail[b.trail.length - 1] : null;
        const tdx = lastPt ? (prevX - lastPt.x) : 999;
        const tdy = lastPt ? (prevY - lastPt.y) : 999;
        if (!lastPt || (tdx * tdx + tdy * tdy >= 49)) {
          b.trail.push({ x: prevX, y: prevY });
        }
        while (b.trail.length > maxTrail) b.trail.shift();
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.singularity) {
        for (const e of room.enemies) {
          if (e.hp <= 0) continue;
          const d = dist(b.x, b.y, e.x, e.y);
          if (d < 150) {
            const pa = Math.atan2(b.y - e.y, b.x - e.x);
            if (!e.isBoss) { e.x += Math.cos(pa) * 90 * dt; e.y += Math.sin(pa) * 90 * dt; }
            if (Math.random() < dt * 4) damageEnemy(state, e, b.damage * 0.45, { dot: true, ignoreShield: true });
          }
        }
      }

      // Wall/Rock collision
      const t = tileAt(room, b.x, b.y);
      if (t === C.TILE.WALL || (t === C.TILE.ROCK && !b.boomerang && !b.singularity)) {
        if (b.bounces > 0) {
          b.bounces--;
          const hitX = tileAt(room, b.x, prevY) === C.TILE.WALL || tileAt(room, b.x, prevY) === C.TILE.ROCK;
          if (hitX) b.vx = -b.vx; else b.vy = -b.vy;
          b.x = prevX; b.y = prevY;
          if (b.fromPlayer) {
            spawnBurst(state, prevX, prevY, '#fde047', 4, 130);
            if (XLY.Audio && XLY.Audio.playRicochet) XLY.Audio.playRicochet();
          }
          if (!b.fromPlayer && b.mirrorSplit && !b._splitDone) {
            b._splitDone = true;
            const ba = Math.atan2(b.vy, b.vx);
            const spd = Math.hypot(b.vx, b.vy) || 220;
            [-0.4, 0.4].forEach((off) => {
              pushBullet(state, {
                fromPlayer: false, x: prevX, y: prevY,
                vx: Math.cos(ba + off) * spd * 0.9, vy: Math.sin(ba + off) * spd * 0.9,
                radius: 5.5, color: '#f0abfc', life: 1.8
              });
            });
          }
        } else {
          if (b.frostSplash) {
            state.rings.push({ x: prevX, y: prevY, r: 8, maxR: 86, color: '#67e8f9', life: 0.24 });
          }
          spawnBurst(state, prevX, prevY, b.color, 5, 110);
          continue;
        }
      }

      if (b.fromPlayer) {
        let dead = false;
        // Trigger shootable interactive props & break crates/barrels
        for (const prop of room.props) {
          if (prop.broken) continue;
          const pdx = b.x - prop.x;
          const pdy = b.y - prop.y;
          const pDistSq = pdx * pdx + pdy * pdy;
          const shootR = 22 + b.radius;
          if (prop.shootable && !prop.used && (prop.cooldown || 0) <= 0 && pDistSq < shootR * shootR) {
            activateProp(state, prop);
            if ((b.pierce || 0) <= 0) dead = true;
            break;
          }
          const isDestructible = prop.type === 'crate' || prop.type === 'barrel' || prop.type === 'bone_urn' || prop.type === 'crystal_cluster' || prop.type === 'supply_rack';
          if (!isDestructible) continue;
          const destR = 18 + b.radius;
          if (pDistSq < destR * destR) {
            prop.hp -= b.damage;
            if (prop.hp <= 0) breakDestructibleProp(state, prop, false);
            if ((b.pierce || 0) <= 0) dead = true;
            break;
          }
        }
        if (dead) continue;

        for (const e of room.enemies) {
          if (e.hp <= 0 || e.spawnTimer > 0) continue;
          if (b.hitIds && b.hitIds.has(e.id)) continue;
          const edx = b.x - e.x;
          const edy = b.y - e.y;
          const hitR = e.radius + b.radius;
          if (edx * edx + edy * edy <= hitR * hitR) {
            if (b.hitIds) b.hitIds.add(e.id);
            damageEnemy(state, e, b.damage, {
              fromX: b.x, fromY: b.y, knockback: 95,
              extraCritChance: b.extraCritChance || 0,
              extraCritMult: b.extraCritMult || 0,
              frost: b.frostSplash, poison: Boolean(b.extraPoison), superOrbital: b.isSuperShot
            });
            if (b.isMissile) {
              triggerExplosion(state, b.x, b.y, 78, b.damage * 0.9, false);
              dead = true; break;
            }
            if (b.isSuperShot) {
              triggerExplosion(state, b.x, b.y, 84, b.damage * 0.65, false);
            }
            if (!b.isSplit && p.stats.splitOnHit > 0) {
              const sCnt = 1 + p.stats.splitOnHit;
              const baseA = Math.atan2(b.vy, b.vx);
              for (let si = 0; si < sCnt; si++) {
                const sa = baseA + (si - (sCnt - 1) / 2) * 0.65 + (Math.random() - 0.5) * 0.15;
                pushBullet(state, {
                  fromPlayer: true, isSplit: true, homing: true,
                  x: b.x, y: b.y, vx: Math.cos(sa) * 540, vy: Math.sin(sa) * 540,
                  radius: 4.5, color: '#38bdf8', glow: '#bae6fd', damage: b.damage * 0.5, life: 0.65, hitIds: new Set([e.id])
                });
              }
            }
            if (b.frostSplash) {
              state.rings.push({ x: b.x, y: b.y, r: 8, maxR: 86, color: '#67e8f9', life: 0.25 });
              for (const other of room.enemies) {
                if (other.id !== e.id && other.hp > 0 && dist(b.x, b.y, other.x, other.y) <= 86 + other.radius) {
                  damageEnemy(state, other, b.damage * 0.6, { frost: true, noChain: true });
                }
              }
              dead = true; break;
            }
            if (b.solarBlast) {
              triggerExplosion(state, b.x, b.y, 108, b.damage * 1.1, false);
              dead = true; break;
            }
            if (p.stats.ricochetKill && !b.isSplit && ((b._ricochets || 0) < 2) && (b.pierce > 0 || e.hp <= 0)) {
              const nextTgt = room.enemies.find((cand) => cand.hp > 0 && cand.id !== e.id && (!b.hitIds || !b.hitIds.has(cand.id)) && dist(b.x, b.y, cand.x, cand.y) < 260);
              if (nextTgt) {
                const spd = Math.hypot(b.vx, b.vy) || 500;
                const na = Math.atan2(nextTgt.y - b.y, nextTgt.x - b.x);
                b.vx = Math.cos(na) * spd;
                b.vy = Math.sin(na) * spd;
                b._ricochets = (b._ricochets || 0) + 1;
                b.pierce = Math.max(1, b.pierce || 0);
                break;
              }
            }
            if ((b.pierce || 0) > 0) { b.pierce--; } else { dead = true; break; }
          }
        }
        if (!dead) nextBullets.push(b);
      } else {
        const plx = b.x - p.x;
        const ply = b.y - p.y;
        const plr = p.radius + b.radius - 3;
        if (plr > 0 && plx * plx + ply * ply <= plr * plr) {
          const hit = damagePlayer(state, b.damage || 1, b.x, b.y);
          if (hit && b.chill) {
            p.chillTimer = 1.2;
            recomputeStats(p, XLY.Save.data);
          }
          if (!hit) nextBullets.push(b);
        } else {
          nextBullets.push(b);
        }
      }
    }
    state._inBulletLoop = false;
    if (state._queuedBullets && state._queuedBullets.length > 0) {
      for (const qb of state._queuedBullets) nextBullets.push(qb);
    }
    state._queuedBullets = null;
    enforcePlayerBulletCap(nextBullets, MAX_PLAYER_BULLETS);
    room.bullets = nextBullets;

    // Update enemies
    for (const e of room.enemies) {
      if (e.hp <= 0) continue;
      e.hitFlash = Math.max(0, e.hitFlash - rawDt);
      if ((e.hitSquash || 0) > 0) e.hitSquash = Math.max(0, e.hitSquash - rawDt * 7.5);
      if (e.spawnTimer > 0) { e.spawnTimer -= dt; continue; }
      if (e.isBoss) {
        if ((e.bossArmorTimer || 0) > 0) e.bossArmorTimer = Math.max(0, e.bossArmorTimer - dt);
        e.bossBurstAccum = Math.max(0, (e.bossBurstAccum || 0) - e.maxHp * 0.14 * dt);
      }
      if ((e.maxEnergyShield || 0) > 0) {
        if ((e.shieldRegenDelay || 0) > 0) e.shieldRegenDelay = Math.max(0, e.shieldRegenDelay - dt);
        else if ((e.energyShield || 0) < e.maxEnergyShield) {
          e.energyShield = Math.min(e.maxEnergyShield, (e.energyShield || 0) + e.maxEnergyShield * 0.12 * dt);
        }
      }
      if (e.eliteAffix === 'berserker' && !e._berserkActive && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
        e._berserkActive = true;
        e.speed *= 1.3;
        e.skillCd = Math.min(e.skillCd || 1, 0.8);
        addFloat(state, e.x, e.y - e.radius - 12, '狂暴!', '#fb7185', 14);
        state.rings.push({ x: e.x, y: e.y, r: 8, maxR: 42, color: '#ef4444', life: 0.24 });
      }
      if (e.frostTimer > 0) e.frostTimer -= dt;
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        if (Math.random() < dt * 2.5) damageEnemy(state, e, 4 * p.stats.damageMult, { dot: true, ignoreShield: true });
        if (e.hp <= 0) continue;
      }
      updateEnemyAI(state, e, dt);
    }
    room.enemies = room.enemies.filter((e) => e.hp > 0);

    // Update ticking bombs
    const nextBombs = [];
    for (const bm of state.bombs) {
      bm.timer -= rawDt;
      if (bm.timer <= 0) {
        triggerExplosion(state, bm.x, bm.y, bm.radius, bm.damage, !bm.fromMine);
      } else {
        nextBombs.push(bm);
      }
    }
    state.bombs = nextBombs;

    // Update delayed mortar hazards / boss shockwave slam
    state.hazards = state.hazards.filter((h) => {
      h.timer -= dt;
      if (h.timer <= 0) {
        spawnBurst(state, h.x, h.y, h.color || '#fb923c', h.slamWave ? 24 : 14, h.slamWave ? 240 : 160);
        state.rings.push({ x: h.x, y: h.y, r: 8, maxR: h.r, color: h.color, life: h.slamWave ? 0.36 : 0.22 });
        if (h.slamWave) {
          addShake(state, 12);
          XLY.Audio.playExplosion();
          fireRadial(room, h.x, h.y, h.waveCount || 12, 225, h.color || '#ef4444', 7, Math.random());
        } else if (h.meteorBurst) {
          addShake(state, 6);
          fireRadial(room, h.x, h.y, 4, 185, h.color || '#fbbf24', 6, Math.PI / 4);
        }
        if (dist(p.x, p.y, h.x, h.y) <= h.r) damagePlayer(state, 1, h.x, h.y);
        return false;
      }
      return true;
    });

    // Update laser telegraphs
    state.telegraphs = state.telegraphs.filter((tl) => {
      tl.timer -= dt;
      if (tl.timer <= 0) {
        const len = 900;
        const x2 = tl.x + Math.cos(tl.angle) * len;
        const y2 = tl.y + Math.sin(tl.angle) * len;
        state.beams.push({ x1: tl.x, y1: tl.y, x2, y2, color: tl.color || '#ef4444', width: tl.bossLaser ? 14 : 8, life: 0.26 });
        XLY.Audio.playShoot('rail');
        const segX = x2 - tl.x; const segY = y2 - tl.y;
        const t = clamp(((p.x - tl.x) * segX + (p.y - tl.y) * segY) / (segX * segX + segY * segY), 0, 1);
        if (dist(tl.x + segX * t, tl.y + segY * t, p.x, p.y) < p.radius + 10) {
          damagePlayer(state, 1, tl.x, tl.y);
        }
        return false;
      }
      return true;
    });

    // Magnet & collect pickups (including Survivor.io XP Gems, Magnet, Meat, Nuke)
    let triggerMagnetNow = false;
    room.pickups = room.pickups.filter((pk) => {
      const d = dist(pk.x, pk.y, p.x, p.y);
      const effRange = pk.magnetized ? 2000 : p.stats.pickupRange;
      const pullSpd = pk.magnetized ? 720 : 320;
      if (d < effRange) {
        const a = Math.atan2(p.y - pk.y, p.x - pk.x);
        pk.x += Math.cos(a) * pullSpd * rawDt;
        pk.y += Math.sin(a) * pullSpd * rawDt;
      }
      if (d < 24) {
        if (pk.kind === 'xp_gem') {
          if (state.endless) {
            state.endless.xp = (state.endless.xp || 0) + (pk.value || 3);
            if (XLY.Audio && XLY.Audio.playOrbPop) XLY.Audio.playOrbPop(state.endless.level || 0);
            if (state.endless.xp >= state.endless.xpToNext) {
              state.endless.xp -= state.endless.xpToNext;
              state.endless.level = (state.endless.level || 1) + 1;
              p.endlessLevel = state.endless.level;
              state.endless.xpToNext = Math.round(22 + (state.endless.level - 1) * 16 + Math.pow(state.endless.level - 1, 1.35) * 4);
              state.endless.pendingLevelUps = (state.endless.pendingLevelUps || 0) + 1;
              // Safety shockwave clears nearby enemy bullets on level-up
              room.bullets = room.bullets.filter((b) => b.fromPlayer || dist(p.x, p.y, b.x, b.y) > 155);
              state.rings.push({ x: p.x, y: p.y, r: 12, maxR: 160, color: '#fde047', life: 0.35 });
              if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(2);
              addFloat(state, p.x, p.y - 44, `⬆ 战斗升级 Lv.${state.endless.level}！`, '#fde047', 19);
              if (state.onEndlessLevelUp) state.onEndlessLevelUp(false);
            }
          }
          return false;
        }
        if (pk.kind === 'magnet') {
          triggerMagnetNow = true;
          state.rings.push({ x: p.x, y: p.y, r: 16, maxR: 520, color: '#38bdf8', life: 0.55 });
          addFloat(state, p.x, p.y - 42, '🧲 全屏磁吸！', '#38bdf8', 18);
          if (XLY.Audio && XLY.Audio.playOverdrive) XLY.Audio.playOverdrive();
          return false;
        }
        if (pk.kind === 'meat') {
          p.hp = Math.min(p.maxHp, p.hp + 4);
          p.shield += 2;
          if (XLY.Audio) XLY.Audio.playHeal();
          addFloat(state, p.x, p.y - 34, '🍗 烤肉补给 +2心 +1盾', '#6ee7b7', 16);
          return false;
        }
        if (pk.kind === 'nuke') {
          room.bullets = room.bullets.filter((b) => b.fromPlayer);
          state.rings.push({ x: p.x, y: p.y, r: 18, maxR: 620, color: '#fde047', life: 0.45 });
          addShake(state, 16);
          if (XLY.Audio && XLY.Audio.playExplosion) XLY.Audio.playExplosion();
          for (const e of room.enemies) {
            if (e.hp > 0) {
              damageEnemy(state, e, e.isBoss ? Math.round(e.maxHp * 0.12) : e.hp + 99, { fromX: p.x, fromY: p.y, ignoreShield: true, noChain: true });
            }
          }
          addFloat(state, p.x, p.y - 48, '☢ 终末核爆清场！', '#fde047', 22);
          return false;
        }
        if (pk.kind === 'coin') {
          p.coins += pk.value || 1;
          recomputeStats(p, XLY.Save.data);
          XLY.Audio.playCoin();
        } else if (pk.kind === 'heart') {
          if (p.hp >= p.maxHp) {
            if (p.stats.overhealShield) {
              p.shield += 1;
              XLY.Audio.playHeal();
              addFloat(state, p.x, p.y - 24, '溢血转盾!', '#38bdf8', 13);
              return false;
            }
            return true;
          }
          p.hp = Math.min(p.maxHp, p.hp + 2);
          XLY.Audio.playHeal();
        } else if (pk.kind === 'shield') {
          p.shield += 2;
          XLY.Audio.playHeal();
        } else if (pk.kind === 'bomb') {
          p.bombs += 1;
          XLY.Audio.playCoin();
        } else if (pk.kind === 'key') {
          p.keys += 1;
          XLY.Audio.playCoin();
        } else if (pk.kind === 'shard') {
          p.runShards += pk.value || 1;
          XLY.Audio.playCoin();
        }
        return false;
      }
      return true;
    });
    if (triggerMagnetNow) {
      for (const pk of room.pickups) pk.magnetized = true;
    }

    // Friendly Turrets (arc_turret skill)
    if (state.turrets && state.turrets.length > 0) {
      state.turrets = state.turrets.filter((t) => {
        t.life -= dt;
        t.fireCd -= dt;
        const tgt = room.enemies.find((e) => e.hp > 0 && e.spawnTimer <= 0 && dist(t.x, t.y, e.x, e.y) < 380);
        if (tgt) {
          t.angle = Math.atan2(tgt.y - t.y, tgt.x - t.x);
          if (t.fireCd <= 0) {
            t.fireCd = 0.42;
            room.bullets.push({
              fromPlayer: true,
              x: t.x + Math.cos(t.angle) * 14,
              y: t.y + Math.sin(t.angle) * 14,
              vx: Math.cos(t.angle) * 560,
              vy: Math.sin(t.angle) * 560,
              radius: 5,
              color: '#22d3ee',
              glow: '#a5f3fc',
              damage: t.dmg,
              life: 0.9,
              trail: [{ x: t.x, y: t.y }],
              hitIds: new Set()
            });
          }
        }
        return t.life > 0;
      });
    }

    // Friendly Gravity Wells (gravity_well skill)
    if (state.wells && state.wells.length > 0) {
      state.wells = state.wells.filter((wl) => {
        wl.life -= dt;
        wl.tickCd -= dt;
        for (const e of room.enemies) {
          if (e.hp <= 0) continue;
          const d = dist(wl.x, wl.y, e.x, e.y);
          if (d < wl.radius) {
            if (!e.isBoss) {
              const pa = Math.atan2(wl.y - e.y, wl.x - e.x);
              e.x += Math.cos(pa) * 120 * dt;
              e.y += Math.sin(pa) * 120 * dt;
            }
            if (wl.tickCd <= 0) {
              damageEnemy(state, e, wl.dmg, { dot: true, ignoreShield: true });
            }
          }
        }
        if (wl.tickCd <= 0) wl.tickCd = 0.35;
        return wl.life > 0;
      });
    }

    // VFX decay (in-place compaction cuts GC churn during dense Endless Swarm waves)
    compactInPlace(state.particles, (pt) => {
      pt.x += pt.vx * rawDt; pt.y += pt.vy * rawDt;
      if (pt.kind === 'kill_shard') {
        pt.vx *= 0.9; pt.vy *= 0.9;
        pt.vz = (pt.vz || 0) - 520 * rawDt;
        pt.z = (pt.z || 0) + pt.vz * rawDt;
        if (pt.z < 0) { pt.z = 0; pt.vz = Math.abs(pt.vz) * 0.42; pt.vx *= 0.72; pt.vy *= 0.72; }
        pt.rot = (pt.rot || 0) + (pt.vrot || 0) * rawDt;
      } else {
        pt.vx *= 0.92; pt.vy *= 0.92;
      }
      pt.life -= rawDt;
      return pt.life > 0;
    });
    if (state.shells) {
      if (state.shells.length > MAX_SHELLS) state.shells.splice(0, state.shells.length - MAX_SHELLS);
      compactInPlace(state.shells, (sh) => {
        sh.life -= rawDt;
        sh.x += sh.vx * rawDt;
        sh.y += sh.vy * rawDt;
        sh.vz -= 420 * rawDt;
        sh.z += sh.vz * rawDt;
        if (sh.z <= 0) {
          sh.z = 0;
          sh.vz = -sh.vz * 0.42;
          sh.vx *= 0.65;
          sh.vy *= 0.65;
          sh.vrot *= 0.5;
        }
        sh.rot += sh.vrot * rawDt;
        return sh.life > 0;
      });
    }
    if (room.decals && room.decals.length > MAX_DECALS) {
      room.decals.splice(0, room.decals.length - MAX_DECALS);
    }
    if (state.isEndless && room.pickups && room.pickups.length > 90) {
      mergeExcessXpGems(room);
    }
    if (state.hitMarker) {
      state.hitMarker.timer -= rawDt;
      if (state.hitMarker.timer <= 0) state.hitMarker = null;
    }
    if (state.beams.length > MAX_BEAMS) state.beams.splice(0, state.beams.length - MAX_BEAMS);
    compactInPlace(state.beams, (b) => { b.life -= rawDt; return b.life > 0; });
    compactInPlace(state.slashes, (s) => { s.life -= rawDt; return s.life > 0; });
    if (state.rings.length > MAX_RINGS) state.rings.splice(0, state.rings.length - MAX_RINGS);
    compactInPlace(state.rings, (r) => { r.life -= rawDt; r.r += (r.maxR - r.r) * Math.min(1, rawDt * 12); return r.life > 0; });
    if (state.fx) {
      compactInPlace(state.fx, (fx) => { fx.life -= rawDt; return fx.life > 0; });
    }
    compactInPlace(state.floatingTexts, (f) => { f.y += f.vy * rawDt; f.life -= rawDt; return f.life > 0; });

    // Survivor.io Endless Swarm Wave Engine (bypasses room-node portals completely)
    if (state.isEndless && room.type === 'endless_arena') {
      updateEndlessSwarm(state, dt);
      return;
    }

    // Room clear check (supports multi-wave reinforcements, horde & generous relic rewards)
    if (!room.cleared && room.enemies.length === 0) {
      if ((room.wavesLeft || 0) > 0) {
        room.wavesLeft--;
        const waveNum = (room.type === 'horde' ? 3 : 2) - room.wavesLeft;
        spawnEnemiesForRoom(state, room, true);
        XLY.Audio.playBossRoar();
        addShake(state, 6);
        addFloat(state, C.CENTER_X, C.CENTER_Y - 60, `第 ${waveNum} 波敌潮来袭！`, '#fb923c', 20);
        return;
      }
      room.cleared = true;
      room.bullets = [];
      p.roomsClearedCount = (p.roomsClearedCount || 0) + 1;
      if (!p.roomHitTaken && (room.type === 'combat' || room.type === 'elite' || room.type === 'gauntlet' || room.type === 'horde')) {
        if (state.onBountyEvent) state.onBountyEvent('no_hit_room', 1);
      }
      if (state.onRoomCleared) state.onRoomCleared(room);
      XLY.Audio.playDoorOpen();
      addFloat(state, C.CENTER_X, C.CENTER_Y - 60, '房间已肃清！', '#34d399', 20);
      if (room.type === 'elite') {
        const er1 = XLY.Dungeon.pickRelicId(['epic', 'legendary'], p.relics, 3);
        const er2 = XLY.Dungeon.pickRelicId(['rare', 'epic', 'legendary'], p.relics.concat([er1]), 3);
        room.pedestals.push({ id: `elite_a_${Date.now()}`, kind: 'relic', itemId: er1, groupId: 'elite_choice', x: C.CENTER_X - 110, y: C.CENTER_Y, taken: false });
        room.pedestals.push({ id: `elite_b_${Date.now()}`, kind: 'relic', itemId: er2, groupId: 'elite_choice', x: C.CENTER_X + 110, y: C.CENTER_Y, taken: false });
      } else if (room.type === 'gauntlet') {
        const gr1 = XLY.Dungeon.pickRelicId(['epic', 'legendary'], p.relics, 3);
        const gr2 = XLY.Dungeon.pickRelicId(['rare', 'epic', 'legendary'], p.relics.concat([gr1]), 3);
        const gw = XLY.Dungeon.pickWeaponId((p.weapons || []).map((w) => w.id), true);
        room.pedestals.push({ id: `gaunt_ra_${Date.now()}`, kind: 'relic', itemId: gr1, groupId: 'gaunt_choice', x: C.CENTER_X - 140, y: C.CENTER_Y + 6, taken: false });
        room.pedestals.push({ id: `gaunt_rb_${Date.now()}`, kind: 'relic', itemId: gr2, groupId: 'gaunt_choice', x: C.CENTER_X, y: C.CENTER_Y + 6, taken: false });
        room.pedestals.push({ id: `gaunt_w_${Date.now()}`, kind: 'weapon', itemId: gw, x: C.CENTER_X + 140, y: C.CENTER_Y + 6, taken: false });
      } else if (room.type === 'horde') {
        const hr1 = XLY.Dungeon.pickRelicId(['rare', 'epic', 'legendary'], p.relics, 3);
        const hr2 = XLY.Dungeon.pickRelicId(['epic', 'legendary'], p.relics.concat([hr1]), 3);
        const hr3 = XLY.Dungeon.pickRelicId(['common', 'rare', 'epic'], p.relics.concat([hr1, hr2]), 2);
        room.pedestals.push({ id: `horde_a_${Date.now()}`, kind: 'relic', itemId: hr1, groupId: 'horde_choice', x: C.CENTER_X - 140, y: C.CENTER_Y + 6, taken: false });
        room.pedestals.push({ id: `horde_b_${Date.now()}`, kind: 'relic', itemId: hr2, groupId: 'horde_choice', x: C.CENTER_X, y: C.CENTER_Y + 6, taken: false });
        room.pedestals.push({ id: `horde_bonus_${Date.now()}`, kind: 'relic', itemId: hr3, x: C.CENTER_X + 140, y: C.CENTER_Y + 6, taken: false });
        for (let i = 0; i < 8; i++) {
          room.pickups.push({ id: `hc_${i}_${Math.random()}`, kind: 'coin', x: C.CENTER_X + (Math.random() - 0.5) * 140, y: C.CENTER_Y + 55 + (Math.random() - 0.5) * 40, value: 3 });
        }
        for (let i = 0; i < 4; i++) {
          room.pickups.push({ id: `hs_${i}_${Math.random()}`, kind: 'shard', x: C.CENTER_X + (Math.random() - 0.5) * 120, y: C.CENTER_Y + 75, value: 3 });
        }
      } else if (room.type === 'combat') {
        const luckChance = p.stats.bonusRelicLuck ? 0.65 : 0.32;
        if (room.hasExit || room.roomTag === 'bounty' || room.roomTag === 'swarm' || Math.random() < luckChance) {
          const cr = XLY.Dungeon.pickRelicId(['common', 'rare', 'epic'], p.relics, p.stats.bonusRelicLuck ? 3 : 1);
          room.pedestals.push({ id: `combat_rel_${Date.now()}`, kind: 'relic', itemId: cr, x: C.CENTER_X, y: C.CENTER_Y + 12, taken: false });
          if (p.stats.bonusRelicLuck) {
            room.pickups.push({ id: `luck_h_${Math.random()}`, kind: Math.random() < 0.5 ? 'shield' : 'heart', x: C.CENTER_X + 46, y: C.CENTER_Y + 28 });
          }
        }
      }
      if (room.roomTag === 'swarm' || (state.floor && state.floor.mutator === 'twin_surge')) {
        room.pickups.push({ id: `sw_s1_${Math.random()}`, kind: 'shard', x: C.CENTER_X - 24, y: C.CENTER_Y + 34, value: 3 });
        room.pickups.push({ id: `sw_s2_${Math.random()}`, kind: 'shard', x: C.CENTER_X + 24, y: C.CENTER_Y + 34, value: 3 });
      }
      if (room.hasExit) {
        room.portal = {
          x: C.CENTER_X,
          y: C.CENTER_Y - 104,
          isBossVictory: room.type === 'boss' && !state.isEndless,
          isEndlessNext: Boolean(state.isEndless),
          endlessNextFloor: state.isEndless ? ((state.endlessFloor || 1) + 1) : 0,
          active: true
        };
      }
      if (p.stats.roomEntropy > 0) {
        gainEntropy(state, p.stats.roomEntropy);
      }
      if (state.onAutoSave) state.onAutoSave();
    }
  }

  // ==================== Survivor.io (弹壳特攻队) Endless Swarm Engine ====================
  function initEndlessState(waveNum) {
    const w = Math.max(1, Math.floor(Number(waveNum) || 1));
    const cfg = XLY.Dungeon && XLY.Dungeon.getEndlessWaveConfig ? XLY.Dungeon.getEndlessWaveConfig(w) : {
      wave: w, targetSpawns: 14 + w * 5, biomeCycleIdx: Math.floor((w - 1) / 5)
    };
    return {
      wave: w,
      spawnAccum: 0.2,
      enemiesSpawnedInWave: 0,
      waveTargetSpawns: cfg.targetSpawns,
      surgeTriggered: false,
      bossSpawned: false,
      bossActive: false,
      intermissionTimer: 0,
      totalTime: 0,
      xp: 0,
      xpToNext: 22,
      level: 1,
      pendingLevelUps: 0,
      waveKills: 0,
      biomeCycleIdx: cfg.biomeCycleIdx || 0
    };
  }

  function spawnEndlessEnemy(state, opts) {
    const o = opts || {};
    const room = state.currentRoom;
    const p = state.player;
    const ew = state.endless;
    if (!room || !p || !ew) return null;
    const cfg = XLY.Dungeon.getEndlessWaveConfig(ew.wave);
    const biome = XLY.BIOMES[state.floor.biomeId] || XLY.BIOMES.vault;
    const diff = C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
    const heat = Math.max(0, Math.min(10, Number(state.heatLevel) || 0));
    const heatHpMult = 1 + heat * 0.12;
    const heatSpdMult = 1 + heat * 0.03;

    const isElite = Boolean(o.forceElite) || Math.random() < cfg.eliteChance;
    const pool = isElite ? biome.elitePool : biome.enemyPool;
    const eid = pool[Math.floor(Math.random() * pool.length)];
    const def = XLY.ENEMIES[eid];
    if (!def) return null;

    let sx = o.x;
    let sy = o.y;
    if (sx === undefined || sy === undefined) {
      // Spawn cleanly along arena perimeter away from hero
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) { sx = C.ROOM_MIN_X + 60 + Math.random() * (C.ROOM_MAX_X - C.ROOM_MIN_X - 120); sy = C.ROOM_MIN_Y + 34; }
      else if (edge === 1) { sx = C.ROOM_MIN_X + 60 + Math.random() * (C.ROOM_MAX_X - C.ROOM_MIN_X - 120); sy = C.ROOM_MAX_Y - 34; }
      else if (edge === 2) { sx = C.ROOM_MIN_X + 34; sy = C.ROOM_MIN_Y + 60 + Math.random() * (C.ROOM_MAX_Y - C.ROOM_MIN_Y - 120); }
      else { sx = C.ROOM_MAX_X - 34; sy = C.ROOM_MIN_Y + 60 + Math.random() * (C.ROOM_MAX_Y - C.ROOM_MIN_Y - 120); }
    }
    sx = clamp(sx, C.ROOM_MIN_X + 28, C.ROOM_MAX_X - 28);
    sy = clamp(sy, C.ROOM_MIN_Y + 28, C.ROOM_MAX_Y - 28);

    const maxHp = Math.round(def.hp * cfg.hpMult * diff.hpMult * heatHpMult * (isElite ? 2.0 : 1));
    const spd = def.speed * cfg.speedMult * diff.speedMult * heatSpdMult * (isElite ? 1.08 : 1) * (o.fast ? 1.15 : 1);
    const enemy = {
      id: `ew_${ew.wave}_${ew.enemiesSpawnedInWave}_${Math.floor(Math.random() * 9999)}`,
      defId: eid,
      name: def.name,
      x: sx, y: sy, vx: 0, vy: 0,
      radius: isElite ? def.radius * 1.18 : def.radius,
      speed: spd,
      hp: maxHp, maxHp,
      damage: def.damage,
      score: def.score,
      coinDrop: def.coinDrop,
      ai: def.ai,
      color: def.color,
      accent: isElite ? '#fbbf24' : def.accent,
      visualType: def.visualType,
      flying: Boolean(def.flying),
      shielded: Boolean(def.shielded),
      isElite,
      facing: 0,
      aiTimer: (0.65 + Math.random() * 1.0) * (diff.skillCdMult || 1),
      biome: def.biome || state.floor.biomeId,
      skillCd: (2.2 + Math.random() * 1.8) * (diff.skillCdMult || 1),
      skillCastFlash: 0,
      buffTimer: 0,
      dashTimer: 0, dashVx: 0, dashVy: 0,
      hitFlash: 0, poisonTimer: 0,
      frostTimer: p.stats.entrySlow || 0,
      spawnTimer: 0.34,
      seed: Math.random() * 100
    };
    room.enemies.push(enemy);
    if (state.rings) state.rings.push({ x: sx, y: sy, r: 8, maxR: 42, color: isElite ? '#fbbf24' : '#fb7185', life: 0.32 });
    if (XLY.Save && XLY.Save.recordCodex) XLY.Save.recordCodex('enemies', eid, 0);
    return enemy;
  }

  function spawnEndlessBoss(state) {
    const room = state.currentRoom;
    const ew = state.endless;
    if (!room || !ew) return null;
    const cfg = XLY.Dungeon.getEndlessWaveConfig(ew.wave);
    const biome = XLY.BIOMES[state.floor.biomeId] || XLY.BIOMES.vault;
    const def = XLY.BOSSES[biome.bossId];
    if (!def) return null;
    const diff = C.DIFFICULTIES[state.difficulty] || C.DIFFICULTIES.normal;
    const heat = Math.max(0, Math.min(10, Number(state.heatLevel) || 0));
    const maxHp = Math.round(def.hp * 1.25 * cfg.hpMult * diff.hpMult * (1 + heat * 0.12));
    const boss = {
      id: `ew_boss_${ew.wave}_${def.id}`,
      isBoss: true,
      bossId: def.id,
      name: `狂潮·${def.name}`,
      subtitle: `第 ${ew.wave} 波突袭领主`,
      x: C.CENTER_X,
      y: C.ROOM_MIN_Y + 95,
      vx: 0, vy: 0,
      radius: def.radius,
      speed: def.speed * cfg.speedMult * diff.speedMult * (1 + heat * 0.03),
      hp: maxHp, maxHp,
      damage: def.damage,
      color: def.color,
      accent: def.accent,
      patterns: def.patterns,
      shardReward: def.shardReward,
      phase: 1,
      patternTimer: 1.25,
      patternIdx: 0,
      hitFlash: 0,
      poisonTimer: 0,
      frostTimer: state.player.stats.entrySlow || 0,
      spawnTimer: 0.5,
      seed: Math.random() * 100
    };
    room.enemies.push(boss);
    ew.bossSpawned = true;
    ew.bossActive = true;
    if (XLY.Save && XLY.Save.recordCodex) XLY.Save.recordCodex('bosses', def.id, 0);
    if (XLY.Audio && XLY.Audio.playBossRoar) XLY.Audio.playBossRoar();
    addShake(state, 10);
    addFloat(state, C.CENTER_X, C.CENTER_Y - 78, `⚠ 第 ${ew.wave} 波领主降临：${def.name}！`, '#ef4444', 20);
    return boss;
  }

  function updateEndlessSwarm(state, dt) {
    const ew = state.endless;
    const room = state.currentRoom;
    const p = state.player;
    if (!ew || !room || !p) return;

    ew.totalTime = (ew.totalTime || 0) + dt;
    state.endlessFloor = ew.wave;

    // 1) Wave Intermission → Launch Next Wave seamlessly in the same arena!
    if (ew.intermissionTimer > 0) {
      ew.intermissionTimer = Math.max(0, ew.intermissionTimer - dt);
      if (ew.intermissionTimer <= 0) {
        ew.wave += 1;
        state.endlessFloor = ew.wave;
        const cfg = XLY.Dungeon.getEndlessWaveConfig(ew.wave);
        ew.waveTargetSpawns = cfg.targetSpawns;
        ew.enemiesSpawnedInWave = 0;
        ew.spawnAccum = 0.15;
        ew.surgeTriggered = false;
        ew.bossSpawned = false;
        ew.bossActive = false;
        ew.waveKills = 0;
        // Seamless biome shift every 5 waves!
        if (cfg.biomeCycleIdx !== ew.biomeCycleIdx) {
          ew.biomeCycleIdx = cfg.biomeCycleIdx;
          state.floor.biomeId = cfg.biomeId;
          state.biomeId = cfg.biomeId;
          if (XLY.City) state.weather = XLY.City.pickWeatherForBiome(cfg.biomeId);
          if (XLY.Audio && XLY.Audio.startBgm) XLY.Audio.startBgm(cfg.biomeId, 'explore');
        }
        if (XLY.Save && XLY.Save.recordEndlessProgress) {
          XLY.Save.recordEndlessProgress(ew.wave, state.kills || 0, p.characterId);
        }
        if (state.onCheckAchievements) state.onCheckAchievements();
        if (state.onAutoSave) state.onAutoSave();
        const b = XLY.BIOMES[state.floor.biomeId] || XLY.BIOMES.vault;
        if (state.onBanner) {
          state.onBanner(
            `WAVE ${ew.wave}`,
            `♾ 第 ${ew.wave} 波狂潮来袭 · ${b.name}`,
            cfg.isBossWave ? '【领主突袭波】击败敌潮与强化领主！' : `本波目标 ${cfg.targetSpawns} 敌 · 敌血 ×${cfg.hpMult.toFixed(1)}`,
            cfg.isBossWave ? 'cursed' : 'epic'
          );
        }
        addFloat(state, C.CENTER_X, C.CENTER_Y - 72, `♾ 第 ${ew.wave} 波开始！`, cfg.isBossWave ? '#ef4444' : '#fde047', 22);
      }
      return;
    }

    const cfg = XLY.Dungeon.getEndlessWaveConfig(ew.wave);

    // 2) Continuous perimeter wave stream (accelerates 2.2x when arena looks sparse)
    if (ew.enemiesSpawnedInWave < cfg.targetSpawns && room.enemies.length < cfg.maxConcurrent) {
      const accel = room.enemies.length <= 2 ? 2.2 : 1.0;
      ew.spawnAccum -= dt * accel;
      if (ew.spawnAccum <= 0) {
        ew.spawnAccum = cfg.spawnInterval;
        const burst = ew.wave >= 4 ? (room.enemies.length <= 4 ? 2 : 1) : 1;
        for (let i = 0; i < burst && ew.enemiesSpawnedInWave < cfg.targetSpawns; i++) {
          spawnEndlessEnemy(state);
          ew.enemiesSpawnedInWave++;
        }
      }
    }

    // 3) Mid-wave circular encirclement surge!
    if (!ew.surgeTriggered && ew.enemiesSpawnedInWave >= Math.floor(cfg.targetSpawns * 0.5)) {
      ew.surgeTriggered = true;
      const sc = cfg.surgeCount;
      for (let i = 0; i < sc; i++) {
        const a = (Math.PI * 2 / sc) * i;
        spawnEndlessEnemy(state, {
          x: p.x + Math.cos(a) * 245,
          y: p.y + Math.sin(a) * 245,
          fast: true,
          forceElite: i === 0 && ew.wave >= 2
        });
      }
      addShake(state, 7);
      if (XLY.Audio && XLY.Audio.playBossRoar) XLY.Audio.playBossRoar();
      addFloat(state, p.x, p.y - 68, '⚠ 狂潮突袭！敌群合围！', '#fb923c', 20);
    }

    // 4) Boss storm-in on every 3rd wave
    if (cfg.isBossWave && !ew.bossSpawned && ew.enemiesSpawnedInWave >= Math.floor(cfg.targetSpawns * 0.3)) {
      spawnEndlessBoss(state);
    }

    // 5) Wave clear detection → Reward & 2.4s breather before next wave
    const bossDone = !cfg.isBossWave || ew.bossSpawned;
    if (ew.enemiesSpawnedInWave >= cfg.targetSpawns && bossDone && room.enemies.length === 0) {
      const shardBonus = 10 + ew.wave * 5;
      p.runShards += shardBonus;
      if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 2);
      else p.shield = Math.min(16, (p.shield || 0) + 2);
      if (XLY.City && XLY.Save && XLY.Save.data) {
        XLY.City.addResources(XLY.Save.data, { wood: 4 + ew.wave, alloy: 3 + Math.floor(ew.wave * 0.8), crystal: Math.ceil(ew.wave * 0.5) });
      }
      ew.intermissionTimer = 2.4;
      if (XLY.Audio && XLY.Audio.playVictoryFanfare) XLY.Audio.playVictoryFanfare();
      addFloat(state, C.CENTER_X, C.CENTER_Y - 64, `✓ 第 ${ew.wave} 波击退！+${shardBonus}碎片 · 下一波即将来袭`, '#6ee7b7', 18);
    }
  }

  const Combat = {
    createPlayer,
    recomputeStats,
    grantRelic,
    grantWeapon,
    spawnEnemiesForRoom,
    initEndlessState,
    spawnEndlessEnemy,
    spawnEndlessBoss,
    updateEndlessSwarm,
    castBiomeSkill,
    triggerCharacterDefeatFx,
    CHARACTER_DEFEAT_THEMES,
    damagePlayer,
    damageEnemy,
    switchWeapon,
    triggerExplosion,
    triggerSlash,
    triggerSecretSkill,
    triggerDodge,
    triggerOverdrive,
    triggerBomb,
    hasLineOfSight,
    smoothAngleToward,
    findAutoAimAngle,
    findNearestInteractable,
    activateProp,
    interactNearest,
    updateCombat,
    addFloat,
    spawnBurst,
    addShake,
    mergeExcessXpGems,
    MAX_PARTICLES,
    MAX_FLOATING_TEXTS,
    MAX_PLAYER_BULLETS,
    MAX_RINGS,
    MAX_BEAMS,
    MAX_FX
  };

  XLY.Combat = Combat;
})(globalThis);
