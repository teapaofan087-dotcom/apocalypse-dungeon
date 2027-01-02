(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  let active = false;
  let sceneId = null;
  let markSeenId = null;
  let queue = [];
  let lineIndex = 0;
  let fullText = '';
  let shownChars = 0;
  let typing = false;
  let waitingChoice = false;
  let onComplete = null;
  let onAction = null;
  let pendingAction = null;
  let lastAdvanceAt = 0;
  let blipAccum = 0;
  let currentSpeakerPitch = 440;
  let bound = false;

  const CHARS_PER_SEC = 42;

  function resolveText(str) {
    if (typeof str !== 'string') return '';
    const heroName = (XLY.Save && XLY.Save.getHeroName) ? XLY.Save.getHeroName() : '末世行者';
    return str.replace(/\{hero\}/g, heroName);
  }

  function resolveSpeaker(speakerId) {
    if (speakerId && typeof speakerId === 'object') {
      const name = resolveText(speakerId.name || '聚落子民');
      return {
        id: speakerId.id || 'citizen',
        name,
        role: resolveText(speakerId.role || '聚落居民'),
        badge: speakerId.badge || name.charAt(0) || '民',
        color: speakerId.color || '#fde047',
        pitch: Number(speakerId.pitch) || 440
      };
    }
    const map = (XLY.StoryData && XLY.StoryData.SPEAKERS) || {};
    const raw = map[speakerId] || map.narrator || { id: speakerId || 'narrator', name: '纪元旁白', role: '', badge: '✦', color: '#fbbf24', pitch: 400 };
    const name = resolveText(raw.name);
    const badge = speakerId === 'hero' ? (name.charAt(0) || '行') : raw.badge;
    return { ...raw, name, badge };
  }

  function el(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function renderChoices(line) {
    const box = el('dlg-choices');
    const nextBtn = el('dlg-next-btn');
    if (!line || !Array.isArray(line.choices) || line.choices.length === 0) {
      waitingChoice = false;
      if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
      if (nextBtn) nextBtn.classList.remove('hidden');
      return;
    }
    waitingChoice = true;
    if (nextBtn) nextBtn.classList.add('hidden');
    if (!box) return;
    box.innerHTML = '';
    line.choices.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dlg-choice-btn';
      btn.innerHTML = `<span class="dlg-choice-key">${idx + 1}</span><span>${resolveText(ch.label)}</span>`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        choose(idx);
      });
      box.appendChild(btn);
    });
    box.classList.remove('hidden');
  }

  function renderCurrentLine() {
    const line = queue[lineIndex];
    if (!line) return;
    const sp = resolveSpeaker(line.speaker);
    currentSpeakerPitch = sp.pitch || 440;
    fullText = resolveText(line.text || '');
    shownChars = 0;
    typing = true;
    waitingChoice = false;
    blipAccum = 0;

    const overlay = el('dialogue-overlay');
    if (overlay) overlay.classList.remove('hidden');
    const box = el('dialogue-box');
    if (box) box.style.setProperty('--dlg-accent', sp.color || '#fbbf24');
    const portrait = el('dlg-portrait');
    if (portrait) {
      portrait.textContent = sp.badge;
      portrait.style.color = sp.color || '#fbbf24';
      portrait.style.borderColor = sp.color || '#fbbf24';
    }
    const speakerEl = el('dlg-speaker');
    if (speakerEl) {
      speakerEl.textContent = sp.name;
      speakerEl.style.color = sp.color || '#fde68a';
    }
    const roleEl = el('dlg-role');
    if (roleEl) roleEl.textContent = sp.role || '';
    const progEl = el('dlg-progress');
    if (progEl) progEl.textContent = `${lineIndex + 1} / ${queue.length}`;
    const textEl = el('dlg-text');
    if (textEl) textEl.textContent = '';
    const choicesEl = el('dlg-choices');
    if (choicesEl) { choicesEl.classList.add('hidden'); choicesEl.innerHTML = ''; }
    const nextBtn = el('dlg-next-btn');
    if (nextBtn) nextBtn.classList.remove('hidden');
  }

  function close(skipped) {
    const doneCb = onComplete;
    const actCb = onAction;
    const actId = pendingAction;
    const seenKey = markSeenId;

    active = false;
    sceneId = null;
    markSeenId = null;
    queue = [];
    lineIndex = 0;
    fullText = '';
    shownChars = 0;
    typing = false;
    waitingChoice = false;
    onComplete = null;
    onAction = null;
    pendingAction = null;

    if (seenKey && XLY.Save && XLY.Save.markStorySeen) {
      XLY.Save.markStorySeen(seenKey);
    }

    const overlay = el('dialogue-overlay');
    if (overlay) overlay.classList.add('hidden');

    if (!skipped && actId && typeof actCb === 'function') {
      actCb(actId);
    }
    if (typeof doneCb === 'function') {
      doneCb(Boolean(skipped));
    }
  }

  function start(sceneOrId, opts) {
    const options = opts || {};
    const scenes = (XLY.StoryData && XLY.StoryData.SCENES) || {};
    const scene = typeof sceneOrId === 'string' ? scenes[sceneOrId] : sceneOrId;
    if (!scene || !Array.isArray(scene.lines) || scene.lines.length === 0) {
      if (typeof options.onComplete === 'function') options.onComplete(false);
      return false;
    }

    active = true;
    sceneId = scene.id || (typeof sceneOrId === 'string' ? sceneOrId : 'custom');
    markSeenId = options.markSeenId || null;
    queue = scene.lines.map((ln) => ({ ...ln }));
    lineIndex = 0;
    onComplete = options.onComplete || null;
    onAction = options.onAction || null;
    pendingAction = null;
    lastAdvanceAt = Date.now();

    if (XLY.Audio && XLY.Audio.playUiClick) XLY.Audio.playUiClick();
    renderCurrentLine();
    return true;
  }

  function startOnce(sceneIdArg, opts) {
    const options = opts || {};
    if (XLY.Save && XLY.Save.hasSeenStory && XLY.Save.hasSeenStory(sceneIdArg)) {
      if (typeof options.onComplete === 'function') options.onComplete(false);
      return false;
    }
    return start(sceneIdArg, { ...options, markSeenId: sceneIdArg });
  }

  function tick(dt) {
    if (!active || !typing) return;
    const prevInt = Math.floor(shownChars);
    shownChars = Math.min(fullText.length, shownChars + Math.max(0, dt) * CHARS_PER_SEC);
    const curInt = Math.floor(shownChars);

    if (curInt > prevInt) {
      blipAccum += curInt - prevInt;
      if (blipAccum >= 3) {
        blipAccum = 0;
        if (XLY.Audio && XLY.Audio.playTalkBlip) {
          XLY.Audio.playTalkBlip(currentSpeakerPitch);
        }
      }
      const textEl = el('dlg-text');
      if (textEl) textEl.textContent = fullText.slice(0, curInt);
    }

    if (shownChars >= fullText.length) {
      typing = false;
      const textEl = el('dlg-text');
      if (textEl) textEl.textContent = fullText;
      renderChoices(queue[lineIndex]);
    }
  }

  function advance() {
    if (!active) return false;
    if (typing) {
      shownChars = fullText.length;
      typing = false;
      const textEl = el('dlg-text');
      if (textEl) textEl.textContent = fullText;
      renderChoices(queue[lineIndex]);
      return true;
    }
    if (waitingChoice) return false;

    lineIndex++;
    if (lineIndex < queue.length) {
      if (XLY.Audio && XLY.Audio.playUiClick) XLY.Audio.playUiClick();
      renderCurrentLine();
      return true;
    }
    close(false);
    return true;
  }

  function choose(idx) {
    if (!active || !waitingChoice) return false;
    const line = queue[lineIndex];
    if (!line || !Array.isArray(line.choices) || !line.choices[idx]) return false;
    const ch = line.choices[idx];
    waitingChoice = false;
    if (XLY.Audio && XLY.Audio.playUiClick) XLY.Audio.playUiClick();

    const hasReply = Array.isArray(ch.reply) && ch.reply.length > 0;
    if (hasReply) {
      const replyLines = ch.reply.map((ln) => ({ ...ln }));
      queue.splice(lineIndex + 1, 0, ...replyLines);
      if (ch.action) pendingAction = ch.action;
      lineIndex++;
      renderCurrentLine();
      return true;
    }

    if (ch.action) {
      pendingAction = ch.action;
      close(false);
      return true;
    }

    lineIndex++;
    if (lineIndex < queue.length) {
      renderCurrentLine();
    } else {
      close(false);
    }
    return true;
  }

  function skip() {
    if (!active) return false;
    close(true);
    return true;
  }

  function handleKey(e) {
    if (!active || !e) return false;
    const k = String(e.key || '').toLowerCase();
    if (k === 'escape') {
      if (e.preventDefault) e.preventDefault();
      return skip();
    }
    if (k === 'enter' || k === ' ' || k === 'e') {
      if (e.preventDefault) e.preventDefault();
      return advance();
    }
    if (waitingChoice && (k === '1' || k === '2' || k === '3' || k === '4')) {
      if (e.preventDefault) e.preventDefault();
      return choose(Number(k) - 1);
    }
    return false;
  }

  function init() {
    if (bound || typeof document === 'undefined') return;
    bound = true;
    const box = el('dialogue-box');
    const nextBtn = el('dlg-next-btn');
    const skipBtn = el('dlg-skip-btn');

    const safeAdvance = (e) => {
      if (e) e.stopPropagation();
      const now = Date.now();
      if (now - lastAdvanceAt < 90) return;
      lastAdvanceAt = now;
      advance();
    };

    if (box) {
      box.addEventListener('click', (e) => {
        if (e.target && e.target.closest && (e.target.closest('#dlg-choices') || e.target.closest('#dlg-skip-btn') || e.target.closest('#dlg-next-btn'))) {
          return;
        }
        safeAdvance(e);
      });
    }
    if (nextBtn) nextBtn.addEventListener('click', safeAdvance);
    if (skipBtn) {
      skipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        skip();
      });
    }
  }

  function getState() {
    return {
      active,
      sceneId,
      lineIndex,
      totalLines: queue.length,
      typing,
      waitingChoice,
      fullText,
      shownText: fullText.slice(0, Math.floor(shownChars))
    };
  }

  XLY.Dialogue = {
    init,
    isOpen: () => active,
    resolveText,
    resolveSpeaker,
    start,
    startOnce,
    tick,
    advance,
    choose,
    skip,
    close,
    handleKey,
    getState
  };
})(globalThis);
