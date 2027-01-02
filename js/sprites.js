(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});
  const C = XLY.CONST;

  const tileCache = {};
  const roomArchCache = new Map();
  let tileRenderScale = 2;

  function isMobileRuntime() {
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

  function getMaxRoomArchCache() {
    return isMobileRuntime() ? 2 : 6;
  }

  function releaseCanvas(cv) {
    if (!cv) return;
    try { cv.width = 0; cv.height = 0; } catch (_) {}
  }

  function setRenderScale(scale) {
    const raw = Number(scale) || 2;
    const cap = isMobileRuntime() ? 1.5 : 3;
    const next = isMobileRuntime()
      ? Math.max(1, Math.min(cap, Math.round(raw * 2) / 2))
      : Math.max(1, Math.min(cap, Math.ceil(raw)));
    if (next !== tileRenderScale) {
      tileRenderScale = next;
      Object.keys(tileCache).forEach((k) => { releaseCanvas(tileCache[k]); delete tileCache[k]; });
      clearRoomCache();
    }
    return tileRenderScale;
  }

  function clearRoomCache() {
    for (const cv of roomArchCache.values()) releaseCanvas(cv);
    roomArchCache.clear();
  }

  function computeRoomArchKey(room, biomeId) {
    let rockHash = 0;
    const tiles = room.tiles || [];
    for (let r = C.MIN_ROW; r <= C.MAX_ROW; r++) {
      const row = tiles[r];
      if (!row) continue;
      for (let c = C.MIN_COL; c <= C.MAX_COL; c++) {
        if (row[c] === C.TILE.ROCK) rockHash = (rockHash * 31 + r * 17 + c) | 0;
      }
    }
    const decLen = Array.isArray(room.decor) ? room.decor.length : 0;
    return `${biomeId}|${room.key || ''}|${room.type || ''}|${tileRenderScale}|${rockHash}|d${decLen}`;
  }

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function makeTileCanvas(biomeId, variant, scale) {
    const sc = scale || tileRenderScale;
    const b = biomeId === 'hub' ? { index: 0, palette: XLY.HUB_THEME || XLY.BIOMES.vault.palette } : (XLY.BIOMES[biomeId] || XLY.BIOMES.vault);
    const p = b.palette;
    const cv = document.createElement('canvas');
    cv.width = Math.round(C.TILE_SIZE * sc);
    cv.height = Math.round(C.TILE_SIZE * sc);
    const ctx = cv.getContext('2d');
    if (typeof ctx.setTransform === 'function') ctx.setTransform(sc, 0, 0, sc, 0, 0);

    ctx.fillStyle = variant % 2 === 0 ? p.floorA : p.floorB;
    ctx.fillRect(0, 0, 64, 64);

    // Subtle stone/metal slab bevel
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 62, 62);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    ctx.strokeRect(3, 3, 58, 58);

    // Speckles and cracks unique per variant
    for (let i = 0; i < 10; i++) {
      const rx = hash(variant * 31 + i * 7 + b.index) * 56 + 4;
      const ry = hash(variant * 19 + i * 11 + b.index) * 56 + 4;
      const sz = 1.5 + hash(i + variant * 5) * 2.5;
      ctx.fillStyle = i % 2 === 0 ? p.floorAccent : 'rgba(0,0,0,0.18)';
      ctx.fillRect(rx, ry, sz, sz);
    }

    if (biomeId === 'vault') {
      // Corner rivets on metal plates
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      [[7, 7], [57, 7], [7, 57], [57, 57]].forEach(([x, y]) => {
        ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
      });
      if (variant === 2) {
        ctx.strokeStyle = 'rgba(124, 83, 50, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(10, 48); ctx.lineTo(28, 34); ctx.lineTo(44, 42); ctx.stroke();
      }
    } else if (biomeId === 'fungal') {
      if (variant === 1 || variant === 3) {
        ctx.strokeStyle = 'rgba(45, 212, 191, 0.14)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(6, variant === 1 ? 14 : 48);
        ctx.quadraticCurveTo(32, 32, 58, variant === 1 ? 46 : 16);
        ctx.stroke();
      }
    } else if (biomeId === 'foundry') {
      if (variant === 2) {
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(12, 12); ctx.lineTo(28, 30); ctx.lineTo(52, 22); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.025)';
      ctx.fillRect(0, 31, 64, 2);
    } else if (biomeId === 'sanctum') {
      if (variant === 0) {
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(32, 12); ctx.lineTo(52, 32); ctx.lineTo(32, 52); ctx.lineTo(12, 32); ctx.closePath(); ctx.stroke();
      }
    } else if (biomeId === 'cryo') {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.2)';
      ctx.lineWidth = 1.2;
      if (variant === 1 || variant === 3) {
        ctx.beginPath(); ctx.moveTo(8, 20); ctx.lineTo(28, 8); ctx.lineTo(48, 28); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(16, 48); ctx.lineTo(44, 16); ctx.stroke();
      }
    } else if (biomeId === 'cyber') {
      ctx.strokeStyle = variant % 2 === 0 ? 'rgba(34, 211, 238, 0.16)' : 'rgba(244, 114, 182, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(24, 16); ctx.lineTo(32, 32); ctx.lineTo(64, 32); ctx.stroke();
    } else if (biomeId === 'crimson') {
      if (variant === 0 || variant === 2) {
        ctx.strokeStyle = 'rgba(244, 63, 94, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(6, 54); ctx.quadraticCurveTo(30, 18, 58, 12); ctx.stroke();
      }
    } else if (biomeId === 'abyss') {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.16)';
      ctx.lineWidth = 1.3;
      if (variant === 1 || variant === 2) {
        ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(32, 32); ctx.lineTo(54, 18); ctx.stroke();
      }
    } else if (biomeId === 'cathedral') {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.12)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(32, 8); ctx.lineTo(32, 56); ctx.moveTo(16, 24); ctx.lineTo(48, 24); ctx.stroke();
    } else if (biomeId === 'core') {
      ctx.fillStyle = variant % 2 === 0 ? 'rgba(250, 204, 21, 0.08)' : 'rgba(56, 189, 248, 0.06)';
      ctx.fillRect(0, 0, 64, 6);
      ctx.fillRect(0, 58, 64, 6);
    } else if (biomeId === 'clockwork') {
      ctx.strokeStyle = 'rgba(217, 159, 63, 0.16)';
      ctx.lineWidth = 1.2;
      if (variant % 2 === 0) {
        ctx.beginPath(); ctx.arc(32, 32, 16, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(32, 12); ctx.lineTo(32, 52); ctx.moveTo(12, 32); ctx.lineTo(52, 32); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(217, 159, 63, 0.1)';
        ctx.fillRect(6, 29, 52, 6);
      }
    } else if (biomeId === 'sunken') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(6, 22 + (variant % 2) * 14);
      ctx.quadraticCurveTo(32, 12, 58, 30);
      ctx.stroke();
    } else if (biomeId === 'radiant') {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.16)';
      ctx.lineWidth = 1.1;
      if (variant === 0 || variant === 3) {
        ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(50, 50); ctx.moveTo(50, 14); ctx.lineTo(14, 50); ctx.stroke();
      }
    } else if (biomeId === 'astral') {
      ctx.fillStyle = 'rgba(196, 181, 253, 0.2)';
      ctx.fillRect(14 + (variant * 9) % 34, 16 + (variant * 13) % 30, 2.2, 2.2);
      ctx.fillRect(46 - (variant * 7) % 30, 44 - (variant * 11) % 28, 1.8, 1.8);
    } else if (biomeId === 'mirror') {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 64); ctx.lineTo(64, 0); ctx.stroke();
      if (variant % 2 === 1) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
        ctx.fillRect(4, 4, 28, 56);
      }
    } else if (biomeId === 'singularity') {
      ctx.strokeStyle = variant % 2 === 0 ? 'rgba(251, 191, 36, 0.15)' : 'rgba(192, 132, 252, 0.15)';
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(32, 6); ctx.lineTo(58, 32); ctx.lineTo(32, 58); ctx.lineTo(6, 32); ctx.closePath(); ctx.stroke();
    } else if (biomeId === 'hub') {
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, 32); ctx.lineTo(64, 32); ctx.stroke();
    }

    return cv;
  }

  function getFloorTile(biomeId, variant) {
    const key = `${biomeId}_${variant}`;
    if (!tileCache[key] && typeof document !== 'undefined') {
      tileCache[key] = makeTileCanvas(biomeId, variant);
    }
    return tileCache[key];
  }

  function drawRoomArchitecture(ctx, room, biomeId, time) {
    const b = biomeId === 'hub' ? { palette: XLY.HUB_THEME || XLY.BIOMES.vault.palette } : (XLY.BIOMES[biomeId] || XLY.BIOMES.vault);
    const p = b.palette;
    const ts = C.TILE_SIZE;

    // 1. Static room architecture (floor tiles, emblem, rocks, perimeter walls) cached into 1 offscreen blit
    const cacheKey = computeRoomArchKey(room, biomeId);
    let cached = typeof document !== 'undefined' ? roomArchCache.get(cacheKey) : null;
    if (!cached && typeof document !== 'undefined') {
      const maxRooms = getMaxRoomArchCache();
      while (roomArchCache.size >= maxRooms) {
        const oldestKey = roomArchCache.keys().next().value;
        releaseCanvas(roomArchCache.get(oldestKey));
        roomArchCache.delete(oldestKey);
      }
      const cv = document.createElement('canvas');
      const sctx = (cv && typeof cv.getContext === 'function') ? cv.getContext('2d') : null;
      if (sctx) {
        cv.width = Math.round(C.CANVAS_W * tileRenderScale);
        cv.height = Math.round(C.CANVAS_H * tileRenderScale);
        if (typeof sctx.setTransform === 'function') sctx.setTransform(tileRenderScale, 0, 0, tileRenderScale, 0, 0);
        paintStaticRoomBase(sctx, room, biomeId, p, ts);
        cached = cv;
        roomArchCache.set(cacheKey, cv);
      }
    }
    if (cached && ctx.drawImage) {
      ctx.drawImage(cached, 0, 0, C.CANVAS_W, C.CANVAS_H);
    } else {
      paintStaticRoomBase(ctx, room, biomeId, p, ts);
    }

    // Persistent decals
    if (room.decals) {
      for (const d of room.decals) {
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot || 0);
        ctx.globalAlpha = d.alpha || 0.3;
        if (d.type === 'scorch') {
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, d.r);
          g.addColorStop(0, 'rgba(0,0,0,0.9)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2); ctx.fill();
        } else if (d.type === 'ichor') {
          ctx.fillStyle = d.color || '#7f1d1d';
          ctx.beginPath(); ctx.ellipse(0, 0, d.r, d.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(-d.r, 0); ctx.lineTo(0, d.r * 0.35); ctx.lineTo(d.r, -d.r * 0.25); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 2. Animated Hazard tiles only (ROCK pillars are already baked into static cache)
    for (let r = C.MIN_ROW; r <= C.MAX_ROW; r++) {
      for (let c = C.MIN_COL; c <= C.MAX_COL; c++) {
        const t = room.tiles[r][c];
        if (t !== C.TILE.TOXIC && t !== C.TILE.LAVA && t !== C.TILE.PIT && t !== C.TILE.SPIKE) continue;
        const x = c * ts;
        const y = r * ts;
        if (t === C.TILE.TOXIC || t === C.TILE.LAVA) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 2.8 + c * 0.9 + r * 0.7);
          ctx.fillStyle = p.hazardA;
          ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
          ctx.fillStyle = p.hazardB;
          ctx.globalAlpha = 0.25 + pulse * 0.35;
          ctx.beginPath();
          ctx.arc(x + 20 + pulse * 10, y + 22, 10 + pulse * 4, 0, Math.PI * 2);
          ctx.arc(x + 44 - pulse * 8, y + 42, 8 + pulse * 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = 'rgba(0,0,0,0.45)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 2, y + 2, ts - 4, ts - 4);
        } else if (t === C.TILE.PIT) {
          if (room.type === 'hub_fishing') {
            // Animated bioluminescent subterranean river water
            const wave = Math.sin(time * 2.2 + c * 0.7 + r * 0.5);
            const depthShade = c <= 3 ? '#072238' : (c <= 5 ? '#0a334e' : '#0f4463');
            ctx.fillStyle = depthShade;
            ctx.fillRect(x, y, ts, ts);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
            ctx.fillRect(x, y + 18 + wave * 6, ts, 5);
            ctx.fillRect(x + 10, y + 42 - wave * 5, ts - 20, 3);
            // Abyss vortex swirl near bottom-left fishing spot
            if (r >= 7 && r <= 9 && c >= 3 && c <= 5) {
              const cxW = 4.6 * ts;
              const cyW = 8.4 * ts;
              if (Math.hypot(x + 32 - cxW, y + 32 - cyW) < 95) {
                ctx.fillStyle = 'rgba(168, 85, 247, 0.18)';
                ctx.fillRect(x, y, ts, ts);
              }
            }
            // Soft shoreline foam along eastern dry deck boundary
            if (c === 8) {
              ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
              ctx.fillRect(x + ts - 4, y, 4, ts);
            }
          } else {
            ctx.fillStyle = '#03020a';
            ctx.fillRect(x, y, ts, ts);
            ctx.strokeStyle = p.wallTrim;
            ctx.globalAlpha = 0.38;
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 2, y + 2, ts - 4, ts - 4);
            ctx.globalAlpha = 1;
            // Star glint inside abyss
            ctx.fillStyle = '#a5b4fc';
            ctx.globalAlpha = 0.3 + 0.4 * Math.sin(time * 2 + c * 3 + r);
            ctx.fillRect(x + 18, y + 24, 2, 2);
            ctx.fillRect(x + 46, y + 40, 2, 2);
            ctx.globalAlpha = 1;
          }
        } else if (t === C.TILE.SPIKE) {
          const active = Math.sin(time * 2.1) > 0.15;
          ctx.fillStyle = '#1f2937';
          ctx.fillRect(x + 6, y + 6, ts - 12, ts - 12);
          ctx.strokeStyle = '#475569';
          ctx.strokeRect(x + 6, y + 6, ts - 12, ts - 12);
          const pts = [[18, 18], [46, 18], [32, 32], [18, 46], [46, 46]];
          for (const [ox, oy] of pts) {
            ctx.fillStyle = active ? '#e2e8f0' : '#334155';
            ctx.beginPath();
            if (active) {
              ctx.moveTo(x + ox, y + oy - 9);
              ctx.lineTo(x + ox - 5, y + oy + 5);
              ctx.lineTo(x + ox + 5, y + oy + 5);
            } else {
              ctx.arc(x + ox, y + oy, 3, 0, Math.PI * 2);
            }
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    }

    // Ambient flickering wall torches/lamps
    const torches = [
      [ts * 4 + 32, 34], [ts * 12 + 32, 34],
      [ts * 4 + 32, C.CANVAS_H - 34], [ts * 12 + 32, C.CANVAS_H - 34],
      [34, ts * 2 + 32], [34, ts * 8 + 32],
      [C.CANVAS_W - 34, ts * 2 + 32], [C.CANVAS_W - 34, ts * 8 + 32]
    ];
    for (let i = 0; i < torches.length; i++) {
      const [tx, ty] = torches[i];
      const flicker = 0.85 + 0.15 * Math.sin(time * 9 + i * 2.1);
      const glow = ctx.createRadialGradient(tx, ty, 3, tx, ty, 78 * flicker);
      glow.addColorStop(0, p.torchColor);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(tx, ty, 78 * flicker, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(tx - 6, ty - 6, 12, 12);
      ctx.fillStyle = p.torchColor;
      ctx.beginPath(); ctx.arc(tx, ty, 4.5 * flicker, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 4. Doors & Secret Cracked Walls
    Object.keys(room.doors).forEach((dir) => {
      const d = C.DOORS[dir];
      const info = room.doors[dir];
      const x = d.col * ts;
      const y = d.row * ts;
      const hubFeatMap = { hub_fishing: 'fishing', hub_kitchen: 'kitchen', hub_citadel: 'citadel' };
      const hubFeatId = hubFeatMap[info.type];
      const isHubLocked = Boolean(hubFeatId && XLY.Progression && XLY.Progression.getHubFeatureUnlockState && !XLY.Progression.getHubFeatureUnlockState(hubFeatId, XLY.Save && XLY.Save.data).unlocked);
      const isOpen = room.cleared && info.revealed && !isHubLocked;

      if (info.secret && !info.revealed) {
        // Subtle glowing crack hinting at secret room!
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x + 20, y + 12);
        ctx.lineTo(x + 34, y + 28);
        ctx.lineTo(x + 26, y + 44);
        ctx.lineTo(x + 42, y + 54);
        ctx.stroke();
        ctx.restore();
        return;
      }

      const frameColor = info.type === 'boss' ? '#ef4444'
        : info.type === 'treasure' ? '#fbbf24'
        : info.type === 'shop' ? '#38bdf8'
        : info.type === 'altar' ? '#a855f7'
        : info.type === 'hub_fishing' ? '#38bdf8'
        : info.type === 'hub_kitchen' ? '#fb923c'
        : info.type === 'hub_citadel' ? '#fde047'
        : info.type === 'hub' ? '#f59e0b'
        : p.wallTrim;

      ctx.save();
      ctx.fillStyle = isOpen ? '#090b12' : '#1f2430';
      ctx.fillRect(x + 6, y + 6, ts - 12, ts - 12);
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(x + 6, y + 6, ts - 12, ts - 12);

      if (isOpen) {
        // Swirling beckoning glow inside open doorway
        const g = ctx.createRadialGradient(x + 32, y + 32, 4, x + 32, y + 32, 28);
        g.addColorStop(0, frameColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(time * 4);
        ctx.fillStyle = g;
        ctx.fillRect(x + 8, y + 8, ts - 16, ts - 16);
      } else {
        // Iron lockdown bars
        ctx.strokeStyle = info.type === 'boss' ? '#dc2626' : '#64748b';
        ctx.lineWidth = 3;
        for (let i = 1; i <= 3; i++) {
          if (dir === 'N' || dir === 'S') {
            ctx.beginPath(); ctx.moveTo(x + 6 + i * 13, y + 8); ctx.lineTo(x + 6 + i * 13, y + ts - 8); ctx.stroke();
          } else {
            ctx.beginPath(); ctx.moveTo(x + 8, y + 6 + i * 13); ctx.lineTo(x + ts - 8, y + 6 + i * 13); ctx.stroke();
          }
        }
        if (isHubLocked) {
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🔒', x + 32, y + 32);
        }
      }

      // Boss skull icon / Treasure diamond badge / Hub zone signposts
      ctx.globalAlpha = 1;
      ctx.fillStyle = frameColor;
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (info.type === 'boss') ctx.fillText('☠', x + 32, y + 32);
      else if (info.type === 'treasure') ctx.fillText('◆', x + 32, y + 32);
      else if (info.type === 'shop') ctx.fillText('$', x + 32, y + 32);
      else if (info.type === 'altar') ctx.fillText('✦', x + 32, y + 32);
      else if (info.type === 'hub_fishing') ctx.fillText('🎣', x + 32, y + 32);
      else if (info.type === 'hub_kitchen') ctx.fillText('🍲', x + 32, y + 32);
      else if (info.type === 'hub_citadel') ctx.fillText('🏰', x + 32, y + 32);
      else if (info.type === 'hub') ctx.fillText('🏕', x + 32, y + 32);
      else if (info.secret) ctx.fillText('?', x + 32, y + 32);

      // Animated directional signpost ribbon for Hub zone doorways
      if (info.label && (info.type === 'hub_fishing' || info.type === 'hub_kitchen' || info.type === 'hub_citadel' || info.type === 'hub')) {
        const pulse = Math.sin(time * 4.5) * 3;
        const sx = dir === 'W' ? x + 86 + pulse : (dir === 'E' ? x - 22 - pulse : x + 32);
        const sy = dir === 'S' ? y - 16 - pulse * 0.5 : (dir === 'N' ? y + 80 + pulse * 0.5 : y + 32);
        const arrow = dir === 'W' ? '← ' : (dir === 'E' ? ' →' : (dir === 'S' ? '↓ ' : '↑ '));
        const txt = dir === 'E' ? `${info.label}${arrow}` : `${arrow}${info.label}`;
        ctx.font = 'bold 11.5px "Microsoft YaHei", sans-serif';
        const tw = Math.max(66, (ctx.measureText ? ctx.measureText(txt).width : txt.length * 12) + 16);
        ctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
        ctx.strokeStyle = frameColor;
        ctx.lineWidth = 1.6;
        ctx.fillRect(sx - tw / 2, sy - 11, tw, 22);
        ctx.strokeRect(sx - tw / 2, sy - 11, tw, 22);
        ctx.fillStyle = '#fef3c7';
        ctx.fillText(txt, sx, sy);
      }
      ctx.restore();
    });
  }

  function drawWeapon(ctx, weapon, angle, recoil, time, muzzleFlash, muzzleColor) {
    if (!weapon) return;
    ctx.save();
    ctx.rotate(angle);
    const kick = recoil || 0;
    const isLeft = Math.cos(angle) < 0;
    // Crisp recoil kickback + slight upward muzzle kick pitch
    ctx.rotate((isLeft ? 1 : -1) * Math.min(0.28, kick * 0.022));
    ctx.translate(14 - kick, 4);

    if (weapon.behavior === 'melee_wave') {
      // Chainsaw Blade
      ctx.fillStyle = '#334155';
      ctx.fillRect(-4, -5, 14, 10);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(8, -4, 24, 8);
      ctx.fillStyle = '#fecdd3';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(10 + i * 6, -6, 3, 2);
        ctx.fillRect(10 + i * 6, 4, 3, 2);
      }
    } else if (weapon.behavior === 'rail') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-6, -4, 34, 8);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(6, -1.5, 22, 3);
    } else if (weapon.behavior === 'shotgun') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-6, -3, 12, 6);
      ctx.fillStyle = '#475569';
      ctx.fillRect(4, -5, 20, 4);
      ctx.fillRect(4, 1, 20, 4);
    } else if (weapon.behavior === 'minigun') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-6, -6, 16, 12);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(10, -5, 20, 3);
      ctx.fillRect(10, -1, 20, 2);
      ctx.fillRect(10, 2, 20, 3);
    } else if (weapon.behavior === 'boomerang') {
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(10, 0, 11, -1.1, 1.1);
      ctx.stroke();
    } else if (weapon.behavior === 'homing') {
      ctx.fillStyle = '#4c1d95';
      ctx.fillRect(-4, -2, 24, 4);
      ctx.fillStyle = '#c084fc';
      ctx.beginPath(); ctx.arc(22, 0, 5 + Math.sin(time * 8), 0, Math.PI * 2); ctx.fill();
    } else if (weapon.behavior === 'frost_mortar') {
      ctx.fillStyle = '#155e75';
      ctx.fillRect(-4, -6, 26, 12);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(18, -4, 6, 8);
    } else if (weapon.behavior === 'twin_smg') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-3, -7, 19, 5);
      ctx.fillRect(-3, 2, 19, 5);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(12, -6, 5, 3);
      ctx.fillRect(12, 3, 5, 3);
    } else if (weapon.behavior === 'pierce_fan') {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(4, 0, 15, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = '#fecdd3';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(9, -14); ctx.lineTo(9, 14); ctx.stroke();
    } else if (weapon.behavior === 'tesla_orb') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-4, -6, 24, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(10, -8, 4, 16);
      ctx.fillRect(16, -5, 4, 10);
    } else if (weapon.behavior === 'flame') {
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(-6, -5, 14, 10);
      ctx.fillStyle = '#475569';
      ctx.fillRect(6, -3.5, 20, 7);
      ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.arc(27, 0, 4 + Math.sin(time * 24) * 1.5, 0, Math.PI * 2); ctx.fill();
    } else if (weapon.behavior === 'gravity_slam') {
      ctx.fillStyle = '#475569';
      ctx.fillRect(-4, -2, 22, 4);
      ctx.fillStyle = '#6d28d9';
      ctx.strokeStyle = '#c4b5fd';
      ctx.lineWidth = 2;
      ctx.fillRect(14, -10, 13, 20);
      ctx.strokeRect(14, -10, 13, 20);
    } else if (weapon.behavior === 'solar_meteor') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-4, -2.5, 24, 5);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(22, 0, 6.5 + Math.sin(time * 10), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      // Pulse Pistol
      ctx.fillStyle = '#334155';
      ctx.fillRect(-2, -3.5, 18, 7);
      ctx.fillStyle = weapon.color || '#fde047';
      ctx.fillRect(10, -2, 7, 4);
    }

    // Class-distinct multi-layered muzzle flash
    if (muzzleFlash > 0 && weapon.behavior !== 'melee_wave' && weapon.behavior !== 'gravity_slam') {
      const f = Math.min(1, muzzleFlash / 0.068);
      const col = muzzleColor || weapon.color || '#fde047';
      ctx.save();
      ctx.translate(25, 0);
      if (weapon.behavior === 'shotgun' || weapon.behavior === 'flame') {
        // Wide roaring blast cone
        ctx.globalAlpha = 0.85 * f;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(24 * f + 6, -13 * f - 3);
        ctx.lineTo(18 * f + 4, 0);
        ctx.lineTo(24 * f + 6, 13 * f + 3);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(4, 0, 5.5 * f + 1.5, 0, Math.PI * 2); ctx.fill();
      } else if (weapon.behavior === 'rail' || weapon.behavior === 'tesla_orb') {
        // Crackling energy discharge ring + cross flare
        ctx.globalAlpha = 0.92 * f;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(2, 0, 6 * f + 2, 14 * f + 4, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(2, 0, 5 * f + 2, 0, Math.PI * 2); ctx.fill();
      } else {
        const rOuter = 15 * f + 5;
        const rInner = 5 * f + 1.8;
        ctx.globalAlpha = 0.92 * f;
        ctx.fillStyle = col;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const rr = i % 2 === 0 ? rOuter : rInner;
          const a = (Math.PI / 4) * i + (time * 3);
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(2.2, rInner * 0.95), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPlayer(ctx, player, time) {
    const cid = player.characterId || (XLY.Save && XLY.Save.getCharacterId ? XLY.Save.getCharacterId() : 'vanguard');
    const cDef = (XLY.CHARACTERS && XLY.CHARACTERS[cid]) || null;
    const INK = '#0b0d12';
    const HERO_PALETTES = {
      vanguard: { coat: '#2d333d', coatDark: '#1b1f27', coatTrim: '#8b6a45', scarf: '#9e2f3c', scarfHi: '#c84a56', hair: '#1d222c', hairHi: '#424b5c', skin: '#edd0b6', skinSh: '#c9a384', eye: '#e3a548', accent: '#c48436' },
      blade_saint: { coat: '#23314a', coatDark: '#151f30', coatTrim: '#d1a34b', scarf: '#2d7f9c', scarfHi: '#5db4d0', hair: '#d7dde6', hairHi: '#f4f6fa', skin: '#f0d8c3', skinSh: '#c9a78c', eye: '#4cc0df', accent: '#d1a34b' },
      technomancer: { coat: '#263445', coatDark: '#161f2b', coatTrim: '#4c99b8', scarf: '#485266', scarfHi: '#74829c', hair: '#cbd4e1', hairHi: '#eef3f9', skin: '#eed6c0', skinSh: '#c4a287', eye: '#4ebad6', accent: '#4c99b8' },
      juggernaut: { coat: '#3c4048', coatDark: '#23262c', coatTrim: '#c27b38', scarf: '#5a3a26', scarfHi: '#8a5d3f', hair: '#2b2420', hairHi: '#52463f', skin: '#d8b69b', skinSh: '#a88469', eye: '#e8a23c', accent: '#c27b38' },
      phantom: { coat: '#1e1c29', coatDark: '#111018', coatTrim: '#9e3448', scarf: '#7c2437', scarfHi: '#b54058', hair: '#16151f', hairHi: '#35324a', skin: '#e6cfc0', skinSh: '#b89b89', eye: '#d94c62', accent: '#b54058' }
    };
    const pal = HERO_PALETTES[cid] || HERO_PALETTES.vanguard;
    const accentCol = pal.accent || (cDef && cDef.color) || '#c48436';
    const scarfCol = player.overdriveTimer > 0 ? '#d99f3f' : pal.scarf;
    const flash = player.hitFlash > 0;

    // Crisp flat dodge afterimages (no blur)
    if (player.afterimages) {
      for (const ai of player.afterimages) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ai.life * 0.42);
        ctx.fillStyle = player.overdriveTimer > 0 ? '#d99f3f' : accentCol;
        ctx.beginPath();
        ctx.moveTo(ai.x, ai.y - 26);
        ctx.lineTo(ai.x + 12, ai.y - 8);
        ctx.lineTo(ai.x + 14, ai.y + 10);
        ctx.lineTo(ai.x - 14, ai.y + 10);
        ctx.lineTo(ai.x - 12, ai.y - 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Dynamic 5-node tattered scarf / mantle with dark ink outline + top edge highlight
    if (player.scarf && player.scarf.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const baseW = cid === 'juggernaut' ? 12 : 10;
      for (let i = 0; i < player.scarf.length - 1; i++) {
        const p0 = player.scarf[i];
        const p1 = player.scarf[i + 1];
        const w = Math.max(3, baseW - i * 1.5);
        ctx.strokeStyle = INK;
        ctx.lineWidth = w + 2.4;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y - 10);
        ctx.lineTo(p1.x, p1.y - 10);
        ctx.stroke();

        ctx.strokeStyle = scarfCol;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y - 10);
        ctx.lineTo(p1.x, p1.y - 10);
        ctx.stroke();

        if (i < 3) {
          ctx.strokeStyle = player.overdriveTimer > 0 ? '#f0cf80' : pal.scarfHi;
          ctx.lineWidth = Math.max(1.2, w * 0.28);
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y - 11.4);
          ctx.lineTo(p1.x, p1.y - 11.4);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    const px = player.x;
    const py = player.y;
    const vx = player.vx || 0;
    const vy = player.vy || 0;
    const speed = Math.hypot(vx, vy);
    const isMoving = speed > 15;
    const bob = isMoving ? Math.sin(time * 16) * 2.4 : Math.sin(time * 3.1) * 1.0;
    const sway = Math.max(-5, Math.min(5, -vx * 0.025)) + (isMoving ? Math.sin(time * 16) * 1.2 : Math.sin(time * 2.4) * 0.6);
    const aimA = Number.isFinite(player.aimAngle) ? player.aimAngle : 0;
    const lookX = Math.cos(aimA) * 2.8;
    const lookY = Math.sin(aimA) * 1.2;
    const faceDir = Math.cos(aimA) < -0.15 ? -1 : 1;

    ctx.save();
    ctx.translate(px, py);

    // Subtle crisp overdrive geometric ring (no soft bloom)
    if (player.overdriveTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#d99f3f';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.arc(0, -4, 26, time * 2.5, time * 2.5 + Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Ground contact shadow (crisp flat ellipse)
    ctx.fillStyle = 'rgba(0,0,0,0.46)';
    ctx.beginPath(); ctx.ellipse(0, 14, cid === 'juggernaut' ? 18 : 15, 6.5, 0, 0, Math.PI * 2); ctx.fill();

    // Invuln flicker or dodge tilt
    if (player.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0 && player.dodgeTimer <= 0) {
      ctx.globalAlpha = 0.5;
    }
    if (player.dodgeTimer > 0) {
      ctx.rotate(player.dodgeDirX >= 0 ? time * 18 : -time * 18);
    }

    // Character-specific rear gear behind torso
    if (cid === 'blade_saint') {
      // Twin katana scabbards / hilts crossed behind shoulders
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(side * 6, -9 + bob);
        ctx.rotate(side * 0.58);
        ctx.fillStyle = '#1b2029';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.fillRect(-2, -22, 4, 28);
        ctx.strokeRect(-2, -22, 4, 28);
        // Hilt wrap & gold guard
        ctx.fillStyle = pal.coatTrim;
        ctx.fillRect(-4.5, -14, 9, 2.5);
        ctx.fillStyle = pal.scarf;
        ctx.fillRect(-2.2, -22, 4.4, 8);
        ctx.restore();
      });
    } else if (cid === 'technomancer') {
      // Articulated twin hex micro-fin rig behind shoulders
      ctx.save();
      ctx.translate(0, -17 + bob);
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(side * 15, Math.sin(time * 4 + side) * 2);
        ctx.rotate(side * 0.25);
        ctx.fillStyle = '#1d2735';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, -8); ctx.lineTo(5, -2); ctx.lineTo(4, 7); ctx.lineTo(-4, 7); ctx.lineTo(-5, -2);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = pal.accent;
        ctx.fillRect(-2, -4, 4, 7);
        ctx.restore();
      });
      ctx.restore();
    } else if (cid === 'phantom') {
      // Asymmetrical split cloak tails
      ctx.fillStyle = flash ? '#fff' : pal.coatDark;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-10, -8 + bob);
      ctx.lineTo(-18 + sway * 1.1, 13 + bob);
      ctx.lineTo(-8 + sway * 0.7, 9 + bob);
      ctx.lineTo(2 + sway * 0.8, 15 + bob);
      ctx.lineTo(14 + sway * 1.0, 12 + bob);
      ctx.lineTo(10, -8 + bob);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Articulated armored boots with knee-guards
    const step = isMoving ? Math.sin(time * 16) * 4.2 : 0;
    const drawBoot = (bx, by) => {
      ctx.fillStyle = flash ? '#fff' : '#181c24';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(bx, by, 6.5, 9.5);
      ctx.strokeRect(bx, by, 6.5, 9.5);
      // Toe cap & knee guard highlight
      ctx.fillStyle = flash ? '#fff' : '#353c4a';
      ctx.fillRect(bx + 1, by + 1, 4.5, 3);
      ctx.fillStyle = flash ? '#fff' : pal.coatTrim;
      ctx.fillRect(bx + 1, by + 5.5, 4.5, 1.5);
    };
    drawBoot(-8.5, 5 + step);
    drawBoot(2, 5 - step);

    // Split long coat-tails swaying with movement
    const bodyW = cid === 'juggernaut' ? 14.5 : 11.5;
    const hemW = cid === 'juggernaut' ? 16.5 : 14.5;
    if (cid !== 'juggernaut') {
      ctx.fillStyle = flash ? '#fff' : pal.coatDark;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-bodyW + 1, -2 + bob);
      ctx.lineTo(-hemW + sway, 13 + bob);
      ctx.lineTo(-2.5 + sway * 0.6, 10 + bob);
      ctx.lineTo(0, 4 + bob);
      ctx.lineTo(2.5 + sway * 0.6, 10 + bob);
      ctx.lineTo(hemW + sway, 13 + bob);
      ctx.lineTo(bodyW - 1, -2 + bob);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Main sculpted torso armor / coat (2-tone cel-shaded)
    ctx.fillStyle = flash ? '#fff' : pal.coat;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-bodyW, -11 + bob);
    ctx.lineTo(bodyW, -11 + bob);
    ctx.lineTo(hemW - 1, 8 + bob);
    ctx.lineTo(0, 10.5 + bob);
    ctx.lineTo(-hemW + 1, 8 + bob);
    ctx.closePath();
    ctx.fill();

    // Right-side cool matte cel-shadow fold
    if (!flash) {
      ctx.fillStyle = pal.coatDark;
      ctx.beginPath();
      ctx.moveTo(2, -11 + bob);
      ctx.lineTo(bodyW, -11 + bob);
      ctx.lineTo(hemW - 1, 8 + bob);
      ctx.lineTo(0, 10.5 + bob);
      ctx.lineTo(1, 1 + bob);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-bodyW, -11 + bob);
    ctx.lineTo(bodyW, -11 + bob);
    ctx.lineTo(hemW - 1, 8 + bob);
    ctx.lineTo(0, 10.5 + bob);
    ctx.lineTo(-hemW + 1, 8 + bob);
    ctx.closePath();
    ctx.stroke();

    // Coat lapels, belt & character-distinct torso rigging
    if (!flash) {
      // Tactical waist belt & metallic buckle
      ctx.fillStyle = '#151820';
      ctx.fillRect(-bodyW - 1, 2.5 + bob, (bodyW + 1) * 2, 3.2);
      ctx.fillStyle = pal.coatTrim;
      ctx.fillRect(-3, 2.2 + bob, 6, 3.8);

      if (cid === 'vanguard') {
        // Brass diagonal ammo bandolier + chest pouch
        ctx.strokeStyle = '#5c4128';
        ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(-9, -10 + bob); ctx.lineTo(9, 4 + bob); ctx.stroke();
        for (let k = 0; k < 4; k++) {
          const t = (k + 0.5) / 4;
          ctx.fillStyle = '#d1a34b';
          ctx.fillRect(-8.5 + t * 16 - 1.2, -9.5 + t * 13 + bob - 1.5, 2.4, 3.4);
        }
        // Subtle coat lapels
        ctx.strokeStyle = pal.coatTrim;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-5, -10 + bob); ctx.lineTo(-2, -1 + bob);
        ctx.moveTo(5, -10 + bob); ctx.lineTo(2, -1 + bob);
        ctx.stroke();
      } else if (cid === 'blade_saint') {
        // Gold ronin haori diagonal sash & crisp collar trim
        ctx.strokeStyle = pal.coatTrim;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-10, -9 + bob); ctx.lineTo(9, 5 + bob); ctx.stroke();
        ctx.strokeStyle = pal.scarfHi;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-6, -10 + bob); ctx.lineTo(1, 0 + bob); ctx.lineTo(6, -10 + bob); ctx.stroke();
      } else if (cid === 'technomancer') {
        // High-tech chest panel & cyan seam
        ctx.fillStyle = '#141a24';
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1.2;
        ctx.fillRect(-5, -7 + bob, 10, 7);
        ctx.strokeRect(-5, -7 + bob, 10, 7);
        ctx.fillStyle = pal.accent;
        ctx.fillRect(-2.5, -5 + bob, 5, 2);
      } else if (cid === 'juggernaut') {
        // Beveled siege chest plate & amber core slit
        ctx.fillStyle = '#2a2d33';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.fillRect(-9, -8 + bob, 18, 9.5);
        ctx.strokeRect(-9, -8 + bob, 18, 9.5);
        ctx.fillStyle = pal.accent;
        ctx.fillRect(-4, -4.5 + bob, 8, 3);
      } else if (cid === 'phantom') {
        // Diagonal throwing-dagger harness
        ctx.strokeStyle = '#524457';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(9, -10 + bob); ctx.lineTo(-9, 3 + bob); ctx.stroke();
        ctx.fillStyle = pal.scarfHi;
        ctx.fillRect(-1.5, -5 + bob, 3, 5);
      }
    }

    // Sculpted shoulder pauldrons
    const pSize = cid === 'juggernaut' ? 7.2 : 5.0;
    [-1, 1].forEach((side) => {
      ctx.fillStyle = flash ? '#fff' : (cid === 'juggernaut' ? '#4a4e57' : (cid === 'blade_saint' ? '#2c3c59' : pal.coat));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(side * (bodyW - 1), -8.5 + bob, pSize, pSize * 0.72, side * 0.25, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      if (!flash && (cid === 'juggernaut' || cid === 'blade_saint')) {
        ctx.strokeStyle = pal.coatTrim;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(side * (bodyW - 1), -8.5 + bob, pSize * 0.65, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    });

    // Multi-fold neck scarf / fur collar wrap
    ctx.fillStyle = flash ? '#fff' : scarfCol;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -10.5 + bob, cid === 'juggernaut' ? 13 : 11.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    if (!flash) {
      ctx.strokeStyle = pal.scarfHi;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -10.8 + bob, 8, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // ==================== HEAD, HAIR & EXPRESSIVE FACE ====================
    if (cid === 'juggernaut') {
      // Angular siege-helm with fur rim & horned crest
      ctx.fillStyle = flash ? '#fff' : '#2f333b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-11, -15 + bob);
      ctx.lineTo(-12, -25 + bob);
      ctx.lineTo(-5, -31 + bob);
      ctx.lineTo(5, -31 + bob);
      ctx.lineTo(12, -25 + bob);
      ctx.lineTo(11, -15 + bob);
      ctx.lineTo(6, -11 + bob);
      ctx.lineTo(-6, -11 + bob);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (!flash) {
        // Right cel shadow
        ctx.fillStyle = '#1d2026';
        ctx.beginPath();
        ctx.moveTo(1, -31 + bob); ctx.lineTo(5, -31 + bob); ctx.lineTo(12, -25 + bob);
        ctx.lineTo(11, -15 + bob); ctx.lineTo(6, -11 + bob); ctx.lineTo(1, -11 + bob);
        ctx.closePath(); ctx.fill();
        // Brow ridge + T-visor
        ctx.fillStyle = '#111318';
        ctx.fillRect(-8, -23 + bob, 16, 4.2);
        ctx.fillStyle = player.overdriveTimer > 0 ? '#f0cf80' : pal.eye;
        ctx.fillRect(-6.5 + lookX * 0.4, -22 + bob, 13, 2.2);
        ctx.fillRect(-1.2 + lookX * 0.4, -22 + bob, 2.4, 5.5);
        // Amber crest stripe
        ctx.fillStyle = pal.coatTrim;
        ctx.fillRect(-1.5, -30.5 + bob, 3, 6);
      }
    } else if (cid === 'phantom') {
      // Pointed assassin cowl + respirator half-mask
      ctx.fillStyle = flash ? '#fff' : pal.coat;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, -35 + bob);
      ctx.lineTo(13, -18 + bob);
      ctx.lineTo(10.5, -10.5 + bob);
      ctx.lineTo(-10.5, -10.5 + bob);
      ctx.lineTo(-13, -18 + bob);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (!flash) {
        // Inner dark hood cavity
        ctx.fillStyle = '#0d0b12';
        ctx.beginPath();
        ctx.moveTo(0, -29 + bob);
        ctx.lineTo(9.5, -17 + bob);
        ctx.lineTo(7, -12 + bob);
        ctx.lineTo(-7, -12 + bob);
        ctx.lineTo(-9.5, -17 + bob);
        ctx.closePath(); ctx.fill();
        // Respirator mask across lower face
        ctx.fillStyle = '#2d2838';
        ctx.beginPath();
        ctx.moveTo(-7.5, -17.5 + bob);
        ctx.lineTo(7.5, -17.5 + bob);
        ctx.lineTo(6, -12 + bob);
        ctx.lineTo(0, -10.5 + bob);
        ctx.lineTo(-6, -12 + bob);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = pal.scarfHi;
        ctx.fillRect(-5, -15 + bob, 2.5, 2);
        ctx.fillRect(2.5, -15 + bob, 2.5, 2);
        // Crimson cowl trim & sharp eyes
        ctx.strokeStyle = pal.scarfHi;
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(0, -33 + bob); ctx.lineTo(-9.5, -17 + bob); ctx.stroke();
        ctx.fillStyle = player.overdriveTimer > 0 ? '#f0cf80' : pal.eye;
        ctx.fillRect(-6 + lookX * 0.6, -21 + bob + lookY * 0.5, 4, 2);
        ctx.fillRect(2 + lookX * 0.6, -21 + bob + lookY * 0.5, 4, 2);
      }
    } else {
      // Blade Saint flowing rear ponytail
      if (cid === 'blade_saint' && !flash) {
        ctx.fillStyle = pal.hair;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-faceDir * 4, -29 + bob);
        ctx.quadraticCurveTo(-faceDir * 17 + sway, -24 + bob, -faceDir * 19 + sway * 1.4, -10 + bob);
        ctx.quadraticCurveTo(-faceDir * 13 + sway, -15 + bob, -faceDir * 6, -22 + bob);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }

      // Sculpted head with tapered jaw
      ctx.fillStyle = flash ? '#fff' : pal.skin;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10.5, -21 + bob);
      ctx.arc(0, -21 + bob, 10.5, Math.PI, Math.PI * 2);
      ctx.lineTo(10, -16 + bob);
      ctx.lineTo(6.5, -11.5 + bob);
      ctx.lineTo(0, -9.8 + bob);
      ctx.lineTo(-6.5, -11.5 + bob);
      ctx.lineTo(-10, -16 + bob);
      ctx.closePath();
      ctx.fill();

      if (!flash) {
        // Right jaw cel shadow
        ctx.fillStyle = pal.skinSh;
        ctx.beginPath();
        ctx.moveTo(4, -22 + bob);
        ctx.lineTo(10, -16 + bob);
        ctx.lineTo(6.5, -11.5 + bob);
        ctx.lineTo(0, -9.8 + bob);
        ctx.lineTo(5.2, -15.5 + bob);
        ctx.closePath(); ctx.fill();
        // Vanguard cheek scar
        if (cid === 'vanguard') {
          ctx.strokeStyle = '#9e5352';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(-6.5, -16.5 + bob); ctx.lineTo(-3.2, -13.5 + bob);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10.5, -21 + bob);
      ctx.arc(0, -21 + bob, 10.5, Math.PI, Math.PI * 2);
      ctx.lineTo(10, -16 + bob);
      ctx.lineTo(6.5, -11.5 + bob);
      ctx.lineTo(0, -9.8 + bob);
      ctx.lineTo(-6.5, -11.5 + bob);
      ctx.lineTo(-10, -16 + bob);
      ctx.closePath();
      ctx.stroke();

      // Expressive cel-shaded eyes + brows
      if (!flash) {
        const ex = lookX * 0.65;
        const ey = lookY * 0.55;
        [-4.5, 4.5].forEach((ox) => {
          // Sclera
          ctx.fillStyle = '#f8f5ef';
          ctx.fillRect(ox - 2.1 + ex, -20.5 + bob + ey, 4.2, 3.0);
          // Iris
          ctx.fillStyle = player.overdriveTimer > 0 ? '#d99f3f' : pal.eye;
          ctx.fillRect(ox - 1.2 + ex, -20.3 + bob + ey, 2.5, 2.6);
          // Pupil + crisp catchlight
          ctx.fillStyle = INK;
          ctx.fillRect(ox - 0.6 + ex, -19.8 + bob + ey, 1.3, 1.5);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(ox - 1.2 + ex, -20.2 + bob + ey, 1.0, 1.0);
          // Upper lash line
          ctx.fillStyle = INK;
          ctx.fillRect(ox - 2.4 + ex, -21.2 + bob + ey, 4.8, 1.2);
        });
        // Technomancer ocular monocle on right eye
        if (cid === 'technomancer') {
          ctx.strokeStyle = pal.accent;
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(4.5 + ex, -19 + bob + ey, 3.2, 0, Math.PI * 2); ctx.stroke();
        }
      }

      // Layered windswept anime/indie hair crown & bangs
      ctx.fillStyle = flash ? '#fff' : pal.hair;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12.5, -16 + bob);
      ctx.lineTo(-11.8, -26 + bob);
      ctx.lineTo(-6, -32 + bob);
      ctx.lineTo(1, -33.5 + bob);
      ctx.lineTo(7, -31.5 + bob);
      ctx.lineTo(12, -25.5 + bob);
      ctx.lineTo(12.8, -16 + bob);
      ctx.lineTo(8.8, -21 + bob);
      ctx.lineTo(5.8, -17.5 + bob);
      ctx.lineTo(2.4, -22.8 + bob);
      ctx.lineTo(-0.8, -18.2 + bob);
      ctx.lineTo(-4.8, -23.2 + bob);
      ctx.lineTo(-8.8, -19 + bob);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      if (!flash) {
        // Hair highlight ribbon (matte cel band)
        ctx.fillStyle = pal.hairHi;
        ctx.beginPath();
        ctx.moveTo(-8.5, -28 + bob);
        ctx.quadraticCurveTo(0, -31.5 + bob, 7.5, -28 + bob);
        ctx.lineTo(6.5, -26.2 + bob);
        ctx.quadraticCurveTo(0, -29 + bob, -7.5, -26.2 + bob);
        ctx.closePath();
        ctx.fill();

        if (cid === 'blade_saint') {
          ctx.fillStyle = pal.coatTrim;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1;
          ctx.fillRect(-10.5, -25.2 + bob, 21, 2.8);
          ctx.strokeRect(-10.5, -25.2 + bob, 21, 2.8);
        } else if (cid === 'technomancer') {
          // Brass tactical goggles resting on brow
          ctx.fillStyle = '#3b3328';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.2;
          ctx.fillRect(-10.5, -27.2 + bob, 21, 3.2);
          ctx.strokeRect(-10.5, -27.2 + bob, 21, 3.2);
          [-4.8, 4.8].forEach((gx) => {
            ctx.fillStyle = '#735834';
            ctx.beginPath(); ctx.arc(gx, -25.6 + bob, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#4ebad6';
            ctx.beginPath(); ctx.arc(gx, -25.6 + bob, 2.2, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#e6f5fa';
            ctx.fillRect(gx - 1.2, -26.8 + bob, 1.4, 1.1);
          });
        }
      }
    }

    ctx.restore();

    // Weapon rendered at hero center aiming smoothly
    ctx.save();
    ctx.translate(px, py - 4 + bob);
    const activeWep = player.weapons[player.activeWeaponIdx];
    drawWeapon(ctx, activeWep, player.aimAngle, player.recoil, time, player.muzzleFlash, player.muzzleColor);
    ctx.restore();

    // Orbital drones (clean flat matte geometric drones)
    const orbCount = player.stats ? player.stats.orbitalCount : 0;
    for (let i = 0; i < orbCount; i++) {
      const a = time * 2.8 + (Math.PI * 2 / orbCount) * i;
      const ox = px + Math.cos(a) * 44;
      const oy = py + Math.sin(a) * 38;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.fillStyle = '#263445';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -8); ctx.lineTo(8, 0); ctx.lineTo(0, 8); ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4ebad6';
      ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawDummy(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const wobble = e.hitFlash > 0 ? Math.sin(time * 65) * 0.22 : Math.sin(time * 2) * 0.025;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(0, 20, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(wobble);
    const flash = e.hitFlash > 0;
    ctx.fillStyle = flash ? '#fff' : '#92400e';
    ctx.fillRect(-6, -6, 12, 26);
    ctx.fillRect(-20, -8, 40, 8);
    ctx.fillStyle = flash ? '#fff' : '#d6b48a';
    ctx.beginPath(); ctx.arc(0, -18, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, -2, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('训练木桩', 0, -36);
    ctx.restore();
  }

  function drawEnemy(ctx, e, time) {
    if (e.spawnTimer > 0) {
      ctx.save();
      const prog = 1 - e.spawnTimer / 0.45;
      ctx.strokeStyle = e.isElite ? '#fbbf24' : '#ef4444';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.4 + 0.5 * prog;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * (1.8 - prog * 0.7), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return;
    }

    const r = e.radius;
    const flash = e.hitFlash > 0;
    const bob = Math.sin(time * 7 + e.seed) * 2;
    const facing = Number.isFinite(e.facing) ? e.facing : 0;
    const faceLeft = Math.cos(facing) < 0;
    const vt = e.visualType || 'hound';
    ctx.save();
    ctx.translate(e.x, e.y);
    if ((e.hitSquash || 0) > 0.02) {
      const sq = Math.min(1.2, e.hitSquash);
      const ha = Number.isFinite(e.hitAngle) ? e.hitAngle : 0;
      ctx.rotate(ha);
      ctx.scale(1 - sq * 0.22, 1 + sq * 0.26);
      ctx.rotate(-ha);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.76, r * 0.9, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();

    // Regional skill cast telegraph ring
    if ((e.skillCastFlash || 0) > 0) {
      const skCol = (XLY.BIOME_MONSTER_SKILLS && XLY.BIOME_MONSTER_SKILLS[e.biome] && XLY.BIOME_MONSTER_SKILLS[e.biome].color) || '#fbbf24';
      ctx.save();
      ctx.strokeStyle = skCol;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = Math.min(1, e.skillCastFlash * 2.2);
      ctx.beginPath(); ctx.arc(0, bob * 0.5, r + 9 + (1 - e.skillCastFlash) * 6, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Plague bell / frenzy buff aura
    if ((e.buffTimer || 0) > 0) {
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 12);
      ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(0, 0, r + 11, time * 2, time * 2 + Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }

    // Elite halo
    if (e.isElite) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.72 + 0.22 * Math.sin(time * 8);
      ctx.beginPath(); ctx.arc(0, 0, r + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const ink = '#090a0f';
    const bodyCol = flash ? '#fff' : (e.frostTimer > 0 ? '#38bdf8' : e.color);
    const accCol = flash ? '#fff' : (e.poisonTimer > 0 ? '#a3e635' : e.accent);
    const darkTrim = flash ? '#e2e8f0' : 'rgba(0,0,0,0.34)';
    const rim = 'rgba(255,255,255,0.22)';

    const strokeInk = (w) => {
      ctx.strokeStyle = ink;
      ctx.lineWidth = w || 2.2;
      ctx.stroke();
    };

    if (vt === 'hound') {
      ctx.save();
      if (faceLeft) ctx.scale(-1, 1);
      const stride = Math.sin(time * 14 + e.seed) * 4;
      // Animated legs
      ctx.fillStyle = darkTrim;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-r * 0.65 - stride * 0.4, r * 0.2 + bob, 4.5, r * 0.55);
      ctx.fillRect(r * 0.2 + stride * 0.4, r * 0.2 + bob, 4.5, r * 0.55);
      // Whipped tail
      ctx.strokeStyle = bodyCol; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.1 + bob); ctx.quadraticCurveTo(-r * 1.25, -r * 0.5 + stride, -r * 1.05, -r * 0.85 + bob); ctx.stroke();
      // Muscular torso + spiked ridge
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.ellipse(-r * 0.1, bob, r * 0.82, r * 0.56, 0, 0, Math.PI * 2); ctx.fill(); strokeInk(2.2);
      ctx.fillStyle = accCol;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(i * 6 - 3, -r * 0.45 + bob); ctx.lineTo(i * 6, -r * 0.85 + bob); ctx.lineTo(i * 6 + 3, -r * 0.45 + bob); ctx.closePath(); ctx.fill();
      }
      // Snarling jaw & ears
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.moveTo(r * 0.35, -r * 0.48 + bob); ctx.lineTo(r * 1.05, -r * 0.08 + bob); ctx.lineTo(r * 0.92, r * 0.26 + bob); ctx.lineTo(r * 0.3, r * 0.22 + bob); ctx.closePath(); ctx.fill(); strokeInk(2);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(r * 0.65, r * 0.08 + bob); ctx.lineTo(r * 0.72, r * 0.28 + bob); ctx.lineTo(r * 0.8, r * 0.08 + bob); ctx.fill();
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.ellipse(r * 0.58, -r * 0.2 + bob, 3.2, 2, -0.25, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (vt === 'drone') {
      // Twin thruster pods + flame jets
      [-1, 1].forEach((side) => {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(side * r * 0.92 - 4, -5 + bob, 8, 12);
        ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
        ctx.strokeRect(side * r * 0.92 - 4, -5 + bob, 8, 12);
        ctx.fillStyle = accCol;
        ctx.beginPath(); ctx.moveTo(side * r * 0.92 - 3, 7 + bob); ctx.lineTo(side * r * 0.92, 14 + Math.sin(time * 28 + side) * 3 + bob); ctx.lineTo(side * r * 0.92 + 3, 7 + bob); ctx.fill();
      });
      // Octagonal armored shell
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i + Math.PI / 8;
        const px = Math.cos(a) * r * 0.88;
        const py = Math.sin(a) * r * 0.76 + bob;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); strokeInk(2.4);
      ctx.fillStyle = rim;
      ctx.beginPath(); ctx.ellipse(0, -r * 0.3 + bob, r * 0.5, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      // Rotating lens + glowing eye
      ctx.fillStyle = '#0f172a';
      ctx.beginPath(); ctx.arc(0, bob, r * 0.44, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = accCol; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, bob, r * 0.52, time * 3, time * 3 + Math.PI * 1.1); ctx.stroke();
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.arc(Math.cos(facing) * 3, Math.sin(facing) * 2 + bob, r * 0.24, 0, Math.PI * 2); ctx.fill();
    } else if (vt === 'crawler') {
      const wag = Math.sin(time * 12 + e.seed) * 3;
      ctx.strokeStyle = ink; ctx.lineWidth = 3.2;
      for (let i = -1; i <= 1; i++) {
        const off = i * 7;
        ctx.beginPath(); ctx.moveTo(-r * 0.4, off + bob); ctx.lineTo(-r * 1.12, off + (i % 2 === 0 ? wag : -wag) + bob); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r * 0.4, off + bob); ctx.lineTo(r * 1.12, off + (i % 2 === 0 ? -wag : wag) + bob); ctx.stroke();
      }
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.ellipse(0, bob, r * 0.85, r * 0.72, 0, 0, Math.PI * 2); ctx.fill(); strokeInk(2.2);
      // Chitin plate segments
      ctx.strokeStyle = darkTrim; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(-r * 0.7, -3 + bob); ctx.lineTo(r * 0.7, -3 + bob); ctx.moveTo(-r * 0.65, 5 + bob); ctx.lineTo(r * 0.65, 5 + bob); ctx.stroke();
      // Glowing bio-acid sacs
      ctx.fillStyle = accCol;
      [[-6, -5], [6, -4], [0, 5]].forEach(([bx, by]) => {
        ctx.beginPath(); ctx.arc(bx, by + bob, 3.6, 0, Math.PI * 2); ctx.fill();
      });
      // Snapping mandibles along facing
      ctx.save();
      ctx.rotate(facing);
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(r * 0.65, -5); ctx.lineTo(r * 1.1, -2); ctx.moveTo(r * 0.65, 5); ctx.lineTo(r * 1.1, 2); ctx.stroke();
      ctx.restore();
    } else if (vt === 'gunner') {
      // Pauldrons + armored torso
      ctx.fillStyle = darkTrim;
      ctx.beginPath(); ctx.arc(-r * 0.65, 2 + bob, r * 0.42, 0, Math.PI * 2); ctx.arc(r * 0.65, 2 + bob, r * 0.42, 0, Math.PI * 2); ctx.fill(); strokeInk(2);
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r * 0.62, -r * 0.25 + bob, r * 1.24, r * 1.05, 5) : ctx.rect(-r * 0.62, -r * 0.25 + bob, r * 1.24, r * 1.05); ctx.fill(); strokeInk(2.2);
      // Helmet & visor
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(0, -r * 0.45 + bob, r * 0.52, 0, Math.PI * 2); ctx.fill(); strokeInk(2.2);
      ctx.fillStyle = accCol;
      ctx.fillRect(-r * 0.34, -r * 0.52 + bob, r * 0.68, 5);
      // Facing-aligned wasteland rifle
      ctx.save();
      ctx.translate(0, 3 + bob);
      ctx.rotate(facing);
      ctx.fillStyle = '#334155';
      ctx.fillRect(4, -3.5, r * 1.05, 7);
      ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.strokeRect(4, -3.5, r * 1.05, 7);
      ctx.fillStyle = accCol;
      ctx.fillRect(r * 0.72, -2, 6, 4);
      ctx.restore();
    } else if (vt === 'mushroom') {
      // Stalk with texture
      ctx.fillStyle = flash ? '#fff' : '#d6d3d1';
      ctx.beginPath(); ctx.moveTo(-r * 0.38, -2 + bob); ctx.lineTo(-r * 0.48, r * 0.78 + bob); ctx.lineTo(r * 0.48, r * 0.78 + bob); ctx.lineTo(r * 0.38, -2 + bob); ctx.closePath(); ctx.fill(); strokeInk(2);
      // Layered spore cap
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.arc(0, -2 + bob, r * 1.08, Math.PI, Math.PI * 2); ctx.quadraticCurveTo(0, 5 + bob, -r * 1.08, -2 + bob); ctx.closePath(); ctx.fill(); strokeInk(2.4);
      ctx.fillStyle = rim;
      ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.58 + bob, r * 0.36, r * 0.14, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accCol;
      [[-8, -9], [7, -11], [1, -4]].forEach(([sx, sy], i) => {
        ctx.beginPath(); ctx.arc(sx, sy + bob, 3.6 - i * 0.5, 0, Math.PI * 2); ctx.fill();
      });
      // Underside glowing eyes
      ctx.fillStyle = accCol;
      ctx.fillRect(-5, 3 + bob, 3.5, 3.5); ctx.fillRect(2, 3 + bob, 3.5, 3.5);
    } else if (vt === 'turret') {
      // 4 bolted stabilizer legs
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 5;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sx * r * 0.95, sy * r * 0.85); ctx.stroke();
      });
      // Octagonal base
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.fill(); strokeInk(2.5);
      // Rotating twin barrels
      ctx.save();
      ctx.rotate(facing);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(2, -8, r * 0.95, 5);
      ctx.fillRect(2, 3, r * 0.95, 5);
      ctx.strokeStyle = ink; ctx.lineWidth = 1.5;
      ctx.strokeRect(2, -8, r * 0.95, 5);
      ctx.strokeRect(2, 3, r * 0.95, 5);
      ctx.fillStyle = accCol;
      ctx.fillRect(r * 0.75, -7, 4, 3);
      ctx.fillRect(r * 0.75, 4, 4, 3);
      ctx.restore();
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill(); strokeInk(1.8);
    } else if (vt === 'sludge') {
      const wobble = Math.sin(time * 6 + e.seed) * 2.5;
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 / 12) * i;
        const rr = r * (0.94 + Math.sin(time * 5 + i * 2.1 + e.seed) * 0.12);
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * (rr * 0.85) + bob * 0.5;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); strokeInk(2.2);
      // Gloss highlight & floating inner bubbles
      ctx.fillStyle = rim;
      ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.32 + wobble * 0.2, r * 0.34, r * 0.15, -0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accCol;
      ctx.globalAlpha = 0.65;
      ctx.beginPath(); ctx.arc(-r * 0.32, r * 0.2 + wobble * 0.3, 3.2, 0, Math.PI * 2); ctx.arc(r * 0.35, -r * 0.1 - wobble * 0.3, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = accCol;
      ctx.fillRect(-r * 0.32, -2, 4.5, 4); ctx.fillRect(r * 0.12, -2, 4.5, 4);
    } else if (vt === 'stalker') {
      // Flowing cloak tails
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.1 + bob);
      ctx.lineTo(r * 0.92, r * 0.2 + bob);
      ctx.lineTo(r * 0.45, r * 0.95 + bob + Math.sin(time * 10) * 3);
      ctx.lineTo(0, r * 0.62 + bob);
      ctx.lineTo(-r * 0.45, r * 0.95 + bob - Math.sin(time * 10) * 3);
      ctx.lineTo(-r * 0.92, r * 0.2 + bob);
      ctx.closePath(); ctx.fill(); strokeInk(2.2);
      // Dual curved plasma daggers
      ctx.strokeStyle = accCol; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-r * 0.6, r * 0.1 + bob); ctx.quadraticCurveTo(-r * 1.25, -r * 0.2 + bob, -r * 0.9, -r * 0.8 + bob); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.6, r * 0.1 + bob); ctx.quadraticCurveTo(r * 1.25, -r * 0.2 + bob, r * 0.9, -r * 0.8 + bob); ctx.stroke();
      // Razor visor eyes
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.moveTo(-6, -r * 0.25 + bob); ctx.lineTo(-1, -r * 0.14 + bob); ctx.lineTo(-6, -r * 0.08 + bob); ctx.fill();
      ctx.beginPath(); ctx.moveTo(6, -r * 0.25 + bob); ctx.lineTo(1, -r * 0.14 + bob); ctx.lineTo(6, -r * 0.08 + bob); ctx.fill();
    } else if (vt === 'shielder') {
      // Heavy plated shoulders & torso
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r * 0.88, -r * 0.72 + bob * 0.4, r * 1.76, r * 1.48, 5) : ctx.rect(-r * 0.88, -r * 0.72 + bob * 0.4, r * 1.76, r * 1.48); ctx.fill(); strokeInk(2.6);
      // Horned war helm
      ctx.fillStyle = '#1c1917';
      ctx.beginPath(); ctx.arc(0, -r * 0.22 + bob * 0.4, r * 0.48, 0, Math.PI * 2); ctx.fill(); strokeInk(2);
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.45); ctx.lineTo(-r * 0.72, -r * 0.98); ctx.lineTo(-r * 0.18, -r * 0.58); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.45); ctx.lineTo(r * 0.72, -r * 0.98); ctx.lineTo(r * 0.18, -r * 0.58); ctx.fill();
      ctx.fillRect(-r * 0.3, -r * 0.25 + bob * 0.4, r * 0.6, 4);
    } else if (vt === 'imp') {
      const flap = Math.sin(time * 22 + e.seed) * 0.35;
      // Flapping jagged demon wings
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.rotate(side * flap);
        ctx.fillStyle = darkTrim;
        ctx.beginPath();
        ctx.moveTo(0, -2 + bob);
        ctx.lineTo(side * r * 1.38, -r * 0.82 + bob);
        ctx.lineTo(side * r * 1.05, r * 0.1 + bob);
        ctx.lineTo(side * r * 0.55, r * 0.25 + bob);
        ctx.closePath(); ctx.fill(); strokeInk(1.8);
        ctx.restore();
      });
      // Fiery core body + horns
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.arc(0, bob, r * 0.74, 0, Math.PI * 2); ctx.fill(); strokeInk(2.2);
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.moveTo(-r * 0.35, -r * 0.55 + bob); ctx.lineTo(-r * 0.65, -r * 1.15 + bob); ctx.lineTo(-r * 0.12, -r * 0.68 + bob); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.35, -r * 0.55 + bob); ctx.lineTo(r * 0.65, -r * 1.15 + bob); ctx.lineTo(r * 0.12, -r * 0.68 + bob); ctx.fill();
      ctx.fillRect(-5, -4 + bob, 4, 4); ctx.fillRect(2, -4 + bob, 4, 4);
      ctx.fillStyle = '#090a0f';
      ctx.fillRect(-5, 3 + bob, 10, 2.5);
    } else if (vt === 'mortar') {
      // 4 articulated spider legs
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4.5;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
        ctx.beginPath(); ctx.moveTo(sx * r * 0.45, sy * r * 0.3); ctx.lineTo(sx * r * 1.06, sy * r * 0.72); ctx.stroke();
      });
      // Hazard armored hull
      ctx.fillStyle = bodyCol;
      ctx.fillRect(-r * 0.85, -r * 0.65 + bob * 0.3, r * 1.7, r * 1.3);
      ctx.strokeStyle = ink; ctx.lineWidth = 2.4;
      ctx.strokeRect(-r * 0.85, -r * 0.65 + bob * 0.3, r * 1.7, r * 1.3);
      // Siege mortar cannon
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(0, -r * 0.1 + bob * 0.3, r * 0.52, 0, Math.PI * 2); ctx.fill(); strokeInk(2.2);
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.arc(0, -r * 0.1 + bob * 0.3, r * 0.28, 0, Math.PI * 2); ctx.fill();
    } else if (vt === 'acolyte') {
      // Rotating arcane halo behind head
      ctx.strokeStyle = accCol; ctx.lineWidth = 2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(0, -r * 0.42 + bob, r * 0.85, time * 1.5, time * 1.5 + Math.PI * 1.5); ctx.stroke();
      ctx.globalAlpha = 1;
      // Orbiting rune spheres
      for (let i = 0; i < 2; i++) {
        const a = time * 3.2 + i * Math.PI;
        ctx.fillStyle = accCol;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.08, Math.sin(a) * r * 0.4 + bob, 4, 0, Math.PI * 2); ctx.fill(); strokeInk(1.4);
      }
      // Tattered mystic robe
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15 + bob);
      ctx.lineTo(r * 0.82, r * 0.88 + bob);
      ctx.lineTo(r * 0.28, r * 0.62 + bob);
      ctx.lineTo(0, r * 0.96 + bob);
      ctx.lineTo(-r * 0.28, r * 0.62 + bob);
      ctx.lineTo(-r * 0.82, r * 0.88 + bob);
      ctx.closePath(); ctx.fill(); strokeInk(2.2);
      // Glowing rune mask
      ctx.fillStyle = '#090a0f';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.36 + bob, r * 0.36, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.arc(0, -r * 0.36 + bob, 4, 0, Math.PI * 2); ctx.fill();
    } else if (vt === 'prism') {
      // Orbiting crystal shards
      for (let i = 0; i < 3; i++) {
        const a = time * 2.4 + (Math.PI * 2 / 3) * i;
        ctx.fillStyle = accCol;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.72 + bob, 3.5, 0, Math.PI * 2); ctx.fill();
      }
      // Faceted crystal diamond
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.moveTo(0, -r * 1.24 + bob); ctx.lineTo(r * 0.9, bob); ctx.lineTo(0, r * 1.18 + bob); ctx.lineTo(-r * 0.9, bob); ctx.closePath(); ctx.fill(); strokeInk(2.4);
      // Light/dark facet split
      ctx.fillStyle = rim;
      ctx.beginPath(); ctx.moveTo(0, -r * 1.2 + bob); ctx.lineTo(0, r * 1.14 + bob); ctx.lineTo(-r * 0.86, bob); ctx.closePath(); ctx.fill();
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.arc(0, bob, r * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (vt === 'knight') {
      // Sweeping cloak
      ctx.fillStyle = darkTrim;
      ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.35 + bob); ctx.lineTo(r * 0.7, -r * 0.35 + bob); ctx.lineTo(r * 0.95, r * 0.86 + bob); ctx.lineTo(-r * 0.95, r * 0.86 + bob); ctx.closePath(); ctx.fill(); strokeInk(2);
      // Armored chestplate + rune
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r * 0.68, -r * 0.68 + bob, r * 1.36, r * 1.42, 6) : ctx.rect(-r * 0.68, -r * 0.68 + bob, r * 1.36, r * 1.42); ctx.fill(); strokeInk(2.5);
      // Horned helm & glowing visor
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.62 + bob); ctx.lineTo(-r * 0.88, -r * 1.18 + bob); ctx.lineTo(-r * 0.25, -r * 0.72 + bob); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.55, -r * 0.62 + bob); ctx.lineTo(r * 0.88, -r * 1.18 + bob); ctx.lineTo(r * 0.25, -r * 0.72 + bob); ctx.fill();
      ctx.fillRect(-r * 0.4, -r * 0.38 + bob, r * 0.8, 4.5);
      // Greatsword aligned side
      ctx.fillStyle = accCol;
      ctx.fillRect(r * 0.74, -r * 1.05 + bob, 5, r * 1.65);
      ctx.fillRect(r * 0.54, r * 0.2 + bob, 14, 4);
    } else if (vt === 'juggernaut' || vt === 'colossus') {
      // Twin shoulder exhaust / cryo stacks
      [-1, 1].forEach((side) => {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(side * r * 0.78 - 5, -r * 1.02 + bob * 0.3, 10, r * 0.55);
        ctx.strokeStyle = ink; ctx.lineWidth = 1.8;
        ctx.strokeRect(side * r * 0.78 - 5, -r * 1.02 + bob * 0.3, 10, r * 0.55);
      });
      // Massive riveted hull
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-r * 1.02, -r * 0.78 + bob * 0.3, r * 2.04, r * 1.62, 6) : ctx.rect(-r * 1.02, -r * 0.78 + bob * 0.3, r * 2.04, r * 1.62); ctx.fill(); strokeInk(3);
      ctx.fillStyle = rim;
      ctx.fillRect(-r * 0.9, -r * 0.66 + bob * 0.3, r * 1.8, 6);
      // Iron jaw visor grille
      ctx.fillStyle = accCol;
      ctx.fillRect(-r * 0.58, -r * 0.28 + bob * 0.3, r * 1.16, 7);
      ctx.fillStyle = '#090a0f';
      for (let i = -2; i <= 2; i++) ctx.fillRect(i * 6 - 1, r * 0.14 + bob * 0.3, 2, r * 0.45);
    } else if (vt === 'reaper' || vt === 'executioner') {
      // Floating spectral shroud
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.32 + bob);
      ctx.lineTo(r * 0.96, r * 0.25 + bob);
      ctx.lineTo(r * 0.52, r * 0.98 + bob);
      ctx.lineTo(0, r * 0.68 + bob);
      ctx.lineTo(-r * 0.52, r * 0.98 + bob);
      ctx.lineTo(-r * 0.96, r * 0.25 + bob);
      ctx.closePath(); ctx.fill(); strokeInk(2.5);
      // Sweeping giant scythe blade
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-r * 0.65, r * 0.75 + bob); ctx.lineTo(r * 0.85, -r * 0.95 + bob); ctx.stroke();
      ctx.strokeStyle = accCol; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(r * 0.4, -r * 0.65 + bob, r * 0.85, -Math.PI * 0.9, -Math.PI * 0.15); ctx.stroke();
      ctx.fillStyle = accCol;
      ctx.fillRect(-6, -r * 0.35 + bob, 4.5, 4); ctx.fillRect(2, -r * 0.35 + bob, 4.5, 4);
    } else if (vt === 'matriarch' || vt === 'butcher') {
      // 8 serrated legs / spinning buzzsaw teeth
      ctx.fillStyle = accCol;
      ctx.strokeStyle = ink; ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 / 12) * i + time * (vt === 'butcher' ? 4.5 : 1.1);
        const rad = i % 2 === 0 ? r * 1.24 : r * 0.82;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad + bob);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad + bob);
      }
      ctx.closePath(); ctx.fill(); strokeInk(2.2);
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.arc(0, bob, r * 0.82, 0, Math.PI * 2); ctx.fill(); strokeInk(2.4);
      // Multi-eye / furnace core cluster
      ctx.fillStyle = accCol;
      ctx.beginPath(); ctx.arc(0, bob, r * 0.3, 0, Math.PI * 2); ctx.fill();
      [[-7, -6], [7, -6], [0, -10]].forEach(([ex, ey]) => {
        ctx.beginPath(); ctx.arc(ex, ey + bob, 2.5, 0, Math.PI * 2); ctx.fill();
      });
    } else {
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.arc(0, bob, r, 0, Math.PI * 2); ctx.fill(); strokeInk(2.4);
      ctx.fillStyle = accCol;
      ctx.fillRect(-r * 0.42, -3 + bob, 5, 4);
      ctx.fillRect(r * 0.15, -3 + bob, 5, 4);
    }

    // Shield arc for front-shielded units
    if (e.shielded) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, bob, r + 5, facing - 0.95, facing + 0.95);
      ctx.stroke();
    }

    // Status pips
    if (e.poisonTimer > 0) {
      ctx.fillStyle = '#a3e635';
      ctx.beginPath(); ctx.arc(-6, -r - 12, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (e.frostTimer > 0) {
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath(); ctx.arc(6, -r - 12, 3, 0, Math.PI * 2); ctx.fill();
    }

    // Mini HP bar when damaged
    if (e.hp < e.maxHp) {
      const bw = r * 2;
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(-bw / 2, -r - 9, bw, 4);
      ctx.fillStyle = e.isElite ? '#fbbf24' : '#ef4444';
      ctx.fillRect(-bw / 2, -r - 9, bw * ratio, 4);
    }
    ctx.restore();
  }

  function drawBoss(ctx, b, time) {
    const r = b.radius;
    const flash = b.hitFlash > 0;
    const phase2 = b.phase === 2;
    const castGlow = Math.max(0, b.castGlow || 0);
    const pulse = 1 + Math.sin(time * (phase2 ? 9 : 4)) * 0.035 + castGlow * 0.04;
    const accent = b.accent || '#fbbf24';
    const bid = b.bossId || b.id;

    ctx.save();
    ctx.translate(b.x, b.y);
    if ((b.hitSquash || 0) > 0.02) {
      const sq = Math.min(1.0, b.hitSquash);
      const ha = Number.isFinite(b.hitAngle) ? b.hitAngle : 0;
      ctx.rotate(ha);
      ctx.scale(1 - sq * 0.14, 1 + sq * 0.16);
      ctx.rotate(-ha);
    }
    ctx.scale(pulse, pulse);

    // Multi-layered sacred/dread arcane sigil beneath boss
    ctx.save();
    ctx.strokeStyle = phase2 ? '#ef4444' : accent;
    ctx.lineWidth = phase2 ? 3.2 : 2.2;
    ctx.globalAlpha = (phase2 ? 0.58 : 0.36) + castGlow * 0.25;
    ctx.setLineDash([12, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, r * (phase2 ? 1.72 : 1.5), time * (phase2 ? 1.5 : 0.6), time * (phase2 ? 1.5 : 0.6) + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.24, -time * 1.1, -time * 1.1 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Cardinal arcane diamonds
    for (let i = 0; i < 4; i++) {
      const a = time * 0.5 + (Math.PI / 2) * i;
      const dx = Math.cos(a) * r * 1.5;
      const dy = Math.sin(a) * r * 1.5;
      ctx.fillStyle = phase2 ? '#fde047' : accent;
      ctx.beginPath();
      ctx.moveTo(dx, dy - 4.5); ctx.lineTo(dx + 4.5, dy); ctx.lineTo(dx, dy + 4.5); ctx.lineTo(dx - 4.5, dy); ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Skill-cast windup halo flare
    if (castGlow > 0.05) {
      const cg = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.9);
      cg.addColorStop(0, `${accent}55`);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2); ctx.fill();
    }

    // Ground Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.85, r * 1.2, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();

    // Phase 2 fiery aura
    if (phase2) {
      const g = ctx.createRadialGradient(0, 0, r * 0.4, 0, 0, r * 1.95);
      g.addColorStop(0, 'rgba(239,68,68,0.52)');
      g.addColorStop(0.6, 'rgba(245,158,11,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.95, 0, Math.PI * 2); ctx.fill();
    }

    // Bespoke back wings / thrusters / mantles for bosses
    ctx.save();
    if (bid === 'astral_seraph' || bid === 'eclipse_harbinger' || bid === 'architect_of_ash') {
      // Layered luminous feathered/eclipse wings
      const wingSpread = 0.28 + Math.sin(time * 4) * 0.1;
      [-1, 1].forEach((side) => {
        for (let w = 0; w < 3; w++) {
          ctx.save();
          ctx.rotate(side * (0.42 + w * 0.34 + wingSpread * (w + 1) * 0.22));
          const wg = ctx.createLinearGradient(0, 0, side * r * 1.75, 0);
          wg.addColorStop(0, flash ? '#fff' : accent);
          wg.addColorStop(1, 'rgba(255,255,255,0.08)');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.moveTo(0, -5);
          ctx.quadraticCurveTo(side * r * 0.95, -r * 0.36, side * r * (1.72 - w * 0.18), -r * 0.08);
          ctx.quadraticCurveTo(side * r * 0.9, r * 0.18, 0, 7);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      });
    } else if (bid === 'furnace_colossus' || bid === 'doomsday_titan' || bid === 'aegis_warden') {
      // Articulated heavy armor thruster pauldrons
      [-1, 1].forEach((side) => {
        ctx.fillStyle = flash ? '#fff' : '#1f2937';
        ctx.strokeStyle = phase2 ? '#ef4444' : accent;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(side * r * 0.55, -r * 0.65);
        ctx.lineTo(side * r * 1.38, -r * 0.35);
        ctx.lineTo(side * r * 1.22, r * 0.52);
        ctx.lineTo(side * r * 0.58, r * 0.38);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Thruster exhaust flame
        ctx.fillStyle = phase2 ? '#fde047' : accent;
        ctx.beginPath();
        ctx.arc(side * r * 1.15, r * 0.52 + Math.sin(time * 20) * 3, 6.5, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (bid === 'crimson_emperor' || bid === 'abyss_sovereign' || bid === 'plague_archon') {
      // Tattered royal battle-mantle & spiked bone-pauldron crest
      [-1, 1].forEach((side) => {
        ctx.fillStyle = flash ? '#fff' : (bid === 'plague_archon' ? '#365314' : '#7f1d1d');
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(side * r * 0.35, -r * 0.4);
        ctx.lineTo(side * r * 1.45, -r * 0.12 + Math.sin(time * 4 + side) * 6);
        ctx.lineTo(side * r * 1.15, r * 0.92);
        ctx.lineTo(side * r * 0.25, r * 0.55);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      });
    } else if (bid === 'gilded_broker') {
      // Orbiting golden coin-halo crown & velvet coat tails
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.48, r * 0.62, Math.sin(time * 1.4) * 0.35, 0, Math.PI * 2); ctx.stroke();
    } else {
      // Sweeping energy/tendril appendages
      [-1, 1].forEach((side) => {
        for (let k = -1; k <= 1; k++) {
          ctx.strokeStyle = accent;
          ctx.lineWidth = 3;
          ctx.globalAlpha = 0.7;
          ctx.beginPath();
          ctx.moveTo(side * r * 0.6, k * r * 0.22);
          ctx.quadraticCurveTo(
            side * r * 1.15,
            k * r * 0.5 + Math.sin(time * 5 + k) * 9,
            side * r * 1.42,
            k * r * 0.35 + Math.cos(time * 4 + side) * 7
          );
          ctx.stroke();
        }
      });
    }
    ctx.restore();

    // Orbiting faceted crystal satellites with energy link
    const satCount = phase2 ? 6 : 4;
    for (let i = 0; i < satCount; i++) {
      const a = time * (phase2 ? 2.4 : 1.35) + (Math.PI * 2 / satCount) * i;
      const sx = Math.cos(a) * (r + 20);
      const sy = Math.sin(a) * (r + 20);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(a + time * 2);
      ctx.fillStyle = flash ? '#fff' : accent;
      ctx.strokeStyle = '#07080d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -9); ctx.lineTo(6.5, 0); ctx.lineTo(0, 9); ctx.lineTo(-6.5, 0); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.arc(0, -2, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Core body silhouette with rich 3D radial shading
    const bodyGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.28, r * 0.12, 0, 0, r * 1.18);
    bodyGrad.addColorStop(0, flash ? '#ffffff' : accent);
    bodyGrad.addColorStop(0.28, flash ? '#ffffff' : b.color);
    bodyGrad.addColorStop(1, flash ? '#e2e8f0' : '#090a10');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = phase2 ? '#ef4444' : accent;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    if (bid === 'zero_observer') {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 / 8) * i + time * 0.5;
        const rad = i % 2 === 0 ? r * 1.08 : r * 0.78;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
    } else if (bid === 'furnace_colossus' || bid === 'doomsday_titan' || bid === 'aegis_warden') {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 / 8) * i + Math.PI / 8;
        const rad = r * (i % 2 === 0 ? 1.06 : 0.94);
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
    } else if (bid === 'abyss_sovereign' || bid === 'crimson_emperor') {
      ctx.moveTo(0, -r * 1.24);
      ctx.lineTo(r * 1.08, 0);
      ctx.lineTo(0, r * 1.15);
      ctx.lineTo(-r * 1.08, 0);
      ctx.closePath();
    } else if (bid === 'plague_archon') {
      ctx.moveTo(-r * 1.15, -r * 0.4);
      ctx.lineTo(0, -r * 1.15);
      ctx.lineTo(r * 1.15, -r * 0.4);
      ctx.lineTo(r * 0.72, r * 0.95);
      ctx.lineTo(-r * 0.72, r * 0.95);
      ctx.closePath();
    } else if (bid === 'zero_frost_tyrant') {
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 / 12) * i + time * 0.4;
        const rad = i % 2 === 0 ? r * 1.15 : r * 0.65;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
    } else if (bid === 'omega_overmind' || bid === 'gilded_broker') {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 / 6) * i - time * 0.35;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
    } else if (bid === 'scarlet_progenitor') {
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 / 10) * i;
        const rad = r * (0.9 + 0.16 * Math.sin(time * 6 + i * 1.7));
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
    } else if (bid === 'chronos_automaton') {
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 / 16) * i + time * 0.65;
        const rad = i % 2 === 0 ? r * 1.14 : r * 0.82;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
    } else if (bid === 'leviathan_dredger') {
      ctx.moveTo(0, -r * 1.1);
      ctx.lineTo(r * 0.95, -r * 0.3);
      ctx.lineTo(r * 0.72, r * 0.9);
      ctx.lineTo(r * 0.25, r * 0.62);
      ctx.lineTo(0, r * 1.05);
      ctx.lineTo(-r * 0.25, r * 0.62);
      ctx.lineTo(-r * 0.72, r * 0.9);
      ctx.lineTo(-r * 0.95, -r * 0.3);
      ctx.closePath();
    } else if (bid === 'helios_colossus' || bid === 'eclipse_harbinger') {
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * 2 / 12) * i - time * 0.5;
        const rad = i % 2 === 0 ? r * 1.24 : r * 0.74;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
    } else if (bid === 'astral_seraph') {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 / 6) * i + Math.sin(time * 2) * 0.1;
        const tip = r * 1.28;
        const mid = r * 0.48;
        if (i === 0) ctx.moveTo(Math.cos(a) * tip, Math.sin(a) * tip);
        else ctx.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
        ctx.lineTo(Math.cos(a + Math.PI / 6) * mid, Math.sin(a + Math.PI / 6) * mid);
      }
      ctx.closePath();
    } else if (bid === 'paradox_reflection') {
      ctx.moveTo(0, -r * 1.2);
      ctx.lineTo(r * 0.9, 0);
      ctx.lineTo(0, r * 1.2);
      ctx.lineTo(-r * 0.9, 0);
      ctx.closePath();
    } else if (bid === 'architect_of_ash') {
      ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      ctx.save();
      ctx.strokeStyle = phase2 ? '#f43f5e' : '#fde047';
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.52, r * 0.48, time * 0.9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.38, r * 0.44, -time * 1.1 + 1.0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    ctx.lineJoin = 'round';
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = '#07080d';
    ctx.lineWidth = 7.5;
    ctx.stroke();
    ctx.restore();
    ctx.stroke();

    // Inner concentric armor filigree, geometric plate ribs & specular rim
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.68, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `${accent}66`;
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 6; k++) {
      const ka = (Math.PI / 3) * k + time * 0.25;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ka) * r * 0.4, Math.sin(ka) * r * 0.4);
      ctx.lineTo(Math.cos(ka) * r * 0.72, Math.sin(ka) * r * 0.72);
      ctx.stroke();
    }
    if (phase2) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, -r * 0.28); ctx.lineTo(-r * 0.2, 0); ctx.lineTo(-r * 0.5, r * 0.42);
      ctx.moveTo(r * 0.58, -r * 0.22); ctx.lineTo(r * 0.18, r * 0.12); ctx.lineTo(r * 0.48, r * 0.46);
      ctx.stroke();
    }

    // Ornate crown horns & central diadem crest
    ctx.fillStyle = phase2 ? '#ef4444' : accent;
    ctx.strokeStyle = '#07080d';
    ctx.lineWidth = 2.2;
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.moveTo(side * r * 0.3, -r * 0.62);
      ctx.lineTo(side * r * 0.82, -r * 1.24);
      ctx.lineTo(side * r * 0.64, -r * 0.42);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.28); ctx.lineTo(r * 0.16, -r * 0.76); ctx.lineTo(-r * 0.16, -r * 0.76); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Multi-ring luminous optic core
    const eyeGrad = ctx.createRadialGradient(0, -4, 2, 0, -4, r * 0.38);
    eyeGrad.addColorStop(0, '#ffffff');
    eyeGrad.addColorStop(0.45, phase2 ? '#fef08a' : accent);
    eyeGrad.addColorStop(1, phase2 ? '#dc2626' : b.color);
    ctx.fillStyle = eyeGrad;
    ctx.beginPath();
    ctx.arc(0, -4, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#07080d';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Slit pupil
    ctx.fillStyle = '#090a0f';
    ctx.beginPath();
    ctx.ellipse(0, -4, r * 0.09, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-r * 0.1, -4 - r * 0.1, r * 0.06, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawProp(ctx, prop, time, highlighted) {
    if (prop.broken) return;
    ctx.save();
    ctx.translate(prop.x, prop.y);

    if (prop.interactive) {
      const col = prop.color || '#fbbf24';
      const isCooling = (prop.cooldown || 0) > 0;
      const isSpent = Boolean(prop.used);
      if (!isSpent && !isCooling) {
        const pulseR = 23 + Math.sin(time * 4.5 + prop.x * 0.04) * 3.5;
        ctx.save();
        ctx.strokeStyle = highlighted ? '#fde047' : col;
        ctx.lineWidth = highlighted ? 2.8 : 1.8;
        ctx.globalAlpha = highlighted ? 0.95 : 0.45 + 0.18 * Math.sin(time * 4.5);
        if (highlighted) ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.ellipse(0, 6, pulseR, pulseR * 0.56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (isSpent) ctx.globalAlpha = 0.42;
    }

    if (prop.type === 'crate') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(-17, 10, 34, 10);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-16, -16, 32, 32);
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -16, 32, 32);
      ctx.beginPath(); ctx.moveTo(-16, -16); ctx.lineTo(16, 16); ctx.moveTo(16, -16); ctx.lineTo(-16, 16); ctx.stroke();
    } else if (prop.type === 'barrel') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(0, 14, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
    } else if (prop.type === 'merchant') {
      // Wasteland Merchant NPC "老铁"
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(0, 16, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath(); ctx.arc(0, -2, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-7, -8, 5, 4); ctx.fillRect(2, -8, 5, 4);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('黑商·老铁', 0, -28 + Math.sin(time * 3) * 2);
    } else if (prop.type === 'altar_statue') {
      ctx.fillStyle = '#3b0764';
      ctx.fillRect(-20, -26, 40, 44);
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-20, -26, 40, 44);
      ctx.fillStyle = '#fb7185';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('', 0, -4);
    } else if (prop.type === 'campfire') {
      const f = 1 + Math.sin(time * 12) * 0.14;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 125 * f);
      g.addColorStop(0, 'rgba(251, 146, 60, 0.5)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 125 * f, 0, Math.PI * 2); ctx.fill();
      // Logs
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-18, 8); ctx.lineTo(18, -8); ctx.moveTo(-18, -8); ctx.lineTo(18, 8); ctx.stroke();
      // Flame
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(0, -4, 13 * f, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(0, -2, 7 * f, 0, Math.PI * 2); ctx.fill();
    } else if (prop.type === 'gacha') {
      ctx.fillStyle = '#4c1d95';
      ctx.fillRect(-20, -28, 40, 46);
      ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2.5;
      ctx.strokeRect(-20, -28, 40, 46);
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.beginPath(); ctx.arc(0, -10, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('扭蛋机', 0, -36 + Math.sin(time * 4) * 2);
    } else if (prop.type === 'forge') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-24, -10, 48, 22);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(-14, -16, 28, 8);
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('废土铁匠炉', 0, -26);
    } else if (prop.type === 'obelisk') {
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.moveTo(0, -38 + Math.sin(time * 3) * 3);
      ctx.lineTo(18, 0); ctx.lineTo(0, 18); ctx.lineTo(-18, 0); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#818cf8'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = '#e0e7ff';
      ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Ω', 0, -6);
    } else if (prop.type === 'mimic_chest') {
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(-22, -16, 44, 30);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
      ctx.strokeRect(-22, -16, 44, 30);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-5, -4, 10, 8);
    } else if (prop.type === 'steam_valve') {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.ellipse(0, 14, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#57534e';
      ctx.fillRect(-10, -6, 20, 20);
      ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, -10, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(12, -10); ctx.moveTo(0, -22); ctx.lineTo(0, 2); ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(0, -10, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (prop.type === 'glow_shroom') {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.ellipse(0, 14, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d1fae5';
      ctx.fillRect(-5, -4, 10, 18);
      ctx.fillStyle = '#0d9488';
      ctx.beginPath(); ctx.arc(0, -6, 17, Math.PI, Math.PI * 2); ctx.lineTo(17, -2); ctx.lineTo(-17, -2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#99f6e4';
      ctx.beginPath(); ctx.arc(-7, -12, 3, 0, Math.PI * 2); ctx.arc(6, -10, 3.5, 0, Math.PI * 2); ctx.arc(0, -16, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (prop.type === 'furnace_lever') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(-18, -2, 36, 16);
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 2; ctx.strokeRect(-18, -2, 36, 16);
      ctx.save();
      ctx.rotate(prop.used ? 0.65 : -0.55);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -24); ctx.stroke();
      ctx.fillStyle = prop.used ? '#64748b' : '#ef4444';
      ctx.beginPath(); ctx.arc(0, -25, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (prop.type === 'warp_beacon') {
      const col = prop.color || '#a78bfa';
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(0, 10, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, 6, 17, 9, 0, 0, Math.PI * 2); ctx.stroke();
      const hover = Math.sin(time * 4.5 + prop.x * 0.05) * 4;
      ctx.fillStyle = (prop.cooldown || 0) > 0 ? '#475569' : '#c4b5fd';
      ctx.strokeStyle = '#ede9fe'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -24 + hover); ctx.lineTo(9, -8 + hover); ctx.lineTo(0, 3 + hover); ctx.lineTo(-9, -8 + hover);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (prop.type === 'cryo_canister') {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.ellipse(0, 15, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0369a1';
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2.2;
      ctx.fillRect(-11, -18, 22, 32);
      ctx.strokeRect(-11, -18, 22, 32);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('', 0, -2);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(-13, -21, 26, 4);
    } else if (prop.type === 'brazier') {
      const fl = 0.88 + 0.12 * Math.sin(time * 11 + prop.x * 0.03);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(0, 14, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
      // Iron tripod bowl
      ctx.fillStyle = '#1f2937'; ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -2, 13, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillRect(-10, 6, 4, 9); ctx.fillRect(6, 6, 4, 9);
      // Flickering flame core
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(0, -6, 9.5 * fl, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath(); ctx.arc(0, -5, 5 * fl, 0, Math.PI * 2); ctx.fill();
    } else if (prop.type === 'bone_urn') {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(0, 14, 12, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#57534e'; ctx.strokeStyle = '#a8a29e'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#292524';
      ctx.fillRect(-6, -15, 12, 5);
      ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(1, 2); ctx.lineTo(-2, 7); ctx.stroke();
    } else if (prop.type === 'crystal_cluster') {
      const gl = 0.72 + 0.28 * Math.sin(time * 4.5 + prop.x * 0.05);
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath(); ctx.ellipse(0, 12, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = gl;
      ctx.fillStyle = '#0ea5e9'; ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-2, 10); ctx.lineTo(-10, -8); ctx.lineTo(-3, -15); ctx.lineTo(4, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(-1, 10); ctx.lineTo(2, -19); ctx.lineTo(11, -6); ctx.lineTo(7, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (prop.type === 'supply_rack') {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(-16, 8, 32, 8);
      ctx.fillStyle = '#475569'; ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.8;
      ctx.fillRect(-15, -14, 30, 26); ctx.strokeRect(-15, -14, 30, 26);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-15, -3, 30, 5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-7, -3, 5, 5); ctx.fillRect(3, -3, 5, 5);
    } else if (prop.type === 'emp_pylon') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(0, 15, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-9, -16, 18, 30);
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-13, -8); ctx.lineTo(13, -8); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.stroke();
      ctx.fillStyle = prop.used ? '#475569' : '#67e8f9';
      ctx.beginPath(); ctx.arc(0, -21, 7.5, 0, Math.PI * 2); ctx.fill();
    } else if (prop.type === 'blood_font') {
      ctx.fillStyle = '#3f101b';
      ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, 4, 20, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = prop.used ? '#450a0a' : '#e11d48';
      ctx.beginPath(); ctx.ellipse(0, 2, 14, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      if (!prop.used) {
        const dropY = -12 + Math.sin(time * 5) * 3;
        ctx.fillStyle = '#fda4af';
        ctx.beginPath(); ctx.arc(0, dropY, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (prop.type === 'abyss_brazier') {
      ctx.fillStyle = '#1e1b2e';
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(18, -4); ctx.lineTo(12, 14); ctx.lineTo(-12, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!prop.used) {
        const f = 1 + Math.sin(time * 10) * 0.16;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath(); ctx.arc(0, -10, 11 * f, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(0, -8, 6 * f, 0, Math.PI * 2); ctx.fill();
      }
    } else if (prop.type === 'sanctuary_bell') {
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-16, 14); ctx.lineTo(-12, -22); ctx.lineTo(12, -22); ctx.lineTo(16, 14); ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(8, -16); ctx.lineTo(13, 4); ctx.lineTo(-13, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath(); ctx.arc(0, 6, 3.5, 0, Math.PI * 2); ctx.fill();
    } else if (prop.type === 'reactor_coil') {
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5;
      ctx.fillRect(-13, -22, 26, 36);
      ctx.strokeRect(-13, -22, 26, 36);
      ctx.fillStyle = prop.used ? '#52525b' : '#facc15';
      ctx.fillRect(-7, -14, 14, 20);
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('', 0, -4);
    } else if (prop.type === 'locked_chest') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(-20, 8, 40, 9);
      ctx.fillStyle = prop.used ? '#451a03' : '#92400e';
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.8;
      ctx.fillRect(-19, -14, 38, 26);
      ctx.strokeRect(-19, -14, 38, 26);
      if (!prop.used) {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-19, -3, 38, 4);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-5, -6, 10, 11);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-1.5, -3, 3, 5);
      }
    } else if (prop.type === 'med_station') {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#34d399'; ctx.lineWidth = 2.5;
      ctx.fillRect(-16, -22, 32, 36);
      ctx.strokeRect(-16, -22, 32, 36);
      ctx.fillStyle = prop.used ? '#334155' : '#34d399';
      ctx.fillRect(-3.5, -14, 7, 20);
      ctx.fillRect(-10, -7.5, 20, 7);
    } else if (prop.type === 'chrono_gear') {
      ctx.save();
      ctx.rotate(prop.used ? 0 : time * 1.4);
      ctx.fillStyle = prop.used ? '#44403c' : '#92400e';
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 / 16) * i;
        const rad = i % 2 === 0 ? 18 : 12;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = prop.used ? '#1c1917' : '#38bdf8';
      ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (prop.type === 'hydro_turbine') {
      ctx.fillStyle = '#083344';
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, -2, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.save();
      ctx.translate(0, -2);
      ctx.rotate(prop.used ? 0 : time * 3.2);
      ctx.strokeStyle = prop.used ? '#334155' : '#67e8f9'; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -12); ctx.stroke();
        ctx.rotate((Math.PI * 2) / 3);
      }
      ctx.restore();
    } else if (prop.type === 'rad_prism') {
      ctx.fillStyle = '#1a2e05';
      ctx.strokeStyle = '#a3e635'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(15, 6); ctx.lineTo(-15, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = prop.used ? '#3f6212' : '#bef264';
      ctx.beginPath(); ctx.arc(0, -3, 5, 0, Math.PI * 2); ctx.fill();
    } else if (prop.type === 'star_obelisk') {
      ctx.fillStyle = '#1e1b4b';
      ctx.strokeStyle = '#818cf8'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(11, -12); ctx.lineTo(13, 14); ctx.lineTo(-13, 14); ctx.lineTo(-11, -12); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!prop.used) {
        ctx.fillStyle = '#c7d2fe';
        ctx.beginPath(); ctx.arc(0, -8, 4.5 + Math.sin(time * 5) * 1.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (prop.type === 'prism_mirror') {
      ctx.fillStyle = '#4a044e';
      ctx.strokeStyle = '#e879f9'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(14, -4); ctx.lineTo(0, 14); ctx.lineTo(-14, -4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = prop.used ? '#581c87' : '#f5d0fe';
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(6, -4); ctx.lineTo(0, 5); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();
    } else if (prop.type === 'entropy_anchor') {
      ctx.fillStyle = '#18181b';
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
      ctx.fillRect(-10, -24, 20, 38);
      ctx.strokeRect(-10, -24, 20, 38);
      if (!prop.used) {
        ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, -8, 17, 6.5, time * 2.2, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(0, -8, 5, 0, Math.PI * 2); ctx.fill();
      }
    }

    if (prop.interactive && (prop.cooldown || 0) > 0) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      const frac = Math.min(1, prop.cooldown / 2.0);
      ctx.beginPath();
      ctx.arc(0, -4, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.restore();
    } else if (prop.interactive && !prop.used && highlighted && prop.label) {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      const tw = (ctx.measureText ? ctx.measureText(prop.label).width : String(prop.label).length * 12) + 14;
      ctx.fillStyle = 'rgba(10, 14, 24, 0.9)';
      ctx.strokeStyle = prop.color || '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-tw / 2, -46, tw, 20);
      ctx.strokeRect(-tw / 2, -46, tw, 20);
      ctx.fillStyle = '#fef3c7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(prop.label, 0, -36);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPedestal(ctx, ped, time, highlighted) {
    ctx.save();
    ctx.translate(ped.x, ped.y);

    // Elastic squash-and-stretch feedback on interaction
    if (ped.bounceTimer && ped.bounceTimer > 0) {
      const bt = ped.bounceTimer;
      const sx = 1 + Math.sin(bt * 28) * Math.min(0.24, bt * 0.6);
      const sy = 1 - Math.sin(bt * 28) * Math.min(0.2, bt * 0.5);
      ctx.scale(sx, sy);
    }

    if (ped.isHubStation) {
      const col = ped.color || '#fbbf24';
      const bob = Math.sin(time * 3.5 + ped.x * 0.05) * 2.5;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(0, 18, 28, 11, 0, 0, Math.PI * 2); ctx.fill();
      if (highlighted) {
        const hr = 34 + Math.sin(time * 8) * 3;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(0, 14, hr, hr * 0.44, 0, 0, Math.PI * 2); ctx.stroke();
      }
      if (ped.npcType === 'gate' || ped.npcType === 'continue_gate') {
        const g = ctx.createRadialGradient(0, -6, 6, 0, -6, 46);
        g.addColorStop(0, '#fff');
        g.addColorStop(0.4, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = 0.6;
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, -6, 46, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = col;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(0, -6, 26, time * 1.8, time * 1.8 + Math.PI * 1.45); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, -6, 18, -time * 2.4, -time * 2.4 + Math.PI * 1.3); ctx.stroke();
      } else if (ped.npcType === 'terminal') {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.fillRect(-18, -24, 36, 36);
        ctx.strokeRect(-18, -24, 36, 36);
        ctx.fillStyle = 'rgba(52, 211, 153, 0.35)';
        ctx.fillRect(-13, -19, 26, 20);
        ctx.fillStyle = '#a7f3d0';
        ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('ID', 0, -6);
      } else if (ped.npcType === 'fish_spot') {
        // Pier fishing bollard + glowing animated water lure indicator
        ctx.fillStyle = '#3b2618';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        ctx.fillRect(-12, -16, 24, 28);
        ctx.strokeRect(-12, -16, 24, 28);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(0, -18 + bob * 0.6, 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(-44, 0, 14 + Math.sin(time * 4) * 4, 0, Math.PI * 2); ctx.stroke();
        ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ped.spotType === 'abyss' ? '🌀' : (ped.spotType === 'deep' ? '⚓' : '🎣'), 0, -2);
      } else if (ped.npcType === 'bait_crate') {
        ctx.fillStyle = '#451a03';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.fillRect(-20, -14, 40, 28);
        ctx.strokeRect(-20, -14, 40, 28);
        ctx.font = '19px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✨', 0, -4 + bob * 0.4);
        // Floating golden fireflies
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(Math.sin(time * 4 + k * 2) * 18, -18 + Math.cos(time * 3 + k) * 6, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (ped.npcType === 'fish_bucket') {
        ctx.fillStyle = '#1e3a5f';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(0, -2, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🪣', 0, -4);
      } else if (ped.npcType === 'pantry') {
        ctx.fillStyle = '#5c2d16';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.2;
        ctx.fillRect(-26, -18, 52, 32);
        ctx.strokeRect(-26, -18, 52, 32);
        ctx.font = '18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🥩', -10, -4);
        ctx.fillText('🐟', 11, -3);
      } else if (ped.npcType === 'spice_rack') {
        ctx.fillStyle = '#4c1d24';
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2.2;
        ctx.fillRect(-24, -18, 48, 32);
        ctx.strokeRect(-24, -18, 48, 32);
        ctx.fillStyle = '#ef4444'; ctx.fillRect(-16, -11, 8, 16);
        ctx.fillStyle = '#fde047'; ctx.fillRect(-4, -11, 8, 16);
        ctx.fillStyle = '#34d399'; ctx.fillRect(8, -11, 8, 16);
      } else if (ped.npcType === 'cauldron') {
        // Giant iron cauldron over animated brick hearth fire
        const flicker = 0.8 + 0.25 * Math.sin(time * 12);
        const fg = ctx.createRadialGradient(0, 6, 4, 0, 6, 52 * flicker);
        fg.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
        fg.addColorStop(0.5, 'rgba(234, 88, 12, 0.35)');
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.arc(0, 6, 52 * flicker, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(-28, 4, 56, 16);
        ctx.fillStyle = '#18181b';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, -4, 28, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ea580c';
        ctx.beginPath(); ctx.ellipse(0, -10, 22, 10, 0, 0, Math.PI * 2); ctx.fill();
        // Rising steam puffs
        for (let k = 0; k < 3; k++) {
          const st = (time * 0.9 + k * 0.33) % 1;
          ctx.fillStyle = `rgba(255,255,255,${(1 - st) * 0.42})`;
          ctx.beginPath(); ctx.arc(Math.sin(time * 3 + k) * 10, -18 - st * 30, 5 + st * 9, 0, Math.PI * 2); ctx.fill();
        }
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🍲', 0, -6 + bob * 0.3);
      } else if (ped.npcType === 'banquet_table') {
        ctx.fillStyle = '#5c3317';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.4;
        ctx.fillRect(-34, -18, 68, 36);
        ctx.strokeRect(-34, -18, 68, 36);
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🍽', 0, -2);
      } else if (ped.npcType === 'cookbook' || ped.npcType === 'blueprint_board') {
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.4;
        ctx.fillRect(-20, -22, 40, 34);
        ctx.strokeRect(-20, -22, 40, 34);
        ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ped.npcType === 'cookbook' ? '📖' : '📋', 0, -5);
      } else if (ped.npcType === 'citadel_building') {
        const b = ped.built || { icon: '🏛', color: '#fde047', level: 1, cat: 'combat' };
        const pulse = 0.5 + 0.5 * Math.sin(time * 3.2 + (ped.plotIdx || 0));
        // Soft ground shadow & carved stone foundation
        ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
        ctx.beginPath(); ctx.ellipse(0, 16, 36, 15, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = b.color || '#fde047';
        ctx.lineWidth = 2.2 + b.level * 0.45;
        ctx.beginPath(); ctx.ellipse(0, 8, 30, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // Miniature architectural silhouette by category
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-24, -18, 48, 28);
        ctx.strokeStyle = b.color || '#fde047';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-24, -18, 48, 28);
        ctx.fillStyle = b.color || '#fde047';
        if (b.cat === 'combat') {
          // Pointed citadel turret roof
          ctx.beginPath(); ctx.moveTo(-29, -16); ctx.lineTo(0, -34); ctx.lineTo(29, -16); ctx.closePath(); ctx.fill();
        } else if (b.cat === 'prod') {
          // Industrial sloped roof + smokestack
          ctx.fillRect(-28, -22, 56, 8);
          ctx.fillRect(14, -34, 9, 14);
        } else {
          // Cozy sanctuary dome/banner roof
          ctx.beginPath(); ctx.arc(0, -16, 26, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 0.2 + 0.16 * pulse;
        ctx.beginPath(); ctx.arc(0, -4, 24 + b.level * 3, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(b.icon, 0, -4 + bob * 0.3);
        ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#fde047';
        ctx.fillText('★'.repeat(b.level), 0, 26);
      } else if (ped.npcType === 'hub_event') {
        const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
        const eg = ctx.createRadialGradient(0, -4, 4, 0, -4, 46 + pulse * 10);
        eg.addColorStop(0, `${col}88`);
        eg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(0, -4, 46 + pulse * 10, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.rotate(time * 1.8);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.arc(0, 4, 26, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#1e1b4b';
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, -4 + bob * 0.6, 19, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ped.icon || '⚡', 0, -4 + bob * 0.6);
        // Bouncing golden exclamation alert
        const ey = -48 + Math.sin(time * 8.5) * 4;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(18, ey + 14, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 12px sans-serif';
        ctx.fillText('!', 18, ey + 14.5);
      } else if (ped.npcType === 'citadel_plot') {
        if (ped.built) {
          const pulse = 0.5 + 0.5 * Math.sin(time * 3.5 + ped.plotIdx);
          ctx.fillStyle = '#131826';
          ctx.strokeStyle = ped.built.color || '#fde047';
          ctx.lineWidth = 2.4 + ped.built.level * 0.6;
          ctx.fillRect(-32, -22, 64, 42);
          ctx.strokeRect(-32, -22, 64, 42);
          ctx.fillStyle = ped.built.color || '#fde047';
          ctx.globalAlpha = 0.2 + 0.16 * pulse;
          ctx.beginPath(); ctx.arc(0, -4, 24 + ped.built.level * 4, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(ped.built.icon, 0, -4 + bob * 0.35);
          ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
          ctx.fillStyle = '#fde047';
          ctx.fillText('★'.repeat(ped.built.level), 0, 26);
        } else {
          // Empty glowing dashed cyan blueprint hologram pad
          ctx.save();
          ctx.setLineDash([7, 5]);
          ctx.strokeStyle = highlighted ? '#fde047' : 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = highlighted ? 2.6 : 1.8;
          ctx.fillStyle = highlighted ? 'rgba(56, 189, 248, 0.18)' : 'rgba(15, 23, 42, 0.42)';
          ctx.fillRect(-30, -20, 60, 38);
          ctx.strokeRect(-30, -20, 60, 38);
          ctx.setLineDash([]);
          ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillStyle = highlighted ? '#fde047' : 'rgba(125, 211, 252, 0.72)';
          ctx.fillText('+', 0, -2);
          ctx.restore();
        }
      } else if (ped.npcType === 'harvest_crate') {
        const hasLoot = (ped.pendingCycles || 0) > 0;
        if (hasLoot) {
          const hg = ctx.createRadialGradient(0, -4, 6, 0, -4, 42);
          hg.addColorStop(0, 'rgba(253, 224, 71, 0.65)');
          hg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = hg;
          ctx.beginPath(); ctx.arc(0, -4, 42, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#451a03';
        ctx.strokeStyle = hasLoot ? '#fde047' : '#d97706';
        ctx.lineWidth = 2.4;
        ctx.fillRect(-24, -18, 48, 34);
        ctx.strokeRect(-24, -18, 48, 34);
        ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('📦', 0, -2 + (hasLoot ? bob : 0));
      } else if (ped.npcType === 'expedition_gate') {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.fillRect(-22, -26, 44, 42);
        ctx.strokeRect(-22, -26, 44, 42);
        ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🧭', 0, -6 + bob * 0.4);
      } else if (ped.npcType === 'ritual_altar') {
        const ag = ctx.createRadialGradient(0, -4, 4, 0, -4, 52);
        ag.addColorStop(0, 'rgba(192, 132, 252, 0.72)');
        ag.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = ag;
        ctx.beginPath(); ctx.arc(0, -4, 52, 0, Math.PI * 2); ctx.fill();
        ctx.save();
        ctx.rotate(time * 1.4);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(0, -4, 28, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.font = '24px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🔥', 0, -5 + bob * 0.5);
      } else {
        ctx.fillStyle = ped.npcType === 'instructor' ? '#3b0f18' : (ped.npcType === 'quartermaster' ? '#064e3b' : '#1e293b');
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, -2 + bob, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f1d2b6';
        ctx.beginPath(); ctx.arc(0, -18 + bob, 9.5, 0, Math.PI * 2); ctx.fill();
        if (ped.npcType === 'instructor') {
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(-10, -27 + bob, 20, 5);
        } else if (ped.npcType === 'quartermaster') {
          ctx.fillStyle = '#34d399';
          ctx.fillRect(-3, 2 + bob, 6, 12);
          ctx.fillRect(-6, 5 + bob, 12, 4);
        }
        ctx.fillStyle = col;
        ctx.fillRect(-5, -20 + bob, 3, 2.5);
        ctx.fillRect(2, -20 + bob, 3, 2.5);
        const iconMap = {
          blacksmith: '⚒', armorer: '🔫', instructor: '⚔', quartermaster: '📦',
          archivist: '📜', angler: '🎣', chef: '🍳', architect: '🏰'
        };
        const icon = iconMap[ped.npcType] || '';
        if (icon) {
          ctx.font = '14px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(icon, 20, -12 + bob);
        }
      }
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(ped.label, 0, -40 + bob * 0.4);
      ctx.fillStyle = highlighted ? '#fde047' : '#f8fafc';
      ctx.fillText(ped.label, 0, -40 + bob * 0.4);
      // Floating pulsing [E] keycap indicator when highlighted
      if (highlighted) {
        const ey = -58 + Math.sin(time * 9) * 3;
        ctx.fillStyle = '#fde047';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.fillRect(-11, ey - 9, 22, 18);
        ctx.strokeRect(-11, ey - 9, 22, 18);
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 11px sans-serif';
        ctx.fillText('E', 0, ey + 1);
      }
      ctx.restore();
      return;
    }

    // Base stone pedestal
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath(); ctx.ellipse(0, 16, 26, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = highlighted ? '#334155' : '#1e293b';
    ctx.strokeStyle = highlighted ? '#fbbf24' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = highlighted ? 3 : 2;
    ctx.beginPath(); ctx.ellipse(0, 8, 24, 11, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (ped.taken) {
      ctx.restore();
      return;
    }

    let color = ped.color || '#fbbf24';
    let icon = '';
    let title = ped.label || '';
    if (ped.blind) {
      color = '#e879f9';
      icon = '?';
      title = '??? 未知遗物';
    } else if (ped.kind === 'relic' && XLY.RELICS[ped.itemId]) {
      const r = XLY.RELICS[ped.itemId];
      color = r.color || C.RARITY_COLOR[r.rarity];
      icon = r.icon;
      title = r.name;
    } else if (ped.kind === 'weapon' && XLY.WEAPONS[ped.itemId]) {
      const w = XLY.WEAPONS[ped.itemId];
      color = w.color;
      icon = w.icon;
      title = w.name;
    } else if (ped.kind === 'camp_heal') {
      icon = '🔥';
    } else if (ped.kind === 'camp_forge') {
      icon = '⚒';
    } else if (ped.kind === 'heal_bundle') {
      icon = '✚';
    }

    // Aura
    const bob = Math.sin(time * 4 + ped.x) * 4;
    const g = ctx.createRadialGradient(0, -14 + bob, 3, 0, -14 + bob, 32);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -14 + bob, 32, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    // Floating item circle
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, -14 + bob, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, 0, -13 + bob);

    // Name & price tag
    ctx.font = 'bold 11px sans-serif';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeText(title, 0, -38 + bob * 0.4);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(title, 0, -38 + bob * 0.4);
    if (ped.price) {
      const pTxt = ped.currency === 'maxhp' ? `-${ped.price / 2}心上限` : `$${ped.price}`;
      ctx.strokeText(pTxt, 0, 29);
      ctx.fillStyle = ped.currency === 'maxhp' ? '#fb7185' : '#fde047';
      ctx.fillText(pTxt, 0, 29);
    }
    ctx.restore();
  }

  function drawPickup(ctx, pk, time) {
    const bob = Math.sin(time * 6 + pk.x) * 2.5;
    ctx.save();
    ctx.translate(pk.x, pk.y + bob);
    if (pk.kind === 'coin') {
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (pk.kind === 'heart') {
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('❤', 0, 0);
    } else if (pk.kind === 'shield') {
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🛡', 0, 0);
    } else if (pk.kind === 'bomb') {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (pk.kind === 'key') {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🔑', 0, 0);
    } else if (pk.kind === 'shard') {
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.moveTo(0, -10); ctx.lineTo(7, 0); ctx.lineTo(0, 10); ctx.lineTo(-7, 0); ctx.closePath();
      ctx.fill();
    } else if (pk.kind === 'xp_gem') {
      const col = pk.tier >= 3 ? '#fde047' : (pk.tier === 2 ? '#34d399' : '#38bdf8');
      const sz = pk.tier >= 3 ? 10 : (pk.tier === 2 ? 8 : 6.5);
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.34;
      ctx.beginPath(); ctx.arc(0, 0, sz * 1.75, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.72, 0); ctx.lineTo(0, sz); ctx.lineTo(-sz * 0.72, 0);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (pk.kind === 'magnet') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath(); ctx.arc(0, 0, 15 + Math.sin(time * 9) * 3, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🧲', 0, 0);
    } else if (pk.kind === 'meat') {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.32)';
      ctx.beginPath(); ctx.arc(0, 0, 14 + Math.sin(time * 7) * 2, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🍗', 0, 0);
    } else if (pk.kind === 'nuke') {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.42)';
      ctx.beginPath(); ctx.arc(0, 0, 16 + Math.sin(time * 12) * 3, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 19px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('☢', 0, 0);
    }
    ctx.restore();
  }

  function drawPortal(ctx, portal, time, highlighted) {
    if (!portal || !portal.active) return;
    ctx.save();
    ctx.translate(portal.x, portal.y);
    const pulse = 1 + Math.sin(time * 5) * 0.08;
    const col = portal.isEndlessNext ? '#c084fc' : (portal.isBossVictory ? '#fbbf24' : '#38bdf8');

    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 48 * pulse);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.35, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 48 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    ctx.strokeStyle = highlighted ? '#fde047' : col;
    ctx.lineWidth = highlighted ? 4 : 3;
    ctx.beginPath(); ctx.arc(0, 0, 26, time * 2, time * 2 + Math.PI * 1.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 18, -time * 3, -time * 3 + Math.PI * 1.3); ctx.stroke();

    const interactKey = (XLY.Save && XLY.Save.getKeybinds && XLY.Save.formatKeyLabel)
      ? XLY.Save.formatKeyLabel(XLY.Save.getKeybinds().interact)
      : 'E';
    const portalLabel = portal.isEndlessNext
      ? `进入无尽第 ${portal.endlessNextFloor || ''} 层 [${interactKey}]`
      : (portal.isBossVictory ? `结算 / 下一章 [${interactKey}]` : `前往下一节点 [${interactKey}]`);
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeText(portalLabel, 0, -38);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(portalLabel, 0, -38);
    ctx.restore();
  }

  function drawCodexPortrait(canvas, def, isBoss, locked) {
    if (!canvas || !canvas.getContext || !def) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cw = canvas.width || 112;
    const ch = canvas.height || 112;
    ctx.clearRect(0, 0, cw, ch);

    // Subtle radial portrait spotlight
    const bg = ctx.createRadialGradient(cw * 0.5, ch * 0.42, 6, cw * 0.5, ch * 0.5, cw * 0.55);
    bg.addColorStop(0, locked ? 'rgba(30,36,48,0.65)' : (def.accent ? `${def.accent}33` : 'rgba(217,138,43,0.22)'));
    bg.addColorStop(1, 'rgba(9,10,14,0.96)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cw, ch);

    if (locked) {
      ctx.fillStyle = 'rgba(148,163,184,0.38)';
      ctx.font = `900 ${Math.round(cw * 0.42)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', cw / 2, ch / 2 + 2);
      return;
    }

    ctx.save();
    ctx.translate(cw / 2, ch / 2 + (isBoss ? 2 : 4));
    const targetR = isBoss ? cw * 0.26 : cw * 0.25;
    const scale = targetR / Math.max(12, def.radius || 20);
    ctx.scale(scale, scale);

    if (isBoss) {
      drawBoss(ctx, { ...def, x: 0, y: 0, bossId: def.id, phase: 1, hitFlash: 0 }, 0.6);
    } else {
      drawEnemy(ctx, {
        ...def,
        x: 0, y: 0,
        hp: def.hp || 100, maxHp: def.hp || 100,
        facing: 0, seed: 0, spawnTimer: 0, hitFlash: 0,
        poisonTimer: 0, frostTimer: 0, skillCastFlash: 0, buffTimer: 0,
        isElite: false
      }, 0.6);
    }
    ctx.restore();
  }

  function drawCharacterPortrait(canvas, charId, time) {
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cw = canvas.width || 112;
    const ch = canvas.height || 112;
    const cid = charId || 'vanguard';
    const INK = '#0b0d12';
    const P = {
      vanguard: { coat: '#2d333d', coatSh: '#1b1f27', trim: '#c48436', scarf: '#9e2f3c', scarfHi: '#cc4b58', hair: '#1c212b', hairHi: '#424c5e', skin: '#edd0b6', skinSh: '#c9a384', eye: '#e3a548' },
      blade_saint: { coat: '#23314a', coatSh: '#151f30', trim: '#d1a34b', scarf: '#2d7f9c', scarfHi: '#5db4d0', hair: '#d8dee8', hairHi: '#f4f7fb', skin: '#f1d8c2', skinSh: '#c9a78c', eye: '#4cc0df' },
      technomancer: { coat: '#263445', coatSh: '#161f2b', trim: '#4c99b8', scarf: '#485266', scarfHi: '#74829c', hair: '#ccd5e3', hairHi: '#f0f4fa', skin: '#edd5be', skinSh: '#c4a287', eye: '#4ebad6' },
      juggernaut: { coat: '#3c4048', coatSh: '#23262c', trim: '#c27b38', scarf: '#5a3a26', scarfHi: '#8a5d3f', hair: '#2b2420', hairHi: '#52463f', skin: '#d8b69b', skinSh: '#a88469', eye: '#e8a23c' },
      phantom: { coat: '#1e1c29', coatSh: '#111018', trim: '#b54058', scarf: '#7c2437', scarfHi: '#b54058', hair: '#16151f', hairHi: '#35324a', skin: '#e6cfc0', skinSh: '#b89b89', eye: '#d94c62' }
    }[cid] || { coat: '#2d333d', coatSh: '#1b1f27', trim: '#c48436', scarf: '#9e2f3c', scarfHi: '#cc4b58', hair: '#1c212b', hairHi: '#424c5e', skin: '#edd0b6', skinSh: '#c9a384', eye: '#e3a548' };

    ctx.clearRect(0, 0, cw, ch);
    ctx.save();
    ctx.scale(cw / 112, ch / 112);

    // 1) Matte dark architectural backdrop (NO radial neon glow)
    ctx.fillStyle = '#12151d';
    ctx.fillRect(0, 0, 112, 112);

    // Subtle 45-degree drafting hatch lines
    ctx.strokeStyle = '#1c212e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -112; x < 224; x += 14) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 112, 112);
    }
    ctx.stroke();

    // Accent horizontal divider bar behind shoulders
    ctx.fillStyle = '#191d27';
    ctx.fillRect(0, 68, 112, 44);
    ctx.fillStyle = P.trim;
    ctx.fillRect(0, 67, 112, 1.5);

    // 4 crisp corner frame bracket ticks
    ctx.strokeStyle = P.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(5, 16); ctx.lineTo(5, 5); ctx.lineTo(16, 5);
    ctx.moveTo(96, 5); ctx.lineTo(107, 5); ctx.lineTo(107, 16);
    ctx.moveTo(5, 96); ctx.lineTo(5, 107); ctx.lineTo(16, 107);
    ctx.moveTo(96, 107); ctx.lineTo(107, 107); ctx.lineTo(107, 96);
    ctx.stroke();

    const breath = Math.sin((time || 0) * 2.2) * 1.1;

    // 2) Iconic weapon silhouette behind shoulder
    ctx.save();
    ctx.translate(0, breath * 0.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    if (cid === 'vanguard') {
      // Tactical carbine barrel rising behind right shoulder
      ctx.save();
      ctx.translate(82, 44);
      ctx.rotate(0.38);
      ctx.fillStyle = '#252b36';
      ctx.fillRect(-5, -36, 10, 66); ctx.strokeRect(-5, -36, 10, 66);
      ctx.fillStyle = '#475166';
      ctx.fillRect(-2, -32, 4, 24);
      ctx.fillStyle = P.trim;
      ctx.fillRect(-6, -12, 12, 4);
      ctx.restore();
    } else if (cid === 'blade_saint') {
      // Crossed katana hilts
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(56 + side * 24, 52);
        ctx.rotate(side * 0.42);
        ctx.fillStyle = '#1b2029';
        ctx.fillRect(-3.5, -42, 7, 72); ctx.strokeRect(-3.5, -42, 7, 72);
        ctx.fillStyle = P.trim;
        ctx.fillRect(-9, -20, 18, 4); ctx.strokeRect(-9, -20, 18, 4);
        ctx.fillStyle = P.scarf;
        ctx.fillRect(-3.5, -42, 7, 22);
        ctx.restore();
      });
    } else if (cid === 'technomancer') {
      // Rail-emitter lance + clean geometric ring frame
      ctx.save();
      ctx.translate(86, 48);
      ctx.rotate(0.24);
      ctx.fillStyle = '#1e2c3d';
      ctx.fillRect(-4, -38, 8, 72); ctx.strokeRect(-4, -38, 8, 72);
      ctx.fillStyle = P.trim;
      ctx.fillRect(-1.5, -36, 3, 46);
      ctx.restore();
    } else if (cid === 'juggernaut') {
      // Heavy siege hammer head behind shoulder
      ctx.save();
      ctx.translate(86, 36);
      ctx.rotate(0.32);
      ctx.fillStyle = '#262930';
      ctx.fillRect(-3, -10, 6, 70); ctx.strokeRect(-3, -10, 6, 70);
      ctx.fillStyle = '#474c57';
      ctx.fillRect(-16, -24, 32, 18); ctx.strokeRect(-16, -24, 32, 18);
      ctx.fillStyle = P.trim;
      ctx.fillRect(-16, -17, 32, 4);
      ctx.restore();
    } else if (cid === 'phantom') {
      // Curved twin assassin daggers
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(56 + side * 26, 48);
        ctx.rotate(side * 0.55);
        ctx.fillStyle = '#38324a';
        ctx.beginPath();
        ctx.moveTo(0, -34); ctx.quadraticCurveTo(side * 8, -14, 2, 18);
        ctx.lineTo(-4, 18); ctx.quadraticCurveTo(side * 2, -14, 0, -34);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = P.trim;
        ctx.fillRect(-6, 14, 12, 3.5);
        ctx.restore();
      });
    }
    ctx.restore();

    // 3) 3/4 Bust: Shoulders, Armor/Coat, Collar & Sash
    ctx.save();
    ctx.translate(56, 62 + breath);

    // Broad coat / armor shoulders
    const shW = cid === 'juggernaut' ? 48 : 42;
    ctx.fillStyle = P.coat;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-shW, 52);
    ctx.lineTo(-shW + 5, 22);
    ctx.quadraticCurveTo(-24, 10, -10, 8);
    ctx.lineTo(10, 8);
    ctx.quadraticCurveTo(24, 10, shW - 5, 22);
    ctx.lineTo(shW, 52);
    ctx.closePath();
    ctx.fill();

    // Matte cel-shadow across right shoulder & chest
    ctx.fillStyle = P.coatSh;
    ctx.beginPath();
    ctx.moveTo(4, 8);
    ctx.lineTo(10, 8);
    ctx.quadraticCurveTo(24, 10, shW - 5, 22);
    ctx.lineTo(shW, 52);
    ctx.lineTo(6, 52);
    ctx.closePath();
    ctx.fill();

    // Crisp outer shoulder outline
    ctx.beginPath();
    ctx.moveTo(-shW, 52);
    ctx.lineTo(-shW + 5, 22);
    ctx.quadraticCurveTo(-24, 10, -10, 8);
    ctx.lineTo(10, 8);
    ctx.quadraticCurveTo(24, 10, shW - 5, 22);
    ctx.lineTo(shW, 52);
    ctx.stroke();

    // Bespoke chest rigging & lapels
    if (cid === 'vanguard') {
      ctx.strokeStyle = '#5c4128';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-26, 14); ctx.lineTo(18, 52); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = '#d1a34b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.fillRect(-19 + i * 9, 20 + i * 7, 5, 8);
        ctx.strokeRect(-19 + i * 9, 20 + i * 7, 5, 8);
      }
    } else if (cid === 'blade_saint') {
      ctx.fillStyle = P.trim;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-26, 14); ctx.lineTo(-14, 12); ctx.lineTo(20, 52); ctx.lineTo(6, 52);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (cid === 'technomancer') {
      ctx.fillStyle = '#141a24';
      ctx.strokeStyle = P.trim;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-14, 24, 28, 18);
      ctx.strokeRect(-14, 24, 28, 18);
      ctx.fillStyle = P.trim;
      ctx.fillRect(-8, 30, 16, 4);
    } else if (cid === 'juggernaut') {
      // Heavy riveted pauldrons & fur collar mantle
      [-1, 1].forEach((side) => {
        ctx.fillStyle = '#4a4e57';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(side * 16, 10);
        ctx.lineTo(side * 44, 16);
        ctx.lineTo(side * 48, 38);
        ctx.lineTo(side * 22, 34);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = P.trim;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(side * 20, 14); ctx.lineTo(side * 42, 20); ctx.stroke();
      });
      ctx.fillStyle = '#2a2d33';
      ctx.fillRect(-16, 26, 32, 18);
      ctx.fillStyle = P.trim;
      ctx.fillRect(-7, 32, 14, 5);
    } else if (cid === 'phantom') {
      ctx.strokeStyle = P.trim;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(22, 16); ctx.lineTo(-18, 50); ctx.stroke();
    }

    // Layered neck scarf / tactical cowl
    ctx.fillStyle = P.scarf;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-22, 12);
    ctx.quadraticCurveTo(0, 22, 22, 12);
    ctx.lineTo(25, 22);
    ctx.quadraticCurveTo(0, 34, -25, 22);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = P.scarfHi;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-18, 16); ctx.quadraticCurveTo(0, 24, 18, 16); ctx.stroke();

    // 4) Detailed Head / Helmet / Hood Bust
    ctx.save();
    ctx.translate(0, -14);

    if (cid === 'juggernaut') {
      ctx.fillStyle = '#32363f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-20, 20);
      ctx.lineTo(-22, -6);
      ctx.lineTo(-12, -22);
      ctx.lineTo(12, -22);
      ctx.lineTo(22, -6);
      ctx.lineTo(20, 20);
      ctx.lineTo(10, 27);
      ctx.lineTo(-10, 27);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#1e2128';
      ctx.beginPath();
      ctx.moveTo(2, -22); ctx.lineTo(12, -22); ctx.lineTo(22, -6); ctx.lineTo(20, 20); ctx.lineTo(10, 27); ctx.lineTo(2, 27);
      ctx.closePath(); ctx.fill();

      // Visor housing & crisp amber T-slit
      ctx.fillStyle = '#0e1015';
      ctx.fillRect(-16, -4, 32, 9);
      ctx.fillStyle = P.eye;
      ctx.fillRect(-13, -1.5, 26, 4);
      ctx.fillRect(-2.5, -1.5, 5, 14);
      // Forehead crest plate
      ctx.fillStyle = P.trim;
      ctx.fillRect(-3.5, -21, 7, 13);
    } else if (cid === 'phantom') {
      // Deep hooded cloak + sculpted half-face respirator
      ctx.fillStyle = P.coat;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(27, -2);
      ctx.lineTo(22, 26);
      ctx.lineTo(-22, 26);
      ctx.lineTo(-27, -2);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#0c0b12';
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.lineTo(19, -1);
      ctx.lineTo(16, 22);
      ctx.lineTo(-16, 22);
      ctx.lineTo(-19, -1);
      ctx.closePath(); ctx.fill();

      // Upper skin brow & fierce crimson eyes
      ctx.fillStyle = P.skin;
      ctx.fillRect(-13, -6, 26, 13);
      ctx.fillStyle = P.skinSh;
      ctx.fillRect(3, -6, 10, 13);
      [-7.5, 7.5].forEach((ex) => {
        ctx.fillStyle = '#f8f5ef';
        ctx.fillRect(ex - 4.2, -1.5, 8.4, 4.4);
        ctx.fillStyle = P.eye;
        ctx.fillRect(ex - 2.2, -1.2, 4.4, 4);
        ctx.fillStyle = INK;
        ctx.fillRect(ex - 1, -0.4, 2, 2.2);
        ctx.fillStyle = '#fff';
        ctx.fillRect(ex - 2.2, -1.2, 1.5, 1.4);
      });
      // Angled fierce eyebrows
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-13, -5); ctx.lineTo(-3, -2);
      ctx.moveTo(13, -5); ctx.lineTo(3, -2);
      ctx.stroke();

      // Half-face respirator mask
      ctx.fillStyle = '#2d2838';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-16, 5); ctx.lineTo(16, 5); ctx.lineTo(14, 20); ctx.lineTo(0, 26); ctx.lineTo(-14, 20);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.trim;
      ctx.fillRect(-11, 11, 5, 4);
      ctx.fillRect(6, 11, 5, 4);
      ctx.fillRect(-3, 14, 6, 3);
      // Hood rim highlight
      ctx.strokeStyle = P.trim;
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(-22, -2); ctx.stroke();
    } else {
      // Blade Saint rear ponytail
      if (cid === 'blade_saint') {
        ctx.fillStyle = P.hair;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-10, -24);
        ctx.quadraticCurveTo(-36, -12, -38, 22);
        ctx.quadraticCurveTo(-24, 10, -14, -8);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }

      // Shaded neck
      ctx.fillStyle = P.skinSh;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-7, 14, 14, 12);
      ctx.strokeRect(-7, 14, 14, 12);

      // Sculpted 3/4 face & jawline
      ctx.fillStyle = P.skin;
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.arc(0, -8, 18, Math.PI, Math.PI * 2);
      ctx.lineTo(17, 6);
      ctx.lineTo(10, 17);
      ctx.lineTo(0, 22);
      ctx.lineTo(-10, 17);
      ctx.lineTo(-17, 6);
      ctx.closePath();
      ctx.fill();

      // Right jawline cel shadow
      ctx.fillStyle = P.skinSh;
      ctx.beginPath();
      ctx.moveTo(9, -6); ctx.lineTo(17, 6); ctx.lineTo(10, 17); ctx.lineTo(0, 22); ctx.lineTo(7, 12); ctx.lineTo(11, 2);
      ctx.closePath(); ctx.fill();

      // Head outline
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.arc(0, -8, 18, Math.PI, Math.PI * 2);
      ctx.lineTo(17, 6);
      ctx.lineTo(10, 17);
      ctx.lineTo(0, 22);
      ctx.lineTo(-10, 17);
      ctx.lineTo(-17, 6);
      ctx.closePath();
      ctx.stroke();

      // Vanguard cheek scar
      if (cid === 'vanguard') {
        ctx.strokeStyle = '#9e5352';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-5, 10); ctx.stroke();
      }

      // Subtle nose bridge & determined mouth
      ctx.strokeStyle = '#9e7a5f';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(1, 3); ctx.lineTo(-1, 8); ctx.lineTo(2, 9); ctx.stroke();
      ctx.strokeStyle = '#6e4d3a';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-5, 14); ctx.lineTo(5, 13.2); ctx.stroke();

      // Detailed stylized eyes
      [-7.8, 7.2].forEach((ex) => {
        ctx.fillStyle = '#f8f5ef';
        ctx.fillRect(ex - 4.2, -1.5, 8.4, 5.4);
        ctx.fillStyle = P.eye;
        ctx.fillRect(ex - 2.3, -1.2, 4.6, 4.8);
        ctx.fillStyle = INK;
        ctx.fillRect(ex - 1.1, -0.1, 2.2, 2.6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ex - 2.2, -1.0, 1.8, 1.6);
        // Thick upper lash line
        ctx.fillStyle = INK;
        ctx.fillRect(ex - 4.6, -2.8, 9.2, 1.8);
      });
      // Expressive angled eyebrows
      ctx.strokeStyle = P.hair;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-13, -5.8); ctx.lineTo(-3, -3.5);
      ctx.moveTo(12.5, -5.8); ctx.lineTo(2.5, -3.5);
      ctx.stroke();

      // Technomancer ocular monocle
      if (cid === 'technomancer') {
        ctx.strokeStyle = P.trim;
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(7.2, 1.2, 6, 0, Math.PI * 2); ctx.stroke();
      }

      // Layered windswept hair strands with 2-tone cel highlight
      ctx.fillStyle = P.hair;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-21, 5);
      ctx.lineTo(-22, -12);
      ctx.lineTo(-14, -26);
      ctx.lineTo(-3, -30);
      ctx.lineTo(9, -28);
      ctx.lineTo(20, -16);
      ctx.lineTo(22, 4);
      ctx.lineTo(15, -5);
      ctx.lineTo(10, 2);
      ctx.lineTo(5, -9);
      ctx.lineTo(-1, -1);
      ctx.lineTo(-7, -10);
      ctx.lineTo(-14, -3);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = P.hairHi;
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.quadraticCurveTo(0, -25, 13, -18);
      ctx.lineTo(11, -14);
      ctx.quadraticCurveTo(0, -20, -12, -14);
      ctx.closePath();
      ctx.fill();

      if (cid === 'blade_saint') {
        ctx.fillStyle = P.trim;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.fillRect(-19, -15, 38, 4.5);
        ctx.strokeRect(-19, -15, 38, 4.5);
      } else if (cid === 'technomancer') {
        // Brass aviator goggles resting on brow
        ctx.fillStyle = '#3b3328';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.fillRect(-19, -19, 38, 5.5);
        ctx.strokeRect(-19, -19, 38, 5.5);
        [-8.5, 8.5].forEach((gx) => {
          ctx.fillStyle = '#735834';
          ctx.beginPath(); ctx.arc(gx, -16.5, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#4ebad6';
          ctx.beginPath(); ctx.arc(gx, -16.5, 3.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#e6f5fa';
          ctx.fillRect(gx - 2, -18.5, 2.4, 1.8);
        });
      }
    }

    ctx.restore(); // end head
    ctx.restore(); // end bust
    ctx.restore(); // end canvas scale
  }

  function paintRoomDecorations(ctx, room, biomeId, p, ts) {
    if (!room || !Array.isArray(room.decor) || room.decor.length === 0) return;
    ctx.save();
    for (const d of room.decor) {
      ctx.save();
      ctx.translate(d.x, d.y);
      if (d.rot) ctx.rotate(d.rot);
      if (d.kind === 'carpet') {
        ctx.fillStyle = 'rgba(127, 29, 29, 0.36)';
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.lineWidth = 2;
        const w = d.w || 110; const h = d.h || 200;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8);
      } else if (d.kind === 'rune_circle') {
        ctx.strokeStyle = p.wallTrim || '#c084fc';
        ctx.globalAlpha = 0.24;
        ctx.lineWidth = 1.6;
        const rr = d.r || 20;
        ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, rr * 0.62, 0, Math.PI * 2); ctx.stroke();
      } else if (d.kind === 'oil_stain') {
        ctx.fillStyle = 'rgba(9, 13, 22, 0.42)';
        ctx.beginPath(); ctx.ellipse(0, 0, d.r || 16, (d.r || 16) * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === 'warn_stripe') {
        ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
        ctx.fillRect(-18, -5, 36, 10);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.fillRect(-10, -5, 7, 10); ctx.fillRect(4, -5, 7, 10);
      } else if (d.kind === 'moss_patch') {
        ctx.fillStyle = 'rgba(20, 83, 45, 0.36)';
        ctx.beginPath(); ctx.ellipse(0, 0, d.r || 18, (d.r || 18) * 0.72, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
        ctx.beginPath(); ctx.arc(-4, -3, 4, 0, Math.PI * 2); ctx.fill();
      } else if (d.kind === 'frost_rime') {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
        ctx.lineWidth = 1.4;
        const rr = d.r || 14;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.moveTo(-rr, 0); ctx.lineTo(rr, 0); ctx.stroke();
          ctx.rotate(Math.PI / 3);
        }
      } else if (d.kind === 'bone_pile') {
        ctx.strokeStyle = 'rgba(214, 211, 209, 0.38)';
        ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(9, 4); ctx.moveTo(-7, 6); ctx.lineTo(8, -5); ctx.stroke();
      } else if (d.kind === 'gear_inlay') {
        ctx.strokeStyle = 'rgba(217, 159, 63, 0.26)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.stroke();
      } else if (d.kind === 'shard_glint') {
        ctx.fillStyle = p.torchColor || '#fde047';
        ctx.globalAlpha = 0.26;
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5, 0); ctx.lineTo(0, 8); ctx.lineTo(-5, 0); ctx.closePath(); ctx.fill();
      } else if (d.kind === 'rubble' || d.kind === 'crack_cluster') {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(-8, -3, 6, 5); ctx.fillRect(2, 2, 7, 5); ctx.fillRect(-2, -9, 5, 4);
      } else if (d.kind === 'wall_banner') {
        ctx.fillStyle = p.wallTrim || '#991b1b';
        ctx.globalAlpha = 0.62;
        ctx.fillRect(-9, -12, 18, 28);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-10, -13, 20, 4);
      } else if (d.kind === 'wall_pipe') {
        ctx.fillStyle = '#475569';
        ctx.fillRect(-26, -6, 52, 8);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-26, -6, 52, 2.5);
      } else if (d.kind === 'wall_chain') {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(-6, 18); ctx.moveTo(6, -12); ctx.lineTo(6, 14); ctx.stroke();
        ctx.setLineDash([]);
      } else if (d.kind === 'wall_glass') {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.fillRect(-12, -12, 24, 26); ctx.strokeRect(-12, -12, 24, 26);
      } else if (d.kind === 'wall_vent' || d.kind === 'wall_alcove') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(-14, -10, 28, 22);
        ctx.strokeStyle = p.wallTrim || '#64748b';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(-14, -10, 28, 22);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function paintStaticRoomBase(ctx, room, biomeId, p, ts) {
    // 1. Floor tiles
    for (let r = C.MIN_ROW; r <= C.MAX_ROW; r++) {
      for (let c = C.MIN_COL; c <= C.MAX_COL; c++) {
        const v = (room.tileVariants && room.tileVariants[r] && room.tileVariants[r][c]) || 0;
        const tileImg = getFloorTile(biomeId, v);
        if (tileImg && ctx.drawImage) {
          ctx.drawImage(tileImg, c * ts, r * ts, ts, ts);
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? p.floorA : p.floorB;
          ctx.fillRect(c * ts, r * ts, ts, ts);
        }
      }
    }

    // Center decorative emblem depending on room type
    ctx.save();
    ctx.translate(C.CENTER_X, C.CENTER_Y);
    ctx.globalAlpha = 0.22;
    if (room.type === 'boss') {
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 125, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 92, 0, Math.PI * 2); ctx.stroke();
    } else if (room.type === 'altar') {
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 96, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 / 6) * i;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 96, Math.sin(a) * 96); ctx.lineTo(Math.cos(a + 2.094) * 96, Math.sin(a + 2.094) * 96); ctx.stroke();
      }
    } else if (room.type === 'shop') {
      ctx.fillStyle = '#f59e0b'; ctx.fillRect(-210, -45, 420, 90);
    } else if (room.type === 'treasure' || room.type === 'secret') {
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 82, 0, Math.PI * 2); ctx.stroke();
    } else if (room.type === 'hub') {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = '#4c1d24'; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 18, 128, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 18, 98, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(217, 119, 6, 0.22)';
      ctx.fillRect(-480, -28, 355, 56);
      ctx.fillRect(125, -28, 355, 56);
      ctx.fillRect(-32, 138, 64, 155);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.fillRect(-355, -26, 130, 260);
      ctx.fillRect(225, -110, 145, 290);
    } else if (room.type === 'hub_fishing') {
      ctx.restore(); ctx.save();
      for (let r = C.MIN_ROW; r <= C.MAX_ROW; r++) {
        for (let c = 9; c <= C.MAX_COL; c++) {
          const x = c * ts; const y = r * ts;
          ctx.fillStyle = (r + c) % 2 === 0 ? '#3b2618' : '#322014';
          ctx.fillRect(x, y, ts, ts);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(x, y + 15, ts, 2); ctx.fillRect(x, y + 31, ts, 2);
          ctx.fillRect(x, y + 47, ts, 2); ctx.fillRect(x, y + 62, ts, 2);
        }
      }
      [2, 5, 8].forEach((pr) => {
        for (let c = 6; c <= 8; c++) {
          const x = c * ts; const y = pr * ts;
          ctx.fillStyle = '#4e331f'; ctx.fillRect(x, y + 6, ts, ts - 12);
          ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 7, ts - 2, ts - 14);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          for (let px = 12; px < ts; px += 14) ctx.fillRect(x + px, y + 7, 2, ts - 14);
          if (c === 6) {
            ctx.fillStyle = '#291a10'; ctx.strokeStyle = '#d97706'; ctx.lineWidth = 1.6;
            ctx.fillRect(x + 2, y + 2, 10, 12); ctx.strokeRect(x + 2, y + 2, 10, 12);
            ctx.fillRect(x + 2, y + ts - 14, 10, 12); ctx.strokeRect(x + 2, y + ts - 14, 10, 12);
          }
        }
      });
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.fillRect(9 * ts - 3, ts, 5, (C.MAX_ROW - C.MIN_ROW + 1) * ts);
      ctx.save();
    } else if (room.type === 'hub_kitchen') {
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(120, 53, 15, 0.32)'; ctx.fillRect(-430, -240, 860, 480);
      ctx.fillStyle = 'rgba(217, 119, 6, 0.16)'; ctx.fillRect(-385, -155, 175, 310);
      ctx.fillStyle = 'rgba(185, 28, 28, 0.24)'; ctx.strokeStyle = 'rgba(251, 191, 36, 0.5)'; ctx.lineWidth = 2.5;
      ctx.fillRect(200, -145, 210, 290); ctx.strokeRect(200, -145, 210, 290);
      ctx.fillStyle = '#292524'; ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -4, 92, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (room.type === 'hub_citadel') {
      // Cozy organic sanctuary courtyard (no rigid grid slots)
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#18241d';
      ctx.fillRect(-480, -288, 960, 576);
      // Warm soft mossy lawn patches
      ctx.fillStyle = 'rgba(34, 84, 61, 0.34)';
      ctx.beginPath(); ctx.ellipse(-280, -140, 150, 95, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(270, 130, 175, 110, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(260, -145, 130, 82, 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-260, 145, 140, 88, -0.2, 0, Math.PI * 2); ctx.fill();
      // Central circular cobblestone plaza
      ctx.fillStyle = 'rgba(71, 85, 105, 0.36)';
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.stroke();
      // Meandering flagstone path from West gate to center & Ritual Altar
      ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
      [[-410, 0, 34, 20], [-340, 6, 36, 22], [-268, -4, 34, 20], [-198, 2, 36, 22], [-134, 0, 28, 18], [0, -138, 22, 24], [0, -184, 26, 24], [148, -28, 24, 18], [218, -56, 26, 18], [296, -86, 28, 18], [156, 36, 24, 18], [236, 68, 26, 18], [318, 96, 28, 18]].forEach(([sx, sy, sw, sh]) => {
        ctx.beginPath(); ctx.ellipse(sx, sy, sw * 0.65, sh * 0.65, 0, 0, Math.PI * 2); ctx.fill();
      });
      // Corner flowerbeds & wooden fence posts
      [[-420, -220], [420, -220], [-420, 220], [420, 220], [-210, -238], [210, -238]].forEach(([fx, fy]) => {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.42)';
        ctx.beginPath(); ctx.arc(fx, fy, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(fx - 5, fy - 3, 2.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fb7185';
        ctx.beginPath(); ctx.arc(fx + 5, fy + 4, 2.4, 0, Math.PI * 2); ctx.fill();
      });
    } else if (room.type === 'endless_arena') {
      ctx.globalAlpha = 0.3;
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 120, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 210, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2.5;
      ctx.strokeRect(-445, -245, 890, 490);
    }
    ctx.restore();

    // Baked biome-themed dungeon decorations (floor dressings & wall fixtures)
    paintRoomDecorations(ctx, room, biomeId, p, ts);

    // Baked 3D beveled ROCK pillars
    for (let r = C.MIN_ROW; r <= C.MAX_ROW; r++) {
      for (let c = C.MIN_COL; c <= C.MAX_COL; c++) {
        if (!room.tiles || !room.tiles[r] || room.tiles[r][c] !== C.TILE.ROCK) continue;
        const x = c * ts; const y = r * ts;
        ctx.fillStyle = 'rgba(0,0,0,0.44)'; ctx.fillRect(x + 6, y + 10, ts - 8, ts - 4);
        ctx.fillStyle = p.wallFace; ctx.fillRect(x + 4, y + 20, ts - 8, ts - 22);
        ctx.fillStyle = p.wallTop; ctx.fillRect(x + 4, y + 4, ts - 8, ts - 24);
        ctx.strokeStyle = p.wallTrim; ctx.lineWidth = 2; ctx.strokeRect(x + 5, y + 5, ts - 10, ts - 26);
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 8, y + 7, ts - 16, 6);
      }
    }

    // Perimeter 3D Walls
    ctx.fillStyle = p.wallTop;
    ctx.fillRect(0, 0, C.CANVAS_W, ts);
    ctx.fillRect(0, C.CANVAS_H - ts, C.CANVAS_W, ts);
    ctx.fillRect(0, 0, ts, C.CANVAS_H);
    ctx.fillRect(C.CANVAS_W - ts, 0, ts, C.CANVAS_H);
    ctx.fillStyle = p.wallFace;
    ctx.fillRect(ts - 4, ts - 22, C.CANVAS_W - ts * 2 + 8, 22);
    ctx.fillRect(ts - 4, C.CANVAS_H - ts, C.CANVAS_W - ts * 2 + 8, 18);
    ctx.strokeStyle = p.wallTrim;
    ctx.lineWidth = 2;
    ctx.strokeRect(ts - 2, ts - 2, C.CANVAS_W - ts * 2 + 4, C.CANVAS_H - ts * 2 + 4);
  }

  const Sprites = {
    getFloorTile,
    setRenderScale,
    clearRoomCache,
    getRenderScale: () => tileRenderScale,
    drawRoomArchitecture,
    drawPlayer,
    drawWeapon,
    drawEnemy,
    drawDummy,
    drawBoss,
    drawCodexPortrait,
    drawCharacterPortrait,
    drawProp,
    drawPedestal,
    drawPickup,
    drawPortal
  };

  XLY.Sprites = Sprites;
})(globalThis);
