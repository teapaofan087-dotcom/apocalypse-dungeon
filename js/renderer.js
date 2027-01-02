(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});
  const C = XLY.CONST;

  const ambientParticles = Array.from({ length: 34 }, () => ({
    x: Math.random() * C.CANVAS_W,
    y: Math.random() * C.CANVAS_H,
    r: 1.5 + Math.random() * 2.5,
    vx: (Math.random() - 0.5) * 18,
    vy: -8 - Math.random() * 18,
    phase: Math.random() * Math.PI * 2
  }));

  // ==================== Lighting & Glow Caches ====================
  const LIGHT_SCALE = 0.25;
  const LIGHT_W = Math.round(C.CANVAS_W * LIGHT_SCALE); // 272
  const LIGHT_H = Math.round(C.CANVAS_H * LIGHT_SCALE); // 176
  const MAX_GLOW_CACHE = 48;
  const glowCache = new Map();
  let lightCanvas = null;
  let lightCtx = null;

  function releaseCanvas(cv) {
    if (!cv) return;
    try { cv.width = 0; cv.height = 0; } catch (_) {}
  }

  function clearCaches() {
    for (const cv of glowCache.values()) releaseCanvas(cv);
    glowCache.clear();
    releaseCanvas(lightCanvas);
    lightCanvas = null;
    lightCtx = null;
  }

  function getPerfStats() {
    return {
      glowCacheSize: glowCache.size,
      lightMapReady: Boolean(lightCanvas && lightCtx),
      lightMapSize: [LIGHT_W, LIGHT_H]
    };
  }

  function hexOrCssWithAlpha(color, alphaHex) {
    const c = String(color || '#fde047').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(c)) return `${c}${alphaHex}`;
    if (/^#[0-9a-fA-F]{3}$/.test(c)) {
      return `#${c[1]}${c[1]}${c[2]}${c[2]}${c[3]}${c[3]}${alphaHex}`;
    }
    if (/^#[0-9a-fA-F]{8}$/.test(c)) return `${c.slice(0, 7)}${alphaHex}`;
    const rgb = c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (rgb) {
      const a = (parseInt(alphaHex, 16) / 255).toFixed(3);
      return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${a})`;
    }
    return `rgba(253, 224, 71, ${(parseInt(alphaHex, 16) / 255).toFixed(3)})`;
  }

  function getGlowSprite(color) {
    if (typeof document === 'undefined') return null;
    const key = String(color || '#fde047').trim() || '#fde047';
    const cached = glowCache.get(key);
    if (cached) return cached;
    if (glowCache.size >= MAX_GLOW_CACHE) {
      const oldestKey = glowCache.keys().next().value;
      releaseCanvas(glowCache.get(oldestKey));
      glowCache.delete(oldestKey);
    }
    const cv = document.createElement('canvas');
    if (!cv || typeof cv.getContext !== 'function') return null;
    cv.width = 64;
    cv.height = 64;
    const gctx = cv.getContext('2d');
    if (gctx) {
      try {
        const g = gctx.createRadialGradient(32, 32, 1, 32, 32, 31);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.28, key);
        g.addColorStop(0.68, hexOrCssWithAlpha(key, '44'));
        g.addColorStop(1, 'rgba(0,0,0,0)');
        gctx.fillStyle = g;
        gctx.fillRect(0, 0, 64, 64);
      } catch (_) {
        const g = gctx.createRadialGradient(32, 32, 1, 32, 32, 31);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.3, '#fde047');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        gctx.fillStyle = g;
        gctx.fillRect(0, 0, 64, 64);
      }
    }
    glowCache.set(key, cv);
    return cv;
  }

  function drawGlow(ctx, x, y, radius, color, alpha) {
    if (!ctx || radius <= 1) return;
    const a = alpha === undefined ? 1 : Math.max(0, Math.min(1, alpha));
    if (a <= 0.01) return;
    const sp = getGlowSprite(color);
    ctx.save();
    ctx.globalAlpha = a;
    if (sp && ctx.drawImage) {
      ctx.drawImage(sp, x - radius, y - radius, radius * 2, radius * 2);
    } else if (ctx.createRadialGradient) {
      const g = ctx.createRadialGradient(x, y, 1, x, y, radius);
      g.addColorStop(0, color || '#fde047');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function ensureLightMap() {
    if (typeof document === 'undefined') return null;
    if (!lightCanvas) {
      const cv = document.createElement('canvas');
      if (!cv || typeof cv.getContext !== 'function') return null;
      cv.width = LIGHT_W;
      cv.height = LIGHT_H;
      lightCanvas = cv;
      lightCtx = lightCanvas.getContext('2d');
    }
    return lightCtx ? { canvas: lightCanvas, ctx: lightCtx } : null;
  }

  function getAmbientLightColor(room, biomeId, mutator) {
    if (mutator === 'darkness') return '#1c2030';
    if (mutator === 'blood_moon') return '#5c2d3d';
    if (room.type === 'hub') return '#8b7968';
    if (room.type === 'hub_kitchen') return '#947864';
    if (room.type === 'hub_fishing') return '#4b6e87';
    if (room.type === 'hub_citadel') return '#7f7880';
    if (room.type === 'boss') return '#543c4c';
    if (room.type === 'endless_arena') return '#5d5370';
    if (biomeId === 'cryo') return '#5c758a';
    if (biomeId === 'cyber') return '#4d5d7a';
    if (biomeId === 'fungal') return '#476866';
    if (biomeId === 'foundry' || biomeId === 'core') return '#6e4d42';
    if (biomeId === 'sanctum' || biomeId === 'astral' || biomeId === 'singularity') return '#554c73';
    return '#605868';
  }

  function collectRoomLights(state, room, biome, time) {
    const lights = [];
    const p = state.player;
    const ts = C.TILE_SIZE;
    const torchCol = (biome && biome.palette && biome.palette.torchColor) || '#fbbf24';

    // 1) Hero lantern aura + gunshot muzzle flash light boost
    if (p) {
      const pt = p.powerTier || 0;
      const mf = p.muzzleFlash > 0 ? p.muzzleFlash * 10 : 0;
      const heroR = 168 + pt * 18 + (p.overdriveTimer > 0 ? 55 : 0) + mf * 48;
      lights.push({ x: p.x, y: p.y - 6, r: heroR, color: mf > 0.1 ? (p.muzzleColor || '#fde047') : (p.overdriveTimer > 0 ? '#fbbf24' : '#e0f2fe'), a: 0.72 + (mf > 0.1 ? 0.25 : 0) });
    }

    // 2) 8 flickering perimeter wall torches
    const torches = [
      [ts * 4 + 32, 34], [ts * 12 + 32, 34],
      [ts * 4 + 32, C.CANVAS_H - 34], [ts * 12 + 32, C.CANVAS_H - 34],
      [34, ts * 2 + 32], [34, ts * 8 + 32],
      [C.CANVAS_W - 34, ts * 2 + 32], [C.CANVAS_W - 34, ts * 8 + 32]
    ];
    for (let i = 0; i < torches.length; i++) {
      const flick = 0.9 + 0.1 * Math.sin(time * 8.5 + i * 2.1) + 0.04 * Math.sin(time * 19 + i);
      lights.push({ x: torches[i][0], y: torches[i][1], r: 165 * flick, color: torchCol, a: 0.52 });
    }

    // 3) Zone-specific landmark lights
    if (room.type === 'hub') {
      const fl = 0.92 + 0.08 * Math.sin(time * 10.5);
      lights.push({ x: C.CENTER_X, y: C.CENTER_Y + 18, r: 245 * fl, color: '#fb923c', a: 0.85 });
    } else if (room.type === 'hub_kitchen') {
      const fl = 0.9 + 0.1 * Math.sin(time * 12);
      lights.push({ x: 544, y: 348, r: 270 * fl, color: '#fb923c', a: 0.9 });
      lights.push({ x: 842, y: 348, r: 160, color: '#fde68a', a: 0.55 });
    } else if (room.type === 'hub_fishing') {
      lights.push({ x: 294, y: 540, r: 195, color: '#c084fc', a: 0.72 });
      [160, 352, 544].forEach((py, i) => {
        lights.push({ x: 424, y: py, r: 145, color: i === 2 ? '#c084fc' : '#fde047', a: 0.62 });
      });
      if (state.fishing && state.fishing.bobX !== undefined) {
        lights.push({ x: state.fishing.bobX, y: state.fishing.bobY, r: 115, color: '#67e8f9', a: 0.75 });
      }
    } else if (room.type === 'hub_citadel') {
      lights.push({ x: 544, y: 108, r: 195, color: '#c084fc', a: 0.72 });
    }

    // 4) Pedestals, Portals, Boss & Combat lights (capped for 60fps)
    for (const ped of (room.pedestals || [])) {
      if (ped.taken) continue;
      if (ped.npcType === 'gate' || ped.npcType === 'continue_gate' || ped.npcType === 'ritual_altar' || ped.npcType === 'hub_event' || ped.kind === 'relic' || ped.kind === 'weapon' || ped.built) {
        lights.push({ x: ped.x, y: ped.y - 6, r: ped.npcType === 'gate' || ped.npcType === 'hub_event' ? 175 : 115, color: ped.color || '#fbbf24', a: ped.npcType === 'hub_event' ? 0.68 : 0.45 });
      }
    }
    if (room.portal && room.portal.active) {
      lights.push({ x: room.portal.x, y: room.portal.y, r: 190, color: room.portal.isBossVictory ? '#fbbf24' : '#38bdf8', a: 0.75 });
    }
    let propLights = 0;
    for (const pr of (room.props || [])) {
      if (pr.broken || propLights >= 6) continue;
      if (pr.type === 'brazier') {
        const fl = 0.9 + 0.1 * Math.sin(time * 10 + pr.x * 0.04);
        lights.push({ x: pr.x, y: pr.y - 4, r: 140 * fl, color: '#fb923c', a: 0.56 });
        propLights++;
      } else if (pr.type === 'crystal_cluster') {
        lights.push({ x: pr.x, y: pr.y - 4, r: 96, color: '#38bdf8', a: 0.42 });
        propLights++;
      }
    }
    for (const e of (room.enemies || [])) {
      if (e.isBoss && e.hp > 0) {
        lights.push({ x: e.x, y: e.y, r: e.phase === 2 ? 235 : 170, color: e.phase === 2 ? '#ef4444' : (e.accent || '#c084fc'), a: e.phase === 2 ? 0.68 : 0.48 });
      }
    }
    let dynCount = 0;
    for (const r of (state.rings || [])) {
      if (dynCount >= 10) break;
      lights.push({ x: r.x, y: r.y, r: Math.max(60, r.maxR * 1.1), color: r.color || '#fde047', a: Math.min(0.65, r.life * 2.2) });
      dynCount++;
    }
    for (const bm of (state.beams || [])) {
      if (dynCount >= 14) break;
      lights.push({ x: (bm.x1 + bm.x2) * 0.5, y: (bm.y1 + bm.y2) * 0.5, r: 150, color: bm.color || '#38bdf8', a: 0.55 });
      dynCount++;
    }
    for (const pk of (room.pickups || [])) {
      if (dynCount >= 22) break;
      if (pk.kind === 'xp_gem' || pk.kind === 'magnet' || pk.kind === 'nuke') {
        lights.push({ x: pk.x, y: pk.y, r: pk.kind === 'xp_gem' ? 56 : 92, color: pk.kind === 'magnet' ? '#38bdf8' : (pk.kind === 'nuke' ? '#fde047' : (pk.tier >= 3 ? '#fde047' : '#34d399')), a: 0.42 });
        dynCount++;
      }
    }
    return lights;
  }

  function renderShadowsAndAO(ctx, state, room, time) {
    const ts = C.TILE_SIZE;
    // Soft Wall-Edge Ambient Occlusion grounding all 4 inner walls
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(ts, ts, C.CANVAS_W - ts * 2, 14);
    ctx.fillRect(ts, C.CANVAS_H - ts - 10, C.CANVAS_W - ts * 2, 10);
    ctx.fillRect(ts, ts, 12, C.CANVAS_H - ts * 2);
    ctx.fillRect(C.CANVAS_W - ts - 12, ts, 12, C.CANVAS_H - ts * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.11)';
    ctx.fillRect(ts, ts + 14, C.CANVAS_W - ts * 2, 18);
    ctx.fillRect(ts, C.CANVAS_H - ts - 22, C.CANVAS_W - ts * 2, 12);

    // Dynamic directional cast shadows away from the dominant room light source
    const lx = room.type === 'hub' ? C.CENTER_X : (room.type === 'hub_kitchen' ? 544 : (room.type === 'hub_fishing' ? 320 : C.CENTER_X));
    const ly = room.type === 'hub' ? C.CENTER_Y + 18 : (room.type === 'hub_kitchen' ? 348 : (room.type === 'hub_fishing' ? 352 : 120));
    const drawCast = (ex, ey, rad) => {
      const dx = ex - lx;
      const dy = ey - ly;
      const len = Math.hypot(dx, dy) || 1;
      const lean = Math.min(14, len * 0.032);
      const sx = ex + (dx / len) * lean;
      const sy = ey + rad * 0.52 + (dy / len) * lean * 0.35;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
      ctx.beginPath();
      ctx.ellipse(sx, sy, rad * 1.15, rad * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    if (state.player) drawCast(state.player.x, state.player.y, 16);
    for (const e of (room.enemies || [])) {
      if (e.hp > 0 && !e.flying) drawCast(e.x, e.y, e.radius || 18);
    }
    if (Array.isArray(room.citadelSurvivors)) {
      for (const s of room.citadelSurvivors) drawCast(s.x, s.y, 10);
    }
    ctx.restore();
  }

  function renderDynamicLighting(ctx, state, room, biome, time, quality) {
    if (quality === 'standard') return;
    const lights = collectRoomLights(state, room, biome, time);
    const lm = ensureLightMap();
    if (!lm) {
      // Headless fallback path so tests exercise lighting cleanly
      ctx.save();
      ctx.globalAlpha = 0.08;
      for (let i = 0; i < Math.min(4, lights.length); i++) {
        drawGlow(ctx, lights[i].x, lights[i].y, lights[i].r * 0.5, lights[i].color, 0.25);
      }
      ctx.restore();
      return;
    }

    const lctx = lm.ctx;
    const amb = getAmbientLightColor(room, state.floor && state.floor.biomeId, state.floor && state.floor.mutator);
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = 1;
    lctx.fillStyle = amb;
    lctx.fillRect(0, 0, LIGHT_W, LIGHT_H);

    // Punch warm & colored dynamic point lights onto the quarter-res lightmap (capped on mobile GPUs)
    lctx.globalCompositeOperation = 'lighter';
    const maxLights = state && state.isTouchMode ? Math.min(10, lights.length) : lights.length;
    for (let i = 0; i < maxLights; i++) {
      const lt = lights[i];
      drawGlow(lctx, lt.x * LIGHT_SCALE, lt.y * LIGHT_SCALE, lt.r * LIGHT_SCALE, lt.color, lt.a);
    }

    // Multiply soft lightmap across the entire rendered frame
    if (!lm.canvas || lm.canvas.width <= 0 || lm.canvas.height <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = (state.floor && state.floor.mutator === 'darkness') ? 0.96 : (quality === 'ultra' ? 0.86 : 0.68);
    if (ctx.drawImage) ctx.drawImage(lm.canvas, 0, 0, C.CANVAS_W, C.CANVAS_H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  function renderBloomAndShafts(ctx, state, room, biome, time, quality) {
    if (quality === 'standard' || (state && state.isTouchMode)) return;
    const p = state.player;
    const isWarm = room.type === 'hub' || room.type === 'hub_kitchen' || room.type === 'hub_citadel';
    const shaftCol = room.type === 'hub_fishing'
      ? 'rgba(103, 232, 249, 0.055)'
      : (isWarm ? 'rgba(253, 224, 71, 0.05)' : (room.type === 'boss' ? 'rgba(244, 63, 94, 0.055)' : 'rgba(192, 132, 252, 0.045)'));

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Volumetric drifting diagonal God-rays
    if (quality === 'ultra') {
      const rayCount = 3;
      for (let i = 0; i < rayCount; i++) {
        const bx = 160 + i * 320 + Math.sin(time * 0.35 + i * 1.9) * 32;
        ctx.fillStyle = shaftCol;
        ctx.beginPath();
        ctx.moveTo(bx - 42, 0);
        ctx.lineTo(bx + 68, 0);
        ctx.lineTo(bx + 240, C.CANVAS_H);
        ctx.lineTo(bx + 100, C.CANVAS_H);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Additive emissive specular bloom on peak energy emitters
    if (room.type === 'hub') {
      drawGlow(ctx, C.CENTER_X, C.CENTER_Y + 18, 92 + Math.sin(time * 9) * 6, '#fb923c', 0.28);
    } else if (room.type === 'hub_kitchen') {
      drawGlow(ctx, 544, 348, 108 + Math.sin(time * 11) * 8, '#fb923c', 0.32);
    } else if (room.type === 'hub_fishing') {
      drawGlow(ctx, 294, 540, 88, '#c084fc', 0.26);
    }
    if (p && p.muzzleFlash > 0) {
      const mx = p.x + Math.cos(p.aimAngle) * 28;
      const my = p.y - 4 + Math.sin(p.aimAngle) * 28;
      drawGlow(ctx, mx, my, 64, p.muzzleColor || '#fde047', 0.42);
    }
    if (p && (p.powerTier || 0) >= 3) {
      drawGlow(ctx, p.x, p.y, 72 + (p.powerTier - 2) * 14, (p.powerTierInfo && p.powerTierInfo.color) || '#fde047', 0.2);
    }
    if (room.portal && room.portal.active) {
      drawGlow(ctx, room.portal.x, room.portal.y, 88, room.portal.isBossVictory ? '#fbbf24' : '#38bdf8', 0.3);
    }
    for (const r of (state.rings || []).slice(0, 6)) {
      drawGlow(ctx, r.x, r.y, Math.min(120, r.r + 22), r.color || '#fde047', Math.min(0.28, r.life));
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }

  function computeRenderScale(displayW, logicalW, dpr, quality) {
    const q = (quality === 'ultra' || quality === 'high' || quality === 'standard') ? quality : 'ultra';
    const cssScale = displayW > 0 && logicalW > 0 ? displayW / logicalW : 1;
    const physicalScale = Math.max(1, cssScale * Math.max(1, Number(dpr) || 1));
    let scale = physicalScale;
    if (q === 'standard') {
      scale = Math.min(1.25, physicalScale);
    } else if (q === 'high') {
      scale = Math.min(2.0, Math.max(1.25, physicalScale));
    } else {
      scale = Math.min(3.0, Math.max(1.5, physicalScale));
    }
    return Math.round(scale * 100) / 100;
  }

  function applyBackingTransform(ctx, logicalW, logicalH) {
    if (!ctx || !ctx.canvas) return;
    const cw = ctx.canvas.width;
    const ch = ctx.canvas.height;
    if (cw > 0 && ch > 0 && logicalW > 0 && logicalH > 0 && typeof ctx.setTransform === 'function') {
      ctx.setTransform(cw / logicalW, 0, 0, ch / logicalH, 0, 0);
    }
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
  }

  function drawTitleBackdrop(ctx, w, h, time) {
    applyBackingTransform(ctx, w, h);

    // 1. Deep apocalyptic twilight & nebula sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#090614');
    sky.addColorStop(0.32, '#1d1026');
    sky.addColorStop(0.64, '#36141d');
    sky.addColorStop(0.86, '#1a0d14');
    sky.addColorStop(1, '#07060a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Shimmering dimensional aurora ribbons in upper sky
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const ay = h * (0.14 + i * 0.09);
      const ag = ctx.createLinearGradient(0, ay - 35, w, ay + 35);
      ag.addColorStop(0, 'rgba(168,85,247,0)');
      ag.addColorStop(0.32, i === 1 ? 'rgba(244,63,94,0.14)' : 'rgba(139,92,246,0.13)');
      ag.addColorStop(0.68, i === 0 ? 'rgba(251,191,36,0.12)' : 'rgba(56,189,248,0.10)');
      ag.addColorStop(1, 'rgba(168,85,247,0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(0, ay);
      for (let x = 0; x <= w; x += 68) {
        ctx.lineTo(x, ay + Math.sin(x * 0.008 + time * (0.5 + i * 0.2) + i) * 20);
      }
      ctx.lineTo(w, ay + 54);
      ctx.lineTo(0, ay + 54);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Subtle twinkling high-altitude stars
    ctx.save();
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 197.3) % w);
      const sy = ((i * 89.7) % (h * 0.48));
      const tw = 0.22 + 0.55 * Math.abs(Math.sin(time * (0.8 + (i % 5) * 0.3) + i));
      ctx.fillStyle = i % 4 === 0 ? `rgba(253,224,71,${tw})` : `rgba(226,232,240,${tw})`;
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.3, i % 3 === 0 ? 2 : 1.3);
    }
    ctx.restore();

    // 2. Fractured Blood-Eclipse Moon & Rotating Corona
    const moonX = w * 0.5;
    const moonY = h * 0.31;
    const moonR = Math.min(w, h) * 0.145;
    const corona = ctx.createRadialGradient(moonX, moonY, moonR * 0.65, moonX, moonY, moonR * 2.8);
    corona.addColorStop(0, 'rgba(251, 146, 60, 0.38)');
    corona.addColorStop(0.35, 'rgba(225, 29, 72, 0.22)');
    corona.addColorStop(0.7, 'rgba(126, 34, 206, 0.09)');
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.beginPath(); ctx.arc(moonX, moonY, moonR * 2.8, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(moonX, moonY);
    // Rotating golden-crimson eclipse rings
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.36)';
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 12]);
    ctx.beginPath(); ctx.arc(0, 0, moonR * 1.32, time * 0.12, time * 0.12 + Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.26)';
    ctx.setLineDash([9, 14]);
    ctx.beginPath(); ctx.arc(0, 0, moonR * 1.62, -time * 0.09, -time * 0.09 + Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    // Eclipsed moon disc with bright fiery rim
    const rimGrad = ctx.createRadialGradient(0, 0, moonR * 0.72, 0, 0, moonR * 1.06);
    rimGrad.addColorStop(0, '#0c0612');
    rimGrad.addColorStop(0.84, '#1a0a18');
    rimGrad.addColorStop(0.95, '#fb923c');
    rimGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = rimGrad;
    ctx.beginPath(); ctx.arc(0, 0, moonR, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 3. Distant Ruined Citadel & Spire Silhouettes (Parallax Layer 1)
    ctx.save();
    ctx.fillStyle = '#120a18';
    ctx.beginPath();
    ctx.moveTo(0, h);
    const farSpirePts = [
      [0, 0.64], [0.07, 0.50], [0.11, 0.58], [0.16, 0.39], [0.19, 0.56],
      [0.25, 0.48], [0.30, 0.60], [0.38, 0.55], [0.44, 0.63], [0.56, 0.63],
      [0.62, 0.54], [0.70, 0.60], [0.75, 0.46], [0.81, 0.56], [0.84, 0.37],
      [0.89, 0.57], [0.94, 0.48], [1.0, 0.62]
    ];
    for (const [fx, fy] of farSpirePts) ctx.lineTo(w * fx, h * fy);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Flickering amber/cyan windows on ruined towers
    const towerWins = [[0.16, 0.45], [0.165, 0.49], [0.84, 0.43], [0.835, 0.48], [0.07, 0.55], [0.94, 0.53]];
    for (let i = 0; i < towerWins.length; i++) {
      const [wx, wy] = towerWins[i];
      const glowA = 0.35 + 0.4 * Math.sin(time * 3 + i * 2.1);
      ctx.fillStyle = i % 2 === 0 ? `rgba(251,191,36,${glowA})` : `rgba(56,189,248,${glowA})`;
      ctx.fillRect(w * wx, h * wy, 3, 7);
    }
    ctx.restore();

    // 4. Midground Ancient Dungeon Monolith Archway & Volumetric Rift Light
    ctx.save();
    const archX = w * 0.5;
    const archY = h * 0.72;
    const beam = ctx.createRadialGradient(archX, archY - 30, 12, archX, archY - 30, w * 0.34);
    beam.addColorStop(0, 'rgba(251, 146, 60, 0.24)');
    beam.addColorStop(0.5, 'rgba(168, 85, 247, 0.12)');
    beam.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = beam;
    ctx.beginPath(); ctx.arc(archX, archY - 30, w * 0.34, 0, Math.PI * 2); ctx.fill();

    // Stone pillars framing left and right
    ctx.fillStyle = '#0d0912';
    ctx.strokeStyle = 'rgba(217, 138, 43, 0.24)';
    ctx.lineWidth = 2;
    [-1, 1].forEach((side) => {
      const px = archX + side * w * 0.26;
      ctx.beginPath();
      ctx.moveTo(px - 34, h);
      ctx.lineTo(px - 22, h * 0.36);
      ctx.lineTo(px + 6 * side, h * 0.31);
      ctx.lineTo(px + 26, h * 0.38);
      ctx.lineTo(px + 38, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing vertical pillar rune line
      ctx.strokeStyle = side < 0 ? 'rgba(56,189,248,0.42)' : 'rgba(244,63,94,0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px, h * 0.42);
      ctx.lineTo(px, h * 0.82);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(217, 138, 43, 0.24)';
      ctx.lineWidth = 2;
    });
    ctx.restore();

    // 5. Foreground Cracked Basalt Cliff + Bonfire + Selected Hero Preview
    ctx.save();
    ctx.fillStyle = '#07060b';
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, h * 0.81);
    ctx.lineTo(w * 0.14, h * 0.78);
    ctx.lineTo(w * 0.28, h * 0.86);
    ctx.lineTo(w * 0.42, h * 0.90);
    ctx.lineTo(w * 0.58, h * 0.90);
    ctx.lineTo(w * 0.74, h * 0.85);
    ctx.lineTo(w * 0.88, h * 0.77);
    ctx.lineTo(w, h * 0.80);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Left cliff flickering sanctuary bonfire
    const fireX = w * 0.14;
    const fireY = h * 0.78;
    const fireG = ctx.createRadialGradient(fireX, fireY - 8, 3, fireX, fireY - 8, 95);
    fireG.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
    fireG.addColorStop(0.4, 'rgba(249, 115, 22, 0.22)');
    fireG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fireG;
    ctx.beginPath(); ctx.arc(fireX, fireY - 8, 95, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(fireX - 9, fireY);
    ctx.quadraticCurveTo(fireX - 4, fireY - 22 - Math.sin(time * 14) * 5, fireX, fireY - 26 - Math.cos(time * 11) * 4);
    ctx.quadraticCurveTo(fireX + 5, fireY - 18, fireX + 9, fireY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(fireX, fireY - 7, 4.5 + Math.sin(time * 18) * 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Live hero standing on right cliff overlooking the citadel (reflects active character!)
    if (XLY.Sprites && XLY.Sprites.drawPlayer) {
      const charId = (XLY.Save && XLY.Save.getCharacterId) ? XLY.Save.getCharacterId() : 'vanguard';
      const cDef = (XLY.CHARACTERS && XLY.CHARACTERS[charId]) || null;
      const startWep = cDef && cDef.startWeapons && XLY.WEAPONS[cDef.startWeapons[0]] ? XLY.WEAPONS[cDef.startWeapons[0]] : (XLY.WEAPONS && XLY.WEAPONS.pulse_pistol);
      ctx.save();
      ctx.translate(w * 0.86, h * 0.76);
      ctx.scale(1.65, 1.65);
      XLY.Sprites.drawPlayer(ctx, {
        characterId: charId,
        x: 0, y: 0, vx: 0, vy: 0,
        aimAngle: Math.PI - 0.12 + Math.sin(time * 1.1) * 0.06,
        recoil: 0, muzzleFlash: 0, overdriveTimer: 0, invulnTimer: 0, dodgeTimer: 0, hitFlash: 0,
        weapons: startWep ? [startWep] : [],
        activeWeaponIdx: 0,
        scarf: [
          { x: 0, y: 0 },
          { x: 9, y: -2 + Math.sin(time * 5) * 1.8 },
          { x: 18, y: -4 + Math.sin(time * 5 + 1) * 3.2 },
          { x: 27, y: -2 + Math.sin(time * 5 + 2) * 4.5 }
        ],
        stats: { orbitalCount: 0 }
      }, time);
      ctx.restore();
    }
    ctx.restore();

    // 6. Rising warm embers & drifting violet ash particles
    for (const pt of ambientParticles) {
      const py = (pt.y - time * (22 + pt.r * 7)) % h;
      const y = py < 0 ? py + h : py;
      const x = (pt.x + Math.sin(time * 1.2 + pt.phase) * 26 + w) % w;
      const a = 0.28 + 0.45 * Math.abs(Math.sin(time * 2.4 + pt.phase));
      ctx.fillStyle = pt.r > 2.7 ? `rgba(251, 146, 60, ${a})` : `rgba(216, 180, 254, ${a * 0.85})`;
      ctx.beginPath(); ctx.arc(x, y, pt.r, 0, Math.PI * 2); ctx.fill();
    }

    // Soft atmospheric vignette framing
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.22, w * 0.5, h * 0.5, w * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,4,8,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  function renderRoom(ctx, room, biomeId, state, time) {
    XLY.Sprites.drawRoomArchitecture(ctx, room, biomeId, time);

    // Delayed mortar / meteor hazard circles with animated rotating reticles
    for (const h of state.hazards) {
      const prog = 1 - Math.max(0, h.timer / (h.maxTimer || 1));
      const col = h.color || '#ef4444';
      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.78;
      ctx.beginPath(); ctx.arc(0, 0, h.r, 0, Math.PI * 2); ctx.stroke();
      // Rotating outer reticle brackets
      ctx.save();
      ctx.rotate(time * 2.4);
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, h.r * 0.78, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      // Crosshair lines
      ctx.globalAlpha = 0.45 + prog * 0.35;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-h.r * 0.45, 0); ctx.lineTo(h.r * 0.45, 0);
      ctx.moveTo(0, -h.r * 0.45); ctx.lineTo(0, h.r * 0.45);
      ctx.stroke();
      // Expanding inner detonation charge
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.16 + prog * 0.34;
      ctx.beginPath(); ctx.arc(0, 0, h.r * prog, 0, Math.PI * 2); ctx.fill();
      // Falling meteor streak right before impact
      if (h.meteorBurst && prog > 0.35) {
        const dropFrac = (prog - 0.35) / 0.65;
        const my = -(1 - dropFrac) * 260;
        const mx = (1 - dropFrac) * 75;
        ctx.globalAlpha = 0.9;
        const mg = ctx.createLinearGradient(mx, my - 55, mx, my);
        mg.addColorStop(0, 'rgba(255,255,255,0)');
        mg.addColorStop(1, col);
        ctx.strokeStyle = mg;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(mx + 22, my - 65); ctx.lineTo(mx, my); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(mx, my, 6.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Laser telegraph warning lines with pulsing origin charge
    for (const tl of state.telegraphs) {
      const col = tl.color || '#ef4444';
      const pulse = 0.55 + 0.45 * Math.sin(time * 28);
      ctx.save();
      ctx.strokeStyle = col;
      ctx.setLineDash([12, 6]);
      ctx.lineWidth = tl.bossLaser ? 3.5 : 2.5;
      ctx.globalAlpha = 0.55 + pulse * 0.35;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tl.x + Math.cos(tl.angle) * 900, tl.y + Math.sin(tl.angle) * 900);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(tl.x, tl.y, (tl.bossLaser ? 9 : 6) * (0.7 + pulse * 0.35), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Ground-layer signature monster/boss/defeat VFX
    if (state.fx && state.fx.length > 0) {
      for (const fx of state.fx) {
        const frac = Math.max(0, Math.min(1, fx.life / (fx.maxLife || 0.5)));
        ctx.save();
        ctx.translate(fx.x, fx.y);
        if (fx.kind === 'boss_sigil' || fx.kind === 'cast_sigil') {
          const rad = fx.r * (1.15 - frac * 0.25);
          ctx.globalAlpha = frac * 0.82;
          ctx.strokeStyle = fx.color || '#fbbf24';
          ctx.lineWidth = fx.kind === 'boss_sigil' ? 3 : 2;
          ctx.rotate(time * (fx.kind === 'boss_sigil' ? 2.6 : 4.2));
          ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
          // Inscribed hexagram star
          for (let k = 0; k < 2; k++) {
            ctx.beginPath();
            for (let i = 0; i < 3; i++) {
              const a = (Math.PI * 2 / 3) * i + k * Math.PI / 3;
              const px = Math.cos(a) * rad * 0.85;
              const py = Math.sin(a) * rad * 0.85;
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.stroke();
          }
        } else if (fx.kind === 'vortex') {
          ctx.globalAlpha = Math.min(0.88, frac * 1.4);
          const vg = ctx.createRadialGradient(0, 0, 6, 0, 0, fx.r);
          vg.addColorStop(0, '#090314');
          vg.addColorStop(0.45, `${fx.color}55`);
          vg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = vg;
          ctx.beginPath(); ctx.arc(0, 0, fx.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = fx.color || '#c084fc';
          ctx.lineWidth = 2.5;
          for (let s = 0; s < 3; s++) {
            ctx.beginPath();
            ctx.arc(0, 0, fx.r * (0.28 + s * 0.24), time * (4 - s) + s, time * (4 - s) + s + Math.PI * 1.2);
            ctx.stroke();
          }
        } else if (fx.kind === 'boss_phantom') {
          ctx.globalAlpha = frac * 0.78;
          ctx.fillStyle = fx.color || '#e879f9';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(0, -fx.r); ctx.lineTo(fx.r * 0.82, 0); ctx.lineTo(0, fx.r); ctx.lineTo(-fx.r * 0.82, 0); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#090a0f';
          ctx.beginPath(); ctx.arc(0, -4, fx.r * 0.22, 0, Math.PI * 2); ctx.fill();
        } else if (fx.kind === 'dash_cone') {
          ctx.rotate(fx.angle || 0);
          ctx.globalAlpha = frac * 0.65;
          const dg = ctx.createLinearGradient(0, 0, fx.r, 0);
          dg.addColorStop(0, fx.color || '#ef4444');
          dg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = dg;
          ctx.beginPath();
          ctx.moveTo(0, 0); ctx.lineTo(fx.r, -fx.r * 0.45); ctx.lineTo(fx.r, fx.r * 0.45); ctx.closePath();
          ctx.fill();
        } else if (fx.kind === 'muzzle_flare') {
          ctx.rotate(fx.angle || 0);
          const flareAlpha = Math.min(1, frac * 1.35);
          ctx.globalAlpha = flareAlpha;
          const len = fx.r * (0.85 + frac * 0.65);
          // Outer radial muzzle bloom (cached glow sprite)
          drawGlow(ctx, len * 0.2, 0, len * 1.15, fx.color || '#fde047', flareAlpha);
          // Forward plasma spear + side cross-vents
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(len * 1.35, 0);
          ctx.lineTo(len * 0.2, -len * 0.26);
          ctx.lineTo(-len * 0.12, 0);
          ctx.lineTo(len * 0.2, len * 0.26);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = fx.color || '#fde047';
          ctx.beginPath();
          ctx.moveTo(0, -len * 0.68); ctx.lineTo(len * 0.18, 0); ctx.lineTo(0, len * 0.68); ctx.lineTo(-len * 0.14, 0);
          ctx.closePath();
          ctx.fill();
        } else if (fx.kind === 'muzzle_ring') {
          ctx.rotate(fx.angle || 0);
          const expand = 1.15 - frac * 0.8;
          ctx.globalAlpha = frac * 0.85;
          ctx.strokeStyle = fx.color || '#fde047';
          ctx.lineWidth = Math.max(1.5, 3.2 * frac);
          ctx.beginPath();
          ctx.ellipse(expand * 6, 0, fx.r * 0.34 * expand, fx.r * 0.95 * expand, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (fx.kind === 'impact_star') {
          ctx.rotate(fx.angle || 0);
          ctx.globalAlpha = Math.min(1, frac * 1.4);
          const rr = fx.r * (1.2 - frac * 0.3);
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = fx.color || '#fde047';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? rr : rr * 0.28;
            const a = (Math.PI / 4) * i;
            if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if (fx.kind === 'kill_pop') {
          const expand = 1 - frac * 0.72;
          ctx.globalAlpha = frac * 0.92;
          ctx.strokeStyle = '#07080d';
          ctx.lineWidth = 6 * frac + 2;
          ctx.beginPath(); ctx.arc(0, 0, fx.r * expand, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = fx.color || '#fb923c';
          ctx.lineWidth = 3.2 * frac + 1;
          ctx.beginPath(); ctx.arc(0, 0, fx.r * expand, 0, Math.PI * 2); ctx.stroke();
          if (frac > 0.55) {
            ctx.fillStyle = '#ffffff';
            ctx.globalAlpha = (frac - 0.55) * 1.6;
            ctx.beginPath(); ctx.arc(0, 0, fx.r * 0.28 * frac, 0, Math.PI * 2); ctx.fill();
          }
        } else if (fx.kind === 'interact_ring') {
          const expand = 1.25 - frac * 0.9;
          ctx.globalAlpha = frac * 0.9;
          ctx.strokeStyle = fx.color || '#fde047';
          ctx.lineWidth = 3 * frac + 1;
          ctx.beginPath(); ctx.arc(0, 0, fx.r * expand, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6 * frac;
          ctx.beginPath(); ctx.arc(0, 0, fx.r * expand * 0.65, 0, Math.PI * 2); ctx.stroke();
        } else if (fx.kind === 'defeat_ground') {
          const expand = 1 - frac * 0.35;
          ctx.globalAlpha = Math.min(0.88, frac * 1.3);
          const dg = ctx.createRadialGradient(0, 0, 6, 0, 0, fx.r * expand);
          dg.addColorStop(0, `${fx.color}55`);
          dg.addColorStop(0.7, `${fx.secondary || fx.color}22`);
          dg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = dg;
          ctx.beginPath(); ctx.arc(0, 0, fx.r * expand, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = fx.color;
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(0, 0, fx.r * expand * 0.72, 0, Math.PI * 2); ctx.stroke();
          if (fx.characterId === 'juggernaut') {
            for (let i = 0; i < 8; i++) {
              const a = (Math.PI / 4) * i;
              ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * fx.r * 0.95, Math.sin(a) * fx.r * 0.95); ctx.stroke();
            }
          }
        }
        ctx.restore();
      }
    }

    // Ejected spinning brass/energy shell casings
    if (state.shells && state.shells.length > 0) {
      for (const sh of state.shells) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, sh.life / 0.5));
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(sh.x - 2, sh.y - 1, 4, 2);
        ctx.translate(sh.x, sh.y - (sh.z || 0));
        ctx.rotate(sh.rot || 0);
        ctx.fillStyle = sh.color || '#f59e0b';
        ctx.fillRect(-3.2, -1.3, 6.4, 2.6);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(-2.5, -1.1, 2.5, 1);
        ctx.restore();
      }
    }

    // Subterranean Fishing Dock: live swimming fish silhouettes & expanding ripples
    if (room.type === 'hub_fishing') {
      // Abyss vortex rings
      ctx.save();
      ctx.translate(294, 540);
      ctx.rotate(time * 1.8);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.42)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, 48 + Math.sin(time * 3) * 4, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(-time * 3.1);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();

      for (const rp of (room.ripples || [])) {
        const a = Math.max(0, rp.life / (rp.maxLife || 0.9));
        ctx.save();
        ctx.globalAlpha = a * 0.72;
        ctx.strokeStyle = rp.color || '#67e8f9';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      for (const sf of (room.swimFish || [])) {
        ctx.save();
        ctx.translate(sf.x, sf.y);
        ctx.rotate(sf.angle);
        const wag = Math.sin(sf.phase) * 0.25;
        ctx.fillStyle = sf.color;
        ctx.globalAlpha = 0.72;
        ctx.beginPath(); ctx.ellipse(0, 0, sf.size, sf.size * 0.45, 0, 0, Math.PI * 2); ctx.fill();
        // Animated tail fin
        ctx.beginPath();
        ctx.moveTo(-sf.size * 0.85, 0);
        ctx.lineTo(-sf.size * 1.55, -sf.size * 0.45 + wag * 8);
        ctx.lineTo(-sf.size * 1.55, sf.size * 0.45 + wag * 8);
        ctx.closePath();
        ctx.fill();
        // Bioluminescent head glint
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(sf.size * 0.45, -sf.size * 0.12, Math.max(1.5, sf.size * 0.14), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    // Living Kitchen Dining Cheerers seated around Banquet Table
    if (room.type === 'hub_kitchen') {
      const seats = [{ x: 806, y: 312 }, { x: 878, y: 312 }, { x: 842, y: 392 }];
      const cheer = (room.diningCheers || 0) > 0;
      const survs = (XLY.City && XLY.Save && XLY.Save.data) ? (XLY.City.ensureCity(XLY.Save.data).survivors || []) : [];
      for (let i = 0; i < Math.min(seats.length, survs.length); i++) {
        const s = survs[i];
        const stPos = seats[i];
        const hop = cheer ? Math.abs(Math.sin(time * 12 + i)) * 9 : Math.abs(Math.sin(time * 3 + i)) * 2;
        ctx.save();
        ctx.translate(stPos.x, stPos.y - hop);
        ctx.fillStyle = s.color || '#fbbf24';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(8, 8); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath(); ctx.arc(0, -10, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (cheer) {
          ctx.font = '13px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('❤', 0, -24);
        }
        ctx.restore();
      }
    }

    // Living Cult-of-the-Lamb Citadel structures & walking Survivors rendered right inside Hub Sanctuary!
    if (room.type === 'hub' && XLY.City && XLY.Save && XLY.Save.data) {
      const city = XLY.City.ensureCity(XLY.Save.data);
      const bSpots = [
        { x: 132, y: 120 }, { x: 244, y: 120 }, { x: 432, y: 112 },
        { x: 644, y: 112 }, { x: 842, y: 120 }, { x: 954, y: 120 },
        { x: 124, y: 242 }, { x: 124, y: 416 }, { x: 124, y: 582 },
        { x: 964, y: 242 }, { x: 964, y: 382 }, { x: 964, y: 582 },
        { x: 266, y: 598 }, { x: 544, y: 598 }, { x: 814, y: 598 },
        { x: 454, y: 240 }, { x: 632, y: 240 }, { x: 544, y: 222 }
      ];
      for (let i = 0; i < city.plots.length; i++) {
        const plot = city.plots[i];
        if (!plot || !XLY.City.BUILDINGS[plot.id]) continue;
        const def = XLY.City.BUILDINGS[plot.id];
        const sp = bSpots[i % bSpots.length];
        ctx.save();
        ctx.translate(sp.x, sp.y);
        // Ground foundation pad
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath(); ctx.ellipse(0, 12, 26, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#181c28';
        ctx.strokeStyle = def.color || '#fbbf24';
        ctx.lineWidth = 1.6 + plot.level * 0.4;
        if (ctx.roundRect) {
          ctx.beginPath(); ctx.roundRect(-20, -14, 40, 26, 6);
          ctx.fill(); ctx.stroke();
        } else {
          ctx.fillRect(-20, -14, 40, 26);
          ctx.strokeRect(-20, -14, 40, 26);
        }
        // Animated building accent (glowing spire / pulse)
        const pulse = 0.55 + 0.45 * Math.sin(time * 3.5 + i);
        ctx.fillStyle = def.color || '#fbbf24';
        ctx.globalAlpha = 0.22 * pulse;
        ctx.beginPath(); ctx.arc(0, -4, 16 + plot.level * 3, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(def.icon, 0, -2);
        // Stars for level
        ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText('★'.repeat(plot.level), 0, 19);
        ctx.restore();
      }
    }

    // Subtle tactical laser sight for precision weapons
    if ((state.mode === 'playing' || state.mode === 'hub') && state.player) {
      const p = state.player;
      const w = p.weapons && p.weapons[p.activeWeaponIdx];
      if (w && (w.behavior === 'rail' || w.behavior === 'pierce_fan' || w.behavior === 'bullet')) {
        const ang = p.aimAngle;
        let lx = p.x + Math.cos(ang) * 24;
        let ly = p.y - 4 + Math.sin(ang) * 24;
        let ex = lx;
        let ey = ly;
        const maxD = w.behavior === 'rail' ? 420 : 300;
        for (let d = 24; d <= maxD; d += 12) {
          const tx = p.x + Math.cos(ang) * d;
          const ty = p.y - 4 + Math.sin(ang) * d;
          const col = Math.floor(tx / C.TILE_SIZE);
          const row = Math.floor(ty / C.TILE_SIZE);
          const tile = (room.tiles && room.tiles[row]) ? room.tiles[row][col] : C.TILE.WALL;
          if (tile === C.TILE.WALL || tile === C.TILE.ROCK) break;
          ex = tx; ey = ty;
        }
        ctx.save();
        ctx.strokeStyle = w.color || '#38bdf8';
        ctx.lineWidth = w.behavior === 'rail' ? 1.8 : 1.2;
        ctx.globalAlpha = w.behavior === 'rail' ? 0.42 : 0.24;
        ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.fillStyle = w.color || '#38bdf8';
        ctx.globalAlpha = w.behavior === 'rail' ? 0.72 : 0.42;
        ctx.beginPath(); ctx.arc(ex, ey, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }

    const nearest = XLY.Combat.findNearestInteractable(state);
    if (room.portal && room.portal.active) {
      XLY.Sprites.drawPortal(ctx, room.portal, time, nearest && nearest.kind === 'portal');
    }

    // Y-sorted render list (props, pedestals, pickups, enemies, player, MP partner/pickups)
    const drawList = [];
    const mp = state.mp && state.mp.active ? state.mp : null;
    if (mp && Array.isArray(mp.pvpPickups) && mp.pvpPickups.length > 0) {
      for (const pk of mp.pvpPickups) {
        drawList.push({
          y: pk.y,
          fn: () => {
            const bobY = Math.sin(time * 5 + (pk.bob || 0)) * 4;
            const col = pk.color || '#38bdf8';
            ctx.save();
            ctx.translate(pk.x, pk.y);
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.beginPath(); ctx.ellipse(0, 11, 14, 5.5, 0, 0, Math.PI * 2); ctx.fill();
            drawGlow(ctx, 0, bobY, 26, col, 0.45);
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(0, bobY, 13 + Math.sin(time * 7) * 1.6, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
            ctx.beginPath(); ctx.arc(0, bobY, 11, 0, Math.PI * 2); ctx.fill();
            ctx.font = '15px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(pk.icon || '⚡', 0, bobY + 1);
            if (pk.label) {
              ctx.font = 'bold 10.5px "Microsoft YaHei", sans-serif';
              ctx.strokeStyle = 'rgba(0,0,0,0.88)';
              ctx.lineWidth = 2.8;
              ctx.strokeText(pk.label, 0, bobY - 20);
              ctx.fillStyle = col;
              ctx.fillText(pk.label, 0, bobY - 20);
            }
            ctx.restore();
          }
        });
      }
    }
    if (mp && mp.partner) {
      const partner = mp.partner;
      drawList.push({
        y: partner.y,
        fn: () => {
          const isPvp = mp.mode === 'pvp';
          const revTime = mp.reviveTime || 2.2;
          const revRad = mp.reviveRadius || 72;
          // Downed rescue beacon ring
          if (partner.downed) {
            const frac = Math.max(0, Math.min(1, (partner.reviveProgress || 0) / revTime));
            ctx.save();
            ctx.translate(partner.x, partner.y);
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.5;
            ctx.globalAlpha = 0.65 + 0.25 * Math.sin(time * 8);
            ctx.setLineDash([10, 6]);
            ctx.beginPath(); ctx.arc(0, 0, revRad, time * 0.8, time * 0.8 + Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
            if (frac > 0.01) {
              ctx.strokeStyle = '#34d399';
              ctx.lineWidth = 5;
              ctx.globalAlpha = 0.95;
              ctx.beginPath();
              ctx.arc(0, 0, revRad - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
              ctx.stroke();
            }
            ctx.restore();
          }
          // Draw partner sprite safely
          const safePartner = {
            ...partner,
            stats: partner.stats || { orbitalCount: 0 },
            afterimages: Array.isArray(partner.afterimages)
              ? partner.afterimages.map((ai) => ({ ...ai, life: ai.life !== undefined ? ai.life : (ai.alpha || 0) }))
              : []
          };
          ctx.save();
          if (partner.downed) ctx.globalAlpha = 0.55;
          XLY.Sprites.drawPlayer(ctx, safePartner, time);
          ctx.restore();

          // Overhead nameplate & compact HP/shield bar
          ctx.save();
          const barW = 46;
          const barH = 5;
          const bx = partner.x - barW / 2;
          const by = partner.y - 36;
          const hpFrac = Math.max(0, Math.min(1, (partner.hp || 0) / Math.max(1, partner.maxHp || 1)));
          const shFrac = Math.max(0, Math.min(1, (partner.shield || 0) / Math.max(1, partner.maxShield || 4)));
          ctx.fillStyle = 'rgba(10, 14, 24, 0.86)';
          ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
          ctx.fillStyle = partner.downed ? '#fbbf24' : (isPvp ? '#f43f5e' : '#34d399');
          ctx.fillRect(bx, by, barW * hpFrac, barH);
          if ((partner.shield || 0) > 0) {
            ctx.fillStyle = isPvp ? '#fbbf24' : '#38bdf8';
            ctx.fillRect(bx, by - 4, barW * shFrac, 3);
          }
          ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(0,0,0,0.88)';
          ctx.lineWidth = 3;
          const tag = partner.downed ? `⚠ ${partner.name || '队友'} (待救援)` : (partner.name || (isPvp ? '对手' : '队友'));
          ctx.strokeText(tag, partner.x, by - 8);
          ctx.fillStyle = partner.downed ? '#fde047' : (isPvp ? '#fda4af' : '#67e8f9');
          ctx.fillText(tag, partner.x, by - 8);
          ctx.restore();
        }
      });
    }
    for (const pr of room.props) {
      if (pr.broken) continue;
      const prHl = nearest && nearest.kind === 'prop' && nearest.obj.id === pr.id;
      drawList.push({ y: pr.y, fn: () => XLY.Sprites.drawProp(ctx, pr, time, prHl) });
    }
    for (const ped of room.pedestals) {
      const hl = nearest && nearest.kind === 'pedestal' && nearest.obj.id === ped.id;
      drawList.push({ y: ped.y, fn: () => XLY.Sprites.drawPedestal(ctx, ped, time, hl) });
    }
    for (const pk of room.pickups) drawList.push({ y: pk.y, fn: () => XLY.Sprites.drawPickup(ctx, pk, time) });
    for (const e of room.enemies) {
      drawList.push({
        y: e.y,
        fn: () => {
          if (e.isDummy) XLY.Sprites.drawDummy(ctx, e, time);
          else if (e.isBoss) XLY.Sprites.drawBoss(ctx, e, time);
          else XLY.Sprites.drawEnemy(ctx, e, time);
          // Elite Energy Shield Halo, Affix Badge & Boss Armor Overload Shimmer
          if (!e.isDummy && e.hp > 0) {
            if ((e.energyShield || 0) > 0 && (e.maxEnergyShield || 0) > 0) {
              ctx.save();
              ctx.strokeStyle = '#38bdf8';
              ctx.lineWidth = 2.4;
              ctx.globalAlpha = 0.72 + 0.2 * Math.sin(time * 7);
              ctx.setLineDash([7, 4]);
              ctx.beginPath(); ctx.arc(e.x, e.y, (e.radius || 18) + 7, time * 1.4, time * 1.4 + Math.PI * 2); ctx.stroke();
              ctx.setLineDash([]);
              const bw = 38;
              ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
              ctx.fillRect(e.x - bw / 2, e.y - (e.radius || 18) - 18, bw, 4);
              ctx.fillStyle = '#38bdf8';
              ctx.fillRect(e.x - bw / 2, e.y - (e.radius || 18) - 18, bw * Math.max(0, Math.min(1, e.energyShield / e.maxEnergyShield)), 4);
              ctx.restore();
            }
            if (e.isElite && e.eliteAffix) {
              const badgeMap = { shielded_aegis: '🛡盾', juggernaut: '🪨磐', vanguard_haste: '⚡疾', berserker: '🔥狂' };
              const bd = badgeMap[e.eliteAffix];
              if (bd) {
                ctx.save();
                ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
                ctx.textAlign = 'center';
                ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 3;
                ctx.strokeText(bd, e.x, e.y - (e.radius || 18) - ((e.energyShield || 0) > 0 ? 24 : 14));
                ctx.fillStyle = '#fde047';
                ctx.fillText(bd, e.x, e.y - (e.radius || 18) - ((e.energyShield || 0) > 0 ? 24 : 14));
                ctx.restore();
              }
            }
            if (e.isBoss && (e.bossArmorTimer || 0) > 0) {
              ctx.save();
              ctx.strokeStyle = '#c084fc';
              ctx.lineWidth = 3.5;
              ctx.globalAlpha = 0.65 + 0.25 * Math.sin(time * 12);
              ctx.beginPath(); ctx.arc(e.x, e.y, (e.radius || 30) + 12, 0, Math.PI * 2); ctx.stroke();
              ctx.restore();
            }
          }
        }
      });
    }
    drawList.push({
      y: state.player.y,
      fn: () => {
        const p = state.player;
        const pt = p.powerTier || 0;
        if (pt >= 1 && p.hp > 0) {
          const info = p.powerTierInfo || (C.POWER_TIERS && C.POWER_TIERS[pt]) || { color: '#38bdf8' };
          const col = info.color || '#38bdf8';
          ctx.save();
          ctx.translate(p.x, p.y + 8);
          // Ground energy halo scaling with ascension tier
          const rad = 22 + pt * 5 + Math.sin(time * (4 + pt * 1.6)) * 2.5;
          const ag = ctx.createRadialGradient(0, 0, 4, 0, 0, rad * 1.35);
          ag.addColorStop(0, `${col}44`);
          ag.addColorStop(0.65, `${col}1c`);
          ag.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = ag;
          ctx.beginPath(); ctx.ellipse(0, 0, rad * 1.35, rad * 0.85, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = col;
          ctx.globalAlpha = 0.35 + pt * 0.12;
          ctx.lineWidth = 1.4 + pt * 0.35;
          ctx.save();
          ctx.scale(1, 0.58);
          ctx.rotate(time * (1.2 + pt * 0.55));
          ctx.setLineDash(pt >= 3 ? [10, 5] : [7, 7]);
          ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
          if (pt >= 3) {
            ctx.rotate(-time * 2.6);
            ctx.strokeStyle = pt >= 4 ? '#fde047' : '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 9]);
            ctx.beginPath(); ctx.arc(0, 0, rad * 1.24, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.restore();
          ctx.restore();
        }
        XLY.Sprites.drawPlayer(ctx, p, time);
        if (mp && mp.mode === 'coop' && mp.p1Downed) {
          const revTime = mp.reviveTime || 2.2;
          const revRad = mp.reviveRadius || 72;
          const frac = Math.max(0, Math.min(1, (mp.p1ReviveProgress || 0) / revTime));
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 2.6;
          ctx.globalAlpha = 0.72 + 0.25 * Math.sin(time * 9);
          ctx.setLineDash([10, 6]);
          ctx.beginPath(); ctx.arc(0, 0, revRad, -time * 0.9, -time * 0.9 + Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          if (frac > 0.01) {
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 5;
            ctx.globalAlpha = 0.95;
            ctx.beginPath();
            ctx.arc(0, 0, revRad - 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
            ctx.stroke();
          }
          ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(0,0,0,0.9)';
          ctx.lineWidth = 3;
          ctx.strokeText('⚠ 倒地！等待队友救援', 0, -44);
          ctx.fillStyle = '#fde047';
          ctx.fillText('⚠ 倒地！等待队友救援', 0, -44);
          ctx.restore();
        }
      }
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.fn();

    // Multiplayer PvP Shrinking Abyssal Storm Ring & Round Banner Overlay
    if (mp) {
      if (mp.mode === 'pvp' && mp.stormActive) {
        const sr = Math.max(24, Number(mp.stormRadius) || 95);
        ctx.save();
        ctx.fillStyle = 'rgba(159, 18, 57, 0.26)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(C.CANVAS_W, 0);
        ctx.lineTo(C.CANVAS_W, C.CANVAS_H);
        ctx.lineTo(0, C.CANVAS_H);
        ctx.closePath();
        ctx.moveTo(C.CENTER_X + sr, C.CENTER_Y);
        ctx.arc(C.CENTER_X, C.CENTER_Y, sr, 0, Math.PI * 2, true);
        ctx.fill('evenodd');
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.72 + 0.24 * Math.sin(time * 8)})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(C.CENTER_X, C.CENTER_Y, sr, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(C.CENTER_X, C.CENTER_Y, sr + 4, time * 0.7, time * 0.7 + Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      if ((mp.roundBannerTimer || 0) > 0) {
        const bAlpha = Math.min(1, mp.roundBannerTimer / 0.35);
        const bannerText = mp.roundBannerText || (mp.mode === 'pvp'
          ? `⚔ 第 ${mp.round || 1} 局 · 我方 ${mp.p1Wins || 0} : 对手 ${mp.p2Wins || 0}`
          : `🤝 联机刷关 · 搭档 ${mp.partner ? mp.partner.name : ''}`);
        ctx.save();
        ctx.globalAlpha = bAlpha;
        ctx.fillStyle = 'rgba(10, 14, 24, 0.86)';
        ctx.fillRect(C.CENTER_X - 210, 108, 420, 48);
        ctx.fillStyle = mp.mode === 'pvp' ? '#f43f5e' : '#38bdf8';
        ctx.fillRect(C.CENTER_X - 210, 108, 420, 2.5);
        ctx.fillRect(C.CENTER_X - 210, 154, 420, 2.5);
        ctx.font = '900 20px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = 4;
        ctx.strokeText(bannerText, C.CENTER_X, 132);
        ctx.fillStyle = '#fde047';
        ctx.fillText(bannerText, C.CENTER_X, 132);
        ctx.restore();
      }
    }

    // Auto-aim target lock brackets (touch mode)
    if (state.isTouchMode && state.lockedEnemyId) {
      const tgt = room.enemies.find((e) => e.id === state.lockedEnemyId && e.hp > 0);
      if (tgt) {
        const rr = tgt.radius + 10 + Math.sin(time * 10) * 2;
        ctx.save();
        ctx.translate(tgt.x, tgt.y);
        ctx.rotate(time * 1.4);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.85;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(-rr - 4, 0); ctx.lineTo(-rr + 4, 0);
        ctx.moveTo(rr - 4, 0); ctx.lineTo(rr + 4, 0);
        ctx.moveTo(0, -rr - 4); ctx.lineTo(0, -rr + 4);
        ctx.moveTo(0, rr - 4); ctx.lineTo(0, rr + 4);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Wandering interactive citizens (in BOTH full Citadel Courtyard AND central Hub Plaza!)
    if ((room.type === 'hub_citadel' || room.type === 'hub') && Array.isArray(room.citadelSurvivors)) {
      for (let i = 0; i < room.citadelSurvivors.length; i++) {
        const s = room.citadelSurvivors[i];
        const isHl = nearest && nearest.kind === 'survivor' && nearest.obj.id === s.id;
        const bob = (s.hopTimer > 0 ? Math.abs(Math.sin(s.hopTimer * 18)) * 12 : Math.abs(Math.sin(s.phase)) * 3);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.beginPath(); ctx.ellipse(0, 10, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        if (isHl) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.ellipse(0, 8, 17 + Math.sin(time * 8) * 2, 8, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.fillStyle = s.color || '#fbbf24';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, -10 - bob); ctx.lineTo(10, 8 - bob); ctx.lineTo(-10, 8 - bob); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath(); ctx.arc(0, -13 - bob, 6.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-3, -14 - bob, 2, 2.2);
        ctx.fillRect(1.5, -14 - bob, 2, 2.2);
        const rIcon = s.role === 'pray' ? '🙏' : (s.role === 'scout' ? '🧭' : '🪵');
        ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.88)';
        ctx.lineWidth = 2.6;
        ctx.strokeText(`${rIcon}${s.name}`, 0, -25 - bob);
        ctx.fillStyle = isHl ? '#fde047' : '#f8fafc';
        ctx.fillText(`${rIcon}${s.name}`, 0, -25 - bob);
        if (s.hopTimer > 0) {
          ctx.font = '14px sans-serif';
          ctx.fillText('❤', 14, -22 - bob);
        }
        ctx.restore();
      }
    }

    // Hub floating custom hero nameplate & NPC speech bubble (all 4 Hub zones!)
    if ((room.type === 'hub' || room.type === 'hub_fishing' || room.type === 'hub_kitchen' || room.type === 'hub_citadel') && state.player) {
      const heroName = (XLY.Save && XLY.Save.getHeroName) ? XLY.Save.getHeroName() : '末世行者';
      ctx.save();
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeStyle = 'rgba(0,0,0,0.88)';
      ctx.lineWidth = 3;
      ctx.strokeText(heroName, state.player.x, state.player.y - 40);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(heroName, state.player.x, state.player.y - 40);
      // Hero carrying ingredient tray in Kitchen
      if (room.type === 'hub_kitchen' && state.kitchenPrep && state.kitchenPrep.mealId && !state.cooking && XLY.Indie) {
        const pm = XLY.Indie.MEALS.find((m) => m.id === state.kitchenPrep.mealId);
        if (pm) {
          const ty = state.player.y - 62 + Math.sin(time * 5) * 2.5;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.strokeStyle = state.kitchenPrep.spiced ? '#fb7185' : '#fde047';
          ctx.lineWidth = 1.6;
          ctx.fillRect(state.player.x - 18, ty - 12, 36, 22);
          ctx.strokeRect(state.player.x - 18, ty - 12, 36, 22);
          ctx.font = '14px sans-serif';
          ctx.fillText(state.kitchenPrep.spiced ? `${pm.icon}🌶` : pm.icon, state.player.x, ty + 4);
        }
      }
      ctx.restore();

      if (XLY.Hub && XLY.Hub.getNearbySpeech) {
        const speaker = XLY.Hub.getNearbySpeech(room, state.player);
        if (speaker && speaker.speech) {
          ctx.save();
          ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
          const tw = (ctx.measureText ? ctx.measureText(speaker.speech).width : speaker.speech.length * 12) + 20;
          const bx = Math.max(tw / 2 + 12, Math.min(C.CANVAS_W - tw / 2 - 12, speaker.x));
          const by = Math.max(54, speaker.y - 68);
          ctx.fillStyle = 'rgba(10, 14, 24, 0.92)';
          ctx.strokeStyle = speaker.color || '#fbbf24';
          ctx.lineWidth = 1.8;
          if (ctx.roundRect) {
            ctx.beginPath(); ctx.roundRect(bx - tw / 2, by - 14, tw, 28, 8);
            ctx.fill(); ctx.stroke();
          } else {
            ctx.fillRect(bx - tw / 2, by - 14, tw, 28);
            ctx.strokeRect(bx - tw / 2, by - 14, tw, 28);
          }
          ctx.fillStyle = '#fef3c7';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(speaker.speech, bx, by);
          ctx.restore();
        }
      }
    }

    // Friendly Gravity Wells (gravity_well skill)
    if (state.wells && state.wells.length > 0) {
      for (const wl of state.wells) {
        ctx.save();
        ctx.translate(wl.x, wl.y);
        const g = ctx.createRadialGradient(0, 0, 8, 0, 0, wl.radius);
        g.addColorStop(0, 'rgba(9, 2, 24, 0.92)');
        g.addColorStop(0.35, 'rgba(129, 140, 248, 0.38)');
        g.addColorStop(1, 'rgba(129, 140, 248, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, wl.radius, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(time * 4.5);
        ctx.strokeStyle = '#c4b5fd';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // Friendly Arc Turrets (arc_turret skill)
    if (state.turrets && state.turrets.length > 0) {
      for (const t of state.turrets) {
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath(); ctx.ellipse(0, 10, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.save();
        ctx.rotate(t.angle || 0);
        ctx.fillStyle = '#67e8f9';
        ctx.fillRect(0, -3, 17, 6);
        ctx.restore();
        const frac = Math.max(0, t.life / (t.maxLife || 7));
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(0, 0, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.stroke();
        ctx.restore();
      }
    }

    // Ticking bombs
    for (const bm of state.bombs) {
      const flash = Math.sin(bm.timer * 24) > 0;
      ctx.save();
      ctx.translate(bm.x, bm.y);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(0, 10, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#ef4444' : '#1e293b';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 11 + (flash ? 1.5 : 0), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#f97316';
      ctx.globalAlpha = 0.25;
      ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(0, 0, bm.radius, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Bullets (upgraded glowing plasma ribbons + class-distinct silhouettes + power-tier overdrive bloom)
    const fastBulletTrails = room.bullets.length > 55;
    for (const b of room.bullets) {
      // Tapered luminous plasma ribbon for player projectiles
      if (b.fromPlayer && b.trail && b.trail.length > 1) {
        const ptBoost = 1 + Math.min(0.65, (b.powerTier || 0) * 0.14) + (b.isSuperShot ? 0.25 : 0);
        ctx.save();
        ctx.lineCap = 'round';
        if (fastBulletTrails) {
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = 0.62;
          ctx.lineWidth = Math.max(1.8, b.radius * 1.1 * ptBoost);
          ctx.beginPath();
          ctx.moveTo(b.trail[0].x, b.trail[0].y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        } else {
          for (let i = 1; i < b.trail.length; i++) {
            const frac = i / b.trail.length;
            ctx.strokeStyle = b.glow || b.color;
            ctx.globalAlpha = frac * 0.46;
            ctx.lineWidth = Math.max(1.8, b.radius * 1.45 * frac * ptBoost);
            ctx.beginPath();
            ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
            ctx.lineTo(b.trail[i].x, b.trail[i].y);
            ctx.stroke();
            if (frac > 0.45) {
              ctx.strokeStyle = '#ffffff';
              ctx.globalAlpha = (frac - 0.35) * 0.52;
              ctx.lineWidth = Math.max(1, b.radius * 0.42 * frac);
              ctx.stroke();
            }
          }
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = Math.max(1.8, b.radius * 1.05 * ptBoost);
          ctx.beginPath();
          ctx.moveTo(b.trail[b.trail.length - 1].x, b.trail[b.trail.length - 1].y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = Math.max(1, b.radius * 0.38);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(b.x, b.y);
      // High-tier / Super-shot overdrive energy halo
      if (b.fromPlayer && ((b.powerTier || 0) >= 2 || b.isSuperShot) && !b.flame) {
        const haloR = b.radius * ((b.powerTier || 0) >= 4 || b.isSuperShot ? 2.45 : 2.05);
        drawGlow(ctx, 0, 0, haloR, b.color || '#fde047', 0.42);
      }
      if (b.boomerang) {
        ctx.rotate(time * 22);
        ctx.strokeStyle = b.glow || b.color;
        ctx.globalAlpha = 0.38;
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.08, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = b.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        for (let k = 0; k < 3; k++) {
          ctx.rotate((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.moveTo(b.radius * 0.25, -2.5);
          ctx.quadraticCurveTo(b.radius * 0.95, -b.radius * 0.55, b.radius * 1.2, 2);
          ctx.lineTo(b.radius * 0.35, 3);
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
      } else if (b.isArrow) {
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = b.glow || b.color;
        ctx.globalAlpha = 0.42;
        ctx.beginPath(); ctx.ellipse(0, 0, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = b.color;
        ctx.fillRect(-14, -2.2, 22, 4.4);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(5, -5); ctx.lineTo(7, 0); ctx.lineTo(5, 5); ctx.closePath(); ctx.fill();
      } else if (b.singularity) {
        drawGlow(ctx, 0, 0, b.radius * 2.1, '#a855f7', 0.65);
        ctx.rotate(time * 9);
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.38, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#090218';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (b.teslaOrb) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.36)';
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.85, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.8;
        for (let k = 0; k < 4; k++) {
          const a0 = time * 14 + k * 1.57;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a0) * b.radius * 0.6, Math.sin(a0) * b.radius * 0.6);
          ctx.lineTo(Math.cos(a0 + 0.3) * b.radius * 1.3, Math.sin(a0 + 0.3) * b.radius * 1.3);
          ctx.lineTo(Math.cos(a0 + 0.05) * b.radius * 1.7, Math.sin(a0 + 0.05) * b.radius * 1.7);
          ctx.stroke();
        }
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (b.flame) {
        const flameAlpha = Math.max(0.22, Math.min(0.86, b.life * 1.7));
        drawGlow(ctx, 0, 0, b.radius * 1.25, b.life > 0.28 ? '#fef08a' : '#fb923c', flameAlpha);
      } else if (b.isMissile) {
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-9, -3.2, 13, 6.4);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(3, -3.8); ctx.lineTo(3, 3.8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.moveTo(-9, -3); ctx.lineTo(-15 - Math.random() * 4, 0); ctx.lineTo(-9, 3); ctx.closePath(); ctx.fill();
      } else if (b.solarBlast) {
        ctx.rotate(time * 6);
        drawGlow(ctx, 0, 0, b.radius * 2.15, '#fb923c', 0.72);
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (b.fromPlayer && b.frostSplash) {
        ctx.rotate(time * 9);
        ctx.fillStyle = 'rgba(103, 232, 249, 0.35)';
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          const rr = b.radius * 1.25;
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (b.fromPlayer && (b.wStyle === 'shotgun' || b.wStyle === 'bullet' || b.wStyle === 'twin_smg' || b.wStyle === 'minigun' || b.wStyle === 'ricochet_fan')) {
        // Razor-sharp glowing energy tracer bolt
        ctx.rotate(Math.atan2(b.vy, b.vx));
        const len = b.wStyle === 'shotgun' ? b.radius * 2.2 : b.radius * 2.75;
        const wid = b.radius * 0.92;
        ctx.fillStyle = b.glow || b.color;
        ctx.globalAlpha = 0.42;
        ctx.beginPath(); ctx.ellipse(0, 0, len * 1.15, wid * 1.75, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.moveTo(len, 0);
        ctx.quadraticCurveTo(0, -wid * 1.15, -len * 0.85, 0);
        ctx.quadraticCurveTo(0, wid * 1.15, len, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(len * 0.18, 0, len * 0.55, wid * 0.46, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (!b.fromPlayer && (b.vfx === 'ice_shard' || b.chill)) {
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = '#bae6fd';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(b.radius * 1.9, 0); ctx.lineTo(-b.radius * 0.4, -b.radius * 0.9);
        ctx.lineTo(-b.radius * 1.5, 0); ctx.lineTo(-b.radius * 0.4, b.radius * 0.9); ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (!b.fromPlayer && b.vfx === 'gear') {
        ctx.rotate(time * 16);
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let i = 0; i < 12; i++) {
          const a = (Math.PI * 2 / 12) * i;
          const rr = i % 2 === 0 ? b.radius * 1.25 : b.radius * 0.75;
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#18181b';
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 0.32, 0, Math.PI * 2); ctx.fill();
      } else if (!b.fromPlayer && b.vfx === 'blade') {
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-2, 0, b.radius * 1.35, -1.15, 1.15); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(-2, 0, b.radius * 1.25, -0.85, 0.85); ctx.stroke();
      } else if (!b.fromPlayer && (b.vfx === 'prism' || b.mirrorSplit)) {
        ctx.rotate(time * 8);
        ctx.fillStyle = '#f5d0fe';
        ctx.strokeStyle = b.color || '#e879f9';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -b.radius * 1.35); ctx.lineTo(b.radius * 0.95, 0); ctx.lineTo(0, b.radius * 1.35); ctx.lineTo(-b.radius * 0.95, 0); ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (!b.fromPlayer && b.vfx === 'petal') {
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = b.color;
        ctx.globalAlpha = 0.32;
        ctx.beginPath(); ctx.ellipse(0, 0, b.radius * 1.8, b.radius * 1.0, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(0, 0, b.radius * 1.3, b.radius * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (!b.fromPlayer && b.vfx === 'coin') {
        ctx.fillStyle = '#fbbf24';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, b.radius * Math.max(0.45, Math.abs(Math.cos(time * 12))), b.radius, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-1.5, -b.radius * 0.45, 3, b.radius * 0.9);
      } else if (!b.fromPlayer && b.vfx === 'boss_orb') {
        ctx.fillStyle = b.color;
        ctx.globalAlpha = 0.38;
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 2.1, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#090a10';
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(-b.radius * 0.25, -b.radius * 0.25, b.radius * 0.32, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = b.glow || b.color;
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = b.fromPlayer ? b.color : '#fff';
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Beams (railgun with helical coils, lightning, boss lasers with luminous outer aura)
    for (const bm of state.beams) {
      const a = Math.max(0, Math.min(1, bm.life / (bm.maxLife || 0.24)));
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = a * 0.42;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = bm.width * 2.5;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.globalAlpha = a;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = bm.width;
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, bm.width * 0.42);
      ctx.stroke();
      if (bm.isRail) {
        const dx = bm.x2 - bm.x1;
        const dy = bm.y2 - bm.y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const steps = Math.min(28, Math.max(8, Math.floor(len / 24)));
        ctx.globalAlpha = a * 0.85;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.4, bm.width * 0.18);
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const wave = Math.sin(t * Math.PI * 6 - time * 36) * (bm.width * 0.95) * Math.sin(t * Math.PI);
          const px = bm.x1 + dx * t + nx * wave;
          const py = bm.y1 + dy * t + ny * wave;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // Slash arcs (multi-layered crescent energy wave)
    for (const s of state.slashes) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      const a = Math.max(0, s.life / s.maxLife);
      const sweepR = s.radius * (0.76 + (1 - a) * 0.18);
      ctx.lineCap = 'round';
      ctx.globalAlpha = a * 0.35;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 26 * a;
      ctx.beginPath(); ctx.arc(0, 0, sweepR, -s.arc * 0.56, s.arc * 0.56); ctx.stroke();
      ctx.globalAlpha = a * 0.92;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 14 * a;
      ctx.beginPath(); ctx.arc(0, 0, sweepR, -s.arc * 0.5, s.arc * 0.5); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4.5 * a;
      ctx.beginPath(); ctx.arc(0, 0, sweepR + 2, -s.arc * 0.44, s.arc * 0.44); ctx.stroke();
      ctx.restore();
    }

    // Shockwave rings
    for (const r of state.rings) {
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 4;
      ctx.globalAlpha = Math.max(0, r.life / 0.35);
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Burst particles (velocity-stretched glowing streaks + bouncing kill shatter shards)
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / (pt.maxLife || 0.3));
      ctx.save();
      ctx.globalAlpha = a;
      if (pt.kind === 'kill_shard') {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath(); ctx.ellipse(pt.x, pt.y + 4, pt.size * 0.65, pt.size * 0.3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.translate(pt.x, pt.y - (pt.z || 0));
        ctx.rotate(pt.rot || 0);
        ctx.fillStyle = pt.color || '#fde047';
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.72, pt.size * 0.6);
        ctx.lineTo(-pt.size * 0.72, pt.size * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        continue;
      }
      const spd = Math.hypot(pt.vx || 0, pt.vy || 0);
      if (pt.streak || spd > 125) {
        const len = Math.min(20, Math.max(5, spd * 0.048));
        const ang = Math.atan2(pt.vy || 0, pt.vx || 0);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1.6, pt.size * 0.72);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - Math.cos(ang) * len, pt.y - Math.sin(ang) * len);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.restore();
    }
  }

  function renderCitadelBuildOverlay(ctx, state, time) {
    const cb = state && state.citadelBuild;
    if (!cb || !state.currentRoom || state.currentRoom.type !== 'hub_citadel' || !XLY.City) return;
    const bnd = XLY.City.CITADEL_BOUNDS;
    const bDef = XLY.City.BUILDINGS[cb.buildingId];
    if (!bnd || !bDef) return;

    ctx.save();
    // Dashed buildable courtyard perimeter
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.48)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 7]);
    ctx.strokeRect(bnd.minX - 24, bnd.minY - 24, (bnd.maxX - bnd.minX) + 48, (bnd.maxY - bnd.minY) + 48);
    ctx.setLineDash([]);

    // Spacing clearance rings around existing buildings & fixed stations
    const minDist = XLY.City.BUILDING_MIN_DIST || 78;
    for (const ped of (state.currentRoom.pedestals || [])) {
      if (ped.npcType === 'citadel_building' && !(cb.mode === 'move' && ped.plotIdx === cb.plotIdx)) {
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(ped.x, ped.y, minDist * 0.5, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // Ghost preview of selected building
    const ok = Boolean(cb.valid);
    const pulse = 0.5 + 0.5 * Math.sin(time * 7.5);
    ctx.translate(cb.x, cb.y);
    ctx.fillStyle = ok ? `rgba(16, 185, 129, ${0.2 + pulse * 0.12})` : `rgba(244, 63, 94, ${0.22 + pulse * 0.14})`;
    ctx.strokeStyle = ok ? '#34d399' : '#fb7185';
    ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.arc(0, 0, 38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 0.85;
    ctx.font = '30px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(bDef.icon, 0, -4);
    ctx.globalAlpha = 1;
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.88)'; ctx.lineWidth = 3;
    const label = ok ? `${bDef.name} (可放置)` : (cb.reason || '不可放置');
    ctx.strokeText(label, 0, -46);
    ctx.fillStyle = ok ? '#6ee7b7' : '#fda4af';
    ctx.fillText(label, 0, -46);
    ctx.restore();

    // Compact bottom hint banner
    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 24, 0.84)';
    ctx.fillRect(C.CENTER_X - 210, C.CANVAS_H - 54, 420, 32);
    ctx.strokeStyle = ok ? 'rgba(52, 211, 153, 0.7)' : 'rgba(251, 113, 133, 0.7)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(C.CENTER_X - 210, C.CANVAS_H - 54, 420, 32);
    ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('移动鼠标自由选址 · 左键 / [E] 确认摆放 · 右键 / [Esc] 取消', C.CENTER_X, C.CANVAS_H - 38);
    ctx.restore();
  }

  function drawFishingOverlay(ctx, state, time) {
    const f = state.fishing;
    if (!f || !state.player) return;
    const p = state.player;
    const rodTipX = p.x + Math.cos(p.aimAngle) * 38;
    const rodTipY = p.y - 24 + Math.sin(p.aimAngle) * 18 - (f.phase === 'reeling' ? 8 : 0);

    ctx.save();
    // Bending wooden/carbon fishing rod
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 6);
    ctx.quadraticCurveTo(p.x + (rodTipX - p.x) * 0.5, rodTipY - 12, rodTipX, rodTipY);
    ctx.stroke();

    // Glowing fishing line to bobber
    const tension = (f.phase === 'bite' || f.phase === 'reeling') ? 0 : 18;
    ctx.strokeStyle = f.baitActive ? '#fde047' : '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.quadraticCurveTo((rodTipX + f.bobX) * 0.5, (rodTipY + f.bobY) * 0.5 + tension, f.bobX, f.bobY);
    ctx.stroke();

    // Bobber with plunge on bite
    const plunge = f.phase === 'bite' ? Math.sin(time * 28) * 5 + 5 : Math.sin(time * 5) * 2;
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(f.bobX, f.bobY + plunge, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(f.bobX, f.bobY + plunge + 2.5, 5, 0, Math.PI); ctx.fill();

    // Urgent bite alert!
    if (f.phase === 'bite') {
      const s = 1 + Math.sin(time * 26) * 0.2;
      ctx.save();
      ctx.translate(f.bobX, f.bobY - 40);
      ctx.scale(s, s);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.font = '900 32px sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('!', 0, 0);
      ctx.fillText('!', 0, 0);
      ctx.restore();
      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText('咬钩啦！按 [E] / 空格 / 点击!', f.bobX, f.bobY - 62);
    }

    // Diegetic in-world reeling timing bar floating above the bobber
    if (f.phase === 'reeling') {
      const bw = 180;
      const bh = 22;
      const bx = Math.max(24, Math.min(C.CANVAS_W - bw - 24, f.bobX - bw / 2));
      const by = Math.max(58, f.bobY - 56);
      ctx.fillStyle = 'rgba(10, 14, 24, 0.94)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      // Good zone
      ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.fillRect(bx + ((50 - f.goodHalf) / 100) * bw, by + 2, ((f.goodHalf * 2) / 100) * bw, bh - 4);
      // Perfect gold zone
      ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.fillRect(bx + ((50 - f.goldHalf) / 100) * bw, by + 2, ((f.goldHalf * 2) / 100) * bw, bh - 4);
      // Moving needle
      const nx = bx + (f.cursor / 100) * bw;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(nx - 3, by - 4, 6, bh + 8);
      ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText('瞄准金区 · 按 [E] / 空格 / 点击 提竿!', bx + bw / 2, by - 10);
    }

    // Parabolic leaping caught fish reveal with golden sunbeams!
    if (f.phase === 'catch_reveal' && f.catchResult && f.catchResult.ok && f.catchResult.fish) {
      const lp = Math.max(0, Math.min(1, f.fishLeapProgress || 0));
      const fx = f.bobX + (p.x - f.bobX) * lp;
      const fy = f.bobY + (p.y - 42 - f.bobY) * lp - Math.sin(lp * Math.PI) * 90;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        const a = time * 4 + (Math.PI * 2 / 8) * i;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); ctx.stroke();
      }
      ctx.font = '32px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f.catchResult.fish.icon, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawCookingOverlay(ctx, state, time) {
    const ck = state.cooking;
    if (!ck) return;
    ctx.save();
    if (ck.phase === 'toss_in') {
      const t = Math.max(0, Math.min(1, ck.timer / 0.62));
      const icons = [ck.meal.icon, '🍖', ck.spiced ? '🌶' : '🧂', '✨'];
      icons.forEach((ic, idx) => {
        const p = Math.max(0, Math.min(1, t * 1.25 - idx * 0.12));
        const x = ck.fromX + (ck.potX - ck.fromX) * p;
        const y = ck.fromY + (ck.potY - ck.fromY) * p - Math.sin(p * Math.PI) * (72 + idx * 14);
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ic, x, y);
      });
    } else if (ck.phase === 'simmer_flip') {
      const bw = 196;
      const bh = 22;
      const bx = ck.potX - bw / 2;
      const by = ck.potY - 76;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.68)';
      ctx.fillRect(bx + ((50 - ck.zoneHalf) / 100) * bw, by + 2, ((ck.zoneHalf * 2) / 100) * bw, bh - 4);
      const nx = bx + (ck.cursor / 100) * bw;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(nx - 3, by - 4, 6, bh + 8);
      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`🔥 翻炒火候 ${ck.stage}/${ck.totalStages} · 按 [E] / 空格 / 点击!`, ck.potX, by - 10);
    } else if (ck.phase === 'plate_reveal' && ck.meal) {
      const dy = ck.potY - 56 - Math.sin(time * 8) * 5;
      ctx.save();
      ctx.translate(ck.potX, dy);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 10; i++) {
        const a = time * 3.5 + (Math.PI * 2 / 10) * i;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18); ctx.lineTo(Math.cos(a) * 44, Math.sin(a) * 44); ctx.stroke();
      }
      ctx.font = '34px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ck.meal.icon, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawWorldAnimsAndOrbs(ctx, state, time) {
    // In-world scripted animations (hammer build, ritual celestial beam, scout sprint, campfire warmth)
    for (const a of (state.worldAnims || [])) {
      const frac = Math.max(0, Math.min(1, a.timer / (a.duration || 0.7)));
      ctx.save();
      if (a.kind === 'build_hammer') {
        ctx.translate(a.x, a.y);
        // Scaffold outline fading out as building pops in
        ctx.globalAlpha = (1 - frac) * 0.85;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.strokeRect(-34, -26, 68, 48);
        // Swinging hammer arc
        const swing = Math.sin(a.timer * 15) * 0.9;
        ctx.save();
        ctx.translate(18, -18);
        ctx.rotate(swing - 0.5);
        ctx.font = '28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🔨', 0, 0);
        ctx.restore();
      } else if (a.kind === 'ritual_channel') {
        ctx.translate(a.x, a.y);
        const rad = 28 + frac * 170;
        ctx.globalAlpha = (1 - frac) * 0.85;
        ctx.strokeStyle = a.color || '#c084fc';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = a.color || '#fde047';
        ctx.globalAlpha = (1 - frac) * 0.45;
        ctx.fillRect(-34 * (1 - frac * 0.4), -320, 68 * (1 - frac * 0.4), 340);
      } else if (a.kind === 'scout_sprint') {
        const sx = a.x + (a.toX - a.x) * frac;
        ctx.translate(sx, a.y);
        ctx.globalAlpha = 1 - frac * 0.6;
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🏃', 0, -Math.abs(Math.sin(frac * 18)) * 8);
      } else if (a.kind === 'campfire_warm') {
        ctx.translate(a.x, a.y);
        const rad = 20 + frac * 70;
        ctx.globalAlpha = (1 - frac) * 0.72;
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // Magnetized loot orbs flying into hero with soft glowing halos
    for (const orb of (state.lootOrbs || [])) {
      const oy = orb.y - (orb.z || 0);
      ctx.save();
      ctx.translate(orb.x, oy);
      ctx.fillStyle = orb.color || '#fde047';
      ctx.globalAlpha = 0.36;
      ctx.beginPath(); ctx.arc(0, 0, 14 + Math.sin(time * 12) * 2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.font = '16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(orb.icon || '✦', 0, 0);
      ctx.restore();
    }
  }

  function renderGame(ctx, state, time) {
    applyBackingTransform(ctx, C.CANVAS_W, C.CANVAS_H);
    const room = state.currentRoom;
    const floor = state.floor;
    if (!room || !floor) return;
    const biome = floor.biomeId === 'hub'
      ? { ambientType: 'embers', palette: XLY.HUB_THEME || XLY.BIOMES.vault.palette }
      : (XLY.BIOMES[floor.biomeId] || XLY.BIOMES.vault);

    ctx.save();
    // Directional camera kick + micro screen shake
    const kickX = state.camKickX || 0;
    const kickY = state.camKickY || 0;
    const shakeX = state.shake > 0.2 ? (Math.random() - 0.5) * state.shake * 1.4 : 0;
    const shakeY = state.shake > 0.2 ? (Math.random() - 0.5) * state.shake * 1.4 : 0;
    if (kickX || kickY || shakeX || shakeY) {
      ctx.translate(kickX + shakeX, kickY + shakeY);
    }

    renderRoom(ctx, room, floor.biomeId, state, time);

    const renderQuality = (XLY.Save && XLY.Save.data && XLY.Save.data.settings && XLY.Save.data.settings.renderQuality) || 'ultra';
    const lightingOn = !(XLY.Save && XLY.Save.data && XLY.Save.data.settings && XLY.Save.data.settings.lightingEnabled === false);
    if (lightingOn) {
      renderShadowsAndAO(ctx, state, room, time);
      renderDynamicLighting(ctx, state, room, biome, time, renderQuality);
      renderBloomAndShafts(ctx, state, room, biome, time, renderQuality);
    }

    // Biome atmospheric ambient particles + Dynamic AAA Weather Overlay
    const weather = state.weather || (XLY.City && XLY.City.pickWeatherForBiome ? XLY.City.pickWeatherForBiome(floor.biomeId) : null);
    ctx.save();
    for (let i = 0; i < 20; i++) {
      const pt = ambientParticles[i];
      const vy = biome.ambientType === 'embers' || biome.ambientType === 'blood' || biome.ambientType === 'void_ash' ? -28 : (biome.ambientType === 'snow' ? 28 : 12);
      const driftX = biome.ambientType === 'snow' ? time * 18 : (biome.ambientType === 'sparks' ? Math.sin(time * 8 + pt.phase) * 14 : Math.sin(time + pt.phase) * 24);
      const py = (pt.y + time * vy) % C.CANVAS_H;
      const y = py < 0 ? py + C.CANVAS_H : py;
      const x = (pt.x + driftX + C.CANVAS_W) % C.CANVAS_W;
      ctx.fillStyle = biome.palette.particleColor;
      ctx.beginPath(); ctx.arc(x, y, pt.r * 0.85, 0, Math.PI * 2); ctx.fill();
    }
    if (weather && weather.id !== 'clear') {
      if (weather.tint) {
        ctx.fillStyle = weather.tint;
        ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
      }
      if (weather.id === 'blood_rain' || weather.id === 'cyber_rain') {
        ctx.strokeStyle = weather.id === 'blood_rain' ? 'rgba(251, 113, 133, 0.36)' : 'rgba(56, 189, 248, 0.34)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let i = 0; i < 34; i++) {
          const rx = ((i * 97 + time * 190) % (C.CANVAS_W + 120)) - 60;
          const ry = ((i * 63 + time * 520) % (C.CANVAS_H + 80)) - 40;
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 9, ry + 22);
        }
        ctx.stroke();
      } else if (weather.id === 'ember_storm') {
        for (let i = 0; i < 24; i++) {
          const ex = ((i * 113 + time * 95) % C.CANVAS_W);
          const ey = C.CANVAS_H - ((i * 71 + time * 110) % C.CANVAS_H);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 146, 60, 0.6)' : 'rgba(253, 224, 71, 0.55)';
          ctx.beginPath(); ctx.arc(ex, ey, 1.8 + (i % 3) * 0.7, 0, Math.PI * 2); ctx.fill();
        }
      } else if (weather.id === 'aurora_pulse') {
        const ag = ctx.createLinearGradient(0, 0, C.CANVAS_W, 180);
        ag.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
        ag.addColorStop(0.5, `rgba(192, 132, 252, ${0.09 + 0.05 * Math.sin(time * 2)})`);
        ag.addColorStop(1, 'rgba(251, 113, 133, 0.07)');
        ctx.fillStyle = ag;
        ctx.fillRect(0, 0, C.CANVAS_W, 180);
      } else if (weather.id === 'acid_mist') {
        for (let i = 0; i < 6; i++) {
          const mx = ((i * 220 + time * 26) % (C.CANVAS_W + 240)) - 120;
          const my = 120 + (i % 3) * 210;
          const fg = ctx.createRadialGradient(mx, my, 10, mx, my, 130);
          fg.addColorStop(0, 'rgba(74, 222, 128, 0.09)');
          fg.addColorStop(1, 'rgba(74, 222, 128, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.arc(mx, my, 130, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();

    // Boss Dread Heartbeat Vignette
    const activeBoss = room.enemies.find((e) => e.isBoss && e.hp > 0);
    if (activeBoss) {
      const beatRate = activeBoss.phase === 2 ? 7.5 : 3.4;
      const intensity = (activeBoss.phase === 2 ? 0.34 : 0.16) + 0.12 * Math.abs(Math.sin(time * beatRate));
      ctx.save();
      ctx.strokeStyle = `rgba(220, 38, 38, ${intensity})`;
      ctx.lineWidth = activeBoss.phase === 2 ? 18 : 12;
      ctx.strokeRect(0, 0, C.CANVAS_W, C.CANVAS_H);
      ctx.restore();
    }

    // Soft atmospheric vignette (or tight lantern fog on darkness mutator)
    if (floor.mutator === 'darkness') {
      const dark = ctx.createRadialGradient(state.player.x, state.player.y, 120, state.player.x, state.player.y, 320);
      dark.addColorStop(0, 'rgba(0,0,0,0)');
      dark.addColorStop(0.65, 'rgba(3,4,10,0.48)');
      dark.addColorStop(1, 'rgba(2,3,8,0.88)');
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    } else {
      const vig = ctx.createRadialGradient(C.CENTER_X, C.CENTER_Y, 300, C.CENTER_X, C.CENTER_Y, 740);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.26)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
    }
    if (floor.mutator === 'blood_moon') {
      ctx.strokeStyle = `rgba(244, 63, 94, ${0.22 + 0.14 * Math.sin(time * 4)})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, C.CANVAS_W - 10, C.CANVAS_H - 10);
    }

    // Screen-edge Kill Confirm Vignette Pulse (elite takedown / multi-kill / streak milestone)
    if (state.killPulse && state.killPulse.timer > 0) {
      const kp = state.killPulse;
      const frac = Math.max(0, Math.min(1, kp.timer / (kp.maxTimer || 0.3)));
      ctx.save();
      ctx.strokeStyle = kp.color || '#fde047';
      ctx.globalAlpha = frac * (kp.intensity || 0.28);
      ctx.lineWidth = 16 * frac + 6;
      ctx.strokeRect(4, 4, C.CANVAS_W - 8, C.CANVAS_H - 8);
      ctx.restore();
    }

    // Boss Final-Blow Indie Kill-Cam (dramatic letterbox, radial speed-lines & EXECUTION slash banner)
    if (state.bossKillCam && state.bossKillCam.timer > 0) {
      const kc = state.bossKillCam;
      const frac = Math.max(0, Math.min(1, kc.timer / (kc.maxTimer || 1.45)));
      const fade = frac < 0.28 ? frac / 0.28 : (frac > 0.85 ? (1 - frac) / 0.15 : 1);
      ctx.save();
      // Cinematic top/bottom letterbox bars
      const barH = Math.round(44 * Math.min(1, fade * 1.4));
      ctx.fillStyle = `rgba(4, 5, 10, ${0.82 * fade})`;
      ctx.fillRect(0, 0, C.CANVAS_W, barH);
      ctx.fillRect(0, C.CANVAS_H - barH, C.CANVAS_W, barH);
      // Radial golden impact speed-lines centered on boss corpse
      ctx.globalAlpha = 0.42 * fade;
      ctx.strokeStyle = kc.color || '#fde047';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 / 18) * i + time * 0.4;
        ctx.beginPath();
        ctx.moveTo(kc.x + Math.cos(a) * 110, kc.y + Math.sin(a) * 110);
        ctx.lineTo(kc.x + Math.cos(a) * 620, kc.y + Math.sin(a) * 620);
        ctx.stroke();
      }
      // Stylized Execution Banner
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(10, 8, 16, 0.78)';
      ctx.fillRect(0, C.CENTER_Y - 38, C.CANVAS_W, 76);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(0, C.CENTER_Y - 38, C.CANVAS_W, 3);
      ctx.fillRect(0, C.CENTER_Y + 35, C.CANVAS_W, 3);
      ctx.textAlign = 'center';
      ctx.font = '900 32px "Microsoft YaHei", sans-serif';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 6;
      const kcTxt = `⚔ 领主讨伐 · ${kc.name} 陨落！`;
      ctx.strokeText(kcTxt, C.CENTER_X, C.CENTER_Y + 8);
      ctx.fillStyle = '#fde047';
      ctx.fillText(kcTxt, C.CENTER_X, C.CENTER_Y + 8);
      ctx.restore();
    }

    // Slow-mo / Overdrive edge tint
    if (state.slowMoTimer > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, C.CANVAS_W - 10, C.CANVAS_H - 10);
    } else if (state.player.overdriveTimer > 0) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, C.CANVAS_W - 8, C.CANVAS_H - 8);
    }

    // Kill-streak Combo & Frenzy minimal indicator
    if ((state.mode === 'playing' || state.mode === 'hub') && state.player && ((state.player.combo || 0) >= 2 || (state.player.frenzyStacks || 0) > 0)) {
      const p = state.player;
      const cx = C.CANVAS_W - 224;
      const cy = 54;
      ctx.save();
      ctx.textAlign = 'right';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      if ((p.combo || 0) >= 2) {
        const ratio = Math.max(0, Math.min(1, (p.comboTimer || 0) / 4.0));
        const label = `x${p.combo} 连杀`;
        ctx.font = '800 18px "Microsoft YaHei", sans-serif';
        ctx.strokeStyle = 'rgba(0,0,0,0.88)';
        ctx.lineWidth = 3;
        ctx.strokeText(label, cx, cy);
        ctx.fillStyle = p.combo >= 15 ? '#fb7185' : (p.combo >= 5 ? '#f4d29b' : '#ece8df');
        ctx.fillText(label, cx, cy);
        ctx.fillStyle = 'rgba(10,12,16,0.72)';
        ctx.fillRect(cx - 88, cy + 5, 88, 3);
        ctx.fillStyle = p.combo >= 15 ? '#fb7185' : '#d98a2b';
        ctx.fillRect(cx - 88 * ratio, cy + 5, 88 * ratio, 3);
      }
      if ((p.frenzyStacks || 0) > 0) {
        ctx.font = '700 11px "Microsoft YaHei", sans-serif';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 2.5;
        ctx.strokeText(`狂热 ${p.frenzyStacks}/10`, cx, cy + 20);
        ctx.fillStyle = '#fb923c';
        ctx.fillText(`狂热 ${p.frenzyStacks}/10`, cx, cy + 20);
      }
      ctx.restore();
    }

    // Floating texts (enhanced styling for 5-6 digit damage & crits)
    for (const f of state.floatingTexts) {
      ctx.save();
      const lifeRatio = Math.max(0, Math.min(1, f.life / (f.maxLife || 0.9)));
      ctx.globalAlpha = Math.max(0, Math.min(1, lifeRatio * 1.45));
      const popScale = lifeRatio > 0.82 ? 1 + (lifeRatio - 0.82) * 1.1 : 1;
      ctx.translate(f.x, f.y);
      ctx.scale(popScale, popScale);
      ctx.font = `900 ${f.size}px "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      if (f.color === '#fde047' && f.size >= 16) {
        // Fast crisp outer halo replacing expensive per-frame shadowBlur
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.44)';
        ctx.lineWidth = 7;
        ctx.strokeText(f.text, 0, 0);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.92)';
      ctx.lineWidth = f.size >= 16 ? 4 : 3.5;
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }

    // Hit-marker X flash (world target + desktop crosshair)
    if (state.hitMarker && state.hitMarker.timer > 0) {
      const hm = state.hitMarker;
      const frac = Math.max(0, hm.timer / (hm.maxTimer || 0.14));
      const drawX = (cx, cy, scale) => {
        const inner = (4 + (1 - frac) * 4) * scale;
        const outer = (11 + (1 - frac) * 6) * scale;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.globalAlpha = Math.min(1, frac * 1.3);
        ctx.strokeStyle = hm.crit ? '#fde047' : '#ffffff';
        ctx.lineWidth = hm.crit ? 3 : 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-outer, -outer); ctx.lineTo(-inner, -inner);
        ctx.moveTo(outer, -outer); ctx.lineTo(inner, -inner);
        ctx.moveTo(-outer, outer); ctx.lineTo(-inner, inner);
        ctx.moveTo(outer, outer); ctx.lineTo(inner, inner);
        ctx.stroke();
        ctx.restore();
      };
      drawX(hm.x, hm.y, hm.crit ? 1.25 : 0.95);
      if (!state.isTouchMode && state.mouse) {
        drawX(state.mouse.x, state.mouse.y, hm.crit ? 1.15 : 0.9);
      }
    }

    // In-World Activity Overlays: Fishing, Cooking, Hammer/Ritual Animations & Magnetized Loot Orbs
    drawFishingOverlay(ctx, state, time);
    drawCookingOverlay(ctx, state, time);
    renderCitadelBuildOverlay(ctx, state, time);
    drawWorldAnimsAndOrbs(ctx, state, time);

    // Zone Transition Smooth Iris/Wipe & Arrival Ribbon
    if (state.zoneTransition) {
      const zt = state.zoneTransition;
      const frac = Math.max(0, Math.min(1, zt.timer / (zt.duration || 0.95)));
      if (frac < 0.36) {
        const a = (1 - frac / 0.36) * 0.72;
        ctx.save();
        ctx.fillStyle = `rgba(6, 9, 16, ${a})`;
        ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);
        ctx.restore();
      }
      if (zt.title) {
        const ribA = frac < 0.2 ? frac / 0.2 : (frac > 0.76 ? (1 - frac) / 0.24 : 1);
        const ry = 104 - (1 - ribA) * 14;
        ctx.save();
        ctx.globalAlpha = ribA;
        ctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
        ctx.fillRect(C.CENTER_X - 180, ry - 26, 360, 52);
        ctx.fillStyle = zt.color || '#fde047';
        ctx.fillRect(C.CENTER_X - 180, ry - 26, 360, 2.5);
        ctx.fillRect(C.CENTER_X - 180, ry + 24, 360, 2.5);
        ctx.textAlign = 'center';
        ctx.font = '900 18px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = zt.color || '#fde047';
        ctx.fillText(zt.title, C.CENTER_X, ry - 2);
        ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(zt.sub || '', C.CENTER_X, ry + 16);
        ctx.restore();
      }
    }

    // Tactical crosshair reticle (desktop) or directional arc (touch)
    const isActivePlay = state.mode === 'playing' || state.mode === 'hub';
    if (isActivePlay && state.isTouchMode && state.player) {
      const p = state.player;
      const aimColor = p.overdriveTimer > 0 ? '#fbbf24' : '#38bdf8';
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.aimAngle);
      ctx.strokeStyle = aimColor;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(0, 0, 30, -0.45, 0.45);
      ctx.stroke();
      ctx.fillStyle = aimColor;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.moveTo(39, 0);
      ctx.lineTo(31, -5.5);
      ctx.lineTo(31, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (isActivePlay && state.mouse) {
      const mx = state.mouse.x;
      const my = state.mouse.y;
      const bloom = Math.min(12, (state.player && state.player.recoil ? state.player.recoil * 1.15 : 0));
      const isCritHit = Boolean(state.hitMarker && state.hitMarker.timer > 0 && state.hitMarker.crit);
      ctx.save();
      ctx.translate(mx, my);
      ctx.strokeStyle = isCritHit ? '#fde047' : (state.player.overdriveTimer > 0 ? '#fbbf24' : '#38bdf8');
      ctx.lineWidth = isCritHit ? 2.4 : 2;
      ctx.beginPath(); ctx.arc(0, 0, 8 + bloom * 0.55, 0, Math.PI * 2); ctx.stroke();
      const inner = 5 + bloom * 0.55;
      const outer = 13 + bloom * 0.9;
      ctx.beginPath();
      ctx.moveTo(-outer, 0); ctx.lineTo(-inner, 0);
      ctx.moveTo(inner, 0); ctx.lineTo(outer, 0);
      ctx.moveTo(0, -outer); ctx.lineTo(0, -inner);
      ctx.moveTo(0, inner); ctx.lineTo(0, outer);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Character-signature cinematic defeat overlay
    if (state.mode === 'defeating' && state.defeatFx) {
      const dfx = state.defeatFx;
      const prog = 1 - Math.max(0, dfx.timer / (dfx.maxTimer || 1.35));
      ctx.save();
      // Deepening dark-crimson spotlight vignette focused on the fallen hero
      const dv = ctx.createRadialGradient(dfx.x, dfx.y, 40, dfx.x, dfx.y, C.CANVAS_W * 0.68);
      dv.addColorStop(0, `rgba(10, 6, 14, ${0.15 + prog * 0.35})`);
      dv.addColorStop(0.55, `rgba(28, 6, 14, ${0.42 + prog * 0.4})`);
      dv.addColorStop(1, `rgba(4, 3, 8, ${0.72 + prog * 0.24})`);
      ctx.fillStyle = dv;
      ctx.fillRect(0, 0, C.CANVAS_W, C.CANVAS_H);

      // Character-specific flying shards (ribbons / sword petals / glitch pixels / armor plates / shadow feathers)
      for (const sh of (dfx.shards || [])) {
        const sa = Math.max(0, sh.life / (sh.maxLife || 1.4));
        ctx.save();
        ctx.globalAlpha = Math.min(1, sa * 1.3);
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = sh.color;
        if (sh.shape === 'blade_petal') {
          ctx.beginPath(); ctx.moveTo(sh.size * 1.3, 0); ctx.lineTo(0, -sh.size * 0.4); ctx.lineTo(-sh.size * 1.1, 0); ctx.lineTo(0, sh.size * 0.4); ctx.closePath(); ctx.fill();
        } else if (sh.shape === 'ribbon') {
          ctx.fillRect(-sh.size * 1.2, -sh.size * 0.28, sh.size * 2.4, sh.size * 0.56);
        } else if (sh.shape === 'glitch') {
          ctx.fillRect(-sh.size * 0.6, -sh.size * 0.6, sh.size * 1.2, sh.size * 0.75);
        } else if (sh.shape === 'feather') {
          ctx.beginPath(); ctx.ellipse(0, 0, sh.size * 1.3, sh.size * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillRect(-sh.size * 0.7, -sh.size * 0.5, sh.size * 1.4, sh.size);
        }
        ctx.restore();
      }

      // Dramatic central defeat banner
      const textAlpha = Math.min(1, prog * 2.2);
      ctx.globalAlpha = textAlpha;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.font = '900 44px "Microsoft YaHei", sans-serif';
      ctx.strokeStyle = 'rgba(0,0,0,0.92)';
      ctx.lineWidth = 7;
      ctx.strokeText('战  败', C.CENTER_X, C.CENTER_Y - 12);
      ctx.fillStyle = dfx.primary || '#ef4444';
      ctx.fillText('战  败', C.CENTER_X, C.CENTER_Y - 12);

      ctx.font = '700 18px "Microsoft YaHei", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeText(dfx.quote || '征途暂歇…', C.CENTER_X, C.CENTER_Y + 28);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(dfx.quote || '征途暂歇…', C.CENTER_X, C.CENTER_Y + 28);
      ctx.restore();
    }

    ctx.restore();
  }

  function renderMinimap(ctx, floor, currentKey, mutator, state) {
    const w = C.MINIMAP_W || 168;
    const h = C.MINIMAP_H || 126;
    applyBackingTransform(ctx, w, h);
    ctx.clearRect(0, 0, w, h);
    if (!floor) return;

    // Live Survivor.io Radar during Endless Swarm Arena!
    const activeRoom = floor.rooms && floor.rooms[currentKey];
    if ((floor.isPvp || (activeRoom && activeRoom.type === 'pvp_arena')) && state && state.mp) {
      ctx.fillStyle = 'rgba(12, 16, 28, 0.88)';
      ctx.fillRect(4, 4, w - 8, h - 8);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      const mapX = (wx) => 8 + ((wx - C.ROOM_MIN_X) / Math.max(1, C.ROOM_MAX_X - C.ROOM_MIN_X)) * (w - 16);
      const mapY = (wy) => 8 + ((wy - C.ROOM_MIN_Y) / Math.max(1, C.ROOM_MAX_Y - C.ROOM_MIN_Y)) * (h - 16);
      if (state.mp.stormActive) {
        const rx = ((state.mp.stormRadius || 95) / Math.max(1, C.ROOM_MAX_X - C.ROOM_MIN_X)) * (w - 16);
        const ry = ((state.mp.stormRadius || 95) / Math.max(1, C.ROOM_MAX_Y - C.ROOM_MIN_Y)) * (h - 16);
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(mapX(C.CENTER_X), mapY(C.CENTER_Y), rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      }
      for (const pk of (state.mp.pvpPickups || [])) {
        ctx.fillStyle = pk.color || '#fde047';
        ctx.fillRect(mapX(pk.x) - 2, mapY(pk.y) - 2, 4, 4);
      }
      if (state.mp.partner) {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath(); ctx.arc(mapX(state.mp.partner.x), mapY(state.mp.partner.y), 3.8, 0, Math.PI * 2); ctx.fill();
      }
      if (state.player) {
        ctx.fillStyle = '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(mapX(state.player.x), mapY(state.player.y), 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.font = 'bold 9px sans-serif';
      ctx.fillStyle = '#bae6fd';
      ctx.textAlign = 'left';
      ctx.fillText(`PVP R${state.mp.round || 1} (${state.mp.p1Wins || 0}:${state.mp.p2Wins || 0})`, 9, 14);
      return;
    }
    if (floor.isEndless && activeRoom && activeRoom.type === 'endless_arena' && state) {
      ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
      ctx.fillRect(4, 4, w - 8, h - 8);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      const mapX = (wx) => 8 + ((wx - C.ROOM_MIN_X) / Math.max(1, C.ROOM_MAX_X - C.ROOM_MIN_X)) * (w - 16);
      const mapY = (wy) => 8 + ((wy - C.ROOM_MIN_Y) / Math.max(1, C.ROOM_MAX_Y - C.ROOM_MIN_Y)) * (h - 16);
      for (const pk of (activeRoom.pickups || [])) {
        if (pk.kind === 'xp_gem' || pk.kind === 'magnet' || pk.kind === 'nuke') {
          ctx.fillStyle = pk.kind === 'magnet' ? '#fde047' : (pk.kind === 'nuke' ? '#fb923c' : '#38bdf8');
          ctx.fillRect(mapX(pk.x) - 1.5, mapY(pk.y) - 1.5, 3, 3);
        }
      }
      for (const e of (activeRoom.enemies || [])) {
        if (e.hp <= 0) continue;
        ctx.fillStyle = e.isBoss ? '#fde047' : (e.isElite ? '#fb923c' : '#f43f5e');
        const sz = e.isBoss ? 4.5 : (e.isElite ? 3 : 2.2);
        ctx.beginPath(); ctx.arc(mapX(e.x), mapY(e.y), sz, 0, Math.PI * 2); ctx.fill();
      }
      if (state.player) {
        ctx.fillStyle = '#6ee7b7';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(mapX(state.player.x), mapY(state.player.y), 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.font = 'bold 9px sans-serif';
      ctx.fillStyle = '#e9d5ff';
      ctx.textAlign = 'left';
      ctx.fillText(`雷达 W${(state.endless && state.endless.wave) || floor.endlessFloor || 1}`, 9, 14);
      return;
    }

    const rooms = Object.values(floor.rooms);
    let minX = 99; let maxX = -99; let minY = 99; let maxY = -99;
    for (const r of rooms) {
      if (r.type === 'secret' && !r.visited) continue;
      if (r.gx < minX) minX = r.gx;
      if (r.gx > maxX) maxX = r.gx;
      if (r.gy < minY) minY = r.gy;
      if (r.gy > maxY) maxY = r.gy;
    }
    const cols = Math.max(1, maxX - minX + 1);
    const rows = Math.max(1, maxY - minY + 1);
    const gap = cols >= 6 || rows >= 5 ? 3 : 4;
    const cellW = Math.min(24, Math.floor((w - 10 - (cols - 1) * gap) / cols));
    const cellH = Math.min(18, Math.floor((h - 10 - (rows - 1) * gap) / rows));
    const totalW = cols * cellW + (cols - 1) * gap;
    const totalH = rows * cellH + (rows - 1) * gap;
    const offX = (w - totalW) / 2;
    const offY = (h - totalH) / 2;

    const adjacentSet = new Set();
    for (const r of rooms) {
      if (!r.visited) continue;
      Object.values(r.doors).forEach((d) => {
        if (d.revealed) adjacentSet.add(d.target);
      });
    }

    for (const r of rooms) {
      if (!r.visited && !adjacentSet.has(r.key)) continue;
      if (r.type === 'secret' && !r.visited) continue;
      const rx = Math.round(offX + (r.gx - minX) * (cellW + gap)) + 0.5;
      const ry = Math.round(offY + (r.gy - minY) * (cellH + gap)) + 0.5;
      const isCur = r.key === currentKey;
      ctx.fillStyle = isCur ? '#fbbf24' : (r.visited ? '#475569' : '#1e293b');
      ctx.strokeStyle = isCur ? '#fff' : (r.type === 'boss' ? '#ef4444' : r.type === 'gauntlet' ? '#fb923c' : r.type === 'treasure' ? '#fbbf24' : r.type === 'shop' ? '#38bdf8' : 'rgba(255,255,255,0.28)');
      ctx.lineWidth = isCur ? 1.8 : 1;
      ctx.fillRect(rx, ry, cellW, cellH);
      ctx.strokeRect(rx, ry, cellW, cellH);

      ctx.font = `bold ${Math.max(8, Math.min(10, cellH - 6))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isCur ? '#111' : '#fff';
      if (!r.visited && mutator === 'blind_map') ctx.fillText('?', rx + cellW / 2, ry + cellH / 2 + 1);
      else if (r.type === 'boss') ctx.fillText('☠', rx + cellW / 2, ry + cellH / 2 + 1);
      else if (r.type === 'gauntlet') ctx.fillText('🏟', rx + cellW / 2, ry + cellH / 2 + 1);
      else if (r.type === 'treasure') ctx.fillText('◆', rx + cellW / 2, ry + cellH / 2 + 1);
      else if (r.type === 'shop') ctx.fillText('$', rx + cellW / 2, ry + cellH / 2 + 1);
      else if (r.type === 'altar') ctx.fillText('✦', rx + cellW / 2, ry + cellH / 2 + 1);
      else if (r.type === 'campfire') ctx.fillText('🔥', rx + cellW / 2, ry + cellH / 2 + 1);
      else if (r.type === 'mystery') ctx.fillText('?', rx + cellW / 2, ry + cellH / 2 + 1);
      else if (r.type === 'elite') ctx.fillText('★', rx + cellW / 2, ry + cellH / 2 + 1);
    }
  }

  const INTRO_DURATION = 4.25;

  function drawIntroSplash(ctx, w, h, elapsed, charId) {
    applyBackingTransform(ctx, w, h);
    const t = Math.max(0, elapsed || 0);
    const cx = w * 0.5;
    const cy = h * 0.5;

    // Subtle impact shake right on slash (2.25s) and rift burst (0.85s)
    let sx = 0; let sy = 0;
    if (t > 2.22 && t < 2.65) {
      const mag = (1 - (t - 2.22) / 0.43) * 14;
      sx = Math.sin(t * 95) * mag;
      sy = Math.cos(t * 112) * mag * 0.7;
    } else if (t > 0.78 && t < 1.08) {
      const mag = (1 - (t - 0.78) / 0.3) * 6;
      sx = Math.sin(t * 80) * mag;
      sy = Math.cos(t * 88) * mag;
    }

    ctx.save();
    ctx.translate(sx, sy);

    // 1) Deep obsidian apocalypse sky with subtle crimson abyss glow
    const bg = ctx.createRadialGradient(cx, cy * 0.92, 30, cx, cy, w * 0.78);
    const bgWarm = Math.min(1, t / 1.4);
    bg.addColorStop(0, `rgba(${Math.round(52 * bgWarm)}, ${Math.round(14 * bgWarm)}, ${Math.round(24 * bgWarm)}, 1)`);
    bg.addColorStop(0.55, '#0b0a12');
    bg.addColorStop(1, '#030407');
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, w + 40, h + 40);

    // 2) Phase 1 (0.0s - 1.35s): Abyssal Rift Tear + jagged lightning cracks
    const riftAlpha = t < 1.15 ? Math.min(1, t / 0.45) : Math.max(0, 1 - (t - 1.15) / 0.65);
    if (riftAlpha > 0.01) {
      const riftProg = Math.min(1, t / 0.85);
      const halfSpan = w * 0.46 * riftProg;
      ctx.save();
      ctx.globalAlpha = riftAlpha;
      // Outer crimson crack bloom
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 14 * (0.4 + riftProg * 0.6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - halfSpan, cy + 16);
      for (let i = 1; i <= 12; i++) {
        const px = (cx - halfSpan) + (halfSpan * 2) * (i / 12);
        const py = cy + Math.sin(i * 2.3) * 18 * (1 - Math.abs(i / 6 - 1)) - (i - 6) * 2.5;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Vertical tear burst at 0.75s
      if (t > 0.7) {
        const bp = Math.min(1, (t - 0.7) / 0.35);
        const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 260 * bp);
        rg.addColorStop(0, 'rgba(255,255,255,0.92)');
        rg.addColorStop(0.25, 'rgba(251,191,36,0.55)');
        rg.addColorStop(0.65, 'rgba(225,29,72,0.22)');
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.arc(cx, cy, 260 * bp, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // 3) Phase 2 (0.95s - 3.6s): Volumetric god-rays + Hero Silhouette Ignition
    if (t > 0.92) {
      const heroIn = Math.min(1, (t - 0.92) / 0.65);
      const heroFade = t > 2.25 ? Math.max(0.24, 1 - (t - 2.25) / 0.55) : 1;
      ctx.save();
      // God-rays behind hero
      ctx.globalAlpha = heroIn * 0.24 * heroFade;
      for (let i = 0; i < 6; i++) {
        const ang = -0.55 + i * 0.22 + Math.sin(t * 0.7 + i) * 0.04;
        ctx.save();
        ctx.translate(cx, -40);
        ctx.rotate(ang);
        const rayG = ctx.createLinearGradient(0, 0, 0, h * 1.2);
        rayG.addColorStop(0, i % 2 === 0 ? '#fbbf24' : '#38bdf8');
        rayG.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rayG;
        ctx.beginPath();
        ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.lineTo(95, h * 1.2); ctx.lineTo(-95, h * 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Twin rotating energy lock rings
      ctx.save();
      ctx.translate(cx, cy + 8);
      ctx.globalAlpha = heroIn * 0.75 * heroFade;
      ctx.rotate(t * 1.3);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([18, 12]);
      ctx.beginPath(); ctx.arc(0, 0, 126 - (1 - heroIn) * 65, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(-t * 2.4);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 16]);
      ctx.beginPath(); ctx.arc(0, 0, 160 - (1 - heroIn) * 85, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Scaled hero sprite descending into spotlight
      if (XLY.Sprites && XLY.Sprites.drawPlayer) {
        const dropY = cy + 28 - Math.pow(1 - heroIn, 2) * 140;
        const activeCid = charId || (XLY.Save && XLY.Save.data && XLY.Save.data.characterId) || 'vanguard';
        const cDef = (XLY.CHARACTERS && XLY.CHARACTERS[activeCid]) || null;
        const startWep = (cDef && cDef.startWeapons && XLY.WEAPONS && XLY.WEAPONS[cDef.startWeapons[0]]) || (XLY.WEAPONS && XLY.WEAPONS.pulse_pistol);
        const mockHero = {
          characterId: activeCid,
          x: 0, y: 0, vx: 60, vy: 0,
          aimAngle: -0.18 + Math.sin(t * 2) * 0.04,
          recoil: t > 1.72 && t < 1.9 ? 7 : 0,
          muzzleFlash: t > 1.72 && t < 1.95 ? 0.068 : 0,
          muzzleColor: '#fde047',
          weapons: startWep ? [startWep] : [],
          activeWeaponIdx: 0,
          invulnTimer: 0, hitFlash: 0, dodgeTimer: 0, overdriveTimer: t > 1.65 ? 2 : 0,
          afterimages: [],
          scarf: [
            { x: 0, y: 0 },
            { x: -16, y: 3 + Math.sin(t * 7) * 3 },
            { x: -34, y: 6 + Math.sin(t * 7 - 0.8) * 5 },
            { x: -52, y: 8 + Math.sin(t * 7 - 1.6) * 6 },
            { x: -68, y: 10 + Math.sin(t * 7 - 2.4) * 7 }
          ]
        };
        ctx.save();
        ctx.translate(cx, dropY);
        ctx.scale(2.85, 2.85);
        ctx.globalAlpha = heroIn * heroFade;
        XLY.Sprites.drawPlayer(ctx, mockHero, t);
        ctx.restore();
      }
      ctx.restore();
    }

    // 4) Phase 3 (2.18s - 4.25s): Diagonal Cyber-Gold Slash + Title Slam
    if (t > 2.16 && t < 2.85) {
      const sp = (t - 2.16) / 0.69;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - sp);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 34 * (1 - sp);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.06, h * 0.78);
      ctx.lineTo(w * 0.94, h * 0.22);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 10 * (1 - sp);
      ctx.stroke();
      ctx.restore();
    }

    if (t >= 2.22) {
      const titleP = Math.min(1, (t - 2.22) / 0.34);
      const scale = 1.48 - 0.48 * (1 - Math.pow(1 - titleP, 3));
      ctx.save();
      ctx.translate(cx, cy - 12);
      ctx.scale(scale, scale);
      ctx.globalAlpha = titleP;

      // Shockwave ring behind title
      if (t < 3.1) {
        const rp = (t - 2.22) / 0.88;
        ctx.strokeStyle = `rgba(251, 191, 36, ${Math.max(0, 0.8 - rp * 0.8)})`;
        ctx.lineWidth = 5 * (1 - rp) + 1;
        ctx.beginPath(); ctx.arc(0, 0, 50 + rp * 310, 0, Math.PI * 2); ctx.stroke();
      }

      // Emblem kicker
      ctx.font = '800 13px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('APOCALYPSE ROGUELIKE · 末世动作肉鸽', 0, -56);

      // Metallic Main Title
      ctx.font = '900 76px "Microsoft YaHei", "PingFang SC", sans-serif';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(0,0,0,0.92)';
      ctx.lineWidth = 10;
      ctx.strokeText('末世地牢', 0, 12);
      const tg = ctx.createLinearGradient(0, -42, 0, 26);
      tg.addColorStop(0, '#fffbeb');
      tg.addColorStop(0.45, '#fbbf24');
      tg.addColorStop(1, '#e11d48');
      ctx.fillStyle = tg;
      ctx.fillText('末世地牢', 0, 12);

      // Tagline reveal
      if (t > 2.52) {
        const tagA = Math.min(1, (t - 2.52) / 0.45);
        ctx.globalAlpha = tagA;
        ctx.font = '700 18px "Microsoft YaHei", sans-serif';
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.lineWidth = 4;
        const tagline = '神明已死，纪元成灰——以熵为刃，轰穿深渊';
        ctx.strokeText(tagline, 0, 60);
        ctx.fillStyle = '#fde68a';
        ctx.fillText(tagline, 0, 60);
      }
      ctx.restore();
    }

    // 5) Drifting Ember Sparks throughout intro
    ctx.save();
    for (let i = 0; i < 36; i++) {
      const pt = ambientParticles[i % ambientParticles.length];
      const py = (pt.y - t * (65 + (i % 5) * 18)) % h;
      const y = py < 0 ? py + h : py;
      const x = (pt.x + Math.sin(t * 2.5 + i) * 32 + w) % w;
      ctx.fillStyle = i % 3 === 0 ? '#38bdf8' : (i % 2 === 0 ? '#fbbf24' : '#fb7185');
      ctx.globalAlpha = 0.5 + 0.35 * Math.sin(t * 5 + i);
      ctx.beginPath(); ctx.arc(x, y, pt.r * 0.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 6) Phase 4 (3.55s - 4.25s): Seamless Golden-Ember Dissolve Out
    if (t > 3.55) {
      const outP = Math.min(1, (t - 3.55) / 0.7);
      ctx.fillStyle = `rgba(8, 9, 14, ${outP})`;
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }

    ctx.restore();

    // Skip hint (unshaken)
    if (t > 0.3 && t < 3.9) {
      ctx.save();
      ctx.font = '600 13px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = `rgba(226, 232, 240, ${0.45 + 0.25 * Math.sin(t * 4)})`;
      ctx.fillText('点击屏幕或按任意键跳过 ›', w - 26, h - 22);
      ctx.restore();
    }
  }

  XLY.Renderer = {
    INTRO_DURATION,
    computeRenderScale,
    applyBackingTransform,
    drawTitleBackdrop,
    drawIntroSplash,
    renderGame,
    renderMinimap,
    drawGlow,
    clearCaches,
    getPerfStats
  };
})(globalThis);
