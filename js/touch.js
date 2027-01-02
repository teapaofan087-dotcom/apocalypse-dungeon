(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  const STICK_MAX_R = 46;
  const MOVE_DEADZONE = 0.1;
  const AIM_DEADZONE = 0.14;

  const CONTROL_DEFS = [
    { key: 'move', id: 'touch-move-zone', label: '移动摇杆', kind: 'stick' },
    { key: 'aim', id: 'touch-aim-zone', label: '瞄准/开火', kind: 'stick' },
    { key: 'dodge', id: 'touch-btn-dodge', label: '闪避', kind: 'btn' },
    { key: 'slash', id: 'touch-btn-slash', label: '主动技', kind: 'btn' },
    { key: 'secret', id: 'touch-btn-secret', label: '秘技', kind: 'btn' },
    { key: 'overdrive', id: 'touch-btn-overdrive', label: '超载', kind: 'btn' },
    { key: 'bomb', id: 'touch-btn-bomb', label: '炸弹', kind: 'btn' },
    { key: 'swap', id: 'touch-btn-swap', label: '切枪', kind: 'btn' },
    { key: 'interact', id: 'touch-btn-interact', label: '交互', kind: 'btn' }
  ];

  const PRESET_NAMES = {
    default: '默认',
    symmetric: '对称',
    claw: '四指',
    lefthand: '左手'
  };

  const PRESETS = {
    landscape: {
      default: {
        move: { x: 13, y: 78, s: 1 },
        aim: { x: 89, y: 80, s: 1 },
        slash: { x: 76, y: 87, s: 1 },
        dodge: { x: 75, y: 71, s: 1 },
        overdrive: { x: 81, y: 58, s: 1 },
        bomb: { x: 91, y: 56, s: 1 },
        swap: { x: 66, y: 87, s: 1 },
        secret: { x: 66, y: 72, s: 1 },
        interact: { x: 72, y: 56, s: 1 }
      },
      symmetric: {
        move: { x: 13, y: 78, s: 1 },
        dodge: { x: 26, y: 72, s: 1 },
        swap: { x: 25, y: 87, s: 0.95 },
        interact: { x: 20, y: 58, s: 1 },
        aim: { x: 88, y: 78, s: 1 },
        slash: { x: 75, y: 86, s: 1 },
        secret: { x: 75, y: 71, s: 1 },
        overdrive: { x: 81, y: 57, s: 1 },
        bomb: { x: 91, y: 57, s: 1 }
      },
      claw: {
        move: { x: 12, y: 79, s: 1 },
        dodge: { x: 12, y: 32, s: 1.05 },
        swap: { x: 22, y: 32, s: 0.92 },
        aim: { x: 88, y: 79, s: 1 },
        slash: { x: 88, y: 32, s: 1.05 },
        secret: { x: 78, y: 32, s: 0.96 },
        overdrive: { x: 76, y: 84, s: 0.98 },
        bomb: { x: 76, y: 68, s: 0.94 },
        interact: { x: 50, y: 84, s: 1 }
      }
    },
    portrait: {
      default: {
        move: { x: 20, y: 84, s: 0.92 },
        aim: { x: 82, y: 84, s: 0.92 },
        slash: { x: 54, y: 90, s: 0.94 },
        dodge: { x: 60, y: 77, s: 0.92 },
        secret: { x: 46, y: 78, s: 0.88 },
        swap: { x: 16, y: 67, s: 0.88 },
        interact: { x: 39, y: 67, s: 0.94 },
        overdrive: { x: 62, y: 67, s: 0.92 },
        bomb: { x: 85, y: 67, s: 0.9 }
      },
      symmetric: {
        move: { x: 22, y: 84, s: 0.95 },
        dodge: { x: 14, y: 68, s: 0.92 },
        swap: { x: 31, y: 68, s: 0.88 },
        interact: { x: 50, y: 66, s: 0.96 },
        aim: { x: 80, y: 84, s: 0.95 },
        slash: { x: 58, y: 88, s: 0.92 },
        secret: { x: 58, y: 76, s: 0.9 },
        overdrive: { x: 70, y: 68, s: 0.9 },
        bomb: { x: 87, y: 68, s: 0.9 }
      },
      claw: {
        move: { x: 20, y: 86, s: 0.95 },
        dodge: { x: 15, y: 67, s: 0.98 },
        swap: { x: 32, y: 67, s: 0.88 },
        aim: { x: 80, y: 86, s: 0.95 },
        slash: { x: 85, y: 67, s: 0.98 },
        secret: { x: 68, y: 67, s: 0.92 },
        overdrive: { x: 50, y: 79, s: 0.92 },
        bomb: { x: 50, y: 91, s: 0.88 },
        interact: { x: 50, y: 66, s: 0.96 }
      }
    }
  };

  let seenTouch = false;
  let bound = false;

  let movePtrId = null;
  let moveOrigin = { x: 0, y: 0 };
  let aimPtrId = null;
  let aimOrigin = { x: 0, y: 0 };

  let elControls = null;
  let elMoveZone = null;
  let elMoveBase = null;
  let elMoveKnob = null;
  let elAimZone = null;
  let elAimBase = null;
  let elAimKnob = null;

  let elBtnDodge = null;
  let elBtnSlash = null;
  let elBtnSecret = null;
  let elBtnOverdrive = null;
  let elBtnBomb = null;
  let elBombCount = null;
  let elBtnSwap = null;
  let elBtnInteract = null;

  let elEditorBar = null;
  let elEditorSelected = null;
  let elScaleSlider = null;
  let elScaleVal = null;
  let elOpacitySlider = null;
  let elOpacityVal = null;

  let isEditingLayout = false;
  let editOrientation = 'landscape';
  let draftLayout = null;
  let draftOpacity = 0.85;
  let selectedKey = 'move';
  let dragPtrId = null;
  let dragOffset = { x: 0, y: 0 };
  let onEditFinish = null;

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function cloneLayout(map) {
    const out = {};
    CONTROL_DEFS.forEach((def) => {
      const src = map && map[def.key];
      out[def.key] = src
        ? { x: Number(src.x), y: Number(src.y), s: src.s === undefined ? 1 : Number(src.s) }
        : { x: 50, y: 75, s: 1 };
    });
    return out;
  }

  function getOrientation() {
    if (typeof global.innerWidth !== 'number' || typeof global.innerHeight !== 'number') {
      return 'landscape';
    }
    return (global.innerHeight > global.innerWidth && global.innerWidth <= 820) ? 'portrait' : 'landscape';
  }

  function getDefaultLayout(orientation, presetName) {
    const ori = orientation === 'portrait' ? 'portrait' : 'landscape';
    const preset = presetName || 'default';
    if (preset === 'lefthand') {
      const base = PRESETS[ori].default;
      const mirrored = {};
      CONTROL_DEFS.forEach((def) => {
        const pt = base[def.key];
        mirrored[def.key] = { x: Math.round((100 - pt.x) * 10) / 10, y: pt.y, s: pt.s };
      });
      return mirrored;
    }
    const chosen = PRESETS[ori][preset] || PRESETS[ori].default;
    return cloneLayout(chosen);
  }

  function getEffectiveLayout(orientation) {
    const ori = orientation === 'portrait' ? 'portrait' : getOrientation();
    const base = getDefaultLayout(ori, 'default');
    const saved = XLY.Save && XLY.Save.getTouchLayoutRaw ? XLY.Save.getTouchLayoutRaw(ori) : { layout: null, opacity: 0.85 };
    if (saved.layout) {
      CONTROL_DEFS.forEach((def) => {
        const ov = saved.layout[def.key];
        if (ov && Number.isFinite(ov.x) && Number.isFinite(ov.y)) {
          base[def.key] = {
            x: clamp(ov.x, 4, 96),
            y: clamp(ov.y, 6, 94),
            s: Number.isFinite(ov.s) ? clamp(ov.s, 0.7, 1.45) : 1
          };
        }
      });
    }
    return { layout: base, opacity: saved.opacity };
  }

  function applyTouchLayout(overrideLayout, overrideOpacity) {
    if (typeof document === 'undefined') return;
    const container = elControls || document.getElementById('touch-controls');
    if (!container) return;
    const eff = overrideLayout
      ? { layout: overrideLayout, opacity: overrideOpacity === undefined ? draftOpacity : overrideOpacity }
      : getEffectiveLayout(getOrientation());
    const op = clamp(Number.isFinite(eff.opacity) ? eff.opacity : 0.85, 0.3, 1.0);
    container.style.setProperty('--touch-opacity', String(op));
    CONTROL_DEFS.forEach((def) => {
      const el = document.getElementById(def.id);
      const pt = eff.layout[def.key];
      if (!el || !pt) return;
      el.style.left = `${pt.x}%`;
      el.style.top = `${pt.y}%`;
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.setProperty('--ctrl-scale', String(pt.s || 1));
    });
  }

  function isDesktopElectron() {
    const nav = global.navigator;
    const ua = (nav && nav.userAgent) ? String(nav.userAgent) : '';
    if (/electron/i.test(ua) || global.__XLY_DESKTOP__) return true;
    try {
      const loc = global.location;
      if (loc && typeof loc.search === 'string' && /(?:[?&])desktop=1(?:&|$)/.test(loc.search)) {
        return true;
      }
    } catch (_) {
      // Ignore location access issues
    }
    return false;
  }

  function isMobileDevice() {
    const nav = global.navigator;
    const ua = (nav && nav.userAgent) ? String(nav.userAgent) : '';
    if (global.Capacitor && typeof global.Capacitor.isNativePlatform === 'function') {
      try {
        if (global.Capacitor.isNativePlatform()) return true;
      } catch (_) {
        // Ignore Capacitor probe errors
      }
    }
    if (/android|iphone|ipad|ipod|mobile|harmonyos|webos|blackberry|iemobile|opera mini/i.test(ua)) {
      return true;
    }
    // iPadOS Safari reports MacIntel with multi-touch
    if (nav && nav.platform === 'MacIntel' && nav.maxTouchPoints > 1) {
      return true;
    }
    return false;
  }

  function detectTouchDevice() {
    // Desktop Electron app (.exe) always defaults to PC keyboard + mouse controls
    if (isDesktopElectron()) return false;
    if (seenTouch) return true;
    if (isMobileDevice()) return true;

    const nav = global.navigator;
    const ua = (nav && nav.userAgent) ? String(nav.userAgent) : '';
    const isDesktopOs = /windows nt|win32|win64|macintosh|mac os x|x11|cros/i.test(ua);

    if (typeof global.matchMedia === 'function') {
      try {
        const fineHover = global.matchMedia('(pointer: fine)').matches && global.matchMedia('(hover: hover)').matches;
        if (fineHover) return false;
        if (global.matchMedia('(pointer: coarse)').matches) return true;
      } catch (_) {
        // Ignore matchMedia errors
      }
    }

    // Windows/macOS touchscreen laptops should default to PC keyboard controls rather than mobile overlay
    if (isDesktopOs) return false;
    if (nav && nav.maxTouchPoints > 0) return true;
    return false;
  }

  function applyTouchMode(state, modeSetting) {
    const mode = modeSetting || (XLY.Save && XLY.Save.data.settings.touchMode) || 'auto';
    const enable = mode === 'on' ? true : (mode === 'off' ? false : detectTouchDevice());
    if (state) state.isTouchMode = enable;
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('touch-mode', enable);
    }
    applyTouchLayout();
    return enable;
  }

  function resetStickVisual(base, knob) {
    if (base) {
      base.style.left = '';
      base.style.top = '';
      base.classList.remove('active');
    }
    if (knob) {
      knob.style.transform = 'translate(-50%, -50%)';
    }
  }

  function resetInputs(state) {
    movePtrId = null;
    aimPtrId = null;
    if (state && state.input) {
      state.input.moveX = 0;
      state.input.moveY = 0;
      state.input.touchFiring = false;
      state.input.manualAim = false;
    }
    resetStickVisual(elMoveBase, elMoveKnob);
    resetStickVisual(elAimBase, elAimKnob);
  }

  function getCombinedMoveVec(state) {
    const inp = (state && state.input) || {};
    let mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0) + (Number(inp.moveX) || 0);
    let my = (inp.down ? 1 : 0) - (inp.up ? 1 : 0) + (Number(inp.moveY) || 0);
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    return { x: mx, y: my };
  }

  function getElementScale(el) {
    if (!el || !el.offsetWidth) return { x: 1, y: 1 };
    const rect = el.getBoundingClientRect();
    return {
      x: rect.width > 0 ? rect.width / el.offsetWidth : 1,
      y: rect.height > 0 ? rect.height / el.offsetHeight : 1
    };
  }

  function positionFloatingBase(zone, base, clientX, clientY) {
    if (!zone || !base) return { x: clientX, y: clientY };
    const rect = zone.getBoundingClientRect();
    const scaleX = zone.offsetWidth > 0 ? rect.width / zone.offsetWidth : 1;
    const scaleY = zone.offsetHeight > 0 ? rect.height / zone.offsetHeight : 1;
    const localW = zone.offsetWidth || rect.width;
    const localH = zone.offsetHeight || rect.height;
    const pad = 44;
    const lx = clamp((clientX - rect.left) / scaleX, pad, Math.max(pad, localW - pad));
    const ly = clamp((clientY - rect.top) / scaleY, pad, Math.max(pad, localH - pad));
    base.style.left = `${lx}px`;
    base.style.top = `${ly}px`;
    base.classList.add('active');
    return { x: rect.left + lx * scaleX, y: rect.top + ly * scaleY };
  }

  function updateMoveStick(state, clientX, clientY) {
    const scale = getElementScale(elMoveZone).x || 1;
    const maxR = STICK_MAX_R * scale;
    const dx = clientX - moveOrigin.x;
    const dy = clientY - moveOrigin.y;
    const d = Math.hypot(dx, dy);
    const clampedD = Math.min(maxR, d);
    const ang = d > 0.001 ? Math.atan2(dy, dx) : 0;
    const ox = Math.cos(ang) * clampedD / scale;
    const oy = Math.sin(ang) * clampedD / scale;

    if (elMoveKnob) {
      elMoveKnob.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;
    }

    const norm = clampedD / maxR;
    if (norm < MOVE_DEADZONE) {
      state.input.moveX = 0;
      state.input.moveY = 0;
    } else {
      const scaled = (norm - MOVE_DEADZONE) / (1 - MOVE_DEADZONE);
      state.input.moveX = Math.cos(ang) * scaled;
      state.input.moveY = Math.sin(ang) * scaled;
    }
  }

  function updateAimStick(state, clientX, clientY) {
    const scale = getElementScale(elAimZone).x || 1;
    const maxR = STICK_MAX_R * scale;
    const dx = clientX - aimOrigin.x;
    const dy = clientY - aimOrigin.y;
    const d = Math.hypot(dx, dy);
    const clampedD = Math.min(maxR, d);
    const ang = d > 0.001 ? Math.atan2(dy, dx) : 0;
    const ox = Math.cos(ang) * clampedD / scale;
    const oy = Math.sin(ang) * clampedD / scale;

    if (elAimKnob) {
      elAimKnob.style.transform = `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;
    }

    const norm = clampedD / maxR;
    if (norm >= AIM_DEADZONE && state.player) {
      state.input.manualAim = true;
      state.player.aimAngle = ang;
    } else {
      state.input.manualAim = false;
    }
  }

  function syncEditorUi() {
    if (typeof document === 'undefined' || !draftLayout) return;
    CONTROL_DEFS.forEach((def) => {
      const el = document.getElementById(def.id);
      if (el) el.classList.toggle('layout-selected', def.key === selectedKey);
    });
    const def = CONTROL_DEFS.find((d) => d.key === selectedKey) || CONTROL_DEFS[0];
    const pt = draftLayout[def.key];
    const oriLabel = editOrientation === 'portrait' ? '竖屏' : '横屏';
    if (elEditorSelected && pt) {
      elEditorSelected.textContent = `${oriLabel} · ${def.label} (${Math.round(pt.x)}%, ${Math.round(pt.y)}%)`;
    }
    if (elScaleSlider && pt) elScaleSlider.value = String(Math.round((pt.s || 1) * 100));
    if (elScaleVal && pt) elScaleVal.textContent = `${(pt.s || 1).toFixed(2)}×`;
    if (elOpacitySlider) elOpacitySlider.value = String(Math.round(draftOpacity * 100));
    if (elOpacityVal) elOpacityVal.textContent = `${Math.round(draftOpacity * 100)}%`;
  }

  function enterLayoutEditor(state, onDone) {
    if (typeof document === 'undefined') return false;
    resetInputs(state);
    isEditingLayout = true;
    onEditFinish = typeof onDone === 'function' ? onDone : null;
    editOrientation = getOrientation();
    const eff = getEffectiveLayout(editOrientation);
    draftLayout = cloneLayout(eff.layout);
    draftOpacity = eff.opacity;
    selectedKey = 'move';
    dragPtrId = null;

    if (document.body) document.body.classList.add('layout-editing');
    const hud = document.getElementById('hud');
    if (hud) hud.classList.remove('hidden');
    if (elEditorBar) {
      elEditorBar.classList.remove('hidden');
      elEditorBar.classList.remove('dock-bottom');
    }
    applyTouchLayout(draftLayout, draftOpacity);
    syncEditorUi();
    return true;
  }

  function exitLayoutEditor(save) {
    if (!isEditingLayout) return false;
    if (save && draftLayout && XLY.Save && XLY.Save.setTouchLayout) {
      XLY.Save.setTouchLayout(editOrientation, draftLayout, draftOpacity);
    }
    isEditingLayout = false;
    dragPtrId = null;
    if (typeof document !== 'undefined') {
      CONTROL_DEFS.forEach((def) => {
        const el = document.getElementById(def.id);
        if (el) el.classList.remove('layout-selected');
      });
      if (document.body) document.body.classList.remove('layout-editing');
    }
    if (elEditorBar) elEditorBar.classList.add('hidden');
    applyTouchLayout();
    const cb = onEditFinish;
    onEditFinish = null;
    if (cb) cb(Boolean(save));
    return true;
  }

  function bindActionBtn(el, handler) {
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      if (isEditingLayout) return;
      e.preventDefault();
      e.stopPropagation();
      if (XLY.Audio) XLY.Audio.unlock();
      handler(e);
    });
  }

  function bindDragHandlers(def) {
    const el = document.getElementById(def.id);
    if (!el) return;
    el.addEventListener('pointerdown', (e) => {
      if (!isEditingLayout) return;
      e.preventDefault();
      e.stopPropagation();
      selectedKey = def.key;
      dragPtrId = e.pointerId;
      if (el.setPointerCapture) {
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
      }
      const container = elControls || document.getElementById('touch-controls');
      if (container && draftLayout && draftLayout[def.key]) {
        const rect = container.getBoundingClientRect();
        const cx = rect.left + (draftLayout[def.key].x / 100) * rect.width;
        const cy = rect.top + (draftLayout[def.key].y / 100) * rect.height;
        dragOffset = { x: e.clientX - cx, y: e.clientY - cy };
      } else {
        dragOffset = { x: 0, y: 0 };
      }
      syncEditorUi();
    });
    el.addEventListener('pointermove', (e) => {
      if (!isEditingLayout || e.pointerId !== dragPtrId || !draftLayout) return;
      e.preventDefault();
      e.stopPropagation();
      const container = elControls || document.getElementById('touch-controls');
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = clamp(((e.clientX - dragOffset.x - rect.left) / rect.width) * 100, 4, 96);
      const ny = clamp(((e.clientY - dragOffset.y - rect.top) / rect.height) * 100, 6, 94);
      draftLayout[def.key].x = Math.round(nx * 10) / 10;
      draftLayout[def.key].y = Math.round(ny * 10) / 10;
      applyTouchLayout(draftLayout, draftOpacity);
      syncEditorUi();
    });
    const endDrag = (e) => {
      if (e.pointerId === dragPtrId) dragPtrId = null;
    };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
    el.addEventListener('lostpointercapture', endDrag);
  }

  function init(state) {
    if (typeof document === 'undefined') return;

    elControls = document.getElementById('touch-controls');
    elMoveZone = document.getElementById('touch-move-zone');
    elMoveBase = document.getElementById('joy-move-base');
    elMoveKnob = document.getElementById('joy-move-knob');
    elAimZone = document.getElementById('touch-aim-zone');
    elAimBase = document.getElementById('joy-aim-base');
    elAimKnob = document.getElementById('joy-aim-knob');

    elBtnDodge = document.getElementById('touch-btn-dodge');
    elBtnSlash = document.getElementById('touch-btn-slash');
    elBtnSecret = document.getElementById('touch-btn-secret');
    elBtnOverdrive = document.getElementById('touch-btn-overdrive');
    elBtnBomb = document.getElementById('touch-btn-bomb');
    elBombCount = document.getElementById('touch-bomb-count');
    elBtnSwap = document.getElementById('touch-btn-swap');
    elBtnInteract = document.getElementById('touch-btn-interact');

    elEditorBar = document.getElementById('layout-editor-bar');
    elEditorSelected = document.getElementById('layout-selected-info');
    elScaleSlider = document.getElementById('layout-scale-slider');
    elScaleVal = document.getElementById('layout-scale-val');
    elOpacitySlider = document.getElementById('layout-opacity-slider');
    elOpacityVal = document.getElementById('layout-opacity-val');

    applyTouchMode(state, XLY.Save.data.settings.touchMode);

    if (bound) return;
    bound = true;

    // Dynamically switch between touch and PC keyboard/mouse on hybrid devices in 'auto' mode
    if (typeof global.addEventListener === 'function') {
      global.addEventListener('touchstart', () => {
        if (isDesktopElectron()) return;
        if (!seenTouch) {
          seenTouch = true;
          if ((XLY.Save.data.settings.touchMode || 'auto') === 'auto') {
            applyTouchMode(state, 'auto');
          }
        }
      }, { passive: true });

      global.addEventListener('keydown', (e) => {
        if (!seenTouch || isMobileDevice()) return;
        if ((XLY.Save.data.settings.touchMode || 'auto') !== 'auto') return;
        const code = (e && e.code) || '';
        if (/^(Key[WASDEQRFP]|Arrow|Space|Digit[123]|Shift)/.test(code)) {
          seenTouch = false;
          applyTouchMode(state, 'auto');
        }
      });

      global.addEventListener('pointerdown', (e) => {
        if (!seenTouch || isMobileDevice()) return;
        if (e && e.pointerType === 'mouse' && (XLY.Save.data.settings.touchMode || 'auto') === 'auto') {
          seenTouch = false;
          applyTouchMode(state, 'auto');
        }
      }, { passive: true });

      const onResize = () => {
        if (!isEditingLayout) {
          applyTouchLayout();
        }
      };
      global.addEventListener('resize', onResize);
      global.addEventListener('orientationchange', onResize);
    }

    // Bind drag listeners for layout editor on all 9 controls
    CONTROL_DEFS.forEach((def) => bindDragHandlers(def));

    // Left movement joystick (floating origin inside zone)
    if (elMoveZone) {
      elMoveZone.addEventListener('pointerdown', (e) => {
        if (isEditingLayout) return;
        if ((state.mode !== 'playing' && state.mode !== 'hub') || movePtrId !== null) return;
        e.preventDefault();
        if (XLY.Audio) XLY.Audio.unlock();
        movePtrId = e.pointerId;
        if (elMoveZone.setPointerCapture) {
          try { elMoveZone.setPointerCapture(e.pointerId); } catch (_) {}
        }
        moveOrigin = positionFloatingBase(elMoveZone, elMoveBase, e.clientX, e.clientY);
        updateMoveStick(state, e.clientX, e.clientY);
      });
      elMoveZone.addEventListener('pointermove', (e) => {
        if (isEditingLayout || e.pointerId !== movePtrId) return;
        e.preventDefault();
        updateMoveStick(state, e.clientX, e.clientY);
      });
      const endMove = (e) => {
        if (e.pointerId !== movePtrId) return;
        movePtrId = null;
        state.input.moveX = 0;
        state.input.moveY = 0;
        resetStickVisual(elMoveBase, elMoveKnob);
      };
      elMoveZone.addEventListener('pointerup', endMove);
      elMoveZone.addEventListener('pointercancel', endMove);
      elMoveZone.addEventListener('lostpointercapture', endMove);
    }

    // Right aim & fire joystick
    if (elAimZone) {
      elAimZone.addEventListener('pointerdown', (e) => {
        if (isEditingLayout) return;
        if ((state.mode !== 'playing' && state.mode !== 'hub') || aimPtrId !== null) return;
        e.preventDefault();
        if (XLY.Audio) XLY.Audio.unlock();
        aimPtrId = e.pointerId;
        if (elAimZone.setPointerCapture) {
          try { elAimZone.setPointerCapture(e.pointerId); } catch (_) {}
        }
        const rect = elAimZone.getBoundingClientRect();
        aimOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        if (elAimBase) elAimBase.classList.add('active');
        state.input.touchFiring = true;
        state.input.manualAim = false;
        updateAimStick(state, e.clientX, e.clientY);
      });
      elAimZone.addEventListener('pointermove', (e) => {
        if (isEditingLayout || e.pointerId !== aimPtrId) return;
        e.preventDefault();
        updateAimStick(state, e.clientX, e.clientY);
      });
      const endAim = (e) => {
        if (e.pointerId !== aimPtrId) return;
        aimPtrId = null;
        state.input.touchFiring = false;
        state.input.manualAim = false;
        resetStickVisual(elAimBase, elAimKnob);
      };
      elAimZone.addEventListener('pointerup', endAim);
      elAimZone.addEventListener('pointercancel', endAim);
      elAimZone.addEventListener('lostpointercapture', endAim);
    }

    // Action buttons
    bindActionBtn(elBtnDodge, () => {
      if (state.mode !== 'playing' && state.mode !== 'hub') return;
      const mv = getCombinedMoveVec(state);
      XLY.Combat.triggerDodge(state, mv.x, mv.y);
    });
    bindActionBtn(elBtnSlash, () => {
      if (state.mode !== 'playing' && state.mode !== 'hub') return;
      XLY.Combat.triggerSlash(state);
    });
    bindActionBtn(elBtnSecret, () => {
      if (state.mode !== 'playing' && state.mode !== 'hub') return;
      if (XLY.Combat.triggerSecretSkill) XLY.Combat.triggerSecretSkill(state);
    });
    bindActionBtn(elBtnOverdrive, () => {
      if (state.mode !== 'playing' && state.mode !== 'hub') return;
      XLY.Combat.triggerOverdrive(state);
    });
    bindActionBtn(elBtnBomb, () => {
      if (state.mode !== 'playing' && state.mode !== 'hub') return;
      XLY.Combat.triggerBomb(state);
    });
    bindActionBtn(elBtnSwap, () => {
      if ((state.mode !== 'playing' && state.mode !== 'hub') || !state.player || state.player.weapons.length < 2) return;
      XLY.Combat.switchWeapon(state);
    });
    if (elBtnInteract) {
      elBtnInteract.addEventListener('pointerdown', (e) => {
        if (isEditingLayout) return;
        e.preventDefault();
        e.stopPropagation();
        if (XLY.Audio) XLY.Audio.unlock();
        elBtnInteract.classList.add('pressed');
      });
      elBtnInteract.addEventListener('pointerup', (e) => {
        if (isEditingLayout) return;
        e.preventDefault();
        e.stopPropagation();
        elBtnInteract.classList.remove('pressed');
        if (state.mode !== 'playing' && state.mode !== 'hub') return;
        global.setTimeout(() => {
          if (!isEditingLayout && (state.mode === 'playing' || state.mode === 'hub')) {
            XLY.Combat.interactNearest(state);
          }
        }, 0);
      });
      elBtnInteract.addEventListener('pointercancel', () => {
        elBtnInteract.classList.remove('pressed');
      });
      elBtnInteract.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
    }

    // Layout editor toolbar controls
    if (elScaleSlider) {
      elScaleSlider.addEventListener('input', () => {
        if (!isEditingLayout || !draftLayout || !draftLayout[selectedKey]) return;
        draftLayout[selectedKey].s = clamp(Number(elScaleSlider.value) / 100, 0.7, 1.45);
        applyTouchLayout(draftLayout, draftOpacity);
        syncEditorUi();
      });
    }
    if (elOpacitySlider) {
      elOpacitySlider.addEventListener('input', () => {
        if (!isEditingLayout) return;
        draftOpacity = clamp(Number(elOpacitySlider.value) / 100, 0.3, 1.0);
        applyTouchLayout(draftLayout, draftOpacity);
        syncEditorUi();
      });
    }
    document.querySelectorAll('.layout-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isEditingLayout) return;
        if (XLY.Audio) XLY.Audio.playUiClick();
        draftLayout = getDefaultLayout(editOrientation, btn.dataset.preset);
        applyTouchLayout(draftLayout, draftOpacity);
        syncEditorUi();
      });
    });
    const flipBtn = document.getElementById('btn-layout-flip');
    if (flipBtn && elEditorBar) {
      flipBtn.addEventListener('click', () => {
        if (XLY.Audio) XLY.Audio.playUiClick();
        elEditorBar.classList.toggle('dock-bottom');
      });
    }
    const resetBtn = document.getElementById('btn-layout-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (!isEditingLayout) return;
        if (XLY.Audio) XLY.Audio.playUiClick();
        draftLayout = getDefaultLayout(editOrientation, 'default');
        draftOpacity = 0.85;
        applyTouchLayout(draftLayout, draftOpacity);
        syncEditorUi();
      });
    }
    const doneBtn = document.getElementById('btn-layout-done');
    if (doneBtn) {
      doneBtn.addEventListener('click', () => {
        if (XLY.Audio) XLY.Audio.playBuy();
        exitLayoutEditor(true);
      });
    }
    const cancelBtn = document.getElementById('btn-layout-cancel');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        if (XLY.Audio) XLY.Audio.playUiClick();
        exitLayoutEditor(false);
      });
    }
  }

  function setBtnCd(el, ratio, ready, disabled) {
    if (!el) return;
    const overlay = el.querySelector('.skill-cd-overlay');
    if (overlay) {
      overlay.style.height = `${Math.round(clamp(ratio, 0, 1) * 100)}%`;
    }
    el.classList.toggle('ready', Boolean(ready));
    el.classList.toggle('disabled', Boolean(disabled));
  }

  function syncButtons(state) {
    const p = state && state.player;
    if (!p || !state.isTouchMode || isEditingLayout) return;

    setBtnCd(elBtnDodge, p.dodgeCd / p.stats.dodgeCd, p.dodgeCd <= 0, p.dodgeCd > 0);
    const pSk = XLY.SKILLS && XLY.SKILLS[p.primarySkillId || 'dragon_slash'];
    if (elBtnSlash && pSk) {
      const ic = elBtnSlash.querySelector('.tbtn-icon');
      const lb = elBtnSlash.querySelector('.tbtn-label');
      if (ic) ic.textContent = pSk.icon;
      if (lb) lb.textContent = pSk.name;
    }
    setBtnCd(elBtnSlash, p.slashCd / (p.slashMaxCd || 0.72), p.slashCd <= 0, p.slashCd > 0);
    if (elBtnSecret) {
      const sSk = p.secretSkillId && XLY.SKILLS ? XLY.SKILLS[p.secretSkillId] : null;
      elBtnSecret.classList.toggle('hidden', !sSk);
      if (sSk) {
        const ic = elBtnSecret.querySelector('.tbtn-icon');
        const lb = elBtnSecret.querySelector('.tbtn-label');
        if (ic) ic.textContent = sSk.icon;
        if (lb) lb.textContent = sSk.name;
        setBtnCd(elBtnSecret, (p.secretCd || 0) / (p.secretMaxCd || 9.0), (p.secretCd || 0) <= 0, (p.secretCd || 0) > 0);
      }
    }
    setBtnCd(elBtnOverdrive, p.overdriveTimer > 0 ? 0 : 1 - p.entropy / 100, p.entropy >= 100, p.entropy < 100 && p.overdriveTimer <= 0);
    setBtnCd(elBtnBomb, p.bombs > 0 ? 0 : 1, p.bombs > 0, p.bombs <= 0);

    if (elBombCount) elBombCount.textContent = String(p.bombs);

    if (elBtnSwap) {
      const nextIdx = p.weapons.length > 1 ? (p.activeWeaponIdx + 1) % p.weapons.length : p.activeWeaponIdx;
      const w = p.weapons[nextIdx];
      const iconEl = elBtnSwap.querySelector('.tbtn-icon');
      if (iconEl && w) iconEl.textContent = w.icon;
      elBtnSwap.classList.toggle('disabled', p.weapons.length < 2);
    }

    if (elBtnInteract) {
      const activityOn = Boolean(XLY.Hub && XLY.Hub.isActivityActive && XLY.Hub.isActivityActive(state));
      if (activityOn) {
        elBtnInteract.classList.remove('hidden');
        elBtnInteract.classList.add('ready');
        const lbl = elBtnInteract.querySelector('.tbtn-label');
        if (lbl) {
          if (state.fishing) {
            lbl.textContent = state.fishing.phase === 'bite' ? '咬钩!' : (state.fishing.phase === 'reeling' ? '提竿!' : '收线');
          } else if (state.cooking) {
            lbl.textContent = state.cooking.phase === 'simmer_flip' ? '翻炒!' : '出锅';
          }
        }
      } else {
        elBtnInteract.classList.remove('ready');
        const nearest = XLY.Combat.findNearestInteractable(state);
        if (nearest) {
          elBtnInteract.classList.remove('hidden');
          const lbl = elBtnInteract.querySelector('.tbtn-label');
          if (lbl) {
            if (nearest.kind === 'portal') {
              lbl.textContent = nearest.obj.isBossVictory ? '结算' : '传送';
            } else if (nearest.kind === 'survivor') {
              lbl.textContent = '对话';
            } else if (nearest.kind === 'prop') {
              lbl.textContent = nearest.obj.type === 'locked_chest'
                ? '开锁'
                : (nearest.obj.type === 'warp_beacon' ? '折跃' : '触发');
            } else {
              lbl.textContent = nearest.obj.price ? '购买' : (nearest.obj.npcType === 'fish_spot' ? '抛竿' : (nearest.obj.npcType === 'cauldron' ? '开火' : (nearest.obj.npcType === 'citadel_plot' ? '建造' : '拾取')));
            }
          }
        } else {
          elBtnInteract.classList.add('hidden');
        }
      }
    }
  }

  function toggleFullscreen() {
    if (typeof document === 'undefined') return;
    try {
      const root = document.documentElement;
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
        else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      }
    } catch (_) {
      // Ignore unsupported fullscreen APIs
    }
  }

  XLY.Touch = {
    CONTROL_DEFS,
    PRESET_NAMES,
    getOrientation,
    getDefaultLayout,
    getEffectiveLayout,
    applyTouchLayout,
    enterLayoutEditor,
    exitLayoutEditor,
    isEditing: () => isEditingLayout,
    detectTouchDevice,
    applyTouchMode,
    init,
    syncButtons,
    resetInputs,
    toggleFullscreen
  };
})(globalThis);
