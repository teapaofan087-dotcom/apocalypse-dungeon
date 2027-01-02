(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});
  const C = XLY.CONST;

  const state = {
    mode: 'intro', // intro | title | sanctuary | chapters | route | playing | pause | end | help
    prevMode: 'title',
    isTouchMode: false,
    introTime: 0,
    introRumblePlayed: false,
    introSlashPlayed: false,
    tutorial: {
      active: false,
      step: 0,
      movedDist: 0,
      lastX: 0,
      lastY: 0,
      startShots: 0,
      didDodge: false,
      didSwap: false,
      didSlash: false,
      startWeaponIdx: 0,
      volleyTimer: 0,
      ascended: false,
      ascendShots: 0
    },
    biomeId: 'vault',
    difficulty: XLY.Save.data.settings.difficulty || 'normal',
    heatLevel: XLY.Save.data.heatLevel || 0,
    isDaily: false,
    dailyDateKey: null,
    dailySeed: null,
    dailyMutator: null,
    route: null,
    floor: null,
    currentRoom: null,
    player: null,
    kills: 0,
    time: 0,
    shake: 0,
    hitstop: 0,
    slowMoTimer: 0,
    transitionCooldown: 0,
    particles: [],
    shells: [],
    hitMarker: null,
    lockedEnemyId: null,
    beams: [],
    slashes: [],
    rings: [],
    fx: [],
    defeatFx: null,
    bombs: [],
    hazards: [],
    telegraphs: [],
    turrets: [],
    wells: [],
    floatingTexts: [],
    mouse: { x: C.CENTER_X, y: C.CENTER_Y },
    mouseIdleTimer: 0,
    input: { left: false, right: false, up: false, down: false, arrowUp: false, arrowDown: false, arrowLeft: false, arrowRight: false, moveX: 0, moveY: 0, firing: false, touchFiring: false, manualAim: false },
    onBanner: (rLabel, title, sub, rarity) => XLY.UI.showPickupBanner(rLabel, title, sub, rarity),
    onGameOver: () => startDefeatSequence(),
    onEnterPortal: (portal) => handleEnterPortal(portal),
    onAutoSave: () => {
      if (state.mode === 'playing' || state.mode === 'route') XLY.Save.saveActiveRun(state);
    },
    onBossPhase2: () => {
      XLY.Audio.startBgm(state.biomeId, 'boss_p2');
    },
    onHubInteract: (ped) => handleHubInteract(ped),
    onCitizenInteract: (surv) => openCitizenDialogue(surv),
    onEndlessLevelUp: (isBossBonus) => openEndlessUpgradeDraft(isBossBonus),
    onCheckAchievements: () => checkAchievements(),
    onRoomCleared: (room) => handleRoomCleared(room),
    onBountyEvent: (type, val) => handleBountyEvent(type, val),
    weather: null,
    floorBounty: null,
    runCityLoot: { wood: 0, alloy: 0, crystal: 0 },
    boonChoices: [],
    boonRerollsLeft: 1,
    bossKillCam: null,
    fishCursorPos: 50,
    fishCursorDir: 1,
    seenRunEvents: [],
    hubZoneKey: 'hub',
    fishing: null,
    cooking: null,
    kitchenPrep: { mealId: null, spiced: false },
    fishingBaitLeft: 0,
    lootOrbs: [],
    worldAnims: [],
    zoneTransition: null,
    wadAnchor: null,
    endless: null,
    mp: null
  };

  const RANDOM_NAMES = ['星火', '夜枭', '赤鸦', '霜刃', '灰狼', '铁心', '零号', '逆光', '烬影', '孤辰'];
  let hubArmoryCursor = 0;
  let progReturnTarget = 'hub';
  let controlsReturnTarget = 'title';
  let activeControlsTab = 'touch';
  let capturingKeyAction = null;
  let layoutReturnMode = 'title';
  let profileReturnTarget = 'hub';
  let cityReturnTarget = 'hub';

  function ensureFeatureUnlocked(featureId) {
    if (!XLY.Progression || !XLY.Progression.getHubFeatureUnlockState) return true;
    const st = XLY.Progression.getHubFeatureUnlockState(featureId, XLY.Save && XLY.Save.data);
    if (!st || st.unlocked) return true;
    if (XLY.Audio && XLY.Audio.playUiClick) XLY.Audio.playUiClick();
    if (state.player && XLY.Combat && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, state.player.x, state.player.y - 36, `🔒 ${st.name}未解锁`, '#fb7185', 14);
    }
    if (XLY.UI && XLY.UI.showPickupBanner) {
      XLY.UI.showPickupBanner('FEATURE LOCKED', `🔒 ${st.name}未解锁`, st.hint, 'cursed');
    }
    return false;
  }

  function openLeisureModal(tab) {
    if (!ensureFeatureUnlocked(tab === 'cook' ? 'kitchen' : 'fishing')) return;
    if (tab && XLY.UI.setLeisureTab) XLY.UI.setLeisureTab(tab);
    if (XLY.Hub) XLY.Hub.cancelActiveActivity(state);
    if (XLY.UI.closeWorldActionDock) XLY.UI.closeWorldActionDock();
    state.mode = 'leisure';
    state.fishCursorPos = 20;
    state.fishCursorDir = 1;
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    XLY.UI.renderLeisureModal({
      onReel: () => reelFishNow(),
      onChanged: () => {
        if (state.player && XLY.Combat) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
      }
    });
    XLY.UI.showScreen('screen-leisure');
  }

  function reelFishNow() {
    if (!XLY.Indie) return;
    const pos = state.fishCursorPos || 50;
    const quality = (pos >= 44 && pos <= 56) ? 'perfect' : ((pos >= 30 && pos <= 70) ? 'good' : 'miss');
    const r = XLY.Indie.resolveFishCatch(XLY.Save.data, quality);
    const m = XLY.UI.$('leisure-msg');
    if (r.ok) {
      if (XLY.Audio) {
        if (quality === 'perfect') XLY.Audio.playPowerAscend(3);
        else XLY.Audio.playRelic();
      }
      const qTag = quality === 'perfect' ? '🌟 完美提竿！' : '✨ 成功上钩！';
      if (m) {
        m.style.color = quality === 'perfect' ? '#fde047' : '#6ee7b7';
        m.textContent = `${qTag} 钓起【${r.fish.icon} ${r.fish.name}】，鲜鱼食材 +${r.ingredientsGain}！`;
      }
    } else {
      if (XLY.Audio) XLY.Audio.playUiClick();
      if (m) {
        m.style.color = '#fb7185';
        m.textContent = r.message;
      }
    }
    XLY.UI.renderLeisureModal({
      onReel: () => reelFishNow(),
      onChanged: () => {
        if (state.player && XLY.Combat) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
      }
    });
  }

  function openNarrativeEvent() {
    if (!XLY.Indie || !state.player) return;
    const ev = XLY.Indie.pickRandomEvent(state.seenRunEvents);
    if (!ev) return;
    state.seenRunEvents.push(ev.id);
    state.mode = 'event';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    XLY.UI.renderEventModal(ev, (choice) => {
      if (XLY.Audio) XLY.Audio.playRelic();
      const txt = choice.run(state);
      const ind = XLY.Indie.ensureIndie(XLY.Save.data);
      ind.eventsResolved = (ind.eventsResolved || 0) + 1;
      XLY.Save.persist(XLY.Save.data);
      XLY.UI.updateHud(state);
      return txt;
    });
    XLY.UI.showScreen('screen-event');
  }

  let bagReturnMode = 'hub';
  let armoryReturnMode = 'hub';
  let mpReturnMode = 'title';
  let mpLobbyMode = 'coop';
  let lastMpConfig = null;
  let mpUnsubscribe = null;

  function cleanupMultiplayer(shouldDisconnect) {
    if (state.mp) {
      state.mp.active = false;
      state.mp = null;
    }
    if (shouldDisconnect && XLY.Multiplayer && XLY.Multiplayer.disconnect) {
      XLY.Multiplayer.disconnect();
    }
  }

  function setMpMsg(text, isOk) {
    const el = XLY.UI && XLY.UI.$ ? XLY.UI.$('mp-msg') : null;
    if (!el) return;
    el.style.color = isOk ? '#6ee7b7' : '#fb7185';
    el.textContent = text || '';
  }

  function openMpModal(returnMode) {
    mpReturnMode = returnMode || (state.mode === 'hub' ? 'hub' : 'title');
    state.mode = 'mp_lobby';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    setMpMsg('', true);
    if (XLY.UI.setMpLobbyMode) XLY.UI.setMpLobbyMode(mpLobbyMode);
    if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
    if (XLY.Multiplayer && XLY.Multiplayer.probeRelay) {
      XLY.Multiplayer.probeRelay().then(() => {
        if (state.mode === 'mp_lobby' && XLY.UI.renderMpLobby) {
          XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
        }
      }).catch(() => {});
    }
    XLY.UI.showScreen('screen-mp');
  }

  function closeMpModal() {
    if (XLY.Audio) XLY.Audio.playUiClick();
    if (mpReturnMode === 'hub') {
      enterHub({ preservePos: true, silent: true });
    } else {
      state.mode = 'title';
      XLY.UI.renderTitleResume();
      XLY.UI.showScreen('screen-title');
    }
  }

  function collapseHubDropdown() {
    if (typeof document === 'undefined') return;
    const wrap = document.querySelector('#hub-bar .hub-bar-btns');
    const tBtn = document.getElementById('btn-hub-menu-toggle');
    if (wrap) wrap.classList.add('collapsed');
    if (tBtn) tBtn.textContent = '快捷 ▾';
  }

  function startMultiplayerMatch(modeRaw, opts) {
    if (!XLY.Multiplayer) return false;
    const o = opts || {};
    if (o.fromRemoteStart && state.mode === 'playing' && state.mp && state.mp.active && !state.mp.isBot) {
      return true;
    }
    collapseHubDropdown();
    hideTutorialBox();
    const mode = modeRaw === 'pvp' ? 'pvp' : 'coop';
    const selEl = XLY.UI && XLY.UI.$ ? XLY.UI.$('mp-biome-select') : null;
    let biomeId = o.biomeId || (selEl && selEl.value) || 'vault';
    if (!XLY.BIOMES || !XLY.BIOMES[biomeId]) biomeId = 'vault';

    const sess = XLY.Multiplayer.getSession ? XLY.Multiplayer.getSession() : { connected: false };
    const useBot = Boolean(o.useBot || (!sess.connected && !o.fromRemoteStart));
    if (useBot) {
      XLY.Multiplayer.startBotSession(mode, { biomeId, botCharId: o.botCharId, botWeaponId: o.botWeaponId });
    }
    lastMpConfig = { mode, biomeId, useBot };

    const onMatchEnd = (res) => {
      const r = res || {};
      const shards = r.rewardShards !== undefined ? Number(r.rewardShards) : Number(r.shards || 0);
      const alreadyCredited = Boolean(state.mp && state.mp._shardsCredited);
      if (!alreadyCredited && shards > 0 && XLY.Save && XLY.Save.data) {
        XLY.Save.data.shards = (Number(XLY.Save.data.shards) || 0) + shards;
        if (state.player) state.player.runShards = (state.player.runShards || 0) + shards;
      }
      if (XLY.Save && XLY.Save.persist) XLY.Save.persist(XLY.Save.data);
      checkAchievements();
      state.mode = 'end';
      clearInputs();
      if (XLY.Touch) XLY.Touch.resetInputs(state);
      cleanupMultiplayer(false);
      if (XLY.UI && XLY.UI.renderEnd) {
        XLY.UI.renderEnd(Boolean(r.victory), state, null, { mpResult: r });
      }
      if (XLY.UI && XLY.UI.showScreen) XLY.UI.showScreen('screen-end');
    };

    if (mode === 'coop') {
      if (!o.fromRemoteStart && XLY.Progression && XLY.Progression.getChapterUnlockState && !XLY.Progression.getChapterUnlockState(biomeId, XLY.Save.data).unlocked) {
        biomeId = 'vault';
      }
      startChapter(biomeId, { bypassUnlock: Boolean(o.fromRemoteStart) });
      XLY.Multiplayer.initMatch(state, 'coop', { biomeId, isBot: useBot, fromRemoteStart: Boolean(o.fromRemoteStart), onMatchEnd });
      if (XLY.UI && XLY.UI.showPickupBanner) {
        XLY.UI.showPickupBanner('CO-OP EXPEDITION', `🤝 多人联机刷关 · ${XLY.BIOMES[biomeId].name}`, '敌血 1.55x · 倒地靠近 2.2s 可互救！', 'epic');
      }
      return true;
    }

    // PvP BO3 Arena Match
    setHubMode(false);
    clearTempEffects();
    state.biomeId = biomeId;
    state.isDaily = false;
    state.isEndless = false;
    state.endlessFloor = 0;
    state.endless = null;
    state.route = null;
    state.kills = 0;
    state.difficulty = XLY.Save.data.settings.difficulty || 'normal';
    state.player = XLY.Combat.createPlayer(XLY.Save.data, state.difficulty);
    const arena = XLY.Multiplayer.createPvpArenaRoom(biomeId);
    state.floor = {
      biomeId,
      nodeType: 'pvp_arena',
      depth: 0,
      mutator: null,
      isPvp: true,
      rooms: { arena },
      currentKey: 'arena',
      exitRoomKey: 'arena'
    };
    state.currentRoom = arena;
    state.mode = 'playing';
    XLY.Multiplayer.initMatch(state, 'pvp', { biomeId, isBot: useBot, setupRoom: false, fromRemoteStart: Boolean(o.fromRemoteStart), onMatchEnd });
    if (XLY.Audio) XLY.Audio.startBgm(biomeId, 'boss');
    if (XLY.UI && XLY.UI.showScreen) XLY.UI.showScreen(null);
    if (XLY.UI && XLY.UI.updateHud) XLY.UI.updateHud(state);
    if (miniCtx && XLY.Renderer && XLY.Renderer.renderMinimap) {
      XLY.Renderer.renderMinimap(miniCtx, state.floor, state.floor.currentKey, state.floor.mutator, state);
    }
    if (XLY.UI && XLY.UI.showPickupBanner) {
      XLY.UI.showPickupBanner('PVP DUEL BO3', `⚔ 联机对战竞技场 · ${XLY.BIOMES[biomeId].name}`, '三局两胜 · 中央每 9s 刷新补给 · 28s 启动深渊缩圈！', 'legendary');
    }
    return true;
  }

  function openArmoryModal(returnMode) {
    collapseHubDropdown();
    const resolvedMode = returnMode || (state.mode === 'pause' ? 'pause' : (state.mode === 'title' ? 'title' : (state.mode === 'sanctuary' ? 'sanctuary' : 'hub')));
    if (resolvedMode !== 'pause' && !ensureFeatureUnlocked('armory')) return;
    armoryReturnMode = resolvedMode;
    if (armoryReturnMode === 'hub' && state.player && state.player.weapons && state.player.weapons[state.player.activeWeaponIdx] && XLY.UI.setSelectedArmoryWeapon) {
      const curW = state.player.weapons[state.player.activeWeaponIdx];
      const baseId = (XLY.WeaponUpgrade && XLY.WeaponUpgrade.getBaseWeaponId) ? XLY.WeaponUpgrade.getBaseWeaponId(curW) : curW.id;
      XLY.UI.setSelectedArmoryWeapon(baseId);
    }
    state.mode = 'armory';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    if (XLY.UI.renderArmoryModal) {
      XLY.UI.renderArmoryModal(state, {
        inRun: armoryReturnMode === 'pause',
        onChanged: () => {
          if (state.player && XLY.Combat) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
          XLY.UI.updateHud(state);
        },
        onEquipHub: (wid) => {
          const w = XLY.WEAPONS[wid];
          if (!w || !state.player) return;
          state.player.weapons[state.player.activeWeaponIdx] = (XLY.WeaponUpgrade && XLY.WeaponUpgrade.cloneWeapon) ? XLY.WeaponUpgrade.cloneWeapon(w, 0) : { ...w, runRefine: 0 };
          if (XLY.Hub && XLY.Hub.spawnInteractFx) XLY.Hub.spawnInteractFx(state, state.player.x, state.player.y, w.color || '#38bdf8');
          XLY.Audio.playRelic();
          XLY.UI.updateHud(state);
        }
      });
    }
    XLY.UI.showScreen('screen-armory');
  }

  function closeArmoryModal() {
    if (XLY.Audio) XLY.Audio.playUiClick();
    if (armoryReturnMode === 'pause') {
      state.mode = 'pause';
      XLY.UI.renderPause(state);
      XLY.UI.showScreen('screen-pause');
    } else if (armoryReturnMode === 'title') {
      state.mode = 'title';
      XLY.UI.renderTitleResume();
      XLY.UI.showScreen('screen-title');
    } else if (armoryReturnMode === 'sanctuary') {
      state.mode = 'sanctuary';
      XLY.UI.renderSanctuary(() => startChapter('vault'));
      XLY.UI.showScreen('screen-sanctuary');
    } else {
      enterHub({ preservePos: true, silent: true });
    }
  }

  function openBagModal(returnMode) {
    bagReturnMode = returnMode || (state.mode === 'playing' || state.mode === 'title' ? state.mode : 'hub');
    state.mode = 'bag';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    XLY.UI.renderBagModal(state);
    XLY.UI.showScreen('screen-bag');
  }

  function closeBagModal() {
    if (XLY.Audio) XLY.Audio.playUiClick();
    if (bagReturnMode === 'playing') {
      state.mode = 'playing';
      XLY.UI.showScreen(null);
    } else if (bagReturnMode === 'title') {
      state.mode = 'title';
      XLY.UI.renderTitleResume();
      XLY.UI.showScreen('screen-title');
    } else {
      enterHub();
    }
  }

  function openCityModal(returnTarget) {
    if (!ensureFeatureUnlocked('citadel')) return;
    cityReturnTarget = returnTarget || 'hub';
    state.mode = 'city';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    XLY.UI.renderCityModal({
      onChanged: () => {
        if (state.player && XLY.Combat) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
      }
    });
    XLY.UI.showScreen('screen-city');
  }

  function initRunCitadelSystems(biomeId) {
    const save = XLY.Save.data;
    state.runCityLoot = { wood: 0, alloy: 0, crystal: 0 };
    if (XLY.City) {
      const bon = XLY.City.getCitadelBonuses(save);
      state.boonRerollsLeft = bon.boonRerolls || 1;
      state.weather = XLY.City.pickWeatherForBiome(biomeId);
      state.floorBounty = XLY.City.rollFloorBounty();
      const city = XLY.City.ensureCity(save);
      if (city.activeRitual) {
        const rName = city.activeRitual.name;
        city.activeRitual = null;
        XLY.Save.persist(save);
        if (XLY.UI && XLY.UI.showPickupBanner) {
          XLY.UI.showPickupBanner('CITADEL RITUAL', `仪式生效：${rName}`, '聚落信念化为本局强力赐福！', 'legendary');
        }
      }
    }
    state.seenRunEvents = [];
    if (XLY.Indie) {
      const ind = XLY.Indie.ensureIndie(save);
      if (ind.activeMeal) {
        const mName = ind.activeMeal.name;
        ind.activeMeal = null;
        XLY.Save.persist(save);
        if (XLY.UI && XLY.UI.showPickupBanner) {
          XLY.UI.showPickupBanner('FEAST BUFF', `料理生效：${mName}`, '美味料理转化为强力出征增益！', 'epic');
        }
      }
    }
  }

  function handleBountyEvent(type, val) {
    const bt = state.floorBounty;
    if (!bt || bt.completed || bt.id !== type) return;
    if (type === 'combo_6') bt.progress = Math.max(bt.progress, Number(val) || 0);
    else bt.progress += (Number(val) || 1);
    if (bt.progress >= bt.target) {
      bt.completed = true;
      const rw = bt.reward || { shards: 15, wood: 12, alloy: 8, crystal: 3 };
      if (state.player) state.player.runShards = (state.player.runShards || 0) + (rw.shards || 0);
      if (XLY.City && XLY.Save && XLY.Save.data) {
        XLY.City.addResources(XLY.Save.data, rw);
      }
      state.runCityLoot.wood += rw.wood || 0;
      state.runCityLoot.alloy += rw.alloy || 0;
      state.runCityLoot.crystal += rw.crystal || 0;
      if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(2);
      if (XLY.UI && XLY.UI.showPickupBanner) {
        XLY.UI.showPickupBanner('BOUNTY CLEAR', `🎯 悬赏完成：${bt.title}`, `获赠 ✦${rw.shards} 碎片 + 🪵${rw.wood} 🔩${rw.alloy} ⚡${rw.crystal}！`, 'legendary');
      }
    }
  }

  function openEndlessUpgradeDraft(isBossBonus) {
    if (!state.isEndless || !state.player || !XLY.Dungeon || !XLY.Dungeon.rollEndlessUpgradeChoices) return;
    if (state.mode === 'boon') return;
    const choices = XLY.Dungeon.rollEndlessUpgradeChoices(state.player, XLY.Save.data, 3);
    state.boonChoices = choices;
    state.mode = 'boon';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    const lv = (state.endless && state.endless.level) || 1;
    const wv = (state.endless && state.endless.wave) || 1;
    XLY.UI.renderBoonModal(choices, state.boonRerollsLeft, {
      titleText: isBossBonus ? `👑 领主讨伐强化 · 三选一` : `⬆ 战斗升级 Lv.${lv} · 三选一`,
      subText: isBossBonus ? `第 ${wv} 波领主已陨落！立刻挑选一项强力强化继续迎战狂潮！` : '吸收经验晶核突破极限，立刻选择一项武器/遗物/祝福强化！',
      onPick: (card) => {
        if (!card) return;
        if (!state.player.boonMods) state.player.boonMods = {};
        if (!state.player.boonList) state.player.boonList = [];
        card.apply(state.player, state);
        if (card.kind === 'boon') state.player.boonList.push(card.id);
        XLY.Combat.recomputeStats(state.player, XLY.Save.data);
        if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(state.player.powerTier || 2);
        if (state.endless && state.endless.pendingLevelUps > 0) {
          state.endless.pendingLevelUps = Math.max(0, state.endless.pendingLevelUps - 1);
        }
        if (state.endless && state.endless.pendingLevelUps > 0) {
          state.mode = 'playing';
          openEndlessUpgradeDraft(false);
          return;
        }
        state.mode = 'playing';
        XLY.UI.showScreen(null);
        XLY.UI.showPickupBanner('LEVEL UP!', `${card.icon} ${card.name}`, card.desc, card.rarity || 'epic');
        XLY.Save.saveActiveRun(state);
      }
    });
    XLY.UI.showScreen('screen-boon');
  }

  function openHubEventDialogue(ped) {
    if (!ped || !ped.eventId || !XLY.Dialogue || !XLY.StoryData || !XLY.StoryData.buildHubEventDialogue) return;
    const dlg = XLY.StoryData.buildHubEventDialogue(ped.eventId);
    if (!dlg) return;
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    XLY.Dialogue.start(dlg, {
      onAction: (act) => {
        if (act && act.startsWith('hub_event_choice_')) {
          const idx = Number(act.replace('hub_event_choice_', '')) || 0;
          if (XLY.Hub && XLY.Hub.resolveHubEventChoice) XLY.Hub.resolveHubEventChoice(state, idx);
          if (XLY.UI && XLY.UI.updateHud) XLY.UI.updateHud(state);
        }
      }
    });
  }

  function openCitizenDialogue(surv) {
    if (!surv || !XLY.Dialogue || !XLY.StoryData || !XLY.StoryData.buildCitizenDialogue) return;
    const city = XLY.City ? XLY.City.ensureCity(XLY.Save.data) : null;
    const liveData = (city && city.survivors.find((x) => x.id === surv.id)) || surv;
    const dlg = XLY.StoryData.buildCitizenDialogue({ ...liveData, giftedThisVisit: surv.giftedThisVisit }, XLY.Save.data);
    if (!dlg) return;
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    XLY.Dialogue.start(dlg, {
      onAction: (act) => {
        if (act === 'citizen_inspire') {
          XLY.Hub.inspireSurvivorInWorld(state, surv);
        } else if (act === 'citizen_role_gather' || act === 'citizen_role_pray' || act === 'citizen_role_scout') {
          const newRole = act.replace('citizen_role_', '');
          if (XLY.City) XLY.City.assignSurvivorRole(XLY.Save.data, surv.id, newRole);
          surv.role = newRole;
          surv.hopTimer = 0.55;
          const rLbl = newRole === 'pray' ? '圣坛祈祷' : (newRole === 'scout' ? '荒原侦察' : '建材采集');
          surv.speech = `收到！我马上去负责${rLbl}！`;
          surv.speechTimer = 2.4;
          if (XLY.Audio) XLY.Audio.playUiClick();
          if (XLY.Combat && XLY.Combat.addFloat) {
            XLY.Combat.addFloat(state, surv.x, surv.y - 42, `已指派 ${surv.name} → ${rLbl}`, '#38bdf8', 14);
          }
        } else if (act === 'citizen_gift') {
          XLY.Hub.grantCitizenGiftInWorld(state, surv);
        } else if (act === 'citizen_treat') {
          XLY.Hub.treatCitizenInWorld(state, surv);
        }
        if (state.floor && state.floor.rooms) {
          if (state.floor.rooms.hub && XLY.Hub.syncCitadelRoom) XLY.Hub.syncCitadelRoom(state.floor.rooms.hub, XLY.Save.data);
          if (state.floor.rooms.hub_citadel && XLY.Hub.syncCitadelRoom) XLY.Hub.syncCitadelRoom(state.floor.rooms.hub_citadel, XLY.Save.data);
        }
      }
    });
  }

  function openBoonDraft() {
    if (!XLY.City || !state.player) return;
    const bon = XLY.City.getCitadelBonuses(XLY.Save.data);
    state.boonChoices = XLY.City.rollBoonChoices(3, bon.boonLuck || 0);
    state.mode = 'boon';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    XLY.UI.renderBoonModal(state.boonChoices, state.boonRerollsLeft, {
      onPick: (boon) => {
        if (!boon) return;
        if (!state.player.boonMods) state.player.boonMods = {};
        if (!state.player.boonList) state.player.boonList = [];
        const prevTier = state.player.powerTier || 0;
        boon.apply(state.player, state);
        state.player.boonList.push(boon.id);
        XLY.Combat.recomputeStats(state.player, XLY.Save.data);
        if (XLY.Audio) XLY.Audio.playPowerAscend(state.player.powerTier || 1);
        state.mode = 'playing';
        XLY.UI.showScreen(null);
        XLY.UI.showPickupBanner('ABYSSAL BOON', `${boon.icon} ${boon.name}`, boon.desc, boon.rarity || 'epic');
        if ((state.player.powerTier || 0) > prevTier && XLY.Combat.addFloat) {
          XLY.Combat.addFloat(state, state.player.x, state.player.y - 54, `⚡ 战力跃迁：${state.player.powerTierInfo.name}!`, state.player.powerTierInfo.color, 21);
        }
        XLY.Save.saveActiveRun(state);
      }
    });
    XLY.UI.showScreen('screen-boon');
  }

  function handleRoomCleared(room) {
    if (!XLY.City || !XLY.Save || !XLY.Save.data || !room) return;
    const save = XLY.Save.data;
    const bon = XLY.City.getCitadelBonuses(save);
    const mult = bon.lootMult || 1;
    const isBig = room.type === 'boss' || room.type === 'elite' || room.type === 'gauntlet' || room.type === 'horde';
    const gain = {
      wood: Math.round((isBig ? 14 : 7) * (bon.woodDropMult || 1) * mult),
      alloy: Math.round((isBig ? 10 : 4) * mult),
      crystal: Math.round((room.type === 'boss' ? 8 : (isBig ? 4 : 1)) * mult),
      faith: isBig ? 6 : 2
    };
    XLY.City.addResources(save, gain);
    XLY.City.tickProduction(save, 1);
    const city = XLY.City.ensureCity(save);
    if (city.expedition) city.expedition.startedAt -= 20000;
    state.runCityLoot.wood += gain.wood;
    state.runCityLoot.alloy += gain.alloy;
    state.runCityLoot.crystal += gain.crystal;
    if (state.player && XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, C.CENTER_X, C.CENTER_Y - 34, `+🪵${gain.wood} +🔩${gain.alloy}${gain.crystal ? ` +⚡${gain.crystal}` : ''}`, '#fde68a', 13);
    }

    // Chance to rescue a stranded wasteland survivor in Elite / Boss rooms!
    if ((room.type === 'boss' || ((room.type === 'elite' || room.type === 'gauntlet') && Math.random() < 0.45)) && city.survivors.length < XLY.City.getMaxSurvivors(save)) {
      const rRes = XLY.City.recruitSurvivor(save, true);
      if (rRes.ok && XLY.UI && XLY.UI.showPickupBanner) {
        XLY.UI.showPickupBanner('SURVIVOR RESCUED', `🎉 救出幸存者：${rRes.survivor.name}`, '已安全护送回你的末世之城，可指派采集、祈祷或远征！', 'legendary');
      }
    }

    // Hades-Style 3-Card Abyssal Boon Draft after Elite/Gauntlet/Horde or every 2nd Combat room!
    if (state.mode === 'playing' && room.type !== 'boss' && (room.type === 'elite' || room.type === 'gauntlet' || room.type === 'horde' || (room.type === 'combat' && state.player && state.player.roomsClearedCount % 2 === 0))) {
      openBoonDraft();
    }
  }

  function applySaveSlotRefresh() {
    state.difficulty = XLY.Save.data.settings.difficulty || 'normal';
    state.heatLevel = XLY.Save.data.heatLevel || 0;
    XLY.Audio.configure(XLY.Save.data.settings);
    XLY.UI.syncDifficultyButtons(state.difficulty);
    XLY.UI.syncHeroName();
    XLY.UI.syncKeybindLabels();
    XLY.UI.renderTitleResume();
    if (XLY.Touch) XLY.Touch.applyTouchMode(state, XLY.Save.data.settings.touchMode);
    if (typeof syncCanvasResolutions === 'function') syncCanvasResolutions();
  }

  function renderProfileView() {
    const $ = XLY.UI.$;
    XLY.UI.renderProfileModal({
      onSwitch: (slot) => {
        XLY.Audio.playBuy();
        XLY.Save.switchSlot(slot);
        applySaveSlotRefresh();
        renderProfileView();
        const msg = $('profile-msg');
        if (msg) {
          msg.style.color = '#6ee7b7';
          msg.textContent = `已切换至存档 ${slot}（${XLY.Save.getHeroName()}）`;
        }
      },
      onCopy: (dstSlot) => {
        XLY.Audio.playBuy();
        const res = XLY.Save.copySlot(XLY.Save.getActiveSlot(), dstSlot);
        if (res.ok) {
          renderProfileView();
          const msg = $('profile-msg');
          if (msg) {
            msg.style.color = '#6ee7b7';
            msg.textContent = `已将当前存档复制到存档 ${dstSlot}`;
          }
        }
      },
      onDelete: (slot) => {
        XLY.Audio.playUiClick();
        XLY.Save.deleteSlot(slot);
        applySaveSlotRefresh();
        renderProfileView();
        const msg = $('profile-msg');
        if (msg) {
          msg.style.color = '#fbbf24';
          msg.textContent = `存档 ${slot} 已清空`;
        }
      }
    });
  }

  function openProfileModal(returnTarget) {
    profileReturnTarget = returnTarget || 'hub';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    state.mode = 'profile';
    const pm = XLY.UI.$('profile-msg');
    const rm = XLY.UI.$('redeem-msg');
    if (pm) pm.textContent = '';
    if (rm) rm.textContent = '';
    renderProfileView();
    XLY.UI.showScreen('screen-profile');
  }

  let charReturnTarget = 'title';

  function renderCharacterView() {
    const $ = XLY.UI.$;
    XLY.UI.renderCharacterModal((cid) => {
      const res = XLY.Save.setCharacter(cid);
      if (res && res.ok) {
        XLY.Audio.playBuy();
        XLY.UI.syncHeroName();
        renderCharacterView();
        const msg = $('character-msg');
        if (msg) {
          msg.style.color = '#6ee7b7';
          msg.textContent = `已切换出战角色：${res.character.icon} ${res.character.name}（已自动装配其专属技能组）`;
        }
      }
    });
  }

  function openCharacterModal(returnTarget) {
    charReturnTarget = returnTarget || 'title';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    state.mode = 'characters';
    const msg = XLY.UI.$('character-msg');
    if (msg) msg.textContent = '';
    renderCharacterView();
    XLY.UI.showScreen('screen-characters');
  }

  function refreshControlsModal() {
    XLY.UI.renderControlsModal(activeControlsTab, state, capturingKeyAction, (actId) => {
      capturingKeyAction = actId;
      refreshControlsModal();
    });
  }

  function openControlsModal(returnTarget, defaultTab) {
    controlsReturnTarget = returnTarget || 'title';
    activeControlsTab = defaultTab || (state.isTouchMode ? 'touch' : 'keys');
    capturingKeyAction = null;
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    state.mode = 'controls';
    refreshControlsModal();
    XLY.UI.showScreen('screen-controls');
  }

  function closeControlsModal() {
    capturingKeyAction = null;
    if (controlsReturnTarget === 'pause') {
      state.mode = 'pause';
      XLY.UI.renderPause(state);
      XLY.UI.showScreen('screen-pause');
    } else if (controlsReturnTarget === 'hub') {
      state.mode = 'hub';
      XLY.UI.showScreen(null);
      XLY.UI.updateHud(state);
    } else {
      state.mode = 'title';
      XLY.UI.renderTitleResume();
      XLY.UI.showScreen('screen-title');
    }
  }

  function finishLayoutEdit() {
    if (layoutReturnMode === 'controls') {
      state.mode = 'controls';
      refreshControlsModal();
      XLY.UI.showScreen('screen-controls');
    } else if (layoutReturnMode === 'pause') {
      state.mode = 'pause';
      XLY.UI.renderPause(state);
      XLY.UI.showScreen('screen-pause');
    } else if (layoutReturnMode === 'hub') {
      state.mode = 'hub';
      XLY.UI.showScreen(null);
      XLY.UI.updateHud(state);
    } else {
      state.mode = 'title';
      XLY.UI.renderTitleResume();
      XLY.UI.showScreen('screen-title');
    }
  }

  function startLayoutEdit(returnTarget) {
    if (!XLY.Touch || !XLY.Touch.enterLayoutEditor) return;
    layoutReturnMode = returnTarget || 'controls';
    capturingKeyAction = null;
    clearInputs();
    state.mode = 'layout_edit';
    XLY.UI.showScreen(null);
    XLY.Touch.enterLayoutEditor(state, () => finishLayoutEdit());
  }

  function checkAchievements() {
    if (!XLY.Progression || !XLY.Progression.evaluateAchievements) return [];
    const news = XLY.Progression.evaluateAchievements(XLY.Save.data);
    if (news.length > 0) {
      if (XLY.Audio && XLY.Audio.playRelic) XLY.Audio.playRelic();
      if (XLY.UI && XLY.UI.showAchievementToast) {
        news.forEach((a) => XLY.UI.showAchievementToast(a));
      }
    }
    return news;
  }

  function openProgression(tabId, returnTo) {
    progReturnTarget = returnTo || 'hub';
    state.mode = 'progression';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    XLY.UI.renderProgression(tabId || 'skills', () => checkAchievements());
    XLY.UI.showScreen('screen-progression');
  }

  function setHubMode(active) {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('hub-mode', Boolean(active));
    }
  }

  function clearInputs() {
    state.input.firing = false;
    state.input.left = false;
    state.input.right = false;
    state.input.up = false;
    state.input.down = false;
    state.input.arrowUp = false;
    state.input.arrowDown = false;
    state.input.arrowLeft = false;
    state.input.arrowRight = false;
  }

  function enterHub(opts) {
    const o = opts || {};
    cleanupMultiplayer(true);
    clearTempEffects();
    setHubMode(true);
    state.mode = 'hub';
    state.biomeId = 'hub';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    if (XLY.Hub && XLY.Hub.cancelActiveActivity) XLY.Hub.cancelActiveActivity(state);
    if (XLY.UI && XLY.UI.closeWorldActionDock) XLY.UI.closeWorldActionDock();
    state.wadAnchor = null;
    if (!o.preservePos || !state.player) {
      state.player = XLY.Combat.createPlayer(XLY.Save.data, XLY.Save.data.settings.difficulty || 'normal');
      state.player.x = C.CENTER_X;
      state.player.y = C.CENTER_Y + 96;
      state.player.scarf.forEach((pt) => { pt.x = state.player.x; pt.y = state.player.y; });
    }
    const hubFloor = XLY.Hub.createHubFloor
      ? XLY.Hub.createHubFloor(Boolean(XLY.Save.loadActiveRun()))
      : { biomeId: 'hub', nodeType: 'hub', depth: 0, mutator: null, rooms: { hub: XLY.Hub.createHubRoom(Boolean(XLY.Save.loadActiveRun())) }, currentKey: 'hub', exitRoomKey: 'hub' };
    const targetZone = (o.zone && hubFloor.rooms[o.zone]) ? o.zone : (o.preservePos && hubFloor.rooms[state.hubZoneKey] ? state.hubZoneKey : 'hub');
    hubFloor.currentKey = targetZone;
    state.hubZoneKey = targetZone;
    state.floor = hubFloor;
    state.currentRoom = hubFloor.rooms[targetZone];
    if (targetZone === 'hub_citadel' && XLY.Hub.syncCitadelRoom) {
      XLY.Hub.syncCitadelRoom(state.currentRoom, XLY.Save.data);
    } else if (targetZone === 'hub' && XLY.Hub.syncCitadelRoom) {
      XLY.Hub.syncCitadelRoom(state.currentRoom, XLY.Save.data);
    }
    if (XLY.City) {
      XLY.City.tickProduction(XLY.Save.data, 0);
      state.weather = XLY.City.pickWeatherForBiome('hub');
    }
    if (XLY.Save.data.tutorialDone && XLY.Hub && XLY.Hub.spawnHubEvent && (o.fromRun || Math.random() < 0.78)) {
      XLY.Hub.spawnHubEvent(state);
    } else {
      state.hubEvent = null;
    }
    XLY.Audio.startBgm('hub', 'hub');
    XLY.UI.syncHeroName();
    XLY.UI.syncQuestBanner();
    if (XLY.UI.syncHubZoneBar) XLY.UI.syncHubZoneBar(targetZone);
    XLY.UI.showScreen(null);
    XLY.UI.updateHud(state);
    if (targetZone !== 'hub') {
      const zMeta = XLY.Hub.HUB_ZONES && XLY.Hub.HUB_ZONES[targetZone];
      if (zMeta) state.zoneTransition = { timer: 0, duration: 1.05, title: zMeta.title, sub: zMeta.sub, color: zMeta.color };
      if (!o.preservePos) {
        if (targetZone === 'hub_fishing') { state.player.x = 700; state.player.y = 352; }
        else if (targetZone === 'hub_kitchen') { state.player.x = 544; state.player.y = 148; }
        else if (targetZone === 'hub_citadel') { state.player.x = 128; state.player.y = 352; }
        state.player.scarf.forEach((pt) => { pt.x = state.player.x; pt.y = state.player.y; });
      }
      hideTutorialBox();
    } else if (o.startTutorial || !XLY.Save.data.tutorialDone) {
      startTutorial();
    } else {
      hideTutorialBox();
      if (!o.silent) {
        XLY.UI.showPickupBanner('SANCTUARY HUB', `末世避难所 · ${XLY.Save.getHeroName()}`, '走西门钓鱼 · 走南门做菜 · 走东门建城，按 [E] 实时交互', 'rare');
      }
      if (XLY.Dialogue && !XLY.Save.hasSeenStory('prologue')) {
        clearInputs();
        XLY.Dialogue.startOnce('prologue');
      }
    }
  }

  function switchHubZone(zoneKey, fromDir) {
    const zoneFeatureMap = { hub_fishing: 'fishing', hub_kitchen: 'kitchen', hub_citadel: 'citadel' };
    if (zoneFeatureMap[zoneKey] && !ensureFeatureUnlocked(zoneFeatureMap[zoneKey])) return false;
    if (!state.floor || !state.floor.rooms || !state.floor.rooms[zoneKey]) {
      enterHub({ zone: zoneKey, silent: true });
      return true;
    }
    if (XLY.Hub && XLY.Hub.cancelActiveActivity) XLY.Hub.cancelActiveActivity(state);
    if (XLY.UI && XLY.UI.closeWorldActionDock) XLY.UI.closeWorldActionDock();
    state.wadAnchor = null;
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    clearTempEffects();

    state.hubZoneKey = zoneKey;
    state.floor.currentKey = zoneKey;
    state.currentRoom = state.floor.rooms[zoneKey];
    if (zoneKey === 'hub_citadel' && XLY.Hub.syncCitadelRoom) {
      XLY.Hub.syncCitadelRoom(state.currentRoom, XLY.Save.data);
    } else if (zoneKey === 'hub' && XLY.Hub.syncCitadelRoom) {
      XLY.Hub.syncCitadelRoom(state.currentRoom, XLY.Save.data);
    }

    if (fromDir && C.DOORS[fromDir]) {
      state.player.x = C.DOORS[fromDir].spawnX;
      state.player.y = C.DOORS[fromDir].spawnY;
    } else if (zoneKey === 'hub_fishing') {
      state.player.x = 696; state.player.y = 352;
    } else if (zoneKey === 'hub_kitchen') {
      state.player.x = 544; state.player.y = 148;
    } else if (zoneKey === 'hub_citadel') {
      state.player.x = 128; state.player.y = 352;
    } else {
      state.player.x = C.CENTER_X; state.player.y = C.CENTER_Y + 96;
    }
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.scarf.forEach((pt) => { pt.x = state.player.x; pt.y = state.player.y; });
    state.transitionCooldown = 0.55;

    const zMeta = (XLY.Hub && XLY.Hub.HUB_ZONES && XLY.Hub.HUB_ZONES[zoneKey]) || { title: '避难所', sub: '', color: '#fde047' };
    state.zoneTransition = { timer: 0, duration: 1.05, title: zMeta.title, sub: zMeta.sub, color: zMeta.color };
    if (XLY.Audio && XLY.Audio.playZoneWarp) XLY.Audio.playZoneWarp();
    if (XLY.UI && XLY.UI.syncHubZoneBar) XLY.UI.syncHubZoneBar(zoneKey);
    if (XLY.UI && XLY.UI.updateHud) XLY.UI.updateHud(state);
    return true;
  }

  function openPlotDock(ped) {
    if (!XLY.City || !XLY.UI.openWorldActionDock) return;
    const plotIdx = ped.plotIdx;
    const save = XLY.Save.data;
    const city = XLY.City.ensureCity(save);
    const cur = city.plots[plotIdx];
    state.wadAnchor = { x: ped.x, y: ped.y };

    if (cur && XLY.City.BUILDINGS[cur.id]) {
      const def = XLY.City.BUILDINGS[cur.id];
      const isMax = cur.level >= def.maxLevel;
      const nextCost = isMax ? null : XLY.City.getBuildCost(cur.id, cur.level + 1);
      const canUp = nextCost ? XLY.City.canAfford(city, nextCost) : false;
      XLY.UI.openWorldActionDock(`${def.icon} ${def.name} Lv.${cur.level}`, def.combatDesc, (body) => {
        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'wad-card wad-primary';
        upBtn.disabled = isMax || !canUp;
        upBtn.innerHTML = isMax
          ? '<b>★ 已达最高等级</b><span>当前设施发挥全部战力</span>'
          : `<b>⬆ 升级至 Lv.${cur.level + 1}</b><span>🪵${nextCost.wood} 🔩${nextCost.alloy}${nextCost.crystal ? ` ⚡${nextCost.crystal}` : ''}</span>`;
        upBtn.addEventListener('click', () => {
          const r = XLY.Hub.upgradePlotInWorld(state, plotIdx);
          if (r.ok) { XLY.UI.closeWorldActionDock(); state.wadAnchor = null; }
        });
        body.appendChild(upBtn);

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'wad-card wad-danger';
        delBtn.innerHTML = '<b>🔨 拆除地块</b><span>返还 60% 建造材料</span>';
        delBtn.addEventListener('click', () => {
          XLY.Hub.demolishPlotInWorld(state, plotIdx);
          XLY.UI.closeWorldActionDock();
          state.wadAnchor = null;
        });
        const moveBtn = document.createElement('button');
        moveBtn.type = 'button';
        moveBtn.className = 'wad-card';
        moveBtn.innerHTML = '<b>✋ 自由移动位置</b><span>重新在广场任意空处摆放</span>';
        moveBtn.addEventListener('click', () => {
          XLY.UI.closeWorldActionDock();
          state.wadAnchor = null;
          XLY.Hub.startMoveBuilding(state, plotIdx);
        });
        body.appendChild(moveBtn);
        body.appendChild(delBtn);
      });
    } else {
      XLY.UI.openWorldActionDock(`🏗 空地 #${plotIdx + 1} · 现场建造`, `🪵${city.resources.wood} 🔩${city.resources.alloy} ⚡${city.resources.crystal}`, (body) => {
        for (const bid of XLY.City.BUILDING_ORDER) {
          const def = XLY.City.BUILDINGS[bid];
          const cost = XLY.City.getBuildCost(bid, 1);
          const ok = XLY.City.canAfford(city, cost);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `wad-card${ok ? '' : ' locked'}`;
          btn.disabled = !ok;
          btn.style.borderColor = ok ? `${def.color}99` : 'rgba(148,163,184,0.22)';
          btn.innerHTML = `<b>${def.icon} ${def.name}</b><span>${def.combatDesc}</span><small>🪵${cost.wood} 🔩${cost.alloy}${cost.crystal ? ` ⚡${cost.crystal}` : ''}</small>`;
          btn.addEventListener('click', () => {
            const r = XLY.Hub.buildPlotInWorld(state, plotIdx, bid);
            if (r.ok) { XLY.UI.closeWorldActionDock(); state.wadAnchor = null; }
          });
          body.appendChild(btn);
        }
      });
    }
  }

  function openFreeBuildDock() {
    if (!ensureFeatureUnlocked('citadel')) return;
    if (!XLY.City || !XLY.UI.openWorldActionDock) return;
    if (state.hubZoneKey !== 'hub_citadel') {
      switchHubZone('hub_citadel');
    }
    const city = XLY.City.ensureCity(XLY.Save.data);
    const sum = XLY.City.getCitadelSummary(XLY.Save.data);
    state.wadAnchor = null;
    XLY.UI.openWorldActionDock(
      `🏗 自由建造（已建 ${sum.builtCount}/${sum.maxPlots}）`,
      `🪵${city.resources.wood} 🔩${city.resources.alloy} ⚡${city.resources.crystal} · 选中后在广场任意处左键摆放！`,
      (body) => {
        for (const bid of XLY.City.BUILDING_ORDER) {
          const def = XLY.City.BUILDINGS[bid];
          const cost = XLY.City.getBuildCost(bid, 1);
          const ok = XLY.City.canAfford(city, cost) && sum.builtCount < sum.maxPlots;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `wad-card${ok ? '' : ' locked'}`;
          btn.disabled = !ok;
          btn.style.borderColor = ok ? `${def.color}99` : 'rgba(148,163,184,0.22)';
          btn.innerHTML = `<b>${def.icon} ${def.name}</b><span>${def.combatDesc}</span><small>🪵${cost.wood} 🔩${cost.alloy}${cost.crystal ? ` ⚡${cost.crystal}` : ''}</small>`;
          btn.addEventListener('click', () => {
            XLY.UI.closeWorldActionDock();
            XLY.Hub.startFreeBuild(state, bid);
          });
          body.appendChild(btn);
        }
      }
    );
  }

  function openKitchenMealDock(startNow, anchorPed) {
    if (!XLY.Indie || !XLY.UI.openWorldActionDock) return;
    const ind = XLY.Indie.ensureIndie(XLY.Save.data);
    if (anchorPed) state.wadAnchor = { x: anchorPed.x, y: anchorPed.y };
    XLY.UI.openWorldActionDock(
      startNow ? '🍲 选择下锅料理' : '🥩 备菜食材架',
      `当前食材 🍖${ind.ingredients}${state.kitchenPrep && state.kitchenPrep.spiced ? ' · 🌶已备香料' : ''}`,
      (body) => {
        for (const m of XLY.Indie.MEALS) {
          const can = ind.ingredients >= m.costIngredients;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `wad-card${can ? '' : ' locked'}`;
          btn.style.borderColor = can ? `${m.color}99` : 'rgba(148,163,184,0.22)';
          btn.disabled = startNow && !can;
          btn.innerHTML = `<b>${m.icon} ${m.name}</b><span>${m.desc}</span><small>🍖 ${m.costIngredients}</small>`;
          btn.addEventListener('click', () => {
            XLY.UI.closeWorldActionDock();
            state.wadAnchor = null;
            if (startNow) XLY.Hub.startCooking(state, m.id);
            else XLY.Hub.selectKitchenMeal(state, m.id);
          });
          body.appendChild(btn);
        }
      }
    );
  }

  function openRitualDock(anchorPed) {
    if (!XLY.City || !XLY.UI.openWorldActionDock) return;
    const save = XLY.Save.data;
    const city = XLY.City.ensureCity(save);
    const sum = XLY.City.getCitadelSummary(save);
    if (anchorPed) state.wadAnchor = { x: anchorPed.x, y: anchorPed.y };
    XLY.UI.openWorldActionDock(
      '🔥 聚落仪式圣坛',
      sum.hasAltar ? `当前信念 🙏${city.resources.faith}` : '需先建造「聚落圣坛」才能举行仪式',
      (body) => {
        for (const rit of XLY.City.RITUALS) {
          const can = sum.hasAltar && (city.resources.faith || 0) >= rit.faithCost;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `wad-card${can ? '' : ' locked'}`;
          btn.disabled = !can;
          btn.style.borderColor = can ? `${rit.color}99` : 'rgba(148,163,184,0.22)';
          btn.innerHTML = `<b>${rit.icon} ${rit.name}</b><span>${rit.desc}</span><small>🙏 ${rit.faithCost}</small>`;
          btn.addEventListener('click', () => {
            const r = XLY.Hub.channelRitualInWorld(state, rit.id);
            if (r.ok) { XLY.UI.closeWorldActionDock(); state.wadAnchor = null; }
          });
          body.appendChild(btn);
        }
      }
    );
  }

  function hideTutorialBox() {
    state.tutorial.active = false;
    const box = XLY.UI && XLY.UI.$ ? XLY.UI.$('tutorial-box') : null;
    if (box) box.classList.add('hidden');
  }

  function startTutorial() {
    const p = state.player;
    if (!p) return;
    const tut = state.tutorial;
    tut.active = true;
    tut.step = 0;
    tut.movedDist = 0;
    tut.lastX = p.x;
    tut.lastY = p.y;
    tut.startShots = p.shotCount || 0;
    tut.didDodge = false;
    tut.didSwap = false;
    tut.didSlash = false;
    tut.startWeaponIdx = p.activeWeaponIdx || 0;
    tut.volleyTimer = 0.5;
    tut.ascended = false;
    tut.ascendShots = 0;
    renderTutorialHud();
    if (XLY.UI && XLY.UI.showPickupBanner) {
      XLY.UI.showPickupBanner('TUTORIAL', '新手战备特训启动', '5 步掌握走位、闪避、切枪与「前期弱 → 后期神格」成长蜕变！', 'rare');
    }
  }

  function grantTutorialAscension() {
    const p = state.player;
    const tut = state.tutorial;
    if (!p || !tut.active || tut.ascended) return;
    tut.ascended = true;
    tut.ascendShots = p.shotCount || 0;
    p.runKills = Math.max(p.runKills || 0, 42);
    ['double_barrel', 'homing_chip', 'tesla_coil', 'piercing_needle'].forEach((rid) => {
      if (XLY.RELICS && XLY.RELICS[rid] && !p.relics.includes(rid)) {
        XLY.Combat.grantRelic(state, rid, true);
      }
    });
    XLY.Combat.recomputeStats(p, XLY.Save.data);
    if (XLY.Combat.addFloat) {
      XLY.Combat.addFloat(state, p.x, p.y - 60, '⚡ 后期战力体验已激活！试射木桩！', '#fde047', 18);
    }
    renderTutorialHud();
  }

  function stopTutorial(completed) {
    const wasDone = Boolean(XLY.Save.data.tutorialDone);
    state.tutorial.active = false;
    hideTutorialBox();
    if (state.currentRoom && state.currentRoom.bullets) {
      state.currentRoom.bullets = state.currentRoom.bullets.filter((b) => !b.tutorialPractice);
    }
    XLY.Save.data.tutorialDone = true;
    if (completed && !wasDone) {
      XLY.Save.data.shards = (XLY.Save.data.shards || 0) + 60;
      if (XLY.Audio && XLY.Audio.playVictoryFanfare) XLY.Audio.playVictoryFanfare();
      if (XLY.UI && XLY.UI.showPickupBanner) {
        XLY.UI.showPickupBanner('REWARD', '新手特训完成！获赠 ✦ 60 灵魂碎片', '可找强化导师升级属性，或点「世界地图」开启第一章征途！', 'legendary');
      }
    } else if (completed) {
      if (XLY.Audio && XLY.Audio.playTutorialStep) XLY.Audio.playTutorialStep();
      if (XLY.UI && XLY.UI.showPickupBanner) {
        XLY.UI.showPickupBanner('TUTORIAL CLEAR', '特训复习完成！', '点击「世界地图」即可出征地下城！', 'epic');
      }
    }
    XLY.Save.persist(XLY.Save.data);
    if (state.mode === 'hub' && XLY.UI && XLY.UI.syncQuestBanner) {
      XLY.UI.syncQuestBanner();
    }
  }

  function renderTutorialHud() {
    const $ = XLY.UI && XLY.UI.$;
    if (!$) return;
    const box = $('tutorial-box');
    if (!box) return;
    const tut = state.tutorial;
    if (!tut.active || state.mode !== 'hub') {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    const isTouch = Boolean(state.isTouchMode);
    const stepBadge = $('tut-step-badge');
    const titleEl = $('tut-title');
    const descEl = $('tut-desc');
    const fillEl = $('tut-progress-fill');
    const txtEl = $('tut-progress-text');
    const actBtn = $('btn-tut-action');
    const p = state.player;
    let pct = 0;
    let title = '';
    let desc = '';
    let actLabel = '';

    if (tut.step === 0) {
      title = '步骤 1：移动走位';
      desc = isTouch ? '拖动左侧「移动摇杆」走动，熟悉战场手感' : '按 [W/A/S/D] 自由走位，避开危险弹道';
      pct = Math.min(100, Math.round((tut.movedDist / 135) * 100));
    } else if (tut.step === 1) {
      const done = Math.min(4, Math.max(0, ((p && p.shotCount) || 0) - tut.startShots));
      title = '步骤 2：瞄准与火力测试';
      desc = isTouch ? '拖动右侧「瞄准/开火」摇杆向右侧木桩射击 4 次（开局凡躯较弱，积攒遗物后会质变！）' : '鼠标瞄准右侧木桩按 [左键] 开火 4 次（开局凡躯火力克制，叠满遗物后会爆炸质变！）';
      pct = Math.round((done / 4) * 100);
    } else if (tut.step === 2) {
      title = '步骤 3：翻滚与极限闪避';
      desc = isTouch ? '木桩正发射慢速演习弹！点击「闪避」躲避（贴近弹幕闪避触发必暴慢动作）' : '木桩正发射慢速演习弹！按 [Space] 翻滚闪避（擦弹触发极限慢动作 + 必暴反击）';
      pct = tut.didDodge ? 100 : 0;
    } else if (tut.step === 3) {
      const c1 = tut.didSwap ? '✓' : '○';
      const c2 = tut.didSlash ? '✓' : '○';
      title = '步骤 4：速切武器与近战斩击';
      desc = isTouch ? `切枪[${c1}] 点击「切枪」 · 斩击[${c2}] 点击「龙炎斩」劈碎敌弹` : `切枪[${c1}] 按 [1/2] 或滚轮速切 · 斩击[${c2}] 按 [右键] 施放近战斩击`;
      pct = (tut.didSwap ? 50 : 0) + (tut.didSlash ? 50 : 0);
    } else {
      title = '步骤 5：体验「前期弱 → 后期神格」跃迁';
      if (!tut.ascended) {
        desc = '前期靠走位与补给求生，后期叠满遗物与觉醒阶位将化身弹幕神格！点击右侧按钮立刻体验后期火力：';
        pct = 20;
        actLabel = '⚡ 激活后期觉醒体验';
      } else {
        const shots = Math.min(3, Math.max(0, ((p && p.shotCount) || 0) - tut.ascendShots));
        desc = '战力已跃迁！快朝右侧木桩开火 3 次感受多弹道贯穿与光环，或直接领取奖励结束特训！';
        pct = Math.min(100, 35 + Math.round((shots / 3) * 65));
        actLabel = '🎉 完成特训并领奖';
      }
    }

    if (stepBadge) stepBadge.textContent = `新手特训 ${Math.min(5, tut.step + 1)}/5`;
    if (titleEl) titleEl.textContent = title;
    if (descEl) descEl.textContent = desc;
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (txtEl) txtEl.textContent = `${pct}%`;
    if (actBtn) {
      if (actLabel) {
        actBtn.textContent = actLabel;
        actBtn.classList.remove('hidden');
      } else {
        actBtn.classList.add('hidden');
      }
    }
  }

  function advanceTutorialStep() {
    const tut = state.tutorial;
    const p = state.player;
    tut.step++;
    if (XLY.Audio && XLY.Audio.playTutorialStep) XLY.Audio.playTutorialStep();
    if (p && XLY.Combat && XLY.Combat.spawnBurst) {
      XLY.Combat.spawnBurst(state, p.x, p.y, '#38bdf8', 14, 150);
    }
    if (tut.step === 1 && p) {
      tut.startShots = p.shotCount || 0;
    } else if (tut.step === 2) {
      tut.volleyTimer = 0.25;
      tut.didDodge = false;
    } else if (tut.step === 3 && p) {
      tut.didSwap = false;
      tut.didSlash = false;
      tut.startWeaponIdx = p.activeWeaponIdx || 0;
      if (state.currentRoom && state.currentRoom.bullets) {
        state.currentRoom.bullets = state.currentRoom.bullets.filter((b) => !b.tutorialPractice);
      }
    } else if (tut.step === 4) {
      tut.ascended = false;
      tut.ascendShots = (p && p.shotCount) || 0;
    } else if (tut.step >= 5) {
      stopTutorial(true);
      return;
    }
    renderTutorialHud();
  }

  function updateTutorial(rawDt) {
    const tut = state.tutorial;
    if (!tut.active || state.mode !== 'hub' || !state.player || !state.currentRoom) return;
    const p = state.player;
    // Keep player safe from accidental death during live training
    if (p.hp < p.maxHp) p.hp = p.maxHp;

    if (tut.step === 0) {
      const dx = p.x - tut.lastX;
      const dy = p.y - tut.lastY;
      tut.movedDist += Math.hypot(dx, dy);
      tut.lastX = p.x;
      tut.lastY = p.y;
      if (tut.movedDist >= 135) {
        advanceTutorialStep();
        return;
      }
    } else if (tut.step === 1) {
      if (((p.shotCount || 0) - tut.startShots) >= 4) {
        advanceTutorialStep();
        return;
      }
    } else if (tut.step === 2) {
      tut.volleyTimer -= rawDt;
      if (tut.volleyTimer <= 0) {
        tut.volleyTimer = 1.35;
        const dummy = state.currentRoom.enemies.find((e) => e.isDummy) || { x: C.CENTER_X + 260, y: C.CENTER_Y };
        const ang = Math.atan2(p.y - dummy.y, p.x - dummy.x);
        [-0.22, 0, 0.22].forEach((off) => {
          state.currentRoom.bullets.push({
            fromPlayer: false,
            tutorialPractice: true,
            vfx: 'prism',
            x: dummy.x, y: dummy.y,
            vx: Math.cos(ang + off) * 195,
            vy: Math.sin(ang + off) * 195,
            radius: 7, color: '#38bdf8', life: 3.2
          });
        });
      }
      if (p.dodgeTimer > 0) {
        tut.didDodge = true;
        advanceTutorialStep();
        return;
      }
    } else if (tut.step === 3) {
      if (p.activeWeaponIdx !== tut.startWeaponIdx) tut.didSwap = true;
      if (p.slashCd > 0) tut.didSlash = true;
      if (tut.didSwap && tut.didSlash) {
        advanceTutorialStep();
        return;
      }
    } else if (tut.step === 4) {
      if (tut.ascended && ((p.shotCount || 0) - tut.ascendShots) >= 3) {
        advanceTutorialStep();
        return;
      }
    }
    renderTutorialHud();
  }

  function startIntro() {
    state.mode = 'intro';
    state.introTime = 0;
    state.introRumblePlayed = false;
    state.introSlashPlayed = false;
    clearInputs();
    if (XLY.UI && XLY.UI.showScreen) XLY.UI.showScreen('screen-intro');
  }

  function finishIntro(skipped) {
    if (state.mode !== 'intro') return;
    if (skipped && XLY.Audio) {
      XLY.Audio.unlock();
      XLY.Audio.playUiClick();
    }
    // Reclaim intro backing store VRAM immediately on mobile
    if (introCanvas) {
      introCanvas.width = 1;
      introCanvas.height = 1;
    }
    state.mode = 'title';
    syncCanvasResolutions();
    if (XLY.UI) {
      XLY.UI.renderTitleResume();
      XLY.UI.showScreen('screen-title');
    }
  }

  function handleHubInteract(ped, skipDialogue) {
    XLY.Audio.playUiClick();
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);

    if (!skipDialogue && XLY.Dialogue && XLY.StoryData && (ped.id === 'hub_upgrade' || ped.id === 'hub_armory' || ped.id === 'hub_codex' || ped.id === 'hub_skills' || ped.id === 'hub_stash')) {
      const dlg = XLY.StoryData.buildNpcDialogue(ped.id, XLY.Save.data);
      if (dlg) {
        XLY.Dialogue.start(dlg, {
          onAction: (act) => {
            if (act === 'open_upgrade') handleHubInteract({ id: 'hub_upgrade' }, true);
            else if (act === 'open_armory') openArmoryModal('hub');
            else if (act === 'cycle_armory') handleHubInteract({ id: 'hub_armory' }, true);
            else if (act === 'open_codex') handleHubInteract({ id: 'hub_codex' }, true);
            else if (act === 'open_skills') openProgression('skills', 'hub');
            else if (act === 'open_achievements') openProgression('achievements', 'hub');
            else if (act === 'open_stash') openProgression('stash', 'hub');
            else if (act === 'open_lore') {
              state.prevMode = 'hub';
              if (XLY.Codex) XLY.Codex.open('hub', 'lore');
            }
          }
        });
        return;
      }
    }

    if (ped.id === 'hub_upgrade') {
      collapseHubDropdown();
      state.prevMode = 'hub';
      state.mode = 'sanctuary';
      XLY.UI.renderSanctuary(() => startChapter('vault'));
      XLY.UI.showScreen('screen-sanctuary');
    } else if (ped.id === 'hub_skills') {
      openProgression('skills', 'hub');
    } else if (ped.id === 'hub_stash') {
      openProgression('stash', 'hub');
    } else if (ped.id === 'hub_codex') {
      state.prevMode = 'hub';
      if (XLY.Codex) XLY.Codex.open('hub');
    } else if (ped.id === 'hub_terminal') {
      openProfileModal('hub');
    } else if (ped.id === 'hub_chapters') {
      state.prevMode = 'hub';
      state.mode = 'chapters';
      XLY.UI.renderChapters((id) => startChapter(id));
      XLY.UI.showScreen('screen-chapters');
    } else if (ped.id === 'hub_city') {
      switchHubZone('hub_citadel');
    } else if (ped.id === 'hub_leisure') {
      switchHubZone('hub_fishing');
    } else if (ped.npcType === 'fish_spot') {
      XLY.Hub.startFishing(state, ped);
    } else if (ped.npcType === 'bait_crate') {
      state.fishingBaitLeft = 3;
      XLY.Hub.spawnLootOrbs(state, ped.x, ped.y, [{ icon: '✨', color: '#fde047', count: 3 }]);
      if (XLY.Audio && XLY.Audio.playOrbPop) XLY.Audio.playOrbPop(4);
      XLY.Combat.addFloat(state, ped.x, ped.y - 38, '✨ 补充 3 次发光诱饵！', '#fde047', 15);
    } else if (ped.npcType === 'fish_bucket') {
      openLeisureModal('fish');
    } else if (ped.npcType === 'angler' || ped.npcType === 'chef') {
      XLY.Combat.addFloat(state, ped.x, ped.y - 44, ped.speech, ped.color || '#fde68a', 14);
    } else if (ped.npcType === 'pantry') {
      openKitchenMealDock(false, ped);
    } else if (ped.npcType === 'spice_rack') {
      XLY.Hub.grabKitchenSpice(state);
    } else if (ped.npcType === 'cauldron') {
      if (state.kitchenPrep && state.kitchenPrep.mealId) {
        const res = XLY.Hub.startCooking(state, state.kitchenPrep.mealId);
        if (!res.ok) openKitchenMealDock(true, ped);
      } else {
        openKitchenMealDock(true, ped);
      }
    } else if (ped.npcType === 'banquet_table') {
      const ind = XLY.Indie ? XLY.Indie.ensureIndie(XLY.Save.data) : null;
      if (ind && ind.activeMeal) {
        XLY.Combat.addFloat(state, ped.x, ped.y - 44, `已备好：${ind.activeMeal.icon} ${ind.activeMeal.name}`, '#fde047', 15);
      } else {
        openLeisureModal('cook');
      }
    } else if (ped.npcType === 'cookbook') {
      openLeisureModal('cook');
    } else if (ped.npcType === 'citadel_plot' || ped.npcType === 'citadel_building') {
      openPlotDock(ped);
    } else if (ped.npcType === 'harvest_crate') {
      XLY.Hub.harvestInWorld(state);
    } else if (ped.npcType === 'expedition_gate') {
      XLY.Hub.expeditionInteractInWorld(state);
    } else if (ped.npcType === 'ritual_altar') {
      openRitualDock(ped);
    } else if (ped.npcType === 'blueprint_board') {
      openFreeBuildDock();
    } else if (ped.npcType === 'hub_event') {
      openHubEventDialogue(ped);
    } else if (ped.id === 'hub_continue') {
      resumeSavedRun();
    } else if (ped.id === 'hub_armory') {
      const cxW = (XLY.Save.data.codex && XLY.Save.data.codex.weapons) || {};
      const unlocked = Object.keys(XLY.WEAPONS).filter((id) => (cxW[id] || 0) > 0 || id === 'pulse_pistol' || id === 'chainsaw_blade');
      if (unlocked.length === 0) return;
      hubArmoryCursor = (hubArmoryCursor + 1) % unlocked.length;
      const wid = unlocked[hubArmoryCursor];
      const wep = XLY.WEAPONS[wid];
      state.player.weapons[state.player.activeWeaponIdx] = wep;
      if (XLY.Hub && XLY.Hub.spawnInteractFx) XLY.Hub.spawnInteractFx(state, state.player.x, state.player.y, wep.color || '#38bdf8');
      XLY.Audio.playRelic();
      XLY.Combat.addFloat(state, state.player.x, state.player.y - 36, `试装：${wep.name}`, wep.color || '#38bdf8', 15);
      XLY.UI.updateHud(state);
    }
  }

  let gameCanvas = null;
  let gameCtx = null;
  let miniCanvas = null;
  let miniCtx = null;
  let titleCanvas = null;
  let titleCtx = null;
  let introCanvas = null;
  let introCtx = null;
  let lastFrame = 0;

  function clearTempEffects() {
    state.particles = [];
    state.shells = [];
    state.hitMarker = null;
    state.lockedEnemyId = null;
    state.beams = [];
    state.slashes = [];
    state.rings = [];
    state.fx = [];
    state.defeatFx = null;
    state.bombs = [];
    state.hazards = [];
    state.telegraphs = [];
    state.turrets = [];
    state.wells = [];
    state.floatingTexts = [];
    state.slowMoTimer = 0;
    state.hitstop = 0;
  }

  function startChapter(biomeId, opts) {
    const bypassUnlock = Boolean(opts && opts.bypassUnlock);
    if (!bypassUnlock && XLY.Progression) {
      XLY.Progression.syncKeysFromClears(XLY.Save.data);
      const uSt = XLY.Progression.getChapterUnlockState(biomeId, XLY.Save.data);
      if (!uSt.unlocked) {
        XLY.Audio.playUiClick();
        if (XLY.UI.setSelectedChapter) XLY.UI.setSelectedChapter(biomeId);
        state.mode = 'chapters';
        XLY.UI.renderChapters((id) => startChapter(id));
        XLY.UI.showScreen('screen-chapters');
        return;
      }
    }
    setHubMode(false);
    state.biomeId = biomeId;
    state.isDaily = false;
    state.isEndless = false;
    state.endlessFloor = 0;
    state.endless = null;
    state.dailyDateKey = null;
    state.dailySeed = null;
    state.dailyMutator = null;
    state.heatLevel = XLY.Save.data.heatLevel || 0;
    state.difficulty = XLY.Save.data.settings.difficulty || 'normal';
    state.player = XLY.Combat.createPlayer(XLY.Save.data, state.difficulty);
    initRunCitadelSystems(biomeId);
    if (XLY.Save.data.activeBlessing) {
      XLY.Save.data.activeBlessing = null;
      XLY.Save.persist(XLY.Save.data);
    }
    state.kills = 0;
    state.route = XLY.Dungeon.generateRouteMap(biomeId);
    XLY.Save.data.totalRuns = (XLY.Save.data.totalRuns || 0) + 1;
    XLY.Save.recordCodex('biomes', biomeId);
    XLY.Save.saveActiveRun(state);
    XLY.Audio.startBgm(biomeId, 'explore');
    openRouteSelect(false);
  }

  function startDailyRun() {
    if (!XLY.Progression || !XLY.Progression.getDailyChallenge) return;
    const dc = XLY.Progression.getDailyChallenge();
    setHubMode(false);
    state.biomeId = dc.biomeId;
    state.isDaily = true;
    state.isEndless = false;
    state.endlessFloor = 0;
    state.dailyDateKey = dc.dateKey;
    state.dailySeed = dc.seed;
    state.dailyMutator = dc.mutatorId;
    state.heatLevel = dc.heatLevel;
    state.difficulty = XLY.Save.data.settings.difficulty || 'normal';
    state.player = XLY.Combat.createPlayer(XLY.Save.data, state.difficulty);
    initRunCitadelSystems(dc.biomeId);
    if (dc.weaponId && XLY.WEAPONS[dc.weaponId]) {
      const wep = XLY.WEAPONS[dc.weaponId];
      if (!state.player.weapons.some((w) => w.id === wep.id)) {
        state.player.weapons[0] = wep;
        state.player.activeWeaponIdx = 0;
      }
    }
    if (dc.relicId && XLY.RELICS[dc.relicId] && !state.player.relics.includes(dc.relicId)) {
      if (XLY.Combat.grantRelic) XLY.Combat.grantRelic(state, dc.relicId, true);
      else {
        state.player.relics.push(dc.relicId);
        XLY.Combat.recomputeStats(state.player, XLY.Save.data);
      }
    }
    state.kills = 0;
    state.route = XLY.Dungeon.withSeed(`${dc.seed}:route`, () => XLY.Dungeon.generateRouteMap(dc.biomeId));
    XLY.Save.data.totalRuns = (XLY.Save.data.totalRuns || 0) + 1;
    XLY.Save.recordCodex('biomes', dc.biomeId);
    XLY.Save.saveActiveRun(state);
    XLY.Audio.startBgm(dc.biomeId, 'explore');
    openRouteSelect(false);
  }

  function startEndlessRun() {
    setHubMode(false);
    state.isDaily = false;
    state.isEndless = true;
    state.endlessFloor = 1;
    state.dailyDateKey = null;
    state.dailySeed = null;
    state.dailyMutator = null;
    state.heatLevel = XLY.Save.data.heatLevel || 0;
    state.difficulty = XLY.Save.data.settings.difficulty || 'normal';
    state.player = XLY.Combat.createPlayer(XLY.Save.data, state.difficulty);
    state.player.endlessLevel = 1;
    initRunCitadelSystems(state.biomeId || 'vault');
    if (XLY.Save.data.activeBlessing) {
      XLY.Save.data.activeBlessing = null;
      XLY.Save.persist(XLY.Save.data);
    }
    state.kills = 0;
    state.route = null;
    state.floor = XLY.Dungeon.createEndlessArenaFloor(1);
    state.biomeId = state.floor.biomeId;
    state.endless = XLY.Combat.initEndlessState(1);
    state.currentRoom = state.floor.rooms[state.floor.currentKey];
    state.player.x = C.CENTER_X;
    state.player.y = C.CENTER_Y;
    state.player.scarf.forEach((pt) => { pt.x = state.player.x; pt.y = state.player.y; });
    XLY.Save.data.totalRuns = (XLY.Save.data.totalRuns || 0) + 1;
    XLY.Save.recordCodex('biomes', state.biomeId);
    XLY.Save.recordEndlessProgress(1, 0, state.player.characterId);
    state.mode = 'playing';
    XLY.UI.showScreen(null);
    XLY.Audio.startBgm(state.biomeId, 'explore');
    XLY.Save.saveActiveRun(state);
    XLY.UI.updateHud(state);
    if (miniCtx) XLY.Renderer.renderMinimap(miniCtx, state.floor, state.floor.currentKey, state.floor.mutator, state);
    const b = XLY.BIOMES[state.biomeId] || XLY.BIOMES.vault;
    XLY.UI.showPickupBanner('ENDLESS SWARM', `♾ 无尽狂潮 · 第 1 波来袭 · ${b.name}`, '击杀敌潮收集经验晶核不断升级！每 3 波突袭领主，每 5 波切换战场！', 'epic');
  }

  function advanceEndlessFloor() {
    const p = state.player;
    const prevFloor = Math.max(1, state.endlessFloor || 1);
    const shardBonus = 8 + prevFloor * 4;
    const coinBonus = 10 + prevFloor * 3;
    p.runShards += shardBonus;
    p.coins += coinBonus;
    if (p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + 2);
    } else {
      p.shield = Math.min(14, (p.shield || 0) + 2);
    }
    XLY.Combat.recomputeStats(p, XLY.Save.data);

    const nextFloor = prevFloor + 1;
    state.endlessFloor = nextFloor;
    XLY.Save.recordEndlessProgress(nextFloor, state.kills, p.characterId);
    checkAchievements();

    const pCtx = {
      ownedRelics: p.relics,
      ownedWeapons: p.weapons.map((w) => w.id),
      fortuneRank: (XLY.Save.data.upgrades && XLY.Save.data.upgrades.fortune) || 0
    };
    state.floor = XLY.Dungeon.generateEndlessFloor(nextFloor, state.biomeId, pCtx);
    state.biomeId = state.floor.biomeId;
    XLY.Save.recordCodex('biomes', state.biomeId);
    state.mode = 'playing';
    XLY.UI.showScreen(null);
    enterRoom(state.floor.currentKey, null, false);
    const b = XLY.BIOMES[state.biomeId] || XLY.BIOMES.vault;
    const bossTag = nextFloor % 3 === 0 ? '【领主守关】' : (nextFloor % 4 === 2 ? '【狂潮血战】' : '敌军强度提升');
    const hpPct = Math.round((1 + (nextFloor - 1) * 0.24) * 100);
    XLY.UI.showPickupBanner(
      `ENDLESS FLOOR ${nextFloor}`,
      `♾ 无尽第 ${nextFloor} 层 · ${b.name}`,
      `${bossTag} · 敌血 ${hpPct}% ｜ 通关奖赏 +${shardBonus}碎片 +${coinBonus}金币 +1心`,
      nextFloor % 3 === 0 ? 'legendary' : 'epic'
    );
  }

  function resumeSavedRun() {
    const snap = XLY.Save.loadActiveRun();
    if (!snap || !XLY.BIOMES[snap.biomeId]) return false;
    setHubMode(false);
    state.biomeId = snap.biomeId;
    state.difficulty = snap.difficulty || 'normal';
    state.heatLevel = Number(snap.heatLevel) || 0;
    state.isDaily = Boolean(snap.isDaily);
    state.isEndless = Boolean(snap.isEndless);
    state.endlessFloor = snap.isEndless ? Math.max(1, Number(snap.endlessFloor) || 1) : 0;
    if (state.isEndless) {
      const wave = (snap.endless && snap.endless.wave) || state.endlessFloor || 1;
      state.endless = XLY.Combat.initEndlessState(wave);
      if (snap.endless) {
        state.endless.level = Math.max(1, Number(snap.endless.level) || 1);
        state.endless.xp = Math.max(0, Number(snap.endless.xp) || 0);
        state.endless.xpToNext = Math.max(10, Number(snap.endless.xpToNext) || 22);
        state.endless.totalTime = Math.max(0, Number(snap.endless.totalTime) || 0);
        state.endless.biomeCycleIdx = Math.max(0, Number(snap.endless.biomeCycleIdx) || 0);
      }
      if (!snap.floor || !snap.floor.rooms || !snap.floor.rooms.arena) {
        state.floor = XLY.Dungeon.createEndlessArenaFloor(wave, snap.biomeId);
      }
    } else {
      state.endless = null;
    }
    state.dailyDateKey = snap.dailyDateKey || null;
    state.dailySeed = snap.dailySeed || null;
    state.dailyMutator = snap.dailyMutator || null;
    state.kills = snap.kills || 0;
    state.route = snap.route;
    state.floor = snap.floor || null;

    const p = XLY.Combat.createPlayer(XLY.Save.data, state.difficulty);
    const sp = snap.player;
    if (sp.characterId && XLY.CHARACTERS && XLY.CHARACTERS[sp.characterId]) {
      p.characterId = sp.characterId;
    }
    p.hp = Math.max(1, Math.min(sp.maxHp || p.maxHp, sp.hp || p.hp));
    p.maxHp = sp.maxHp || p.maxHp;
    p.shield = sp.shield || 0;
    p.coins = sp.coins || 0;
    p.bombs = sp.bombs || 0;
    p.keys = sp.keys || 0;
    p.runShards = sp.runShards || 0;
    p.entropy = sp.entropy || 0;
    p.runDamageBonus = sp.runDamageBonus || 0;
    p.phoenixUsed = Boolean(sp.phoenixUsed);
    p.relics = Array.isArray(sp.relics) ? sp.relics.slice() : [];
    const refines = Array.isArray(sp.weaponRefines) ? sp.weaponRefines : [];
    const hydrated = (sp.weaponIds || []).map((id, idx) => {
      const base = XLY.WEAPONS[id] || (XLY.Indie && XLY.Indie.EVOLVED_WEAPONS && XLY.Indie.EVOLVED_WEAPONS[id]) || null;
      if (!base) return null;
      const rf = Math.max(0, Math.min(3, Math.floor(Number(refines[idx]) || 0)));
      return (XLY.WeaponUpgrade && XLY.WeaponUpgrade.cloneWeapon) ? XLY.WeaponUpgrade.cloneWeapon(base, rf) : { ...base, runRefine: rf };
    }).filter(Boolean);
    if (hydrated.length > 0) p.weapons = hydrated;
    p.activeWeaponIdx = Math.min(p.weapons.length - 1, Math.max(0, sp.activeWeaponIdx || 0));
    XLY.Combat.recomputeStats(p, XLY.Save.data);
    state.player = p;

    XLY.Audio.startBgm(state.biomeId);
    if (snap.mode === 'playing' && state.floor && state.floor.rooms && state.floor.rooms[state.floor.currentKey]) {
      const room = state.floor.rooms[state.floor.currentKey];
      enterRoom(state.floor.currentKey, null, true);
      if (room.cleared && Number.isFinite(sp.x) && Number.isFinite(sp.y)) {
        state.player.x = sp.x;
        state.player.y = sp.y;
        state.player.scarf.forEach((pt) => { pt.x = p.x; pt.y = p.y; });
      }
      state.mode = 'playing';
      XLY.UI.showScreen(null);
    } else {
      openRouteSelect(false);
    }
    return true;
  }

  function openRouteSelect(previewOnly) {
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    clearInputs();
    state.mode = previewOnly ? 'route_preview' : 'route';
    XLY.UI.renderRouteMap(state.route, state.player, previewOnly, (node) => enterRouteNode(node));
    XLY.UI.showScreen('screen-route');
  }

  function enterRouteNode(node) {
    // Update route state
    state.route.layers.forEach((l) => l.forEach((n) => { n.available = false; }));
    node.visited = true;
    state.route.currentNodeId = node.id;

    // Aegis battery grants shield on each new node
    if (state.player.stats.aegisBattery > 0) {
      state.player.shield += 2 * state.player.stats.aegisBattery;
    }

    const floorOpts = {
      ownedRelics: state.player.relics,
      ownedWeapons: state.player.weapons.map((w) => w.id),
      fortuneRank: XLY.Save.data.upgrades.fortune || 0,
      shopDiscount: state.player.stats.shopDiscount || 0
    };
    const dailyMutNode = state.isDaily && (node.type === 'combat' || node.type === 'elite' || node.type === 'gauntlet' || node.type === 'horde' || node.type === 'boss' || node.type === 'treasure');
    if (dailyMutNode && state.dailyMutator) floorOpts.forceMutator = state.dailyMutator;
    state.floor = (state.isDaily && state.dailySeed && XLY.Dungeon.withSeed)
      ? XLY.Dungeon.withSeed(`${state.dailySeed}:node:${node.id}`, () => XLY.Dungeon.generateStageFloor(state.biomeId, node.type, node.layer, floorOpts))
      : XLY.Dungeon.generateStageFloor(state.biomeId, node.type, node.layer, floorOpts);
    if (state.floor.mutator) {
      XLY.Save.recordCodex('mutators', state.floor.mutator);
    }
    if (XLY.City) {
      state.weather = XLY.City.pickWeatherForBiome(state.biomeId);
      if (!state.floorBounty || state.floorBounty.completed) {
        state.floorBounty = XLY.City.rollFloorBounty();
      }
    }

    enterRoom(state.floor.currentKey, null, true);
    state.mode = 'playing';
    XLY.Save.saveActiveRun(state);
    XLY.UI.showScreen(null);
    const mutObj = state.floor.mutator && XLY.MUTATORS ? XLY.MUTATORS[state.floor.mutator] : null;
    XLY.UI.showPickupBanner(
      `${XLY.BIOMES[state.biomeId].chapterLabel} · 第 ${node.layer + 1} 层${mutObj ? ` · ${mutObj.name}` : ''}`,
      `${node.icon} ${node.label}`,
      mutObj ? `${node.desc}｜词缀：${mutObj.desc}` : node.desc,
      node.type === 'boss' ? 'cursed' : (node.type === 'elite' || mutObj ? 'epic' : 'rare')
    );
    if (node.layer === 0 && XLY.Dialogue && XLY.StoryData) {
      const introId = `ch_${state.biomeId}_intro`;
      if (!XLY.Save.hasSeenStory(introId)) {
        clearInputs();
        XLY.Dialogue.startOnce(introId);
      }
    }
  }

  function enterRoom(roomKey, fromDir, skipAutoSave) {
    clearTempEffects();
    state.floor.currentKey = roomKey;
    const room = state.floor.rooms[roomKey];
    state.currentRoom = room;
    room.visited = true;

    if (fromDir && C.DOORS[fromDir]) {
      state.player.x = C.DOORS[fromDir].spawnX;
      state.player.y = C.DOORS[fromDir].spawnY;
    } else {
      state.player.x = C.CENTER_X;
      state.player.y = room.type === 'campfire' ? C.CENTER_Y + 120 : C.CENTER_Y;
      state.input.firing = false;
      if (XLY.Touch) XLY.Touch.resetInputs(state);
    }
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.dodgeTimer = 0;
    state.player.roomHitTaken = false;
    state.player.afterimages = [];
    state.player.scarf.forEach((pt) => { pt.x = state.player.x; pt.y = state.player.y; });
    state.transitionCooldown = 0.35;

    if (room.type === 'mystery' && !room._eventTriggered && XLY.Indie) {
      room._eventTriggered = true;
      openNarrativeEvent();
    }

    if (!room.cleared && (room.type === 'combat' || room.type === 'elite' || room.type === 'gauntlet' || room.type === 'horde' || room.type === 'boss')) {
      XLY.Combat.spawnEnemiesForRoom(state, room);
      if (room.type === 'boss') {
        const biome = XLY.BIOMES[state.biomeId] || XLY.BIOMES.vault;
        const bossDef = XLY.BOSSES[room.bossId || biome.bossId];
        XLY.Audio.startBgm(state.biomeId, 'boss');
        XLY.Audio.playBossEntrance();
        if (bossDef && XLY.UI.showBossIntro) XLY.UI.showBossIntro(bossDef);
        if (XLY.Dialogue) {
          const bossSceneId = `boss_${state.biomeId}_pre`;
          if (!XLY.Save.hasSeenStory(bossSceneId)) {
            clearInputs();
            if (XLY.Touch) XLY.Touch.resetInputs(state);
            XLY.Dialogue.startOnce(bossSceneId);
          }
        }
      } else {
        XLY.Audio.startBgm(state.biomeId, 'explore');
      }
    } else if (state.mode !== 'hub' && state.biomeId !== 'hub') {
      XLY.Audio.startBgm(state.biomeId, 'explore');
    }
    if (!skipAutoSave && state.mode === 'playing') XLY.Save.saveActiveRun(state);
    if (state.mode === 'playing') {
      state.zoneTransition = { timer: 0, duration: 0.42, title: '', sub: '', color: '#38bdf8' };
    }
    XLY.UI.updateHud(state);
    if (miniCtx) XLY.Renderer.renderMinimap(miniCtx, state.floor, state.floor.currentKey, state.floor.mutator, state);
  }

  function checkDoorTransitions() {
    if (state.transitionCooldown > 0 || !state.currentRoom || !state.currentRoom.cleared) return;
    if (XLY.Hub && XLY.Hub.isActivityActive && XLY.Hub.isActivityActive(state)) return;
    const p = state.player;
    const room = state.currentRoom;
    Object.keys(room.doors).forEach((dir) => {
      const info = room.doors[dir];
      if (!info.revealed) return;
      const d = C.DOORS[dir];
      const dx = d.col * C.TILE_SIZE + 32;
      const dy = d.row * C.TILE_SIZE + 32;
      if (Math.hypot(p.x - dx, p.y - dy) < 44) {
        if (state.mode === 'hub') {
          if (switchHubZone(info.target, dir) === false) {
            state.transitionCooldown = 0.6;
          }
        } else {
          XLY.Audio.playDoorOpen();
          enterRoom(info.target, dir);
        }
      }
    });
  }

  let retreatConfirmTimer = null;

  function handleEnterPortal(portal) {
    if (!portal || portal.used) return;
    portal.used = true;
    if (state.isEndless) {
      advanceEndlessFloor();
      return;
    }
    if (portal.isBossVictory) {
      finishRun(true);
      return;
    }
    // Unlock next connected nodes
    if (state.route) {
      const nodeMap = {};
      state.route.layers.forEach((l) => l.forEach((n) => { nodeMap[n.id] = n; }));
      const cur = nodeMap[state.route.currentNodeId];
      if (cur) {
        let unlocked = 0;
        cur.nextIds.forEach((id) => {
          if (nodeMap[id]) {
            nodeMap[id].available = true;
            unlocked++;
          }
        });
        if (unlocked === 0 && cur.layer < state.route.layers.length - 1) {
          state.route.layers[cur.layer + 1].forEach((n) => { n.available = true; });
        }
      }
    }
    openRouteSelect(false);
    XLY.Save.saveActiveRun(state);
  }

  function startDefeatSequence() {
    if (state.mode === 'defeating' || state.mode === 'end') return;
    state.mode = 'defeating';
    clearInputs();
    if (XLY.Touch) XLY.Touch.resetInputs(state);
    if (XLY.Combat && XLY.Combat.triggerCharacterDefeatFx) {
      XLY.Combat.triggerCharacterDefeatFx(state);
    } else {
      finishRun(false);
    }
  }

  function finishRun(victory) {
    if (state.mode === 'end') return;
    cleanupMultiplayer(true);
    state.mode = 'end';
    state.input.firing = false;
    if (XLY.Touch) XLY.Touch.resetInputs(state);

    const save = XLY.Save.data;
    save.shards += state.player.runShards;
    if (state.isEndless) {
      XLY.Save.recordEndlessProgress(state.endlessFloor || 1, state.kills || 0, state.player.characterId);
    }
    const rank = XLY.Progression && XLY.Progression.computeRunRank ? XLY.Progression.computeRunRank(victory, state) : null;
    let droppedKey = null;
    let isNewKey = false;
    if (victory) {
      save.clearedBiomes[state.biomeId] = (save.clearedBiomes[state.biomeId] || 0) + 1;
      if (!save.bestHeat) save.bestHeat = {};
      save.bestHeat[state.biomeId] = Math.max(save.bestHeat[state.biomeId] || 0, state.heatLevel || 0);
      if (!save.stats) save.stats = {};
      save.stats.maxHeatClear = Math.max(save.stats.maxHeatClear || 0, state.heatLevel || 0);
      if (rank && (rank.grade === 'S' || rank.grade === 'S+')) {
        XLY.Save.addStat('sRankClears', 1);
      }
      if (state.isDaily && state.dailyDateKey) {
        if (!save.dailyBest) save.dailyBest = {};
        const prev = save.dailyBest[state.dailyDateKey];
        const nextScore = rank ? rank.score : 0;
        if (!prev || nextScore >= (prev.score || 0)) {
          save.dailyBest[state.dailyDateKey] = { score: nextScore, grade: rank ? rank.grade : 'B', kills: state.kills, clearedAt: Date.now() };
        }
        XLY.Save.addStat('dailyClears', 1);
      }
      if (state.difficulty === 'nightmare' || state.difficulty === 'hell' || state.difficulty === 'abyssal') {
        XLY.Save.addStat('nightmareClears', 1);
      }
      if (state.difficulty === 'hell' || state.difficulty === 'abyssal') {
        XLY.Save.addStat('hellClears', 1);
      }
      if (state.difficulty === 'abyssal') {
        XLY.Save.addStat('abyssalClears', 1);
      }
      if (XLY.Progression && XLY.Progression.CHAPTER_UNLOCK_RULES) {
        const rule = XLY.Progression.CHAPTER_UNLOCK_RULES[state.biomeId];
        if (rule && rule.dropsKey) {
          isNewKey = XLY.Save.grantKey(rule.dropsKey);
          droppedKey = XLY.CHAPTER_KEYS ? XLY.CHAPTER_KEYS[rule.dropsKey] : null;
        }
      }
      XLY.Audio.playVictoryFanfare();
    }
    XLY.Save.clearActiveRun();
    XLY.Save.persist(save);
    checkAchievements();

    const idx = XLY.BIOME_ORDER.indexOf(state.biomeId);
    const nextBiomeId = idx >= 0 && idx < XLY.BIOME_ORDER.length - 1 ? XLY.BIOME_ORDER[idx + 1] : null;
    const showEndNow = () => {
      XLY.UI.renderEnd(victory, state, nextBiomeId, {
        droppedKey,
        isNewKey,
        rank,
        onExtracted: () => checkAchievements()
      });
      XLY.UI.showScreen('screen-end');
    };
    const clearSceneId = `ch_${state.biomeId}_clear`;
    if (victory && XLY.Dialogue && !XLY.Save.hasSeenStory(clearSceneId)) {
      XLY.Dialogue.startOnce(clearSceneId, { onComplete: showEndNow });
    } else {
      showEndNow();
    }
  }

  function bindEvents() {
    const $ = XLY.UI.$;

    // Difficulty buttons (both title & chapter screens)
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        XLY.Audio.unlock();
        XLY.Audio.playUiClick();
        const diff = btn.dataset.diff;
        XLY.Save.data.settings.difficulty = diff;
        XLY.Save.persist(XLY.Save.data);
        state.difficulty = diff;
        XLY.UI.syncDifficultyButtons(diff);
      });
    });

    // Hero Name customizer (Title & Profile)
    const applyHeroName = (val) => {
      XLY.Save.setHeroName(val);
      XLY.UI.syncHeroName();
    };
    $('input-hero-name').addEventListener('change', (e) => applyHeroName(e.target.value));
    $('input-hero-name').addEventListener('blur', (e) => applyHeroName(e.target.value));
    $('btn-random-name').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      const pick = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
      applyHeroName(pick);
    });
    $('btn-profile-random').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      const pick = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)];
      $('profile-hero-name').value = pick;
    });
    $('btn-profile-save-name').addEventListener('click', () => {
      XLY.Audio.playBuy();
      applyHeroName($('profile-hero-name').value);
      renderProfileView();
      $('profile-msg').style.color = '#6ee7b7';
      $('profile-msg').textContent = `已更名为「${XLY.Save.getHeroName()}」并自动存档！`;
    });
    const doRedeemCode = () => {
      const input = $('redeem-code-input');
      const msg = $('redeem-msg');
      if (!input || !msg) return;
      const res = XLY.Save.redeemCode(input.value);
      if (res.ok) {
        XLY.Audio.playVictoryFanfare();
        msg.style.color = '#6ee7b7';
        msg.textContent = `${res.title}：${res.message}`;
        input.value = '';
        applySaveSlotRefresh();
        renderProfileView();
      } else {
        XLY.Audio.playUiClick();
        msg.style.color = '#fb7185';
        msg.textContent = res.error;
      }
    };
    $('btn-redeem-code').addEventListener('click', doRedeemCode);
    $('redeem-code-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        doRedeemCode();
      }
    });
    $('btn-title-character').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openCharacterModal('title');
    });
    $('btn-worldmap-character').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      openCharacterModal('chapters');
    });
    $('btn-hub-character').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      openCharacterModal('hub');
    });
    $('btn-hub-endless').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      startEndlessRun();
    });
    $('btn-title-endless').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      startEndlessRun();
    });
    $('btn-title-mp').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openMpModal('title');
    });
    $('btn-hub-mp').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openMpModal('hub');
    });
    $('mp-tab-coop').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      mpLobbyMode = 'coop';
      if (XLY.UI.setMpLobbyMode) XLY.UI.setMpLobbyMode('coop');
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: 'coop' });
    });
    $('mp-tab-pvp').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      mpLobbyMode = 'pvp';
      if (XLY.UI.setMpLobbyMode) XLY.UI.setMpLobbyMode('pvp');
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: 'pvp' });
    });
    $('btn-mp-create').addEventListener('click', async () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      if (!XLY.Multiplayer) return;
      const biomeId = ($('mp-biome-select') && $('mp-biome-select').value) || 'vault';
      setMpMsg('正在创建公网远程房间…', true);
      let res = XLY.Multiplayer.createCloudRoom
        ? await XLY.Multiplayer.createCloudRoom({ mode: mpLobbyMode, biomeId })
        : { ok: false };
      if (!res || !res.ok) {
        res = await XLY.Multiplayer.createRoom({ mode: mpLobbyMode, biomeId });
      }
      if (res && res.ok) {
        const modeText = res.transport === 'cloud'
          ? '🌐 公网远程房间已就绪！点击「复制码」或「复制邀请链接」发给好友即可跨网直连'
          : (res.transport === 'relay' ? '局域网中继房间已创建' : '同浏览器双开房间已创建');
        setMpMsg(`${modeText}（房间码：${res.code}）`, true);
      } else {
        setMpMsg('创建房间失败：请检查网络连接，或使用下方局域网 / AI 对战。', false);
      }
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
    });
    $('btn-mp-join').addEventListener('click', async () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      if (!XLY.Multiplayer) return;
      const code = ($('input-mp-join-code') && $('input-mp-join-code').value) ? $('input-mp-join-code').value.trim().toUpperCase() : '';
      if (!code) {
        setMpMsg('请先输入好友发来的 6 位房间码（如 XLY482）。', false);
        return;
      }
      const biomeId = ($('mp-biome-select') && $('mp-biome-select').value) || 'vault';
      setMpMsg(`正在加入远程房间 ${code}…`, true);
      const res = XLY.Multiplayer.joinCloudRoom
        ? await XLY.Multiplayer.joinCloudRoom(code, { mode: mpLobbyMode, biomeId })
        : await XLY.Multiplayer.joinRoom(code, { mode: mpLobbyMode, biomeId });
      if (res && res.ok) {
        if (res.mode) mpLobbyMode = res.mode;
        setMpMsg(`🌐 已进入远程房间 ${res.code}！握手成功后，房主点开战将自动同步进入战场。`, true);
      } else {
        setMpMsg(`加入失败：${(res && res.error) || '请检查网络或房间码是否正确'}`, false);
      }
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
    });
    $('btn-mp-create-lan').addEventListener('click', async () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      if (!XLY.Multiplayer) return;
      const biomeId = ($('mp-biome-select') && $('mp-biome-select').value) || 'vault';
      const res = await XLY.Multiplayer.createRoom({ mode: mpLobbyMode, biomeId, transport: 'auto' });
      if (res && res.ok) {
        setMpMsg(`🏠 已创建${res.transport === 'relay' ? '局域网中继' : '同机双开'}房间 ${res.code}！`, true);
      } else {
        setMpMsg('创建局域网房间失败，请先连接局域网主机或使用上方远程房间。', false);
      }
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
    });
    $('btn-mp-join-lan').addEventListener('click', async () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      if (!XLY.Multiplayer) return;
      const code = ($('input-mp-join-code') && $('input-mp-join-code').value) ? $('input-mp-join-code').value.trim().toUpperCase() : '';
      const biomeId = ($('mp-biome-select') && $('mp-biome-select').value) || 'vault';
      const res = await XLY.Multiplayer.joinRoom(code, { mode: mpLobbyMode, biomeId, transport: 'auto' });
      if (res && res.ok) {
        if (res.mode) mpLobbyMode = res.mode;
        setMpMsg(`🏠 已加入局域网/双开房间 ${res.code}！`, true);
      } else {
        setMpMsg(`加入局域网房间失败：${(res && res.error) || '房间不存在'}`, false);
      }
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
    });
    const copyTextFallback = async (txt, okLabel) => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(txt);
          setMpMsg(`✅ ${okLabel}：${txt}`, true);
          return;
        }
      } catch {}
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); setMpMsg(`✅ ${okLabel}：${txt}`, true); }
      catch { setMpMsg(`请手动复制：${txt}`, true); }
      document.body.removeChild(ta);
    };
    $('btn-mp-copy-code').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      const sess = XLY.Multiplayer && XLY.Multiplayer.getSession ? XLY.Multiplayer.getSession() : null;
      if (sess && sess.code) copyTextFallback(sess.code, '已复制房间码');
    });
    $('btn-mp-copy-link').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      const sess = XLY.Multiplayer && XLY.Multiplayer.getSession ? XLY.Multiplayer.getSession() : null;
      if (sess && sess.code && XLY.Multiplayer.buildInviteUrl) {
        copyTextFallback(XLY.Multiplayer.buildInviteUrl(sess.code), '已复制邀请链接（好友点开自动进房）');
      }
    });
    $('btn-mp-probe-relay').addEventListener('click', async () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      if (!XLY.Multiplayer) return;
      const urlInput = $('input-mp-relay-url');
      const rawUrl = urlInput ? urlInput.value.trim() : '';
      const targetBase = XLY.Multiplayer.setRelayBase ? XLY.Multiplayer.setRelayBase(rawUrl) : rawUrl;
      setMpMsg(`正在连接局域网主机 ${targetBase || '当前站点'}…`, true);
      const res = await XLY.Multiplayer.probeRelay(targetBase);
      if (res && res.ok) {
        setMpMsg(`✅ 已连通局域网中继 ${res.baseUrl}（当前活跃房间 ${res.rooms || 0}），可以直接创建或加入房间！`, true);
      } else {
        setMpMsg(`无法连通 ${targetBase || '默认地址'}，请确认同一 Wi-Fi 且电脑已打开游戏 EXE / server.mjs（端口 18765 或 8765）。`, false);
      }
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
    });
    $('btn-mp-disconnect').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      cleanupMultiplayer(true);
      setMpMsg('已断开联机房间。', true);
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
    });
    $('btn-mp-p2p-offer').addEventListener('click', async () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      if (!XLY.Multiplayer) return;
      setMpMsg('正在收集公网 WebRTC ICE 候选地址…', true);
      const biomeId = ($('mp-biome-select') && $('mp-biome-select').value) || 'vault';
      const res = await XLY.Multiplayer.createP2POffer({ mode: mpLobbyMode, biomeId });
      if (res && res.ok) {
        const box = $('mp-p2p-code');
        if (box) box.value = res.offerCode;
        setMpMsg('公网邀请码已生成！复制发给好友，对方生成应答码后粘贴回此处点击「接受邀请/应答码」。', true);
      } else {
        setMpMsg(`生成邀请码失败：${(res && res.error) || '浏览器不支持 WebRTC'}`, false);
      }
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
    });
    $('btn-mp-p2p-accept').addEventListener('click', async () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      if (!XLY.Multiplayer) return;
      const box = $('mp-p2p-code');
      const raw = (box && box.value) ? box.value.trim() : '';
      if (!raw) {
        setMpMsg('请先在文本框内粘贴 XLY-OFFER:... 或 XLY-ANSWER:... 联机码。', false);
        return;
      }
      if (raw.startsWith('XLY-ANSWER:')) {
        const res = await XLY.Multiplayer.acceptP2PAnswer(raw);
        if (res && res.ok) setMpMsg('P2P 应答码已确认，直连通道建立中！', true);
        else setMpMsg(`应答码无效：${(res && res.error) || '请确认已先生成邀请码'}`, false);
      } else {
        const res = await XLY.Multiplayer.acceptP2POffer(raw);
        if (res && res.ok) {
          if (res.mode) mpLobbyMode = res.mode;
          if (box) box.value = res.answerCode;
          setMpMsg('已生成应答码！请将文本框中的 XLY-ANSWER:... 复制发回房主。', true);
        } else {
          setMpMsg(`邀请码无效：${(res && res.error) || '格式错误'}`, false);
        }
      }
      if (XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
    });
    $('btn-mp-start-match').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      const biomeId = ($('mp-biome-select') && $('mp-biome-select').value) || 'vault';
      startMultiplayerMatch(mpLobbyMode, { biomeId, useBot: false });
    });
    $('btn-mp-start-bot').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      const biomeId = ($('mp-biome-select') && $('mp-biome-select').value) || 'vault';
      startMultiplayerMatch(mpLobbyMode, { biomeId, useBot: true });
    });
    $('btn-mp-close').addEventListener('click', () => closeMpModal());
    if (XLY.Multiplayer && XLY.Multiplayer.onStateChange && !mpUnsubscribe) {
      mpUnsubscribe = XLY.Multiplayer.onStateChange(() => {
        if (state.mode === 'mp_lobby' && XLY.UI.renderMpLobby) {
          XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
        }
      });
    }
    if (XLY.Multiplayer && XLY.Multiplayer.onMatchStart) {
      XLY.Multiplayer.onMatchStart((pkt) => {
        const mode = pkt && pkt.mode === 'pvp' ? 'pvp' : 'coop';
        const biomeId = (pkt && pkt.biomeId) || 'vault';
        mpLobbyMode = mode;
        startMultiplayerMatch(mode, { biomeId, useBot: false, fromRemoteStart: true });
      });
    }
    if (XLY.Multiplayer && XLY.Multiplayer.onRoomSync) {
      XLY.Multiplayer.onRoomSync((pkt) => {
        if (!pkt || !pkt.roomKey || state.mode !== 'playing' || !state.mp || state.mp.mode !== 'coop') return;
        if (state.floor && state.floor.rooms && state.floor.rooms[pkt.roomKey] && state.floor.currentKey !== pkt.roomKey) {
          state.floor.currentKey = pkt.roomKey;
          state.currentRoom = state.floor.rooms[pkt.roomKey];
          state.mp._lastRoomKey = pkt.roomKey;
          if (state.player) {
            state.player.x = Number.isFinite(pkt.px) && pkt.px > 80 ? pkt.px : C.CENTER_X;
            state.player.y = Number.isFinite(pkt.py) && pkt.py > 80 ? pkt.py : C.CENTER_Y;
          }
          if (XLY.Combat && XLY.Combat.addFloat && state.player) {
            XLY.Combat.addFloat(state, state.player.x, state.player.y - 38, '🤝 已同步至队友房间', '#38bdf8', 15);
          }
        }
      });
    }
    $('btn-chapters-endless').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      startEndlessRun();
    });
    $('btn-characters-close').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      if (charReturnTarget === 'title') {
        state.mode = 'title';
        XLY.UI.renderTitleResume();
        XLY.UI.showScreen('screen-title');
      } else if (charReturnTarget === 'chapters') {
        state.mode = 'chapters';
        XLY.UI.renderChapters((id) => startChapter(id));
        XLY.UI.showScreen('screen-chapters');
      } else {
        enterHub();
      }
    });
    $('btn-title-profile').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openProfileModal('title');
    });
    $('btn-sanctuary-profile').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      openProfileModal('sanctuary');
    });
    $('btn-profile-close').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      if (profileReturnTarget === 'title') {
        state.mode = 'title';
        XLY.UI.renderTitleResume();
        XLY.UI.showScreen('screen-title');
      } else if (profileReturnTarget === 'sanctuary') {
        state.mode = 'sanctuary';
        XLY.UI.renderSanctuary(() => startChapter('vault'));
        XLY.UI.showScreen('screen-sanctuary');
      } else {
        enterHub();
      }
    });

    // City Builder & Abyssal Boon Draft controls
    $('btn-open-city').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openCityModal('title');
    });
    $('btn-hub-plaza').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      switchHubZone('hub');
    });
    $('btn-hub-city').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      switchHubZone('hub_citadel');
    });
    $('btn-hub-freebuild').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openFreeBuildDock();
    });
    $('hub-event-pill').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      if (state.hubEvent && !state.hubEvent.resolved && state.hubEvent.zoneKey) {
        switchHubZone(state.hubEvent.zoneKey);
      }
    });
    $('btn-hub-kitchen').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      switchHubZone('hub_kitchen');
    });
    $('btn-hub-leisure').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      switchHubZone('hub_fishing');
    });
    $('wad-close').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      if (XLY.UI.closeWorldActionDock) XLY.UI.closeWorldActionDock();
      state.wadAnchor = null;
    });
    $('btn-city-goto-map').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      enterHub({ zone: 'hub_citadel', silent: true });
    });
    $('btn-leisure-goto-fish').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      enterHub({ zone: 'hub_fishing', silent: true });
    });
    $('btn-leisure-goto-cook').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      enterHub({ zone: 'hub_kitchen', silent: true });
    });
    $('btn-leisure-close').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      enterHub({ preservePos: true, silent: true });
    });
    ['fish', 'cook', 'evo'].forEach((tab) => {
      $(`leisure-tab-${tab}`).addEventListener('click', () => {
        XLY.Audio.playUiClick();
        XLY.UI.setLeisureTab(tab);
        XLY.UI.renderLeisureModal({
          onReel: () => reelFishNow(),
          onChanged: () => {
            if (state.player && XLY.Combat) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
          }
        });
      });
    });
    $('btn-event-leave').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      state.mode = 'playing';
      XLY.UI.showScreen(null);
      XLY.Save.saveActiveRun(state);
    });
    $('btn-city-close').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      if (cityReturnTarget === 'title') {
        state.mode = 'title';
        XLY.UI.renderTitleResume();
        XLY.UI.showScreen('screen-title');
      } else {
        enterHub();
      }
    });
    // Unified top-right × close buttons & dark scrim backdrop click dismissal
    document.querySelectorAll('.modal-close-x').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const targetId = btn.dataset.closeTarget;
        const target = targetId ? $(targetId) : null;
        if (target && !target.classList.contains('hidden')) target.click();
      });
    });
    document.querySelectorAll('.screen').forEach((scr) => {
      if (scr.id === 'screen-boon') return;
      scr.addEventListener('click', (e) => {
        if (e.target !== scr) return;
        const closeBtn = scr.querySelector('.modal-close-x');
        if (closeBtn) closeBtn.click();
      });
    });
    // Backpack modal triggers & tabs
    $('btn-open-bag').addEventListener('click', () => {
      if (state.mode !== 'playing' && state.mode !== 'hub') return;
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openBagModal(state.mode);
    });
    $('btn-hub-bag').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openBagModal('hub');
    });
    $('btn-title-bag').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openBagModal('title');
    });
    $('btn-bag-close').addEventListener('click', () => closeBagModal());
    ['materials', 'gear', 'keys', 'stash'].forEach((tab) => {
      $(`bag-tab-${tab}`).addEventListener('click', () => {
        XLY.Audio.playUiClick();
        XLY.UI.setBagTab(tab);
        XLY.UI.renderBagModal(state);
      });
    });
    $('btn-city-harvest').addEventListener('click', () => {
      if (!XLY.City) return;
      const r = XLY.City.harvestProduction(XLY.Save.data);
      const m = $('city-msg');
      if (r.ok) {
        XLY.Audio.playVictoryFanfare();
        if (m) {
          m.style.color = '#6ee7b7';
          m.textContent = `收获 ${r.cycles} 轮产出：🪵+${r.gain.wood} 🔩+${r.gain.alloy} ⚡+${r.gain.crystal} 🙏+${r.gain.faith}！`;
        }
        XLY.UI.renderCityModal({});
      } else if (m) {
        XLY.Audio.playUiClick();
        m.style.color = '#fb7185';
        m.textContent = r.error;
      }
    });
    ['build', 'folk', 'ritual'].forEach((tab) => {
      $(`city-tab-${tab}`).addEventListener('click', () => {
        XLY.Audio.playUiClick();
        XLY.UI.setCityTab(tab);
        XLY.UI.renderCityModal({
          onChanged: () => {
            if (state.player && XLY.Combat) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
          }
        });
      });
    });
    $('btn-boon-reroll').addEventListener('click', () => {
      if (state.mode !== 'boon' || (state.boonRerollsLeft || 0) <= 0) return;
      XLY.Audio.playUiClick();
      state.boonRerollsLeft--;
      if (state.isEndless) openEndlessUpgradeDraft(false);
      else openBoonDraft();
    });
    $('btn-boon-skip').addEventListener('click', () => {
      if (state.mode !== 'boon') return;
      XLY.Audio.playUiClick();
      state.mode = 'playing';
      XLY.UI.showScreen(null);
    });

    // Intro skip & replay, Tutorial triggers
    const introEl = $('screen-intro');
    if (introEl) {
      introEl.addEventListener('pointerdown', () => {
        if (state.mode !== 'intro') return;
        XLY.Audio.unlock();
        if (state.introTime >= 0.28) finishIntro(true);
      });
    }
    $('btn-intro-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      finishIntro(true);
    });
    $('btn-replay-intro').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      startIntro();
    });
    $('btn-start-tutorial').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      enterHub({ startTutorial: true });
    });
    $('btn-hub-tutorial').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      startTutorial();
    });
    $('btn-tut-skip').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      stopTutorial(false);
    });
    $('btn-tut-action').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      if (!state.tutorial.ascended) grantTutorialAscension();
      else stopTutorial(true);
    });

    // Hub Quick Bar Buttons (instant shortcuts, bypass NPC banter)
    $('btn-hub-upgrade').addEventListener('click', () => handleHubInteract({ id: 'hub_upgrade' }, true));
    $('btn-hub-armory').addEventListener('click', () => { XLY.Audio.unlock(); XLY.Audio.playUiClick(); openArmoryModal('hub'); });
    $('btn-title-armory').addEventListener('click', () => { XLY.Audio.unlock(); XLY.Audio.playUiClick(); openArmoryModal('title'); });
    $('btn-sanctuary-armory').addEventListener('click', () => { XLY.Audio.playUiClick(); openArmoryModal('sanctuary'); });
    $('btn-pause-armory').addEventListener('click', () => { XLY.Audio.playUiClick(); openArmoryModal('pause'); });
    $('btn-armory-close').addEventListener('click', () => closeArmoryModal());
    document.querySelectorAll('#armory-filter-tabs .armory-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        XLY.Audio.playUiClick();
        if (XLY.UI.setArmoryFilter) XLY.UI.setArmoryFilter(btn.dataset.filter);
        if (XLY.UI.renderArmoryModal) {
          XLY.UI.renderArmoryModal(state, {
            inRun: armoryReturnMode === 'pause',
            onChanged: () => {
              if (state.player && XLY.Combat) XLY.Combat.recomputeStats(state.player, XLY.Save.data);
              XLY.UI.updateHud(state);
            },
            onEquipHub: (wid) => {
              const w = XLY.WEAPONS[wid];
              if (!w || !state.player) return;
              state.player.weapons[state.player.activeWeaponIdx] = (XLY.WeaponUpgrade && XLY.WeaponUpgrade.cloneWeapon) ? XLY.WeaponUpgrade.cloneWeapon(w, 0) : { ...w, runRefine: 0 };
              XLY.Audio.playRelic();
              XLY.UI.updateHud(state);
            }
          });
        }
      });
    });
    $('btn-hub-skills').addEventListener('click', () => openProgression('skills', 'hub'));
    $('btn-hub-stash').addEventListener('click', () => openProgression('stash', 'hub'));
    $('btn-hub-codex').addEventListener('click', () => handleHubInteract({ id: 'hub_codex' }, true));
    $('btn-hub-profile').addEventListener('click', () => handleHubInteract({ id: 'hub_terminal' }, true));
    $('btn-hub-controls').addEventListener('click', () => openControlsModal('hub', state.isTouchMode ? 'touch' : 'keys'));
    $('btn-hub-menu-toggle').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      const wrap = document.querySelector('#hub-bar .hub-bar-btns');
      const tBtn = $('btn-hub-menu-toggle');
      if (wrap) {
        const isCollapsed = wrap.classList.toggle('collapsed');
        if (tBtn) tBtn.textContent = isCollapsed ? '快捷 ▾' : '收起 ▴';
      }
    });
    $('btn-open-controls').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      openControlsModal('title', state.isTouchMode ? 'touch' : 'keys');
    });
    $('btn-pause-controls').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      openControlsModal('pause', state.isTouchMode ? 'touch' : 'keys');
    });
    document.querySelectorAll('#ctrl-tabs .codex-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        XLY.Audio.playUiClick();
        activeControlsTab = btn.dataset.tab || 'touch';
        capturingKeyAction = null;
        refreshControlsModal();
      });
    });
    $('ctrl-touch-mode').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      const order = ['auto', 'on', 'off'];
      const cur = XLY.Save.data.settings.touchMode || 'auto';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      XLY.Save.data.settings.touchMode = next;
      XLY.Save.persist(XLY.Save.data);
      if (XLY.Touch) XLY.Touch.applyTouchMode(state, next);
      refreshControlsModal();
    });
    $('ctrl-auto-aim').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      XLY.Save.data.settings.autoAim = XLY.Save.data.settings.autoAim === false;
      XLY.Save.persist(XLY.Save.data);
      refreshControlsModal();
    });
    const cycleRenderQuality = () => {
      const order = ['ultra', 'high', 'standard'];
      const cur = (XLY.Save.data.settings && XLY.Save.data.settings.renderQuality) || 'ultra';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      XLY.Save.setRenderQuality(next);
      syncCanvasResolutions();
    };
    $('ctrl-quality').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      cycleRenderQuality();
      refreshControlsModal();
    });
    $('toggle-quality').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      cycleRenderQuality();
      XLY.UI.renderPause(state);
    });
    const toggleLighting = () => {
      const cur = !(XLY.Save.data.settings && XLY.Save.data.settings.lightingEnabled === false);
      XLY.Save.setLightingEnabled(!cur);
      if (XLY.Renderer && XLY.Renderer.clearCaches) XLY.Renderer.clearCaches();
    };
    $('ctrl-lighting').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      toggleLighting();
      refreshControlsModal();
    });
    $('toggle-lighting').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      toggleLighting();
      XLY.UI.renderPause(state);
    });
    $('btn-enter-layout-editor').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      startLayoutEdit('controls');
    });
    document.querySelectorAll('.ctrl-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!XLY.Touch) return;
        XLY.Audio.playBuy();
        const ori = XLY.Touch.getOrientation();
        const presetLayout = XLY.Touch.getDefaultLayout(ori, btn.dataset.preset);
        const curRaw = XLY.Save.getTouchLayoutRaw(ori);
        XLY.Save.setTouchLayout(ori, presetLayout, curRaw.opacity);
        XLY.Touch.applyTouchLayout();
        refreshControlsModal();
      });
    });
    $('ctrl-opacity-slider').addEventListener('input', (e) => {
      if (!XLY.Touch) return;
      const op = Math.max(0.3, Math.min(1.0, Number(e.target.value) / 100));
      const ori = XLY.Touch.getOrientation();
      const eff = XLY.Touch.getEffectiveLayout(ori);
      XLY.Save.setTouchLayout(ori, eff.layout, op);
      XLY.Touch.applyTouchLayout();
      const opVal = $('ctrl-opacity-val');
      if (opVal) opVal.textContent = `${Math.round(op * 100)}%`;
    });
    $('btn-ctrl-reset-layout').addEventListener('click', () => {
      if (!XLY.Touch) return;
      XLY.Audio.playUiClick();
      XLY.Save.resetTouchLayout(XLY.Touch.getOrientation());
      XLY.Touch.applyTouchLayout();
      refreshControlsModal();
    });
    $('btn-reset-keybinds').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      XLY.Save.resetKeybinds();
      capturingKeyAction = null;
      XLY.UI.syncKeybindLabels();
      refreshControlsModal();
    });
    $('btn-controls-close').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      closeControlsModal();
    });
    $('btn-hub-chapters').addEventListener('click', () => handleHubInteract({ id: 'hub_chapters' }, true));
    $('btn-worldmap-loadout').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      openProgression('skills', 'chapters');
    });
    $('btn-heat-minus').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      state.heatLevel = XLY.Save.setHeatLevel((XLY.Save.data.heatLevel || 0) - 1);
      XLY.UI.renderChapters((id) => startChapter(id));
    });
    $('btn-heat-plus').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      state.heatLevel = XLY.Save.setHeatLevel((XLY.Save.data.heatLevel || 0) + 1);
      XLY.UI.renderChapters((id) => startChapter(id));
    });
    $('btn-daily-run').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      startDailyRun();
    });
    document.querySelectorAll('#prog-tabs .codex-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        XLY.Audio.playUiClick();
        XLY.UI.renderProgression(btn.dataset.tab, () => checkAchievements());
      });
    });
    $('btn-prog-close').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      if (progReturnTarget === 'chapters') {
        state.mode = 'chapters';
        XLY.UI.renderChapters((id) => startChapter(id));
        XLY.UI.showScreen('screen-chapters');
      } else if (progReturnTarget === 'hub') {
        enterHub();
      } else {
        state.mode = 'title';
        XLY.UI.renderTitleResume();
        XLY.UI.showScreen('screen-title');
      }
    });
    document.querySelectorAll('#sanctuary-cat-tabs .sanctuary-cat-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        XLY.Audio.playUiClick();
        if (XLY.UI.setSanctuaryCat) XLY.UI.setSanctuaryCat(btn.dataset.cat);
        XLY.UI.renderSanctuary(() => startChapter('vault'));
      });
    });
    $('btn-hub-title').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      cleanupMultiplayer(true);
      setHubMode(false);
      XLY.Audio.stopBgm();
      state.mode = 'title';
      XLY.UI.renderTitleResume();
      XLY.UI.showScreen('screen-title');
    });

    $('btn-continue-run').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      resumeSavedRun();
    });

    $('btn-open-codex').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      state.prevMode = 'title';
      if (XLY.Codex) XLY.Codex.open('screen-title');
    });

    $('btn-open-lore').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      state.prevMode = 'title';
      if (XLY.Codex) XLY.Codex.open('screen-title', 'lore');
    });

    $('btn-sanctuary-codex').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      if (XLY.Codex) XLY.Codex.open('screen-sanctuary');
    });

    $('btn-pause-codex').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      if (XLY.Codex) XLY.Codex.open('screen-pause');
    });

    $('btn-codex-close').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      const target = XLY.Codex ? XLY.Codex.close() : 'screen-title';
      if (target === 'hub') { enterHub(); return; }
      if (target === 'screen-sanctuary') { state.mode = 'sanctuary'; XLY.UI.renderSanctuary(); }
      else if (target === 'screen-pause') { state.mode = 'pause'; XLY.UI.renderPause(state); }
      else { state.mode = 'title'; XLY.UI.renderTitleResume(); }
      XLY.UI.showScreen(target);
    });

    document.querySelectorAll('#codex-tabs .codex-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        XLY.Audio.playUiClick();
        if (XLY.Codex) XLY.Codex.setTab(btn.dataset.tab);
      });
    });

    // Save tools in Sanctuary
    let resetArmedTimer = null;
    $('btn-export-save').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      const code = XLY.Save.exportCode();
      const box = $('save-io-box');
      const txt = $('save-io-text');
      const msg = $('save-tools-msg');
      box.classList.remove('hidden');
      txt.value = code;
      txt.select();
      if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
        global.navigator.clipboard.writeText(code).then(() => {
          msg.textContent = '已复制存档码！';
        }).catch(() => {
          msg.textContent = '请手动全选复制上方存档码';
        });
      } else {
        msg.textContent = '请全选复制上方存档码';
      }
    });
    $('btn-import-save').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      $('save-io-box').classList.remove('hidden');
      $('save-io-text').value = '';
      $('save-tools-msg').textContent = '粘贴 XLY1:... 后点「确认导入」';
    });
    $('btn-save-io-apply').addEventListener('click', () => {
      const res = XLY.Save.importCode($('save-io-text').value);
      const msg = $('save-tools-msg');
      if (res.ok) {
        XLY.Audio.playBuy();
        msg.style.color = '#6ee7b7';
        msg.textContent = res.hasRun ? '存档与本局进度已恢复！' : '存档导入成功！';
        XLY.UI.renderSanctuary();
        XLY.UI.renderTitleResume();
      } else {
        msg.style.color = '#fb7185';
        msg.textContent = res.error;
      }
    });
    $('btn-save-io-close').addEventListener('click', () => {
      $('save-io-box').classList.add('hidden');
    });
    $('btn-reset-save').addEventListener('click', () => {
      const btn = $('btn-reset-save');
      if (!btn.dataset.armed) {
        btn.dataset.armed = '1';
        btn.textContent = '确认重置？';
        if (resetArmedTimer) clearTimeout(resetArmedTimer);
        resetArmedTimer = setTimeout(() => {
          delete btn.dataset.armed;
          btn.textContent = '重置存档';
        }, 3000);
        return;
      }
      delete btn.dataset.armed;
      btn.textContent = '重置存档';
      XLY.Save.reset();
      XLY.UI.renderSanctuary();
      XLY.UI.renderTitleResume();
      $('save-tools-msg').textContent = '已重置全部存档';
    });

    $('btn-save-now').addEventListener('click', () => {
      XLY.Audio.playBuy();
      XLY.Save.saveActiveRun(state);
      XLY.UI.renderPause(state);
    });

    $('btn-start-select').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      state.mode = 'chapters';
      XLY.UI.renderChapters((id) => startChapter(id));
      XLY.UI.showScreen('screen-chapters');
    });

    $('btn-quick-start').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      startChapter('vault');
    });

    $('btn-open-sanctuary').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      enterHub();
    });

    $('btn-open-help').addEventListener('click', () => {
      XLY.Audio.unlock(); XLY.Audio.playUiClick();
      state.prevMode = state.mode;
      state.mode = 'help';
      XLY.UI.showScreen('screen-help');
    });

    $('btn-help-close').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      state.mode = state.prevMode === 'playing' ? 'playing' : 'title';
      XLY.UI.showScreen(state.mode === 'title' ? 'screen-title' : null);
    });

    $('btn-sanctuary-back').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      enterHub();
    });
    $('btn-sanctuary-play').addEventListener('click', () => {
      XLY.Audio.playUiClick(); state.mode = 'chapters';
      XLY.UI.renderChapters((id) => startChapter(id));
      XLY.UI.showScreen('screen-chapters');
    });

    $('btn-chapters-back').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      if (state.prevMode === 'hub') { enterHub(); return; }
      state.mode = 'title'; XLY.UI.renderTitleResume(); XLY.UI.showScreen('screen-title');
    });
    $('btn-chapters-sanctuary').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      enterHub();
    });

    $('btn-route-close').addEventListener('click', () => {
      XLY.Audio.playUiClick(); state.mode = 'playing'; XLY.UI.showScreen(null);
    });
    $('btn-route-sanctuary').addEventListener('click', () => {
      const btn = $('btn-route-sanctuary');
      if (!btn.dataset.armed) {
        XLY.Audio.playUiClick();
        btn.dataset.armed = '1';
        btn.classList.add('btn-danger-confirm');
        btn.textContent = '再次点击确认撤离';
        if (retreatConfirmTimer) clearTimeout(retreatConfirmTimer);
        retreatConfirmTimer = setTimeout(() => {
          delete btn.dataset.armed;
          btn.classList.remove('btn-danger-confirm');
          btn.textContent = '撤回避难所';
          retreatConfirmTimer = null;
        }, 3000);
        return;
      }
      if (retreatConfirmTimer) {
        clearTimeout(retreatConfirmTimer);
        retreatConfirmTimer = null;
      }
      delete btn.dataset.armed;
      btn.classList.remove('btn-danger-confirm');
      btn.textContent = '撤回避难所';
      XLY.Audio.playUiClick();
      if (state.player && state.player.runShards > 0) {
        XLY.Save.data.shards += state.player.runShards;
        state.player.runShards = 0;
        XLY.Save.persist(XLY.Save.data);
      }
      XLY.Save.clearActiveRun();
      enterHub();
    });

    $('btn-open-route').addEventListener('click', () => {
      if (state.mode === 'playing') openRouteSelect(true);
    });
    $('btn-fullscreen').addEventListener('click', () => {
      XLY.Audio.unlock();
      if (XLY.Touch) XLY.Touch.toggleFullscreen();
    });
    $('btn-mute').addEventListener('click', () => {
      XLY.Audio.unlock();
      const muted = XLY.Audio.toggleMute();
      XLY.Save.data.settings.muted = muted;
      XLY.Save.persist(XLY.Save.data);
      XLY.UI.updateHud(state);
    });
    $('btn-pause').addEventListener('click', () => togglePause());
    $('btn-resume').addEventListener('click', () => togglePause());
    $('btn-restart-run').addEventListener('click', () => startChapter(state.biomeId));
    $('btn-quit-sanctuary').addEventListener('click', () => {
      if (state.player && state.player.runShards > 0) {
        XLY.Save.data.shards += state.player.runShards;
        XLY.Save.persist(XLY.Save.data);
      }
      XLY.Save.clearActiveRun();
      enterHub();
    });

    $('vol-sfx').addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      XLY.Save.data.settings.sfxVol = v;
      XLY.Audio.configure(XLY.Save.data.settings);
      XLY.Save.persist(XLY.Save.data);
    });
    $('vol-bgm').addEventListener('input', (e) => {
      const v = Number(e.target.value) / 100;
      XLY.Save.data.settings.bgmVol = v;
      XLY.Audio.configure(XLY.Save.data.settings);
      XLY.Save.persist(XLY.Save.data);
    });
    $('toggle-touch-ui').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      const order = ['auto', 'on', 'off'];
      const cur = XLY.Save.data.settings.touchMode || 'auto';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      XLY.Save.data.settings.touchMode = next;
      XLY.Save.persist(XLY.Save.data);
      if (XLY.Touch) XLY.Touch.applyTouchMode(state, next);
      XLY.UI.renderPause(state);
    });
    $('toggle-auto-aim').addEventListener('click', () => {
      XLY.Audio.playUiClick();
      const cur = XLY.Save.data.settings.autoAim !== false;
      XLY.Save.data.settings.autoAim = !cur;
      XLY.Save.persist(XLY.Save.data);
      XLY.UI.renderPause(state);
    });

    // Clickable/tappable HUD weapon slots, skills, and interact prompt
    const isActive = () => state.mode === 'playing' || state.mode === 'hub';
    [0, 1].forEach((idx) => {
      $(`slot-weapon-${idx}`).addEventListener('click', () => {
        if (!isActive() || !state.player || !state.player.weapons[idx]) return;
        XLY.Audio.unlock();
        XLY.Combat.switchWeapon(state, idx);
      });
    });
    $('skill-dodge').addEventListener('click', () => {
      if (!isActive()) return;
      XLY.Audio.unlock();
      const mx = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0) + (state.input.moveX || 0);
      const my = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0) + (state.input.moveY || 0);
      XLY.Combat.triggerDodge(state, mx, my);
    });
    $('skill-slash').addEventListener('click', () => {
      if (!isActive()) return;
      XLY.Audio.unlock();
      XLY.Combat.triggerSlash(state);
    });
    $('skill-secret').addEventListener('click', () => {
      if (!isActive()) return;
      XLY.Audio.unlock();
      if (XLY.Combat.triggerSecretSkill) XLY.Combat.triggerSecretSkill(state);
    });
    $('skill-overdrive').addEventListener('click', () => {
      if (!isActive()) return;
      XLY.Audio.unlock();
      XLY.Combat.triggerOverdrive(state);
    });
    $('skill-bomb').addEventListener('click', () => {
      if (!isActive()) return;
      XLY.Audio.unlock();
      XLY.Combat.triggerBomb(state);
    });
    $('interact-prompt').addEventListener('click', () => {
      if (!isActive()) return;
      XLY.Audio.unlock();
      XLY.Combat.interactNearest(state);
    });
    document.addEventListener('click', () => {
      const tt = $('relic-tooltip');
      if (tt) tt.classList.add('hidden');
    });

    $('btn-end-sanctuary').addEventListener('click', () => {
      enterHub();
    });
    $('btn-end-retry').addEventListener('click', () => {
      if (lastMpConfig && state.floor && state.floor.isPvp) {
        startMultiplayerMatch('pvp', lastMpConfig);
      } else if (state.isEndless) {
        startEndlessRun();
      } else if (state.isDaily) {
        startDailyRun();
      } else {
        startChapter(state.biomeId);
      }
    });
    $('btn-end-next-chapter').addEventListener('click', () => {
      const idx = XLY.BIOME_ORDER.indexOf(state.biomeId);
      const next = XLY.BIOME_ORDER[idx + 1] || 'vault';
      if (XLY.Progression && !XLY.Progression.getChapterUnlockState(next, XLY.Save.data).unlocked) {
        if (XLY.UI.setSelectedChapter) XLY.UI.setSelectedChapter(next);
        state.mode = 'chapters';
        XLY.UI.renderChapters((id) => startChapter(id));
        XLY.UI.showScreen('screen-chapters');
        return;
      }
      startChapter(next);
    });

    // Keyboard controls
    global.addEventListener('keydown', (e) => {
      if (state.mode === 'intro') {
        if (state.introTime >= 0.28) {
          e.preventDefault();
          finishIntro(true);
        }
        return;
      }
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea') return;
      if (XLY.Dialogue && XLY.Dialogue.isOpen()) {
        XLY.Dialogue.handleKey(e);
        return;
      }
      const k = e.key.toLowerCase();
      if (state.mode === 'leisure' && k === ' ') {
        e.preventDefault();
        reelFishNow();
        return;
      }
      if (state.mode === 'layout_edit') {
        if (k === 'escape' && XLY.Touch) {
          e.preventDefault();
          XLY.Touch.exitLayoutEditor(false);
        }
        return;
      }
      if (state.mode === 'controls') {
        if (capturingKeyAction) {
          e.preventDefault();
          if (k === 'escape') {
            capturingKeyAction = null;
            refreshControlsModal();
            return;
          }
          const res = XLY.Save.setKeybind(capturingKeyAction, e.key);
          if (res.ok) {
            XLY.Audio.playBuy();
            capturingKeyAction = null;
            XLY.UI.syncKeybindLabels();
            refreshControlsModal();
          } else {
            const hintEl = $('keybind-hint');
            if (hintEl) hintEl.textContent = res.error || '该按键不可绑定，请换一个键。';
          }
          return;
        }
        if (k === 'escape') {
          e.preventDefault();
          closeControlsModal();
        }
        return;
      }
      if (k === 'escape' || k === 'tab') {
        if (k === 'escape' && state.mode === 'hub') {
          if (XLY.Hub && XLY.Hub.isActivityActive && XLY.Hub.isActivityActive(state)) {
            e.preventDefault();
            XLY.Hub.cancelActiveActivity(state);
            return;
          }
          if (XLY.UI.isWorldActionDockOpen && XLY.UI.isWorldActionDockOpen()) {
            e.preventDefault();
            XLY.UI.closeWorldActionDock();
            state.wadAnchor = null;
            return;
          }
        }
        if (state.mode === 'playing' || state.mode === 'pause') {
          e.preventDefault();
          togglePause();
        } else if (state.mode === 'route_preview') {
          state.mode = 'playing'; XLY.UI.showScreen(null);
        } else if (k === 'escape' && ['city', 'leisure', 'sanctuary', 'chapters', 'codex', 'progression', 'profile', 'characters', 'help', 'bag'].includes(state.mode)) {
          const activeClose = typeof document !== 'undefined' ? document.querySelector('.screen.active .modal-close-x') : null;
          if (activeClose) {
            e.preventDefault();
            activeClose.click();
          }
        }
        return;
      }
      if (state.mode === 'hub' && XLY.Hub && XLY.Hub.isActivityActive && XLY.Hub.isActivityActive(state)) {
        const kbAct = XLY.Save.getKeybinds();
        if (k === ' ' || k === kbAct.interact || k === 'enter') {
          e.preventDefault();
          XLY.Hub.handleActivityAction(state);
          return;
        }
      }
      if (k === 'b') {
        if (state.mode === 'bag') {
          e.preventDefault();
          closeBagModal();
        } else if (state.mode === 'playing' || state.mode === 'hub') {
          e.preventDefault();
          openBagModal(state.mode);
        }
        return;
      }
      const kb = XLY.Save.getKeybinds();
      if (k === kb.route && state.mode === 'playing') {
        openRouteSelect(true);
        return;
      }
      if (state.mode !== 'playing' && state.mode !== 'hub') return;

      if (k === kb.up) state.input.up = true;
      else if (k === kb.down) state.input.down = true;
      else if (k === kb.left) state.input.left = true;
      else if (k === kb.right) state.input.right = true;
      else if (k === kb.weapon1 && state.player.weapons[0]) XLY.Combat.switchWeapon(state, 0);
      else if (k === kb.weapon2 && state.player.weapons[1]) XLY.Combat.switchWeapon(state, 1);
      else if (k === kb.dodge || (kb.dodge === ' ' && k === 'shift')) {
        e.preventDefault();
        const mx = (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
        const my = (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
        XLY.Combat.triggerDodge(state, mx, my);
      } else if (k === kb.overdrive) {
        XLY.Combat.triggerOverdrive(state);
      } else if (k === kb.secret) {
        if (XLY.Combat.triggerSecretSkill) XLY.Combat.triggerSecretSkill(state);
      } else if (k === kb.bomb) {
        XLY.Combat.triggerBomb(state);
      } else if (k === kb.interact) {
        if (!XLY.Combat.interactNearest(state)) {
          XLY.Combat.triggerSlash(state);
        }
      } else if (k === 'arrowup') { e.preventDefault(); state.input.arrowUp = true; }
      else if (k === 'arrowdown') { e.preventDefault(); state.input.arrowDown = true; }
      else if (k === 'arrowleft') { e.preventDefault(); state.input.arrowLeft = true; }
      else if (k === 'arrowright') { e.preventDefault(); state.input.arrowRight = true; }
    });

    global.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      const kb = XLY.Save.getKeybinds();
      if (k === kb.up) state.input.up = false;
      else if (k === kb.down) state.input.down = false;
      else if (k === kb.left) state.input.left = false;
      else if (k === kb.right) state.input.right = false;
      else if (k === 'arrowup') state.input.arrowUp = false;
      else if (k === 'arrowdown') state.input.arrowDown = false;
      else if (k === 'arrowleft') state.input.arrowLeft = false;
      else if (k === 'arrowright') state.input.arrowRight = false;
    });
    global.addEventListener('blur', () => clearInputs());

    // Mouse aiming & combat
    const updateMousePos = (e) => {
      const rect = gameCanvas.getBoundingClientRect();
      state.mouse.x = ((e.clientX - rect.left) / rect.width) * C.CANVAS_W;
      state.mouse.y = ((e.clientY - rect.top) / rect.height) * C.CANVAS_H;
      state.mouseIdleTimer = 0;
      if (state.player) {
        state.player.aimAngle = Math.atan2(state.mouse.y - state.player.y, state.mouse.x - state.player.x);
      }
      if (state.mode === 'hub' && state.citadelBuild && XLY.Hub && XLY.Hub.updateFreeBuildCursor) {
        XLY.Hub.updateFreeBuildCursor(state, state.mouse.x, state.mouse.y);
      }
    };

    gameCanvas.addEventListener('mousemove', updateMousePos);
    gameCanvas.addEventListener('mousedown', (e) => {
      XLY.Audio.unlock();
      updateMousePos(e);
      if (state.mode !== 'playing' && state.mode !== 'hub') return;
      if (state.mode === 'hub' && state.citadelBuild && XLY.Hub) {
        if (e.button === 0) XLY.Hub.confirmFreeBuild(state);
        else if (e.button === 2) XLY.Hub.cancelFreeBuild(state);
        return;
      }
      if (state.mode === 'hub' && e.button === 0 && XLY.Hub && XLY.Hub.isActivityActive && XLY.Hub.isActivityActive(state)) {
        XLY.Hub.handleActivityAction(state);
        return;
      }
      if (e.button === 0) state.input.firing = true;
      else if (e.button === 2) XLY.Combat.triggerSlash(state);
    });
    global.addEventListener('mouseup', (e) => {
      if (e.button === 0) state.input.firing = false;
    });
    gameCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
    gameCanvas.addEventListener('wheel', (e) => {
      if ((state.mode !== 'playing' && state.mode !== 'hub') || !state.player || state.player.weapons.length < 2) return;
      e.preventDefault();
      XLY.Combat.switchWeapon(state);
    }, { passive: false });
  }

  function togglePause() {
    if (state.mode === 'playing') {
      state.mode = 'pause';
      clearInputs();
      if (XLY.Touch) XLY.Touch.resetInputs(state);
      XLY.Save.saveActiveRun(state);
      XLY.UI.renderPause(state);
      XLY.UI.showScreen('screen-pause');
    } else if (state.mode === 'pause') {
      state.mode = 'playing';
      XLY.UI.showScreen(null);
    }
  }

  let loopErrorCount = 0;

  function loop(now) {
    // Schedule next frame up front so a transient exception can never freeze or black-screen the game
    global.requestAnimationFrame(loop);

    try {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;
      const dlgOpen = Boolean(XLY.Dialogue && XLY.Dialogue.isOpen());
      if (dlgOpen) XLY.Dialogue.tick(rawDt);

      if (state.mode === 'intro' && introCtx) {
        state.introTime += rawDt;
        if (!state.introRumblePlayed && state.introTime >= 0.12) {
          state.introRumblePlayed = true;
          if (XLY.Audio && XLY.Audio.playIntroRumble) XLY.Audio.playIntroRumble();
        }
        if (!state.introSlashPlayed && state.introTime >= 2.18) {
          state.introSlashPlayed = true;
          if (XLY.Audio && XLY.Audio.playIntroSlash) XLY.Audio.playIntroSlash();
        }
        XLY.Renderer.drawIntroSplash(introCtx, C.CANVAS_W, C.CANVAS_H, state.introTime);
        if (state.introTime >= (XLY.Renderer.INTRO_DURATION || 4.25)) {
          finishIntro(false);
        }
      } else if (state.mode === 'leisure') {
        state.fishCursorPos = (state.fishCursorPos || 50) + (state.fishCursorDir || 1) * rawDt * 128;
        if (state.fishCursorPos >= 96) { state.fishCursorPos = 96; state.fishCursorDir = -1; }
        else if (state.fishCursorPos <= 4) { state.fishCursorPos = 4; state.fishCursorDir = 1; }
        const curEl = typeof document !== 'undefined' ? document.querySelector('#fish-cursor') : null;
        if (curEl) curEl.style.left = `${state.fishCursorPos}%`;
      } else if (state.mode === 'title' && titleCtx) {
        if (titleCanvas && titleCanvas.width <= 2) syncCanvasResolutions();
        XLY.Renderer.drawTitleBackdrop(titleCtx, C.CANVAS_W, C.CANVAS_H, now / 1000);
      } else if (state.mode === 'layout_edit' && gameCtx) {
        if (state.currentRoom) {
          XLY.Renderer.renderGame(gameCtx, state, state.time);
        } else {
          XLY.Renderer.drawTitleBackdrop(gameCtx, C.CANVAS_W, C.CANVAS_H, now / 1000);
        }
      } else if (state.mode === 'defeating' && gameCtx) {
        const dfx = state.defeatFx;
        state.time += rawDt * 0.25;
        state.shake = Math.max(0, (state.shake || 0) - rawDt * 24);
        state.rings = state.rings.filter((r) => { r.life -= rawDt; r.r += (r.maxR - r.r) * Math.min(1, rawDt * 8); return r.life > 0; });
        state.beams = state.beams.filter((bm) => { bm.life -= rawDt; return bm.life > 0; });
        state.slashes = state.slashes.filter((s) => { s.life -= rawDt; return s.life > 0; });
        if (state.fx) state.fx = state.fx.filter((fx) => { fx.life -= rawDt; return fx.life > 0; });
        if (dfx) {
          dfx.timer -= rawDt;
          for (const sh of (dfx.shards || [])) {
            sh.x += sh.vx * rawDt * 0.72;
            sh.y += sh.vy * rawDt * 0.72;
            sh.vx *= Math.pow(0.28, rawDt);
            sh.vy = sh.vy * Math.pow(0.28, rawDt) + 42 * rawDt;
            sh.rot += sh.vrot * rawDt;
            sh.life -= rawDt;
          }
          XLY.Renderer.renderGame(gameCtx, state, state.time);
          if (dfx.timer <= 0) {
            state.defeatFx = null;
            finishRun(false);
          }
        } else {
          finishRun(false);
        }
      } else if (state.mode === 'playing' || state.mode === 'hub') {
        // Reclaim hidden titleCanvas GPU memory while actively playing on mobile
        if (titleCanvas && titleCanvas.width > 2 && state.isTouchMode) {
          titleCanvas.width = 1;
          titleCanvas.height = 1;
        }
        if (!dlgOpen) {
          state.transitionCooldown = Math.max(0, state.transitionCooldown - rawDt);
          state.mouseIdleTimer = (state.mouseIdleTimer || 0) + rawDt;
          if (XLY.Save.data.settings.autoAim !== false && state.player) {
            const touchAuto = state.isTouchMode && !state.input.manualAim;
            const desktopAuto = !state.isTouchMode && state.input.firing && (state.mouseIdleTimer || 0) > 0.55;
            if (touchAuto || desktopAuto) {
              const autoAngle = XLY.Combat.findAutoAimAngle(state);
              if (autoAngle !== null) {
                state.player.aimAngle = XLY.Combat.smoothAngleToward
                  ? XLY.Combat.smoothAngleToward(state.player.aimAngle, autoAngle, rawDt * 20)
                  : autoAngle;
              } else if (touchAuto) {
                const mvx = (state.input.moveX || 0) + (state.input.right ? 1 : 0) - (state.input.left ? 1 : 0);
                const mvy = (state.input.moveY || 0) + (state.input.down ? 1 : 0) - (state.input.up ? 1 : 0);
                if (Math.hypot(mvx, mvy) > 0.15) {
                  state.player.aimAngle = Math.atan2(mvy, mvx);
                }
              }
            }
          }
          XLY.Combat.updateCombat(state, rawDt);
          if (state.mode === 'playing' && state.mp && state.mp.active && XLY.Multiplayer) {
            XLY.Multiplayer.updateMultiplayer(state, rawDt);
          }
          if (state.mode === 'hub') {
            if (XLY.Hub && XLY.Hub.updateHubWorld) XLY.Hub.updateHubWorld(state, rawDt);
            if (state.tutorial.active) updateTutorial(rawDt);
            if (state.wadAnchor && state.player && Math.hypot(state.player.x - state.wadAnchor.x, state.player.y - state.wadAnchor.y) > 125) {
              if (XLY.UI.closeWorldActionDock) XLY.UI.closeWorldActionDock();
              state.wadAnchor = null;
            }
            checkDoorTransitions();
          } else if (state.mode === 'playing') {
            if (XLY.Hub && XLY.Hub.updateAmbientEffects) XLY.Hub.updateAmbientEffects(state, rawDt);
            checkDoorTransitions();
          }
        }
        XLY.Renderer.renderGame(gameCtx, state, state.time);
        if (state.mode === 'playing' && state.floor) {
          XLY.Renderer.renderMinimap(miniCtx, state.floor, state.floor.currentKey, state.floor.mutator, state);
        }
        XLY.UI.updateHud(state);
      }
      loopErrorCount = 0;
    } catch (err) {
      loopErrorCount++;
      if (loopErrorCount <= 3 && typeof console !== 'undefined' && console.error) {
        console.error('[XLY loop recovered]', err);
      }
    }
  }

  function isMobileGpuConstrained() {
    if (state.isTouchMode) return true;
    try {
      const nav = global.navigator;
      const ua = (nav && nav.userAgent) ? String(nav.userAgent) : '';
      if (global.Capacitor && typeof global.Capacitor.isNativePlatform === 'function' && global.Capacitor.isNativePlatform()) {
        return true;
      }
      if (/android|iphone|ipad|ipod|mobile|harmonyos/i.test(ua)) return true;
    } catch (_) {}
    return false;
  }

  function syncCanvasResolutions() {
    if (!gameCanvas || !XLY.Renderer || !XLY.Renderer.computeRenderScale) return;
    const quality = (XLY.Save.data.settings && XLY.Save.data.settings.renderQuality) || 'ultra';
    const mobileCap = isMobileGpuConstrained();
    const rawDpr = Math.max(1, Number(global.devicePixelRatio) || 1);
    const dpr = mobileCap ? Math.min(1.5, rawDpr) : rawDpr;
    const gRect = gameCanvas.getBoundingClientRect();
    const displayW = gRect.width > 0 ? gRect.width : (global.innerWidth || C.CANVAS_W);
    let scale = XLY.Renderer.computeRenderScale(displayW, C.CANVAS_W, dpr, mobileCap && quality === 'ultra' ? 'high' : quality);
    if (mobileCap) scale = Math.min(1.5, scale);
    const targetW = Math.round(C.CANVAS_W * scale);
    const targetH = Math.round(C.CANVAS_H * scale);

    let resizedGame = false;
    if (Math.abs(gameCanvas.width - targetW) >= 4 || Math.abs(gameCanvas.height - targetH) >= 4) {
      gameCanvas.width = targetW;
      gameCanvas.height = targetH;
      resizedGame = true;
    }
    if (titleCanvas) {
      if (state.mode === 'title' || !mobileCap) {
        const tw = mobileCap ? Math.min(targetW, C.CANVAS_W) : targetW;
        const th = mobileCap ? Math.min(targetH, C.CANVAS_H) : targetH;
        if (Math.abs(titleCanvas.width - tw) >= 4 || Math.abs(titleCanvas.height - th) >= 4) {
          titleCanvas.width = tw;
          titleCanvas.height = th;
        }
      } else if (titleCanvas.width > 2) {
        titleCanvas.width = 1;
        titleCanvas.height = 1;
      }
    }
    if (introCanvas) {
      if (state.mode === 'intro') {
        const iw = mobileCap ? Math.min(targetW, C.CANVAS_W) : targetW;
        const ih = mobileCap ? Math.min(targetH, C.CANVAS_H) : targetH;
        if (Math.abs(introCanvas.width - iw) >= 4 || Math.abs(introCanvas.height - ih) >= 4) {
          introCanvas.width = iw;
          introCanvas.height = ih;
        }
      } else if (introCanvas.width > 2) {
        introCanvas.width = 1;
        introCanvas.height = 1;
      }
    }
    if (miniCanvas) {
      const mw = C.MINIMAP_W || 168;
      const mh = C.MINIMAP_H || 126;
      const miniScale = quality === 'standard' ? 1 : (mobileCap ? 1.5 : Math.min(3, Math.max(1.5, dpr)));
      const mtw = Math.round(mw * miniScale);
      const mth = Math.round(mh * miniScale);
      if (Math.abs(miniCanvas.width - mtw) >= 2 || Math.abs(miniCanvas.height - mth) >= 2) {
        miniCanvas.width = mtw;
        miniCanvas.height = mth;
      }
      if (miniCtx && state.mode === 'playing' && state.floor) {
        XLY.Renderer.renderMinimap(miniCtx, state.floor, state.floor.currentKey, state.floor.mutator, state);
      }
    }
    if (XLY.Sprites && XLY.Sprites.setRenderScale) {
      XLY.Sprites.setRenderScale(scale);
    }
    if (resizedGame) {
      if (XLY.Sprites && XLY.Sprites.clearRoomCache) XLY.Sprites.clearRoomCache();
      if (XLY.Renderer && XLY.Renderer.clearCaches) XLY.Renderer.clearCaches();
      if (gameCtx && state.currentRoom && (state.mode === 'playing' || state.mode === 'hub')) {
        XLY.Renderer.renderGame(gameCtx, state, state.time);
      }
    }
  }

  let resizeTimer = null;
  function scheduleResizeSync() {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      syncCanvasResolutions();
    }, 100);
  }

  function init() {
    gameCanvas = document.getElementById('game-canvas');
    gameCtx = gameCanvas.getContext('2d', { alpha: false }) || gameCanvas.getContext('2d');
    miniCanvas = document.getElementById('minimap-canvas');
    miniCtx = miniCanvas.getContext('2d');
    titleCanvas = document.getElementById('title-canvas');
    titleCtx = titleCanvas.getContext('2d', { alpha: false }) || titleCanvas.getContext('2d');
    introCanvas = document.getElementById('intro-canvas');
    introCtx = introCanvas ? (introCanvas.getContext('2d', { alpha: false }) || introCanvas.getContext('2d')) : null;

    syncCanvasResolutions();
    if (typeof global.addEventListener === 'function') {
      global.addEventListener('resize', scheduleResizeSync);
      global.addEventListener('orientationchange', scheduleResizeSync);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('fullscreenchange', syncCanvasResolutions);
    }

    if (XLY.Progression && XLY.Progression.syncKeysFromClears) {
      XLY.Progression.syncKeysFromClears(XLY.Save.data);
    }
    XLY.Audio.configure(XLY.Save.data.settings);
    XLY.UI.syncDifficultyButtons(XLY.Save.data.settings.difficulty || 'normal');
    XLY.UI.syncHeroName();
    XLY.UI.syncKeybindLabels();
    XLY.UI.renderTitleResume();
    if (XLY.Dialogue) XLY.Dialogue.init();
    if (XLY.Touch) XLY.Touch.init(state);
    if (XLY.Updater && XLY.Updater.init) XLY.Updater.init();
    if (XLY.UI && XLY.UI.initInteractionMotion) XLY.UI.initInteractionMotion();
    bindEvents();
    global.addEventListener('beforeunload', () => {
      if (state.mode === 'playing' || state.mode === 'route' || state.mode === 'pause') {
        XLY.Save.saveActiveRun(state);
      }
    });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          if (state.mode === 'playing' || state.mode === 'route' || state.mode === 'pause') {
            XLY.Save.saveActiveRun(state);
          }
          clearInputs();
          if (XLY.Touch) XLY.Touch.resetInputs(state);
        } else {
          lastFrame = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
          if (XLY.Audio && XLY.Audio.unlock) XLY.Audio.unlock();
          scheduleResizeSync();
        }
      });
    }
    lastFrame = performance.now();
    // Auto-join remote cloud room when opened via ?join=XLYxxx invite link
    let autoJoinCode = '';
    try {
      const sp = new URLSearchParams((global.location && global.location.search) || '');
      autoJoinCode = String(sp.get('join') || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12);
    } catch {}
    if (autoJoinCode && XLY.Multiplayer && XLY.Multiplayer.joinCloudRoom) {
      state.mode = 'title';
      openMpModal('title', 'coop');
      const codeInput = document.getElementById('input-mp-join-code');
      if (codeInput) codeInput.value = autoJoinCode;
      setMpMsg(`🔗 正在通过邀请链接自动加入远程房间 ${autoJoinCode}…`, true);
      XLY.Multiplayer.joinCloudRoom(autoJoinCode, { mode: 'coop' }).then((res) => {
        if (res && res.ok) {
          setMpMsg(`🌐 已通过邀请链接进入远程房间 ${autoJoinCode}，等待房主开战！`, true);
        } else {
          setMpMsg(`自动加入房间 ${autoJoinCode} 失败，请手动点击「加入房间」重试。`, false);
        }
        if (XLY.UI && XLY.UI.renderMpLobby) XLY.UI.renderMpLobby(state, { mode: mpLobbyMode });
      });
    } else {
      startIntro();
    }
    global.requestAnimationFrame(loop);
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', init);
  }

  XLY.Game = { state, enterHub, startChapter, startEndlessRun, resumeSavedRun, enterRoom, enterRouteNode, handleEnterPortal, startIntro, finishIntro, startTutorial, stopTutorial, updateTutorial, grantTutorialAscension, openCityModal, openBoonDraft, openEndlessUpgradeDraft, openCitizenDialogue, openLeisureModal, reelFishNow, openNarrativeEvent, openBagModal, closeBagModal, openArmoryModal, closeArmoryModal, openMpModal, startMultiplayerMatch, handleRoomCleared, handleBountyEvent, init };
})(globalThis);
