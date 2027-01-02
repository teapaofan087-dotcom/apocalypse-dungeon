(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});
  const C = XLY.CONST;

  const NODE_META = {
    combat: { label: '战斗地窟', icon: '⚔', desc: '清理多间相连地牢并获取战利品与遗物。' },
    elite: { label: '精英地牢', icon: '☠', desc: '高危精英敌人把守，击败必掉史诗/传说遗物。' },
    gauntlet: { label: '竞技试炼', icon: '🏟', desc: '连续两波高强度围剿，坚守存活必得遗物与神兵双选！' },
    horde: { label: '狂潮血战', icon: '🔥', desc: '三波密集敌潮连战！全灭必掉遗物二选一 + 额外遗物与大量金币碎片！' },
    shop: { label: '黑市商铺', icon: '🛒', desc: '废土黑商「老铁」在此贩卖武器、遗物与补给。' },
    altar: { label: '血之祭坛', icon: '🩸', desc: '献祭红心上限换取极品/灾厄遗物。' },
    campfire: { label: '营地篝火', icon: '🔥', desc: '安全歇息：回复大量生命或永久强化攻击力。' },
    treasure: { label: '遗物宝库', icon: '💎', desc: '黄金密室，可免费挑选强力遗物与武器。' },
    mystery: { label: '未知裂隙', icon: '❓', desc: '充满未知的异变空间：扭蛋机、铁匠、盲盒、古老石碑、诅咒秘库或游商铁匠！' },
    boss: { label: '章节领主', icon: '👑', desc: '穿越前哨直面本章多阶段领主，赢取灵魂碎片并推进主线！' }
  };

  function rollMutator(depth) {
    if (!XLY.MUTATORS) return null;
    const chance = depth >= 1 ? 0.72 : 0.50;
    if (Math.random() > chance) return null;
    const keys = Object.keys(XLY.MUTATORS);
    return pick(keys);
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'XLY');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function createSeededRng(seedStr) {
    let a = hashSeed(seedStr) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function withSeed(seedStr, fn) {
    const orig = Math.random;
    Math.random = createSeededRng(seedStr);
    try {
      return fn();
    } finally {
      Math.random = orig;
    }
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function roomKey(gx, gy) {
    return `${gx},${gy}`;
  }

  function weightedPick(entries) {
    let total = 0;
    for (const e of entries) total += e.w;
    let r = Math.random() * total;
    for (const e of entries) {
      r -= e.w;
      if (r <= 0) return e.v;
    }
    return entries[0].v;
  }

  function generateRouteMap(biomeId) {
    const mapWidth = 1160;
    const mapHeight = 360;
    const layers = [];
    const layerSpecs = [
      { count: 2 + (Math.random() < 0.45 ? 1 : 0), pool: [{ v: 'combat', w: 6.5 }, { v: 'treasure', w: 3.0 }, { v: 'mystery', w: 2.0 }] },
      { count: 3 + (Math.random() < 0.5 ? 1 : 0), pool: [{ v: 'combat', w: 4.0 }, { v: 'elite', w: 2.8 }, { v: 'horde', w: 2.2 }, { v: 'treasure', w: 2.4 }, { v: 'mystery', w: 2.0 }, { v: 'shop', w: 1.6 }] },
      { count: 3 + (Math.random() < 0.5 ? 1 : 0), pool: [{ v: 'combat', w: 3.2 }, { v: 'elite', w: 2.8 }, { v: 'gauntlet', w: 2.5 }, { v: 'horde', w: 2.5 }, { v: 'altar', w: 2.0 }, { v: 'mystery', w: 2.0 }, { v: 'shop', w: 1.6 }] },
      { count: 3 + (Math.random() < 0.4 ? 1 : 0), pool: [{ v: 'campfire', w: 3.0 }, { v: 'shop', w: 2.2 }, { v: 'elite', w: 2.8 }, { v: 'gauntlet', w: 2.6 }, { v: 'horde', w: 2.6 }, { v: 'combat', w: 2.6 }] },
      { count: 3 + (Math.random() < 0.5 ? 1 : 0), pool: [{ v: 'combat', w: 2.8 }, { v: 'elite', w: 3.2 }, { v: 'gauntlet', w: 2.6 }, { v: 'horde', w: 2.8 }, { v: 'altar', w: 2.0 }, { v: 'treasure', w: 2.2 }, { v: 'mystery', w: 2.0 }] },
      { count: 2 + (Math.random() < 0.55 ? 1 : 0), pool: [{ v: 'campfire', w: 4.2 }, { v: 'shop', w: 2.4 }, { v: 'altar', w: 2.0 }, { v: 'treasure', w: 2.4 }, { v: 'elite', w: 2.4 }, { v: 'horde', w: 1.8 }] },
      { count: 1, pool: [{ v: 'boss', w: 1 }] }
    ];

    const xPositions = [88, 250, 412, 574, 736, 898, 1068];

    for (let l = 0; l < layerSpecs.length; l++) {
      const spec = layerSpecs[l];
      const nodes = [];
      const usedTypes = new Set();
      for (let c = 0; c < spec.count; c++) {
        let type = weightedPick(spec.pool);
        if (spec.count > 1 && usedTypes.has(type) && l > 0) {
          for (let attempt = 0; attempt < 5; attempt++) {
            const alt = weightedPick(spec.pool);
            if (!usedTypes.has(alt)) {
              type = alt;
              break;
            }
          }
        }
        usedTypes.add(type);
        const meta = NODE_META[type];
        const yMin = 72;
        const yMax = 304;
        const yStep = (yMax - yMin) / (spec.count + 1);
        const isMiddle = l > 0 && l < layerSpecs.length - 1;
        const jx = isMiddle ? Math.round((Math.random() - 0.5) * 24) : 0;
        const jy = isMiddle ? Math.round((Math.random() - 0.5) * 26) : 0;
        const ny = l === layerSpecs.length - 1 ? 188 : Math.max(66, Math.min(308, Math.round(yMin + yStep * (c + 1) + jy)));
        nodes.push({
          id: `L${l}_${c}`,
          layer: l,
          col: c,
          x: xPositions[l] + jx,
          y: ny,
          type,
          label: meta.label,
          icon: meta.icon,
          desc: meta.desc,
          nextIds: [],
          visited: false,
          available: l === 0
        });
      }
      layers.push(nodes);
    }

    // Ensure midpoint breather (layer 3 has >= 1 campfire or shop)
    if (!layers[3].some((n) => n.type === 'campfire' || n.type === 'shop')) {
      const m = Math.random() < 0.55 ? NODE_META.campfire : NODE_META.shop;
      const tType = m === NODE_META.campfire ? 'campfire' : 'shop';
      layers[3][0].type = tType;
      layers[3][0].label = m.label;
      layers[3][0].icon = m.icon;
      layers[3][0].desc = m.desc;
    }

    // Ensure at least one campfire in pre-boss layer 5
    if (!layers[5].some((n) => n.type === 'campfire')) {
      const m = NODE_META.campfire;
      layers[5][0].type = 'campfire';
      layers[5][0].label = m.label;
      layers[5][0].icon = m.icon;
      layers[5][0].desc = m.desc;
    }

    // Connect layers ensuring every node has >=1 outgoing and >=1 incoming edge
    for (let l = 0; l < layers.length - 1; l++) {
      const cur = layers[l];
      const nxt = layers[l + 1];
      const incoming = new Set();

      for (let i = 0; i < cur.length; i++) {
        const ratio = cur.length === 1 ? 0.5 : i / (cur.length - 1);
        const targetIdx = Math.round(ratio * (nxt.length - 1));
        cur[i].nextIds.push(nxt[targetIdx].id);
        incoming.add(targetIdx);

        if (nxt.length > 1) {
          const altIdx = targetIdx + (i % 2 === 0 ? 1 : -1);
          if (altIdx >= 0 && altIdx < nxt.length && Math.random() < 0.62) {
            if (!cur[i].nextIds.includes(nxt[altIdx].id)) {
              cur[i].nextIds.push(nxt[altIdx].id);
              incoming.add(altIdx);
            }
          }
        }
      }

      for (let j = 0; j < nxt.length; j++) {
        if (!incoming.has(j)) {
          const ratio = nxt.length === 1 ? 0.5 : j / (nxt.length - 1);
          const srcIdx = Math.round(ratio * (cur.length - 1));
          if (!cur[srcIdx].nextIds.includes(nxt[j].id)) {
            cur[srcIdx].nextIds.push(nxt[j].id);
          }
        }
      }
    }

    return {
      biomeId,
      layers,
      currentNodeId: null,
      mapWidth,
      mapHeight
    };
  }

  function pickRelicId(rarityPool, ownedIds, fortuneRank) {
    const all = Object.values(XLY.RELICS);
    const ownedSet = new Set(ownedIds || []);
    let candidates = all.filter((r) => rarityPool.includes(r.rarity) && !ownedSet.has(r.id));
    if (candidates.length === 0) {
      candidates = all.filter((r) => !ownedSet.has(r.id));
    }
    if (candidates.length === 0) candidates = all;
    const weighted = candidates.map((r) => {
      let w = 10;
      if (r.rarity === 'rare') w += fortuneRank * 2.5;
      if (r.rarity === 'epic') w += fortuneRank * 2.2;
      if (r.rarity === 'legendary') w += fortuneRank * 1.4;
      return { v: r.id, w };
    });
    return weightedPick(weighted);
  }

  function pickWeaponId(ownedWeaponIds, allowLegendary, biomeId) {
    const all = Object.values(XLY.WEAPONS).filter((w) => {
      if (!allowLegendary && w.rarity === 'legendary' && !w.biomeExclusive) return false;
      if (w.biomeExclusive && biomeId && w.biomeExclusive !== biomeId) return false;
      if (w.biomeExclusive && !biomeId) return false;
      return true;
    });
    const ownedSet = new Set(ownedWeaponIds || []);
    const biome = biomeId && XLY.BIOMES ? XLY.BIOMES[biomeId] : null;
    if (biome && biome.specialWeapon && XLY.WEAPONS[biome.specialWeapon] && !ownedSet.has(biome.specialWeapon) && Math.random() < 0.45) {
      return biome.specialWeapon;
    }
    let candidates = all.filter((w) => !ownedSet.has(w.id));
    if (candidates.length === 0) candidates = all;
    return pick(candidates).id;
  }

  function isWalkableTile(tile) {
    return tile === C.TILE.FLOOR || tile === C.TILE.TOXIC || tile === C.TILE.LAVA || tile === C.TILE.SPIKE;
  }

  function carveDoorLanes(tiles, doors) {
    const midC = C.CENTER_COL;
    const midR = C.CENTER_ROW;
    const open = (c, r) => {
      if (c >= C.MIN_COL && c <= C.MAX_COL && r >= C.MIN_ROW && r <= C.MAX_ROW) {
        tiles[r][c] = C.TILE.FLOOR;
      }
    };
    // Center 3x3 safe clearing
    for (let r = midR - 1; r <= midR + 1; r++) {
      for (let c = midC - 1; c <= midC + 1; c++) open(c, r);
    }
    // Lanes from every active door to center
    Object.keys(doors).forEach((dir) => {
      const d = C.DOORS[dir];
      if (!d) return;
      if (dir === 'N') {
        for (let r = C.MIN_ROW; r <= midR; r++) {
          open(midC - 1, r); open(midC, r); open(midC + 1, r);
        }
      } else if (dir === 'S') {
        for (let r = midR; r <= C.MAX_ROW; r++) {
          open(midC - 1, r); open(midC, r); open(midC + 1, r);
        }
      } else if (dir === 'W') {
        for (let c = C.MIN_COL; c <= midC; c++) {
          open(c, midR - 1); open(c, midR); open(c, midR + 1);
        }
      } else if (dir === 'E') {
        for (let c = midC; c <= C.MAX_COL; c++) {
          open(c, midR - 1); open(c, midR); open(c, midR + 1);
        }
      }
    });
  }

  function ensureConnectivity(tiles, doors) {
    const visited = Array.from({ length: C.ROOM_ROWS }, () => Array(C.ROOM_COLS).fill(false));
    const q = [[C.CENTER_COL, C.CENTER_ROW]];
    visited[C.CENTER_ROW][C.CENTER_COL] = true;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (q.length > 0) {
      const [cx, cy] = q.shift();
      for (const [dx, dy] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < C.MIN_COL || nx > C.MAX_COL || ny < C.MIN_ROW || ny > C.MAX_ROW) continue;
        if (visited[ny][nx]) continue;
        if (tiles[ny][nx] === C.TILE.ROCK || tiles[ny][nx] === C.TILE.PIT || tiles[ny][nx] === C.TILE.WALL) continue;
        visited[ny][nx] = true;
        q.push([nx, ny]);
      }
    }
    // Check each active door entry tile
    Object.keys(doors).forEach((dir) => {
      const d = C.DOORS[dir];
      const tx = d.col - d.dx;
      const ty = d.row - d.dy;
      if (!visited[ty] || !visited[ty][tx]) {
        carveDoorLanes(tiles, doors);
      }
    });
  }

  function buildRoomTiles(room, biomeId, floorMutator) {
    const biome = XLY.BIOMES[biomeId] || XLY.BIOMES.vault;
    const hazard = C.TILE[biome.hazardTile] || C.TILE.TOXIC;
    const tiles = Array.from({ length: C.ROOM_ROWS }, (_, r) =>
      Array.from({ length: C.ROOM_COLS }, (_, c) => {
        if (r === 0 || r === C.ROOM_ROWS - 1 || c === 0 || c === C.ROOM_COLS - 1) {
          return C.TILE.WALL;
        }
        return C.TILE.FLOOR;
      })
    );

    const props = [];
    const addProp = (type, col, row, extra) => {
      props.push({
        id: `prop_${type}_${col}_${row}_${Math.floor(Math.random() * 9999)}`,
        type,
        x: col * C.TILE_SIZE + 32,
        y: row * C.TILE_SIZE + 32,
        hp: type === 'crate' ? 18 : type === 'barrel' ? 16 : 999,
        broken: false,
        ...(extra || {})
      });
    };

    // Place room templates by type (14 combat layouts + mirroring + scatter for variety)
    if (room.type === 'combat' || room.type === 'elite' || room.type === 'gauntlet' || room.type === 'horde') {
      const tpl = (room.type === 'gauntlet' || room.type === 'horde') ? pick([0, 4, 6, 11]) : Math.floor(Math.random() * 14);
      if (tpl === 0) {
        [[4, 3], [12, 3], [4, 7], [12, 7]].forEach(([c, r]) => { tiles[r][c] = C.TILE.ROCK; });
        addProp('barrel', 6, 3);
        addProp('barrel', 10, 7);
        addProp('crate', 2, 2);
        addProp('crate', 14, 8);
      } else if (tpl === 1) {
        for (let r = 3; r <= 7; r++) {
          if (r === 5) continue;
          tiles[r][4] = hazard;
          tiles[r][12] = hazard;
        }
        tiles[2][6] = C.TILE.ROCK;
        tiles[2][10] = C.TILE.ROCK;
        tiles[8][6] = C.TILE.ROCK;
        tiles[8][10] = C.TILE.ROCK;
        addProp('barrel', 8, 2);
        addProp('crate', 14, 2);
      } else if (tpl === 2) {
        tiles[2][2] = C.TILE.ROCK; tiles[2][3] = C.TILE.ROCK;
        tiles[2][13] = C.TILE.ROCK; tiles[2][14] = C.TILE.ROCK;
        tiles[8][2] = C.TILE.ROCK; tiles[8][3] = C.TILE.ROCK;
        tiles[8][13] = C.TILE.ROCK; tiles[8][14] = C.TILE.ROCK;
        tiles[4][6] = C.TILE.SPIKE; tiles[6][6] = C.TILE.SPIKE;
        tiles[4][10] = C.TILE.SPIKE; tiles[6][10] = C.TILE.SPIKE;
        addProp('crate', 14, 3);
        addProp('barrel', 8, 8);
      } else if (tpl === 3) {
        tiles[3][3] = C.TILE.ROCK; tiles[4][4] = C.TILE.ROCK;
        tiles[7][13] = C.TILE.ROCK; tiles[6][12] = C.TILE.ROCK;
        tiles[3][12] = hazard; tiles[7][4] = hazard;
        addProp('barrel', 5, 5);
        addProp('crate', 13, 2);
        addProp('crate', 3, 8);
      } else if (tpl === 4) {
        tiles[2][5] = hazard; tiles[2][11] = hazard;
        tiles[8][5] = hazard; tiles[8][11] = hazard;
        tiles[4][4] = C.TILE.ROCK; tiles[6][4] = C.TILE.ROCK;
        tiles[4][12] = C.TILE.ROCK; tiles[6][12] = C.TILE.ROCK;
        addProp('barrel', 11, 5);
        addProp('crate', 2, 7);
      } else if (tpl === 5) {
        // Cross bridge with 4 corner hazard islands
        tiles[2][2] = hazard; tiles[2][3] = hazard; tiles[3][2] = hazard;
        tiles[2][14] = hazard; tiles[2][13] = hazard; tiles[3][14] = hazard;
        tiles[8][2] = hazard; tiles[8][3] = hazard; tiles[7][2] = hazard;
        tiles[8][14] = hazard; tiles[8][13] = hazard; tiles[7][14] = hazard;
        addProp('barrel', 5, 4);
        addProp('barrel', 11, 6);
        addProp('crate', 5, 6);
        addProp('crate', 11, 4);
      } else if (tpl === 6) {
        // Central bunker ring with explosive barrels
        tiles[3][6] = C.TILE.ROCK; tiles[3][10] = C.TILE.ROCK;
        tiles[7][6] = C.TILE.ROCK; tiles[7][10] = C.TILE.ROCK;
        addProp('barrel', 4, 5);
        addProp('barrel', 12, 5);
        addProp('crate', 2, 2);
        addProp('crate', 14, 2);
      } else if (tpl === 7) {
        // Double spike corridor with side crates
        tiles[2][4] = C.TILE.SPIKE; tiles[2][12] = C.TILE.SPIKE;
        tiles[8][4] = C.TILE.SPIKE; tiles[8][12] = C.TILE.SPIKE;
        tiles[3][5] = C.TILE.ROCK; tiles[7][5] = C.TILE.ROCK;
        tiles[3][11] = C.TILE.ROCK; tiles[7][11] = C.TILE.ROCK;
        addProp('crate', 2, 3);
        addProp('crate', 14, 3);
        addProp('crate', 2, 7);
        addProp('crate', 14, 7);
      } else if (tpl === 8) {
        // Twin hazard pools + staggered stone cover
        tiles[3][4] = hazard; tiles[3][5] = hazard; tiles[4][4] = hazard;
        tiles[7][12] = hazard; tiles[7][11] = hazard; tiles[6][12] = hazard;
        tiles[3][11] = C.TILE.ROCK; tiles[7][5] = C.TILE.ROCK;
        addProp('barrel', 6, 4);
        addProp('barrel', 10, 6);
        addProp('crate', 14, 2);
      } else if (tpl === 9) {
        // Pillar maze (6 tactical pillars)
        [[4, 3], [8, 3], [12, 3], [4, 7], [8, 7], [12, 7]].forEach(([c, r]) => { tiles[r][c] = C.TILE.ROCK; });
        addProp('barrel', 2, 2);
        addProp('barrel', 14, 8);
        addProp('crate', 2, 8);
        addProp('crate', 14, 2);
      } else if (tpl === 10) {
        // Diagonal hazard trenches + flanking crates
        tiles[2][4] = hazard; tiles[3][5] = hazard; tiles[4][6] = hazard;
        tiles[8][12] = hazard; tiles[7][11] = hazard; tiles[6][10] = hazard;
        addProp('crate', 13, 3);
        addProp('crate', 3, 7);
        addProp('barrel', 8, 3);
      } else if (tpl === 11) {
        // Four-corner cover bunkers + clear center arena
        [[3, 2], [4, 2], [3, 3], [13, 2], [12, 2], [13, 3], [3, 8], [4, 8], [3, 7], [13, 8], [12, 8], [13, 7]].forEach(([c, r]) => {
          tiles[r][c] = C.TILE.ROCK;
        });
        addProp('barrel', 5, 5);
        addProp('barrel', 11, 5);
      } else if (tpl === 12) {
        // Split spike moat + side bridges
        for (let c = 4; c <= 12; c++) {
          if (c === 8) continue;
          tiles[2][c] = C.TILE.SPIKE;
          tiles[8][c] = C.TILE.SPIKE;
        }
        addProp('barrel', 4, 5);
        addProp('barrel', 12, 5);
        addProp('crate', 2, 2);
        addProp('crate', 14, 8);
      } else {
        // Asymmetric ruin fortress with explosive cluster
        tiles[2][5] = C.TILE.ROCK; tiles[3][5] = C.TILE.ROCK; tiles[4][6] = C.TILE.ROCK;
        tiles[7][10] = C.TILE.ROCK; tiles[8][11] = C.TILE.ROCK;
        tiles[6][4] = hazard; tiles[3][12] = hazard;
        addProp('barrel', 11, 4);
        addProp('barrel', 12, 5);
        addProp('crate', 2, 8);
        addProp('crate', 14, 2);
      }

      // Random horizontal / vertical layout mirroring for multiplied variety
      const flipX = Math.random() < 0.5;
      const flipY = Math.random() < 0.5;
      if (flipX) {
        for (let r = C.MIN_ROW; r <= C.MAX_ROW; r++) {
          for (let c = C.MIN_COL; c < C.CENTER_COL; c++) {
            const mc = C.ROOM_COLS - 1 - c;
            const tmp = tiles[r][c];
            tiles[r][c] = tiles[r][mc];
            tiles[r][mc] = tmp;
          }
        }
        for (const pr of props) pr.x = C.CANVAS_W - pr.x;
      }
      if (flipY) {
        for (let r = C.MIN_ROW; r < C.CENTER_ROW; r++) {
          const mr = C.ROOM_ROWS - 1 - r;
          for (let c = C.MIN_COL; c <= C.MAX_COL; c++) {
            const tmp = tiles[r][c];
            tiles[r][c] = tiles[mr][c];
            tiles[mr][c] = tmp;
          }
        }
        for (const pr of props) pr.y = C.CANVAS_H - pr.y;
      }

      // Random interior scatter (1-3 subtle cover/hazard tiles away from door lanes)
      const scatterCount = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < scatterCount; i++) {
        const sc = 3 + Math.floor(Math.random() * 11);
        const sr = 2 + Math.floor(Math.random() * 7);
        if (Math.abs(sc - C.CENTER_COL) <= 1 || Math.abs(sr - C.CENTER_ROW) <= 1) continue;
        if (tiles[sr][sc] === C.TILE.FLOOR) {
          tiles[sr][sc] = Math.random() < 0.55 ? C.TILE.ROCK : hazard;
        }
      }

      if (floorMutator === 'gilded') {
        addProp('crate', 3, 5);
        addProp('crate', 13, 5);
      }
      if (floorMutator === 'volatile_floor' || room.roomTag === 'volatile') {
        addProp('barrel', 6, 6);
        addProp('barrel', 10, 4);
      }
    } else if (room.type === 'mystery') {
      if (room.mysteryKind === 'gacha') addProp('gacha', 8, 2);
      else if (room.mysteryKind === 'forge') addProp('forge', 8, 2);
      else if (room.mysteryKind === 'obelisk') addProp('obelisk', 8, 2);
      else if (room.mysteryKind === 'mimic') addProp('mimic_chest', 8, 2);
      addProp('crate', 2, 2);
      addProp('crate', 14, 2);
    } else if (room.type === 'boss') {
      // Wide boss arena with subtle corner hazards/pillars
      tiles[2][2] = C.TILE.ROCK;
      tiles[2][14] = C.TILE.ROCK;
      tiles[8][2] = C.TILE.ROCK;
      tiles[8][14] = C.TILE.ROCK;
      addProp('barrel', 4, 2);
      addProp('barrel', 12, 8);
    } else if (room.type === 'start') {
      addProp('crate', 3, 2);
      addProp('crate', 13, 2);
    } else if (room.type === 'shop') {
      addProp('merchant', 8, 2);
      addProp('crate', 2, 2);
      addProp('crate', 14, 2);
    } else if (room.type === 'altar') {
      tiles[2][2] = hazard; tiles[2][14] = hazard;
      tiles[8][2] = hazard; tiles[8][14] = hazard;
      addProp('altar_statue', 8, 2);
    } else if (room.type === 'campfire') {
      addProp('campfire', 8, 5);
      addProp('crate', 3, 7);
      addProp('crate', 13, 7);
    } else if (room.type === 'treasure' || room.type === 'secret') {
      tiles[2][2] = C.TILE.ROCK;
      tiles[2][14] = C.TILE.ROCK;
      tiles[8][2] = C.TILE.ROCK;
      tiles[8][14] = C.TILE.ROCK;
    }

    carveDoorLanes(tiles, room.doors);
    ensureConnectivity(tiles, room.doors);

    // Open wall tiles for non-secret doors
    Object.keys(room.doors).forEach((dir) => {
      const d = C.DOORS[dir];
      const info = room.doors[dir];
      if (!info.secret) {
        tiles[d.row][d.col] = C.TILE.FLOOR;
      } else {
        tiles[d.row][d.col] = C.TILE.WALL;
      }
    });

    // Ensure props don't sit on rocks or door lanes
    const filteredProps = props.filter((p) => {
      const c = Math.floor(p.x / C.TILE_SIZE);
      const r = Math.floor(p.y / C.TILE_SIZE);
      return c >= C.MIN_COL && c <= C.MAX_COL && r >= C.MIN_ROW && r <= C.MAX_ROW && tiles[r][c] === C.TILE.FLOOR;
    });

    // Safe interactive prop placement helper
    const occupied = new Set(filteredProps.map((p) => `${Math.floor(p.x / C.TILE_SIZE)},${Math.floor(p.y / C.TILE_SIZE)}`));
    const isDoorLane = (c, r) => (c === 8 && (r <= 2 || r >= 8)) || (r === 5 && (c <= 2 || c >= 14));
    const pickSafeTile = (preferredList) => {
      for (const [c, r] of (preferredList || [])) {
        const key = `${c},${r}`;
        if (c >= 2 && c <= 14 && r >= 2 && r <= 8 && tiles[r][c] === C.TILE.FLOOR && !isDoorLane(c, r) && !occupied.has(key)) {
          occupied.add(key);
          return [c, r];
        }
      }
      for (let r = 2; r <= 8; r++) {
        for (let c = 3; c <= 13; c++) {
          const key = `${c},${r}`;
          if (tiles[r][c] === C.TILE.FLOOR && !isDoorLane(c, r) && !occupied.has(key)) {
            occupied.add(key);
            return [c, r];
          }
        }
      }
      return null;
    };
    const pushInteractive = (type, col, row, extra) => {
      filteredProps.push({
        id: `ip_${type}_${col}_${row}_${Math.floor(Math.random() * 99999)}`,
        type,
        x: col * C.TILE_SIZE + 32,
        y: row * C.TILE_SIZE + 32,
        hp: 999,
        broken: false,
        interactive: true,
        shootable: false,
        used: false,
        cooldown: 0,
        ...(extra || {})
      });
    };

    // Biome signature interactive props in combat, elite, gauntlet, and boss rooms
    const SHOOTABLE_TYPES = new Set([
      'steam_valve', 'glow_shroom', 'cryo_canister', 'emp_pylon', 'sanctuary_bell', 'reactor_coil',
      'chrono_gear', 'hydro_turbine', 'rad_prism', 'star_obelisk', 'prism_mirror', 'entropy_anchor'
    ]);
    if (biome.interactProp && (room.type === 'combat' || room.type === 'elite' || room.type === 'gauntlet' || room.type === 'horde' || room.type === 'boss')) {
      const ip = biome.interactProp;
      const isShootable = SHOOTABLE_TYPES.has(ip.type);
      const baseMeta = {
        shootable: isShootable,
        reusable: ip.type === 'warp_beacon',
        label: ip.name,
        desc: ip.desc,
        icon: ip.icon,
        color: ip.color
      };
      if (ip.type === 'warp_beacon') {
        const left = pickSafeTile([[3, 5], [4, 4], [4, 6], [3, 3], [5, 3]]);
        const right = pickSafeTile([[13, 5], [12, 6], [12, 4], [13, 7], [11, 7]]);
        if (left) pushInteractive(ip.type, left[0], left[1], baseMeta);
        if (right) pushInteractive(ip.type, right[0], right[1], baseMeta);
      } else {
        const first = pickSafeTile([[5, 3], [11, 7], [11, 3], [5, 7], [6, 5], [10, 5]]);
        if (first) pushInteractive(ip.type, first[0], first[1], baseMeta);
        const wantSecond = isShootable && (room.type === 'gauntlet' || room.type === 'horde' || room.roomTag === 'volatile' || floorMutator === 'volatile_floor' || ((room.type === 'combat' || room.type === 'elite') && Math.random() < 0.65));
        if (wantSecond) {
          const second = pickSafeTile([[11, 7], [5, 7], [11, 3], [5, 3], [12, 4], [4, 6]]);
          if (second) pushInteractive(ip.type, second[0], second[1], baseMeta);
        }
      }
    }

    // Universal interactive props: locked supply chest & emergency med station
    if ((room.type === 'treasure' && Math.random() < 0.5) || ((room.type === 'combat' || room.type === 'elite') && Math.random() < 0.38)) {
      const chestSpot = pickSafeTile([[2, 3], [14, 3], [2, 7], [14, 7], [4, 2], [12, 8]]);
      if (chestSpot) {
        pushInteractive('locked_chest', chestSpot[0], chestSpot[1], {
          keyCost: 1,
          label: '上锁补给箱',
          icon: '🗝',
          color: '#fbbf24',
          desc: '消耗 1 把钥匙开启，掉落补给并有高概率开出遗物或武器！'
        });
      }
    }
    if (room.roomTag === 'sanctified' || (room.type === 'start' && Math.random() < 0.5) || (room.type === 'combat' && Math.random() < 0.28)) {
      const medSpot = pickSafeTile([[13, 3], [3, 7], [13, 7], [3, 3]]);
      if (medSpot) {
        pushInteractive('med_station', medSpot[0], medSpot[1], {
          label: '应急补给终端',
          icon: '✚',
          color: '#34d399',
          desc: '交互启动医疗模块，回复红心或赐予护盾与炸弹。'
        });
      }
    }

    // Subtle decorative floor decal seed
    const decals = [];
    for (let i = 0; i < 6; i++) {
      decals.push({
        type: 'crack',
        x: C.ROOM_MIN_X + 60 + Math.random() * (C.ROOM_MAX_X - C.ROOM_MIN_X - 120),
        y: C.ROOM_MIN_Y + 60 + Math.random() * (C.ROOM_MAX_Y - C.ROOM_MIN_Y - 120),
        r: 10 + Math.random() * 14,
        rot: Math.random() * Math.PI * 2,
        alpha: 0.22 + Math.random() * 0.2
      });
    }

    // Rich biome-themed static wall/floor decorations & destructible foreground props
    const decor = generateRoomDecor(room, biomeId, tiles, filteredProps, pickSafeTile);

    room.tiles = tiles;
    room.props = filteredProps;
    room.decals = decals;
    room.decor = decor;
    room.tileVariants = Array.from({ length: C.ROOM_ROWS }, () =>
      Array.from({ length: C.ROOM_COLS }, () => Math.floor(Math.random() * 4))
    );
  }

  function generateRoomDecor(room, biomeId, tiles, props, pickSafeTile) {
    const decor = [];
    const family = ['vault', 'foundry', 'cyber', 'core', 'clockwork', 'side_clock_vault'].includes(biomeId) ? 'industrial'
      : (['fungal', 'sunken', 'crimson', 'side_crimson_arena'].includes(biomeId) ? 'organic'
      : (['cryo', 'mirror'].includes(biomeId) ? 'icy' : 'arcane'));
    const wallKind = family === 'industrial' ? 'wall_pipe' : (family === 'organic' ? 'wall_chain' : (family === 'icy' ? 'wall_glass' : 'wall_banner'));
    const floorPool = family === 'industrial' ? ['oil_stain', 'warn_stripe', 'gear_inlay', 'rubble']
      : (family === 'organic' ? ['moss_patch', 'bone_pile', 'crack_cluster', 'rubble']
      : (family === 'icy' ? ['frost_rime', 'crack_cluster', 'shard_glint', 'rubble']
      : ['rune_circle', 'crack_cluster', 'shard_glint', 'rubble']));

    // 1) Wall-mounted decor along top wall (avoiding North door at col 8 & wall torches at cols 4/12)
    [2, 3, 6, 10, 13, 14].forEach((c, idx) => {
      decor.push({ kind: idx % 3 === 0 ? 'wall_alcove' : wallKind, x: c * C.TILE_SIZE + 32, y: 42, size: 1 });
    });
    // Side wall accents
    [[44, 3 * 64 + 32], [44, 7 * 64 + 32], [C.CANVAS_W - 44, 3 * 64 + 32], [C.CANVAS_W - 44, 7 * 64 + 32]].forEach(([sx, sy]) => {
      decor.push({ kind: family === 'industrial' ? 'wall_vent' : 'wall_banner', x: sx, y: sy, size: 0.9 });
    });

    // 2) Floor dressings scattered safely across open floor tiles
    if (room.type === 'boss' || room.type === 'start' || room.type === 'treasure' || room.type === 'shop' || room.type === 'altar') {
      decor.push({ kind: 'carpet', x: C.CENTER_X, y: C.CENTER_Y, w: room.type === 'boss' ? 140 : 112, h: room.type === 'boss' ? 280 : 210 });
    }
    const targetFloor = 8 + Math.floor(Math.random() * 5);
    for (let i = 0; i < targetFloor; i++) {
      const fx = C.ROOM_MIN_X + 52 + Math.random() * (C.ROOM_MAX_X - C.ROOM_MIN_X - 104);
      const fy = C.ROOM_MIN_Y + 52 + Math.random() * (C.ROOM_MAX_Y - C.ROOM_MIN_Y - 104);
      const tc = Math.floor(fx / C.TILE_SIZE);
      const tr = Math.floor(fy / C.TILE_SIZE);
      if (tiles[tr] && tiles[tr][tc] === C.TILE.FLOOR) {
        decor.push({
          kind: floorPool[i % floorPool.length],
          x: Math.round(fx),
          y: Math.round(fy),
          r: 14 + Math.random() * 14,
          rot: Math.random() * Math.PI * 2
        });
      }
    }

    // 3) Foreground atmospheric braziers + biome-matched destructible props
    if (typeof pickSafeTile === 'function' && Array.isArray(props)) {
      const b1 = pickSafeTile([[2, 2], [14, 2], [2, 8], [14, 8]]);
      const b2 = pickSafeTile([[14, 8], [2, 8], [14, 2], [2, 2]]);
      [b1, b2].forEach((spot, bi) => {
        if (spot) {
          props.push({
            id: `bz_${bi}_${spot[0]}_${spot[1]}_${Math.floor(Math.random() * 9999)}`,
            type: 'brazier',
            x: spot[0] * C.TILE_SIZE + 32,
            y: spot[1] * C.TILE_SIZE + 32,
            hp: 9999,
            broken: false
          });
        }
      });
      const destPool = family === 'industrial' ? 'supply_rack' : (family === 'icy' || family === 'arcane' ? 'crystal_cluster' : 'bone_urn');
      const altDest = destPool === 'bone_urn' ? 'crystal_cluster' : 'bone_urn';
      const dSpots = [
        pickSafeTile([[3, 2], [13, 2], [3, 8]]),
        pickSafeTile([[13, 8], [3, 8], [13, 2]])
      ];
      dSpots.forEach((spot, di) => {
        if (spot) {
          const dt = di === 0 ? destPool : altDest;
          props.push({
            id: `dp_${dt}_${spot[0]}_${spot[1]}_${Math.floor(Math.random() * 9999)}`,
            type: dt,
            x: spot[0] * C.TILE_SIZE + 32,
            y: spot[1] * C.TILE_SIZE + 32,
            hp: dt === 'crystal_cluster' ? 14 : 12,
            broken: false
          });
        }
      });
    }
    return decor;
  }

  function connectRooms(rooms, a, b, isSecret) {
    const dx = b.gx - a.gx;
    const dy = b.gy - a.gy;
    let dirA = null;
    if (dx === 1 && dy === 0) dirA = 'E';
    else if (dx === -1 && dy === 0) dirA = 'W';
    else if (dx === 0 && dy === 1) dirA = 'S';
    else if (dx === 0 && dy === -1) dirA = 'N';
    if (!dirA) return;
    const dirB = C.DOORS[dirA].opp;
    a.doors[dirA] = { target: b.key, type: b.type, secret: Boolean(isSecret), revealed: !isSecret, locked: false };
    b.doors[dirB] = { target: a.key, type: a.type, secret: Boolean(isSecret), revealed: !isSecret, locked: false };
  }

  function createRoomObj(gx, gy, type) {
    return {
      key: roomKey(gx, gy),
      gx,
      gy,
      type,
      doors: {},
      tiles: [],
      tileVariants: [],
      props: [],
      decals: [],
      enemies: [],
      bullets: [],
      pickups: [],
      pedestals: [],
      portal: null,
      visited: type === 'start',
      cleared: type === 'start' || type === 'shop' || type === 'altar' || type === 'campfire' || type === 'treasure' || type === 'secret',
      secretFound: false,
      spawnCount: 0,
      hasExit: false
    };
  }

  function generateStageFloor(biomeId, nodeType, depth, context) {
    const ctx = context || {};
    const ownedRelics = ctx.ownedRelics || [];
    const ownedWeapons = ctx.ownedWeapons || [];
    const fortuneRank = ctx.fortuneRank || 0;
    const discount = Math.min(0.4, ctx.shopDiscount || 0);
    const biome = XLY.BIOMES[biomeId] || XLY.BIOMES.vault;

    const rooms = {};
    const start = createRoomObj(0, 0, 'start');
    rooms[start.key] = start;

    const addNeighbor = (base, dir, type, isSecret) => {
      const d = C.DOORS[dir];
      const gx = base.gx + d.dx;
      const gy = base.gy + d.dy;
      const key = roomKey(gx, gy);
      if (rooms[key]) return null;
      const r = createRoomObj(gx, gy, type);
      rooms[key] = r;
      connectRooms(rooms, base, r, isSecret);
      return r;
    };

    let exitRoom = start;
    let rolledMutator = undefined;

    if (nodeType === 'campfire') {
      start.type = 'campfire';
      start.cleared = true;
      start.hasExit = true;
      start.pedestals.push({
        id: 'camp_heal',
        kind: 'camp_heal',
        x: C.CENTER_X - 150,
        y: C.CENTER_Y + 10,
        label: '篝火休整',
        desc: '恢复 50% 生命并获得 1 颗蓝色护盾心',
        color: '#34d399',
        taken: false
      });
      start.pedestals.push({
        id: 'camp_forge',
        kind: 'camp_forge',
        x: C.CENTER_X + 150,
        y: C.CENTER_Y + 10,
        label: '烈焰淬刃',
        desc: '本局基础伤害 +15% 并恢复 1 颗红心',
        color: '#fb923c',
        taken: false
      });
      exitRoom = start;
    } else if (nodeType === 'shop') {
      const shopRoom = addNeighbor(start, 'N', 'shop', false);
      shopRoom.hasExit = true;
      const r1 = pickRelicId(['common', 'rare', 'epic'], ownedRelics, fortuneRank);
      const w1 = pickWeaponId(ownedWeapons, depth >= 2);
      const rel = XLY.RELICS[r1];
      const wep = XLY.WEAPONS[w1];
      shopRoom.pedestals.push({
        id: 'shop_relic',
        kind: 'relic',
        itemId: r1,
        x: C.CENTER_X - 170,
        y: C.CENTER_Y - 12,
        price: Math.max(8, Math.round(rel.price * (1 - discount))),
        currency: 'gold',
        taken: false
      });
      shopRoom.pedestals.push({
        id: 'shop_weapon',
        kind: 'weapon',
        itemId: w1,
        x: C.CENTER_X,
        y: C.CENTER_Y - 12,
        price: Math.max(12, Math.round(wep.price * (1 - discount))),
        currency: 'gold',
        taken: false
      });
      shopRoom.pedestals.push({
        id: 'shop_supply',
        kind: 'heal_bundle',
        x: C.CENTER_X + 170,
        y: C.CENTER_Y - 12,
        price: Math.max(6, Math.round(14 * (1 - discount))),
        currency: 'gold',
        label: '急救补给包',
        desc: '回复 2 颗红心 + 1 颗护盾 + 1 枚炸弹',
        color: '#f43f5e',
        taken: false
      });
      exitRoom = shopRoom;
    } else if (nodeType === 'altar') {
      const altarRoom = addNeighbor(start, 'N', 'altar', false);
      altarRoom.hasExit = true;
      const r1 = pickRelicId(['cursed', 'epic', 'legendary'], ownedRelics, fortuneRank + 2);
      const r2 = pickRelicId(['epic', 'legendary', 'cursed'], ownedRelics.concat([r1]), fortuneRank + 2);
      altarRoom.pedestals.push({
        id: 'altar_1',
        kind: 'relic',
        itemId: r1,
        x: C.CENTER_X - 120,
        y: C.CENTER_Y - 10,
        price: XLY.RELICS[r1].altarCost || 2,
        currency: 'maxhp',
        taken: false
      });
      altarRoom.pedestals.push({
        id: 'altar_2',
        kind: 'relic',
        itemId: r2,
        x: C.CENTER_X + 120,
        y: C.CENTER_Y - 10,
        price: XLY.RELICS[r2].altarCost || 2,
        currency: 'maxhp',
        taken: false
      });
      exitRoom = altarRoom;
    } else if (nodeType === 'treasure') {
      const tRoom = addNeighbor(start, 'E', 'treasure', false);
      tRoom.hasExit = true;
      const r1 = pickRelicId(['rare', 'epic', 'legendary'], ownedRelics, fortuneRank + 1);
      const r2 = pickRelicId(['rare', 'epic'], ownedRelics.concat([r1]), fortuneRank + 1);
      const ownedWepSet = new Set(ownedWeapons || []);
      const w1 = (biome.specialWeapon && XLY.WEAPONS[biome.specialWeapon] && !ownedWepSet.has(biome.specialWeapon))
        ? biome.specialWeapon
        : pickWeaponId(ownedWeapons, depth >= 1, biomeId);
      tRoom.pedestals.push({
        id: 'tr_r1',
        kind: 'relic',
        itemId: r1,
        groupId: 'treasure_choice',
        x: C.CENTER_X - 150,
        y: C.CENTER_Y - 10,
        taken: false
      });
      tRoom.pedestals.push({
        id: 'tr_r2',
        kind: 'relic',
        itemId: r2,
        groupId: 'treasure_choice',
        x: C.CENTER_X + 150,
        y: C.CENTER_Y - 10,
        taken: false
      });
      tRoom.pedestals.push({
        id: 'tr_w1',
        kind: 'weapon',
        itemId: w1,
        x: C.CENTER_X,
        y: C.CENTER_Y + 92,
        taken: false
      });
      exitRoom = tRoom;
    } else if (nodeType === 'mystery') {
      const mKinds = ['gacha', 'forge', 'mimic', 'obelisk', 'blind_box', 'ambush', 'cursed_vault', 'wandering_smith'];
      const mKind = ctx.forceMysteryKind || pick(mKinds);
      const mRoom = addNeighbor(start, 'N', mKind === 'ambush' ? 'elite' : 'mystery', false);
      mRoom.mysteryKind = mKind;
      mRoom.hasExit = true;
      if (mKind === 'gacha') {
        mRoom.cleared = true;
        mRoom.pedestals.push({
          id: `gacha_1_${depth}`,
          kind: 'gacha_spin',
          x: C.CENTER_X - 110,
          y: C.CENTER_Y - 12,
          price: 12,
          currency: 'gold',
          label: '末世扭蛋机',
          desc: '投入 12 金币抽取遗物/武器/大奖，小概率触发惊吓伏击！',
          color: '#e879f9',
          taken: false
        });
        mRoom.pedestals.push({
          id: `gacha_2_${depth}`,
          kind: 'gacha_spin',
          x: C.CENTER_X + 110,
          y: C.CENTER_Y - 12,
          price: 12,
          currency: 'gold',
          label: '幸运再抽',
          desc: '投入 12 金币再搏一次史诗/传说大奖！',
          color: '#fbbf24',
          taken: false
        });
      } else if (mKind === 'forge') {
        mRoom.cleared = true;
        mRoom.pedestals.push({
          id: `forge_up_${depth}`,
          kind: 'forge_upgrade',
          groupId: 'forge_choice',
          x: C.CENTER_X - 120,
          y: C.CENTER_Y - 12,
          label: '千锤百炼',
          desc: '强化当前构筑：本局总伤害永久 +20%，并恢复 1 颗护盾心',
          color: '#fb923c',
          taken: false
        });
        mRoom.pedestals.push({
          id: `forge_rf_${depth}`,
          kind: 'forge_reforge',
          groupId: 'forge_choice',
          x: C.CENTER_X + 120,
          y: C.CENTER_Y - 12,
          label: '重铸武装',
          desc: '将当前武器重铸为一把随机史诗/传说神兵！',
          color: '#38bdf8',
          taken: false
        });
      } else if (mKind === 'mimic') {
        mRoom.cleared = true;
        mRoom.pedestals.push({
          id: `mimic_${depth}`,
          kind: 'mimic_chest',
          x: C.CENTER_X,
          y: C.CENTER_Y - 12,
          label: '神秘黄金箱',
          desc: '必得史诗/传说遗物与金币——小心，它可能是宝箱怪！',
          color: '#fbbf24',
          taken: false
        });
      } else if (mKind === 'obelisk') {
        mRoom.cleared = true;
        mRoom.pedestals.push({
          id: `ob_1_${depth}`,
          kind: 'obelisk_shield',
          groupId: 'ob_choice',
          x: C.CENTER_X - 160,
          y: C.CENTER_Y - 12,
          label: '守护石碑',
          desc: '获得 2 颗蓝色护盾心与 10% 永久移速',
          color: '#38bdf8',
          taken: false
        });
        mRoom.pedestals.push({
          id: `ob_2_${depth}`,
          kind: 'obelisk_pandora',
          groupId: 'ob_choice',
          x: C.CENTER_X,
          y: C.CENTER_Y - 12,
          label: '混沌石碑',
          desc: '免费获得 1 件传说/史诗遗物，但同时附加 1 件灾厄遗物',
          color: '#c084fc',
          taken: false
        });
        mRoom.pedestals.push({
          id: `ob_3_${depth}`,
          kind: 'obelisk_wealth',
          groupId: 'ob_choice',
          x: C.CENTER_X + 160,
          y: C.CENTER_Y - 12,
          label: '贪婪石碑',
          desc: '牺牲 1 颗红心上限，立刻获得 45 金币 + 22 灵魂碎片',
          color: '#fbbf24',
          taken: false
        });
      } else if (mKind === 'blind_box') {
        mRoom.cleared = true;
        const br1 = pickRelicId(['rare', 'epic', 'legendary'], ownedRelics, fortuneRank + 2);
        const br2 = pickRelicId(['rare', 'epic', 'legendary', 'cursed'], ownedRelics.concat([br1]), fortuneRank + 2);
        mRoom.pedestals.push({ id: `bb_1_${depth}`, kind: 'relic', itemId: br1, blind: true, groupId: 'mystery_blind', x: C.CENTER_X - 120, y: C.CENTER_Y - 12, taken: false });
        mRoom.pedestals.push({ id: `bb_2_${depth}`, kind: 'relic', itemId: br2, blind: true, groupId: 'mystery_blind', x: C.CENTER_X + 120, y: C.CENTER_Y - 12, taken: false });
      } else if (mKind === 'cursed_vault') {
        mRoom.cleared = true;
        const cr1 = pickRelicId(['cursed', 'legendary'], ownedRelics, fortuneRank + 3);
        const cr2 = pickRelicId(['epic', 'legendary'], ownedRelics.concat([cr1]), fortuneRank + 3);
        mRoom.pedestals.push({ id: `cv_1_${depth}`, kind: 'relic', itemId: cr1, groupId: 'cv_choice', x: C.CENTER_X - 120, y: C.CENTER_Y - 12, price: 2, currency: 'maxhp', taken: false });
        mRoom.pedestals.push({ id: `cv_2_${depth}`, kind: 'relic', itemId: cr2, groupId: 'cv_choice', x: C.CENTER_X + 120, y: C.CENTER_Y - 12, price: 2, currency: 'maxhp', taken: false });
      } else if (mKind === 'wandering_smith') {
        mRoom.cleared = true;
        const sw = pickWeaponId(ownedWeapons, true);
        mRoom.pedestals.push({ id: `ws_vit_${depth}`, kind: 'smith_vitality', groupId: 'ws_choice', x: C.CENTER_X - 150, y: C.CENTER_Y - 12, label: '锻体铁砧', desc: '红心上限 +1 颗并恢复 2 颗红心', color: '#34d399', taken: false });
        mRoom.pedestals.push({ id: `ws_hst_${depth}`, kind: 'smith_haste', groupId: 'ws_choice', x: C.CENTER_X + 150, y: C.CENTER_Y - 12, label: '疾风铸造', desc: '本局基础伤害 +14% 并赐予 1 颗护盾心', color: '#fb923c', taken: false });
        mRoom.pedestals.push({ id: `ws_wep_${depth}`, kind: 'weapon', itemId: sw, x: C.CENTER_X, y: C.CENTER_Y + 64, price: 16, currency: 'gold', taken: false });
      } else {
        mRoom.cleared = false;
        mRoom.spawnCount = 5;
      }
      exitRoom = mRoom;
    } else if (nodeType === 'gauntlet') {
      start.roomTag = 'sanctified';
      const gRoom = addNeighbor(start, 'N', 'gauntlet', false);
      gRoom.cleared = false;
      gRoom.hasExit = true;
      gRoom.wavesLeft = 1;
      gRoom.spawnCount = Math.min(7, 4 + Math.floor(depth / 2));
      exitRoom = gRoom;
    } else if (nodeType === 'horde') {
      start.roomTag = 'sanctified';
      const hRoom = addNeighbor(start, 'N', 'horde', false);
      hRoom.cleared = false;
      hRoom.hasExit = true;
      hRoom.wavesLeft = 2;
      hRoom.spawnCount = Math.min(8, 5 + Math.floor(depth / 2));
      exitRoom = hRoom;
    } else if (nodeType === 'boss') {
      // Boss floor features a Vanguard Antechamber (combat or calm campfire) before the Boss Arena
      const isCalm = Math.random() < 0.5;
      const van = addNeighbor(start, 'N', isCalm ? 'campfire' : 'combat', false);
      if (isCalm) {
        van.cleared = true;
        van.roomTag = 'sanctified';
        van.pedestals.push({
          id: `boss_prep_heal_${depth}`,
          kind: 'camp_heal',
          x: C.CENTER_X - 150,
          y: C.CENTER_Y + 10,
          label: '战前整备',
          desc: '恢复 50% 生命并获得 1 颗蓝色护盾心',
          color: '#34d399',
          taken: false
        });
      } else {
        van.cleared = false;
        van.spawnCount = 3;
      }
      const bossRoom = addNeighbor(van, 'N', 'boss', false);
      bossRoom.cleared = false;
      bossRoom.hasExit = true;
      bossRoom.bossId = biome.bossId;
      exitRoom = bossRoom;
    } else {
      // Expanded branching Isaac-style floor for combat / elite
      const mutPreview = ctx.forceMutator !== undefined ? ctx.forceMutator : rollMutator(depth);
      const targetCombatRooms = nodeType === 'elite'
        ? 3
        : Math.min(6, 4 + Math.min(2, Math.floor(depth / 2)) + (Math.random() < 0.45 ? 1 : 0));
      const dirs = ['N', 'E', 'W', 'S'];
      let frontier = start;
      const combatRooms = [];

      for (let i = 0; i < targetCombatRooms; i++) {
        const isLast = i === targetCombatRooms - 1;
        const rType = nodeType === 'elite' && isLast ? 'elite' : 'combat';
        const anchor = (combatRooms.length > 0 && Math.random() < 0.45) ? pick(combatRooms) : frontier;
        let created = null;
        for (const d of shuffle(dirs)) {
          created = addNeighbor(anchor, d, rType, false);
          if (created) break;
        }
        if (!created) {
          for (const existing of shuffle(Object.values(rooms))) {
            for (const d of shuffle(dirs)) {
              created = addNeighbor(existing, d, rType, false);
              if (created) break;
            }
            if (created) break;
          }
        }
        if (created) {
          created.spawnCount = Math.min(8, 4 + Math.floor(depth * 0.7) + (rType === 'elite' ? 1 : 0) + (Math.random() < 0.55 ? 1 : 0));
          const tagRoll = Math.random();
          if (tagRoll < 0.14) created.roomTag = 'bounty';
          else if (tagRoll < 0.26) created.roomTag = 'volatile';
          else if (tagRoll < 0.35) created.roomTag = 'sanctified';
          else if (tagRoll < 0.45) created.roomTag = 'swarm';
          combatRooms.push(created);
          frontier = created;
        }
      }

      // Assign multi-wave reinforcements (up to 3 rooms per floor for high-action pacing)
      let waveRooms = 0;
      for (const cr of shuffle(combatRooms)) {
        if (waveRooms >= 3) break;
        const chance = cr.type === 'elite' ? 0.55 : (mutPreview === 'twin_surge' ? 0.65 : 0.38);
        if (Math.random() < chance) {
          cr.wavesLeft = 1;
          waveRooms++;
        }
      }

      // Add up to 2 random loop connections between orthogonally adjacent non-secret rooms
      let loopsAdded = 0;
      const roomList = shuffle(Object.values(rooms));
      for (const a of roomList) {
        if (loopsAdded >= 2) break;
        for (const dir of shuffle(dirs)) {
          if (a.doors[dir]) continue;
          const d = C.DOORS[dir];
          const b = rooms[roomKey(a.gx + d.dx, a.gy + d.dy)];
          if (b && b.type !== 'secret' && !b.doors[d.opp]) {
            connectRooms(rooms, a, b, false);
            loopsAdded++;
            break;
          }
        }
      }

      // Guaranteed bonus Treasure room off a random non-secret host
      const treasureHost = combatRooms[0] || start;
      let tRoom = null;
      for (const d of shuffle(dirs)) {
        tRoom = addNeighbor(treasureHost, d, 'treasure', false);
        if (tRoom) break;
      }
      if (tRoom) {
        const rId1 = pickRelicId(['common', 'rare', 'epic'], ownedRelics, fortuneRank + (mutPreview === 'relic_echo' ? 2 : 0));
        const rId2 = pickRelicId(['rare', 'epic', 'legendary'], ownedRelics.concat([rId1]), fortuneRank + 1);
        tRoom.pedestals.push({
          id: `t_rel_a_${depth}`,
          kind: 'relic',
          itemId: rId1,
          groupId: 'floor_tr_choice',
          x: C.CENTER_X - 110,
          y: C.CENTER_Y,
          taken: false
        });
        tRoom.pedestals.push({
          id: `t_rel_b_${depth}`,
          kind: 'relic',
          itemId: rId2,
          groupId: 'floor_tr_choice',
          x: C.CENTER_X + 110,
          y: C.CENTER_Y,
          taken: false
        });
      }

      // 55% chance of an extra side room (shop / altar / mystery) on combat floors
      if (nodeType === 'combat' && Math.random() < 0.55) {
        const sideType = pick(['shop', 'altar', 'mystery']);
        let sideRoom = null;
        for (const host of shuffle(combatRooms.concat([start]))) {
          for (const d of shuffle(dirs)) {
            sideRoom = addNeighbor(host, d, sideType, false);
            if (sideRoom) break;
          }
          if (sideRoom) break;
        }
        if (sideRoom) {
          sideRoom.cleared = true;
          if (sideType === 'shop') {
            const sr = pickRelicId(['common', 'rare', 'epic'], ownedRelics, fortuneRank);
            const sRel = XLY.RELICS[sr];
            sideRoom.pedestals.push({ id: `side_shop_r_${depth}`, kind: 'relic', itemId: sr, x: C.CENTER_X - 110, y: C.CENTER_Y - 12, price: Math.max(8, Math.round(sRel.price * (1 - discount))), currency: 'gold', taken: false });
            sideRoom.pedestals.push({ id: `side_shop_h_${depth}`, kind: 'heal_bundle', x: C.CENTER_X + 110, y: C.CENTER_Y - 12, price: Math.max(6, Math.round(14 * (1 - discount))), currency: 'gold', label: '急救补给包', desc: '回复 2 颗红心 + 1 颗护盾 + 1 枚炸弹', color: '#f43f5e', taken: false });
          } else if (sideType === 'altar') {
            const ar = pickRelicId(['cursed', 'epic', 'legendary'], ownedRelics, fortuneRank + 2);
            sideRoom.pedestals.push({ id: `side_altar_${depth}`, kind: 'relic', itemId: ar, x: C.CENTER_X, y: C.CENTER_Y - 10, price: XLY.RELICS[ar].altarCost || 2, currency: 'maxhp', taken: false });
          } else {
            sideRoom.mysteryKind = 'gacha';
            sideRoom.pedestals.push({ id: `side_gacha_${depth}`, kind: 'gacha_spin', x: C.CENTER_X, y: C.CENTER_Y - 12, price: 12, currency: 'gold', label: '末世扭蛋机', desc: '投入 12 金币抽取遗物/武器/大奖！', color: '#e879f9', taken: false });
          }
        }
      }

      // Attach a hidden Secret Room behind a crackable wall (80% combat, 60% elite)
      if (Math.random() < (nodeType === 'combat' ? 0.8 : 0.6)) {
        for (const host of shuffle(Object.values(rooms).filter((r) => r.type !== 'treasure'))) {
          let sec = null;
          for (const d of shuffle(dirs)) {
            sec = addNeighbor(host, d, 'secret', true);
            if (sec) break;
          }
          if (sec) {
            const sRel = pickRelicId(['rare', 'epic', 'legendary'], ownedRelics, fortuneRank + 1);
            sec.pedestals.push({
              id: `sec_rel_${depth}`,
              kind: 'relic',
              itemId: sRel,
              x: C.CENTER_X,
              y: C.CENTER_Y - 12,
              taken: false
            });
            for (let c = 0; c < 4; c++) {
              sec.pickups.push({
                id: `sec_coin_${c}_${Math.random()}`,
                kind: 'coin',
                x: C.CENTER_X - 75 + c * 50,
                y: C.CENTER_Y + 60,
                value: 3,
                vy: 0
              });
            }
            break;
          }
        }
      }

      // Pick the farthest combat/elite room from start as the exit room
      let farthest = combatRooms[combatRooms.length - 1] || start;
      let bestDist = -1;
      for (const cr of combatRooms) {
        const md = Math.abs(cr.gx) + Math.abs(cr.gy);
        if (md > bestDist) {
          bestDist = md;
          farthest = cr;
        }
      }
      exitRoom = farthest;
      exitRoom.hasExit = true;
      rolledMutator = mutPreview;
    }

    // Layer-0 Starter Boon: free relic in start room to jumpstart every build
    if (depth === 0 && nodeType !== 'campfire' && nodeType !== 'boss') {
      const startRel = pickRelicId(['common', 'rare', 'epic'], ownedRelics, fortuneRank + 1);
      start.pedestals.push({
        id: `starter_boon_${biomeId}`,
        kind: 'relic',
        itemId: startRel,
        x: C.CENTER_X,
        y: C.CENTER_Y - 125,
        taken: false
      });
    }

    const mutator = ctx.forceMutator !== undefined
      ? ctx.forceMutator
      : (rolledMutator !== undefined
        ? rolledMutator
        : (nodeType === 'combat' || nodeType === 'elite' || nodeType === 'gauntlet' || nodeType === 'horde' || nodeType === 'boss' || nodeType === 'treasure' ? rollMutator(depth) : null));
    const blindPedestals = mutator === 'blind_relics';

    // Build tile layouts and verify connectivity for every room
    Object.values(rooms).forEach((room) => {
      if (blindPedestals && (room.type === 'treasure' || room.type === 'secret')) {
        room.pedestals.forEach((ped) => {
          if (ped.kind === 'relic') ped.blind = true;
        });
      }
      buildRoomTiles(room, biomeId, mutator);
      // Spawn portal immediately in non-combat rooms with exit
      if (room.hasExit && room.cleared) {
        let portalY = C.CENTER_Y - 104;
        if (room.type === 'campfire') portalY = C.CENTER_Y - 120;
        else if (room.type === 'shop' || room.type === 'altar' || room.type === 'mystery') portalY = C.CENTER_Y + 125;
        room.portal = {
          x: C.CENTER_X,
          y: portalY,
          isBossVictory: false,
          active: true
        };
      }
    });

    return {
      biomeId,
      nodeType,
      depth,
      mutator,
      mysteryKind: exitRoom.mysteryKind || null,
      rooms,
      currentKey: start.key,
      exitRoomKey: exitRoom.key
    };
  }

  function generateEndlessFloor(endlessFloor, prevBiomeId, playerCtx) {
    const fl = Math.max(1, Math.floor(Number(endlessFloor) || 1));
    const pool = (XLY.ALL_BIOME_ORDER && XLY.ALL_BIOME_ORDER.length > 0) ? XLY.ALL_BIOME_ORDER : XLY.BIOME_ORDER;
    const candidates = pool.filter((id) => id !== prevBiomeId);
    const biomeId = pick(candidates.length > 0 ? candidates : pool);

    let nodeType = 'combat';
    if (fl % 3 === 0) nodeType = 'boss';
    else if (fl % 4 === 2) nodeType = 'horde';
    else if (fl % 5 === 1 && fl > 1) nodeType = 'elite';

    const mutPool = ['blood_moon', 'entropy_storm', 'relic_echo', 'twin_surge', 'volatile_floor', 'glass_cannon', 'gilded'];
    const forceMutator = fl >= 4 && fl % 2 === 0 ? pick(mutPool) : null;
    const ctx = {
      ...(playerCtx || {}),
      forceMutator
    };
    const floor = generateStageFloor(biomeId, nodeType, Math.min(8, fl - 1), ctx);
    floor.isEndless = true;
    floor.endlessFloor = fl;
    return floor;
  }

  function getEndlessWaveConfig(waveNum) {
    const wave = Math.max(1, Math.floor(Number(waveNum) || 1));
    const pool = (XLY.ALL_BIOME_ORDER && XLY.ALL_BIOME_ORDER.length > 0) ? XLY.ALL_BIOME_ORDER : XLY.BIOME_ORDER;
    const biomeCycleIdx = Math.floor((wave - 1) / 5) % pool.length;
    const biomeId = pool[biomeCycleIdx] || 'vault';
    return {
      wave,
      biomeCycleIdx,
      biomeId,
      isBossWave: wave % 3 === 0,
      targetSpawns: 14 + wave * 5,
      spawnInterval: Math.max(0.28, 1.05 - wave * 0.055),
      maxConcurrent: Math.min(34, 10 + wave * 2),
      surgeCount: Math.min(16, 6 + Math.floor(wave * 1.2)),
      eliteChance: Math.min(0.55, 0.06 + wave * 0.045),
      hpMult: 1 + (wave - 1) * 0.34,
      speedMult: 1 + Math.min(0.75, (wave - 1) * 0.045)
    };
  }

  function createEndlessArenaFloor(waveNum, biomeIdOverride) {
    const cfg = getEndlessWaveConfig(waveNum);
    const biomeId = biomeIdOverride && XLY.BIOMES[biomeIdOverride] ? biomeIdOverride : cfg.biomeId;
    const arena = createRoomObj(0, 0, 'endless_arena');
    arena.key = 'arena';
    arena.doors = {};
    arena.cleared = false;
    arena.hasExit = false;
    arena.portal = null;
    arena.tiles = Array.from({ length: C.ROOM_ROWS }, (_, r) =>
      Array.from({ length: C.ROOM_COLS }, (_, c) => {
        if (r === 0 || r === C.ROOM_ROWS - 1 || c === 0 || c === C.ROOM_COLS - 1) return C.TILE.WALL;
        return C.TILE.FLOOR;
      })
    );
    // Four symmetric tactical corner cover pillars leaving huge open kiting space
    arena.tiles[3][3] = C.TILE.ROCK;
    arena.tiles[3][13] = C.TILE.ROCK;
    arena.tiles[7][3] = C.TILE.ROCK;
    arena.tiles[7][13] = C.TILE.ROCK;
    arena.props = [
      { id: 'ar_bz_0', type: 'brazier', x: 2 * 64 + 32, y: 2 * 64 + 32, hp: 9999, broken: false },
      { id: 'ar_bz_1', type: 'brazier', x: 14 * 64 + 32, y: 2 * 64 + 32, hp: 9999, broken: false },
      { id: 'ar_bz_2', type: 'brazier', x: 2 * 64 + 32, y: 8 * 64 + 32, hp: 9999, broken: false },
      { id: 'ar_bz_3', type: 'brazier', x: 14 * 64 + 32, y: 8 * 64 + 32, hp: 9999, broken: false }
    ];
    arena.decor = [
      { kind: 'rune_circle', x: C.CENTER_X, y: C.CENTER_Y, r: 120, rot: 0 },
      { kind: 'warn_stripe', x: 3 * 64 + 32, y: 2 * 64 + 32, r: 18, rot: 0 },
      { kind: 'warn_stripe', x: 13 * 64 + 32, y: 2 * 64 + 32, r: 18, rot: 0 },
      { kind: 'warn_stripe', x: 3 * 64 + 32, y: 8 * 64 + 32, r: 18, rot: 0 },
      { kind: 'warn_stripe', x: 13 * 64 + 32, y: 8 * 64 + 32, r: 18, rot: 0 },
      { kind: 'wall_banner', x: 3 * 64 + 32, y: 42, size: 1 },
      { kind: 'wall_banner', x: 6 * 64 + 32, y: 42, size: 1 },
      { kind: 'wall_banner', x: 10 * 64 + 32, y: 42, size: 1 },
      { kind: 'wall_banner', x: 13 * 64 + 32, y: 42, size: 1 },
      { kind: 'rubble', x: 5 * 64 + 32, y: 3 * 64 + 24, r: 16, rot: 0.4 },
      { kind: 'rubble', x: 11 * 64 + 32, y: 7 * 64 + 24, r: 16, rot: 1.2 }
    ];
    arena.tileVariants = Array.from({ length: C.ROOM_ROWS }, (_, r) =>
      Array.from({ length: C.ROOM_COLS }, (_, c) => (r * 5 + c * 3) % 4)
    );
    return {
      biomeId,
      nodeType: 'endless_arena',
      depth: Math.min(10, cfg.wave - 1),
      mutator: null,
      isEndless: true,
      endlessFloor: cfg.wave,
      rooms: { arena },
      currentKey: 'arena',
      exitRoomKey: 'arena'
    };
  }

  function rollEndlessUpgradeChoices(player, saveData, count) {
    const n = Math.max(1, Math.min(3, count || 3));
    const candidates = [];
    const ownedRelics = (player && player.relics) || [];
    const level = (player && player.endlessLevel) || 1;

    // 1) Abyssal Boons
    const boons = (XLY.City && XLY.City.ABYSS_BOONS) ? XLY.City.ABYSS_BOONS.slice() : [];
    boons.forEach((b) => {
      candidates.push({
        id: `boon_${b.id}`,
        kind: 'boon',
        icon: b.icon || '⚡',
        name: b.name,
        rarity: b.rarity || 'rare',
        color: b.color || '#38bdf8',
        desc: b.desc,
        apply: (p, st) => {
          b.apply(p, st);
          if (XLY.Combat && XLY.Combat.recomputeStats) XLY.Combat.recomputeStats(p, saveData);
        }
      });
    });

    // 2) Relics (auto-triggers Synergies & Mythic Evolutions!)
    for (let i = 0; i < 3; i++) {
      const rid = pickRelicId(level >= 5 ? ['rare', 'epic', 'legendary'] : ['common', 'rare', 'epic'], ownedRelics, Math.min(3, Math.floor(level / 2)));
      const rDef = XLY.RELICS && XLY.RELICS[rid];
      if (rDef && !candidates.some((c) => c.id === `rel_${rid}`)) {
        candidates.push({
          id: `rel_${rid}`,
          kind: 'relic',
          icon: rDef.icon || '💎',
          name: rDef.name,
          rarity: rDef.rarity || 'rare',
          color: rDef.color || '#c084fc',
          desc: rDef.desc || rDef.tagline || '强力战斗遗物',
          apply: (p, st) => {
            if (XLY.Combat && XLY.Combat.grantRelic) XLY.Combat.grantRelic(st, rid, true);
          }
        });
      }
    }

    // 3) Weapon Overdrive boost
    candidates.push({
      id: 'endless_overdrive_boost',
      kind: 'weapon',
      icon: '🔥',
      name: '全弹超频强化',
      rarity: 'epic',
      color: '#fb923c',
      desc: '当前所有武器伤害 +26%、射击攻速 +14%，并回复 +20% 熵能！',
      apply: (p) => {
        p.runDamageBonus = (p.runDamageBonus || 0) + 0.26;
        if (!p.boonMods) p.boonMods = {};
        p.boonMods.fireRateMult = (p.boonMods.fireRateMult || 0) + 0.14;
        p.entropy = Math.min(100, (p.entropy || 0) + 20);
        if (XLY.Combat && XLY.Combat.recomputeStats) XLY.Combat.recomputeStats(p, saveData);
      }
    });

    // 4) Mythic Weapon Overclock when Lv >= 4 and active weapon isn't evolved
    const activeWep = player && player.weapons && player.weapons[player.activeWeaponIdx || 0];
    if (level >= 4 && activeWep && !activeWep.isEvolved && XLY.Indie && XLY.Indie.overclockActiveWeapon) {
      candidates.push({
        id: 'endless_mythic_overclock',
        kind: 'overclock',
        icon: '🌟',
        name: `武器神话觉醒`,
        rarity: 'legendary',
        color: '#fde047',
        desc: `立刻将「${activeWep.name}」超频进化为 ✦神话进化 形态，火力质变！`,
        apply: (p, st) => {
          XLY.Indie.overclockActiveWeapon(st);
          if (XLY.Combat && XLY.Combat.recomputeStats) XLY.Combat.recomputeStats(p, saveData);
        }
      });
    }

    // 5) Emergency Field Supply when hurt
    if (player && player.hp < Math.ceil(player.maxHp * 0.78)) {
      candidates.push({
        id: 'endless_field_supply',
        kind: 'supply',
        icon: '🍗',
        name: '空投野战急救',
        rarity: 'rare',
        color: '#34d399',
        desc: '立即回复 +4 生命、获得 +4 蓝色护盾心与 +2 战术炸弹！',
        apply: (p) => {
          p.hp = Math.min(p.maxHp, p.hp + 4);
          p.shield += 4;
          p.bombs += 2;
        }
      });
    }

    // Shuffle and pick unique cards
    const picked = [];
    const pool = candidates.slice();
    for (let i = 0; i < n && pool.length > 0; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }

  const Dungeon = {
    NODE_META,
    roomKey,
    isWalkableTile,
    generateRouteMap,
    generateStageFloor,
    generateEndlessFloor,
    getEndlessWaveConfig,
    createEndlessArenaFloor,
    rollEndlessUpgradeChoices,
    buildRoomTiles,
    rollMutator,
    pickRelicId,
    pickWeaponId,
    createSeededRng,
    withSeed
  };

  XLY.Dungeon = Dungeon;
})(globalThis);
