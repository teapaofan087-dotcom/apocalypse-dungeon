(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});
  const C = XLY.CONST;

  let bannerTimer = null;
  let bossIntroTimer = null;
  let screenGuardTimer = null;
  let lastHeartsKey = '';
  let lastRelicsKey = '';
  let lastSynKey = '';
  let lastHudCoins = null;
  let lastHudBombs = null;
  let lastHudKeys = null;
  let lastHudShards = null;
  let lastHubShards = null;
  let lastActiveWeaponIdx = null;
  let lastSkillReady = {};
  let lastPromptKey = '';
  let lastStageKey = '';
  let lastEndlessKey = '';
  let lastMpHudKey = '';
  let lastComboCount = 0;
  let mpLobbyMode = 'coop';
  let armoryFilter = 'all';
  let selectedArmoryWeaponId = 'pulse_pistol';
  let lastMuteState = null;
  let activeChapterAct = 1;
  let selectedChapterId = 'vault';
  let sanctuaryCat = 'all';
  let activeProgTab = 'skills';
  let achToastQueue = [];
  let achToastTimer = null;

  function setSanctuaryCat(cat) {
    sanctuaryCat = cat || 'all';
  }

  function setSelectedChapter(id) {
    if (id && XLY.BIOMES && XLY.BIOMES[id]) {
      selectedChapterId = id;
      activeChapterAct = XLY.BIOMES[id].act || 1;
    }
  }

  function flushAchToast() {
    const toast = $('ach-toast');
    if (!toast || achToastTimer) return;
    const next = achToastQueue.shift();
    if (!next) return;
    const iconEl = $('ach-toast-icon');
    const titleEl = $('ach-toast-title');
    const subEl = $('ach-toast-sub');
    if (iconEl) iconEl.textContent = next.icon || '🏆';
    if (titleEl) titleEl.textContent = next.name || '';
    const extra = next.rewardSkill && XLY.SKILLS && XLY.SKILLS[next.rewardSkill]
      ? ` · 解锁技能【${XLY.SKILLS[next.rewardSkill].name}】`
      : '';
    if (subEl) subEl.textContent = `奖励 ✦ +${next.rewardShards || 0}${extra}`;
    toast.classList.remove('hidden');
    achToastTimer = setTimeout(() => {
      toast.classList.add('hidden');
      achToastTimer = null;
      if (achToastQueue.length > 0) flushAchToast();
    }, 3400);
  }

  function showAchievementToast(ach) {
    if (!ach) return;
    achToastQueue.push(ach);
    flushAchToast();
  }

  function $(id) {
    return document.getElementById(id);
  }

  function showScreen(screenId) {
    const screens = document.querySelectorAll('.screen');
    screens.forEach((s) => {
      s.classList.remove('active');
      s.classList.remove('screen-click-guard');
    });
    if (screenGuardTimer) {
      clearTimeout(screenGuardTimer);
      screenGuardTimer = null;
    }
    if (screenId) {
      const target = $(screenId);
      if (target) {
        target.classList.add('active');
        target.classList.add('screen-click-guard');
        screenGuardTimer = setTimeout(() => {
          target.classList.remove('screen-click-guard');
          screenGuardTimer = null;
        }, 360);
      }
    }
    const hud = $('hud');
    if (hud) {
      if (!screenId) hud.classList.remove('hidden');
      else hud.classList.add('hidden');
    }
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('modal-open', Boolean(screenId));
    }
  }

  function heartSvg(kind) {
    if (kind === 'shield') {
      return '<svg viewBox="0 0 24 22"><path d="M12 21s-7.5-4.8-10-9.6C.2 7.5 2.4 2.5 7 2.5c2.2 0 4 1.2 5 2.9 1-1.7 2.8-2.9 5-2.9 4.6 0 6.8 5 5 8.9C19.5 16.2 12 21 12 21z" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.6"/></svg>';
    }
    if (kind === 'full') {
      return '<svg viewBox="0 0 24 22"><path d="M12 21s-7.5-4.8-10-9.6C.2 7.5 2.4 2.5 7 2.5c2.2 0 4 1.2 5 2.9 1-1.7 2.8-2.9 5-2.9 4.6 0 6.8 5 5 8.9C19.5 16.2 12 21 12 21z" fill="#ef4444" stroke="#fecaca" stroke-width="1.4"/></svg>';
    }
    if (kind === 'half') {
      return '<svg viewBox="0 0 24 22"><defs><clipPath id="hc"><rect x="0" y="0" width="12" height="22"/></clipPath></defs><path d="M12 21s-7.5-4.8-10-9.6C.2 7.5 2.4 2.5 7 2.5c2.2 0 4 1.2 5 2.9 1-1.7 2.8-2.9 5-2.9 4.6 0 6.8 5 5 8.9C19.5 16.2 12 21 12 21z" fill="#1e293b" stroke="#94a3b8" stroke-width="1.4"/><path clip-path="url(#hc)" d="M12 21s-7.5-4.8-10-9.6C.2 7.5 2.4 2.5 7 2.5c2.2 0 4 1.2 5 2.9 1-1.7 2.8-2.9 5-2.9 4.6 0 6.8 5 5 8.9C19.5 16.2 12 21 12 21z" fill="#ef4444"/></svg>';
    }
    return '<svg viewBox="0 0 24 22"><path d="M12 21s-7.5-4.8-10-9.6C.2 7.5 2.4 2.5 7 2.5c2.2 0 4 1.2 5 2.9 1-1.7 2.8-2.9 5-2.9 4.6 0 6.8 5 5 8.9C19.5 16.2 12 21 12 21z" fill="#1e293b" stroke="#64748b" stroke-width="1.4"/></svg>';
  }

  function syncHeroName() {
    const name = XLY.Save && XLY.Save.getHeroName ? XLY.Save.getHeroName() : '末世行者';
    const avatar = name.charAt(0) || '行';
    if (typeof document !== 'undefined') {
      document.title = `末世地牢：${name} — Apocalypse Roguelike`;
    }
    const setText = (id, t) => { const el = $(id); if (el) el.textContent = t; };
    const setVal = (id, v) => { const el = $(id); if (el && document.activeElement !== el) el.value = v; };
    setText('hud-hero-name', name);
    setText('hud-hero-avatar', avatar);
    setText('sanctuary-title', `强化导师 · 老铁的工坊（${name}）`);
    setText('codex-hero-desc', `记录「${name}」发现过的武器、遗物、协同共鸣、魔物领主与地下城异变。`);
    const pDesc = $('pause-hero-desc');
    if (pDesc) {
      const statusHtml = $('pause-save-status') ? $('pause-save-status').outerHTML : '<span id="pause-save-status" class="save-status"></span>';
      pDesc.innerHTML = `查看「${name}」当前属性、双武器配置、遗物效果与协同共鸣。${statusHtml}`;
    }
    setVal('input-hero-name', name);
    setVal('profile-hero-name', name);
    if (XLY.Save && XLY.Save.getActiveSlot) {
      setText('btn-title-profile', `存档 ${XLY.Save.getActiveSlot()}`);
    }
    if (XLY.Save && XLY.Save.getCharacterId && XLY.CHARACTERS) {
      const cDef = XLY.CHARACTERS[XLY.Save.getCharacterId()] || XLY.CHARACTERS.vanguard;
      if (cDef) {
        const label = `${cDef.icon} ${cDef.name}`;
        setText('btn-title-character', label);
        setText('btn-worldmap-character', label);
        setText('char-active-badge', `当前：${cDef.icon} ${cDef.name}`);
      }
    }
    syncQuestBanner();
  }

  function renderCharacterModal(onSelect) {
    const grid = $('character-grid');
    if (!grid || !XLY.CHARACTERS || !XLY.CHARACTER_ORDER) return;
    const activeId = XLY.Save && XLY.Save.getCharacterId ? XLY.Save.getCharacterId() : 'vanguard';
    const activeChar = XLY.CHARACTERS[activeId] || XLY.CHARACTERS.vanguard;
    const badgeEl = $('char-active-badge');
    if (badgeEl) badgeEl.textContent = `当前：${activeChar.icon} ${activeChar.name}`;
    grid.innerHTML = '';

    XLY.CHARACTER_ORDER.forEach((cid) => {
      const c = XLY.CHARACTERS[cid];
      if (!c) return;
      const isCur = cid === activeId;
      const pSk = XLY.SKILLS && XLY.SKILLS[c.primarySkill];
      const sSk = XLY.SKILLS && XLY.SKILLS[c.secretSkill];
      const wNames = (c.startWeapons || []).map((wid) => (XLY.WEAPONS && XLY.WEAPONS[wid] ? XLY.WEAPONS[wid].name : wid)).join(' / ');
      const card = document.createElement('div');
      card.className = `char-card${isCur ? ' active' : ''}`;
      card.style.setProperty('--char-accent', c.color);
      card.style.cursor = isCur ? 'default' : 'pointer';
      card.innerHTML = `
        <div class="char-card-top">
          <canvas class="char-portrait" width="96" height="96"></canvas>
          <div class="char-head-info">
            <div class="char-name-row">
              <span class="char-name">${c.icon} ${c.name}</span>
              ${isCur ? '<span class="slot-active-pill">已出战</span>' : ''}
            </div>
            <div class="char-title">${c.title}</div>
            <div class="char-passive"><b>被动 · ${c.passiveName}</b>：${c.passiveDesc}</div>
          </div>
        </div>
        <div class="char-desc">${c.desc}</div>
        <div class="char-skills-box">
          ${pSk ? `<div class="char-skill-row"><span class="char-sk-tag primary">主动</span><b>${pSk.icon} ${pSk.name}</b><span>${pSk.desc}</span></div>` : ''}
          ${sSk ? `<div class="char-skill-row"><span class="char-sk-tag secret">秘技</span><b>${sSk.icon} ${sSk.name}</b><span>${sSk.desc}</span></div>` : ''}
        </div>
        <div class="char-card-foot">
          <span class="char-start-wep">初始武装：${wNames}</span>
          <button type="button" class="mini-toggle-btn char-select-btn" ${isCur ? 'disabled' : ''}>${isCur ? '当前出战' : '切换出战'}</button>
        </div>
      `;
      const cvs = card.querySelector('.char-portrait');
      if (cvs && XLY.Sprites && XLY.Sprites.drawCharacterPortrait) {
        XLY.Sprites.drawCharacterPortrait(cvs, cid, 0.9);
      }
      if (!isCur) {
        const triggerPick = () => { if (onSelect) onSelect(cid); };
        card.addEventListener('click', (e) => {
          if (e.target && e.target.closest && e.target.closest('.char-select-btn')) return;
          triggerPick();
        });
        const btn = card.querySelector('.char-select-btn');
        if (btn) btn.addEventListener('click', triggerPick);
      }
      grid.appendChild(card);
    });
  }

  function renderProfileModal(handlers) {
    const h = handlers || {};
    syncHeroName();
    const grid = $('save-slots-grid');
    if (!grid || !XLY.Save || !XLY.Save.listSlots) return;
    const totalCh = (XLY.BIOME_ORDER && XLY.BIOME_ORDER.length) || 16;
    const slots = XLY.Save.listSlots();
    grid.innerHTML = '';
    slots.forEach((sl) => {
      const card = document.createElement('div');
      card.className = `save-slot-card${sl.active ? ' active' : ''}`;
      const badge = sl.active ? '<span class="codex-pill" style="color:#f4d29b;border-color:rgba(217,138,43,0.6)">当前</span>'
        : (sl.exists ? '<span class="codex-pill">已保存</span>' : '<span class="codex-pill">空存档</span>');
      const tags = [];
      if (sl.exists) {
        tags.push(`通关 ${sl.clearedCount}/${totalCh}`);
        tags.push(`✦ ${sl.shards}`);
        if (sl.hasActiveRun) tags.push('征途进行中');
        if (sl.creatorUnlocked) tags.push('全章已解锁');
      } else {
        tags.push('点击切换或复制至此槽位');
      }
      card.innerHTML = `
        <div class="slot-head"><span>存档 ${sl.slot} · ${sl.heroName}</span>${badge}</div>
        <div class="slot-meta">${tags.map((t) => `<span>${t}</span>`).join('')}</div>
        <div class="slot-actions">
          ${sl.active
            ? '<button type="button" class="mini-toggle-btn" disabled>使用中</button>'
            : `<button type="button" class="mini-toggle-btn hub-go btn-slot-switch">切换</button><button type="button" class="mini-toggle-btn btn-slot-copy">复制至此</button>`}
          ${sl.exists || sl.active ? '<button type="button" class="mini-toggle-btn danger btn-slot-del">清空</button>' : ''}
        </div>
      `;
      const swBtn = card.querySelector('.btn-slot-switch');
      if (swBtn) {
        swBtn.addEventListener('click', () => {
          if (h.onSwitch) h.onSwitch(sl.slot);
        });
      }
      const cpBtn = card.querySelector('.btn-slot-copy');
      if (cpBtn) {
        cpBtn.addEventListener('click', () => {
          if (h.onCopy) h.onCopy(sl.slot);
        });
      }
      const delBtn = card.querySelector('.btn-slot-del');
      if (delBtn) {
        let timer = null;
        delBtn.addEventListener('click', () => {
          if (!delBtn.dataset.armed) {
            delBtn.dataset.armed = '1';
            delBtn.textContent = '确认清空?';
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => {
              delete delBtn.dataset.armed;
              delBtn.textContent = '清空';
            }, 3000);
            return;
          }
          if (timer) clearTimeout(timer);
          if (h.onDelete) h.onDelete(sl.slot);
        });
      }
      grid.appendChild(card);
    });
  }

  function syncQuestBanner() {
    const q = XLY.StoryData && XLY.StoryData.getCurrentQuest ? XLY.StoryData.getCurrentQuest(XLY.Save.data) : null;
    if (!q) return;
    const hubPill = $('hub-quest-pill');
    const totalCh = (XLY.BIOME_ORDER && XLY.BIOME_ORDER.length) || 16;
    if (hubPill) {
      hubPill.textContent = q.completedAll ? `主线 ${totalCh}/${totalCh}` : `主线 ${q.clearedCount}/${totalCh}`;
      hubPill.title = q.title;
    }
    const chBanner = $('chapter-quest-banner');
    if (chBanner) {
      chBanner.innerHTML = `<span class="cqb-pill">${q.actTitle}</span><b>${q.title}</b><span style="color:#cbd5e1">${q.objective}</span>`;
    }
  }

  function syncKeybindLabels() {
    if (!XLY.Save || !XLY.Save.getKeybinds) return;
    const kb = XLY.Save.getKeybinds();
    const fmt = XLY.Save.formatKeyLabel || ((k) => String(k).toUpperCase());
    const setSlotKey = (slotId, text) => {
      const el = $(slotId);
      const kEl = el && el.querySelector('.slot-key');
      if (kEl) kEl.textContent = text;
    };
    const setSkillKey = (boxId, text) => {
      const el = $(boxId);
      const kEl = el && el.querySelector('.skill-key');
      if (kEl) kEl.textContent = text;
    };
    setSlotKey('slot-weapon-0', fmt(kb.weapon1));
    setSlotKey('slot-weapon-1', fmt(kb.weapon2));
    setSkillKey('skill-dodge', fmt(kb.dodge));
    setSkillKey('skill-secret', fmt(kb.secret));
    setSkillKey('skill-overdrive', fmt(kb.overdrive));
    setSkillKey('skill-bomb', fmt(kb.bomb));
  }

  const KEYBIND_ACTIONS = [
    { id: 'up', label: '向上移动' },
    { id: 'down', label: '向下移动' },
    { id: 'left', label: '向左移动' },
    { id: 'right', label: '向右移动' },
    { id: 'dodge', label: '闪避翻滚' },
    { id: 'overdrive', label: '灾变超载' },
    { id: 'secret', label: '秘技槽' },
    { id: 'bomb', label: '战术炸弹' },
    { id: 'interact', label: '交互 / 拾取' },
    { id: 'weapon1', label: '主武器槽' },
    { id: 'weapon2', label: '副武器槽' },
    { id: 'route', label: '路线图预览' }
  ];

  function renderControlsModal(tabId, state, capturingAction, onStartCapture) {
    const activeTab = tabId === 'keys' ? 'keys' : 'touch';
    document.querySelectorAll('#ctrl-tabs .codex-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === activeTab);
    });
    const paneTouch = $('ctrl-pane-touch');
    const paneKeys = $('ctrl-pane-keys');
    if (paneTouch) paneTouch.classList.toggle('hidden', activeTab !== 'touch');
    if (paneKeys) paneKeys.classList.toggle('hidden', activeTab !== 'keys');

    const settings = (XLY.Save && XLY.Save.data && XLY.Save.data.settings) || {};
    const touchLabel = { auto: '自动', on: '开启', off: '关闭' }[settings.touchMode || 'auto'] || '自动';
    const tmBtn = $('ctrl-touch-mode');
    if (tmBtn) tmBtn.textContent = `触控：${touchLabel}`;
    const aaBtn = $('ctrl-auto-aim');
    if (aaBtn) aaBtn.textContent = `自动瞄准：${settings.autoAim !== false ? '开' : '关'}`;
    const qLabel = { ultra: '超清', high: '高清', standard: '流畅' }[settings.renderQuality || 'ultra'] || '超清';
    const qBtn = $('ctrl-quality');
    if (qBtn) qBtn.textContent = `清晰度：${qLabel}`;
    const lBtn = $('ctrl-lighting');
    if (lBtn) lBtn.textContent = `光影：${settings.lightingEnabled === false ? '关' : '开'}`;

    const ori = XLY.Touch && XLY.Touch.getOrientation ? XLY.Touch.getOrientation() : 'landscape';
    const raw = XLY.Save && XLY.Save.getTouchLayoutRaw ? XLY.Save.getTouchLayoutRaw(ori) : { opacity: 0.85 };
    const opPct = Math.round((raw.opacity || 0.85) * 100);
    const opSlider = $('ctrl-opacity-slider');
    const opVal = $('ctrl-opacity-val');
    if (opSlider) opSlider.value = String(opPct);
    if (opVal) opVal.textContent = `${opPct}%`;

    const hintEl = $('keybind-hint');
    if (hintEl) {
      hintEl.textContent = capturingAction
        ? '请按下任意键进行绑定（Esc 取消）…'
        : '点击右侧键帽重新绑定；若键位冲突将自动对调。';
      hintEl.classList.toggle('active', Boolean(capturingAction));
    }

    const listEl = $('keybind-list');
    if (listEl && XLY.Save && XLY.Save.getKeybinds) {
      const kb = XLY.Save.getKeybinds();
      const fmt = XLY.Save.formatKeyLabel || ((k) => String(k).toUpperCase());
      listEl.innerHTML = '';
      KEYBIND_ACTIONS.forEach((act) => {
        const isCap = capturingAction === act.id;
        const row = document.createElement('div');
        row.className = 'keybind-row';
        row.innerHTML = `<span>${act.label}</span><button type="button" class="keycap-btn${isCap ? ' capturing' : ''}">${isCap ? '等待按键…' : fmt(kb[act.id])}</button>`;
        const btn = row.querySelector('.keycap-btn');
        btn.addEventListener('click', () => {
          if (onStartCapture) onStartCapture(act.id);
        });
        listEl.appendChild(row);
      });
    }
  }

  function showBossIntro(bossDef) {
    const el = $('boss-intro');
    if (!el || !bossDef) return;
    $('boss-intro-threat').textContent = bossDef.threat || '极危级';
    $('boss-intro-name').textContent = bossDef.name;
    $('boss-intro-sub').textContent = bossDef.subtitle || '';
    el.classList.remove('hidden');
    // Restart animation
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    if (bossIntroTimer) clearTimeout(bossIntroTimer);
    bossIntroTimer = setTimeout(() => el.classList.add('hidden'), 1850);
  }

  function showPickupBanner(rarityLabel, title, sub, rarity) {
    const el = $('pickup-banner');
    if (!el) return;
    $('pickup-rarity').textContent = rarityLabel;
    $('pickup-rarity').style.color = C.RARITY_COLOR[rarity] || '#fbbf24';
    $('pickup-title').textContent = title;
    $('pickup-sub').textContent = sub;
    el.classList.remove('hidden');
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  function triggerHudPop(el, cls) {
    if (!el || !el.classList) return;
    const className = cls || 'hud-pop';
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);
  }

  function applyCardStagger(container) {
    if (!container || !container.children) return;
    const list = Array.from(container.children);
    list.forEach((child, idx) => {
      if (!child || !child.style) return;
      child.style.setProperty('--stagger-delay', `${Math.min(220, idx * 18)}ms`);
      child.classList.add('motion-stagger-in');
    });
  }

  function syncFeatureLockButtons(saveData) {
    if (!XLY.Progression || !XLY.Progression.getHubFeatureUnlockState) return;
    const d = saveData || (XLY.Save && XLY.Save.data);
    const rules = [
      ['btn-hub-leisure', 'fishing'],
      ['btn-hub-kitchen', 'kitchen'],
      ['btn-hub-city', 'citadel'],
      ['btn-hub-freebuild', 'citadel'],
      ['btn-open-city', 'citadel'],
      ['btn-hub-armory', 'armory'],
      ['btn-title-armory', 'armory'],
      ['btn-sanctuary-armory', 'armory']
    ];
    rules.forEach(([id, fid]) => {
      const btn = $(id);
      if (!btn) return;
      const st = XLY.Progression.getHubFeatureUnlockState(fid, d);
      btn.classList.toggle('feature-locked', !st.unlocked);
      if (!st.unlocked && st.hint) btn.title = `🔒 ${st.hint}`;
      else if (st.unlocked && btn.title && btn.title.startsWith('🔒')) btn.title = '';
    });
  }

  function syncHubZoneBar(zoneKey) {
    const map = {
      hub: 'btn-hub-plaza',
      hub_fishing: 'btn-hub-leisure',
      hub_kitchen: 'btn-hub-kitchen',
      hub_citadel: 'btn-hub-city'
    };
    Object.keys(map).forEach((zk) => {
      const btn = $(map[zk]);
      if (btn) btn.classList.toggle('hub-zone-active', zk === zoneKey);
    });
    const fb = $('btn-hub-freebuild');
    if (fb) fb.classList.toggle('hub-zone-active', zoneKey === 'hub_citadel');
    syncFeatureLockButtons(XLY.Save && XLY.Save.data);
  }

  function syncHubEventPill(state) {
    const ep = $('hub-event-pill');
    if (!ep) return;
    const he = state && state.hubEvent;
    if (state && state.mode === 'hub' && he && !he.resolved && he.def) {
      ep.textContent = `⚡ ${he.def.title}`;
      ep.classList.remove('hidden');
    } else {
      ep.classList.add('hidden');
    }
  }

  function openWorldActionDock(title, sub, renderBodyFn) {
    const dock = $('world-action-dock');
    const titleEl = $('wad-title');
    const subEl = $('wad-sub');
    const bodyEl = $('wad-body');
    if (!dock || !bodyEl) return;
    if (titleEl) titleEl.textContent = title || '交互操作';
    if (subEl) subEl.textContent = sub || '';
    bodyEl.innerHTML = '';
    if (typeof renderBodyFn === 'function') renderBodyFn(bodyEl);
    applyCardStagger(bodyEl);
    dock.classList.remove('hidden');
    triggerHudPop(dock, 'dock-pop-in');
  }

  function closeWorldActionDock() {
    const dock = $('world-action-dock');
    if (dock) dock.classList.add('hidden');
  }

  function isWorldActionDockOpen() {
    const dock = $('world-action-dock');
    return Boolean(dock && dock.classList && !dock.classList.contains('hidden'));
  }

  function initInteractionMotion() {
    if (typeof document === 'undefined' || !document.addEventListener) return;
    document.addEventListener('pointerdown', (e) => {
      const target = e.target && e.target.closest
        ? e.target.closest('.btn-primary, .btn-secondary, .btn-accent, .mini-toggle-btn, .city-tab-btn, .codex-tab, .city-plot, .city-bcard, .boon-card, .bag-item, .char-card, .wad-card, .weapon-slot, .skill-box, .interact-prompt, .modal-close-x')
        : null;
      if (!target || target.disabled) return;
      const rect = target.getBoundingClientRect ? target.getBoundingClientRect() : null;
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const ripple = document.createElement('span');
      ripple.className = 'ui-ripple';
      const size = Math.max(rect.width, rect.height) * 1.4;
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      if (getComputedStyle && getComputedStyle(target).position === 'static') {
        target.style.position = 'relative';
      }
      target.appendChild(ripple);
      setTimeout(() => { if (ripple.parentNode) ripple.parentNode.removeChild(ripple); }, 520);
    }, { passive: true });
  }

  function updateHud(state) {
    const p = state.player;
    const room = state.currentRoom;
    const floor = state.floor;
    if (!p || !room || !floor) return;

    // Hearts
    const hKey = `${p.hp}/${p.maxHp}/${p.shield}`;
    if (hKey !== lastHeartsKey) {
      lastHeartsKey = hKey;
      const maxContainers = Math.ceil(p.maxHp / 2);
      let html = '';
      for (let i = 0; i < maxContainers; i++) {
        const rem = p.hp - i * 2;
        html += `<span class="heart">${heartSvg(rem >= 2 ? 'full' : rem === 1 ? 'half' : 'empty')}</span>`;
      }
      const shieldCnt = Math.ceil(p.shield / 2);
      for (let i = 0; i < shieldCnt; i++) {
        html += `<span class="heart">${heartSvg('shield')}</span>`;
      }
      $('hud-hearts').innerHTML = html;
    }

    // Entropy
    const entPct = Math.min(100, Math.round(p.overdriveTimer > 0 ? (p.overdriveTimer / (6 + p.stats.overdriveBonus)) * 100 : p.entropy));
    const fill = $('hud-entropy-fill');
    fill.style.width = `${entPct}%`;
    fill.classList.toggle('ready', p.entropy >= 100 || p.overdriveTimer > 0);
    const kb = XLY.Save && XLY.Save.getKeybinds ? XLY.Save.getKeybinds() : { overdrive: 'q', interact: 'e' };
    const fmtKey = (XLY.Save && XLY.Save.formatKeyLabel) || ((k) => String(k).toUpperCase());
    $('hud-entropy-text').textContent = p.overdriveTimer > 0
      ? `超载 ${p.overdriveTimer.toFixed(1)}s`
      : (p.entropy >= 100 ? (state.isTouchMode ? '可超载' : `${fmtKey(kb.overdrive)} 就绪`) : `熵能 ${Math.floor(p.entropy)}/100`);

    const coinsEl = $('hud-coins');
    const bombsEl = $('hud-bombs');
    const keysEl = $('hud-keys');
    const shardsEl = $('hud-shards');
    coinsEl.textContent = p.coins;
    bombsEl.textContent = p.bombs;
    keysEl.textContent = p.keys;
    shardsEl.textContent = p.runShards;
    if (lastHudCoins !== null && lastHudCoins !== p.coins) triggerHudPop(coinsEl);
    if (lastHudBombs !== null && lastHudBombs !== p.bombs) triggerHudPop(bombsEl);
    if (lastHudKeys !== null && lastHudKeys !== p.keys) triggerHudPop(keysEl);
    if (lastHudShards !== null && lastHudShards !== p.runShards) triggerHudPop(shardsEl);
    lastHudCoins = p.coins;
    lastHudBombs = p.bombs;
    lastHudKeys = p.keys;
    lastHudShards = p.runShards;

    const biome = floor.biomeId === 'hub' ? { chapterLabel: '营地', name: '末世避难所' } : (XLY.BIOMES[floor.biomeId] || XLY.BIOMES.vault);
    const typeName = { hub: '主广场', hub_fishing: '暗河钓港', hub_kitchen: '末世灶坊', hub_citadel: '聚落广场', start: '起点', combat: '战斗区', elite: '精英区', gauntlet: '竞技试炼', horde: '狂潮血战', shop: '黑市商铺', altar: '血之祭坛', campfire: '营地篝火', treasure: '遗物宝库', mystery: '未知裂隙', secret: '隐藏密室', boss: '领主殿堂' }[room.type] || room.type;
    const tagLabel = { bounty: ' · 赏金', volatile: ' · 爆破', sanctified: ' · 圣光', swarm: ' · 虫潮' }[room.roomTag] || '';
    const stageText = state.isEndless
      ? `♾ 无尽狂潮 · 第 ${(state.endless && state.endless.wave) || state.endlessFloor || 1} 波 · ${biome.name}`
      : `${biome.chapterLabel} · ${biome.name} · ${typeName}${tagLabel}`;
    if (stageText !== lastStageKey) {
      lastStageKey = stageText;
      $('hud-stage-label').textContent = stageText;
    }

    const endlessHud = $('endless-hud');
    if (endlessHud) {
      if (state.isEndless && state.endless && state.mode === 'playing') {
        const ew = state.endless;
        const left = Math.max(0, (ew.waveTargetSpawns || 0) - (ew.enemiesSpawnedInWave || 0)) + (room.enemies ? room.enemies.filter((e) => e.hp > 0).length : 0);
        const secs = Math.floor(ew.totalTime || 0);
        const mm = String(Math.floor(secs / 60)).padStart(2, '0');
        const ss = String(secs % 60).padStart(2, '0');
        const xpPct = Math.min(100, Math.round(((ew.xp || 0) / Math.max(1, ew.xpToNext || 22)) * 100));
        const eKey = `${ew.wave}|${ew.intermissionTimer > 0 ? ew.intermissionTimer.toFixed(1) : ''}|${ew.bossActive}|${left}|${state.kills}|${mm}:${ss}|${ew.level}|${xpPct}`;
        if (eKey !== lastEndlessKey) {
          lastEndlessKey = eKey;
          const wl = $('endless-wave-label');
          const ws = $('endless-wave-sub');
          const wp = $('endless-stats-pill');
          const xl = $('endless-xp-lvl');
          const xf = $('endless-xp-fill');
          if (wl) wl.textContent = `♾ 第 ${ew.wave} 波`;
          if (ws) ws.textContent = ew.intermissionTimer > 0 ? `下一波 ${ew.intermissionTimer.toFixed(1)}s` : (ew.bossActive ? '⚠ 领主激战中' : `剩余敌潮 ${left}`);
          if (wp) wp.textContent = `💀 ${state.kills || 0} · ⏱ ${mm}:${ss}`;
          if (xl) xl.textContent = `Lv.${ew.level || 1}`;
          if (xf) xf.style.width = `${xpPct}%`;
        }
        endlessHud.classList.remove('hidden');
      } else {
        endlessHud.classList.add('hidden');
      }
    }

    const mpHud = $('mp-hud');
    if (mpHud) {
      const mp = state.mp && state.mp.active ? state.mp : null;
      if (state.mode === 'playing' && mp) {
        const isPvp = mp.mode === 'pvp';
        const partner = mp.partner;
        const modeTxt = isPvp ? '⚔ 联机对战 BO3' : '🤝 联机刷关';
        const scoreTxt = isPvp
          ? `第 ${mp.round || 1} 局 · 我方 ${mp.p1Wins || 0} : 对手 ${mp.p2Wins || 0}`
          : `协同击杀 ${mp.sharedKills || state.kills || 0}`;
        let partnerTxt = '搭档就绪';
        if (isPvp) {
          partnerTxt = partner
            ? `${partner.name || '对手'} HP ${Math.ceil(partner.hp || 0)}/${partner.maxHp || 24}${partner.shield > 0 ? ` 🛡${Math.ceil(partner.shield)}` : ''}`
            : '对手连接中';
        } else if (mp.p1Downed) {
          partnerTxt = '⚠ 你已倒地！等待队友救援';
        } else if (partner && partner.downed) {
          partnerTxt = `⚠ ${partner.name || '队友'} 倒地！靠近救援`;
        } else if (partner) {
          partnerTxt = `${partner.name || '队友'} HP ${Math.ceil(partner.hp || 0)}/${partner.maxHp || 12}`;
        }
        let stormTxt = '';
        if (isPvp) {
          if (mp.stormActive) {
            stormTxt = `🌀 深渊缩圈 R=${Math.round(mp.stormRadius || 95)}`;
          } else {
            const rem = Math.max(0, Math.ceil((mp.stormStartTime || 28) - (mp.roundTimer || 0)));
            stormTxt = `🌀 缩圈 ${rem}s`;
          }
        }
        const mKey = `${modeTxt}|${scoreTxt}|${partnerTxt}|${stormTxt}`;
        if (mKey !== lastMpHudKey) {
          lastMpHudKey = mKey;
          const mb = $('mp-mode-badge');
          const ms = $('mp-score-text');
          const ps = $('mp-partner-status');
          const sb = $('mp-storm-badge');
          if (mb) mb.textContent = modeTxt;
          if (ms) ms.textContent = scoreTxt;
          if (ps) ps.textContent = partnerTxt;
          if (sb) {
            sb.textContent = stormTxt;
            sb.classList.toggle('hidden', !isPvp);
          }
        }
        mpHud.classList.remove('hidden');
      } else {
        mpHud.classList.add('hidden');
        lastMpHudKey = '';
      }
    }

    const hubBar = $('hub-bar');
    if (hubBar) {
      hubBar.classList.toggle('hidden', state.mode !== 'hub');
      const hubShards = $('hub-shards-val');
      if (hubShards) {
        const curSh = XLY.Save.data.shards || 0;
        hubShards.textContent = String(curSh);
        if (lastHubShards !== null && lastHubShards !== curSh) triggerHudPop(hubShards);
        lastHubShards = curSh;
      }
      if (state.mode === 'hub') {
        syncQuestBanner();
        syncHubZoneBar(state.hubZoneKey || room.type || 'hub');
        syncHubEventPill(state);
      }
    }

    // Floor mutator badge
    const mutEl = $('hud-mutator');
    if (mutEl) {
      const mut = floor.mutator && XLY.MUTATORS ? XLY.MUTATORS[floor.mutator] : null;
      if (mut) {
        mutEl.textContent = `${mut.icon} ${mut.name}：${mut.desc}`;
        mutEl.style.borderColor = mut.color;
        mutEl.style.color = mut.color;
        mutEl.classList.remove('hidden');
      } else {
        mutEl.classList.add('hidden');
      }
    }

    // Power Ascension Tier badge
    const ptEl = $('hud-power-tier');
    if (ptEl && p.stats) {
      const info = p.powerTierInfo || (C.POWER_TIERS && C.POWER_TIERS[p.powerTier || 0]) || { tier: 0, name: '残火 · 凡躯', color: '#94a3b8' };
      ptEl.textContent = `⚡ ${info.name} · 火力×${p.stats.damageMult.toFixed(1)}`;
      ptEl.style.color = info.color;
      ptEl.style.borderColor = `${info.color}77`;
      ptEl.classList.toggle('tier-high', (info.tier || 0) >= 2);
      ptEl.classList.toggle('tier-god', (info.tier || 0) >= 4);
    }

    // Juicy Kill Combo Badge
    const cbEl = $('hud-combo');
    if (cbEl) {
      const cCnt = Math.max(0, Math.floor(Number(p.combo) || 0));
      if (state.mode === 'playing' && cCnt >= 2 && (p.comboTimer || 0) > 0) {
        cbEl.classList.remove('hidden');
        cbEl.classList.toggle('tier-hot', cCnt >= 5 && cCnt < 12);
        cbEl.classList.toggle('tier-god', cCnt >= 12);
        const ccEl = $('hud-combo-count');
        const ctEl = $('hud-combo-title');
        const cfEl = $('hud-combo-fill');
        if (ccEl) ccEl.textContent = `x${cCnt}`;
        if (ctEl) ctEl.textContent = cCnt >= 20 ? '神屠' : (cCnt >= 12 ? '狂澜' : (cCnt >= 5 ? '破阵' : '连斩'));
        if (cfEl) cfEl.style.width = `${Math.max(0, Math.min(100, ((p.comboTimer || 0) / 4.0) * 100))}%`;
        if (cCnt > lastComboCount) triggerHudPop(cbEl, 'combo-pop');
        lastComboCount = cCnt;
      } else {
        cbEl.classList.add('hidden');
        lastComboCount = cCnt;
      }
    }

    // Mid-run Dynamic Floor Bounty & Weather pill
    const bEl = $('hud-bounty');
    if (bEl) {
      if (state.mode === 'playing' && state.floorBounty) {
        const bt = state.floorBounty;
        const w = state.weather;
        const wStr = w ? `${w.icon}${w.name} · ` : '';
        bEl.textContent = bt.completed
          ? `${wStr}✓ 悬赏「${bt.title}」已完成`
          : `${wStr}🎯 悬赏：${bt.title} (${Math.min(bt.target, bt.progress)}/${bt.target})`;
        bEl.classList.toggle('done', Boolean(bt.completed));
        bEl.classList.remove('hidden');
      } else if (state.mode === 'hub' && state.weather) {
        bEl.textContent = `${state.weather.icon} 聚落天象：${state.weather.name}`;
        bEl.classList.remove('done');
        bEl.classList.remove('hidden');
      } else {
        bEl.classList.add('hidden');
      }
    }

    // Active synergies
    const sKey = p.synergies.map((s) => s.id).join(',');
    if (sKey !== lastSynKey) {
      lastSynKey = sKey;
      $('hud-synergies').innerHTML = p.synergies.map((s) => `<span class="synergy-badge">✦ ${s.name}</span>`).join('');
    }

    // Boss bar
    const boss = room.enemies.find((e) => e.isBoss && e.hp > 0);
    const bossWrap = $('boss-bar-wrap');
    if (boss) {
      bossWrap.classList.remove('hidden');
      $('boss-name').textContent = boss.name + (boss.phase === 2 ? ' 【狂暴】' : '');
      $('boss-subtitle').textContent = boss.subtitle || '';
      $('boss-hp-fill').style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      $('boss-phase-mark').style.display = boss.phase === 1 ? 'block' : 'none';
    } else {
      bossWrap.classList.add('hidden');
    }

    // Weapons
    const swapped = lastActiveWeaponIdx !== null && lastActiveWeaponIdx !== p.activeWeaponIdx;
    lastActiveWeaponIdx = p.activeWeaponIdx;
    [0, 1].forEach((idx) => {
      const slot = $(`slot-weapon-${idx}`);
      const w = p.weapons[idx];
      slot.classList.toggle('active', p.activeWeaponIdx === idx);
      if (w) {
        const eff = (XLY.WeaponUpgrade && XLY.WeaponUpgrade.getEffectiveWeapon)
          ? XLY.WeaponUpgrade.getEffectiveWeapon(w, XLY.Save && XLY.Save.data)
          : null;
        slot.querySelector('.slot-icon').textContent = w.icon;
        slot.querySelector('.slot-name').textContent = eff ? eff.displayName : w.name;
        slot.querySelector('.slot-type').textContent = w.typeLabel;
        const upgCls = eff && eff.upgradeLevel >= 5 ? ' wep-maxed' : (eff && eff.totalTier >= 1 ? ' wep-upgraded' : '');
        slot.className = `weapon-slot rarity-${w.rarity}${p.activeWeaponIdx === idx ? ' active' : ''}${upgCls}`;
      } else {
        slot.querySelector('.slot-icon').textContent = '—';
        slot.querySelector('.slot-name').textContent = '空槽位';
        slot.querySelector('.slot-type').textContent = idx === 0 ? '主手' : '副手';
      }
      if (swapped && p.activeWeaponIdx === idx) triggerHudPop(slot, 'slot-swap-flash');
    });

    // Relics strip
    const rKey = p.relics.join(',');
    if (rKey !== lastRelicsKey) {
      lastRelicsKey = rKey;
      const counts = {};
      for (const id of p.relics) counts[id] = (counts[id] || 0) + 1;
      const strip = $('hud-relics');
      strip.innerHTML = '';
      Object.keys(counts).forEach((id) => {
        const r = XLY.RELICS[id];
        if (!r) return;
        const chip = document.createElement('div');
        chip.className = `relic-chip rarity-${r.rarity}`;
        chip.style.color = r.color;
        chip.textContent = r.icon;
        if (counts[id] > 1) {
          const cnt = document.createElement('span');
          cnt.className = 'count';
          cnt.textContent = `x${counts[id]}`;
          chip.appendChild(cnt);
        }
        chip.addEventListener('mouseenter', () => {
          const tt = $('relic-tooltip');
          tt.dataset.relicId = id;
          tt.innerHTML = `<b style="color:${r.color}">${r.name}</b> · <span style="color:#fde68a">${r.tagline}</span><div style="color:#cbd5e1;margin-top:2px;">${r.desc}</div>`;
          tt.classList.remove('hidden');
        });
        chip.addEventListener('mouseleave', () => $('relic-tooltip').classList.add('hidden'));
        chip.addEventListener('click', (e) => {
          e.stopPropagation();
          const tt = $('relic-tooltip');
          if (!tt.classList.contains('hidden') && tt.dataset.relicId === id) {
            tt.classList.add('hidden');
            return;
          }
          tt.dataset.relicId = id;
          tt.innerHTML = `<b style="color:${r.color}">${r.name}</b> · <span style="color:#fde68a">${r.tagline}</span><div style="color:#cbd5e1;margin-top:2px;">${r.desc}</div>`;
          tt.classList.remove('hidden');
        });
        strip.appendChild(chip);
      });
    }

    // Skill cooldown widgets (dynamic primary + optional secret [R])
    const setSkillCd = (id, ratio, ready) => {
      const box = $(id);
      if (!box) return;
      box.querySelector('.skill-cd-overlay').style.height = `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`;
      box.classList.toggle('ready', Boolean(ready));
      if (ready && lastSkillReady[id] === false) triggerHudPop(box, 'skill-ready-pop');
      lastSkillReady[id] = Boolean(ready);
    };
    const pSk = XLY.SKILLS && XLY.SKILLS[p.primarySkillId || 'dragon_slash'];
    const slashBox = $('skill-slash');
    if (slashBox && pSk) {
      const ic = slashBox.querySelector('.skill-icon');
      const lb = slashBox.querySelector('.skill-label');
      if (ic) ic.textContent = pSk.icon;
      if (lb) lb.textContent = pSk.name;
      slashBox.title = `${pSk.name} [右键]`;
    }
    const dodgeBox = $('skill-dodge');
    if (dodgeBox) dodgeBox.title = `闪避 [${fmtKey(kb.dodge)}]`;
    const odBox = $('skill-overdrive');
    if (odBox) odBox.title = `灾变超载 [${fmtKey(kb.overdrive)}]`;
    const bombBox = $('skill-bomb');
    if (bombBox) bombBox.title = `战术炸弹 [${fmtKey(kb.bomb)}]`;
    setSkillCd('skill-dodge', p.dodgeCd / p.stats.dodgeCd, p.dodgeCd <= 0);
    setSkillCd('skill-slash', p.slashCd / (p.slashMaxCd || 0.72), p.slashCd <= 0);

    const secretBox = $('skill-secret');
    if (secretBox) {
      const sSk = p.secretSkillId && XLY.SKILLS ? XLY.SKILLS[p.secretSkillId] : null;
      secretBox.classList.toggle('hidden', !sSk);
      if (sSk) {
        const ic = secretBox.querySelector('.skill-icon');
        const lb = secretBox.querySelector('.skill-label');
        if (ic) ic.textContent = sSk.icon;
        if (lb) lb.textContent = sSk.name;
        secretBox.title = `${sSk.name} [${fmtKey(kb.secret)}]`;
        setSkillCd('skill-secret', (p.secretCd || 0) / (p.secretMaxCd || 9.0), (p.secretCd || 0) <= 0);
      }
    }

    setSkillCd('skill-overdrive', p.overdriveTimer > 0 ? 0 : 1 - p.entropy / 100, p.entropy >= 100);
    setSkillCd('skill-bomb', p.bombs > 0 ? 0 : 1, p.bombs > 0);

    // Context interact prompt (structured two-line card + live fishing/cooking/survivor prompts)
    const prompt = $('interact-prompt');
    const actHint = state.isTouchMode ? '点击' : fmtKey(kb.interact);
    const renderPrompt = (keyText, titleText, badgeText, descText) => {
      const pKey = `${keyText}|${titleText}|${badgeText || ''}|${descText || ''}`;
      if (pKey === lastPromptKey) return;
      lastPromptKey = pKey;
      const badge = badgeText ? `<span class="ip-badge">${badgeText}</span>` : '';
      const desc = descText ? `<div class="ip-desc">${descText}</div>` : '';
      prompt.innerHTML = `<div class="ip-head"><span class="ip-key">${keyText}</span><span>${titleText}</span>${badge}</div>${desc}`;
    };
    const activityActive = Boolean(XLY.Hub && XLY.Hub.isActivityActive && XLY.Hub.isActivityActive(state));
    if (activityActive) {
      if (state.citadelBuild) {
        const cb = state.citadelBuild;
        const bDef = XLY.City && XLY.City.BUILDINGS[cb.buildingId];
        renderPrompt(
          state.isTouchMode ? '点击' : '左键 / E',
          `${cb.mode === 'move' ? '迁移' : '摆放'}「${bDef ? bDef.name : '建筑'}」`,
          cb.valid ? '可建造' : (cb.reason || '不可建造'),
          '移动鼠标选址 · 右键 / Esc 取消'
        );
      } else if (state.fishing) {
        const f = state.fishing;
        const msg = f.phase === 'bite' ? '咬钩啦！快拉竿！' : (f.phase === 'reeling' ? '瞄准金色完美区提竿！' : (f.phase === 'catch_reveal' ? '收竿查看渔获' : '等待鱼群咬钩…'));
        renderPrompt(state.isTouchMode ? '点击' : 'E / 空格', msg, f.baitActive ? '✨ 诱饵加成' : f.spotLabel, '按 Esc 取消垂钓');
      } else if (state.cooking) {
        const ck = state.cooking;
        const msg = ck.phase === 'simmer_flip' ? `翻炒火候 ${ck.stage}/${ck.totalStages}` : (ck.phase === 'plate_reveal' ? '盛盘出锅！' : '食材下锅爆香中…');
        renderPrompt(state.isTouchMode ? '点击' : 'E / 空格', msg, ck.spiced ? '🌶 秘制香料' : ck.meal.name, '按 Esc 离开灶台');
      }
      prompt.classList.remove('hidden');
    } else {
      const nearest = XLY.Combat.findNearestInteractable(state);
      if (nearest) {
        if (nearest.kind === 'portal') {
          renderPrompt(
            actHint,
            nearest.obj.isBossVictory ? '开启章节结算 / 前往下一章' : '进入传送门',
            nearest.obj.isBossVictory ? '通关' : '下一节点',
            nearest.obj.isBossVictory ? '领主已被击溃，结算本局碎片并推进主线剧情。' : '展开远征路线图，挑选下一处要探索的地牢节点。'
          );
        } else if (nearest.kind === 'survivor') {
          const rMap = { gather: '采集', pray: '祈祷', scout: '侦察', idle: '休整' };
          renderPrompt(
            actHint,
            `与子民「${nearest.obj.name}」对话`,
            `Lv.${nearest.obj.level || 1} ${rMap[nearest.obj.role] || '采集'} · 士气${nearest.obj.mood}%`,
            '闲聊近况、摸头鼓舞、调整聚落岗位或收下心意！'
          );
        } else if (nearest.kind === 'prop') {
          const pr = nearest.obj;
          if (pr.type === 'locked_chest') {
            renderPrompt(actHint, '开启「上锁补给箱」', `钥匙 ${p.keys}/1`, '消耗 1 把钥匙开箱，掉落金币、补给并高概率开出遗物或武器。');
          } else {
            renderPrompt(actHint, `触发「${pr.label}」`, pr.shootable ? '可射击引爆' : '近距交互', pr.desc);
          }
        } else {
          const ped = nearest.obj;
          if (ped.isHubStation) {
            const tag = ped.npcType === 'fish_spot' ? '暗河钓位'
              : (ped.npcType === 'citadel_building' ? '聚落建筑'
              : (ped.npcType === 'hub_event' ? '特殊事件!'
              : (ped.npcType === 'citadel_plot' ? (ped.built ? '已建地块' : '可建空地')
              : (ped.npcType === 'cauldron' ? '灶台交互' : '营地设施'))));
            renderPrompt(actHint, ped.label, tag, ped.desc);
          } else if (ped.blind) {
            renderPrompt(actHint, '开启未知盲盒遗物', '???', '拾取前效果隐藏，高稀有遗物概率大幅提升。');
          } else if (ped.kind === 'relic') {
            const r = XLY.RELICS[ped.itemId];
            const priceStr = ped.price ? (ped.currency === 'maxhp' ? `-${ped.price / 2} 心上限` : `$${ped.price}`) : '免费';
            renderPrompt(actHint, `遗物「${r.name}」`, priceStr, r.tagline);
          } else if (ped.kind === 'weapon') {
            const w = XLY.WEAPONS[ped.itemId];
            const priceStr = ped.price ? `$${ped.price}` : '免费';
            renderPrompt(actHint, `武器「${w.name}」`, priceStr, w.typeLabel);
          } else {
            const priceStr = ped.price ? `$${ped.price}` : '';
            renderPrompt(actHint, ped.label, priceStr, ped.desc);
          }
        }
        prompt.classList.remove('hidden');
      } else {
        lastPromptKey = '';
        prompt.classList.add('hidden');
      }
    }

    // Mute button icon & virtual touch button states
    const isMuted = Boolean(XLY.Audio.isMuted());
    if (isMuted !== lastMuteState) {
      lastMuteState = isMuted;
      $('btn-mute').textContent = isMuted ? '🔇' : '🔊';
    }
    if (XLY.Touch) XLY.Touch.syncButtons(state);
  }

  function syncDifficultyButtons(diff) {
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === diff);
    });
  }

  function renderTitleResume() {
    syncFeatureLockButtons(XLY.Save && XLY.Save.data);
    const eb = (XLY.Save && XLY.Save.data && XLY.Save.data.endlessBest) || { floor: 0 };
    const tEndBtn = $('btn-title-endless');
    if (tEndBtn) {
      tEndBtn.textContent = '♾ 无尽狂潮';
      tEndBtn.title = (eb.floor || 0) > 0 ? `历史最高：第 ${eb.floor} 波` : '无尽狂潮模式';
    }
    const cEndBtn = $('btn-chapters-endless');
    if (cEndBtn) {
      cEndBtn.textContent = '♾ 无尽狂潮';
      cEndBtn.title = (eb.floor || 0) > 0 ? `历史最高：第 ${eb.floor} 波` : '无尽狂潮模式';
    }

    const btn = $('btn-continue-run');
    if (!btn) return;
    const saved = XLY.Save && XLY.Save.loadActiveRun ? XLY.Save.loadActiveRun() : null;
    if (saved && XLY.BIOMES[saved.biomeId]) {
      const b = XLY.BIOMES[saved.biomeId];
      const diffLabel = (C.DIFFICULTIES[saved.difficulty] && C.DIFFICULTIES[saved.difficulty].label) || '';
      if (saved.isEndless) {
        btn.textContent = `继续无尽狂潮（第 ${(saved.endless && saved.endless.wave) || saved.endlessFloor || 1} 波 · ${b.name} ${diffLabel}）`;
      } else {
        const layerNum = saved.floor ? (saved.floor.depth || 0) + 1 : 1;
        btn.textContent = `继续上次征途（${b.chapterLabel}·${b.name} 第${layerNum}层 ${diffLabel}）`;
      }
      btn.classList.remove('hidden');
    } else {
      btn.classList.add('hidden');
    }
  }

  function renderSanctuary(onStartPlay) {
    const data = XLY.Save.data;
    $('sanctuary-shards').textContent = data.shards;

    const rankBadge = $('sanctuary-rank-badge');
    if (rankBadge && XLY.Progression && XLY.Progression.getHunterRank) {
      const rk = XLY.Progression.getHunterRank(data);
      rankBadge.textContent = `Lv.${rk.level} · ${rk.title}`;
    }

    document.querySelectorAll('#sanctuary-cat-tabs .sanctuary-cat-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cat === sanctuaryCat);
    });

    const pTmp = XLY.Combat.createPlayer(data, data.settings.difficulty);
    $('sanctuary-stats').innerHTML = [
      ['开局生命', `${pTmp.maxHp / 2} 心`],
      ['开局护盾', `${pTmp.shield / 2} 心`],
      ['伤害倍率', `${Math.round(pTmp.stats.damageMult * 100)}%`],
      ['暴击率', `${Math.round(pTmp.stats.critChance * 100)}%`],
      ['暴击伤害', `${Math.round(pTmp.stats.critMult * 100)}%`],
      ['开局金币', pTmp.coins],
      ['开局钥匙', pTmp.keys],
      ['技能冷却', `${Math.round(((pTmp.stats.skillCdMult || 1) * 100))}%`]
    ].map(([k, v]) => `<div class="sanctuary-stat-card"><span>${k}</span><b>${v}</b></div>`).join('');

    const grid = $('sanctuary-upgrades');
    grid.innerHTML = '';
    XLY.META_UPGRADES.filter((up) => sanctuaryCat === 'all' || up.cat === sanctuaryCat).forEach((up) => {
      const rank = data.upgrades[up.id] || 0;
      const maxed = rank >= up.maxRank;
      const cost = up.baseCost + rank * up.stepCost;
      const card = document.createElement('div');
      card.className = 'upgrade-card';
      const pips = Array.from({ length: up.maxRank }, (_, i) => `<span class="upgrade-pip${i < rank ? ' filled' : ''}"></span>`).join('');
      card.innerHTML = `
        <div>
          <div class="upgrade-top">
            <span class="upgrade-title">${up.name}</span>
            <span class="upgrade-rank">Lv.${rank}/${up.maxRank}</span>
          </div>
          <div class="upgrade-desc">${up.desc}</div>
        </div>
        <div class="upgrade-pips">${pips}</div>
        <button class="upgrade-btn" ${maxed || data.shards < cost ? 'disabled' : ''}>
          ${maxed ? '已满级' : `强化（✦ ${cost}）`}
        </button>
      `;
      card.querySelector('.upgrade-btn').addEventListener('click', () => {
        if (maxed || data.shards < cost) return;
        data.shards -= cost;
        data.upgrades[up.id] = rank + 1;
        XLY.Save.persist(data);
        XLY.Audio.playBuy();
        if (XLY.Progression && XLY.Progression.evaluateAchievements) {
          const news = XLY.Progression.evaluateAchievements(data);
          news.forEach((a) => showAchievementToast(a));
        }
        renderSanctuary(onStartPlay);
      });
      grid.appendChild(card);
    });

    const codex = $('sanctuary-codex');
    const clearedCount = Object.keys(data.clearedBiomes || {}).length;
    const prog = XLY.Codex ? XLY.Codex.getProgress() : { found: 0, total: 0, pct: 0 };
    codex.innerHTML = [
      `📖 图鉴进度：${prog.found}/${prog.total}（${prog.pct}%）`,
      `🏆 成就：${Object.keys(data.achievements || {}).length}/${(XLY.ACHIEVEMENTS || []).length}`,
      `⚔ 仓库：${((data.stash && data.stash.weapons) || []).length + ((data.stash && data.stash.relics) || []).length} 件`,
      `👑 通关：${clearedCount}/${XLY.BIOME_ORDER.length}`,
      `☠ 魔物：${Object.keys(XLY.ENEMIES).length}+${Object.keys(XLY.BOSSES).length}`
    ].map((t) => `<span class="codex-tag">${t}</span>`).join('');
    const ioBox = $('save-io-box');
    if (ioBox) ioBox.classList.add('hidden');
  }

  function renderChapters(onSelectChapter) {
    const data = XLY.Save.data;
    if (XLY.Progression && XLY.Progression.syncKeysFromClears) {
      XLY.Progression.syncKeysFromClears(data);
    }
    syncDifficultyButtons(data.settings.difficulty);
    syncQuestBanner();

    const heat = Math.max(0, Math.min(10, Number(data.heatLevel) || 0));
    const heatEl = $('heat-level-val');
    if (heatEl) {
      heatEl.textContent = `🔥 热度 ${heat}`;
      heatEl.classList.toggle('hot', heat > 0);
    }
    const dailyBtn = $('btn-daily-run');
    if (dailyBtn && XLY.Progression && XLY.Progression.getDailyChallenge) {
      const dc = XLY.Progression.getDailyChallenge();
      const db = XLY.BIOMES[dc.biomeId];
      const clearedToday = Boolean(data.dailyBest && data.dailyBest[dc.dateKey]);
      dailyBtn.textContent = `📅 每日：${db ? db.name : dc.biomeId}${clearedToday ? ' ✓' : ''}`;
    }
    const cEndBtn = $('btn-chapters-endless');
    if (cEndBtn) {
      const eb = (data.endlessBest && data.endlessBest.floor) || 0;
      cEndBtn.textContent = '♾ 无尽狂潮';
      cEndBtn.title = eb > 0 ? `历史最高：第 ${eb} 波` : '无尽狂潮模式';
    }

    const q = XLY.StoryData && XLY.StoryData.getCurrentQuest ? XLY.StoryData.getCurrentQuest(data) : null;
    const keysSummary = $('worldmap-keys-summary');
    if (keysSummary && XLY.CHAPTER_KEYS) {
      const keyIds = Object.keys(XLY.CHAPTER_KEYS).filter((k) => k !== 'genesis_spark');
      const ownedCnt = keyIds.filter((kid) => Boolean(data.unlockedKeys && data.unlockedKeys[kid])).length;
      keysSummary.innerHTML = `<span style="margin-right:4px;flex-shrink:0;">密匙 ${ownedCnt}/${keyIds.length}</span>` + keyIds.map((kid) => {
        const k = XLY.CHAPTER_KEYS[kid];
        const owned = Boolean(data.unlockedKeys && data.unlockedKeys[kid]);
        return `<span class="wm-key-chip${owned ? ' owned' : ''}" title="${k.name}：${k.desc}">${k.icon}</span>`;
      }).join('');
    }

    const acts = XLY.CHAPTER_ACTS || [];
    if (XLY.BIOMES[selectedChapterId] && XLY.BIOMES[selectedChapterId].act) {
      if (!acts.some((a) => a.id === activeChapterAct && a.biomeIds.includes(selectedChapterId))) {
        activeChapterAct = XLY.BIOMES[selectedChapterId].act;
      }
    }
    const curAct = acts.find((a) => a.id === activeChapterAct) || acts[0];

    const tabsWrap = $('chapter-act-tabs');
    if (tabsWrap) {
      tabsWrap.innerHTML = '';
      acts.forEach((act) => {
        const clearedInAct = act.biomeIds.filter((bid) => ((data.clearedBiomes && data.clearedBiomes[bid]) || 0) > 0).length;
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = `act-tab${curAct && act.id === curAct.id ? ' active' : ''}`;
        tab.innerHTML = `<div><span class="act-tab-title">${act.title}</span><span class="act-tab-sub">${act.sub} · ${act.range}</span></div><span class="act-tab-prog">${clearedInAct}/${act.biomeIds.length}</span>`;
        tab.addEventListener('click', () => {
          XLY.Audio.playUiClick();
          activeChapterAct = act.id;
          const qHit = q && !q.completedAll && act.biomeIds.includes(q.targetBiomeId) ? q.targetBiomeId : null;
          selectedChapterId = qHit || act.biomeIds[0];
          renderChapters(onSelectChapter);
        });
        tabsWrap.appendChild(tab);
      });
    }

    const listWrap = $('chapter-list');
    if (listWrap && curAct) {
      listWrap.innerHTML = '';
      curAct.biomeIds.forEach((id) => {
        const b = XLY.BIOMES[id];
        if (!b) return;
        const boss = XLY.BOSSES[b.bossId];
        const clears = (data.clearedBiomes && data.clearedBiomes[id]) || 0;
        const st = XLY.Progression ? XLY.Progression.getChapterUnlockState(id, data) : { unlocked: true };
        const isSelected = id === selectedChapterId;
        const isQuest = q && !q.completedAll && q.targetBiomeId === id && st.unlocked;
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `chapter-row${isSelected ? ' selected' : ''}${st.unlocked ? '' : ' locked'}`;
        row.style.setProperty('--row-accent', (b.palette && b.palette.wallTrim) || '#d98a2b');
        const starText = !st.unlocked ? '🔒' : (isSelected ? '进入 ▶' : (clears > 0 ? `★${clears}` : (isQuest ? '✦' : '●')));
        row.innerHTML = `
          <div class="chapter-row-idx">${b.isSide ? b.index : `#${b.index}`}</div>
          <div class="chapter-row-info">
            <div class="chapter-row-name">${b.name}</div>
            <div class="chapter-row-sub">${b.chapterLabel} · ${boss ? boss.name : '未知领主'}</div>
          </div>
          <div class="chapter-row-star${clears > 0 || isSelected ? '' : ' dim'}">${starText}</div>
        `;
        row.addEventListener('click', () => {
          XLY.Audio.playUiClick();
          if (selectedChapterId === id && st.unlocked) {
            onSelectChapter(id);
            return;
          }
          selectedChapterId = id;
          renderChapters(onSelectChapter);
        });
        listWrap.appendChild(row);
      });
    }

    const spot = $('chapter-spotlight');
    if (spot) {
      const b = XLY.BIOMES[selectedChapterId] || XLY.BIOMES.vault;
      const boss = XLY.BOSSES[b.bossId];
      const clears = (data.clearedBiomes && data.clearedBiomes[b.id]) || 0;
      const st = XLY.Progression ? XLY.Progression.getChapterUnlockState(b.id, data) : { unlocked: true, requires: [], missing: [], dropsKey: null };
      const ip = b.interactProp;
      const skData = data.skills || {};
      const pSk = XLY.SKILLS && XLY.SKILLS[skData.equippedPrimary || 'dragon_slash'];
      const sSk = skData.equippedSecret && XLY.SKILLS ? XLY.SKILLS[skData.equippedSecret] : null;
      const stObj = data.stash || {};
      const eqW = stObj.equippedWeapon && XLY.WEAPONS[stObj.equippedWeapon] ? XLY.WEAPONS[stObj.equippedWeapon].name : '脉冲手枪（默认）';
      const eqRCount = Array.isArray(stObj.equippedRelics) ? stObj.equippedRelics.length : 0;
      const bl = data.activeBlessing && XLY.BLESSINGS ? XLY.BLESSINGS[data.activeBlessing] : null;
      const bestH = (data.bestHeat && data.bestHeat[b.id]) || 0;
      const specWep = b.specialWeapon && XLY.WEAPONS ? XLY.WEAPONS[b.specialWeapon] : null;
      const charDef = (XLY.CHARACTERS && XLY.Save && XLY.Save.getCharacterId) ? (XLY.CHARACTERS[XLY.Save.getCharacterId()] || XLY.CHARACTERS.vanguard) : null;

      spot.innerHTML = `
        <div class="spotlight-banner" style="background:${b.bannerGrad}">
          <div>
            <div class="spotlight-banner-kicker">${b.isSide ? '支线秘境 · ' : ''}${b.chapterLabel}${bestH > 0 ? ` · 最高热度 Lv.${bestH}` : ''}</div>
            <div class="spotlight-banner-title">${b.name}</div>
            <div class="spotlight-banner-en">${b.english}</div>
          </div>
          <span class="chapter-clear-badge">${clears > 0 ? `★ 已通关 ${clears} 次` : (st.unlocked ? '可挑战' : '待解锁')}</span>
        </div>
        <div class="spotlight-body">
          <div class="spotlight-desc">${b.desc}</div>
          <div class="wm-unlock-box${st.unlocked ? ' ready' : ''}">
            <div class="spotlight-card-label"><span>${st.unlocked ? '已满足进入条件' : '解锁所需密匙（仅来自前章）'}</span></div>
            ${st.requires.length === 0
              ? '<div class="wm-req-row met">✓ 初始开放区域，可直接出征</div>'
              : st.requires.map((rq) => `<div class="wm-req-row ${rq.owned ? 'met' : 'miss'}">${rq.owned ? '✓' : '✕'} ${rq.icon} <b>${rq.name}</b> <span style="opacity:0.8">（${rq.fromLabel}）</span></div>`).join('')}
            ${!st.unlocked && st.missing.length > 0 && st.missing[0].fromBiome
              ? `<button type="button" class="mini-toggle-btn btn-jump-prereq" data-target="${st.missing[0].fromBiome}" style="align-self:flex-start;margin-top:4px;">定位前置：${st.missing[0].fromLabel}</button>`
              : ''}
          </div>
          <div class="spotlight-cards">
            <div class="spotlight-card">
              <div class="spotlight-card-label"><span>终层领主 & 首次掉落</span></div>
              <div class="spotlight-card-val boss">☠ ${boss ? boss.name : '未知'}</div>
              ${st.dropsKey ? `<div class="spotlight-card-sub">掉落密匙：<b style="color:#f4d29b">${st.dropsKey.icon} ${st.dropsKey.name}</b></div>` : ''}
            </div>
            ${specWep ? `
              <div class="spotlight-card">
                <div class="spotlight-card-label"><span>本地图专属特殊武器</span><span class="spotlight-trigger-pill">宝库 / 领主</span></div>
                <div class="spotlight-card-val" style="color:${specWep.color}">${specWep.icon} ${specWep.name}</div>
                <div class="spotlight-card-sub">${specWep.typeLabel} · ${specWep.desc}</div>
              </div>
            ` : (ip ? `
              <div class="spotlight-card">
                <div class="spotlight-card-label"><span>专属交互机关</span><span class="spotlight-trigger-pill">${ip.trigger}</span></div>
                <div class="spotlight-card-val" style="color:${ip.color}">${ip.icon} ${ip.name}</div>
                <div class="spotlight-card-sub">${ip.desc}</div>
              </div>
            ` : '')}
          </div>
          <div class="wm-loadout-mini">
            <div style="font-weight:700;color:#f4d29b;">当前出征整备${charDef ? ` · ${charDef.icon} ${charDef.name}` : ''}</div>
            <div>主动技：${pSk ? `${pSk.icon} ${pSk.name}` : '无'} ｜ 秘技：${sSk ? `${sSk.icon} ${sSk.name}` : '未装配'} ｜ 武器：${eqW} ｜ 遗物：${eqRCount} 件</div>
            ${ip && specWep ? `<div style="color:${ip.color}">机关：${ip.icon} ${ip.name}（${ip.trigger}）</div>` : ''}
            ${heat > 0 ? `<div style="color:#fb923c">灾变热度 Lv.${heat}：敌血 +${heat * 10}% ｜ 收益 +${heat * 15}%</div>` : ''}
            ${bl ? `<div style="color:${bl.color}">熔炉赐福：${bl.icon} ${bl.name}</div>` : ''}
          </div>
        </div>
        <div class="spotlight-actions">
          <button type="button" class="btn-primary btn-enter-chapter" ${st.unlocked ? '' : 'disabled'}>
            ${st.unlocked ? `进入 ${b.chapterLabel} · ${b.name}` : '需先获取前置章节密匙'}
          </button>
        </div>
      `;

      const jumpBtn = spot.querySelector('.btn-jump-prereq');
      if (jumpBtn) {
        jumpBtn.addEventListener('click', () => {
          XLY.Audio.playUiClick();
          setSelectedChapter(jumpBtn.dataset.target);
          renderChapters(onSelectChapter);
        });
      }
      const enterBtn = spot.querySelector('.btn-enter-chapter');
      if (enterBtn && st.unlocked) {
        enterBtn.addEventListener('click', () => {
          XLY.Audio.playUiClick();
          onSelectChapter(b.id);
        });
      }
      const footerEnter = $('btn-chapters-enter');
      if (footerEnter) {
        footerEnter.disabled = !st.unlocked;
        footerEnter.textContent = st.unlocked
          ? `进入 ${b.chapterLabel} · ${b.name}`
          : `未解锁（需前置密匙）`;
        footerEnter.onclick = () => {
          if (!st.unlocked) return;
          XLY.Audio.playUiClick();
          onSelectChapter(b.id);
        };
      }
    }
  }

  function renderProgression(tabId, onChange) {
    if (tabId) activeProgTab = tabId;
    const data = XLY.Save.data;
    const shardsEl = $('prog-shards');
    if (shardsEl) shardsEl.textContent = String(data.shards || 0);
    document.querySelectorAll('#prog-tabs .codex-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === activeProgTab);
    });
    const content = $('prog-content');
    if (!content) return;
    content.innerHTML = '';

    if (activeProgTab === 'skills' && XLY.SKILLS && XLY.Progression) {
      const skData = data.skills || { owned: { dragon_slash: 1 }, equippedPrimary: 'dragon_slash', equippedSecret: null };
      const eqP = XLY.SKILLS[skData.equippedPrimary || 'dragon_slash'];
      const eqS = skData.equippedSecret ? XLY.SKILLS[skData.equippedSecret] : null;
      const bar = document.createElement('div');
      bar.className = 'skill-loadout-bar';
      bar.innerHTML = `
        <div class="skill-slot-preview"><span>主动技 [右键]</span><b style="color:${eqP ? eqP.color : '#fff'}">${eqP ? `${eqP.icon} ${eqP.name} (Lv.${skData.owned[eqP.id] || 1})` : '未装配'}</b></div>
        <div class="skill-slot-preview"><span>秘技槽 [R]</span><b style="color:${eqS ? eqS.color : '#94a3b8'}">${eqS ? `${eqS.icon} ${eqS.name} (Lv.${skData.owned[eqS.id] || 1})` : '未装配（购买后可装）'}</b></div>
      `;
      content.appendChild(bar);

      const grid = document.createElement('div');
      grid.className = 'skills-grid';
      Object.values(XLY.SKILLS).forEach((sk) => {
        const lv = (skData.owned && skData.owned[sk.id]) || 0;
        const owned = lv > 0;
        const maxed = lv >= 5;
        const isEq = sk.slot === 'primary' ? skData.equippedPrimary === sk.id : skData.equippedSecret === sk.id;
        const st = XLY.Progression.getSkillStats(sk.id, Math.max(1, lv));
        const cost = owned ? st.upgradeCost : sk.cost;
        const achName = sk.achUnlock && XLY.ACHIEVEMENTS ? (XLY.ACHIEVEMENTS.find((a) => a.id === sk.achUnlock) || {}).name : '';
        const card = document.createElement('div');
        card.className = `skill-card${isEq ? ' equipped' : ''}`;
        card.style.borderColor = isEq ? '#fbbf24' : `${sk.color}55`;
        card.innerHTML = `
          <div class="skill-card-head">
            <span style="font-size:14px;font-weight:900;color:${sk.color}">${sk.icon} ${sk.name}</span>
            <span class="codex-pill">${sk.slot === 'primary' ? '主动 [右键]' : '秘技 [R]'} · ${owned ? `Lv.${lv}/5` : '未解锁'}</span>
          </div>
          <div class="codex-card-desc">${sk.desc}</div>
          <div style="font-size:10.5px;color:#cbd5e1;">冷却 ${st.cd}s${st.dmg ? ` ｜ 伤害 ${st.dmg}` : ''}${st.duration ? ` ｜ 持续 ${st.duration}s` : ''}</div>
          ${achName && !owned ? `<div style="font-size:10px;color:#fde68a;">也可通过成就「${achName}」免费解锁</div>` : ''}
          <div class="skill-card-actions">
            <button type="button" class="btn-sk-buy primary" ${maxed || data.shards < cost ? 'disabled' : ''}>
              ${maxed ? '已满级' : (owned ? `升级 (✦${cost})` : `购买 (✦${cost})`)}
            </button>
            <button type="button" class="btn-sk-eq" ${!owned || isEq ? 'disabled' : ''}>
              ${isEq ? '已装配' : '装配'}
            </button>
          </div>
        `;
        card.querySelector('.btn-sk-buy').addEventListener('click', () => {
          const res = XLY.Save.buyOrUpgradeSkill(sk.id);
          if (res.ok) {
            XLY.Audio.playBuy();
            if (onChange) onChange();
            renderProgression('skills', onChange);
          }
        });
        card.querySelector('.btn-sk-eq').addEventListener('click', () => {
          if (XLY.Save.equipSkill(sk.id)) {
            XLY.Audio.playUiClick();
            renderProgression('skills', onChange);
          }
        });
        grid.appendChild(card);
      });
      content.appendChild(grid);
    } else if (activeProgTab === 'stash') {
      const st = data.stash || { weapons: [], relics: [], equippedWeapon: null, equippedRelics: [] };
      const maxSlots = 1 + ((data.upgrades && data.upgrades.stash_slots) || 0);
      const eqW = st.equippedWeapon && XLY.WEAPONS[st.equippedWeapon] ? XLY.WEAPONS[st.equippedWeapon].name : '无（使用默认）';
      const infoBar = document.createElement('div');
      infoBar.className = 'skill-slot-preview';
      infoBar.innerHTML = `<span>出征带入槽位：武器 <b>1</b> 槽（当前：${eqW}） ｜ 遗物 <b>${(st.equippedRelics || []).length}/${maxSlots}</b> 槽</span><span style="color:#94a3b8;font-size:11px;">升级「行囊扩容」可扩充遗物槽</span>`;
      content.appendChild(infoBar);

      const items = [
        ...(st.weapons || []).map((id) => ({ kind: 'weapon', id, def: XLY.WEAPONS[id] })),
        ...(st.relics || []).map((id) => ({ kind: 'relic', id, def: XLY.RELICS[id] }))
      ].filter((x) => x.def);

      if (items.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'spotlight-card';
        empty.innerHTML = '<div class="spotlight-card-val">仓库还是空的</div><div class="spotlight-card-sub">完成关卡结算时可带出武器或遗物（胜利 2 件 / 战败抢救 1 件），也可在「灵魂熔炉」直接淬炼！</div>';
        content.appendChild(empty);
      } else {
        const grid = document.createElement('div');
        grid.className = 'stash-grid';
        items.forEach(({ kind, id, def }) => {
          const isEq = kind === 'weapon' ? st.equippedWeapon === id : (st.equippedRelics || []).includes(id);
          const card = document.createElement('div');
          card.className = `stash-item-card${isEq ? ' equipped' : ''}`;
          card.innerHTML = `
            <div class="skill-card-head">
              <span style="font-size:13.5px;font-weight:900;color:${def.color || '#fde68a'}">${def.icon} ${def.name}</span>
              <span class="codex-pill">${kind === 'weapon' ? '武器' : '遗物'}</span>
            </div>
            <div class="codex-card-desc">${def.desc || def.tagline || ''}</div>
            <div class="skill-card-actions">
              <button type="button" class="btn-st-eq primary">${isEq ? '卸下' : '带入出征'}</button>
              <button type="button" class="btn-st-salvage">分解 (+15✦)</button>
            </div>
          `;
          card.querySelector('.btn-st-eq').addEventListener('click', () => {
            XLY.Save.toggleStashEquip(kind, id);
            XLY.Audio.playUiClick();
            renderProgression('stash', onChange);
          });
          card.querySelector('.btn-st-salvage').addEventListener('click', () => {
            const listKey = kind === 'weapon' ? 'weapons' : 'relics';
            const idx = st[listKey].indexOf(id);
            if (idx >= 0) st[listKey].splice(idx, 1);
            if (kind === 'weapon' && st.equippedWeapon === id) st.equippedWeapon = null;
            if (kind === 'relic' && Array.isArray(st.equippedRelics)) {
              const rIdx = st.equippedRelics.indexOf(id);
              if (rIdx >= 0) st.equippedRelics.splice(rIdx, 1);
            }
            data.shards = (data.shards || 0) + 15;
            XLY.Save.persist(data);
            XLY.Audio.playCoin();
            renderProgression('stash', onChange);
          });
          grid.appendChild(card);
        });
        content.appendChild(grid);
      }
    } else if (activeProgTab === 'achievements' && XLY.ACHIEVEMENTS) {
      const unlockedMap = data.achievements || {};
      const unlockedCnt = XLY.ACHIEVEMENTS.filter((a) => unlockedMap[a.id]).length;
      const head = document.createElement('div');
      head.className = 'skill-slot-preview';
      head.innerHTML = `<span>成就进度：<b>${unlockedCnt} / ${XLY.ACHIEVEMENTS.length}</b></span><span style="color:#fde68a;font-size:11px;">达成后自动发放灵魂碎片与隐藏技能奖励！</span>`;
      content.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'ach-grid';
      XLY.ACHIEVEMENTS.forEach((a) => {
        const done = Boolean(unlockedMap[a.id]);
        const skExtra = a.rewardSkill && XLY.SKILLS[a.rewardSkill] ? ` · 解锁【${XLY.SKILLS[a.rewardSkill].name}】` : '';
        const card = document.createElement('div');
        card.className = `ach-card${done ? ' unlocked' : ' locked'}`;
        card.innerHTML = `
          <div class="ach-card-head">
            <span style="font-size:13.5px;font-weight:900;color:${done ? '#fde68a' : '#cbd5e1'}">${a.icon} ${a.name}</span>
            <span class="codex-pill">${done ? '已达成' : '未完成'}</span>
          </div>
          <div class="codex-card-desc">${a.desc}</div>
          <div class="ach-reward">奖励：✦ +${a.rewardShards}${skExtra}</div>
        `;
        grid.appendChild(card);
      });
      content.appendChild(grid);
    }
  }

  function renderRouteMap(route, player, previewOnly, onSelectNode) {
    if (!route) return;
    const biome = XLY.BIOMES[route.biomeId];
    $('route-title').textContent = `${biome.chapterLabel} · ${biome.name} — 远征路线图`;
    const mapW = route.mapWidth || 920;
    const mapH = route.mapHeight || 340;
    $('route-subtitle').textContent = previewOnly
      ? `共 ${route.layers.length} 层节点 · 当前为预览模式，清理本层后进入传送门推进。`
      : `共 ${route.layers.length} 层节点 · 点击发光节点前往下一层，击败终层领主即可通关！`;
    $('btn-route-close').classList.toggle('hidden', !previewOnly);
    const retreatBtn = $('btn-route-sanctuary');
    if (retreatBtn) {
      retreatBtn.textContent = '撤回避难所';
      retreatBtn.classList.remove('btn-danger-confirm');
      delete retreatBtn.dataset.armed;
    }

    if (player) {
      $('route-hero-bar').innerHTML = `<span>❤ ${player.hp / 2}/${player.maxHp / 2}</span><span>🛡 ${player.shield / 2}</span><span style="color:#fbbf24">$ ${player.coins}</span><span style="color:#c084fc">✦ ${player.runShards}</span>`;
    }

    const svg = $('route-svg');
    const nodesWrap = $('route-nodes');
    const headersWrap = $('route-layer-headers');
    svg.setAttribute('viewBox', `0 0 ${mapW} ${mapH}`);
    nodesWrap.innerHTML = '';

    if (headersWrap) {
      headersWrap.innerHTML = '';
      route.layers.forEach((layerNodes, idx) => {
        if (!layerNodes.length) return;
        const avgX = layerNodes.reduce((sum, n) => sum + n.x, 0) / layerNodes.length;
        const lbl = document.createElement('span');
        const isLast = idx === route.layers.length - 1;
        lbl.className = `route-layer-col-label${isLast ? ' is-boss' : ''}`;
        lbl.style.left = `${(avgX / mapW) * 100}%`;
        lbl.textContent = isLast ? '终层·领主' : `第${idx + 1}层`;
        headersWrap.appendChild(lbl);
      });
    }

    const nodeMap = {};
    route.layers.forEach((l) => l.forEach((n) => { nodeMap[n.id] = n; }));

    let lines = '';
    route.layers.forEach((l) => {
      l.forEach((n) => {
        n.nextIds.forEach((tid) => {
          const t = nodeMap[tid];
          if (!t) return;
          const active = n.visited && (t.available || t.visited);
          const stroke = active ? '#fbbf24' : 'rgba(148,163,184,0.32)';
          const width = active ? 3.5 : 2;
          const dash = active ? '' : 'stroke-dasharray="5 5"';
          lines += `<line x1="${n.x}" y1="${n.y}" x2="${t.x}" y2="${t.y}" stroke="${stroke}" stroke-width="${width}" ${dash} />`;
        });
      });
    });
    svg.innerHTML = lines;

    const info = $('route-node-info');
    route.layers.forEach((l) => {
      l.forEach((n) => {
        const el = document.createElement('button');
        const isCurrent = route.currentNodeId === n.id;
        const canClick = !previewOnly && n.available;
        el.className = `route-node rn-type-${n.type} ` + (isCurrent ? 'node-current' : (n.visited ? 'node-visited' : (canClick ? 'node-available' : 'node-locked')));
        el.style.left = `${(n.x / mapW) * 100}%`;
        el.style.top = `${(n.y / mapH) * 100}%`;
        el.innerHTML = `<div class="rn-icon">${n.icon}</div><div class="rn-label">${n.label}</div>`;
        const showNodeInfo = () => {
          info.innerHTML = `<b style="color:#fde68a">第 ${n.layer + 1} 层 · ${n.label}</b> — ${n.desc}`;
        };
        el.addEventListener('mouseenter', showNodeInfo);
        el.addEventListener('touchstart', showNodeInfo, { passive: true });
        if (canClick) {
          el.addEventListener('click', () => {
            XLY.Audio.playUiClick();
            onSelectNode(n);
          });
        } else {
          el.addEventListener('click', showNodeInfo);
        }
        nodesWrap.appendChild(el);
      });
    });

    const stage = document.querySelector('.route-map-stage');
    if (stage && stage.scrollWidth > stage.clientWidth) {
      const focusNode = nodesWrap.querySelector('.node-available') || nodesWrap.querySelector('.node-current');
      if (focusNode) {
        const targetLeft = focusNode.offsetLeft - stage.clientWidth / 2;
        stage.scrollLeft = Math.max(0, targetLeft);
      }
    }
  }

  function renderPause(state) {
    const p = state.player;
    if (!p) return;
    $('vol-sfx').value = Math.round(XLY.Save.data.settings.sfxVol * 100);
    $('vol-bgm').value = Math.round(XLY.Save.data.settings.bgmVol * 100);
    const touchLabel = { auto: '自动', on: '开启', off: '关闭' }[XLY.Save.data.settings.touchMode || 'auto'] || '自动';
    $('toggle-touch-ui').textContent = `触控：${touchLabel}`;
    $('toggle-auto-aim').textContent = `自动瞄准：${XLY.Save.data.settings.autoAim !== false ? '开' : '关'}`;
    const qLabel = { ultra: '超清', high: '高清', standard: '流畅' }[XLY.Save.data.settings.renderQuality || 'ultra'] || '超清';
    const qBtn = $('toggle-quality');
    if (qBtn) qBtn.textContent = `清晰度：${qLabel}`;
    const lBtn = $('toggle-lighting');
    if (lBtn) lBtn.textContent = `光影：${XLY.Save.data.settings.lightingEnabled === false ? '关' : '开'}`;
    const saveStatus = $('pause-save-status');
    if (saveStatus) {
      const ts = XLY.Save.data.lastSavedAt;
      if (ts) {
        const d = new Date(ts);
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        saveStatus.textContent = `已存档 ${hh}:${mm}`;
      } else {
        saveStatus.textContent = '';
      }
    }

    $('pause-stats').innerHTML = [
      ['生命值', `${p.hp / 2} / ${p.maxHp / 2} 心`],
      ['护盾值', `${p.shield / 2} 心`],
      ['伤害倍率', `${Math.round(p.stats.damageMult * 100)}%`],
      ['射速倍率', `${Math.round(p.stats.fireRateMult * 100)}%`],
      ['暴击率', `${Math.round(p.stats.critChance * 100)}%`],
      ['暴击伤害', `${Math.round(p.stats.critMult * 100)}%`],
      ['移动速度', Math.round(p.stats.moveSpeed)],
      ['额外投射物', `+${p.stats.extraProjectiles}`],
      ['穿透 / 弹射', `${p.stats.pierce} / ${p.stats.bounces}`],
      ['自动追踪', p.stats.homing ? '已启用' : '无']
    ].map(([k, v]) => `<div class="stat-row"><span>${k}</span><b>${v}</b></div>`).join('');

    $('pause-weapons').innerHTML = p.weapons.map((w, i) => {
      const eff = (XLY.WeaponUpgrade && XLY.WeaponUpgrade.getEffectiveWeapon)
        ? XLY.WeaponUpgrade.getEffectiveWeapon(w, XLY.Save && XLY.Save.data)
        : null;
      const dName = eff ? eff.displayName : w.name;
      const statTxt = eff ? ` · 伤害 ${eff.effectiveDamage} / 射速 ${eff.effectiveFireRate}` : '';
      return `
      <div class="pw-card rarity-${w.rarity}">
        <b>${w.icon} ${dName}</b> ${i === p.activeWeaponIdx ? '<span style="color:#fbbf24">（当前）</span>' : ''}<span style="color:#7dd3fc;font-size:11px;">${statTxt}</span>
        <p>${w.desc}</p>
      </div>`;
    }).join('');

    $('pause-synergies').innerHTML = p.synergies.length
      ? p.synergies.map((s) => `<div class="syn-row"><b>✦ ${s.name}</b> — ${s.desc}</div>`).join('')
      : '<div style="color:#94a3b8">尚未激活协同共鸣（集齐成对遗物即可自动激活）。</div>';

    const counts = {};
    for (const id of p.relics) counts[id] = (counts[id] || 0) + 1;
    const keys = Object.keys(counts);
    $('pause-relics').innerHTML = keys.length
      ? keys.map((id) => {
        const r = XLY.RELICS[id];
        return `<div class="pr-row rarity-${r.rarity}"><b>${r.icon} ${r.name}${counts[id] > 1 ? ` x${counts[id]}` : ''}</b> — <span>${r.desc}</span></div>`;
      }).join('')
      : '<div style="color:#94a3b8">本局暂未收集遗物。</div>';
  }

  function renderEnd(victory, state, nextBiomeId, metaInfo) {
    const meta = metaInfo || {};
    const mpRes = meta.mpResult || null;
    const biome = (XLY.BIOMES && state.floor && XLY.BIOMES[state.floor.biomeId]) || (XLY.BIOMES && XLY.BIOMES.vault) || { name: '锈蚀避难所', chapterLabel: '第1章' };
    const isEndless = Boolean(state.isEndless);
    const eb = (XLY.Save && XLY.Save.data && XLY.Save.data.endlessBest) || { floor: 0, kills: 0 };
    if (mpRes && mpRes.mode === 'pvp') {
      const shards = mpRes.rewardShards !== undefined ? mpRes.rewardShards : (mpRes.shards || 0);
      $('end-badge').textContent = victory ? 'PVP ARENA VICTORY' : 'PVP ARENA FINISHED';
      $('end-title').textContent = victory
        ? `👑 决斗总胜利！（${mpRes.p1Wins || 0} : ${mpRes.p2Wins || 0}）`
        : `⚔ 决斗落败（${mpRes.p1Wins || 0} : ${mpRes.p2Wins || 0}）`;
      $('end-subtitle').textContent = `对手：${mpRes.partnerName || '决斗对手'} · 共战 ${mpRes.roundsPlayed || 2} 局 · 决斗奖赏已自动入库。`;
      const rankEl = $('end-rank-seal');
      if (rankEl) {
        rankEl.style.setProperty('--rank-color', victory ? '#fde047' : '#38bdf8');
        rankEl.innerHTML = `<span class="rank-grade">${victory ? 'WIN' : 'GG'}</span><div class="rank-meta"><b>${victory ? '竞技场胜者' : '角斗历练'}</b><span>比分 ${mpRes.p1Wins || 0} : ${mpRes.p2Wins || 0}</span></div>`;
      }
      $('end-shards-earned').textContent = `✦ 决斗奖励 +${shards} 灵魂碎片`;
      const keyBanner = $('end-key-banner');
      if (keyBanner) keyBanner.classList.add('hidden');
      const extractBox = $('end-extract-box');
      if (extractBox) extractBox.classList.add('hidden');
      const summary = $('end-summary');
      if (summary) {
        summary.innerHTML = [
          ['对战模式', '多人联机对战 (BO3)'],
          ['最终比分', `${mpRes.p1Wins || 0} : ${mpRes.p2Wins || 0}`],
          ['对阵选手', mpRes.partnerName || 'AI 对手'],
          ['灵魂碎片', `+${shards}`]
        ].map(([k, v]) => `<div class="summary-cell"><span>${k}</span><b>${v}</b></div>`).join('');
      }
      const nextBtn = $('btn-end-next-chapter');
      if (nextBtn) nextBtn.classList.add('hidden');
      return;
    }
    $('end-badge').textContent = isEndless
      ? 'ENDLESS ABYSS RECORD'
      : (state.isDaily
        ? (victory ? 'DAILY CHALLENGE CLEARED' : 'DAILY CHALLENGE FAILED')
        : (victory ? 'CHAPTER CLEARED' : 'EXPEDITION FAILED'));
    const hName = XLY.Save.getHeroName ? XLY.Save.getHeroName() : '末世行者';
    $('end-title').textContent = isEndless
      ? `无尽狂潮 · 止步第 ${state.endlessFloor || 1} 波`
      : (victory ? `征服「${biome.name}」！` : `${hName}倒下了…`);
    $('end-subtitle').textContent = isEndless
      ? `历史最高纪录：第 ${Math.max(eb.floor || 0, state.endlessFloor || 1)} 波（共斩杀 ${state.kills} 敌）· 灵魂碎片已全部带回避难所。`
      : (victory
        ? `成功击败${biome.chapterLabel}领主！灵魂碎片已全部带回末世避难所。`
        : '本局获得的灵魂碎片已安全保留，前往避难所强化后卷土重来吧。');
    const rankEl = $('end-rank-seal');
    if (rankEl) {
      const rank = meta.rank || (XLY.Progression && XLY.Progression.computeRunRank ? XLY.Progression.computeRunRank(victory, state) : null);
      if (rank) {
        rankEl.style.setProperty('--rank-color', rank.color);
        rankEl.innerHTML = `<span class="rank-grade">${rank.grade}</span><div class="rank-meta"><b>${rank.title}</b><span>远征评分 ${rank.score}</span></div>`;
      } else {
        rankEl.innerHTML = '';
      }
    }
    $('end-shards-earned').textContent = `✦ 本局带回 +${state.player.runShards} 灵魂碎片`;

    const keyBanner = $('end-key-banner');
    if (keyBanner) {
      if (victory && meta.droppedKey) {
        keyBanner.classList.remove('hidden');
        keyBanner.textContent = meta.isNewKey
          ? `🗝 首次夺得关键密匙：${meta.droppedKey.icon} ${meta.droppedKey.name}！已解锁新的世界地图章节。`
          : `🗝 持有密匙：${meta.droppedKey.icon} ${meta.droppedKey.name}（${meta.droppedKey.desc}）`;
      } else {
        keyBanner.classList.add('hidden');
      }
    }

    const extractBox = $('end-extract-box');
    if (extractBox) {
      const weps = (state.player.weapons || []).map((w) => ({ kind: 'weapon', id: w.id, name: w.name, icon: w.icon }));
      const uniqueRelics = [...new Set(state.player.relics || [])]
        .map((id) => XLY.RELICS[id])
        .filter(Boolean)
        .map((r) => ({ kind: 'relic', id: r.id, name: r.name, icon: r.icon }));
      const candidates = [...weps, ...uniqueRelics];
      const maxExtract = (victory || (isEndless && (state.endlessFloor || 1) >= 3)) ? 2 : 1;
      if (candidates.length > 0) {
        let picked = 0;
        extractBox.classList.remove('hidden');
        extractBox.innerHTML = `<div class="extract-title">🎒 选择带出对局存入仓库的装备（可选 ${maxExtract} 件）</div><div class="extract-grid"></div>`;
        const eGrid = extractBox.querySelector('.extract-grid');
        const st = XLY.Save.data.stash || { weapons: [], relics: [] };
        candidates.forEach((item) => {
          const already = item.kind === 'weapon' ? (st.weapons || []).includes(item.id) : (st.relics || []).includes(item.id);
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = `extract-chip${already ? ' done' : ''}`;
          chip.disabled = already;
          chip.textContent = `${item.icon} ${item.name}${already ? '（已入库）' : ''}`;
          chip.addEventListener('click', () => {
            if (chip.disabled || picked >= maxExtract) return;
            const res = XLY.Save.extractToStash(item.kind, item.id);
            if (res.ok && !res.alreadyOwned) {
              picked++;
              chip.classList.add('done');
              chip.disabled = true;
              chip.textContent = `${item.icon} ${item.name} ✓ 已带出`;
              XLY.Audio.playBuy();
              if (meta.onExtracted) meta.onExtracted();
              if (picked >= maxExtract) {
                eGrid.querySelectorAll('.extract-chip:not(.done)').forEach((btn) => { btn.disabled = true; });
              }
            }
          });
          eGrid.appendChild(chip);
        });
      } else {
        extractBox.classList.add('hidden');
      }
    }

    const summaryRows = [
      ['挑战章节', `${biome.chapterLabel} · ${biome.name}`],
      ['难度', C.DIFFICULTIES[state.difficulty].label],
      ['灾变热度', `Lv.${state.heatLevel || 0}`],
      ['击败敌人', `${state.kills} 只`],
      ['收集遗物', `${state.player.relics.length} 件`],
      ['激活共鸣', `${state.player.synergies.length} 个`],
      ['剩余金币', `${state.player.coins}`]
    ];
    if (state.isEndless) {
      summaryRows.unshift(['无尽纪录', `第 ${state.endlessFloor || 1} 波（历史最高第 ${Math.max(eb.floor || 0, state.endlessFloor || 1)} 波）`]);
      summaryRows.unshift(['挑战模式', '♾ 无尽狂潮模式']);
    } else if (state.isDaily) {
      summaryRows.unshift(['挑战模式', `每日裂隙 (${state.dailyDateKey || ''})`]);
    }
    if (state.runCityLoot && (state.runCityLoot.wood || state.runCityLoot.alloy || state.runCityLoot.crystal)) {
      summaryRows.push(['带回建材', `🪵${state.runCityLoot.wood} 🔩${state.runCityLoot.alloy} ⚡${state.runCityLoot.crystal}`]);
    }
    $('end-summary').innerHTML = summaryRows.map(([k, v]) => `<div class="stat-row"><span>${k}</span><b>${v}</b></div>`).join('');

    const retryBtn = $('btn-end-retry');
    if (retryBtn) retryBtn.textContent = state.isEndless ? '再战无尽狂潮' : '再试一次';

    const nextBtn = $('btn-end-next-chapter');
    if (!state.isEndless && victory && nextBiomeId) {
      const nSt = XLY.Progression ? XLY.Progression.getChapterUnlockState(nextBiomeId, XLY.Save.data) : { unlocked: true };
      nextBtn.classList.remove('hidden');
      nextBtn.textContent = nSt.unlocked
        ? `挑战${XLY.BIOMES[nextBiomeId].chapterLabel} · ${XLY.BIOMES[nextBiomeId].name}`
        : '返回世界地图查看解锁条件';
    } else {
      nextBtn.classList.add('hidden');
    }
  }

  let activeCityTab = 'build';
  let selectedCityPlot = 0;

  function renderCityModal(opts) {
    if (!XLY.City) return;
    const cb = opts || {};
    const save = XLY.Save.data;
    const city = XLY.City.ensureCity(save);
    XLY.City.tickProduction(save, 0);
    const sum = XLY.City.getCitadelSummary(save);
    const bon = XLY.City.getCitadelBonuses(save);

    const lvlEl = $('city-level-badge');
    if (lvlEl) lvlEl.textContent = `Lv.${sum.level} · ${sum.title}（繁荣 ${sum.prosperity}）`;

    const hBtn = $('btn-city-harvest');
    if (hBtn) {
      const cyc = city.pendingCycles || 0;
      hBtn.textContent = cyc > 0 ? `📦 收取产出 (${cyc}轮)` : '📦 暂无产出';
      hBtn.classList.toggle('ready', cyc > 0);
    }

    const resBar = $('city-res-bar');
    if (resBar) {
      resBar.innerHTML = [
        `<span class="cres">🪵 木材 <b>${city.resources.wood}</b> <small>+${sum.perCycle.wood}/轮</small></span>`,
        `<span class="cres">🔩 合金 <b>${city.resources.alloy}</b> <small>+${sum.perCycle.alloy}/轮</small></span>`,
        `<span class="cres">⚡ 晶核 <b>${city.resources.crystal}</b> <small>+${sum.perCycle.crystal}/轮</small></span>`,
        `<span class="cres">🙏 信念 <b>${city.resources.faith}</b> <small>+${sum.perCycle.faith}/轮</small></span>`,
        `<span class="cres">👥 幸存者 <b>${sum.survivorCount}/${sum.maxSurvivors}</b> <small>士气 ${sum.avgMood}%</small></span>`
      ].join('');
    }

    const buffEl = $('city-buff-strip');
    if (buffEl) {
      const items = [];
      if (bon.dmgMult > 0) items.push(`⚔ 攻击 +${Math.round(bon.dmgMult * 100)}%`);
      if (bon.critChance > 0) items.push(`🎯 暴击 +${Math.round(bon.critChance * 100)}%`);
      if (bon.critMult > 0) items.push(`💥 爆伤 +${bon.critMult.toFixed(2)}x`);
      if (bon.maxHpBonus > 0) items.push(`❤ 生命 +${bon.maxHpBonus}`);
      if (bon.shieldBonus > 0) items.push(`🛡 蓝盾 +${bon.shieldBonus}`);
      if (bon.moveSpeedPct > 0) items.push(`💨 移速 +${Math.round(bon.moveSpeedPct * 100)}%`);
      if (bon.entropyMult > 0) items.push(`⚡ 熵能 +${Math.round(bon.entropyMult * 100)}%`);
      if (city.activeRitual) items.push(`${city.activeRitual.icon} 生效仪式：${city.activeRitual.name}`);
      buffEl.innerHTML = items.length > 0
        ? `<b>聚落实战加成：</b>${items.map((x) => `<span class="cbuff-pill">${x}</span>`).join('')}`
        : '<b>提示：</b>建造建筑并指派幸存者，永久强化你在地牢中的各项战斗属性！';
    }

    ['build', 'folk', 'ritual'].forEach((t) => {
      const tb = $(`city-tab-${t}`);
      if (tb) tb.classList.toggle('active', activeCityTab === t);
    });

    const body = $('city-main-body');
    if (!body) return;
    body.innerHTML = '';

    const setMsg = (text, ok) => {
      const m = $('city-msg');
      if (!m) return;
      m.style.color = ok ? '#6ee7b7' : '#fb7185';
      m.textContent = text;
    };

    if (activeCityTab === 'build') {
      // 1) Interactive 6x3 Citadel Blueprint Grid
      const gridWrap = document.createElement('div');
      gridWrap.className = 'city-grid-section';
      const gridTitle = document.createElement('div');
      gridTitle.className = 'city-sub-head';
      gridTitle.textContent = `聚落建筑（已建 ${sum.builtCount}/${sum.maxPlots} · 在「聚落广场」可像咩咩启示录一样自由摆放与移动！）`;
      gridWrap.appendChild(gridTitle);

      const grid = document.createElement('div');
      grid.className = 'city-plot-grid';
      for (let i = 0; i < XLY.City.PLOT_COUNT; i++) {
        const plot = city.plots[i];
        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = `city-plot${plot ? ' built' : ' empty'}${selectedCityPlot === i ? ' selected' : ''}`;
        if (plot && XLY.City.BUILDINGS[plot.id]) {
          const def = XLY.City.BUILDINGS[plot.id];
          cell.style.borderColor = selectedCityPlot === i ? '#fde047' : `${def.color}99`;
          cell.innerHTML = `<span class="cp-icon">${def.icon}</span><span class="cp-name">${def.name}</span><span class="cp-lv">Lv.${plot.level}</span>`;
        } else {
          cell.innerHTML = `<span class="cp-plus">+</span><span class="cp-name">空地 #${i + 1}</span>`;
        }
        cell.addEventListener('click', () => {
          selectedCityPlot = i;
          if (XLY.Audio) XLY.Audio.playUiClick();
          renderCityModal(opts);
        });
        grid.appendChild(cell);
      }
      gridWrap.appendChild(grid);
      applyCardStagger(grid);
      body.appendChild(gridWrap);

      // 2) Inspector / Build Catalog for selected plot
      const inspector = document.createElement('div');
      inspector.className = 'city-inspector';
      const curPlot = city.plots[selectedCityPlot];
      if (curPlot && XLY.City.BUILDINGS[curPlot.id]) {
        const def = XLY.City.BUILDINGS[curPlot.id];
        const isMax = curPlot.level >= def.maxLevel;
        const nextCost = isMax ? null : XLY.City.getBuildCost(curPlot.id, curPlot.level + 1);
        const canUp = nextCost ? XLY.City.canAfford(city, nextCost) : false;
        inspector.innerHTML = `
          <div class="ci-card">
            <div class="ci-head">
              <span class="ci-icon">${def.icon}</span>
              <div>
                <div class="ci-title">${def.name} <span class="ci-lv-tag">Lv.${curPlot.level}/${def.maxLevel}</span></div>
                <div class="ci-desc">${def.desc}</div>
                <div class="ci-combat">战斗增益：${def.combatDesc}</div>
              </div>
            </div>
            <div class="ci-actions">
              ${isMax
                ? '<button class="btn-secondary" type="button" disabled>已达满级 ★</button>'
                : `<button class="btn-primary ci-up-btn" type="button"${canUp ? '' : ' disabled'}>⬆ 升级至 Lv.${curPlot.level + 1} (🪵${nextCost.wood} 🔩${nextCost.alloy}${nextCost.crystal ? ` ⚡${nextCost.crystal}` : ''})</button>`}
              <button class="mini-toggle-btn danger ci-del-btn" type="button">拆除（返还60%）</button>
            </div>
          </div>
        `;
        const upBtn = inspector.querySelector('.ci-up-btn');
        if (upBtn) {
          upBtn.addEventListener('click', () => {
            const res = XLY.City.upgradePlot(save, selectedCityPlot);
            if (res.ok) {
              if (XLY.Audio) XLY.Audio.playBuy();
              setMsg(`${def.name} 已升级至 Lv.${res.plot.level}！`, true);
              if (cb.onChanged) cb.onChanged();
              renderCityModal(opts);
            } else setMsg(res.error, false);
          });
        }
        const delBtn = inspector.querySelector('.ci-del-btn');
        if (delBtn) {
          delBtn.addEventListener('click', () => {
            const res = XLY.City.demolishPlot(save, selectedCityPlot);
            if (res.ok) {
              if (XLY.Audio) XLY.Audio.playUiClick();
              setMsg(`已拆除 ${def.name}，返还 🪵${res.refund.wood} 🔩${res.refund.alloy} ⚡${res.refund.crystal}`, true);
              if (cb.onChanged) cb.onChanged();
              renderCityModal(opts);
            }
          });
        }
      } else {
        const head = document.createElement('div');
        head.className = 'city-sub-head';
        head.textContent = `在「空地 #${selectedCityPlot + 1}」建造新设施：`;
        inspector.appendChild(head);

        const catalog = document.createElement('div');
        catalog.className = 'city-catalog-grid';
        for (const bid of XLY.City.BUILDING_ORDER) {
          const def = XLY.City.BUILDINGS[bid];
          const cost = XLY.City.getBuildCost(bid, 1);
          const ok = XLY.City.canAfford(city, cost);
          const card = document.createElement('button');
          card.type = 'button';
          card.className = `city-bcard${ok ? '' : ' locked'}`;
          card.style.borderColor = ok ? `${def.color}88` : 'rgba(148,163,184,0.22)';
          card.innerHTML = `
            <div class="cb-top"><span class="cb-ico">${def.icon}</span><b class="cb-name">${def.name}</b></div>
            <div class="cb-buff">${def.combatDesc}</div>
            <div class="cb-cost">🪵${cost.wood} 🔩${cost.alloy}${cost.crystal ? ` ⚡${cost.crystal}` : ''}</div>
          `;
          card.addEventListener('click', () => {
            const res = XLY.City.buildOnPlot(save, selectedCityPlot, bid);
            if (res.ok) {
              if (XLY.Audio) XLY.Audio.playBuy();
              setMsg(`成功建成「${def.name}」！聚落战力已提升！`, true);
              if (cb.onChanged) cb.onChanged();
              renderCityModal(opts);
            } else {
              if (XLY.Audio) XLY.Audio.playUiClick();
              setMsg(res.error, false);
            }
          });
          catalog.appendChild(card);
        }
        inspector.appendChild(catalog);
        applyCardStagger(catalog);
      }
      body.appendChild(inspector);
    } else if (activeCityTab === 'folk') {
      // Survivors & Expeditions
      const topRow = document.createElement('div');
      topRow.className = 'folk-top-row';
      const recBtn = document.createElement('button');
      recBtn.type = 'button';
      recBtn.className = 'btn-primary';
      recBtn.textContent = `📢 招募幸存者 (🪵16 🔩6) [${sum.survivorCount}/${sum.maxSurvivors}]`;
      recBtn.addEventListener('click', () => {
        const res = XLY.City.recruitSurvivor(save, false);
        if (res.ok) {
          if (XLY.Audio) XLY.Audio.playRelic();
          setMsg(`新幸存者「${res.survivor.name}」加入聚落！`, true);
          if (cb.onChanged) cb.onChanged();
          renderCityModal(opts);
        } else {
          setMsg(res.error, false);
        }
      });
      topRow.appendChild(recBtn);

      // Expedition Panel
      const expBox = document.createElement('div');
      expBox.className = 'folk-exp-box';
      if (city.expedition) {
        const exp = city.expedition;
        const left = Math.max(0, Math.ceil(exp.durationSec - (Date.now() - exp.startedAt) / 1000));
        expBox.innerHTML = `<span>🧭 远征中：<b>${exp.survivorName}</b>（${left > 0 ? `剩余 ${left}s，或通 1 房立即归队` : '已凯旋归来！'}）</span>`;
        const clBtn = document.createElement('button');
        clBtn.type = 'button';
        clBtn.className = left <= 0 ? 'btn-accent' : 'mini-toggle-btn';
        clBtn.textContent = left <= 0 ? '🎁 领取战利品' : '刷新进度';
        clBtn.addEventListener('click', () => {
          const r = XLY.City.claimExpedition(save, false);
          if (r.ok) {
            if (XLY.Audio) XLY.Audio.playVictoryFanfare();
            setMsg(`远征凯旋！获得 🪵${r.reward.wood} 🔩${r.reward.alloy} ⚡${r.reward.crystal} ✦${r.reward.shards}！`, true);
            if (cb.onChanged) cb.onChanged();
          } else {
            setMsg(r.error, false);
          }
          renderCityModal(opts);
        });
        expBox.appendChild(clBtn);
      } else {
        expBox.innerHTML = '<span>🧭 荒原远征队待命中：派遣幸存者外出搜刮大量建材与灵魂碎片</span>';
        const goBtn = document.createElement('button');
        goBtn.type = 'button';
        goBtn.className = 'btn-accent';
        goBtn.textContent = '🧭 立即派遣远征';
        goBtn.addEventListener('click', () => {
          const r = XLY.City.startExpedition(save);
          if (r.ok) {
            if (XLY.Audio) XLY.Audio.playUiClick();
            setMsg(`已派遣「${r.expedition.survivorName}」出发搜刮荒原！`, true);
            if (cb.onChanged) cb.onChanged();
            renderCityModal(opts);
          } else setMsg(r.error, false);
        });
        expBox.appendChild(goBtn);
      }
      topRow.appendChild(expBox);
      body.appendChild(topRow);

      const sGrid = document.createElement('div');
      sGrid.className = 'survivor-grid';
      for (const s of city.survivors) {
        const tr = XLY.City.SURVIVOR_TRAITS.find((t) => t.id === s.trait) || XLY.City.SURVIVOR_TRAITS[0];
        const card = document.createElement('div');
        card.className = 'survivor-card';
        card.innerHTML = `
          <div class="sc-head">
            <span class="sc-avatar" style="background:${s.color}"></span>
            <div class="sc-info">
              <b>${s.name} <small>Lv.${s.level}</small></b>
              <span>${tr.name} · ${tr.desc}</span>
            </div>
            <button class="mini-toggle-btn sc-inspire-btn" type="button">✨ 鼓舞</button>
          </div>
          <div class="sc-bars">士气 ${s.mood}% · 忠诚 ${s.loyalty}%</div>
          <div class="sc-roles">
            <button type="button" class="mini-toggle-btn${s.role === 'gather' ? ' active' : ''}" data-role="gather">🪵 采集</button>
            <button type="button" class="mini-toggle-btn${s.role === 'pray' ? ' active' : ''}" data-role="pray">🙏 祈祷</button>
            <button type="button" class="mini-toggle-btn${s.role === 'scout' ? ' active' : ''}" data-role="scout">🧭 侦察</button>
          </div>
        `;
        card.querySelector('.sc-inspire-btn').addEventListener('click', () => {
          const r = XLY.City.inspireSurvivor(save, s.id);
          if (r.ok) {
            if (XLY.Audio) XLY.Audio.playTutorialStep();
            setMsg(`鼓舞了「${s.name}」，士气与忠诚上升，获得 🙏+${r.faithGain} 信念！`, true);
            if (cb.onChanged) cb.onChanged();
            renderCityModal(opts);
          }
        });
        card.querySelectorAll('[data-role]').forEach((rb) => {
          rb.addEventListener('click', () => {
            XLY.City.assignSurvivorRole(save, s.id, rb.dataset.role);
            if (XLY.Audio) XLY.Audio.playUiClick();
            setMsg(`已将「${s.name}」指派至新岗位！`, true);
            if (cb.onChanged) cb.onChanged();
            renderCityModal(opts);
          });
        });
        sGrid.appendChild(card);
      }
      body.appendChild(sGrid);
    } else {
      // Citadel Rituals
      const rGrid = document.createElement('div');
      rGrid.className = 'ritual-grid';
      for (const rit of XLY.City.RITUALS) {
        const isActive = city.activeRitual && city.activeRitual.id === rit.id;
        const canCast = sum.hasAltar && (city.resources.faith || 0) >= rit.faithCost;
        const card = document.createElement('div');
        card.className = `ritual-card${isActive ? ' active' : ''}`;
        card.style.borderColor = isActive ? '#fde047' : `${rit.color}77`;
        card.innerHTML = `
          <div class="rc-head"><span class="rc-ico">${rit.icon}</span><b>${rit.name}</b><span class="rc-cost">🙏 ${rit.faithCost}</span></div>
          <div class="rc-desc">${rit.desc}</div>
          <button type="button" class="${isActive ? 'btn-secondary' : 'btn-primary'} rc-cast-btn"${canCast ? '' : ' disabled'}>${isActive ? '✦ 已激活（下局生效）' : '举行仪式'}</button>
        `;
        card.querySelector('.rc-cast-btn').addEventListener('click', () => {
          const r = XLY.City.enactRitual(save, rit.id);
          if (r.ok) {
            if (XLY.Audio) XLY.Audio.playPowerAscend(3);
            setMsg(rit.instant
              ? `举行「${rit.name}」！立刻丰收 🪵${r.gain.wood} 🔩${r.gain.alloy} ⚡${r.gain.crystal}，全城士气暴涨！`
              : `仪式「${rit.name}」已生效！下次出征立即获得强力赐福！`, true);
            if (cb.onChanged) cb.onChanged();
            renderCityModal(opts);
          } else setMsg(r.error, false);
        });
        rGrid.appendChild(card);
      }
      body.appendChild(rGrid);
    }
  }

  function setCityTab(tab) {
    if (tab === 'build' || tab === 'folk' || tab === 'ritual') activeCityTab = tab;
  }

  function renderBoonModal(choices, rerollsLeft, handlers) {
    const h = handlers || {};
    const titleEl = $('boon-title');
    const subEl = $('boon-subtitle');
    if (titleEl) titleEl.textContent = h.titleText || '⚡ 深渊祝福 · 三选一';
    if (subEl) subEl.textContent = h.subText || '战斗肃清奖励：挑选一项高维祝福立刻强化本局流派！';
    const wrap = $('boon-cards');
    const rrBtn = $('btn-boon-reroll');
    if (rrBtn) {
      rrBtn.textContent = `🎲 刷新重抽 (${Math.max(0, rerollsLeft || 0)})`;
      rrBtn.disabled = (rerollsLeft || 0) <= 0;
    }
    if (!wrap) return;
    wrap.innerHTML = '';
    for (const b of (choices || [])) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `boon-card rarity-${b.rarity || 'rare'}`;
      card.style.borderColor = b.color || '#38bdf8';
      card.innerHTML = `
        <div class="boon-rarity" style="color:${b.color}">${XLY.CONST.RARITY_LABEL[b.rarity] || 'BOON'}</div>
        <div class="boon-icon">${b.icon}</div>
        <div class="boon-name">${b.name}</div>
        <div class="boon-desc">${b.desc}</div>
        <div class="boon-pick-tag">点击装配此祝福</div>
      `;
      card.addEventListener('click', () => {
        if (h.onPick) h.onPick(b);
      });
      wrap.appendChild(card);
    }
    applyCardStagger(wrap);
  }

  let activeLeisureTab = 'fish';

  function setLeisureTab(tab) {
    if (tab === 'fish' || tab === 'cook' || tab === 'evo') activeLeisureTab = tab;
  }

  function renderLeisureModal(opts) {
    if (!XLY.Indie) return;
    const cb = opts || {};
    const save = XLY.Save.data;
    const ind = XLY.Indie.ensureIndie(save);
    const ingEl = $('leisure-ing-badge');
    if (ingEl) ingEl.textContent = `🍖 鲜鱼食材：${ind.ingredients} · 已钓 ${ind.totalFish} 条`;

    ['fish', 'cook', 'evo'].forEach((t) => {
      const tb = $(`leisure-tab-${t}`);
      if (tb) tb.classList.toggle('active', activeLeisureTab === t);
    });

    const body = $('leisure-body');
    if (!body) return;
    body.innerHTML = '';

    const setMsg = (txt, ok) => {
      const m = $('leisure-msg');
      if (!m) return;
      m.style.color = ok ? '#6ee7b7' : '#fb7185';
      m.textContent = txt;
    };

    if (activeLeisureTab === 'fish') {
      const stage = document.createElement('div');
      stage.className = 'fish-stage';
      stage.innerHTML = `
        <div class="fish-banner">瞄准中间<b>金色完美区</b>或<b>青色上钩区</b>，点击提竿（或按 Space）即可钓起稀有渔获与建材宝箱！</div>
        <div class="fish-bar-track">
          <div class="fish-zone-good"></div>
          <div class="fish-zone-perfect"></div>
          <div id="fish-cursor" class="fish-cursor" style="left:50%"></div>
        </div>
        <div class="fish-actions">
          <button id="btn-fish-reel" class="btn-primary fish-reel-btn" type="button">🎣 立刻提竿！</button>
        </div>
      `;
      stage.querySelector('#btn-fish-reel').addEventListener('click', () => {
        if (cb.onReel) cb.onReel();
      });
      body.appendChild(stage);

      const catTitle = document.createElement('div');
      catTitle.className = 'city-sub-head';
      catTitle.textContent = `暗河渔获图鉴（已收录 ${Object.keys(ind.fishCaught || {}).length}/${XLY.Indie.FISH_CATALOG.length}）`;
      body.appendChild(catTitle);

      const fGrid = document.createElement('div');
      fGrid.className = 'fish-catalog-grid';
      for (const f of XLY.Indie.FISH_CATALOG) {
        const cnt = (ind.fishCaught && ind.fishCaught[f.id]) || 0;
        const card = document.createElement('div');
        card.className = `fish-card${cnt > 0 ? ' caught' : ''}`;
        card.style.borderColor = cnt > 0 ? `${f.color}88` : 'rgba(148,163,184,0.2)';
        card.innerHTML = `
          <div class="fc-head"><span>${f.icon}</span><b>${f.name}</b><small>×${cnt}</small></div>
          <div class="fc-desc">${f.desc}</div>
          <div class="fc-meta">食材 +${f.ingredients}</div>
        `;
        fGrid.appendChild(card);
      }
      body.appendChild(fGrid);
      applyCardStagger(fGrid);
    } else if (activeLeisureTab === 'cook') {
      if (ind.activeMeal) {
        const act = document.createElement('div');
        act.className = 'city-buff-strip';
        act.innerHTML = `<b>当前已备好出征料理：</b><span class="cbuff-pill">${ind.activeMeal.icon} ${ind.activeMeal.name} — ${ind.activeMeal.desc}</span>`;
        body.appendChild(act);
      }
      const mGrid = document.createElement('div');
      mGrid.className = 'ritual-grid';
      for (const m of XLY.Indie.MEALS) {
        const isAct = ind.activeMeal && ind.activeMeal.id === m.id;
        const canCook = (ind.ingredients || 0) >= m.costIngredients;
        const card = document.createElement('div');
        card.className = `ritual-card${isAct ? ' active' : ''}`;
        card.style.borderColor = isAct ? '#fde047' : `${m.color}77`;
        card.innerHTML = `
          <div class="rc-head"><span class="rc-ico">${m.icon}</span><b>${m.name}</b><span class="rc-cost">🍖 ${m.costIngredients}</span></div>
          <div class="rc-desc">${m.desc}</div>
          <button type="button" class="${isAct ? 'btn-secondary' : 'btn-primary'} meal-cook-btn"${canCook ? '' : ' disabled'}>${isAct ? '✦ 已备餐（下局生效）' : '🔥 立即烹饪'}</button>
        `;
        card.querySelector('.meal-cook-btn').addEventListener('click', () => {
          const r = XLY.Indie.cookMeal(save, m.id);
          if (r.ok) {
            if (XLY.Audio) XLY.Audio.playPowerAscend(2);
            setMsg(m.instant ? `烹制了「${m.name}」！全城幸存者士气回满 100%，信念 +25！` : `烹制成功！「${m.name}」将在下次出征立即生效！`, true);
            if (cb.onChanged) cb.onChanged();
            renderLeisureModal(opts);
          } else setMsg(r.error, false);
        });
        mGrid.appendChild(card);
      }
      body.appendChild(mGrid);
      applyCardStagger(mGrid);
    } else {
      // Mythic Evolution Recipes + Indie Career Summary
      const cSum = XLY.City ? XLY.City.getCitadelSummary(save) : { level: 1, title: '荒原营地', builtCount: 0, survivorCount: 0 };
      const career = document.createElement('div');
      career.className = 'career-grid';
      const stats = [
        ['总击败敌人', `${save.totalKills || 0}`],
        ['累计远征次数', `${save.totalRuns || 0}`],
        ['末世之城等级', `Lv.${cSum.level} · ${cSum.title}`],
        ['无尽最高波次', `第 ${(save.endlessBest && save.endlessBest.floor) || 0} 波`],
        ['武器神话进化', `${ind.weaponsEvolved || 0} 次`],
        ['暗河累计渔获', `${ind.totalFish || 0} 条`],
        ['烹制出征料理', `${ind.mealsCooked || 0} 份`],
        ['奇遇抉择完成', `${ind.eventsResolved || 0} 次`]
      ];
      career.innerHTML = stats.map(([k, v]) => `<div class="career-stat"><span>${k}</span><b>${v}</b></div>`).join('');
      body.appendChild(career);

      const eHead = document.createElement('div');
      eHead.className = 'city-sub-head';
      eHead.textContent = '🌟 武器神话进化合成公式（局内同时持有基础武器 + 任一触媒遗物即自动进化！其余武器可在奇遇神龛超频进化）';
      body.appendChild(eHead);

      const eGrid = document.createElement('div');
      eGrid.className = 'ritual-grid';
      for (const rec of XLY.Indie.EVOLUTION_RECIPES) {
        const bw = (XLY.WEAPONS && XLY.WEAPONS[rec.baseWeapon]) || { name: rec.baseWeapon, icon: '🔫' };
        const ew = XLY.Indie.EVOLVED_WEAPONS[rec.resultId];
        const catNames = rec.catalysts.map((cid) => (XLY.RELICS && XLY.RELICS[cid] ? XLY.RELICS[cid].name : cid)).join(' / ');
        const card = document.createElement('div');
        card.className = 'ritual-card';
        card.style.borderColor = '#fde04777';
        card.innerHTML = `
          <div class="rc-head"><span class="rc-ico">${ew.icon}</span><b>${ew.name}</b></div>
          <div class="rc-desc"><b>公式：</b>${bw.icon} ${bw.name} + 【${catNames}】<br/>${ew.desc}</div>
        `;
        eGrid.appendChild(card);
      }
      body.appendChild(eGrid);
    }
  }

  function renderEventModal(ev, onChoice) {
    if (!ev) return;
    const iconEl = $('event-icon');
    const titleEl = $('event-title');
    const descEl = $('event-desc');
    const chEl = $('event-choices');
    const resEl = $('event-result');
    const leaveBtn = $('btn-event-leave');
    if (iconEl) iconEl.textContent = ev.icon || '🎴';
    if (titleEl) titleEl.textContent = ev.title || '随机奇遇';
    if (descEl) descEl.textContent = ev.desc || '';
    if (resEl) { resEl.textContent = ''; resEl.classList.add('hidden'); }
    if (leaveBtn) leaveBtn.classList.add('hidden');
    if (!chEl) return;
    chEl.innerHTML = '';
    for (const ch of (ev.choices || [])) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'event-choice-btn';
      btn.style.borderColor = ch.accent || '#fbbf24';
      btn.textContent = ch.label;
      btn.addEventListener('click', () => {
        const resultText = onChoice ? onChoice(ch) : '';
        chEl.innerHTML = '';
        if (resEl) {
          resEl.textContent = resultText || '抉择已生效！';
          resEl.classList.remove('hidden');
        }
        if (leaveBtn) leaveBtn.classList.remove('hidden');
      });
      chEl.appendChild(btn);
    }
  }

  let activeBagTab = 'materials';
  let selectedBagKey = null;

  function setBagTab(tab) {
    if (tab === 'materials' || tab === 'gear' || tab === 'keys' || tab === 'stash') {
      activeBagTab = tab;
      selectedBagKey = null;
    }
  }

  function renderBagModal(state) {
    const save = XLY.Save.data;
    const city = XLY.City ? XLY.City.ensureCity(save) : { resources: { wood: 0, alloy: 0, crystal: 0, faith: 0 }, activeRitual: null };
    const ind = XLY.Indie ? XLY.Indie.ensureIndie(save) : { ingredients: 0, fishCaught: {}, activeMeal: null };
    const p = state && state.player;
    const runLoot = (state && state.runCityLoot) || { wood: 0, alloy: 0, crystal: 0 };

    ['materials', 'gear', 'keys', 'stash'].forEach((t) => {
      const tb = $(`bag-tab-${t}`);
      if (tb) tb.classList.toggle('active', activeBagTab === t);
    });

    const ownedKeys = Object.keys(XLY.CHAPTER_KEYS || {}).filter((kid) => save.unlockedKeys && save.unlockedKeys[kid]).length;
    const totalKeys = Object.keys(XLY.CHAPTER_KEYS || {}).length;
    const stashW = (save.stash && Array.isArray(save.stash.weapons)) ? save.stash.weapons : [];
    const stashR = (save.stash && Array.isArray(save.stash.relics)) ? save.stash.relics : [];
    const badge = $('bag-summary-badge');
    if (badge) {
      badge.textContent = `材料 6 类 · 🗝 ${ownedKeys}/${totalKeys} · 📦 ${stashW.length + stashR.length}`;
    }

    const body = $('bag-body');
    const detail = $('bag-detail');
    if (!body) return;
    body.innerHTML = '';

    const setDetailText = (item) => {
      if (!detail || !item) return;
      detail.textContent = `${item.emblem} ${item.name}（${item.cat} · ${item.qty}）—— ${item.desc}`;
    };

    const appendSection = (title, items) => {
      const h = document.createElement('div');
      h.className = 'bag-section-title';
      h.textContent = title;
      body.appendChild(h);

      if (!items || items.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'bag-item-sub';
        empty.textContent = '暂无内容。';
        body.appendChild(empty);
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'bag-grid';
      for (const it of items) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `bag-item${it.empty ? ' empty' : ''}${selectedBagKey === it.key ? ' selected' : ''}`;
        card.innerHTML = `
          <div class="bag-item-head">
            <span class="bag-emblem">${it.emblem}</span>
            <span class="bag-item-name">${it.name}</span>
            <span class="bag-item-qty">${it.qty}</span>
          </div>
          <div class="bag-item-sub">${it.sub}</div>
        `;
        card.addEventListener('click', () => {
          selectedBagKey = it.key;
          if (XLY.Audio && XLY.Audio.playUiClick) XLY.Audio.playUiClick();
          body.querySelectorAll('.bag-item.selected').forEach((el) => el.classList.remove('selected'));
          card.classList.add('selected');
          setDetailText(it);
        });
        grid.appendChild(card);
        if (selectedBagKey === it.key) setDetailText(it);
      }
      body.appendChild(grid);
    };

    let firstItem = null;
    if (activeBagTab === 'materials') {
      const coreItems = [
        {
          key: 'mat_wood', emblem: '🪵', name: '废土木材', cat: '聚落建材',
          qty: `${city.resources.wood || 0}`,
          sub: runLoot.wood > 0 ? `本局带入 +${runLoot.wood}` : '建造基础建筑',
          desc: '来源：地牢清房、悬赏、废土锯木厂产出与幸存者远征。用途：建造与升级各类聚落设施。'
        },
        {
          key: 'mat_alloy', emblem: '🔩', name: '精炼合金', cat: '聚落建材',
          qty: `${city.resources.alloy || 0}`,
          sub: runLoot.alloy > 0 ? `本局带入 +${runLoot.alloy}` : '升级战备设施',
          desc: '来源：地牢清房、合金冶炼炉、拆解奇遇与幸存者远征。用途：建造兵工厂、医疗站与设施升级。'
        },
        {
          key: 'mat_crystal', emblem: '⚡', name: '聚变晶核', cat: '稀有建材',
          qty: `${city.resources.crystal || 0}`,
          sub: runLoot.crystal > 0 ? `本局带入 +${runLoot.crystal}` : '高级奇观材料',
          desc: '来源：精英与领主房间、聚变反应堆、远征及奇遇。用途：建造星象台、巨神雕像等核心建筑。'
        },
        {
          key: 'mat_faith', emblem: '🙏', name: '聚落信念', cat: '仪式资源',
          qty: `${city.resources.faith || 0}`,
          sub: '举行聚落仪式',
          desc: '来源：聚落圣坛、幸存者祈祷与鼓舞互动、大锅聚餐。用途：发动聚落仪式为下次出征提供赐福。'
        },
        {
          key: 'mat_shards', emblem: '✦', name: '灵魂碎片', cat: '永久货币',
          qty: `${save.shards || 0}`,
          sub: p && p.runShards > 0 ? `本局未结算 +${p.runShards}` : '永久强化与熔炉',
          desc: '来源：击败敌人与领主、悬赏奖励、成就与远征。用途：在老铁工坊永久强化属性或淬炼灵魂熔炉。'
        },
        {
          key: 'mat_ing', emblem: '🍖', name: '鲜鱼食材', cat: '烹饪材料',
          qty: `${ind.ingredients || 0}`,
          sub: '末世灶台烹饪',
          desc: '来源：避难所暗河垂钓。用途：在末世灶台烹制出征料理或全城聚餐，获取属性增益与信念。'
        }
      ];
      if (p) {
        coreItems.push(
          { key: 'run_coins', emblem: '🪙', name: '废土金币', cat: '局内货币', qty: `${p.coins || 0}`, sub: '本局商店消费', desc: '仅限当前远征使用。用途：在黑市商店购买武器、遗物、补给或触发奇遇事件。' },
          { key: 'run_bombs', emblem: '💣', name: '战术炸弹', cat: '局内消耗品', qty: `${p.bombs || 0}`, sub: '爆破与隐藏房', desc: '按 F 或点击炸弹按钮投掷。用途：造成高额范围伤害，或炸开有裂纹的隐藏墙壁。' },
          { key: 'run_keys', emblem: '🗝', name: '地牢钥匙', cat: '局内消耗品', qty: `${p.keys || 0}`, sub: '开启上锁宝箱', desc: '仅限当前远征使用。用途：开启地下城内上锁的宝库与补给箱。' }
        );
      }
      firstItem = coreItems[0];
      appendSection('🪵 聚落建材与货币', coreItems);

      if (XLY.Indie && Array.isArray(XLY.Indie.FISH_CATALOG)) {
        const fishItems = XLY.Indie.FISH_CATALOG.map((f) => {
          const cnt = (ind.fishCaught && ind.fishCaught[f.id]) || 0;
          return {
            key: `fish_${f.id}`,
            emblem: f.icon || '🐟',
            name: f.name,
            cat: '暗河渔获',
            qty: `x${cnt}`,
            sub: `食材 +${f.ingredients}`,
            desc: f.desc || '可在暗河钓台重复垂钓获得。',
            empty: cnt === 0
          };
        });
        appendSection('🐟 暗河渔获收藏', fishItems);
      }
    } else if (activeBagTab === 'gear') {
      const buffs = [];
      if (city.activeRitual) buffs.push({ key: 'buf_rit', emblem: city.activeRitual.icon || '🔥', name: city.activeRitual.name, cat: '已备仪式', qty: '生效中', sub: '下次出征触发', desc: city.activeRitual.desc || '' });
      if (ind.activeMeal) buffs.push({ key: 'buf_meal', emblem: ind.activeMeal.icon || '🍲', name: ind.activeMeal.name, cat: '已备料理', qty: '生效中', sub: '下次出征触发', desc: ind.activeMeal.desc || '' });
      if (save.activeBlessing && XLY.BLESSINGS && XLY.BLESSINGS[save.activeBlessing]) {
        const bl = XLY.BLESSINGS[save.activeBlessing];
        buffs.push({ key: 'buf_bl', emblem: bl.icon || '🔮', name: bl.name, cat: '熔炉赐福', qty: '生效中', sub: '下次出征触发', desc: bl.desc || '' });
      }
      if (buffs.length > 0) {
        firstItem = firstItem || buffs[0];
        appendSection('✨ 出征前已激活增益', buffs);
      }

      if (p) {
        const wepItems = (p.weapons || []).map((w, idx) => {
          const eff = (XLY.WeaponUpgrade && XLY.WeaponUpgrade.getEffectiveWeapon)
            ? XLY.WeaponUpgrade.getEffectiveWeapon(w, save)
            : null;
          return {
            key: `wep_${idx}_${w.id}`,
            emblem: w.icon || '⚔',
            name: eff ? eff.displayName : w.name,
            cat: w.isEvolved ? '神话武器' : '随身武器',
            qty: idx === p.activeWeaponIdx ? '主手' : '副手',
            sub: `伤害 ${eff ? eff.effectiveDamage : w.damage} / 射速 ${eff ? eff.effectiveFireRate : w.fireRate}`,
            desc: `${w.desc || w.typeLabel || '当前装备武器。'}${eff && eff.traitUnlocked ? `\n已激活突破特性【${eff.trait.name}】：${eff.trait.desc}` : ''}`
          };
        });
        firstItem = firstItem || wepItems[0];
        appendSection('⚔ 当前装备武器', wepItems);

        const rCounts = {};
        for (const rid of (p.relics || [])) rCounts[rid] = (rCounts[rid] || 0) + 1;
        const relicItems = Object.keys(rCounts).map((rid) => {
          const r = (XLY.RELICS && XLY.RELICS[rid]) || { name: rid, icon: '💎', desc: '' };
          return {
            key: `rel_${rid}`, emblem: r.icon || '💎', name: r.name, cat: '随身遗物',
            qty: `x${rCounts[rid]}`, sub: r.rarity ? (XLY.CONST.RARITY_LABEL[r.rarity] || r.rarity) : '遗物',
            desc: r.desc || ''
          };
        });
        appendSection(`💎 本局遗物 (${(p.relics || []).length})`, relicItems);

        const boonItems = (p.boonList || []).map((bid, idx) => {
          const b = (XLY.City && XLY.City.ABYSS_BOONS) ? XLY.City.ABYSS_BOONS.find((x) => x.id === bid) : null;
          return {
            key: `boon_${idx}_${bid}`, emblem: (b && b.icon) || '⚡', name: (b && b.name) || bid,
            cat: '深渊祝福', qty: '生效中', sub: '本局常驻', desc: (b && b.desc) || ''
          };
        });
        if (boonItems.length > 0) appendSection('⚡ 本局深渊祝福', boonItems);

        const synItems = (p.synergies || []).map((s) => ({
          key: `syn_${s.id}`, emblem: '✦', name: s.name, cat: '协同共鸣',
          qty: '激活', sub: '组合加成', desc: s.desc || ''
        }));
        if (synItems.length > 0) appendSection('✦ 激活的协同共鸣', synItems);
      } else {
        const note = document.createElement('div');
        note.className = 'bag-item-sub';
        note.textContent = '进入避难所或开始远征后，可在此查看当前携带的武器、遗物、祝福与共鸣。';
        body.appendChild(note);
      }
    } else if (activeBagTab === 'keys') {
      const keyItems = Object.keys(XLY.CHAPTER_KEYS || {}).map((kid) => {
        const k = XLY.CHAPTER_KEYS[kid];
        const has = Boolean(save.unlockedKeys && save.unlockedKeys[kid]);
        return {
          key: `key_${kid}`, emblem: k.icon || '🗝', name: k.name, cat: '章节密钥',
          qty: has ? '已持有' : '未获取', sub: has ? '已解锁通道' : '击败对应领主掉落',
          desc: k.desc || '', empty: !has
        };
      });
      firstItem = keyItems[0];
      appendSection(`🗝 章节通行密钥 (${ownedKeys}/${totalKeys})`, keyItems);
    } else {
      const wList = stashW.map((wid) => {
        const w = (XLY.WEAPONS && XLY.WEAPONS[wid]) || { name: wid, icon: '⚔', desc: '' };
        const eq = save.stash && save.stash.equippedWeapon === wid;
        return {
          key: `st_w_${wid}`, emblem: w.icon || '⚔', name: w.name, cat: '仓库武器',
          qty: eq ? '已装配' : '仓库中', sub: w.typeLabel || '可带入出征', desc: w.desc || ''
        };
      });
      const eqRel = new Set((save.stash && save.stash.equippedRelics) || []);
      const rList = stashR.map((rid) => {
        const r = (XLY.RELICS && XLY.RELICS[rid]) || { name: rid, icon: '💎', desc: '' };
        const eq = eqRel.has(rid);
        return {
          key: `st_r_${rid}`, emblem: r.icon || '💎', name: r.name, cat: '仓库遗物',
          qty: eq ? '已装配' : '仓库中', sub: '可带入出征', desc: r.desc || ''
        };
      });
      firstItem = wList[0] || rList[0] || null;
      appendSection(`⚔ 带出武器 (${wList.length})`, wList);
      appendSection(`📦 带出遗物 (${rList.length})`, rList);
    }

    if (!selectedBagKey && firstItem) {
      setDetailText(firstItem);
    } else if (!firstItem && detail) {
      detail.textContent = '当前分类暂无物品，前往地牢或避难所收集后再来查看。';
    }
  }

  function setArmoryFilter(filter) {
    armoryFilter = ['all', 'unlocked', 'upgraded', 'maxed'].includes(filter) ? filter : 'all';
  }

  function setSelectedArmoryWeapon(wid) {
    if (wid && XLY.WEAPONS && XLY.WEAPONS[wid]) selectedArmoryWeaponId = wid;
  }

  function renderArmoryModal(state, opts) {
    const o = opts || {};
    const save = XLY.Save && XLY.Save.data;
    const WU = XLY.WeaponUpgrade;
    if (!save || !WU || !XLY.WEAPONS) return;
    const city = XLY.City ? XLY.City.ensureCity(save) : { resources: { alloy: 0, crystal: 0 } };
    const p = state && state.player;
    const inRun = Boolean(o.inRun && p);

    const setMsg = (txt, ok) => {
      const m = $('armory-msg');
      if (!m) return;
      m.style.color = ok ? '#6ee7b7' : '#fb7185';
      m.textContent = txt || '';
    };

    // 1) Resource bar
    const resBar = $('armory-res-bar');
    if (resBar) {
      const pills = [
        `<span class="armory-res-pill" style="color:#c084fc">✦ 碎片 ${save.shards || 0}</span>`,
        `<span class="armory-res-pill" style="color:#cbd5e1">🔩 合金 ${city.resources.alloy || 0}</span>`,
        `<span class="armory-res-pill" style="color:#38bdf8">⚡ 晶核 ${city.resources.crystal || 0}</span>`
      ];
      if (inRun) pills.push(`<span class="armory-res-pill" style="color:#fde047">● 金币 ${p.coins || 0}</span>`);
      resBar.innerHTML = pills.join('');
    }

    // 2) In-run field tempering strip (only when opened during a run from Pause)
    const runBox = $('armory-run-refine');
    if (runBox) {
      runBox.innerHTML = '';
      if (inRun && Array.isArray(p.weapons) && p.weapons.length > 0) {
        runBox.classList.remove('hidden');
        p.weapons.forEach((w, slotIdx) => {
          if (!w) return;
          const eff = WU.getEffectiveWeapon(w, save);
          const rf = eff.runRefine || 0;
          const cost = WU.getRunRefineCost(rf);
          const isMaxRf = rf >= WU.MAX_RUN_REFINE;
          const canPay = !isMaxRf && (p.coins || 0) >= cost;
          const card = document.createElement('div');
          card.className = 'armory-run-card';
          const meta = document.createElement('div');
          meta.className = 'armory-run-meta';
          meta.innerHTML = `<b>${w.icon} ${eff.displayName}${slotIdx === p.activeWeaponIdx ? '（主手）' : ''}</b><span>本局战地精炼：+${rf}/${WU.MAX_RUN_REFINE} · 伤害 ${eff.effectiveDamage} · 射速 ${eff.effectiveFireRate}</span>`;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = isMaxRf ? 'mini-toggle-btn' : 'btn-accent';
          btn.disabled = isMaxRf || !canPay;
          btn.textContent = isMaxRf ? '已满 +3' : `🔥 精炼 (●${cost})`;
          btn.addEventListener('click', () => {
            const res = WU.refineRunWeapon(state, slotIdx, false);
            if (res.ok) {
              setMsg(`已将「${w.name}」战地精炼至 +${res.runRefine}！伤害+10% · 射速+5% · 射程+6%`, true);
              if (o.onChanged) o.onChanged();
              renderArmoryModal(state, opts);
            } else {
              setMsg(res.error || '精炼失败', false);
            }
          });
          card.appendChild(meta);
          card.appendChild(btn);
          runBox.appendChild(card);
        });
      } else {
        runBox.classList.add('hidden');
      }
    }

    // 3) Filter tabs
    const tabsEl = $('armory-filter-tabs');
    if (tabsEl && typeof tabsEl.querySelectorAll === 'function') {
      tabsEl.querySelectorAll('.armory-filter-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.filter === armoryFilter);
      });
    }

    // 4) Build filtered weapon list (unlocked first, then upgraded level desc)
    const allIds = Object.keys(XLY.WEAPONS);
    const enriched = allIds.map((wid) => {
      const unlocked = WU.isWeaponUnlocked(save, wid);
      const eff = WU.getEffectiveWeapon(XLY.WEAPONS[wid], save);
      return { wid, unlocked, eff };
    }).sort((a, b) => {
      if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
      if (b.eff.upgradeLevel !== a.eff.upgradeLevel) return b.eff.upgradeLevel - a.eff.upgradeLevel;
      return 0;
    });

    const filtered = enriched.filter((item) => {
      if (armoryFilter === 'unlocked') return item.unlocked;
      if (armoryFilter === 'upgraded') return item.eff.upgradeLevel > 0;
      if (armoryFilter === 'maxed') return item.eff.upgradeLevel >= WU.MAX_LEVEL;
      return true;
    });

    if (!filtered.some((x) => x.wid === selectedArmoryWeaponId) && filtered.length > 0) {
      selectedArmoryWeaponId = filtered[0].wid;
    }

    // 5) Grid cards
    const grid = $('armory-grid');
    if (grid) {
      grid.innerHTML = '';
      if (filtered.length === 0) {
        const empty = document.createElement('div');
        empty.style.color = '#94a3b8';
        empty.style.padding = '18px';
        empty.textContent = '当前筛选暂无武器。';
        grid.appendChild(empty);
      } else {
        filtered.forEach(({ wid, unlocked, eff }) => {
          const card = document.createElement('button');
          card.type = 'button';
          const maxed = eff.upgradeLevel >= WU.MAX_LEVEL;
          card.className = `armory-card rarity-${eff.rarity}${unlocked ? '' : ' locked'}${maxed ? ' maxed' : ''}${wid === selectedArmoryWeaponId ? ' selected' : ''}`;
          card.innerHTML =
            (eff.upgradeLevel > 0 ? `<span class="armory-lv-pill">${maxed ? 'MAX ★5' : `Lv.${eff.upgradeLevel}`}</span>` : '') +
            `<span class="armory-card-icon">${eff.icon}</span>` +
            `<span class="armory-card-name">${eff.name}</span>` +
            `<span class="armory-card-sub">${unlocked ? `伤 ${eff.effectiveDamage} · 速 ${eff.effectiveFireRate}` : '🔒 未解锁'}</span>`;
          card.addEventListener('click', () => {
            selectedArmoryWeaponId = wid;
            if (XLY.Audio) XLY.Audio.playUiClick();
            renderArmoryModal(state, opts);
          });
          grid.appendChild(card);
        });
      }
    }

    // 6) Detail panel
    const detail = $('armory-detail');
    if (!detail) return;
    const baseW = XLY.WEAPONS[selectedArmoryWeaponId];
    if (!baseW) { detail.innerHTML = ''; return; }
    const unlocked = WU.isWeaponUnlocked(save, selectedArmoryWeaponId);
    const curLv = WU.getWeaponLevel(save, selectedArmoryWeaponId);
    const isMax = curLv >= WU.MAX_LEVEL;
    const curEff = WU.getEffectiveWeapon(baseW, save, curLv);
    const nextEff = isMax ? curEff : WU.getEffectiveWeapon(baseW, save, curLv + 1);
    const chk = WU.canUpgradeWeapon(save, selectedArmoryWeaponId);
    const cost = chk.cost;

    const pipsHtml = Array.from({ length: WU.MAX_LEVEL }, (_, i) =>
      `<span class="armory-pip${i < curLv ? ' filled' : ''}"></span>`
    ).join('');

    const fmtCmp = (a, b, suffix) => isMax || a === b ? `<b>${a}${suffix || ''}</b>` : `<b>${a}${suffix || ''} → <em>${b}${suffix || ''}</em></b>`;
    const rarityLabel = (C.RARITY_LABEL && C.RARITY_LABEL[baseW.rarity]) || baseW.rarity;
    const traitBoxCls = curLv >= 3 ? 'armory-trait-box unlocked' : 'armory-trait-box';
    const mythicBoxCls = curLv >= 5 ? 'armory-trait-box mythic' : 'armory-trait-box';

    detail.innerHTML = `
      <div class="armory-d-head">
        <div class="armory-d-icon">${baseW.icon}</div>
        <div>
          <div class="armory-d-title">${curEff.displayName}</div>
          <div class="armory-d-meta">${rarityLabel} · ${baseW.typeLabel || ''} · ${curEff.levelLabel}</div>
        </div>
      </div>
      <div class="armory-pips">${pipsHtml}</div>
      <p class="armory-d-desc">${baseW.desc || ''}</p>
      <div class="armory-stat-rows">
        <div class="armory-stat-cell"><span>基础伤害</span>${fmtCmp(curEff.effectiveDamage, nextEff.effectiveDamage, '')}</div>
        <div class="armory-stat-cell"><span>射击频率</span>${fmtCmp(curEff.effectiveFireRate, nextEff.effectiveFireRate, '/s')}</div>
        <div class="armory-stat-cell"><span>有效射程</span>${fmtCmp(curEff.effectiveRange, nextEff.effectiveRange, 'px')}</div>
        <div class="armory-stat-cell"><span>武器暴击加成</span>${fmtCmp(`${Math.round(curEff.bonusCritChance * 100)}%`, `${Math.round(nextEff.bonusCritChance * 100)}%`, '')}</div>
      </div>
      <div class="${traitBoxCls}"><b>${curLv >= 3 ? '✓' : '🔒'} Lv.3 突破特性 · 【${curEff.trait.name}】</b><br/>${curEff.trait.desc}（神话进化形态同步继承等级）</div>
      <div class="${mythicBoxCls}"><b>${curLv >= 5 ? '★' : '◇'} Lv.5 传奇满改光环</b><br/>总伤害 +40% · 射速 +15% · 暴伤 +25% · 专属鎏金弹光特效</div>
    `;

    if (cost && !isMax) {
      const costRow = document.createElement('div');
      costRow.className = 'armory-cost-row';
      const shShort = (save.shards || 0) < cost.shards ? ' short' : '';
      const alShort = (city.resources.alloy || 0) < cost.alloy ? ' short' : '';
      const crShort = (city.resources.crystal || 0) < cost.crystal ? ' short' : '';
      costRow.innerHTML =
        `<span class="armory-cost-pill${shShort}">✦ ${cost.shards}</span>` +
        `<span class="armory-cost-pill${alShort}">🔩 ${cost.alloy}</span>` +
        (cost.crystal > 0 ? `<span class="armory-cost-pill${crShort}">⚡ ${cost.crystal}</span>` : '');
      detail.appendChild(costRow);
    }

    const actions = document.createElement('div');
    actions.className = 'armory-actions';
    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = isMax ? 'btn-secondary' : 'btn-primary';
    upBtn.disabled = !chk.ok;
    upBtn.textContent = isMax
      ? '★ 已达传奇满改 (Lv.5)'
      : (!unlocked ? '🔒 请先在图鉴或仓库解锁' : `⚒ 强化至 Lv.${curLv + 1}${chk.ok ? '' : `（${chk.reason}）`}`);
    upBtn.addEventListener('click', () => {
      const res = WU.upgradeWeapon(save, selectedArmoryWeaponId);
      if (res.ok) {
        if (XLY.Audio && XLY.Audio.playHammer) XLY.Audio.playHammer();
        if (XLY.Audio && XLY.Audio.playPowerAscend) XLY.Audio.playPowerAscend(res.level >= 5 ? 4 : (res.level >= 3 ? 3 : 1));
        const extra = res.level === 3 ? ` · 突破特性【${res.weapon.trait.name}】解锁！` : (res.level === 5 ? ' · 传奇满改完成！' : '');
        setMsg(`「${baseW.name}」成功强化至 Lv.${res.level}${extra}`, true);
        if (o.onChanged) o.onChanged();
        renderArmoryModal(state, opts);
      } else {
        setMsg(res.error || '强化失败', false);
      }
    });
    actions.appendChild(upBtn);

    if (unlocked && !inRun && typeof o.onEquipHub === 'function') {
      const eqBtn = document.createElement('button');
      eqBtn.type = 'button';
      eqBtn.className = 'btn-accent';
      eqBtn.textContent = '🎯 装入当前槽位试枪';
      eqBtn.addEventListener('click', () => {
        o.onEquipHub(selectedArmoryWeaponId);
        setMsg(`已装入「${curEff.displayName}」，返回营地可对着木桩试手感！`, true);
      });
      actions.appendChild(eqBtn);
    }
    detail.appendChild(actions);
  }

  function setMpLobbyMode(mode) {
    mpLobbyMode = mode === 'pvp' ? 'pvp' : 'coop';
    const tabCoop = $('mp-tab-coop');
    const tabPvp = $('mp-tab-pvp');
    if (tabCoop) tabCoop.classList.toggle('active', mpLobbyMode === 'coop');
    if (tabPvp) tabPvp.classList.toggle('active', mpLobbyMode === 'pvp');
    return mpLobbyMode;
  }

  function renderMpLobby(state, opts) {
    const o = opts || {};
    if (o.mode) mpLobbyMode = o.mode === 'pvp' ? 'pvp' : 'coop';
    const sess = (XLY.Multiplayer && XLY.Multiplayer.getSession) ? XLY.Multiplayer.getSession() : {
      active: false, connected: false, transport: null, code: '', mode: mpLobbyMode, statusText: '未连接', relayAvailable: false
    };
    const tabCoop = $('mp-tab-coop');
    const tabPvp = $('mp-tab-pvp');
    if (tabCoop) tabCoop.classList.toggle('active', mpLobbyMode === 'coop');
    if (tabPvp) tabPvp.classList.toggle('active', mpLobbyMode === 'pvp');

    const sel = $('mp-biome-select');
    if (sel && XLY.BIOMES) {
      const order = XLY.BIOME_ORDER || Object.keys(XLY.BIOMES);
      const save = XLY.Save && XLY.Save.data;
      const prevVal = o.biomeId || sel.value || (sess.meta && sess.meta.biomeId) || 'vault';
      sel.innerHTML = '';
      let matched = false;
      order.forEach((bid) => {
        const b = XLY.BIOMES[bid];
        if (!b) return;
        const unlocked = mpLobbyMode === 'pvp' || !XLY.Progression || !XLY.Progression.getChapterUnlockState
          ? true
          : XLY.Progression.getChapterUnlockState(bid, save).unlocked;
        if (!unlocked && bid !== 'vault') return;
        const opt = document.createElement('option');
        opt.value = bid;
        opt.textContent = `${b.chapterLabel} · ${b.name}`;
        if (bid === prevVal) {
          opt.selected = true;
          matched = true;
        }
        sel.appendChild(opt);
      });
      if (!matched && sel.options && sel.options.length > 0) {
        sel.value = sel.options[0].value;
      }
    }

    const connEl = $('mp-conn-status');
    if (connEl) {
      connEl.textContent = sess.statusText || (sess.connected ? '已连接' : '未连接');
      connEl.classList.toggle('connected', Boolean(sess.connected));
    }

    const trEl = $('mp-transport-badge');
    if (trEl) {
      const trMap = {
        cloud: `🌐 公网云房${sess.pingMs ? ` ${sess.pingMs}ms` : ''}`,
        relay: `局域网中继${sess.pingMs ? ` ${sess.pingMs}ms` : ''}`,
        channel: '同机双开直连',
        webrtc: '公网 WebRTC P2P',
        bot: '战术 AI 搭档/对手'
      };
      trEl.textContent = trMap[sess.transport] || (sess.relayAvailable ? '🌐 云房 & 局域网就绪' : '🌐 公网云房就绪');
    }

    const codeDisp = $('mp-room-code-display');
    if (codeDisp) {
      codeDisp.textContent = sess.code ? `房间码：${sess.code}` : '房间码：—';
    }

    const copyCodeBtn = $('btn-mp-copy-code');
    if (copyCodeBtn) copyCodeBtn.disabled = !sess.code;
    const copyLinkBtn = $('btn-mp-copy-link');
    if (copyLinkBtn) copyLinkBtn.disabled = !sess.code;

    const relayInput = $('input-mp-relay-url');
    if (relayInput && !relayInput.value && sess.relayBase && !/^(https?:\/\/)?(localhost|127\.0\.0\.1|teapaofan087-dotcom\.github\.io)/i.test(sess.relayBase)) {
      relayInput.value = sess.relayBase;
    }

    const lanHint = $('mp-lan-hint');
    if (lanHint) {
      if (Array.isArray(sess.lanUrls) && sess.lanUrls.length > 0) {
        lanHint.textContent = `📡 本机局域网主机地址：${sess.lanUrls[0].replace(/\/$/, '')}（同 Wi-Fi 好友填入上方即可加入）`;
      } else if (sess.relayAvailable && sess.relayBase) {
        lanHint.textContent = `📡 已连通局域网中继：${sess.relayBase}`;
      } else {
        lanHint.textContent = '提示：同 Wi-Fi 下手机/异机填入房主电脑 IP:18765（或 IP:8765）点「连接主机」即可房间码直连；跨网请用右侧公网 P2P。';
      }
    }

    const discBtn = $('btn-mp-disconnect');
    if (discBtn) discBtn.disabled = !sess.active;

    const startBtn = $('btn-mp-start-match');
    if (startBtn) {
      startBtn.disabled = false;
      startBtn.textContent = sess.connected
        ? (mpLobbyMode === 'pvp' ? '🚀 开始联机对战 (BO3)' : '🚀 开始联机刷关')
        : (mpLobbyMode === 'pvp' ? '🚀 开始对战（未连线自动配AI）' : '🚀 开始刷关（未连线自动配AI）');
    }

    const botBtn = $('btn-mp-start-bot');
    if (botBtn) {
      botBtn.textContent = mpLobbyMode === 'pvp'
        ? '🤖 立即单人 + AI 对手开战 (BO3)'
        : '🤖 立即单人 + AI 搭档刷关';
    }
  }

  XLY.UI = {
    $,
    showScreen,
    syncHeroName,
    renderCharacterModal,
    renderProfileModal,
    renderCityModal,
    setCityTab,
    renderBoonModal,
    renderLeisureModal,
    setLeisureTab,
    renderEventModal,
    renderBagModal,
    setBagTab,
    renderArmoryModal,
    setArmoryFilter,
    setSelectedArmoryWeapon,
    renderMpLobby,
    setMpLobbyMode,
    openWorldActionDock,
    closeWorldActionDock,
    isWorldActionDockOpen,
    syncHubZoneBar,
    syncFeatureLockButtons,
    applyCardStagger,
    initInteractionMotion,
    syncQuestBanner,
    syncKeybindLabels,
    renderControlsModal,
    showBossIntro,
    showPickupBanner,
    showAchievementToast,
    setSanctuaryCat,
    setSelectedChapter,
    updateHud,
    syncDifficultyButtons,
    renderTitleResume,
    renderSanctuary,
    renderChapters,
    renderProgression,
    renderRouteMap,
    renderPause,
    renderEnd
  };
})(globalThis);
