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
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.44, 30, w * 0.5, h * 0.5, w * 0.65);
    grad.addColorStop(0, '#2a1816');
    grad.addColorStop(0.5, '#11101d');
    grad.addColorStop(1, '#05060b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Perspective stone grid silhouettes
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.06)';
    ctx.lineWidth = 1;
    const step = 64;
    const drift = (time * 12) % step;
    for (let x = -step + drift; x < w + step; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = -step + drift * 0.5; y < h + step; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Subtle ruined archway emblem behind title
    ctx.save();
    ctx.translate(w * 0.5, h * 0.48);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 210 + Math.sin(time * 0.9) * 8, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(168, 85, 247, 0.12)';
    ctx.beginPath(); ctx.arc(0, 0, 270, time * 0.08, time * 0.08 + Math.PI * 1.4); ctx.stroke();
    ctx.restore();

    // Floating embers
    for (const pt of ambientParticles) {
      const py = (pt.y - time * (18 + pt.r * 5)) % h;
      const y = py < 0 ? py + h : py;
      const x = pt.x + Math.sin(time + pt.phase) * 20;
      const a = 0.25 + 0.35 * Math.sin(time * 2.4 + pt.phase);
      ctx.fillStyle = pt.r > 3 ? `rgba(251, 146, 60, ${a})` : `rgba(192, 132, 252, ${a * 0.85})`;
      ctx.beginPath(); ctx.arc(x, y, pt.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function renderRoom(ctx, room, biomeId, state, time) {
    XLY.Sprites.drawRoomArchitecture(ctx, room, biomeId, time);

    // Delayed mortar hazard circles
    for (const h of state.hazards) {
      const prog = 1 - Math.max(0, h.timer / h.maxTimer);
      ctx.save();
      ctx.strokeStyle = h.color || '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = h.color || '#ef4444';
      ctx.globalAlpha = 0.18 + prog * 0.28;
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r * prog, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Laser telegraph warning lines
    for (const tl of state.telegraphs) {
      ctx.save();
      ctx.strokeStyle = tl.color || '#ef4444';
      ctx.setLineDash([10, 6]);
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tl.x + Math.cos(tl.angle) * 900, tl.y + Math.sin(tl.angle) * 900);
      ctx.stroke();
      ctx.restore();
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

    // Y-sorted render list (props, pedestals, pickups, enemies, player)
    const drawList = [];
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
      drawList.push({ y: e.y, fn: () => e.isDummy ? XLY.Sprites.drawDummy(ctx, e, time) : (e.isBoss ? XLY.Sprites.drawBoss(ctx, e, time) : XLY.Sprites.drawEnemy(ctx, e, time)) });
    }
    drawList.push({ y: state.player.y, fn: () => XLY.Sprites.drawPlayer(ctx, state.player, time) });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.fn();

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

    // Hub floating custom hero nameplate & NPC speech bubble
    if (room.type === 'hub' && state.player) {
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
      ctx.restore();

      if (XLY.Hub && XLY.Hub.getNearbySpeech) {
        const speaker = XLY.Hub.getNearbySpeech(room, state.player);
        if (speaker && speaker.speech) {
          ctx.save();
          ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
          const tw = ctx.measureText(speaker.speech).width + 20;
          const bx = Math.max(tw / 2 + 12, Math.min(C.CANVAS_W - tw / 2 - 12, speaker.x));
          const by = Math.max(54, speaker.y - 68);
          ctx.fillStyle = 'rgba(10, 14, 24, 0.92)';
          ctx.strokeStyle = speaker.color || '#fbbf24';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(bx - tw / 2, by - 14, tw, 28, 8) : ctx.rect(bx - tw / 2, by - 14, tw, 28);
          ctx.fill();
          ctx.stroke();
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

    // Bullets
    for (const b of room.bullets) {
      // Luminous motion trail for player projectiles
      if (b.fromPlayer && b.trail && b.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < b.trail.length; i++) {
          const frac = i / b.trail.length;
          ctx.strokeStyle = b.glow || b.color;
          ctx.globalAlpha = frac * 0.42;
          ctx.lineWidth = Math.max(1.5, b.radius * 1.15 * frac);
          ctx.beginPath();
          ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
          ctx.lineTo(b.trail[i].x, b.trail[i].y);
          ctx.stroke();
        }
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = Math.max(1.5, b.radius * 0.9);
        ctx.beginPath();
        ctx.moveTo(b.trail[b.trail.length - 1].x, b.trail[b.trail.length - 1].y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(b.x, b.y);
      if (b.boomerang) {
        ctx.rotate(time * 20);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, -1.2, 1.2); ctx.stroke();
      } else if (b.isArrow) {
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = b.glow || b.color;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(-14, -4, 24, 8);
        ctx.globalAlpha = 1;
        ctx.fillStyle = b.color;
        ctx.fillRect(-12, -2, 20, 4);
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(5, -4.5); ctx.lineTo(5, 4.5); ctx.closePath(); ctx.fill();
      } else if (b.singularity) {
        ctx.fillStyle = '#090218';
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (b.teslaOrb) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.65, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (b.flame) {
        ctx.globalAlpha = Math.max(0.2, Math.min(0.8, b.life * 1.6));
        ctx.fillStyle = b.life > 0.28 ? '#fef08a' : '#f97316';
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (b.isMissile) {
        ctx.rotate(Math.atan2(b.vy, b.vx));
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(-8, -3, 12, 6);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(3, -3.5); ctx.lineTo(3, 3.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-11, -2, 3, 4);
      } else if (b.solarBlast) {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
        ctx.beginPath(); ctx.arc(0, 0, b.radius * 1.85, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, b.radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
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

    // Beams (railgun, lightning, boss lasers)
    for (const bm of state.beams) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, bm.life / 0.24);
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = bm.width;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(bm.x2, bm.y2); ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = Math.max(1.5, bm.width * 0.35);
      ctx.stroke();
      ctx.restore();
    }

    // Slash arcs
    for (const s of state.slashes) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      const a = Math.max(0, s.life / s.maxLife);
      ctx.globalAlpha = a * 0.9;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 14 * a;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, s.radius * 0.85, -s.arc * 0.5, s.arc * 0.5); ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4 * a;
      ctx.stroke();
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

    // Burst particles
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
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
    // Directional screen shake
    if (state.shake > 0.2) {
      const sx = (Math.random() - 0.5) * state.shake * 1.4;
      const sy = (Math.random() - 0.5) * state.shake * 1.4;
      ctx.translate(sx, sy);
    }

    renderRoom(ctx, room, floor.biomeId, state, time);

    // Biome atmospheric ambient particles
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

    // Floating texts
    for (const f of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (f.life / f.maxLife) * 1.4));
      ctx.font = `900 ${f.size}px "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.strokeStyle = 'rgba(0,0,0,0.88)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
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
      ctx.save();
      ctx.translate(mx, my);
      ctx.strokeStyle = state.player.overdriveTimer > 0 ? '#fbbf24' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.lineTo(-6, 0);
      ctx.moveTo(6, 0); ctx.lineTo(14, 0);
      ctx.moveTo(0, -14); ctx.lineTo(0, -6);
      ctx.moveTo(0, 6); ctx.lineTo(0, 14);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function renderMinimap(ctx, floor, currentKey, mutator) {
    const w = C.MINIMAP_W || 168;
    const h = C.MINIMAP_H || 126;
    applyBackingTransform(ctx, w, h);
    ctx.clearRect(0, 0, w, h);
    if (!floor) return;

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

  XLY.Renderer = {
    computeRenderScale,
    applyBackingTransform,
    drawTitleBackdrop,
    renderGame,
    renderMinimap
  };
})(globalThis);
