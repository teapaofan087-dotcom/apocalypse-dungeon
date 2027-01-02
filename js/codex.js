(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});
  const C = XLY.CONST;

  let currentTab = 'weapons';
  let returnScreen = 'screen-title';

  function getProgress() {
    const cx = (XLY.Save && XLY.Save.data && XLY.Save.data.codex) || {};
    const countFound = (map, validKeys) => {
      if (!map) return 0;
      let n = 0;
      for (const k of validKeys) {
        if ((Number(map[k]) || 0) > 0) n++;
      }
      return n;
    };

    const weaponKeys = Object.keys(XLY.WEAPONS || {});
    const relicKeys = Object.keys(XLY.RELICS || {});
    const synKeys = (XLY.SYNERGIES || []).map((s) => s.id);
    const enemyKeys = Object.keys(XLY.ENEMIES || {});
    const bossKeys = Object.keys(XLY.BOSSES || {});
    const biomeKeys = XLY.BIOME_ORDER || [];
    const mutKeys = Object.keys(XLY.MUTATORS || {});

    const found =
      countFound(cx.weapons, weaponKeys) +
      countFound(cx.relics, relicKeys) +
      countFound(cx.synergies, synKeys) +
      countFound(cx.enemies, enemyKeys) +
      countFound(cx.bosses, bossKeys) +
      countFound(cx.biomes, biomeKeys) +
      countFound(cx.mutators, mutKeys);

    const total = weaponKeys.length + relicKeys.length + synKeys.length + enemyKeys.length + bossKeys.length + biomeKeys.length + mutKeys.length;
    return { found, total, pct: total > 0 ? Math.round((found / total) * 100) : 0 };
  }

  function makeCard(icon, title, tag, desc, rarityClass, color, locked, meta) {
    const card = document.createElement('div');
    card.className = `codex-card ${rarityClass || ''}${locked ? ' locked' : ''}`;
    const iconStyle = !locked && color ? `style="color:${color};border-color:${color}"` : '';
    const pills = tag
      ? String(tag).split(' · ').filter(Boolean).map((t) => `<span class="codex-pill">${t}</span>`).join('')
      : '';
    card.innerHTML = `
      <div class="codex-card-head">
        <div class="codex-card-icon" ${iconStyle}>${locked ? '?' : icon}</div>
        <div class="codex-card-title-wrap">
          <div class="codex-card-name">${locked ? '??? 未发现' : title}</div>
          ${pills ? `<div class="codex-card-tags">${pills}</div>` : ''}
        </div>
      </div>
      <div class="codex-card-desc">${desc}</div>
      ${meta ? `<div class="codex-card-meta">${meta}</div>` : ''}
    `;
    return card;
  }

  function render() {
    if (typeof document === 'undefined') return;
    const cx = (XLY.Save && XLY.Save.data && XLY.Save.data.codex) || {};
    const prog = getProgress();
    const progText = document.getElementById('codex-progress-text');
    const progFill = document.getElementById('codex-progress-fill');
    if (progText) progText.textContent = `收集进度 ${prog.found} / ${prog.total}（${prog.pct}%）`;
    if (progFill) progFill.style.width = `${prog.pct}%`;

    document.querySelectorAll('#codex-tabs .codex-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === currentTab);
    });

    const grid = document.getElementById('codex-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (currentTab === 'weapons') {
      Object.values(XLY.WEAPONS).forEach((w) => {
        const cnt = (cx.weapons && cx.weapons[w.id]) || 0;
        const locked = cnt <= 0;
        grid.appendChild(makeCard(
          w.icon,
          w.name,
          `${C.RARITY_LABEL[w.rarity] || w.rarity} · ${w.typeLabel}`,
          locked ? '在宝库、黑市商铺或未知裂隙中获取即可解锁档案。' : w.desc,
          `rarity-${w.rarity}`,
          w.color,
          locked,
          locked ? '未获得' : `已获得 ${cnt} 次 · 伤害 ${w.damage}`
        ));
      });
    } else if (currentTab === 'relics') {
      Object.values(XLY.RELICS).forEach((r) => {
        const cnt = (cx.relics && cx.relics[r.id]) || 0;
        const locked = cnt <= 0;
        grid.appendChild(makeCard(
          r.icon,
          r.name,
          `${C.RARITY_LABEL[r.rarity] || r.rarity} · ${r.tagline}`,
          locked ? '在宝库、祭坛、精英掉落或未知盲盒中发现。' : r.desc,
          `rarity-${r.rarity}`,
          r.color,
          locked,
          locked ? '未发现' : `已拾取 ${cnt} 次`
        ));
      });
    } else if (currentTab === 'synergies') {
      XLY.SYNERGIES.forEach((s) => {
        const cnt = (cx.synergies && cx.synergies[s.id]) || 0;
        const locked = cnt <= 0;
        const reqNames = s.requires.map((rid) => (XLY.RELICS[rid] ? XLY.RELICS[rid].name : rid)).join(' + ');
        grid.appendChild(makeCard(
          '✦',
          s.name,
          locked ? '神秘组合' : `组合：${reqNames}`,
          locked ? '集齐特定的成对遗物后自动激活并记录。' : s.desc,
          'rarity-epic',
          '#c084fc',
          locked,
          locked ? '未激活' : `已激活 ${cnt} 次`
        ));
      });
    } else if (currentTab === 'enemies') {
      const makePortraitCard = (def, isBoss, tag, desc, rarityClass, locked, meta) => {
        const card = makeCard('', def.name, tag, desc, rarityClass, def.accent, locked, meta);
        const iconEl = card.querySelector('.codex-card-icon');
        if (iconEl && typeof document !== 'undefined') {
          const cv = document.createElement('canvas');
          cv.className = 'codex-portrait';
          cv.width = 112;
          cv.height = 112;
          if (XLY.Sprites && XLY.Sprites.drawCodexPortrait) {
            XLY.Sprites.drawCodexPortrait(cv, def, isBoss, locked);
          }
          iconEl.replaceWith(cv);
        }
        return card;
      };
      Object.values(XLY.BOSSES).forEach((b) => {
        const cnt = (cx.bosses && cx.bosses[b.id]) || 0;
        const locked = cnt <= 0;
        const biome = XLY.BIOMES[b.biome];
        grid.appendChild(makePortraitCard(
          b,
          true,
          `领主 · ${biome ? biome.name : b.biome}`,
          locked ? `镇守于「${biome ? biome.name : b.biome}」深处的多阶段霸主。` : `${b.subtitle}（生命 ${b.hp} · 赏金 ${b.shardReward} 碎片）`,
          'rarity-legendary',
          locked,
          locked ? '未遭遇' : `已交战/击杀 ${cnt}`
        ));
      });
      Object.values(XLY.ENEMIES).forEach((e) => {
        const cnt = (cx.enemies && cx.enemies[e.id]) || 0;
        const locked = cnt <= 0;
        const biome = XLY.BIOMES[e.biome];
        const sk = XLY.BIOME_MONSTER_SKILLS && XLY.BIOME_MONSTER_SKILLS[e.biome];
        const skText = sk ? ` · 区域技【${sk.icon} ${sk.name}】` : '';
        grid.appendChild(makePortraitCard(
          e,
          false,
          `敌群 · ${biome ? biome.name : e.biome}${!locked && sk ? ` · ${sk.name}` : ''}`,
          locked ? `出没于「${biome ? biome.name : e.biome}」。` : `生命 ${e.hp} · 移速 ${e.speed}${e.shielded ? ' · 持盾' : ''}${e.flying ? ' · 飞行' : ''}${skText}`,
          'rarity-common',
          locked,
          locked ? '未遭遇' : `已遭遇/击杀 ${cnt}`
        ));
      });
    } else if (currentTab === 'worlds') {
      (XLY.ALL_BIOME_ORDER || XLY.BIOME_ORDER).forEach((id) => {
        const b = XLY.BIOMES[id];
        const visited = ((cx.biomes && cx.biomes[id]) || 0) > 0;
        const clears = (XLY.Save.data.clearedBiomes && XLY.Save.data.clearedBiomes[id]) || 0;
        const specWep = b.specialWeapon && XLY.WEAPONS ? XLY.WEAPONS[b.specialWeapon] : null;
        grid.appendChild(makeCard(
          b.isSide ? '🧭' : '🗺',
          `${b.chapterLabel} · ${b.name}`,
          `${b.english}${specWep ? ` · 专属武器：${specWep.name}` : ''}`,
          b.desc,
          b.isSide ? 'rarity-epic' : 'rarity-rare',
          b.palette.wallTrim,
          false,
          `${visited ? '已探索' : '待探索'} · 通关 ${clears} 次`
        ));
      });
      Object.values(XLY.MUTATORS || {}).forEach((m) => {
        const cnt = (cx.mutators && cx.mutators[m.id]) || 0;
        const locked = cnt <= 0;
        grid.appendChild(makeCard(
          m.icon,
          m.name,
          '楼层灾变词缀',
          locked ? '在深入各章地牢时有概率触发未知灾变异象。' : m.desc,
          'rarity-cursed',
          m.color,
          locked,
          locked ? '未遭遇' : `已触发 ${cnt} 次`
        ));
      });
    } else if (currentTab === 'lore' && XLY.StoryData) {
      const resolveTxt = (s) => (XLY.Dialogue && XLY.Dialogue.resolveText ? XLY.Dialogue.resolveText(s) : s);
      const wrap = document.createElement('div');
      wrap.className = 'lore-view';

      const q = XLY.StoryData.getCurrentQuest(XLY.Save.data);
      const heroBanner = document.createElement('div');
      heroBanner.className = 'lore-hero-banner';
      heroBanner.innerHTML = `
        <div class="lore-hero-kicker">主线推进 · ${q.clearedCount} / ${q.total} 章 · ${q.actTitle}</div>
        <div class="lore-hero-title">${q.title}</div>
        <div class="lore-hero-desc">${q.objective}</div>
      `;
      wrap.appendChild(heroBanner);

      const loreHead = document.createElement('div');
      loreHead.className = 'lore-section-title';
      loreHead.textContent = '世界观档案 · 灰烬纪元';
      wrap.appendChild(loreHead);

      const articlesGrid = document.createElement('div');
      articlesGrid.className = 'lore-articles-grid';
      XLY.StoryData.WORLD_LORE.forEach((art) => {
        const card = document.createElement('div');
        card.className = 'lore-article-card';
        card.style.borderColor = `${art.color}44`;
        card.innerHTML = `
          <div class="lore-article-head">
            <div class="lore-article-icon" style="color:${art.color};border-color:${art.color}66">${art.icon}</div>
            <div>
              <div class="lore-article-era">${art.era}</div>
              <div class="lore-article-title">${art.title}</div>
            </div>
          </div>
          ${art.paragraphs.map((p) => `<div class="lore-article-p">${resolveTxt(p)}</div>`).join('')}
        `;
        articlesGrid.appendChild(card);
      });
      wrap.appendChild(articlesGrid);

      const storyHead = document.createElement('div');
      storyHead.className = 'lore-section-title';
      storyHead.textContent = '主线剧情回放（序章 + 第 1–16 章）';
      wrap.appendChild(storyHead);

      const storyList = document.createElement('div');
      storyList.className = 'story-chronicle-list';

      // Prologue replay card (always replayable)
      const prolCard = document.createElement('div');
      prolCard.className = 'story-chapter-card';
      prolCard.innerHTML = `
        <div class="story-chapter-head">
          <span class="story-chapter-name">✦ 序章 · 灰烬苏醒</span>
          <span class="story-chapter-act">零号避难所</span>
        </div>
        <div class="story-replay-btns">
          <button type="button" class="btn-replay-story">重温序章</button>
        </div>
      `;
      prolCard.querySelector('.btn-replay-story').addEventListener('click', () => {
        if (XLY.Dialogue) XLY.Dialogue.start('prologue');
      });
      storyList.appendChild(prolCard);

      const clearedMap = (XLY.Save.data && XLY.Save.data.clearedBiomes) || {};
      const seenFn = (sid) => Boolean(XLY.Save.hasSeenStory && XLY.Save.hasSeenStory(sid));
      XLY.StoryData.MAIN_QUESTS.forEach((mq) => {
        const b = XLY.BIOMES[mq.biomeId];
        if (!b) return;
        const cleared = (clearedMap[mq.biomeId] || 0) > 0;
        const visited = ((cx.biomes && cx.biomes[mq.biomeId]) || 0) > 0;
        const canIntro = cleared || visited || seenFn(mq.introSceneId);
        const canBoss = cleared || seenFn(mq.bossSceneId);
        const canClear = cleared || seenFn(mq.clearSceneId);

        const card = document.createElement('div');
        card.className = 'story-chapter-card';
        card.innerHTML = `
          <div class="story-chapter-head">
            <span class="story-chapter-name">${b.chapterLabel} · ${b.name}</span>
            <span class="story-chapter-act">${mq.title}</span>
          </div>
          <div class="story-replay-btns">
            <button type="button" class="btn-replay-story" data-scene="${mq.introSceneId}" ${canIntro ? '' : 'disabled'}>${canIntro ? '入场通讯' : '未解锁 · 入场'}</button>
            <button type="button" class="btn-replay-story" data-scene="${mq.bossSceneId}" ${canBoss ? '' : 'disabled'}>${canBoss ? '领主对峙' : '未解锁 · 领主'}</button>
            <button type="button" class="btn-replay-story" data-scene="${mq.clearSceneId}" ${canClear ? '' : 'disabled'}>${canClear ? '通关尾声' : '未解锁 · 尾声'}</button>
          </div>
        `;
        card.querySelectorAll('.btn-replay-story').forEach((btn) => {
          if (btn.disabled) return;
          btn.addEventListener('click', () => {
            if (XLY.Dialogue) XLY.Dialogue.start(btn.dataset.scene);
          });
        });
        storyList.appendChild(card);
      });

      wrap.appendChild(storyList);
      grid.appendChild(wrap);
    }
  }

  function setTab(tabId) {
    currentTab = tabId || 'weapons';
    render();
  }

  function open(fromScreenId, initialTab) {
    returnScreen = fromScreenId === undefined ? 'screen-title' : fromScreenId;
    if (initialTab) currentTab = initialTab;
    render();
    if (XLY.UI) XLY.UI.showScreen('screen-codex');
  }

  function close() {
    return returnScreen;
  }

  XLY.Codex = {
    getProgress,
    render,
    setTab,
    open,
    close
  };
})(globalThis);
