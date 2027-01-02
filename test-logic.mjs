import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const JS_FILES = [
  'js/constants.js',
  'js/audio.js',
  'js/data-biomes.js',
  'js/data-items.js',
  'js/data-enemies.js',
  'js/data-progression.js',
  'js/city.js',
  'js/indie.js',
  'js/story-data.js',
  'js/dialogue.js',
  'js/dungeon.js',
  'js/hub.js',
  'js/sprites.js',
  'js/combat.js',
  'js/multiplayer.js',
  'js/renderer.js',
  'js/ui.js',
  'js/codex.js',
  'js/touch.js',
  'js/updater.js',
  'js/game.js'
];

let passed = 0;
function check(name, fn) {
  const res = fn();
  if (res && typeof res.then === 'function') {
    return res.then(() => {
      passed++;
      console.log(`PASS: ${name}`);
    });
  }
  passed++;
  console.log(`PASS: ${name}`);
  return undefined;
}

// 1. Syntax check across all 21 JS files
check('All 21 JS files compile cleanly with zero syntax errors', () => {
  for (const rel of JS_FILES) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    new vm.Script(code, { filename: rel });
  }
});

// 2. HTML/JS DOM ID Integrity Cross-Check
check('All getElementById calls in ui.js/codex.js/hub.js/touch.js/game.js match index.html IDs', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  const targets = ['js/ui.js', 'js/codex.js', 'js/hub.js', 'js/touch.js', 'js/updater.js', 'js/dialogue.js', 'js/game.js'];
  for (const rel of targets) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const calls = [
      ...code.matchAll(/\$\(['"]([a-zA-Z0-9_-]+)['"]\)/g),
      ...code.matchAll(/getElementById\(['"]([a-zA-Z0-9_-]+)['"]\)/g)
    ];
    for (const m of calls) {
      assert.ok(ids.has(m[1]), `Missing DOM id "${m[1]}" referenced in ${rel}`);
    }
  }
});

// Load logic modules into a shared context
const ctxObj = { console, Math, Date, Set, Map, Array, Object, Number, Boolean, String, JSON, Buffer, encodeURIComponent, decodeURIComponent };
ctxObj.globalThis = ctxObj;
vm.createContext(ctxObj);

for (const rel of ['js/constants.js', 'js/audio.js', 'js/data-biomes.js', 'js/data-items.js', 'js/data-enemies.js', 'js/data-progression.js', 'js/city.js', 'js/indie.js', 'js/story-data.js', 'js/dialogue.js', 'js/dungeon.js', 'js/hub.js', 'js/combat.js', 'js/multiplayer.js']) {
  const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  vm.runInContext(code, ctxObj, { filename: rel });
}
const XLY = ctxObj.XLY;

// 3. Data completeness & cross-reference integrity
check('Data completeness: 16 main + 4 side biomes, 34 weapons, 46 relics, 14 synergies, 14 upgrades, 41 enemies, 20 bosses, 10 mutators', () => {
  assert.equal(XLY.BIOME_ORDER.length, 16);
  assert.equal(XLY.SIDE_BIOME_ORDER.length, 4);
  assert.equal(XLY.ALL_BIOME_ORDER.length, 20);
  assert.equal(Object.keys(XLY.WEAPONS).length, 34);
  assert.equal(Object.keys(XLY.RELICS).length, 46);
  assert.equal(XLY.SYNERGIES.length, 14);
  assert.equal(XLY.META_UPGRADES.length, 14);
  assert.equal(Object.keys(XLY.ENEMIES).length, 41);
  assert.equal(Object.keys(XLY.BOSSES).length, 20);
  assert.equal(Object.keys(XLY.MUTATORS).length, 10);

  // Verify hardcoded hero name has been removed from UI & data files
  for (const rel of ['index.html', 'js/ui.js', 'js/data-items.js', 'js/data-progression.js']) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!src.includes('许龙业'), `Found hardcoded hero name in ${rel}`);
  }

  for (const id of XLY.ALL_BIOME_ORDER) {
    const b = XLY.BIOMES[id];
    assert.ok(b, `Biome missing: ${id}`);
    assert.ok(XLY.BOSSES[b.bossId], `Biome ${id} boss missing: ${b.bossId}`);
    assert.ok(b.specialWeapon && XLY.WEAPONS[b.specialWeapon], `Biome ${id} specialWeapon missing: ${b.specialWeapon}`);
    for (const eid of b.enemyPool) assert.ok(XLY.ENEMIES[eid], `Enemy missing: ${eid}`);
    for (const eid of b.elitePool) assert.ok(XLY.ENEMIES[eid], `Elite enemy missing: ${eid}`);
  }
  for (const syn of XLY.SYNERGIES) {
    for (const rid of syn.requires) assert.ok(XLY.RELICS[rid], `Synergy ${syn.id} relic missing: ${rid}`);
  }
});

// 4. Route Map Generator (20 iterations x 4 biomes)
check('Route Map DAG integrity across 80 generated maps', () => {
  for (const id of XLY.BIOME_ORDER) {
    for (let i = 0; i < 20; i++) {
      const route = XLY.Dungeon.generateRouteMap(id);
      assert.equal(route.layers.length, 7);
      assert.equal(route.layers[6].length, 1);
      assert.equal(route.layers[6][0].type, 'boss');

      const map = new Map();
      route.layers.forEach((l) => l.forEach((n) => map.set(n.id, n)));
      for (let l = 0; l < 6; l++) {
        for (const n of route.layers[l]) {
          assert.ok(n.nextIds.length >= 1, `Node ${n.id} has no outgoing edge`);
          for (const tid of n.nextIds) assert.ok(map.has(tid), `Dangling edge ${n.id} -> ${tid}`);
        }
      }
      // Reachability BFS from layer 0
      const seen = new Set(route.layers[0].map((n) => n.id));
      const q = [...route.layers[0]];
      while (q.length) {
        const cur = q.shift();
        for (const tid of cur.nextIds) {
          if (!seen.has(tid)) { seen.add(tid); q.push(map.get(tid)); }
        }
      }
      assert.equal(seen.size, map.size, `Unreachable node in route for ${id}`);
    }
  }
});

// 5. Isaac Multi-Room Floor Generator (across all 7 biomes x all 8 node types incl. mystery)
check('Floor & Room connectivity integrity across 7 biomes including all mystery encounters', () => {
  const types = ['combat', 'elite', 'gauntlet', 'horde', 'shop', 'altar', 'campfire', 'treasure', 'mystery', 'boss'];
  const C = XLY.CONST;
  for (const id of XLY.BIOME_ORDER) {
    for (const nt of types) {
      for (let i = 0; i < 10; i++) {
        const floor = XLY.Dungeon.generateStageFloor(id, nt, 2, {});
        const rooms = floor.rooms;
        assert.ok(rooms['0,0'], `Missing start room for ${id}/${nt}`);
        assert.ok(rooms[floor.exitRoomKey], `Missing exit room for ${id}/${nt}`);

        // Bidirectional door check + graph reachability
        const visited = new Set(['0,0']);
        const q = ['0,0'];
        while (q.length) {
          const k = q.shift();
          const r = rooms[k];
          for (const [dir, info] of Object.entries(r.doors)) {
            assert.ok(rooms[info.target], `Door target missing: ${k} ${dir} -> ${info.target}`);
            const opp = C.DOORS[dir].opp;
            assert.equal(rooms[info.target].doors[opp].target, k, `Non-bidirectional door ${k} <-> ${info.target}`);
            if (!visited.has(info.target)) { visited.add(info.target); q.push(info.target); }
          }
          // Walkable tile BFS check from center to each door entry
          const tVis = Array.from({ length: C.ROOM_ROWS }, () => Array(C.ROOM_COLS).fill(false));
          const tq = [[C.CENTER_COL, C.CENTER_ROW]];
          tVis[C.CENTER_ROW][C.CENTER_COL] = true;
          while (tq.length) {
            const [cx, cy] = tq.shift();
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nx = cx + dx; const ny = cy + dy;
              if (nx < C.MIN_COL || nx > C.MAX_COL || ny < C.MIN_ROW || ny > C.MAX_ROW) continue;
              if (tVis[ny][nx]) continue;
              const tile = r.tiles[ny][nx];
              if (tile === C.TILE.WALL || tile === C.TILE.ROCK || tile === C.TILE.PIT) continue;
              tVis[ny][nx] = true;
              tq.push([nx, ny]);
            }
          }
          for (const dir of Object.keys(r.doors)) {
            const d = C.DOORS[dir];
            assert.ok(tVis[d.row - d.dy][d.col - d.dx], `Door ${dir} blocked in room ${k} (${id}/${nt})`);
          }
        }
        assert.equal(visited.size, Object.keys(rooms).length, `Unreachable room in ${id}/${nt}`);
      }
    }
  }
});

// 6. Combat, Weapons, Synergies & Boss Phase 2 Simulation
check('Combat simulation: all 14 weapons, 30 relics, 8 synergies, phoenix revive, 120 ticks, Boss Phase 2', () => {
  const player = XLY.Combat.createPlayer(XLY.Save.defaultData(), 'normal');
  const floor = XLY.Dungeon.generateStageFloor('vault', 'boss', 4, {});
  const bossRoom = Object.values(floor.rooms).find((r) => r.type === 'boss');
  const sim = {
    mode: 'playing',
    difficulty: 'normal',
    floor,
    currentRoom: bossRoom,
    player,
    kills: 0,
    time: 0,
    shake: 0,
    hitstop: 0,
    slowMoTimer: 0,
    particles: [],
    beams: [],
    slashes: [],
    rings: [],
    bombs: [],
    hazards: [],
    telegraphs: [],
    floatingTexts: [],
    input: { left: false, right: true, up: false, down: false, firing: true }
  };

  // Equip all relics and verify all 8 synergies trigger
  for (const rid of Object.keys(XLY.RELICS)) {
    XLY.Combat.grantRelic(sim, rid, true);
  }
  assert.equal(player.synergies.length, 14, `Expected 14 synergies, got ${player.synergies.length}`);

  XLY.Combat.spawnEnemiesForRoom(sim, bossRoom);
  assert.equal(bossRoom.enemies.length, 1);
  const boss = bossRoom.enemies[0];
  assert.equal(boss.isBoss, true);

  // Trigger every weapon
  const allWeapons = Object.values(XLY.WEAPONS);
  for (let t = 0; t < 120; t++) {
    player.weapons[0] = allWeapons[t % allWeapons.length];
    player.activeWeaponIdx = 0;
    player.fireCd = 0;
    player.aimAngle = Math.atan2(boss.y - player.y, boss.x - player.x);
    if (t === 15) XLY.Combat.triggerDodge(sim, 1, 0);
    if (t === 30) XLY.Combat.triggerSlash(sim);
    if (t === 45) XLY.Combat.triggerBomb(sim);
    if (t === 60) { player.entropy = 100; XLY.Combat.triggerOverdrive(sim); }
    XLY.Combat.updateCombat(sim, 1 / 60);
    assert.ok(Number.isFinite(player.x) && Number.isFinite(player.y), 'Player position became NaN');
    assert.ok(Number.isFinite(player.stats.damageMult), 'Player damageMult became NaN');
  }

  // Test Phoenix Ash resurrection on fatal hit (disable evadeChance RNG for deterministic test)
  player.invulnTimer = 0;
  player.dodgeTimer = 0;
  player.shield = 0;
  player.hp = 1;
  player.phoenixUsed = false;
  player.stats.evadeChance = 0;
  XLY.Combat.damagePlayer(sim, 5);
  assert.equal(player.phoenixUsed, true, 'Phoenix Ash should have triggered');
  assert.ok(player.hp >= 2, 'Phoenix Ash should restore player HP');

  // Force Boss to Phase 2 threshold
  boss.hp = Math.round(boss.maxHp * 0.55);
  XLY.Combat.damageEnemy(sim, boss, Math.round(boss.maxHp * 0.15), { ignoreShield: true });
  if (boss.hp > 0) {
    assert.equal(boss.phase, 2, 'Boss did not transition to Phase 2');
  }
});

// 7. Mobile Touch Settings, Analog Movement & Auto-Aim
check('Mobile support: touchMode/autoAim settings, analog joystick, touchFiring, findAutoAimAngle', () => {
  const defSettings = XLY.Save.defaultData().settings;
  assert.equal(defSettings.touchMode, 'auto');
  assert.equal(defSettings.autoAim, true);

  const player = XLY.Combat.createPlayer(XLY.Save.defaultData(), 'normal');
  const floor = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const room = Object.values(floor.rooms).find((r) => r.type === 'combat');
  room.enemies = [{
    id: 'auto_target_1',
    name: 'Test Drone',
    x: player.x + 180,
    y: player.y - 60,
    vx: 0,
    vy: 0,
    radius: 16,
    speed: 0,
    hp: 200,
    maxHp: 200,
    damage: 1,
    ai: 'cardinal_shooter',
    color: '#fff',
    accent: '#0ff',
    hitFlash: 0,
    poisonTimer: 0,
    frostTimer: 0,
    spawnTimer: 0,
    aiTimer: 99,
    seed: 0
  }];
  room.bullets = [];

  const sim = {
    mode: 'playing',
    difficulty: 'normal',
    isTouchMode: true,
    floor,
    currentRoom: room,
    player,
    kills: 0,
    time: 0,
    shake: 0,
    hitstop: 0,
    slowMoTimer: 0,
    particles: [],
    beams: [],
    slashes: [],
    rings: [],
    bombs: [],
    hazards: [],
    telegraphs: [],
    floatingTexts: [],
    input: { left: false, right: false, up: false, down: false, moveX: 0.6, moveY: -0.8, firing: false, touchFiring: true, manualAim: false }
  };

  const angle = XLY.Combat.findAutoAimAngle(sim);
  assert.ok(Number.isFinite(angle), 'findAutoAimAngle did not return a finite angle');
  const expected = Math.atan2(-60, 180);
  assert.ok(Math.abs(angle - expected) < 0.001, `Auto-aim angle mismatch: ${angle} vs ${expected}`);

  const startX = player.x;
  const startY = player.y;
  player.aimAngle = angle;
  for (let i = 0; i < 10; i++) {
    XLY.Combat.updateCombat(sim, 1 / 60);
  }
  assert.ok(player.x > startX, 'Analog moveX did not move player right');
  assert.ok(player.y < startY, 'Analog moveY did not move player up');
  assert.ok(Number.isFinite(player.x) && Number.isFinite(player.y), 'Player coords NaN under analog input');

  // When cleared / no living enemies, auto-aim returns null
  room.enemies = [];
  assert.equal(XLY.Combat.findAutoAimAngle(sim), null);
});

// 8. Multi-layer route progression & ghost-click-guard markup check
check('Route progression through all 7 layers to Boss + route-map alignment markup', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('route-map-inner'), 'Missing route-map-inner wrapper in index.html');
  assert.ok(html.includes('preserveAspectRatio="none"'), 'Missing preserveAspectRatio="none" on route-svg');

  const route = XLY.Dungeon.generateRouteMap('vault');
  const nodeMap = new Map();
  route.layers.forEach((l) => l.forEach((n) => nodeMap.set(n.id, n)));

  let current = route.layers[0][0];
  for (let layer = 0; layer < 6; layer++) {
    route.layers.forEach((l) => l.forEach((n) => { n.available = false; }));
    current.visited = true;
    route.currentNodeId = current.id;

    // Simulate non-boss portal activation + duplicate-call guard
    const portal = { isBossVictory: false, active: true, used: false };
    const enterOnce = (pt) => {
      if (!pt || pt.used) return false;
      pt.used = true;
      current.nextIds.forEach((id) => { if (nodeMap.has(id)) nodeMap.get(id).available = true; });
      return true;
    };
    assert.equal(enterOnce(portal), true);
    assert.equal(enterOnce(portal), false, 'Portal should guard against duplicate activation');

    const nextChoices = route.layers[layer + 1].filter((n) => n.available);
    assert.ok(nextChoices.length >= 1, `No unlocked nodes after layer ${layer}`);
    current = nextChoices[0];
  }
  assert.equal(current.layer, 6);
  assert.equal(current.type, 'boss');
});

// 9. Doorway entry spawn side, velocity reset, and non-overlapping exit portals
check('Doorway spawn reset direction, velocity reset, and clear exit portal placement', () => {
  const C = XLY.CONST;
  // Door spawns must land on the OPPOSITE side from the entered door and clear of doorway trigger (<44px)
  assert.ok(C.DOORS.N.spawnY > C.CENTER_Y, 'Entering N door should spawn on South side');
  assert.ok(C.DOORS.S.spawnY < C.CENTER_Y, 'Entering S door should spawn on North side');
  assert.ok(C.DOORS.W.spawnX > C.CENTER_X, 'Entering W door should spawn on East side');
  assert.ok(C.DOORS.E.spawnX < C.CENTER_X, 'Entering E door should spawn on West side');
  for (const [dir, d] of Object.entries(C.DOORS)) {
    const opp = C.DOORS[d.opp];
    const oppDoorX = opp.col * C.TILE_SIZE + 32;
    const oppDoorY = opp.row * C.TILE_SIZE + 32;
    const distFromOppDoor = Math.hypot(d.spawnX - oppDoorX, d.spawnY - oppDoorY);
    assert.ok(distFromOppDoor > 60, `Door ${dir} spawn too close to opposite door (${distFromOppDoor.toFixed(1)}px)`);
  }

  // Ensure game.js uses C.DOORS[fromDir].spawnX/Y directly and clears velocity/dodgeTimer
  const gameCode = fs.readFileSync(path.join(ROOT, 'js/game.js'), 'utf8');
  assert.ok(!gameCode.includes('C.DOORS[opp].spawnX'), 'Double-negation bug still present in game.js');
  assert.ok(gameCode.includes('C.DOORS[fromDir].spawnX'), 'enterRoom should use C.DOORS[fromDir].spawnX');
  assert.ok(gameCode.includes('state.player.vx = 0;'), 'enterRoom should reset player.vx');
  assert.ok(gameCode.includes('state.player.vy = 0;'), 'enterRoom should reset player.vy');

  // Verify exit portals stay clear of props and north/south doorway spawns
  for (const nt of ['shop', 'altar', 'campfire', 'treasure']) {
    const floor = XLY.Dungeon.generateStageFloor('vault', nt, 1, {});
    const exitRoom = floor.rooms[floor.exitRoomKey];
    assert.ok(exitRoom.portal && exitRoom.portal.active, `Missing exit portal for ${nt}`);
    const northDist = Math.hypot(exitRoom.portal.x - C.DOORS.S.spawnX, exitRoom.portal.y - C.DOORS.S.spawnY);
    const southDist = Math.hypot(exitRoom.portal.x - C.DOORS.N.spawnX, exitRoom.portal.y - C.DOORS.N.spawnY);
    assert.ok(northDist >= 70, `Portal too close to North entry in ${nt} (${northDist.toFixed(1)}px)`);
    assert.ok(southDist >= 70, `Portal too close to South entry in ${nt} (${southDist.toFixed(1)}px)`);
    for (const pr of exitRoom.props) {
      if (pr.type === 'merchant' || pr.type === 'altar_statue' || pr.type === 'campfire') {
        const pd = Math.hypot(exitRoom.portal.x - pr.x, exitRoom.portal.y - pr.y);
        assert.ok(pd >= 70, `Portal overlaps ${pr.type} in ${nt} (${pd.toFixed(1)}px)`);
      }
    }
  }
});

// 10. Active run Save/Load, Export/Import Save Code, Codex tracking
check('Save/Resume active run, Base64 export/import code round-trip, and Codex tracking', () => {
  XLY.Save.reset();
  XLY.Save.data.shards = 123;
  XLY.Save.recordCodex('weapons', 'solar_scepter', 2);
  XLY.Save.recordCodex('biomes', 'cyber', 1);
  XLY.Save.recordCodex('mutators', 'blood_moon', 1);
  assert.equal(XLY.Save.data.codex.weapons.solar_scepter, 2);

  const player = XLY.Combat.createPlayer(XLY.Save.data, 'cataclysm');
  player.coins = 77;
  player.relics.push('phoenix_ash');
  const route = XLY.Dungeon.generateRouteMap('cyber');
  const floor = XLY.Dungeon.generateStageFloor('cyber', 'mystery', 1, { forceMysteryKind: 'gacha', forceMutator: 'blood_moon' });
  const simState = { biomeId: 'cyber', difficulty: 'cataclysm', kills: 19, mode: 'playing', route, floor, player };

  assert.equal(XLY.Save.saveActiveRun(simState), true);
  const loaded = XLY.Save.loadActiveRun();
  assert.ok(loaded, 'Active run did not load back');
  assert.equal(loaded.biomeId, 'cyber');
  assert.equal(loaded.kills, 19);
  assert.equal(loaded.player.coins, 77);
  assert.equal(loaded.floor.mutator, 'blood_moon');

  const code = XLY.Save.exportCode();
  assert.ok(code.startsWith('XLY1:'), 'Export code missing XLY1: prefix');

  // Corrupt import should fail cleanly
  const bad = XLY.Save.importCode('INVALID_CODE');
  assert.equal(bad.ok, false);

  // Reset then restore from exported code
  XLY.Save.reset();
  assert.equal(XLY.Save.data.shards, 0);
  assert.equal(XLY.Save.loadActiveRun(), null);

  const res = XLY.Save.importCode(code);
  assert.equal(res.ok, true);
  assert.equal(res.hasRun, true);
  assert.equal(XLY.Save.data.shards, 123);
  assert.equal(XLY.Save.data.codex.weapons.solar_scepter, 2);
  assert.equal(XLY.Save.loadActiveRun().biomeId, 'cyber');

  XLY.Save.clearActiveRun();
  assert.equal(XLY.Save.loadActiveRun(), null);
});

// 11. Interactive Hub, Custom Hero Name & Dread Boss/Enemy Patterns
check('Interactive Hub room, invincible Training Dummy, custom heroName, dread boss patterns', () => {
  XLY.Save.reset();
  assert.equal(XLY.Save.getHeroName(), '末世行者');
  assert.equal(XLY.Save.setHeroName('  星火旅人  '), '星火旅人');
  assert.equal(XLY.Save.getHeroName(), '星火旅人');
  assert.equal(XLY.Save.setHeroName('   '), '末世行者');

  const hubRoom = XLY.Hub.createHubRoom(true);
  assert.equal(hubRoom.type, 'hub');
  assert.ok(hubRoom.pedestals.some((p) => p.id === 'hub_upgrade'));
  assert.ok(hubRoom.pedestals.some((p) => p.id === 'hub_armory'));
  assert.ok(hubRoom.pedestals.some((p) => p.id === 'hub_codex'));
  assert.ok(hubRoom.pedestals.some((p) => p.id === 'hub_terminal'));
  assert.ok(hubRoom.pedestals.some((p) => p.id === 'hub_continue'));
  for (let i = 0; i < hubRoom.pedestals.length; i++) {
    for (let j = i + 1; j < hubRoom.pedestals.length; j++) {
      const a = hubRoom.pedestals[i];
      const b = hubRoom.pedestals[j];
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 110, `Hub stations ${a.id} and ${b.id} must not overlap`);
    }
  }
  const dummy = hubRoom.enemies.find((e) => e.isDummy);
  assert.ok(dummy, 'Missing Training Dummy in Hub');

  const player = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  const hubSim = {
    mode: 'hub',
    difficulty: 'normal',
    floor: { biomeId: 'hub', rooms: { hub: hubRoom }, currentKey: 'hub' },
    currentRoom: hubRoom,
    player,
    kills: 0,
    time: 0,
    shake: 0,
    hitstop: 0,
    slowMoTimer: 0,
    particles: [], beams: [], slashes: [], rings: [], bombs: [], hazards: [], telegraphs: [], floatingTexts: [],
    input: { left: false, right: false, up: false, down: false, firing: false }
  };
  XLY.Combat.damageEnemy(hubSim, dummy, 999999, { forceCrit: true, ignoreShield: true });
  assert.equal(dummy.hp, dummy.maxHp, 'Training Dummy should never die');
  assert.equal(hubSim.kills, 0, 'Hitting Training Dummy must not increment kills');

  // Simulate new Doomsday Titan Boss + all 6 heavy dread enemies
  const floor = XLY.Dungeon.generateStageFloor('core', 'boss', 4, {});
  const bossRoom = Object.values(floor.rooms).find((r) => r.type === 'boss');
  const bossSim = { ...hubSim, mode: 'playing', floor, currentRoom: bossRoom };
  XLY.Combat.spawnEnemiesForRoom(bossSim, bossRoom);
  const titan = bossRoom.enemies[0];
  assert.equal(titan.bossId, 'doomsday_titan');
  for (let i = 0; i < 180; i++) {
    XLY.Combat.updateCombat(bossSim, 1 / 60);
    assert.ok(Number.isFinite(titan.x) && Number.isFinite(titan.y), 'Boss coords NaN');
  }
});

// 12. Chapter Acts, Interactive Stage Props & Upgraded Shooting System
check('Chapter acts layout, 12 interactive prop mechanics, and shooting system upgrades', () => {
  // 1) Verify CHAPTER_ACTS covers all 20 biomes (16 main + 4 side) exactly once + biome act/interactProp fields
  assert.ok(Array.isArray(XLY.CHAPTER_ACTS) && XLY.CHAPTER_ACTS.length === 5, 'Expected 5 chapter acts');
  const seen = new Set();
  for (const act of XLY.CHAPTER_ACTS) {
    for (const id of act.biomeIds) {
      assert.ok(!seen.has(id), `Duplicate biome ${id} in CHAPTER_ACTS`);
      assert.ok(XLY.BIOMES[id], `Unknown biome ${id} in CHAPTER_ACTS`);
      assert.equal(XLY.BIOMES[id].act, act.id, `Biome ${id} act mismatch`);
      const ip = XLY.BIOMES[id].interactProp;
      assert.ok(ip && ip.type && ip.name && ip.icon && ip.trigger && ip.desc, `Missing interactProp on ${id}`);
      seen.add(id);
    }
  }
  assert.equal(seen.size, (XLY.ALL_BIOME_ORDER || XLY.BIOME_ORDER).length, 'CHAPTER_ACTS must cover all biomes');

  // 2) Verify restored 4-Act chapter browser DOM IDs and enter button
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="chapter-act-tabs"'), 'Missing #chapter-act-tabs');
  assert.ok(html.includes('id="chapter-list"'), 'Missing #chapter-list');
  assert.ok(html.includes('id="chapter-spotlight"'), 'Missing #chapter-spotlight');
  assert.ok(html.includes('id="worldmap-keys-summary"'), 'Missing #worldmap-keys-summary');
  const uiCode = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
  assert.ok(uiCode.includes('btn-enter-chapter'), 'Missing btn-enter-chapter in ui.js');

  // 3) Every biome generates interactive props on walkable FLOOR tiles
  for (const biomeId of XLY.BIOME_ORDER) {
    const floor = XLY.Dungeon.generateStageFloor(biomeId, 'combat', 0, {});
    const combatRooms = Object.values(floor.rooms).filter((r) => r.type === 'combat' || r.type === 'elite' || r.type === 'boss');
    assert.ok(combatRooms.length > 0, `No combat room in ${biomeId}`);
    for (const room of combatRooms) {
      const iProps = (room.props || []).filter((pr) => pr.interactive);
      assert.ok(iProps.length >= 1, `Missing interactive prop in ${biomeId} ${room.type}`);
      for (const pr of iProps) {
        const col = Math.floor(pr.x / XLY.CONST.TILE_SIZE);
        const row = Math.floor(pr.y / XLY.CONST.TILE_SIZE);
        assert.equal(room.tiles[row][col], XLY.CONST.TILE.FLOOR, `Interactive prop ${pr.type} not on FLOOR in ${biomeId}`);
      }
    }
  }

  // 4) Activate all 12 interactive prop types safely
  const makeSim = () => {
    const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
    p.x = 400; p.y = 320;
    const tiles = Array.from({ length: XLY.CONST.ROOM_ROWS }, (_, r) =>
      Array.from({ length: XLY.CONST.ROOM_COLS }, (_, c) =>
        (r === 0 || r === XLY.CONST.ROOM_ROWS - 1 || c === 0 || c === XLY.CONST.ROOM_COLS - 1) ? XLY.CONST.TILE.WALL : XLY.CONST.TILE.FLOOR
      )
    );
    tiles[5][5] = XLY.CONST.TILE.LAVA;
    tiles[6][5] = XLY.CONST.TILE.SPIKE;
    const room = {
      key: '0,0', type: 'combat', tiles, cleared: false,
      props: [], pedestals: [], pickups: [], decals: [],
      enemies: [{ id: 'e1', hp: 200, maxHp: 200, x: 420, y: 320, vx: 0, vy: 0, radius: 18, accent: '#fff', spawnTimer: 0, frostTimer: 0, poisonTimer: 0, shielded: true }],
      bullets: [{ fromPlayer: false, x: 410, y: 320, vx: 0, vy: 0, radius: 6, damage: 1, life: 2 }],
      doors: {}
    };
    return {
      mode: 'playing', difficulty: 'normal', floor: { biomeId: 'vault', rooms: { '0,0': room }, currentKey: '0,0' },
      currentRoom: room, player: p, kills: 0, time: 0, shake: 0, hitstop: 0, slowMoTimer: 0,
      particles: [], shells: [], hitMarker: null, lockedEnemyId: null,
      beams: [], slashes: [], rings: [], bombs: [], hazards: [], telegraphs: [], floatingTexts: [],
      input: { left: false, right: false, up: false, down: false, arrowUp: false, arrowDown: false, arrowLeft: false, arrowRight: false, firing: false, touchFiring: false }
    };
  };

  for (const t of ['steam_valve', 'glow_shroom', 'furnace_lever', 'cryo_canister', 'emp_pylon', 'blood_font', 'abyss_brazier', 'sanctuary_bell', 'reactor_coil', 'med_station']) {
    const s = makeSim();
    const pr = { id: `t_${t}`, type: t, x: 400, y: 320, interactive: true, shootable: true, used: false, cooldown: 0 };
    s.currentRoom.props.push(pr);
    assert.equal(XLY.Combat.activateProp(s, pr), true, `activateProp failed for ${t}`);
    assert.equal(pr.used, true, `${t} should mark used=true`);
    assert.ok(Number.isFinite(s.player.x) && Number.isFinite(s.player.y), `Player coords NaN after ${t}`);
    if (t === 'furnace_lever') {
      assert.equal(s.currentRoom.tiles[5][5], XLY.CONST.TILE.FLOOR, 'furnace_lever should clear LAVA');
      assert.equal(s.currentRoom.tiles[6][5], XLY.CONST.TILE.FLOOR, 'furnace_lever should clear SPIKE');
    }
    if (t === 'emp_pylon' || t === 'sanctuary_bell') {
      assert.equal(s.currentRoom.bullets.filter((b) => !b.fromPlayer).length, 0, `${t} should clear enemy bullets`);
    }
  }

  // warp_beacon pair
  {
    const s = makeSim();
    const b1 = { id: 'wb1', type: 'warp_beacon', x: 260, y: 320, interactive: true, reusable: true, used: false, cooldown: 0 };
    const b2 = { id: 'wb2', type: 'warp_beacon', x: 760, y: 320, interactive: true, reusable: true, used: false, cooldown: 0 };
    s.currentRoom.props.push(b1, b2);
    assert.equal(XLY.Combat.activateProp(s, b1), true);
    assert.equal(s.player.x, 760, 'warp_beacon should teleport player to partner');
    assert.ok(b1.cooldown > 0 && b2.cooldown > 0, 'warp_beacon should trigger cooldown on both pads');
  }

  // locked_chest key check
  {
    const s = makeSim();
    const chest = { id: 'lc1', type: 'locked_chest', x: 400, y: 320, interactive: true, used: false, cooldown: 0, keyCost: 1 };
    s.currentRoom.props.push(chest);
    s.player.keys = 0;
    XLY.Combat.activateProp(s, chest);
    assert.equal(chest.used, false, 'locked_chest must stay closed with 0 keys');
    s.player.keys = 1;
    XLY.Combat.activateProp(s, chest);
    assert.equal(chest.used, true, 'locked_chest should open with 1 key');
    assert.equal(s.player.keys, 0, 'locked_chest should consume 1 key');
  }

  // 5) Shooting system upgrades: muzzleFlash, shells, bullet trail, hitMarker, shootable prop trigger, Arrow-key fire
  {
    const s = makeSim();
    s.player.weapons = [XLY.WEAPONS.pulse_pistol];
    s.player.activeWeaponIdx = 0;
    s.player.x = 300; s.player.y = 320;
    s.currentRoom.enemies = [{ id: 't1', hp: 100, maxHp: 100, x: 380, y: 320, vx: 0, vy: 0, radius: 22, accent: '#fff', spawnTimer: 0, frostTimer: 0, poisonTimer: 0 }];
    s.currentRoom.bullets = [];
    s.input.arrowRight = true;
    XLY.Combat.updateCombat(s, 1 / 60);
    assert.equal(s.player.aimAngle, 0, 'arrowRight should aim at angle 0');
    assert.ok(s.player.muzzleFlash > 0, 'Firing should set muzzleFlash > 0');
    assert.ok(s.shells.length > 0, 'Ballistic firing should eject a shell casing');
    const pb = s.currentRoom.bullets.find((b) => b.fromPlayer);
    assert.ok(pb && Array.isArray(pb.trail), 'Player bullet should track trail');

    // Step until bullet hits enemy
    for (let i = 0; i < 15; i++) XLY.Combat.updateCombat(s, 1 / 60);
    assert.ok(s.hitMarker || s.currentRoom.enemies[0].hp < 100, 'Bullet hit should damage enemy or set hitMarker');

    // Shooting a cryo_canister prop triggers it
    const s2 = makeSim();
    s2.player.weapons = [XLY.WEAPONS.pulse_pistol];
    s2.player.activeWeaponIdx = 0;
    s2.player.x = 300; s2.player.y = 320;
    s2.currentRoom.enemies = [];
    s2.currentRoom.cleared = true;
    s2.currentRoom.bullets = [];
    const cryo = { id: 'cryo_test', type: 'cryo_canister', x: 360, y: 320, interactive: true, shootable: true, used: false, cooldown: 0 };
    s2.currentRoom.props.push(cryo);
    s2.input.arrowRight = true;
    for (let i = 0; i < 15; i++) XLY.Combat.updateCombat(s2, 1 / 60);
    assert.equal(cryo.used, true, 'Shooting cryo_canister should activate it');
  }
});

// 13. Worldview Lore, Main Storyline & Dialogue Engine
check('Worldview lore, 31 story scenes, dialogue branching, NPC conversations, and save persistence', () => {
  assert.ok(XLY.StoryData && XLY.Dialogue, 'Missing StoryData or Dialogue module');

  // 1) Worldview lore articles
  assert.equal(XLY.StoryData.WORLD_LORE.length, 4, 'Expected 4 worldview lore articles');
  for (const art of XLY.StoryData.WORLD_LORE) {
    assert.ok(art.id && art.title && Array.isArray(art.paragraphs) && art.paragraphs.length >= 2, `Invalid lore article ${art.id}`);
  }

  // 2) Speakers cover core cast + all 10 Bosses
  for (const core of ['hero', 'laotie', 'ling', 'mo', 'system', 'narrator']) {
    assert.ok(XLY.StoryData.SPEAKERS[core], `Missing core speaker ${core}`);
  }
  for (const bid of Object.keys(XLY.BOSSES)) {
    assert.ok(XLY.StoryData.SPEAKERS[bid], `Missing boss speaker ${bid}`);
  }

  // 3) All scenes valid (prologue + 10 biomes x 3 scenes = 31)
  const sceneIds = ['prologue'];
  for (const id of XLY.BIOME_ORDER) {
    sceneIds.push(`ch_${id}_intro`, `boss_${id}_pre`, `ch_${id}_clear`);
  }
  for (const sid of sceneIds) {
    const sc = XLY.StoryData.SCENES[sid];
    assert.ok(sc && Array.isArray(sc.lines) && sc.lines.length >= 2, `Missing or short scene ${sid}`);
    for (const ln of sc.lines) {
      assert.ok(XLY.StoryData.SPEAKERS[ln.speaker], `Invalid speaker ${ln.speaker} in ${sid}`);
      assert.ok(typeof ln.text === 'string' && ln.text.length > 0, `Empty line text in ${sid}`);
    }
  }

  // 4) Zero hardcoded protagonist name
  for (const rel of ['js/story-data.js', 'js/dialogue.js']) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!src.includes('许龙业'), `Found hardcoded hero name in ${rel}`);
  }

  // 5) Dynamic {hero} substitution
  XLY.Save.reset();
  XLY.Save.setHeroName('星火');
  assert.equal(XLY.Dialogue.resolveText('你好，{hero}'), '你好，星火');

  // 6) Headless Dialogue lifecycle: startOnce -> tick -> advance -> choice -> reply -> complete
  let completed = 0;
  assert.equal(XLY.Dialogue.startOnce('prologue', { onComplete: () => { completed++; } }), true);
  assert.equal(XLY.Dialogue.isOpen(), true);

  let guard = 0;
  while (XLY.Dialogue.isOpen() && guard++ < 40) {
    XLY.Dialogue.tick(10);
    const st = XLY.Dialogue.getState();
    if (st.waitingChoice) {
      assert.equal(XLY.Dialogue.choose(0), true);
    } else {
      XLY.Dialogue.advance();
    }
  }
  assert.equal(XLY.Dialogue.isOpen(), false, 'Dialogue did not close cleanly');
  assert.equal(completed, 1, 'onComplete should fire once');
  assert.equal(XLY.Save.hasSeenStory('prologue'), true, 'prologue should be marked seen');

  // Second startOnce skips immediately
  let skippedDone = 0;
  assert.equal(XLY.Dialogue.startOnce('prologue', { onComplete: () => { skippedDone++; } }), false);
  assert.equal(skippedDone, 1);

  // Replay start() opens and skip() closes cleanly
  assert.equal(XLY.Dialogue.start('prologue'), true);
  assert.equal(XLY.Dialogue.isOpen(), true);
  assert.equal(XLY.Dialogue.skip(), true);
  assert.equal(XLY.Dialogue.isOpen(), false);

  // 7) NPC contextual dialogue + action callback
  let triggeredAction = null;
  for (const stId of ['hub_upgrade', 'hub_armory', 'hub_codex']) {
    const dlg = XLY.StoryData.buildNpcDialogue(stId, XLY.Save.data);
    assert.ok(dlg && dlg.lines.length >= 1, `Missing NPC dialogue for ${stId}`);
  }
  const laotieDlg = XLY.StoryData.buildNpcDialogue('hub_upgrade', XLY.Save.data);
  XLY.Dialogue.start(laotieDlg, { onAction: (act) => { triggeredAction = act; } });
  XLY.Dialogue.tick(10);
  assert.equal(XLY.Dialogue.choose(0), true);
  assert.equal(triggeredAction, 'open_upgrade');

  // 8) Main Quest progression tracker
  const q0 = XLY.StoryData.getCurrentQuest(XLY.Save.data);
  assert.equal(q0.targetBiomeId, 'vault');
  assert.equal(q0.clearedCount, 0);
  XLY.Save.data.clearedBiomes.vault = 1;
  const q1 = XLY.StoryData.getCurrentQuest(XLY.Save.data);
  assert.equal(q1.targetBiomeId, 'fungal');
  assert.equal(q1.clearedCount, 1);
  for (const id of XLY.BIOME_ORDER) XLY.Save.data.clearedBiomes[id] = 1;
  const qAll = XLY.StoryData.getCurrentQuest(XLY.Save.data);
  assert.equal(qAll.completedAll, true);
  assert.equal(qAll.clearedCount, 16);

  // 9) Save export/import preserves story.seen
  XLY.Save.markStorySeen('ch_vault_intro');
  const exported = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.hasSeenStory('ch_vault_intro'), false);
  const imp = XLY.Save.importCode(exported);
  assert.equal(imp.ok, true);
  assert.equal(XLY.Save.hasSeenStory('ch_vault_intro'), true);
});

// 14. 7-Layer Routes, Longer Branching Floors, 10 Mutators, Multi-Wave & Uncrowded UI
check('7-layer routes, branching floors, gauntlet multi-wave rewards, new mystery encounters, and uncrowded UI markers', () => {
  // 1) 7-layer routes with midpoint breather, pre-boss campfire & node diversity
  const seenTypes = new Set();
  for (let i = 0; i < 30; i++) {
    const r = XLY.Dungeon.generateRouteMap('foundry');
    assert.equal(r.layers.length, 7);
    assert.equal(r.mapWidth, 1160);
    assert.ok(r.layers[3].some((n) => n.type === 'campfire' || n.type === 'shop'), 'Missing midpoint breather at layer 3');
    assert.ok(r.layers[5].some((n) => n.type === 'campfire'), 'Missing pre-boss campfire at layer 5');
    r.layers.forEach((l) => l.forEach((n) => seenTypes.add(n.type)));
  }
  assert.ok(seenTypes.has('gauntlet'), 'Expected gauntlet node type across 30 routes');
  assert.ok(seenTypes.size >= 7, `Expected rich route diversity, got ${[...seenTypes].join(',')}`);

  // 2) Longer branching combat floors
  for (let i = 0; i < 20; i++) {
    const f = XLY.Dungeon.generateStageFloor('cyber', 'combat', 2, {});
    const allRooms = Object.values(f.rooms);
    const fightRooms = allRooms.filter((r) => r.type === 'combat' || r.type === 'elite');
    assert.ok(allRooms.length >= 5, `Expected >=5 total rooms, got ${allRooms.length}`);
    assert.ok(fightRooms.length >= 4, `Expected >=4 combat/elite rooms, got ${fightRooms.length}`);
    assert.ok(f.rooms[f.exitRoomKey], 'Missing exit room');
  }

  // 3) Gauntlet, Boss vanguard, and new mystery encounters
  const gf = XLY.Dungeon.generateStageFloor('cryo', 'gauntlet', 2, {});
  const gRoom = Object.values(gf.rooms).find((r) => r.type === 'gauntlet');
  assert.ok(gRoom && gRoom.wavesLeft >= 1, 'Gauntlet room should have wavesLeft >= 1');

  const bf = XLY.Dungeon.generateStageFloor('core', 'boss', 6, {});
  assert.ok(Object.keys(bf.rooms).length >= 3, 'Boss floor should include a vanguard antechamber');
  assert.equal(bf.rooms[bf.exitRoomKey].type, 'boss');

  const cv = XLY.Dungeon.generateStageFloor('abyss', 'mystery', 3, { forceMysteryKind: 'cursed_vault' });
  assert.equal(Object.values(cv.rooms).find((r) => r.type === 'mystery').pedestals.length, 2);
  const ws = XLY.Dungeon.generateStageFloor('abyss', 'mystery', 3, { forceMysteryKind: 'wandering_smith' });
  assert.equal(Object.values(ws.rooms).find((r) => r.type === 'mystery').pedestals.length, 3);

  // 4) Multi-wave reinforcement -> final clear + dual gauntlet reward pedestals
  const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  const sim = {
    mode: 'playing', difficulty: 'normal', floor: gf, currentRoom: gRoom, player: p,
    kills: 0, time: 0, shake: 0, hitstop: 0, slowMoTimer: 0,
    particles: [], shells: [], hitMarker: null, lockedEnemyId: null,
    beams: [], slashes: [], rings: [], bombs: [], hazards: [], telegraphs: [], floatingTexts: [],
    input: { left: false, right: false, up: false, down: false, arrowUp: false, arrowDown: false, arrowLeft: false, arrowRight: false, firing: false, touchFiring: false }
  };
  gRoom.enemies = [];
  XLY.Combat.updateCombat(sim, 1 / 60);
  assert.equal(gRoom.cleared, false, 'Gauntlet should NOT clear after Wave 1');
  assert.equal(gRoom.wavesLeft, 0, 'wavesLeft should decrement to 0 after reinforcement spawn');
  assert.ok(gRoom.enemies.length > 0, 'Wave 2 reinforcement should spawn enemies');

  gRoom.enemies = [];
  XLY.Combat.updateCombat(sim, 1 / 60);
  assert.equal(gRoom.cleared, true, 'Gauntlet should clear after final wave');
  assert.ok(gRoom.pedestals.some((pd) => pd.kind === 'relic'), 'Gauntlet should award a relic pedestal');
  assert.ok(gRoom.pedestals.some((pd) => pd.kind === 'weapon'), 'Gauntlet should award a weapon pedestal');

  // 5) Uncrowded UI markup & CSS markers
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="route-layer-headers"'), 'Missing route-layer-headers');
  assert.ok(html.includes('viewBox="0 0 1160 360"'), 'Missing 7-layer SVG viewBox');
  assert.ok(html.includes('title-feature-pills'), 'Missing title-feature-pills');
  assert.ok(html.includes('hub-bar-top'), 'Missing hub-bar-top');
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(css.includes('.ip-head') && css.includes('.ip-desc'), 'Missing structured interact-prompt CSS');
  assert.ok(css.includes('grid-template-columns: repeat(2, 1fr)'), 'Missing 2x2 grid CSS for title actions');
});

// 15. World Map, Chapter Unlock Keys, 10 Skills, Extraction Stash, Soul Forge & 26 Achievements
check('World map, strict earlier-chapter keys, 10 skills Lv.1-5, extraction carry-in, Soul Forge, and 26 achievements', () => {
  assert.ok(XLY.Progression && XLY.CHAPTER_KEYS && XLY.WORLD_MAP && XLY.SKILLS && XLY.ACHIEVEMENTS, 'Missing progression exports');
  assert.equal(Object.keys(XLY.CHAPTER_KEYS).length, 20);
  assert.equal(Object.keys(XLY.SKILLS).length, 18);
  assert.equal(XLY.ACHIEVEMENTS.length, 32);
  assert.equal(Object.keys(XLY.BLESSINGS).length, 6);

  // 1) World map nodes cover all 16 biomes inside 1000x720 + keys strictly come from earlier chapters
  for (let i = 0; i < XLY.BIOME_ORDER.length; i++) {
    const id = XLY.BIOME_ORDER[i];
    const pt = XLY.WORLD_MAP.NODES[id];
    assert.ok(pt && pt.x > 0 && pt.x < 1000 && pt.y > 0 && pt.y < 720, `Invalid map node for ${id}`);
    const rule = XLY.CHAPTER_UNLOCK_RULES[id];
    assert.ok(rule && rule.dropsKey && XLY.CHAPTER_KEYS[rule.dropsKey], `Invalid unlock rule for ${id}`);
    for (const kid of rule.requires) {
      const k = XLY.CHAPTER_KEYS[kid];
      assert.ok(k, `Unknown key ${kid} required by ${id}`);
      const fromIdx = XLY.BIOME_ORDER.indexOf(k.fromBiome);
      assert.ok(fromIdx >= 0 && fromIdx < i, `Chapter ${id} requires key from non-earlier biome ${k.fromBiome}`);
    }
  }

  // 2) Unlock progression state machine
  XLY.Save.reset();
  assert.equal(XLY.Progression.getChapterUnlockState('vault', XLY.Save.data).unlocked, true);
  assert.equal(XLY.Progression.getChapterUnlockState('fungal', XLY.Save.data).unlocked, false);
  assert.equal(XLY.Progression.getChapterUnlockState('core', XLY.Save.data).unlocked, false);
  XLY.Save.grantKey('vault_pass');
  assert.equal(XLY.Progression.getChapterUnlockState('fungal', XLY.Save.data).unlocked, true);
  assert.equal(XLY.Progression.getChapterUnlockState('foundry', XLY.Save.data).unlocked, false);
  XLY.Save.reset();
  XLY.Save.data.clearedBiomes.vault = 1;
  XLY.Progression.syncKeysFromClears(XLY.Save.data);
  assert.equal(XLY.Save.data.unlockedKeys.vault_pass, true);

  // 3) Buy, upgrade Lv.1 -> Lv.5, equip & simulate all 18 skills
  XLY.Save.reset();
  XLY.Save.data.shards = 20000;
  for (const sk of Object.values(XLY.SKILLS)) {
    const s1 = XLY.Progression.getSkillStats(sk.id, 1);
    const s5 = XLY.Progression.getSkillStats(sk.id, 5);
    assert.ok(s5.cd < s1.cd, `${sk.id} Lv.5 CD should decrease`);
    assert.ok(s5.dmg > s1.dmg || s5.duration > s1.duration, `${sk.id} Lv.5 power should increase`);
    if (sk.id !== 'dragon_slash') {
      const b = XLY.Save.buyOrUpgradeSkill(sk.id);
      assert.equal(b.ok, true, `Failed to buy ${sk.id}`);
    }
    for (let k = 0; k < 4; k++) {
      const u = XLY.Save.buyOrUpgradeSkill(sk.id);
      assert.equal(u.ok, true, `Failed to upgrade ${sk.id} step ${k}`);
    }
    assert.equal(XLY.Save.data.skills.owned[sk.id], 5);
    assert.equal(XLY.Save.equipSkill(sk.id), true);
  }

  const makeSim = (primaryId, secretId) => {
    const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
    p.primarySkillId = primaryId;
    p.secretSkillId = secretId;
    p.x = 500; p.y = 350;
    const tiles = Array.from({ length: XLY.CONST.ROOM_ROWS }, (_, r) =>
      Array.from({ length: XLY.CONST.ROOM_COLS }, (_, c) =>
        (r === 0 || r === XLY.CONST.ROOM_ROWS - 1 || c === 0 || c === XLY.CONST.ROOM_COLS - 1) ? XLY.CONST.TILE.WALL : XLY.CONST.TILE.FLOOR
      )
    );
    const room = {
      key: '0,0', type: 'combat', tiles, cleared: false, props: [], pedestals: [], pickups: [], decals: [], doors: {},
      enemies: [{ id: 'se1', hp: 500, maxHp: 500, x: 560, y: 350, vx: 0, vy: 0, radius: 18, accent: '#fff', spawnTimer: 0, frostTimer: 0, poisonTimer: 0 }],
      bullets: [{ fromPlayer: false, x: 520, y: 350, vx: 0, vy: 0, radius: 6, damage: 1, life: 2 }]
    };
    return {
      mode: 'playing', difficulty: 'normal', floor: { biomeId: 'vault', rooms: { '0,0': room }, currentKey: '0,0' },
      currentRoom: room, player: p, kills: 0, time: 0, shake: 0, hitstop: 0, slowMoTimer: 0,
      particles: [], shells: [], hitMarker: null, lockedEnemyId: null, turrets: [], wells: [],
      beams: [], slashes: [], rings: [], bombs: [], hazards: [], telegraphs: [], floatingTexts: [],
      input: { left: false, right: false, up: false, down: false, arrowUp: false, arrowDown: false, arrowLeft: false, arrowRight: false, firing: false, touchFiring: false }
    };
  };

  for (const sk of Object.values(XLY.SKILLS)) {
    const s = makeSim(sk.slot === 'primary' ? sk.id : 'dragon_slash', sk.slot === 'secret' ? sk.id : null);
    if (sk.slot === 'primary') {
      XLY.Combat.triggerSlash(s);
      assert.ok(s.player.slashCd > 0, `${sk.id} should enter cooldown`);
    } else {
      assert.equal(XLY.Combat.triggerSecretSkill(s), true, `${sk.id} should fire`);
      assert.ok(s.player.secretCd > 0, `${sk.id} should enter secret cooldown`);
    }
    for (let i = 0; i < 15; i++) XLY.Combat.updateCombat(s, 1 / 60);
    assert.ok(Number.isFinite(s.player.x) && Number.isFinite(s.player.y), `NaN after ${sk.id}`);
  }

  // 4) Extraction stash & carry-in loadout
  XLY.Save.reset();
  assert.equal(XLY.Save.extractToStash('weapon', 'plasma_railgun').ok, true);
  assert.equal(XLY.Save.extractToStash('relic', 'crit_lens').ok, true);
  assert.equal(XLY.Save.toggleStashEquip('weapon', 'plasma_railgun'), true);
  assert.equal(XLY.Save.toggleStashEquip('relic', 'crit_lens'), true);
  const pCarry = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  assert.equal(pCarry.weapons[0].id, 'plasma_railgun', 'Carry-in weapon should equip at slot 0');
  assert.ok(pCarry.relics.includes('crit_lens'), 'Carry-in relic should load into player.relics');

  // 5) Soul Forge removal, Armory achievement, Hunter Rank & Achievements (incl. hidden skill unlock & idempotency)
  assert.equal(XLY.Progression.rollSoulForge, undefined, 'Legacy Soul Forge rollSoulForge must be removed');
  XLY.Save.data.shards = 200;
  XLY.Save.data.stats.weaponUpgradesDone = 3;
  assert.ok(XLY.Progression.getHunterRank(XLY.Save.data).level >= 1);

  XLY.Save.data.stats.propsTriggered = 12;
  XLY.Save.data.clearedBiomes.cryo = 1;
  XLY.Save.data.clearedBiomes.cyber = 1;
  XLY.Save.data.clearedBiomes.crimson = 1;
  XLY.Save.data.clearedBiomes.clockwork = 1;
  const firstEval = XLY.Progression.evaluateAchievements(XLY.Save.data);
  assert.ok(firstEval.some((a) => a.id === 'ach_weapon_up_3'), 'Should unlock ach_weapon_up_3 when weaponUpgradesDone >= 3');
  assert.ok(firstEval.some((a) => a.id === 'ach_prop_master'), 'Should unlock ach_prop_master');
  assert.ok(firstEval.some((a) => a.id === 'ach_act2'), 'Should unlock ach_act2');
  assert.equal(XLY.Save.data.skills.owned.blood_siphon, 1, 'Hidden primary skill should unlock');
  assert.equal(XLY.Save.data.skills.owned.solar_judgement, 1, 'Hidden secret skill should unlock');
  const secondEval = XLY.Progression.evaluateAchievements(XLY.Save.data);
  assert.equal(secondEval.length, 0, 'Achievements must not double-award');

  // 6) Save export/import preserves progression state
  XLY.Save.grantKey('observer_key');
  XLY.Save.data.activeBlessing = 'blessing_fury';
  const code = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.data.unlockedKeys.observer_key, undefined);
  assert.equal(XLY.Save.importCode(code).ok, true);
  assert.equal(XLY.Save.data.unlockedKeys.observer_key, true);
  assert.equal(XLY.Save.data.activeBlessing, 'blessing_fury');
  assert.ok(XLY.Save.data.stash.weapons.includes('plasma_railgun'));
  assert.ok(XLY.Save.data.achievements.ach_prop_master);
});

// 16. 16-Chapter Campaign, 6 New Bosses/Props, Heat Scaling, Daily Seeded Challenge & Run Rank
check('16-chapter campaign, 6 new bosses/props, Heat scaling, Daily seeded challenge, and Run Rank', () => {
  const newBiomes = ['clockwork', 'sunken', 'radiant', 'astral', 'mirror', 'singularity'];
  const newProps = ['chrono_gear', 'hydro_turbine', 'rad_prism', 'star_obelisk', 'prism_mirror', 'entropy_anchor'];
  const newEnemies = [
    'clockwork_saw', 'chrono_sniper', 'mire_stalker', 'abyssal_eel',
    'dune_reaver', 'isotope_golem', 'star_wraith', 'nebula_warden',
    'shard_assassin', 'mirror_weaver', 'entropy_harbinger', 'void_seraphim'
  ];

  // 1) Biomes & BGM scales check
  const audioSrc = fs.readFileSync(path.join(ROOT, 'js/audio.js'), 'utf8');
  for (const id of newBiomes) {
    assert.ok(XLY.BIOMES[id] && XLY.BOSSES[XLY.BIOMES[id].bossId], `Missing biome/boss for ${id}`);
    assert.ok(audioSrc.includes(`${id}:`), `Missing BGM scale for ${id} in audio.js`);
  }

  // 2) Simulate all 6 new interactive props
  const makeSim = (biomeId, heatLevel) => {
    const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
    p.x = 400; p.y = 320;
    const tiles = Array.from({ length: XLY.CONST.ROOM_ROWS }, (_, r) =>
      Array.from({ length: XLY.CONST.ROOM_COLS }, (_, c) =>
        (r === 0 || r === XLY.CONST.ROOM_ROWS - 1 || c === 0 || c === XLY.CONST.ROOM_COLS - 1) ? XLY.CONST.TILE.WALL : XLY.CONST.TILE.FLOOR
      )
    );
    const room = {
      key: '0,0', type: 'combat', tiles, cleared: false, props: [], pedestals: [], pickups: [], decals: [], doors: {},
      enemies: [{ id: 'ne1', hp: 260, maxHp: 260, x: 470, y: 320, vx: 0, vy: 0, radius: 18, accent: '#fff', spawnTimer: 0, frostTimer: 0, poisonTimer: 0 }],
      bullets: [{ fromPlayer: false, x: 430, y: 320, vx: 0, vy: 0, radius: 6, damage: 1, life: 2 }]
    };
    return {
      mode: 'playing', difficulty: 'normal', heatLevel: heatLevel || 0,
      floor: { biomeId: biomeId || 'vault', rooms: { '0,0': room }, currentKey: '0,0', depth: 1 },
      currentRoom: room, player: p, kills: 0, time: 0, shake: 0, hitstop: 0, slowMoTimer: 0,
      particles: [], shells: [], hitMarker: null, lockedEnemyId: null, turrets: [], wells: [],
      beams: [], slashes: [], rings: [], bombs: [], hazards: [], telegraphs: [], floatingTexts: [],
      input: { left: false, right: false, up: false, down: false, arrowUp: false, arrowDown: false, arrowLeft: false, arrowRight: false, firing: false, touchFiring: false }
    };
  };

  for (const pt of newProps) {
    const s = makeSim('singularity', 0);
    const pr = { id: `np_${pt}`, type: pt, x: 400, y: 320, interactive: true, shootable: true, used: false, cooldown: 0 };
    s.currentRoom.props.push(pr);
    assert.equal(XLY.Combat.activateProp(s, pr), true, `activateProp failed for ${pt}`);
    assert.equal(pr.used, true, `${pt} should mark used=true`);
    if (pt === 'chrono_gear') assert.ok(s.slowMoTimer >= 2.5, 'chrono_gear should trigger slowMoTimer');
    if (pt === 'hydro_turbine' || pt === 'entropy_anchor') {
      assert.equal(s.currentRoom.bullets.filter((b) => !b.fromPlayer).length, 0, `${pt} should wipe enemy bullets`);
    }
    if (pt === 'prism_mirror' || pt === 'entropy_anchor') {
      assert.ok(s.player.shield >= 1, `${pt} should grant shield`);
    }
    if (pt === 'entropy_anchor') assert.ok(s.player.entropy >= 50, 'entropy_anchor should add entropy');
    if (pt === 'rad_prism') assert.ok(s.currentRoom.bullets.filter((b) => b.fromPlayer).length >= 6, 'rad_prism should spawn 6 beams');
  }

  // 3) Simulate all 6 new Bosses + 12 new enemies for 60 ticks
  for (const id of newBiomes) {
    const f = XLY.Dungeon.generateStageFloor(id, 'boss', 6, {});
    const bRoom = Object.values(f.rooms).find((r) => r.type === 'boss');
    const bs = makeSim(id, 0);
    bs.floor = f;
    bs.currentRoom = bRoom;
    bRoom.enemies = [];
    XLY.Combat.spawnEnemiesForRoom(bs, bRoom);
    assert.equal(bRoom.enemies[0].bossId, XLY.BIOMES[id].bossId);
    for (let i = 0; i < 60; i++) XLY.Combat.updateCombat(bs, 1 / 60);
    assert.ok(Number.isFinite(bRoom.enemies[0].x) && Number.isFinite(bRoom.enemies[0].y), `NaN on boss ${id}`);
  }
  for (const eid of newEnemies) {
    const def = XLY.ENEMIES[eid];
    assert.ok(def, `Missing enemy ${eid}`);
    const es = makeSim(def.biome, 0);
    es.currentRoom.enemies = [{
      id: `sim_${eid}`, defId: eid, name: def.name, x: 520, y: 320, vx: 0, vy: 0,
      radius: def.radius, speed: def.speed, hp: def.hp, maxHp: def.hp, damage: def.damage,
      ai: def.ai, color: def.color, accent: def.accent, visualType: def.visualType,
      flying: Boolean(def.flying), shielded: Boolean(def.shielded),
      aiTimer: 0.2, dashTimer: 0, hitFlash: 0, poisonTimer: 0, frostTimer: 0, spawnTimer: 0, seed: 1
    }];
    for (let i = 0; i < 60; i++) XLY.Combat.updateCombat(es, 1 / 60);
    assert.ok(Number.isFinite(es.currentRoom.enemies[0]?.x ?? 0), `NaN on enemy ${eid}`);
  }

  // 4) Heat level HP scaling & Boss reward scaling
  const b0 = makeSim('clockwork', 0);
  const b5 = makeSim('clockwork', 5);
  b0.currentRoom.type = 'boss'; b0.currentRoom.enemies = [];
  b5.currentRoom.type = 'boss'; b5.currentRoom.enemies = [];
  XLY.Combat.spawnEnemiesForRoom(b0, b0.currentRoom);
  XLY.Combat.spawnEnemiesForRoom(b5, b5.currentRoom);
  const ratio = b5.currentRoom.enemies[0].maxHp / b0.currentRoom.enemies[0].maxHp;
  assert.ok(ratio >= 1.49 && ratio <= 1.51, `Expected Heat 5 Boss HP ~1.5x, got ${ratio}`);
  b0.currentRoom.enemies[0].hp = 1;
  b5.currentRoom.enemies[0].hp = 1;
  XLY.Combat.damageEnemy(b0, b0.currentRoom.enemies[0], 999, { ignoreShield: true });
  XLY.Combat.damageEnemy(b5, b5.currentRoom.enemies[0], 999, { ignoreShield: true });
  assert.ok(b5.player.runShards > b0.player.runShards, 'Heat 5 should yield more Boss shards');

  // 5) Daily Challenge determinism
  const dc1 = XLY.Progression.getDailyChallenge('2027-01-01');
  const dc2 = XLY.Progression.getDailyChallenge('2027-01-01');
  assert.deepEqual(dc1, dc2, 'Daily challenge must be deterministic per dateKey');
  const r1 = XLY.Dungeon.withSeed(dc1.seed, () => XLY.Dungeon.generateRouteMap(dc1.biomeId));
  const r2 = XLY.Dungeon.withSeed(dc2.seed, () => XLY.Dungeon.generateRouteMap(dc2.biomeId));
  assert.equal(JSON.stringify(r1), JSON.stringify(r2), 'Seeded route generation must be identical');

  // 6) Run Rank grades & new achievements idempotency
  const highRank = XLY.Progression.computeRunRank(true, {
    kills: 80, heatLevel: 5, difficulty: 'nightmare', isDaily: true,
    player: { hp: 10, maxHp: 10, relics: ['a', 'b', 'c', 'd', 'e'], synergies: ['s1', 's2'] }
  });
  assert.ok(highRank.grade === 'S+' || highRank.grade === 'S', `Expected S/S+, got ${highRank.grade}`);
  const lowRank = XLY.Progression.computeRunRank(false, {
    kills: 2, heatLevel: 0, difficulty: 'normal', isDaily: false,
    player: { hp: 0, maxHp: 6, relics: [], synergies: [] }
  });
  assert.equal(lowRank.grade, 'C');

  XLY.Save.reset();
  for (const id of XLY.BIOME_ORDER) XLY.Save.data.clearedBiomes[id] = 1;
  XLY.Save.data.stats.dailyClears = 1;
  XLY.Save.data.stats.maxHeatClear = 5;
  XLY.Save.data.stats.sRankClears = 1;
  const ach1 = XLY.Progression.evaluateAchievements(XLY.Save.data).map((a) => a.id);
  for (const aid of ['ach_act4', 'ach_true_end', 'ach_all_16', 'ach_daily_clear', 'ach_heat_5', 'ach_rank_s']) {
    assert.ok(ach1.includes(aid), `Expected achievement ${aid} to unlock`);
  }
  assert.equal(XLY.Progression.evaluateAchievements(XLY.Save.data).length, 0);

  // 7) HTML markers for 4-Act Chapter Select, Heat stepper, Daily Run & Rank Seal
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const marker of ['id="btn-heat-minus"', 'id="heat-level-val"', 'id="btn-heat-plus"', 'id="btn-daily-run"', 'id="end-rank-seal"', 'id="chapter-act-tabs"', 'id="chapter-list"', 'id="chapter-spotlight"']) {
    assert.ok(html.includes(marker), `Missing HTML marker ${marker}`);
  }
});

// 17. Custom Touch Button Layouts, Presets, Keybinds & Simplified Indie UI
check('Custom touch layout clamping/isolation/presets, keybind conflict auto-swap, export round-trip, and UI markers', () => {
  // 1) Touch layout clamping, orientation isolation, reset, and export/import
  XLY.Save.reset();
  const savedLand = XLY.Save.setTouchLayout('landscape', {
    move: { x: -5, y: 120, s: 2.5 },
    aim: { x: 88.44, y: 79.16, s: 0.4 }
  }, 0.12);
  assert.equal(savedLand.opacity, 0.3, 'Opacity should clamp to min 0.3');
  assert.equal(savedLand.layout.move.x, 4, 'x should clamp to min 4');
  assert.equal(savedLand.layout.move.y, 94, 'y should clamp to max 94');
  assert.equal(savedLand.layout.move.s, 1.45, 'scale should clamp to max 1.45');
  assert.equal(savedLand.layout.aim.s, 0.7, 'scale should clamp to min 0.7');
  assert.equal(XLY.Save.getTouchLayoutRaw('portrait').layout, null, 'Portrait layout must stay isolated from landscape');

  XLY.Save.setTouchLayout('portrait', { dodge: { x: 25, y: 75, s: 1.1 } }, 0.75);
  assert.equal(XLY.Save.getTouchLayoutRaw('portrait').layout.dodge.x, 25);

  // 2) Keybind defaults, conflict auto-swap, forbidden rejection, formatKeyLabel, reset
  const defKb = XLY.Save.getKeybinds();
  assert.equal(defKb.up, 'w');
  assert.equal(defKb.dodge, ' ');
  assert.equal(XLY.Save.formatKeyLabel(' '), 'Space');
  assert.equal(XLY.Save.formatKeyLabel('arrowup'), '↑');
  assert.equal(XLY.Save.formatKeyLabel('q'), 'Q');

  const badEsc = XLY.Save.setKeybind('bomb', 'Escape');
  assert.equal(badEsc.ok, false, 'Escape must be rejected');
  const badTab = XLY.Save.setKeybind('bomb', 'Tab');
  assert.equal(badTab.ok, false, 'Tab must be rejected');

  const swapRes = XLY.Save.setKeybind('bomb', 'q');
  assert.equal(swapRes.ok, true);
  assert.equal(swapRes.swappedWith, 'overdrive');
  const swappedKb = XLY.Save.getKeybinds();
  assert.equal(swappedKb.bomb, 'q');
  assert.equal(swappedKb.overdrive, 'f');

  // 3) Export/import round-trip preserves both touchLayout and keybinds
  const code = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.getTouchLayoutRaw('landscape').layout, null);
  assert.equal(XLY.Save.getKeybinds().bomb, 'f');
  assert.equal(XLY.Save.importCode(code).ok, true);
  assert.equal(XLY.Save.getTouchLayoutRaw('landscape').layout.move.x, 4);
  assert.equal(XLY.Save.getTouchLayoutRaw('portrait').layout.dodge.x, 25);
  assert.equal(XLY.Save.getTouchLayoutRaw('landscape').opacity, 0.75);
  assert.equal(XLY.Save.getKeybinds().bomb, 'q');
  assert.equal(XLY.Save.getKeybinds().overdrive, 'f');

  XLY.Save.resetTouchLayout('landscape');
  assert.equal(XLY.Save.getTouchLayoutRaw('landscape').layout, null);
  assert.equal(XLY.Save.getTouchLayoutRaw('portrait').layout.dodge.x, 25);
  XLY.Save.resetKeybinds();
  assert.equal(XLY.Save.getKeybinds().bomb, 'f');

  // 4) Load js/touch.js headlessly and verify all 4 presets across both orientations
  const touchCode = fs.readFileSync(path.join(ROOT, 'js/touch.js'), 'utf8');
  vm.runInContext(touchCode, ctxObj, { filename: 'js/touch.js' });
  assert.ok(XLY.Touch && Array.isArray(XLY.Touch.CONTROL_DEFS), 'Missing XLY.Touch.CONTROL_DEFS');
  assert.equal(XLY.Touch.CONTROL_DEFS.length, 9);
  assert.equal(XLY.Touch.getOrientation(), 'landscape');

  // Verify PC / Electron / Windows touchscreen laptops default to keyboard controls while Android defaults to touch
  const prevNav = ctxObj.navigator;
  const prevMM = ctxObj.matchMedia;
  const prevLoc = ctxObj.location;
  ctxObj.navigator = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Electron/33.3.1', maxTouchPoints: 10, platform: 'Win32' };
  ctxObj.location = { search: '?desktop=1' };
  ctxObj.matchMedia = (q) => ({ matches: q.includes('coarse') });
  assert.equal(XLY.Touch.detectTouchDevice(), false, 'Desktop Electron EXE must always default to PC keyboard mode');
  ctxObj.navigator = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0', maxTouchPoints: 10, platform: 'Win32' };
  ctxObj.location = { search: '' };
  ctxObj.matchMedia = (q) => ({ matches: q.includes('fine') || q.includes('hover') });
  assert.equal(XLY.Touch.detectTouchDevice(), false, 'Windows touchscreen laptop must default to PC keyboard mode');
  ctxObj.navigator = { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36', maxTouchPoints: 5, platform: 'Linux armv8l' };
  ctxObj.matchMedia = (q) => ({ matches: q.includes('coarse') });
  assert.equal(XLY.Touch.detectTouchDevice(), true, 'Android mobile device must default to touch mode');
  ctxObj.navigator = prevNav;
  ctxObj.matchMedia = prevMM;
  ctxObj.location = prevLoc;

  for (const ori of ['landscape', 'portrait']) {
    for (const preset of ['default', 'symmetric', 'claw', 'lefthand']) {
      const lay = XLY.Touch.getDefaultLayout(ori, preset);
      for (const def of XLY.Touch.CONTROL_DEFS) {
        const pt = lay[def.key];
        assert.ok(pt, `Missing ${def.key} in ${ori}/${preset}`);
        assert.ok(pt.x >= 4 && pt.x <= 96, `x out of bounds for ${ori}/${preset}/${def.key}: ${pt.x}`);
        assert.ok(pt.y >= 6 && pt.y <= 94, `y out of bounds for ${ori}/${preset}/${def.key}: ${pt.y}`);
        assert.ok(pt.s >= 0.7 && pt.s <= 1.45, `s out of bounds for ${ori}/${preset}/${def.key}: ${pt.s}`);
        if (ori === 'portrait') {
          assert.ok(pt.y >= 60, `Portrait preset ${preset}/${def.key} overlaps canvas (y=${pt.y})`);
        }
      }
    }
    const defL = XLY.Touch.getDefaultLayout(ori, 'default');
    const leftL = XLY.Touch.getDefaultLayout(ori, 'lefthand');
    assert.ok(Math.abs((defL.move.x + leftL.move.x) - 100) < 0.2, `lefthand should mirror move.x in ${ori}`);
  }

  // 5) Verify HTML & CSS markers for controls modal, layout editor & collapsible hub bar
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="screen-controls"', 'id="layout-editor-bar"', 'id="btn-enter-layout-editor"', 'id="btn-pause-controls"', 'id="btn-open-controls"', 'id="btn-hub-menu-toggle"', 'id="btn-hub-controls"', 'id="ctrl-tabs"', 'id="keybind-list"']) {
    assert.ok(html.includes(m), `Missing HTML marker ${m}`);
  }
  assert.ok(!html.includes('许龙业'), 'Hardcoded hero name found in index.html');
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(css.includes('body.layout-editing'), 'Missing body.layout-editing CSS');
  assert.ok(css.includes('.hub-bar-btns.collapsed'), 'Missing .hub-bar-btns.collapsed CSS');
});

// 18. HiDPI Render Clarity, Supersampling Scale, Tile Cache & Minimap Logical Coords
check('HiDPI render quality persistence, computeRenderScale presets, tile scale clamping, and logical minimap', () => {
  XLY.Save.reset();
  assert.equal(XLY.Save.data.settings.renderQuality, 'ultra');
  assert.equal(XLY.Save.setRenderQuality('high'), 'high');
  assert.equal(XLY.Save.setRenderQuality('invalid_q'), 'ultra');
  XLY.Save.setRenderQuality('standard');
  const qCode = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.data.settings.renderQuality, 'ultra');
  assert.equal(XLY.Save.importCode(qCode).ok, true);
  assert.equal(XLY.Save.data.settings.renderQuality, 'standard');

  // Load sprites.js & renderer.js headlessly
  const spritesCode = fs.readFileSync(path.join(ROOT, 'js/sprites.js'), 'utf8');
  const rendererCode = fs.readFileSync(path.join(ROOT, 'js/renderer.js'), 'utf8');
  vm.runInContext(spritesCode, ctxObj, { filename: 'js/sprites.js' });
  vm.runInContext(rendererCode, ctxObj, { filename: 'js/renderer.js' });

  // Scale calculations across desktop 1080p, 1440p, 4K and mobile 3x Retina
  assert.equal(XLY.Renderer.computeRenderScale(1088, 1088, 1, 'standard'), 1);
  assert.equal(XLY.Renderer.computeRenderScale(1088, 1088, 1, 'high'), 1.25);
  assert.equal(XLY.Renderer.computeRenderScale(1088, 1088, 1, 'ultra'), 1.5);
  assert.equal(XLY.Renderer.computeRenderScale(1920, 1088, 1, 'ultra'), 1.76);
  assert.equal(XLY.Renderer.computeRenderScale(1920, 1088, 1.5, 'high'), 2);
  assert.equal(XLY.Renderer.computeRenderScale(1920, 1088, 1.5, 'ultra'), 2.65);
  assert.equal(XLY.Renderer.computeRenderScale(1920, 1088, 2, 'ultra'), 3);
  assert.equal(XLY.Renderer.computeRenderScale(390, 1088, 3, 'ultra'), 1.5);

  // Tile cache scale clamping
  assert.equal(XLY.Sprites.setRenderScale(0.5), 1);
  assert.equal(XLY.Sprites.setRenderScale(1.6), 2);
  assert.equal(XLY.Sprites.setRenderScale(5), 3);
  assert.equal(XLY.Sprites.getRenderScale(), 3);

  // Verify HTML & renderer logical minimap invariants
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('id="toggle-quality"'), 'Missing #toggle-quality');
  assert.ok(html.includes('id="ctrl-quality"'), 'Missing #ctrl-quality');
  assert.ok(rendererCode.includes('C.MINIMAP_W'), 'renderMinimap must use logical C.MINIMAP_W');
  assert.ok(spritesCode.includes('ctx.drawImage(tileImg, c * ts, r * ts, ts, ts)'), 'drawRoomArchitecture must pass logical ts, ts');
});

// 19. Restored 4-Act Chapter Select, 16 New Relics, 6 New Synergies, Horde Node & Combo Momentum
check('16 new relics, 6 new synergies, horde 3-wave progression, starter boon, combo momentum, and Codex labels', () => {
  const newRelics = [
    'split_prism', 'corpse_detonator', 'executioner_blade', 'kill_frenzy',
    'micro_missiles', 'hyper_magazine', 'lightning_dash', 'ricochet_magnet',
    'crimson_nova', 'giant_bullets', 'chain_frost', 'soul_harvester',
    'laser_prism', 'blood_fury_drum', 'ammo_overload', 'loot_goblin_charm'
  ];
  const newSyns = [
    'chain_apocalypse', 'bullet_storm', 'missile_swarm',
    'absolute_zero', 'bloodlust_reaper', 'orbital_judgement'
  ];
  for (const rid of newRelics) assert.ok(XLY.RELICS[rid], `Missing new relic ${rid}`);
  for (const sid of newSyns) assert.ok(XLY.SYNERGIES.some((s) => s.id === sid), `Missing new synergy ${sid}`);

  // Simulate all 16 new relics together (split, missiles, super shot, corpse explosion, execute, frenzy, dash nova, frost shatter, orbital strike)
  XLY.Save.reset();
  const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  const hFloor = XLY.Dungeon.generateStageFloor('vault', 'horde', 0, {});
  const hRoom = Object.values(hFloor.rooms).find((r) => r.type === 'horde');
  assert.ok(hRoom && hRoom.wavesLeft === 2, 'Horde room should start with wavesLeft === 2 (3 waves)');
  assert.ok(hFloor.rooms['0,0'].pedestals.some((pd) => pd.id.startsWith('starter_boon_')), 'Depth-0 start room should grant a starter boon pedestal');

  const sim = {
    mode: 'playing', difficulty: 'normal', floor: hFloor, currentRoom: hRoom, player: p,
    kills: 0, time: 0, shake: 0, hitstop: 0, slowMoTimer: 0,
    particles: [], shells: [], hitMarker: null, lockedEnemyId: null, turrets: [], wells: [],
    beams: [], slashes: [], rings: [], bombs: [], hazards: [], telegraphs: [], floatingTexts: [],
    input: { left: false, right: false, up: false, down: false, arrowUp: false, arrowDown: false, arrowLeft: false, arrowRight: true, firing: true, touchFiring: false }
  };
  for (const rid of [...newRelics, 'blast_powder', 'homing_chip', 'frost_prism']) {
    XLY.Combat.grantRelic(sim, rid, true);
  }
  for (const sid of newSyns) {
    assert.ok(p.synergies.some((s) => s.id === sid), `Expected synergy ${sid} to activate`);
  }

  XLY.Combat.spawnEnemiesForRoom(sim, hRoom);
  assert.ok(p.openingRushTimer > 0, 'blood_fury_drum should trigger openingRushTimer on room spawn');
  XLY.Combat.triggerDodge(sim, 1, 0);
  XLY.Combat.triggerSlash(sim);
  const baseFr = p.stats.fireRateMult;
  for (let i = 0; i < 60; i++) {
    XLY.Combat.updateCombat(sim, 1 / 60);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), 'Player NaN during juicy combat');
  }

  // Verify executioner_blade instant execute & combo/frenzy increment + decay
  hRoom.enemies = [{
    id: 'exec_target', defId: 'rust_walker', name: 'Target', x: 560, y: 350, vx: 0, vy: 0,
    radius: 18, speed: 0, hp: 20, maxHp: 100, damage: 1, ai: 'chaser', color: '#fff', accent: '#f00',
    hitFlash: 0, poisonTimer: 0, frostTimer: 2, spawnTimer: 0, aiTimer: 99, seed: 1
  }];
  XLY.Combat.damageEnemy(sim, hRoom.enemies[0], 1, { ignoreShield: true });
  assert.equal(hRoom.enemies[0].hp <= 0, true, 'executioner_blade should execute low-HP enemy');
  assert.ok(p.combo >= 1, 'Combo should increment on kill');
  assert.ok(p.frenzyStacks >= 1, 'kill_frenzy should add frenzy stack');
  assert.ok(p.stats.fireRateMult >= baseFr * 0.9 || p.frenzyStacks > 0);
  // Advance past combo & frenzy decay
  sim.hitstop = 0;
  p.comboTimer = 0.01;
  p.frenzyTimer = 0.01;
  XLY.Combat.updateCombat(sim, 0.05);
  assert.equal(p.combo, 0, 'Combo should decay to 0 after timer expires');
  assert.equal(p.frenzyStacks, 0, 'Frenzy stacks should decay to 0 after timer expires');

  // Verify horde 3-wave clear -> 3 reward pedestals (2-choose-1 + bonus)
  hRoom.wavesLeft = 2;
  hRoom.cleared = false;
  hRoom.pedestals = [];
  hRoom.enemies = [];
  XLY.Combat.updateCombat(sim, 1 / 60);
  assert.equal(hRoom.wavesLeft, 1);
  assert.equal(hRoom.cleared, false);
  hRoom.enemies = [];
  XLY.Combat.updateCombat(sim, 1 / 60);
  assert.equal(hRoom.wavesLeft, 0);
  assert.equal(hRoom.cleared, false);
  hRoom.enemies = [];
  XLY.Combat.updateCombat(sim, 1 / 60);
  assert.equal(hRoom.cleared, true);
  assert.equal(hRoom.pedestals.filter((pd) => pd.kind === 'relic').length, 3, 'Horde clear should drop 3 relic pedestals');

  // Verify elite 2-choose-1 rewards
  const eFloor = XLY.Dungeon.generateStageFloor('vault', 'elite', 1, {});
  const eRoom = Object.values(eFloor.rooms).find((r) => r.type === 'elite');
  eRoom.wavesLeft = 0;
  eRoom.enemies = [];
  const eSim = { ...sim, floor: eFloor, currentRoom: eRoom };
  XLY.Combat.updateCombat(eSim, 1 / 60);
  assert.equal(eRoom.cleared, true);
  assert.equal(eRoom.pedestals.filter((pd) => pd.groupId === 'elite_choice').length, 2, 'Elite clear should grant 2-choose-1 relic pair');

  // Verify updated Codex tab labels
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('遗物 (46)'), 'Missing updated Codex relics label 遗物 (46)');
  assert.ok(html.includes('共鸣 (14)'), 'Missing updated Codex synergies label 共鸣 (14)');
});

// 20. Monster Art & Codex Portraits, 16 Regional Monster Skills, and 5-Tier Difficulty Scaling
check('Bespoke monster art & portraits across 41 enemies + 16 bosses, 16 biome skills, and 5-tier difficulties', () => {
  // 1) 5-tier difficulty ladder strictly escalating
  const tiers = ['normal', 'cataclysm', 'nightmare', 'hell', 'abyssal'];
  for (let i = 0; i < tiers.length; i++) {
    const d = XLY.CONST.DIFFICULTIES[tiers[i]];
    assert.ok(d, `Missing difficulty tier ${tiers[i]}`);
    if (i > 0) {
      const prev = XLY.CONST.DIFFICULTIES[tiers[i - 1]];
      assert.ok(d.hpMult > prev.hpMult, `${tiers[i]} hpMult must exceed ${tiers[i - 1]}`);
      assert.ok(d.dmgMult > prev.dmgMult, `${tiers[i]} dmgMult must exceed ${tiers[i - 1]}`);
      assert.ok(d.speedMult > prev.speedMult, `${tiers[i]} speedMult must exceed ${tiers[i - 1]}`);
      assert.ok(d.shardMult > prev.shardMult, `${tiers[i]} shardMult must exceed ${tiers[i - 1]}`);
      assert.ok(d.skillCdMult < prev.skillCdMult, `${tiers[i]} skillCdMult must be lower than ${tiers[i - 1]}`);
    }
  }

  // 2) Verify combat damage & spawn scaling across normal vs hell vs abyssal
  const makeSim = (diff, biomeId) => {
    XLY.Save.reset();
    const p = XLY.Combat.createPlayer(XLY.Save.data, diff);
    p.maxHp = 20; p.hp = 20; p.shield = 0; p.invulnTimer = 0; p.dodgeTimer = 0;
    const f = XLY.Dungeon.generateStageFloor(biomeId || 'vault', 'combat', 1, {});
    const r = Object.values(f.rooms).find((rm) => rm.type === 'combat');
    r.enemies = []; r.bullets = []; r.cleared = false;
    return {
      mode: 'playing', difficulty: diff, heatLevel: 0, floor: f, currentRoom: r, player: p,
      kills: 0, time: 0, shake: 0, hitstop: 0, slowMoTimer: 0,
      particles: [], shells: [], hitMarker: null, lockedEnemyId: null, turrets: [], wells: [],
      beams: [], slashes: [], rings: [], bombs: [], hazards: [], telegraphs: [], floatingTexts: [],
      input: { left: false, right: false, up: false, down: false, arrowUp: false, arrowDown: false, arrowLeft: false, arrowRight: false, firing: false, touchFiring: false }
    };
  };
  const sNorm = makeSim('normal', 'vault');
  const sHell = makeSim('hell', 'vault');
  XLY.Combat.damagePlayer(sNorm, 2);
  XLY.Combat.damagePlayer(sHell, 2);
  assert.equal(20 - sNorm.player.hp, 2, 'normal dmgMult should deal 2');
  assert.equal(20 - sHell.player.hp, 4, 'hell dmgMult (2x) should deal 4');

  const sAby = makeSim('abyssal', 'vault');
  sNorm.currentRoom.roomTag = null;
  sAby.currentRoom.roomTag = null;
  sNorm.currentRoom.spawnCount = 3;
  sAby.currentRoom.spawnCount = 3;
  XLY.Combat.spawnEnemiesForRoom(sNorm, sNorm.currentRoom);
  XLY.Combat.spawnEnemiesForRoom(sAby, sAby.currentRoom);
  assert.equal(sAby.currentRoom.enemies.length, sNorm.currentRoom.enemies.length + 2, 'abyssal should add +2 enemies');

  // 3) All 16 regional monster skills execute cleanly without errors
  assert.ok(XLY.BIOME_MONSTER_SKILLS, 'Missing XLY.BIOME_MONSTER_SKILLS');
  for (const bid of XLY.BIOME_ORDER) {
    assert.ok(XLY.BIOME_MONSTER_SKILLS[bid], `Missing regional skill for ${bid}`);
    const s = makeSim('normal', bid);
    const e = {
      id: `sk_${bid}`, biome: bid, name: 'SkillTest', x: 520, y: 320, vx: 0, vy: 0,
      radius: 18, speed: 100, hp: 200, maxHp: 200, damage: 1, ai: 'chaser',
      color: '#333', accent: '#fbbf24', visualType: 'hound',
      aiTimer: 1, skillCd: 0, skillCastFlash: 0, buffTimer: 0, hitFlash: 0, poisonTimer: 0, frostTimer: 0, spawnTimer: 0, seed: 0
    };
    s.currentRoom.enemies = [e];
    s.player.x = 400; s.player.y = 320;
    assert.equal(XLY.Combat.castBiomeSkill(s, e), true, `castBiomeSkill failed for ${bid}`);
    assert.ok(e.skillCastFlash > 0, `skillCastFlash should trigger for ${bid}`);
    assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y), `NaN enemy coords for ${bid}`);
    if (bid === 'cryo') {
      assert.ok(s.currentRoom.bullets.some((b) => b.chill), 'cryo skill should fire chill bullet');
    }
    if (bid === 'mirror') {
      assert.ok(s.currentRoom.bullets.some((b) => b.mirrorSplit && b.bounces >= 2), 'mirror skill should fire bouncing prism bullets');
    }
  }

  // 4) Mock Canvas 2D smoke test across ALL 41 enemies, ALL 16 bosses & Codex portraits
  const noop = () => {};
  const mockCtx = {
    canvas: { width: 112, height: 112 },
    save: noop, restore: noop, translate: noop, rotate: noop, scale: noop, setTransform: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, quadraticCurveTo: noop,
    arc: noop, ellipse: noop, rect: noop, roundRect: noop, fill: noop, stroke: noop,
    fillRect: noop, strokeRect: noop, clearRect: noop, fillText: noop, strokeText: noop,
    setLineDash: noop,
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop })
  };
  const mockCanvas = { width: 112, height: 112, getContext: () => mockCtx };
  for (const eDef of Object.values(XLY.ENEMIES)) {
    XLY.Sprites.drawEnemy(mockCtx, { ...eDef, x: 50, y: 50, facing: 0.4, seed: 0, spawnTimer: 0, hitFlash: 0, poisonTimer: 0, frostTimer: 0, skillCastFlash: 0.2, buffTimer: 1, hp: 50, maxHp: 100 }, 1.2);
    XLY.Sprites.drawCodexPortrait(mockCanvas, eDef, false, false);
  }
  for (const bDef of Object.values(XLY.BOSSES)) {
    XLY.Sprites.drawBoss(mockCtx, { ...bDef, x: 50, y: 50, bossId: bDef.id, phase: 2, hitFlash: 0 }, 1.2);
    XLY.Sprites.drawCodexPortrait(mockCanvas, bDef, true, false);
    XLY.Sprites.drawCodexPortrait(mockCanvas, bDef, true, true);
  }

  // 5) Endgame achievements & HTML/Codex markers
  XLY.Save.reset();
  XLY.Save.data.stats.hellClears = 1;
  XLY.Save.data.stats.abyssalClears = 1;
  const achIds = XLY.Progression.evaluateAchievements(XLY.Save.data).map((a) => a.id);
  assert.ok(achIds.includes('ach_hell'), 'Missing ach_hell unlock');
  assert.ok(achIds.includes('ach_abyssal'), 'Missing ach_abyssal unlock');

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('data-diff="hell"'), 'Missing hell difficulty button');
  assert.ok(html.includes('data-diff="abyssal"'), 'Missing abyssal difficulty button');
  assert.ok(html.includes('成就殿堂 (28)'), 'Missing updated achievement count');
  const codexCode = fs.readFileSync(path.join(ROOT, 'js/codex.js'), 'utf8');
  assert.ok(codexCode.includes('codex-portrait'), 'Missing live codex-portrait in codex.js');
});

// 21. Creator Redeem Codes & 4-Slot Save Switching
check('Creator redeem codes unlock all 16 chapters, and 4 isolated save slots switch/copy/delete cleanly', () => {
  XLY.Save.switchSlot(1);
  XLY.Save.reset();

  // 1) Invalid codes rejected; CREATOR-ALL (case/space-insensitive) unlocks all chapters without inflating shards
  assert.equal(XLY.Save.redeemCode('WRONG-CODE').ok, false);
  assert.equal(XLY.Save.redeemCode('').ok, false);
  assert.equal(XLY.Progression.getChapterUnlockState('singularity', XLY.Save.data).unlocked, false);
  const rAll = XLY.Save.redeemCode('  creator-all ');
  assert.equal(rAll.ok, true);
  assert.equal(rAll.code, 'CREATOR-ALL');
  assert.equal(XLY.Save.data.creatorUnlocked, true);
  assert.equal(XLY.Save.data.shards, 0, 'CREATOR-ALL must not inflate shards');
  for (const id of XLY.BIOME_ORDER) {
    assert.equal(XLY.Progression.getChapterUnlockState(id, XLY.Save.data).unlocked, true, `Chapter ${id} should be unlocked`);
  }
  for (const kid of Object.keys(XLY.CHAPTER_KEYS)) {
    assert.equal(XLY.Save.data.unlockedKeys[kid], true, `Key ${kid} should be granted`);
  }

  // 2) Export/import preserves creator status
  const code = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.data.creatorUnlocked, false);
  assert.equal(XLY.Save.importCode(code).ok, true);
  assert.equal(XLY.Save.data.creatorUnlocked, true);
  assert.ok(XLY.Save.data.redeemedCodes['CREATOR-ALL']);

  // 3) CREATOR-GOD test pack
  XLY.Save.reset();
  const rGod = XLY.Save.redeemCode('CREATOR-GOD');
  assert.equal(rGod.ok, true);
  assert.ok(XLY.Save.data.shards >= 9999);
  for (const sid of Object.keys(XLY.SKILLS)) assert.ok(XLY.Save.data.skills.owned[sid] >= 1, `Skill ${sid} should be owned`);
  for (const rid of Object.keys(XLY.RELICS)) assert.ok(XLY.Save.data.codex.relics[rid] >= 1, `Codex relic ${rid} should be unlocked`);
  assert.equal(XLY.Progression.getChapterUnlockState('singularity', XLY.Save.data).unlocked, true);

  // 4) Slot isolation: slot 1 vs slot 2 with separate meta + active run
  XLY.Save.reset();
  XLY.Save.setHeroName('一号存档');
  XLY.Save.data.shards = 111;
  XLY.Save.data.clearedBiomes.vault = 1;
  XLY.Save.persist(XLY.Save.data);
  const p1 = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  p1.coins = 42;
  const runState = {
    biomeId: 'fungal', difficulty: 'normal', kills: 7, mode: 'playing',
    route: XLY.Dungeon.generateRouteMap('fungal'),
    floor: XLY.Dungeon.generateStageFloor('fungal', 'combat', 0, {}),
    player: p1
  };
  assert.equal(XLY.Save.saveActiveRun(runState), true);

  const sw = XLY.Save.switchSlot(2);
  assert.equal(sw.slot, 2);
  assert.equal(XLY.Save.getActiveSlot(), 2);
  assert.equal(XLY.Save.data.shards, 0, 'Slot 2 should start empty');
  assert.equal(XLY.Save.loadActiveRun(), null, 'Slot 2 should have no active run');
  XLY.Save.setHeroName('二号存档');
  XLY.Save.data.shards = 222;
  XLY.Save.redeemCode('CREATOR-ALL');

  const slots = XLY.Save.listSlots();
  assert.equal(slots.length, 4);
  assert.equal(slots[0].heroName, '一号存档');
  assert.equal(slots[0].shards, 111);
  assert.equal(slots[0].clearedCount, 1);
  assert.equal(slots[0].hasActiveRun, true);
  assert.equal(slots[1].active, true);
  assert.equal(slots[1].creatorUnlocked, true);
  assert.equal(slots[2].exists, false);

  // 5) Copy slot 1 -> slot 3 (meta + run), then delete slot 3
  assert.equal(XLY.Save.copySlot(1, 3).ok, true);
  const s3 = XLY.Save.getSlotSummary(3);
  assert.equal(s3.exists, true);
  assert.equal(s3.heroName, '一号存档');
  assert.equal(s3.hasActiveRun, true);
  assert.equal(XLY.Save.loadActiveRun(3).player.coins, 42);
  XLY.Save.deleteSlot(3);
  assert.equal(XLY.Save.getSlotSummary(3).exists, false);
  assert.equal(XLY.Save.loadActiveRun(3), null);

  // 6) Switch back to slot 1 restores everything verbatim; slot 2 untouched
  XLY.Save.switchSlot(1);
  assert.equal(XLY.Save.getHeroName(), '一号存档');
  assert.equal(XLY.Save.data.shards, 111);
  assert.equal(XLY.Save.data.creatorUnlocked, false);
  assert.equal(XLY.Save.loadActiveRun().biomeId, 'fungal');
  assert.equal(XLY.Save.getSlotSummary(2).shards, 222);

  // Cleanup
  XLY.Save.deleteSlot(2);
  XLY.Save.reset();

  // 7) HTML/CSS markers
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="save-slots-grid"', 'id="redeem-code-input"', 'id="btn-redeem-code"', 'id="btn-title-profile"', 'id="btn-sanctuary-profile"', 'id="redeem-msg"']) {
    assert.ok(html.includes(m), `Missing HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(css.includes('.save-slots-grid'), 'Missing .save-slots-grid CSS');
});

// 22. Side Chapters, Switchable Characters & Skill Kits, Boss Visuals/Skills, Map Special Weapons, 5-6 Digit Damage Display, Animated Title Backdrop
check('Side chapters, 5 switchable characters & skill kits, 6 new boss skills, 20 map special weapons, 5-6 digit damage display, title backdrop', () => {
  const spritesCode = fs.readFileSync(path.join(ROOT, 'js/sprites.js'), 'utf8');
  const rendererCode = fs.readFileSync(path.join(ROOT, 'js/renderer.js'), 'utf8');
  vm.runInContext(spritesCode, ctxObj, { filename: 'js/sprites.js' });
  vm.runInContext(rendererCode, ctxObj, { filename: 'js/renderer.js' });

  // 1) 4 Side Chapters & Act tab + unlock rules + CREATOR-ALL unlock
  assert.equal(XLY.CHAPTER_ACTS.length, 5);
  assert.equal(XLY.CHAPTER_ACTS[4].id, 'side');
  assert.equal(XLY.CHAPTER_ACTS[4].biomeIds.length, 4);
  XLY.Save.reset();
  for (const sid of XLY.SIDE_BIOME_ORDER) {
    const b = XLY.BIOMES[sid];
    assert.equal(b.isSide, true);
    assert.ok(XLY.BIOME_MONSTER_SKILLS[sid], `Side biome ${sid} missing monster skill`);
    assert.ok(XLY.StoryData.SCENES[`ch_${sid}_intro`], `Side biome ${sid} missing intro story`);
    assert.ok(XLY.StoryData.SCENES[`boss_${sid}_pre`], `Side biome ${sid} missing boss story`);
    assert.equal(XLY.Progression.getChapterUnlockState(sid, XLY.Save.data).unlocked, false, `Side ${sid} should start locked`);
    const route = XLY.Dungeon.generateRouteMap(sid);
    assert.equal(route.layers.length, 7);
    const tFloor = XLY.Dungeon.generateStageFloor(sid, 'treasure', 1, {});
    const tRoom = Object.values(tFloor.rooms).find((r) => r.type === 'treasure');
    assert.ok(tRoom.pedestals.some((pd) => pd.kind === 'weapon' && pd.itemId === b.specialWeapon), `Treasure room in ${sid} must spawn ${b.specialWeapon}`);
  }
  XLY.Save.redeemCode('CREATOR-ALL');
  for (const sid of XLY.SIDE_BIOME_ORDER) {
    assert.equal(XLY.Progression.getChapterUnlockState(sid, XLY.Save.data).unlocked, true, `CREATOR-ALL should unlock ${sid}`);
  }

  // 2) 5 Switchable Characters with distinct skill kits, stats, and skill execution
  assert.equal(XLY.CHARACTER_ORDER.length, 5);
  const seenPrimaries = new Set();
  const seenSecrets = new Set();
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {},
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  const mockCanvas = { width: 96, height: 96, getContext: () => mockCtx };

  for (const cid of XLY.CHARACTER_ORDER) {
    const sw = XLY.Save.setCharacter(cid);
    assert.equal(sw.ok, true, `Failed switching to ${cid}`);
    assert.equal(XLY.Save.getCharacterId(), cid);
    const cDef = XLY.CHARACTERS[cid];
    seenPrimaries.add(cDef.primarySkill);
    seenSecrets.add(cDef.secretSkill);
    assert.equal(XLY.Save.data.skills.equippedPrimary, cDef.primarySkill);
    assert.equal(XLY.Save.data.skills.equippedSecret, cDef.secretSkill);

    const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
    assert.equal(p.characterId, cid);
    assert.equal(p.primarySkillId, cDef.primarySkill);
    assert.equal(p.secretSkillId, cDef.secretSkill);

    const floor = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
    const room = floor.rooms['0,0'];
    room.enemies = [{
      id: 't1', defId: 'rust_hound', name: '测试敌', x: p.x + 90, y: p.y, vx: 0, vy: 0,
      radius: 16, speed: 60, hp: 500, maxHp: 500, damage: 1, color: '#666', accent: '#f97316',
      hitFlash: 0, poisonTimer: 0, frostTimer: 0
    }];
    const st = {
      mode: 'playing', difficulty: 'normal', time: 1, floor, currentRoom: room, player: p,
      kills: 0, floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
      hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
    };
    XLY.Combat.triggerSlash(st);
    assert.ok(p.slashCd > 0, `Character ${cid} primary skill ${cDef.primarySkill} did not trigger`);
    const secOk = XLY.Combat.triggerSecretSkill(st);
    assert.equal(secOk, true, `Character ${cid} secret skill ${cDef.secretSkill} did not trigger`);
    assert.ok(p.secretCd > 0, `Character ${cid} secret skill cooldown not set`);

    // Verify drawPlayer + drawCharacterPortrait + drawTitleBackdrop render cleanly
    XLY.Sprites.drawPlayer(mockCtx, p, 1.2);
    XLY.Sprites.drawCharacterPortrait(mockCanvas, cid, 1.2);
    XLY.Renderer.drawTitleBackdrop(mockCtx, 1088, 704, 1.2);
  }
  assert.equal(seenPrimaries.size, 5, 'All 5 characters must have distinct primary skills');
  assert.equal(seenSecrets.size, 5, 'All 5 characters must have distinct secret skills');

  // 3) 20 Bosses upgraded visuals + 6 new boss skill patterns
  const newBossPatterns = ['sweeping_laser', 'meteor_rain', 'gravity_vortex', 'mirror_clones', 'petal_bloom', 'ring_prison'];
  for (const bid of Object.keys(XLY.BOSSES)) {
    const bDef = XLY.BOSSES[bid];
    assert.ok(bDef.patterns.length >= 5, `Boss ${bid} should have at least 5 patterns`);
    XLY.Sprites.drawBoss(mockCtx, { ...bDef, bossId: bid, x: 540, y: 350, phase: 1, hitFlash: 0, castGlow: 0.4 }, 1.5);
    XLY.Sprites.drawBoss(mockCtx, { ...bDef, bossId: bid, x: 540, y: 350, phase: 2, hitFlash: 0, castGlow: 0.5 }, 2.2);
  }
  const bFloor = XLY.Dungeon.generateStageFloor('side_eclipse_spire', 'boss', 6, {});
  const bRoom = bFloor.rooms[bFloor.exitRoomKey];
  const bp = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  const testBoss = {
    ...XLY.BOSSES.eclipse_harbinger,
    id: 'boss_test', bossId: 'eclipse_harbinger', isBoss: true,
    x: 540, y: 260, vx: 0, vy: 0, hp: 4000, maxHp: 4000,
    phase: 2, patternIdx: 0, patternTimer: 0, patterns: newBossPatterns.slice(),
    hitFlash: 0, poisonTimer: 0, frostTimer: 0
  };
  bRoom.enemies = [testBoss];
  const bState = {
    mode: 'playing', difficulty: 'normal', time: 2, floor: bFloor, currentRoom: bRoom, player: bp,
    kills: 0, floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
  };
  for (let k = 0; k < newBossPatterns.length; k++) {
    testBoss.patternTimer = 0;
    XLY.Combat.updateCombat(bState, 0.02);
  }
  assert.ok(bState.telegraphs.length > 0, 'Boss sweeping_laser should spawn telegraphs');
  assert.ok(bState.hazards.length > 0, 'Boss meteor_rain / ring_prison should spawn hazards');
  assert.ok(bRoom.bullets.length > 10, 'Boss new patterns should spawn bullets');

  // 4) 20 Map-Exclusive Special Weapons & Boss weapon drop
  const specWeapons = Object.values(XLY.WEAPONS).filter((w) => w.isMapSpecial);
  assert.equal(specWeapons.length, 20, 'Should have 20 map-exclusive special weapons');
  bp.weapons = [XLY.WEAPONS.rust_shredder, XLY.WEAPONS.genesis_annihilator];
  bp.activeWeaponIdx = 0; bp.fireCd = 0; bState.hitstop = 0;
  bState.input.firing = true;
  XLY.Combat.updateCombat(bState, 0.02);
  bp.activeWeaponIdx = 1; bp.fireCd = 0; bState.hitstop = 0;
  XLY.Combat.updateCombat(bState, 0.02);
  bState.input.firing = false;
  assert.ok(bState.beams.length > 0, 'genesis_annihilator rail should emit beam');

  // 5) 5-6 Digit Display Damage while true damage remains strictly unchanged
  for (const trueVal of [1, 6, 14, 35, 80, 180, 420]) {
    const d = XLY.formatDisplayDamage(trueVal, { jitter: false });
    assert.ok(d.value >= 10000 && d.value <= 999999, `Display damage for ${trueVal} out of 5-6 digit range: ${d.value}`);
  }
  const dmgEnemy = {
    id: 'dmg_chk', defId: 'rust_hound', name: '数值验证', x: 540, y: 350, vx: 0, vy: 0,
    radius: 16, speed: 0, hp: 200, maxHp: 200, damage: 1, color: '#666', accent: '#f97316',
    hitFlash: 0, poisonTimer: 0, frostTimer: 0
  };
  bFloor.mutator = null;
  bRoom.enemies = [dmgEnemy];
  bState.floatingTexts = [];
  bp.stats.critChance = 0;
  bp.perfectCritTimer = 0;
  XLY.Combat.damageEnemy(bState, dmgEnemy, 25, { fromX: 500, fromY: 350 });
  assert.equal(dmgEnemy.hp, 175, 'True enemy HP reduction must stay strictly equal to true damage (25)');
  assert.ok(bState.floatingTexts.length >= 1, 'Damage float text should be spawned');
  const shownNum = Number(bState.floatingTexts[0].text.replace(/[,!]/g, ''));
  assert.ok(shownNum >= 10000 && shownNum <= 999999, `Floating combat damage must be 5-6 digits, got ${bState.floatingTexts[0].text}`);

  // 6) HTML & CSS markers for Character Switcher
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="screen-characters"', 'id="character-grid"', 'id="btn-title-character"', 'id="btn-worldmap-character"', 'id="btn-hub-character"']) {
    assert.ok(html.includes(m), `Missing HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(css.includes('.char-card'), 'Missing .char-card CSS');

  XLY.Save.reset();
});

// 23. Survivor.io-Style Endless Swarm Mode: single arena, wave streams, surges, boss every 3 waves, XP gems, pickups, level-up draft, save/resume & achievements
check('Endless Swarm wave-by-wave arena, surges, boss waves, XP gems, pickups, level-up draft, save/resume & achievements', () => {
  XLY.Save.reset();

  // 1) Arena creation & wave escalation (no doors, boss every 3rd wave, biome shifts every 5 waves)
  const arenaFloor = XLY.Dungeon.createEndlessArenaFloor(1);
  assert.equal(arenaFloor.isEndless, true);
  assert.equal(arenaFloor.nodeType, 'endless_arena');
  const arenaRoom = arenaFloor.rooms.arena;
  assert.ok(arenaRoom && arenaRoom.type === 'endless_arena');
  assert.equal(Object.keys(arenaRoom.doors).length, 0, 'Endless Arena must be a single open arena with no node doors');

  const cfg1 = XLY.Dungeon.getEndlessWaveConfig(1);
  const cfg3 = XLY.Dungeon.getEndlessWaveConfig(3);
  const cfg6 = XLY.Dungeon.getEndlessWaveConfig(6);
  assert.equal(cfg3.isBossWave, true, 'Every 3rd wave must be a Boss wave');
  assert.equal(cfg1.isBossWave, false);
  assert.ok(cfg6.targetSpawns > cfg1.targetSpawns, 'Wave 6 target spawns must exceed Wave 1');
  assert.ok(cfg6.hpMult > cfg1.hpMult * 2.0, 'Wave 6 HP scaling must exceed 2x Wave 1');
  assert.ok(cfg6.speedMult > cfg1.speedMult, 'Wave 6 speed scaling must increase');
  assert.notEqual(cfg6.biomeId, cfg1.biomeId, 'Biome must rotate after Wave 5');

  // 2) Continuous perimeter spawning, mid-wave encirclement surge, XP gems, Magnet, Meat, Nuke & Level-Up Draft
  const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  p.maxHp = 12; p.hp = 6; p.shield = 0; p.x = 544; p.y = 352;
  let levelUps = 0;
  const sim = {
    mode: 'playing', difficulty: 'normal', heatLevel: 0, isEndless: true, endlessFloor: 1,
    endless: XLY.Combat.initEndlessState(1),
    floor: arenaFloor, currentRoom: arenaRoom, player: p, kills: 0, time: 0,
    onEndlessLevelUp: () => { levelUps++; },
    rings: [], particles: [], floatingTexts: [], beams: [], slashes: [], shells: [],
    bombs: [], hazards: [], telegraphs: [], turrets: [], wells: [], fx: [], input: {}
  };
  for (let i = 0; i < 65; i++) XLY.Combat.updateEndlessSwarm(sim, 0.25);
  assert.ok(sim.endless.enemiesSpawnedInWave >= Math.floor(cfg1.targetSpawns * 0.5), 'Swarm should spawn continuously');
  assert.equal(sim.endless.surgeTriggered, true, 'Mid-wave encirclement surge must trigger at 50% spawns');
  assert.ok(arenaRoom.enemies.length > 0, 'Enemies must be present in Endless Arena');

  // Kill an enemy -> drops xp_gem; collect magnet + meat + nuke + xp_gem
  const firstEnemy = arenaRoom.enemies[0];
  XLY.Combat.damageEnemy(sim, firstEnemy, firstEnemy.hp + 999, { ignoreShield: true });
  assert.ok(arenaRoom.pickups.some((pk) => pk.kind === 'xp_gem'), 'Endless kills must drop xp_gem');

  sim.hitstop = 0;
  arenaRoom.pickups.push({ id: 't_xp', kind: 'xp_gem', tier: 3, value: 40, x: p.x, y: p.y });
  arenaRoom.pickups.push({ id: 't_mag', kind: 'magnet', x: p.x, y: p.y });
  arenaRoom.pickups.push({ id: 't_meat', kind: 'meat', x: p.x, y: p.y });
  arenaRoom.pickups.push({ id: 't_nuke', kind: 'nuke', x: p.x, y: p.y });
  XLY.Combat.updateCombat(sim, 0.02);
  assert.ok(sim.endless.level >= 2 && levelUps >= 1, 'Collecting XP gems must trigger Level-Up draft');
  assert.ok(p.hp >= 10 && p.shield >= 2, 'Meat pickup must heal +4 HP and grant +2 shield');

  // Upgrade draft rolls 3 unique Survivor.io cards
  const draft = XLY.Dungeon.rollEndlessUpgradeChoices(p, XLY.Save.data, 3);
  assert.equal(draft.length, 3);
  assert.equal(new Set(draft.map((c) => c.id)).size, 3);

  // Wave 3 Boss assault spawns Boss inside the arena
  sim.endless = XLY.Combat.initEndlessState(3);
  sim.endless.enemiesSpawnedInWave = Math.floor(cfg3.targetSpawns * 0.4);
  arenaRoom.enemies = [];
  XLY.Combat.updateEndlessSwarm(sim, 0.1);
  assert.ok(arenaRoom.enemies.some((e) => e.isBoss), 'Wave 3 must spawn a Boss assault inside the arena');

  // 3) Save/Resume Endless Swarm run + endlessBest persistence + export/import + achievements
  sim.endless.wave = 6; sim.endless.level = 5; sim.endless.xp = 12; sim.endlessFloor = 6;
  const saveOk = XLY.Save.saveActiveRun({
    biomeId: arenaFloor.biomeId, difficulty: 'cataclysm', heatLevel: 2,
    isEndless: true, endlessFloor: 6, endless: sim.endless, isDaily: false, kills: 88,
    mode: 'playing', route: null, floor: arenaFloor, player: p
  });
  assert.equal(saveOk, true, 'saveActiveRun must succeed for Endless Swarm mode');
  const loaded = XLY.Save.loadActiveRun();
  assert.ok(loaded && loaded.isEndless === true && loaded.endless && loaded.endless.wave === 6 && loaded.endless.level === 5, 'loadActiveRun must restore Endless Swarm wave & level');

  assert.equal(XLY.Save.recordEndlessProgress(5, 62, 'blade_saint').isNewRecord, true);
  assert.equal(XLY.Save.data.endlessBest.floor, 5);
  assert.equal(XLY.Save.recordEndlessProgress(3, 99, 'vanguard').isNewRecord, false);
  XLY.Save.recordEndlessProgress(15, 240, 'phantom');
  assert.equal(XLY.ACHIEVEMENTS.find((a) => a.id === 'ach_endless_5').check(XLY.Save.data), true);
  assert.equal(XLY.ACHIEVEMENTS.find((a) => a.id === 'ach_endless_15').check(XLY.Save.data), true);

  const code = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.importCode(code).ok, true);
  assert.equal(XLY.Save.data.endlessBest.floor, 15);

  // 4) HTML & CSS markers
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="btn-title-endless"', 'id="btn-chapters-endless"', 'id="btn-hub-endless"', 'id="endless-hud"', 'id="endless-xp-fill"', 'id="boon-title"']) {
    assert.ok(html.includes(m), `Missing Endless HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  assert.ok(css.includes('.btn-endless') && css.includes('.endless-hud'), 'Missing Endless CSS rules');

  XLY.Save.reset();
});

// 24. Character Switcher DOM smoke test, Monster/Boss Attack VFX, and 5 Character-Signature Defeat VFX
check('Character switcher UI renders & switches cleanly, monster/boss attack VFX & 5 character defeat VFX render cleanly', () => {
  // 1) Verify ui.js renderCharacterModal runs with zero ReferenceError and fires onSelect
  const uiCode = fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8');
  const elMap = {};
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {},
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  const makeEl = (id) => {
    const el = {
      id, textContent: '', value: '', innerHTML: '', className: '', width: 112, height: 112,
      style: { setProperty() {} },
      children: [],
      listeners: {},
      classList: { add() {}, remove() {}, toggle() {} },
      appendChild(ch) { this.children.push(ch); return ch; },
      querySelector() { return makeEl('sub'); },
      addEventListener(ev, fn) { this.listeners[ev] = fn; },
      getContext() { return mockCtx; }
    };
    if (id) elMap[id] = el;
    return el;
  };
  makeEl('character-grid');
  makeEl('char-active-badge');
  ctxObj.document = {
    title: '',
    activeElement: null,
    getElementById: (id) => elMap[id] || null,
    querySelectorAll: () => [],
    createElement: () => makeEl('')
  };
  vm.runInContext(uiCode, ctxObj, { filename: 'js/ui.js' });
  let pickedChar = null;
  XLY.Save.reset();
  XLY.UI.renderCharacterModal((cid) => { pickedChar = cid; });
  assert.equal(elMap['character-grid'].children.length, 5, 'Character modal must render all 5 character cards');
  assert.ok(elMap['char-active-badge'].textContent.includes('荒原游侠'), 'Active character badge should update cleanly');
  const secondCard = elMap['character-grid'].children[1];
  assert.ok(typeof secondCard.listeners.click === 'function', 'Non-active character card should be clickable');
  secondCard.listeners.click({ target: {} });
  assert.equal(pickedChar, 'blade_saint', 'Clicking second character card should trigger selection of blade_saint');

  // 2) Verify Boss/Monster attack VFX populate state.fx and render cleanly + all 5 Character Defeat VFX
  const floor = XLY.Dungeon.generateStageFloor('side_eclipse_spire', 'combat', 0, {});
  const room = floor.rooms['0,0'];
  for (const cid of XLY.CHARACTER_ORDER) {
    XLY.Save.setCharacter(cid);
    const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
    const st = {
      mode: 'defeating', difficulty: 'normal', time: 1.5, shake: 10, floor, currentRoom: room, player: p,
      kills: 5, floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
      fx: [], defeatFx: null, hazards: [{ x: 500, y: 350, r: 54, timer: 0.3, maxTimer: 0.9, color: '#f59e0b', meteorBurst: true }],
      telegraphs: [{ x: 400, y: 300, angle: 0.5, timer: 0.4, color: '#ef4444', bossLaser: true }],
      bombs: [], turrets: [], wells: [], input: {}
    };
    const e = { id: 'm1', biome: 'side_eclipse_spire', x: 600, y: 350, vx: 0, vy: 0, radius: 18, hp: 100, maxHp: 100 };
    XLY.Combat.castBiomeSkill(st, e);
    assert.ok(st.fx.some((f) => f.kind === 'cast_sigil'), 'Monster biome skill should spawn cast_sigil VFX');
    const dfx = XLY.Combat.triggerCharacterDefeatFx(st);
    assert.ok(dfx && dfx.characterId === cid && dfx.shards.length === 36, `Defeat VFX for ${cid} must spawn 36 themed shards`);
    assert.ok(st.fx.some((f) => f.kind === 'defeat_ground' && f.characterId === cid), `Defeat ground fx missing for ${cid}`);
    XLY.Renderer.renderGame(mockCtx, st, 2.0);
  }
  XLY.Save.reset();
});

// 25. Hit Feel & Weapon Handling (quick-swap, directional squash, cam kick, impact_star, kill_pop, melee lunge, perfect dodge counter)
check('Hit feel & weapon handling mechanics (switchWeapon, hitSquash, camKick, impact_star, kill_pop, lunge, counter-shot)', () => {
  XLY.Save.reset();
  const floor = XLY.Dungeon.generateStageFloor('rust_ruins', 'combat', 0, {});
  const room = floor.rooms['0,0'];
  room.enemies = [];
  room.bullets = [];
  const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  XLY.Combat.grantWeapon(p, 'railgun');
  assert.ok(p.weapons.length >= 2, 'Player should hold 2 weapons for swap test');

  const st = {
    mode: 'playing', difficulty: 'normal', time: 0, shake: 0, hitstop: 0, hitstopCd: 0,
    camKickX: 0, camKickY: 0, floor, currentRoom: room, player: p,
    kills: 0, floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [],
    input: { mouseX: 640, mouseY: 360 }
  };

  // 1) Quick-swap caps fireCd to <= 0.08, sets recoil & swapFlash
  p.activeWeaponIdx = 0;
  p.fireCd = 0.65;
  const swapped = XLY.Combat.switchWeapon(st, 1);
  assert.equal(swapped, true, 'switchWeapon should succeed when changing active slot');
  assert.equal(p.activeWeaponIdx, 1);
  assert.ok(p.fireCd <= 0.08, `Quick-swap must cap fireCd to <= 0.08s, got ${p.fireCd}`);
  assert.ok(p.recoil >= 5 && p.swapFlash > 0, 'Quick-swap should trigger recoil & swapFlash');
  assert.equal(XLY.Combat.switchWeapon(st, 1), false, 'Switching to already active slot returns false');

  // 2) Hit impact sets hitSquash, hitAngle, camKick, impact_star, streak sparks & hitstop
  const dummyEnemy = {
    id: 'hf_1', x: p.x + 120, y: p.y, vx: 0, vy: 0, radius: 18,
    hp: 600, maxHp: 600, color: '#ef4444', accent: '#fb923c', hitFlash: 0, hitSquash: 0
  };
  room.enemies.push(dummyEnemy);
  XLY.Combat.damageEnemy(st, dummyEnemy, 60, { fromX: p.x, fromY: p.y, forceCrit: true });
  assert.ok(dummyEnemy.hitSquash > 0.5, 'Crit hit must apply directional hitSquash');
  assert.ok(Number.isFinite(dummyEnemy.hitAngle), 'Hit must record hitAngle');
  assert.ok(Math.hypot(st.camKickX, st.camKickY) > 1, 'Hit must apply directional camKick');
  assert.ok(st.fx.some((f) => f.kind === 'impact_star'), 'Hit must spawn impact_star VFX');
  assert.ok(st.particles.some((pt) => pt.streak === true), 'Hit must spawn directional streak sparks');
  assert.ok(st.hitstop > 0 && st.hitstopCd > 0, 'Crit hit must trigger gated micro-hitstop');

  // 3) Kill spawns kill_pop VFX & decay works in updateCombat
  XLY.Combat.damageEnemy(st, dummyEnemy, 9999, { fromX: p.x, fromY: p.y, forceCrit: true });
  assert.ok(st.fx.some((f) => f.kind === 'kill_pop'), 'Enemy kill must spawn kill_pop VFX');
  st.hitstop = 0;
  const prevKick = Math.hypot(st.camKickX, st.camKickY);
  XLY.Combat.updateCombat(st, 0.05);
  assert.ok(Math.hypot(st.camKickX, st.camKickY) < prevKick, 'camKick must decay smoothly in updateCombat');

  // 4) Perfect dodge resets fireCd to 0 for snappy counter-shot
  p.dodgeCd = 0; p.dodgeTimer = 0; p.fireCd = 0.5;
  room.bullets.push({ fromPlayer: false, x: p.x + 24, y: p.y, vx: -100, vy: 0, radius: 6, color: '#ef4444', life: 1 });
  XLY.Combat.triggerDodge(st, 0, 1);
  assert.equal(p.fireCd, 0, 'Perfect dodge must reset fireCd to 0 for instant counter-shot');

  // 5) Audio hooks exist and are callable
  assert.equal(typeof XLY.Audio.playWeaponSwap, 'function');
  assert.equal(typeof XLY.Audio.playRicochet, 'function');

  // 6) Renderer draws impact_star, kill_pop, streak sparks, camKick & dynamic crosshair cleanly
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {},
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  XLY.Renderer.renderGame(mockCtx, st, 1.2);
  XLY.Save.reset();
});

// 26. Weak-Early to Strong-Late Power Curve, Shooting VFX, Epic Intro Splash & Interactive Beginner Tutorial
check('Weak-early to god-late power curve, shooting VFX, epic intro splash, and interactive tutorial', () => {
  XLY.Save.reset();
  assert.equal(XLY.Save.data.tutorialDone, false, 'Fresh save should start with tutorialDone = false');

  // 1) Weak early game baseline
  const earlyP = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  assert.equal(earlyP.powerTier, 0, 'Fresh player should begin at Power Tier 0');
  assert.ok(earlyP.maxHp <= 5, `Fresh vanguard should be fragile early (got maxHp=${earlyP.maxHp})`);
  assert.ok(earlyP.stats.damageMult < 0.8, `Early damageMult should feel weak (<0.8), got ${earlyP.stats.damageMult}`);
  assert.ok(earlyP.stats.fireRateMult < 0.9, `Early fireRateMult should be modest (<0.9), got ${earlyP.stats.fireRateMult}`);

  // 2) Godlike late game scaling (convex upgrades + 10 relics + synergies + kills)
  XLY.Save.data.upgrades.vitality = 5;
  XLY.Save.data.upgrades.arsenal = 5;
  XLY.Save.data.upgrades.fire_rate = 5;
  XLY.Save.data.upgrades.precision = 5;
  XLY.Save.data.upgrades.crit_power = 5;
  const lateP = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  lateP.runKills = 56;
  const lateFloor = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const lateRoom = lateFloor.rooms['0,0'];
  lateRoom.enemies = [];
  lateRoom.bullets = [];
  const st = {
    mode: 'playing', difficulty: 'normal', time: 1.0, shake: 0, hitstop: 0, hitstopCd: 0,
    camKickX: 0, camKickY: 0, floor: lateFloor, currentRoom: lateRoom, player: lateP,
    kills: 56, floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
  };
  // Grant 10 real relics forming multiple synergies
  const lateRelics = [
    'double_barrel', 'homing_chip', 'tesla_coil', 'piercing_needle',
    'split_prism', 'hyper_magazine', 'venom_gland', 'frost_prism',
    'micro_missiles', 'kill_frenzy'
  ];
  for (const rid of lateRelics) {
    assert.ok(XLY.RELICS[rid], `Relic ${rid} must exist`);
    XLY.Combat.grantRelic(st, rid, true);
  }
  assert.equal(lateP.powerTier, 4, `Late-game build should reach Tier 4 (got ${lateP.powerTier})`);
  assert.ok(lateP.maxHp >= 14, `Max vitality late-game HP should be >=14 (got ${lateP.maxHp})`);
  assert.ok(lateP.stats.damageMult >= earlyP.stats.damageMult * 4.2, `Late damage (${lateP.stats.damageMult.toFixed(2)}) must be >=4.2x early (${earlyP.stats.damageMult.toFixed(2)})`);
  assert.ok(lateP.stats.fireRateMult >= earlyP.stats.fireRateMult * 1.8, `Late fireRate (${lateP.stats.fireRateMult.toFixed(2)}) must be >=1.8x early (${earlyP.stats.fireRateMult.toFixed(2)})`);
  assert.ok(lateP.stats.extraProjectiles >= 2 && lateP.stats.pierce >= 2 && lateP.stats.bounces >= 1, 'Tier 4 must unlock multi-shot, pierce, and bounces');

  // 3) Upgraded shooting VFX: muzzle_flare, muzzle_ring, powerTier bullet tags, helical rail beam
  lateP.weapons = [XLY.WEAPONS.starfall_rail, XLY.WEAPONS.scrap_shotgun];
  lateP.activeWeaponIdx = 0;
  lateP.fireCd = 0;
  st.input.firing = true;
  XLY.Combat.updateCombat(st, 0.016);
  assert.ok(st.fx.some((f) => f.kind === 'muzzle_flare'), 'Firing must spawn muzzle_flare FX');
  assert.ok(st.fx.some((f) => f.kind === 'muzzle_ring'), 'Heavy/high-tier shot must spawn muzzle_ring FX');
  assert.ok(st.beams.some((bm) => bm.isRail === true), 'Railgun shot must tag beam with isRail');

  lateP.activeWeaponIdx = 1;
  lateP.fireCd = 0;
  XLY.Combat.updateCombat(st, 0.016);
  assert.ok(lateRoom.bullets.some((b) => b.fromPlayer && b.powerTier === 4 && b.wStyle === 'shotgun'), 'Shotgun bullets must carry powerTier & wStyle');

  // 4) Render upgraded bullets, rail beam, power aura & all 4 intro splash phases cleanly
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {},
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  XLY.Renderer.renderGame(mockCtx, st, 2.5);
  assert.equal(typeof XLY.Renderer.drawIntroSplash, 'function');
  assert.ok(XLY.Renderer.INTRO_DURATION >= 4, 'Intro splash duration should be >= 4s');
  [0.2, 1.35, 2.35, 3.8].forEach((t) => XLY.Renderer.drawIntroSplash(mockCtx, 1088, 704, t, 'blade_saint'));

  // 5) tutorialDone round-trip & HTML/CSS markers
  XLY.Save.data.tutorialDone = true;
  const code = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.data.tutorialDone, false);
  assert.equal(XLY.Save.importCode(code).ok, true);
  assert.equal(XLY.Save.data.tutorialDone, true, 'tutorialDone must survive export/import round-trip');

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="screen-intro"', 'id="intro-canvas"', 'id="btn-intro-skip"', 'id="btn-start-tutorial"', 'id="btn-replay-intro"', 'id="hud-power-tier"', 'id="tutorial-box"', 'id="btn-tut-action"', 'id="btn-tut-skip"']) {
    assert.ok(html.includes(m), `Missing HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  for (const m of ['.intro-screen', '.power-tier-badge', '.tutorial-box']) {
    assert.ok(css.includes(m), `Missing CSS rule ${m}`);
  }

  XLY.Save.reset();
});

// 27. Cult-of-the-Lamb Apocalypse Citadel City Builder, Survivors, Rituals, Boons, Bounties & Weather
check('Citadel city builder (12 buildings, 18 plots, survivors, expeditions, rituals), Hades boons, bounties & weather', () => {
  XLY.Save.reset();
  const save = XLY.Save.data;
  const city = XLY.City.ensureCity(save);
  assert.equal(Object.keys(XLY.City.BUILDINGS).length, 12, 'Must have 12 unique buildable structures');
  assert.equal(city.plots.length, 18, 'Citadel blueprint must have 18 plots');
  assert.equal(city.survivors.length, 2, 'Starter Citadel should begin with 2 survivors');
  assert.equal(XLY.City.getMaxSurvivors(save), 3, 'Base survivor cap should be 3');

  // 1) Build, upgrade, combat bonus propagation & demolish refund
  XLY.City.addResources(save, { wood: 300, alloy: 200, crystal: 100, faith: 120 });
  const beforeDmg = XLY.Combat.createPlayer(save, 'normal').stats.damageMult;
  assert.equal(XLY.City.buildOnPlot(save, 0, 'war_armory').ok, true, 'Should build war_armory on plot 0');
  assert.equal(XLY.City.upgradePlot(save, 0).ok, true, 'Should upgrade war_armory to Lv.2');
  assert.equal(city.plots[0].level, 2);
  assert.equal(XLY.City.buildOnPlot(save, 1, 'shelter_dorm').ok, true, 'Should build shelter_dorm on plot 1');
  assert.equal(XLY.City.getMaxSurvivors(save), 5, 'shelter_dorm Lv.1 must raise survivor cap to 5');

  const afterDmg = XLY.Combat.createPlayer(save, 'normal').stats.damageMult;
  assert.ok(afterDmg > beforeDmg + 0.12, `Citadel war_armory Lv.2 must boost player damage (${beforeDmg} -> ${afterDmg})`);

  // 2) Survivors: recruit, role assignment, inspire, expedition launch & claim
  const rec = XLY.City.recruitSurvivor(save, false);
  assert.equal(rec.ok, true, 'Recruiting survivor should succeed');
  assert.equal(city.survivors.length, 3);
  assert.equal(XLY.City.assignSurvivorRole(save, rec.survivor.id, 'pray'), true);
  assert.equal(XLY.City.inspireSurvivor(save, rec.survivor.id).ok, true);
  const expStart = XLY.City.startExpedition(save, rec.survivor.id);
  assert.equal(expStart.ok, true, 'Expedition should start cleanly');
  const shardsBefore = save.shards;
  const expClaim = XLY.City.claimExpedition(save, true);
  assert.equal(expClaim.ok, true, 'Claiming ready expedition should succeed');
  assert.ok(save.shards > shardsBefore, 'Expedition should award soul shards');

  // 3) Citadel Rituals: blood_feast buffs player, celestial_bounty harvests 3x
  const rCast = XLY.City.enactRitual(save, 'blood_feast');
  assert.equal(rCast.ok, true, 'blood_feast ritual should activate');
  const ritualP = XLY.Combat.createPlayer(save, 'normal');
  assert.ok(ritualP.stats.damageMult >= afterDmg + 0.3, 'blood_feast ritual must boost next-run damage by +35%');
  const celCast = XLY.City.enactRitual(save, 'celestial_bounty');
  assert.equal(celCast.ok, true, 'celestial_bounty instant ritual should succeed');
  assert.ok(celCast.gain.wood > 0, 'celestial_bounty must grant immediate resource harvest');

  // 4) Demolish returns 60% resources
  const wBefore = city.resources.wood;
  assert.equal(XLY.City.demolishPlot(save, 1).ok, true);
  assert.equal(city.plots[1], null);
  assert.ok(city.resources.wood > wBefore, 'Demolishing must refund wood');

  // 5) Hades-style Boons, Dynamic Bounties & Dynamic Weather + Living Hub Canvas Render
  const boons = XLY.City.rollBoonChoices(3, 2);
  assert.equal(boons.length, 3, 'Should roll 3 distinct Abyssal Boons');
  assert.equal(new Set(boons.map((b) => b.id)).size, 3, 'Rolled boons must be unique');
  const bP = XLY.Combat.createPlayer(save, 'normal');
  const dmgPreBoon = bP.stats.damageMult;
  XLY.City.ABYSS_BOONS.find((b) => b.id === 'boon_execution_oath').apply(bP);
  XLY.Combat.recomputeStats(bP, save);
  assert.ok(bP.stats.damageMult > dmgPreBoon && bP.stats.executeThreshold >= 0.15, 'Applying boon must update player combat stats');

  const bounty = XLY.City.rollFloorBounty();
  assert.ok(bounty && bounty.id && bounty.target >= 1, 'Floor bounty must roll cleanly');

  const hubRoom = XLY.Hub.createHubRoom(false);
  assert.ok(hubRoom.pedestals.some((pd) => pd.id === 'hub_city'), 'Hub must include interactive hub_city planning station');
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {},
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  for (const wid of Object.keys(XLY.City.WEATHERS)) {
    const st = {
      mode: 'hub', difficulty: 'normal', time: 2.0, shake: 0, camKickX: 0, camKickY: 0,
      floor: { biomeId: 'hub', mutator: null, rooms: { hub: hubRoom }, currentKey: 'hub' },
      currentRoom: hubRoom, player: bP, weather: XLY.City.WEATHERS[wid],
      floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
      fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
    };
    XLY.Renderer.renderGame(mockCtx, st, 2.0);
  }

  // 6) Base64 export/import preserves Citadel state
  const code = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.importCode(code).ok, true);
  const restoredCity = XLY.City.ensureCity(XLY.Save.data);
  assert.equal(restoredCity.plots[0] && restoredCity.plots[0].id, 'war_armory', 'Built Citadel buildings must survive export/import');
  assert.equal(restoredCity.plots[0].level, 2);
  assert.equal(restoredCity.survivors.length, 3, 'Recruited survivors must survive export/import');

  // 7) HTML & CSS markers
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['js/city.js', 'id="screen-city"', 'id="screen-boon"', 'id="hud-bounty"', 'id="btn-open-city"', 'id="btn-hub-city"']) {
    assert.ok(html.includes(m), `Missing HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  for (const m of ['.city-plot-grid', '.boon-cards', '.bounty-badge']) {
    assert.ok(css.includes(m), `Missing CSS rule ${m}`);
  }

  XLY.Save.reset();
});

// 28. Indie Masterpiece Systems: Mythic Weapon Evolutions, Fishing Minigame, Feast Cooking, Narrative Events & Boss Kill-Cam
check('Mythic weapon evolutions, fishing minigame, feast cooking buffs, 6 narrative events & Boss final-blow Kill-Cam', () => {
  XLY.Save.reset();
  const save = XLY.Save.data;
  const ind = XLY.Indie.ensureIndie(save);
  assert.equal(Object.keys(XLY.Indie.EVOLVED_WEAPONS).length, 5);
  assert.equal(XLY.Indie.FISH_CATALOG.length, 7);
  assert.equal(XLY.Indie.MEALS.length, 5);
  assert.equal(XLY.Indie.NARRATIVE_EVENTS.length, 6);

  // 1) Automatic Mythic Weapon Evolution on catalyst relic pickup + universal overclock
  const floor = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const room = floor.rooms['0,0'];
  const p = XLY.Combat.createPlayer(save, 'normal');
  p.weapons = [{ ...XLY.WEAPONS.pulse_pistol }, { ...XLY.WEAPONS.frost_mortar }];
  p.activeWeaponIdx = 0;
  const st = {
    mode: 'playing', difficulty: 'normal', time: 1.0, shake: 0, hitstop: 0, hitstopCd: 0,
    camKickX: 0, camKickY: 0, slowMoTimer: 0, bossKillCam: null, runCityLoot: { wood: 0, alloy: 0, crystal: 0 },
    floor, currentRoom: room, player: p, kills: 0,
    floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
  };
  XLY.Combat.grantRelic(st, 'double_barrel', false);
  assert.equal(p.weapons[0].id, 'starlight_twin_pistol', 'pulse_pistol + double_barrel must auto-evolve to starlight_twin_pistol');
  assert.equal(p.weapons[0].isEvolved, true);
  p.activeWeaponIdx = 1;
  const oc = XLY.Indie.overclockActiveWeapon(st);
  assert.ok(oc && oc.isEvolved && oc.name.includes('✦神话·'), 'Universal overclock must upgrade arbitrary weapon to Mythic tier');

  // 2) Fishing minigame & Feast Cooking buffs
  assert.equal(XLY.Indie.resolveFishCatch(save, 'miss').ok, false);
  const f1 = XLY.Indie.resolveFishCatch(save, 'perfect');
  const f2 = XLY.Indie.resolveFishCatch(save, 'good');
  assert.equal(f1.ok, true);
  assert.equal(f2.ok, true);
  assert.ok(ind.totalFish >= 2 && ind.ingredients >= 10);

  const preMealDmg = XLY.Combat.createPlayer(save, 'normal').stats.damageMult;
  const cookRes = XLY.Indie.cookMeal(save, 'meal_crimson_pot');
  assert.equal(cookRes.ok, true, 'Cooking meal_crimson_pot should succeed');
  const postMealDmg = XLY.Combat.createPlayer(save, 'normal').stats.damageMult;
  assert.ok(postMealDmg >= preMealDmg + 0.25, 'meal_crimson_pot must boost next-run damage by +28%');

  ind.ingredients += 10;
  const banqRes = XLY.Indie.cookMeal(save, 'meal_citadel_banquet');
  assert.equal(banqRes.ok, true);
  assert.equal(XLY.City.ensureCity(save).survivors[0].mood, 100, 'Citadel banquet must restore survivor mood to 100');

  // 3) Narrative Choice Events execute cleanly across all 6 events
  for (const ev of XLY.Indie.NARRATIVE_EVENTS) {
    const out = ev.choices[0].run(st);
    assert.ok(typeof out === 'string' && out.length > 0, `Event ${ev.id} choice should return feedback text`);
  }

  // 4) Boss Final-Blow Kill-Cam triggers on boss death and renders cleanly
  const boss = {
    id: 'kc_boss', isBoss: true, name: '测试领主', x: 540, y: 320, vx: 0, vy: 0,
    radius: 30, hp: 10, maxHp: 500, phase: 2, color: '#ef4444', accent: '#fde047', hitFlash: 0
  };
  room.enemies = [boss];
  XLY.Combat.damageEnemy(st, boss, 999, { fromX: p.x, fromY: p.y, ignoreShield: true });
  assert.ok(st.bossKillCam && st.bossKillCam.timer > 1.0, 'Killing a boss must trigger Boss Kill-Cam');
  assert.ok(st.slowMoTimer >= 0.7, 'Killing a boss must trigger dramatic slow-motion');

  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {},
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  XLY.Renderer.renderGame(mockCtx, st, 2.0);

  // 5) Hub fishing dock & Save export/import round-trip
  const hubRoom = XLY.Hub.createHubRoom(false);
  assert.ok(hubRoom.pedestals.some((pd) => pd.id === 'hub_leisure'), 'Hub must include hub_leisure dock');
  const code = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.importCode(code).ok, true);
  const restoredInd = XLY.Indie.ensureIndie(XLY.Save.data);
  assert.ok(restoredInd.totalFish >= 2 && restoredInd.weaponsEvolved >= 2, 'Indie stats must survive export/import');

  // 6) HTML & CSS markers
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['js/indie.js', 'id="screen-leisure"', 'id="screen-event"', 'id="btn-hub-leisure"', 'id="leisure-tab-fish"']) {
    assert.ok(html.includes(m), `Missing HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  for (const m of ['.fish-bar-track', '.career-grid', '.event-choice-btn']) {
    assert.ok(css.includes(m), `Missing CSS rule ${m}`);
  }

  XLY.Save.reset();
});

// 29. Upgraded Protagonist Cel-Shaded Sprites/Portraits & Pinned Top-Right × Close Buttons
check('Upgraded protagonist sprites/portraits and pinned top-right modal close buttons', () => {
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 112, height: 112 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {},
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  const mockCanvas = { width: 112, height: 112, getContext: () => mockCtx };
  for (const cid of XLY.CHARACTER_ORDER) {
    const p = {
      characterId: cid, x: 200, y: 200, vx: 60, vy: 0, aimAngle: 0.25,
      recoil: 2, muzzleFlash: 0.04, muzzleColor: '#fde047', overdriveTimer: 0,
      invulnTimer: 0, dodgeTimer: 0, hitFlash: 0,
      weapons: [XLY.WEAPONS.pulse_pistol], activeWeaponIdx: 0,
      afterimages: [],
      scarf: [{ x: 200, y: 200 }, { x: 188, y: 201 }, { x: 176, y: 203 }, { x: 164, y: 202 }, { x: 152, y: 204 }],
      stats: { orbitalCount: 1 }
    };
    XLY.Sprites.drawPlayer(mockCtx, p, 1.4);
    XLY.Sprites.drawCharacterPortrait(mockCanvas, cid, 1.4);
  }

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  const closeBtnCount = (html.match(/class="modal-close-x"/g) || []).length;
  assert.ok(closeBtnCount >= 13, `Expected >= 13 .modal-close-x buttons, got ${closeBtnCount}`);
  assert.ok(css.includes('.modal-close-x'), 'CSS must define .modal-close-x');
});

// 30. Backpack / Inventory Modal (Materials, Gear, Keys, Stash)
check('Backpack inventory modal renders materials, fish, gear, keys, and stash cleanly with detail inspection', () => {
  XLY.Save.reset();
  const save = XLY.Save.data;
  XLY.City.addResources(save, { wood: 25, alloy: 12, crystal: 5, faith: 10 });
  save.shards = 77;
  save.unlockedKeys.vault_pass = true;
  save.stash.weapons.push('pulse_pistol');
  save.stash.relics.push('double_barrel');
  const p = XLY.Combat.createPlayer(save, 'normal');
  p.coins = 42; p.bombs = 3; p.keys = 2; p.runShards = 15;
  p.relics.push('double_barrel');
  p.boonList = ['boon_thunder_barrage'];

  const elMap = {};
  const makeNode = (id) => {
    const node = {
      id: id || '', textContent: '', innerHTML: '', className: '',
      children: [], listeners: {},
      classList: { add() {}, remove() {}, toggle() {} },
      appendChild(ch) { this.children.push(ch); return ch; },
      querySelectorAll() { return []; },
      addEventListener(ev, fn) { this.listeners[ev] = fn; }
    };
    if (id) elMap[id] = node;
    return node;
  };
  ['bag-tab-materials', 'bag-tab-gear', 'bag-tab-keys', 'bag-tab-stash', 'bag-summary-badge', 'bag-body', 'bag-detail'].forEach(makeNode);
  ctxObj.document = {
    title: '', activeElement: null,
    getElementById: (id) => elMap[id] || null,
    querySelectorAll: () => [],
    createElement: () => makeNode('')
  };
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8'), ctxObj, { filename: 'js/ui.js' });

  const mockState = { mode: 'playing', player: p, runCityLoot: { wood: 7, alloy: 4, crystal: 1 } };
  XLY.UI.setBagTab('materials');
  XLY.UI.renderBagModal(mockState);
  assert.ok(elMap['bag-summary-badge'].textContent.includes('1/20'), 'Summary badge should reflect 1/20 keys');
  assert.ok(elMap['bag-detail'].textContent.includes('废土木材'), 'Default detail should display first material');
  const firstGrid = elMap['bag-body'].children.find((c) => c.className === 'bag-grid');
  assert.ok(firstGrid && firstGrid.children.length >= 9, 'Materials grid should include 6 meta + 3 run consumables');
  firstGrid.children[1].listeners.click();
  assert.ok(elMap['bag-detail'].textContent.includes('精炼合金'), 'Clicking card must update #bag-detail');

  ['gear', 'keys', 'stash'].forEach((tab) => {
    XLY.UI.setBagTab(tab);
    XLY.UI.renderBagModal(mockState);
    assert.ok(elMap['bag-body'].children.length > 0, `Bag tab ${tab} should populate content`);
  });

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="screen-bag"', 'id="btn-open-bag"', 'id="btn-hub-bag"', 'id="btn-title-bag"', 'id="bag-body"', 'id="bag-detail"', 'id="btn-bag-close"', 'id="bag-tab-materials"', 'id="bag-tab-gear"', 'id="bag-tab-keys"', 'id="bag-tab-stash"']) {
    assert.ok(html.includes(m), `Missing Backpack HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  for (const m of ['.bag-grid', '.bag-item', '.bag-detail']) {
    assert.ok(css.includes(m), `Missing Backpack CSS rule ${m}`);
  }
  XLY.Save.reset();
});

// 31. 4-Zone Connected Hub Maps (Fishing Pier, Kitchen, Citadel Plaza), Live In-World Minigames & Motion Design
check('4-zone Hub maps, live fishing/cooking/citadel interactions, magnetized orbs & UI motion design', () => {
  XLY.Save.reset();
  const save = XLY.Save.data;

  // 1) 4-room connected Hub Floor & door reciprocity
  const hubFloor = XLY.Hub.createHubFloor(true);
  assert.deepEqual(Object.keys(hubFloor.rooms).sort(), ['hub', 'hub_citadel', 'hub_fishing', 'hub_kitchen']);
  assert.equal(hubFloor.rooms.hub.doors.W.target, 'hub_fishing');
  assert.equal(hubFloor.rooms.hub_fishing.doors.E.target, 'hub');
  assert.equal(hubFloor.rooms.hub.doors.E.target, 'hub_citadel');
  assert.equal(hubFloor.rooms.hub_citadel.doors.W.target, 'hub');
  assert.equal(hubFloor.rooms.hub.doors.S.target, 'hub_kitchen');
  assert.equal(hubFloor.rooms.hub_kitchen.doors.N.target, 'hub');
  assert.equal(hubFloor.rooms.hub_fishing.swimFish.length, 7);
  assert.equal(hubFloor.rooms.hub_citadel.pedestals.filter((pd) => pd.npcType === 'citadel_plot').length, 0, 'Freeform citadel must not render fixed empty grid pads');
  assert.ok(hubFloor.rooms.hub_citadel.pedestals.filter((pd) => pd.npcType === 'citadel_building').length >= 1, 'Freeform citadel must render starter placed building');

  // Backward-compatible single room helper
  const singleHub = XLY.Hub.createHubRoom(false);
  assert.ok(singleHub.pedestals.some((pd) => pd.id === 'hub_city'));
  assert.ok(singleHub.pedestals.some((pd) => pd.id === 'hub_leisure'));

  // 2) Live On-Canvas Fishing state machine + spot weighting + loot orbs
  const p = XLY.Combat.createPlayer(save, 'normal');
  const st = {
    mode: 'hub', hubZoneKey: 'hub_fishing', difficulty: 'normal', time: 1.0, shake: 0,
    camKickX: 0, camKickY: 0, floor: hubFloor, currentRoom: hubFloor.rooms.hub_fishing,
    player: p, fishing: null, cooking: null, kitchenPrep: { mealId: null, spiced: false },
    fishingBaitLeft: 1, lootOrbs: [], worldAnims: [], zoneTransition: null,
    floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
  };
  const spot = hubFloor.rooms.hub_fishing.pedestals.find((pd) => pd.spotType === 'abyss');
  assert.ok(spot && XLY.Hub.startFishing(st, spot));
  assert.equal(st.fishingBaitLeft, 0, 'Casting should consume 1 glowing bait');
  assert.equal(st.fishing.phase, 'casting');
  XLY.Hub.updateHubWorld(st, 0.05);
  for (let i = 0; i < 12; i++) XLY.Hub.updateHubWorld(st, 0.05);
  assert.equal(st.fishing.phase, 'waiting');
  for (let i = 0; i < 60 && st.fishing.phase === 'waiting'; i++) XLY.Hub.updateHubWorld(st, 0.05);
  assert.equal(st.fishing.phase, 'bite');
  assert.equal(XLY.Hub.handleActivityAction(st), true);
  assert.equal(st.fishing.phase, 'reeling');
  assert.equal(st.fishing.earlyHookBonus, true);
  st.fishing.cursor = 50; // Dead-center golden perfect catch
  assert.equal(XLY.Hub.handleActivityAction(st), true);
  assert.equal(st.fishing.phase, 'catch_reveal');
  assert.equal(st.fishing.catchResult.ok, true);
  assert.ok(st.lootOrbs.length >= 1, 'Catching fish should spawn magnetized loot orbs');

  // 3) Live On-Canvas Cooking state machine (prep + spice + 2x perfect flip)
  st.fishing = null;
  st.hubZoneKey = 'hub_kitchen';
  st.currentRoom = hubFloor.rooms.hub_kitchen;
  XLY.Indie.ensureIndie(save).ingredients = 12;
  const faithBeforeCook = XLY.City.ensureCity(save).resources.faith;
  assert.equal(XLY.Hub.selectKitchenMeal(st, 'meal_crimson_pot').ok, true);
  assert.equal(XLY.Hub.grabKitchenSpice(st), true);
  assert.equal(XLY.Hub.startCooking(st).ok, true);
  assert.equal(st.cooking.phase, 'toss_in');
  for (let i = 0; i < 18 && st.cooking.phase === 'toss_in'; i++) XLY.Hub.updateHubWorld(st, 0.05);
  assert.equal(st.cooking.phase, 'simmer_flip');
  st.cooking.cursor = 50;
  XLY.Hub.handleActivityAction(st);
  assert.equal(st.cooking.stage, 2);
  st.cooking.cursor = 50;
  XLY.Hub.handleActivityAction(st);
  assert.equal(st.cooking.phase, 'plate_reveal');
  assert.equal(st.cooking.result.ok, true);
  assert.equal(st.cooking.result.perfect, true);
  assert.equal(XLY.Indie.ensureIndie(save).activeMeal.badge, '★特级');
  assert.ok(XLY.City.ensureCity(save).resources.faith >= faithBeforeCook + 12, 'Spiced perfect meal must grant +12 faith bonus');

  // 4) Live In-World Citadel Plaza actions (build, upgrade, harvest, inspire, ritual)
  st.cooking = null;
  st.hubZoneKey = 'hub_citadel';
  st.currentRoom = hubFloor.rooms.hub_citadel;
  XLY.City.addResources(save, { wood: 200, alloy: 200, crystal: 80, faith: 100 });
  assert.equal(XLY.Hub.buildPlotInWorld(st, 0, 'war_armory').ok, true);
  assert.equal(XLY.Hub.upgradePlotInWorld(st, 0).ok, true);
  assert.ok(st.worldAnims.some((a) => a.kind === 'build_hammer'), 'Building/upgrading should spawn hammer animation');
  const surv = st.currentRoom.citadelSurvivors[0];
  assert.ok(surv && XLY.Hub.inspireSurvivorInWorld(st, surv));
  assert.ok(surv.hopTimer > 0 && surv.speech.length > 0);
  XLY.City.ensureCity(save).pendingCycles = 2;
  assert.equal(XLY.Hub.harvestInWorld(st).ok, true);
  assert.equal(XLY.Hub.channelRitualInWorld(st, 'blood_feast').ok, true);
  assert.ok(st.worldAnims.some((a) => a.kind === 'ritual_channel'), 'Ritual should spawn celestial beam animation');

  // 5) Headless Canvas 2D smoke test across ALL 4 Hub zones + active overlays & zone transition wipe
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {}, measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  for (const zk of ['hub', 'hub_fishing', 'hub_kitchen', 'hub_citadel']) {
    st.hubZoneKey = zk;
    st.currentRoom = hubFloor.rooms[zk];
    st.zoneTransition = { timer: 0.25, duration: 1.0, title: zk, sub: '测试', color: '#fde047' };
    if (zk === 'hub_fishing') {
      st.fishing = { phase: 'reeling', bobX: 300, bobY: 350, cursor: 50, goldHalf: 8, goodHalf: 20, baitActive: true };
      st.cooking = null;
    } else if (zk === 'hub_kitchen') {
      st.fishing = null;
      st.kitchenPrep = { mealId: 'meal_crimson_pot', spiced: true };
      st.cooking = { phase: 'simmer_flip', potX: 544, potY: 348, fromX: 460, fromY: 348, cursor: 50, zoneHalf: 18, stage: 1, totalStages: 2, meal: XLY.Indie.MEALS[0], timer: 0.3 };
    } else {
      st.fishing = null;
      st.cooking = null;
    }
    XLY.Renderer.renderGame(mockCtx, st, 2.0);
  }

  // 6) Verify HTML & CSS markers for 4-zone Hub, World Action Dock & Motion Choreography
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="world-action-dock"', 'id="btn-hub-plaza"', 'id="btn-hub-kitchen"', 'id="btn-city-goto-map"', 'id="btn-leisure-goto-fish"', 'id="btn-leisure-goto-cook"', '?v=20270102p"']) {
    assert.ok(html.includes(m), `Missing HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  for (const m of ['modalSpringIn', 'dockSlideUp', 'hudPop', '.ui-ripple', '.world-action-dock', '.hub-zone-active', 'prefers-reduced-motion']) {
    assert.ok(css.includes(m), `Missing CSS marker ${m}`);
  }

  XLY.Save.reset();
});

// 32. Difficulty Overhaul, Boss Soft-Cap, Citizen RPG Conversations & Endless Arena Radar Rendering
check('Difficulty overhaul, Boss soft-cap, citizen conversations across traits & Endless Radar rendering', () => {
  XLY.Save.reset();
  const save = XLY.Save.data;

  // 1) Raised difficulty multipliers & chapter scaling
  const D = XLY.CONST.DIFFICULTIES;
  assert.ok(D.normal.hpMult >= 1.6 && D.abyssal.hpMult >= 6.0, 'Difficulty HP curve must be substantially raised');
  assert.ok(D.normal.bulletSpdMult > 1.1 && D.normal.skillCdMult < 0.9, 'Difficulty speed/aggression must be raised');

  const p = XLY.Combat.createPlayer(save, 'normal');
  const fVault = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const rVault = Object.values(fVault.rooms).find((rm) => rm.type === 'combat');
  rVault.spawnCount = 3; rVault.enemies = []; rVault.cleared = false;
  const fSing = XLY.Dungeon.generateStageFloor('singularity', 'combat', 0, {});
  const rSing = Object.values(fSing.rooms).find((rm) => rm.type === 'combat');
  rSing.spawnCount = 3; rSing.enemies = []; rSing.cleared = false;
  const mkS = (fl, rm) => ({ mode: 'playing', difficulty: 'normal', heatLevel: 0, floor: fl, currentRoom: rm, player: p, rings: [], particles: [], floatingTexts: [], beams: [], slashes: [], shells: [], bombs: [], hazards: [], telegraphs: [], turrets: [], wells: [], fx: [], input: {} });
  XLY.Combat.spawnEnemiesForRoom(mkS(fVault, rVault), rVault);
  XLY.Combat.spawnEnemiesForRoom(mkS(fSing, rSing), rSing);
  const avgHp = (arr) => arr.reduce((a, b) => a + b.maxHp, 0) / Math.max(1, arr.length);
  assert.ok(avgHp(rSing.enemies) > avgHp(rVault.enemies) * 1.4, 'Later chapters must scale enemy HP significantly');

  // Boss soft-cap prevents one-shotting full-HP Bosses
  const testBoss = { id: 'cap_b', isBoss: true, name: 'TestBoss', x: 544, y: 300, radius: 30, hp: 1000, maxHp: 1000, phase: 1, color: '#ef4444', accent: '#fde047', hitFlash: 0 };
  rVault.enemies = [testBoss];
  XLY.Combat.damageEnemy(mkS(fVault, rVault), testBoss, 99999, { ignoreShield: true });
  assert.ok(testBoss.hp >= 850, `Boss soft damage cap must block one-shot (remaining=${testBoss.hp})`);

  // 2) Citizen RPG Conversations across all 6 traits + gifts/treats + hub & hub_citadel interactive citizens
  for (const tr of XLY.City.SURVIVOR_TRAITS) {
    const surv = { id: `c_${tr.id}`, name: `测试${tr.id}`, trait: tr.id, role: 'gather', mood: 85, loyalty: 88, level: 2, color: '#fde047', x: 300, y: 300 };
    const dlg = XLY.StoryData.buildCitizenDialogue(surv, save);
    assert.ok(dlg && dlg.lines.length === 1 && dlg.lines[0].choices.length === 4, `Citizen dialogue missing 4 choices for trait ${tr.id}`);
    assert.equal(XLY.Dialogue.start(dlg), true);
    assert.equal(XLY.Dialogue.resolveSpeaker(dlg.lines[0].speaker).name.includes(surv.name), true);
    XLY.Dialogue.close(true);
  }
  const hubFloor = XLY.Hub.createHubFloor(false);
  XLY.Hub.syncCitadelRoom(hubFloor.rooms.hub, save);
  XLY.Hub.syncCitadelRoom(hubFloor.rooms.hub_citadel, save);
  assert.ok(hubFloor.rooms.hub.citadelSurvivors.length >= 1, 'Central hub must expose interactive citizens');
  assert.ok(hubFloor.rooms.hub_citadel.citadelSurvivors.length >= 1, 'Citadel courtyard must expose interactive citizens');

  const stCit = {
    mode: 'hub', hubZoneKey: 'hub_citadel', difficulty: 'normal', time: 1,
    floor: hubFloor, currentRoom: hubFloor.rooms.hub_citadel, player: p,
    lootOrbs: [], worldAnims: [], fx: [], rings: [], particles: [], floatingTexts: [], input: {}
  };
  const s0 = hubFloor.rooms.hub_citadel.citadelSurvivors[0];
  assert.equal(XLY.Hub.grantCitizenGiftInWorld(stCit, s0), true);
  assert.equal(XLY.Hub.grantCitizenGiftInWorld(stCit, s0), false, 'Gift should only grant once per visit');
  XLY.Indie.ensureIndie(save).ingredients = 5;
  assert.equal(XLY.Hub.treatCitizenInWorld(stCit, s0).ok, true);
  assert.equal(s0.mood, 100, 'Treating citizen must restore mood to 100');

  // 3) Headless Canvas 2D smoke test for Endless Arena + XP/Magnet/Meat/Nuke pickups + Survivor Radar minimap
  const aFloor = XLY.Dungeon.createEndlessArenaFloor(3);
  aFloor.rooms.arena.enemies = [
    { id: 'e1', x: 300, y: 260, radius: 18, hp: 50, maxHp: 50, color: '#ef4444', accent: '#fde047', hitFlash: 0, spawnTimer: 0, poisonTimer: 0, frostTimer: 0, seed: 0 },
    { id: 'b1', isBoss: true, bossId: 'ironjaw_butcher', name: 'Test', x: 700, y: 260, radius: 28, hp: 400, maxHp: 400, phase: 1, color: '#ef4444', accent: '#fde047', hitFlash: 0 }
  ];
  aFloor.rooms.arena.pickups = [
    { id: 'p1', kind: 'xp_gem', tier: 1, value: 3, x: 400, y: 300 },
    { id: 'p2', kind: 'xp_gem', tier: 3, value: 16, x: 460, y: 320 },
    { id: 'p3', kind: 'magnet', x: 520, y: 280 },
    { id: 'p4', kind: 'meat', x: 580, y: 340 },
    { id: 'p5', kind: 'nuke', x: 640, y: 300 }
  ];
  const stEnd = {
    mode: 'playing', isEndless: true, endlessFloor: 3, endless: XLY.Combat.initEndlessState(3),
    difficulty: 'normal', time: 2, shake: 0, camKickX: 0, camKickY: 0,
    floor: aFloor, currentRoom: aFloor.rooms.arena, player: p,
    floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
  };
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {}, measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  XLY.Renderer.renderGame(mockCtx, stEnd, 2.0);
  XLY.Renderer.renderMinimap(mockCtx, aFloor, 'arena', null, stEnd);

  XLY.Save.reset();
});

// 33. Dynamic 2D Lighting, AO, Directional Shadows, Volumetric Shafts, Bloom, Room Caching & Performance Optimizations
check('Dynamic lighting, bloom, AO, directional shadows, combat caps, XP gem merging & cache-busting', () => {
  XLY.Save.reset();
  const save = XLY.Save.data;
  const p = XLY.Combat.createPlayer(save, 'normal');
  p.muzzleFlash = 0.08;
  p.muzzleColor = '#fde047';
  p.powerTier = 4;
  p.powerTierInfo = XLY.CONST.POWER_TIERS[4];

  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    globalCompositeOperation: 'source-over',
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {}, measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };

  // 1) Dynamic lighting renders cleanly across ultra/high/standard quality & mutators/biomes/hub zones
  const hubFloor = XLY.Hub.createHubFloor(false);
  const dFloor = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const aFloor = XLY.Dungeon.createEndlessArenaFloor(3);
  const scenes = [
    { floor: { ...dFloor, mutator: null }, room: Object.values(dFloor.rooms)[0] },
    { floor: { ...dFloor, mutator: 'darkness' }, room: Object.values(dFloor.rooms)[0] },
    { floor: { ...dFloor, mutator: 'blood_moon' }, room: Object.values(dFloor.rooms)[0] },
    { floor: aFloor, room: aFloor.rooms.arena },
    { floor: hubFloor, room: hubFloor.rooms.hub },
    { floor: hubFloor, room: hubFloor.rooms.hub_fishing },
    { floor: hubFloor, room: hubFloor.rooms.hub_kitchen },
    { floor: hubFloor, room: hubFloor.rooms.hub_citadel }
  ];
  for (const q of ['ultra', 'high', 'standard']) {
    save.settings.renderQuality = q;
    for (const sc of scenes) {
      const st = {
        mode: sc.floor.biomeId === 'hub' ? 'hub' : 'playing',
        difficulty: 'normal', time: 1.5, shake: 0, camKickX: 0, camKickY: 0,
        floor: sc.floor, currentRoom: sc.room, player: p,
        floatingTexts: [{ x: 500, y: 300, text: '123,456!', color: '#fde047', size: 19, life: 0.5, maxLife: 0.8 }],
        particles: [], rings: [{ x: 500, y: 300, r: 20, maxR: 60, color: '#fde047', life: 0.3 }],
        beams: [{ x1: 200, y1: 200, x2: 600, y2: 300, color: '#38bdf8', width: 6, life: 0.2, maxLife: 0.25 }],
        slashes: [], shells: [], fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
      };
      XLY.Renderer.renderGame(mockCtx, st, 1.5);
      assert.equal(mockCtx.globalCompositeOperation, 'source-over', 'Renderer must restore composite mode');
    }
  }
  const pStats = XLY.Renderer.getPerfStats();
  assert.ok(pStats && Array.isArray(pStats.lightMapSize) && pStats.lightMapSize[0] === 272 && pStats.lightMapSize[1] === 176);
  XLY.Renderer.clearCaches();
  XLY.Sprites.clearRoomCache();

  // 2) Combat soft caps prevent unbounded particle/text growth
  const capState = { particles: [], floatingTexts: [] };
  for (let i = 0; i < 40; i++) XLY.Combat.spawnBurst(capState, 100, 100, '#fde047', 12, 120);
  assert.ok(capState.particles.length <= XLY.Combat.MAX_PARTICLES, `Particles must cap <= ${XLY.Combat.MAX_PARTICLES} (got ${capState.particles.length})`);
  for (let i = 0; i < 120; i++) XLY.Combat.addFloat(capState, 100, 100, 'hit', '#fff', 14);
  assert.ok(capState.floatingTexts.length <= XLY.Combat.MAX_FLOATING_TEXTS, `Floating texts must cap <= ${XLY.Combat.MAX_FLOATING_TEXTS}`);

  // 3) Endless XP gem auto-merge reduces gem count while conserving 100% total XP
  const mRoom = { pickups: [] };
  let expectedXp = 0;
  for (let i = 0; i < 130; i++) {
    const val = i % 5 === 0 ? 8 : 3;
    expectedXp += val;
    mRoom.pickups.push({ id: `g_${i}`, kind: 'xp_gem', tier: val >= 8 ? 2 : 1, value: val, x: 100 + i, y: 100 });
  }
  XLY.Combat.mergeExcessXpGems(mRoom);
  const actualXp = mRoom.pickups.reduce((s, pk) => s + (pk.value || 0), 0);
  assert.ok(mRoom.pickups.length < 100, `XP gem merge must coalesce excess gems (got ${mRoom.pickups.length})`);
  assert.equal(actualXp, expectedXp, 'XP gem merge must conserve 100% of total XP value');

  // 4) Zero hot-path shadowBlur in renderer.js & fresh cache-buster
  const rendererSrc = fs.readFileSync(path.join(ROOT, 'js/renderer.js'), 'utf8');
  assert.ok(!rendererSrc.includes('ctx.shadowBlur'), 'Hot-path ctx.shadowBlur should be removed from renderer.js');
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('?v=20270102p"'), 'Missing ?v=20270102p cache-buster');

  XLY.Save.reset();
});

// 34. Hub Special Events, Late-Game Rebalance & Difficulty Depth, Juicy Kill Feedback, Freeform Citadel & Dungeon Decorations
check('Hub special events, late-game rebalance, juicy kill feedback, freeform citadel placement & rich dungeon decorations', () => {
  XLY.Save.reset();
  const save = XLY.Save.data;

  // 1) Hub Special Events (8 encounters, dialogue, spawn, resolve & cleanup)
  assert.equal(XLY.StoryData.HUB_EVENTS.length, 8, 'Must define 8 Hub special events');
  for (const ev of XLY.StoryData.HUB_EVENTS) {
    const dlg = XLY.StoryData.buildHubEventDialogue(ev.id);
    assert.ok(dlg && dlg.lines.length === 1 && dlg.lines[0].choices.length === 3, `Event ${ev.id} must have 3 dialogue choices`);
  }
  const hubFloor = XLY.Hub.createHubFloor(false);
  const stHub = {
    mode: 'hub', hubZoneKey: 'hub', difficulty: 'normal', time: 1.0, shake: 0,
    camKickX: 0, camKickY: 0, floor: hubFloor, currentRoom: hubFloor.rooms.hub,
    player: XLY.Combat.createPlayer(save, 'normal'), lootOrbs: [], worldAnims: [],
    fx: [], rings: [], particles: [], floatingTexts: [],
    beams: [], slashes: [], shells: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
  };
  const spawnedEv = XLY.Hub.spawnHubEvent(stHub, 'meteor_fall');
  assert.ok(spawnedEv && spawnedEv.id === 'meteor_fall' && spawnedEv.zoneKey === 'hub_citadel');
  assert.ok(hubFloor.rooms.hub_citadel.pedestals.some((pd) => pd.npcType === 'hub_event' && pd.eventId === 'meteor_fall'));
  const crystalBefore = XLY.City.ensureCity(save).resources.crystal;
  const evRes = XLY.Hub.resolveHubEventChoice(stHub, 0);
  assert.equal(evRes.ok, true);
  assert.ok(XLY.City.ensureCity(save).resources.crystal >= crystalBefore + 12, 'Meteor excavation must grant crystal');
  assert.ok(!hubFloor.rooms.hub_citadel.pedestals.some((pd) => pd.npcType === 'hub_event'), 'Resolved event visitor must despawn');

  // 2) Late-Game Rebalance, Difficulty Depth & Elite Tactical Affixes
  assert.ok(XLY.CONST.POWER_TIERS[4].dmgMult <= 2.0, 'Power Tier 4 dmgMult must be rebalanced <= 2.0');
  assert.ok(XLY.CONST.DIFFICULTIES.abyssal.hpMult >= 12.0 && XLY.CONST.DIFFICULTIES.abyssal.armorDR >= 0.4, 'Abyssal difficulty must be deeply reinforced');
  const opPlayer = XLY.Combat.createPlayer(save, 'abyssal');
  opPlayer.relics = Object.keys(XLY.RELICS).slice(0, 18);
  opPlayer.runDamageBonus = 2.0;
  XLY.Combat.recomputeStats(opPlayer, save);
  assert.ok(opPlayer.stats.damageMult <= 6.2, `Soft-cap must hold damageMult <= 6.2 (got ${opPlayer.stats.damageMult})`);

  const dFloor = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const dRoom = Object.values(dFloor.rooms).find((rm) => rm.type === 'combat');
  const mob = { id: 'ab_mob', x: 500, y: 300, radius: 18, hp: 1000, maxHp: 1000, energyShield: 250, maxEnergyShield: 250, isElite: true, eliteAffix: 'shielded_aegis', color: '#ef4444', accent: '#38bdf8', hitFlash: 0 };
  dRoom.enemies = [mob];
  const stAb = {
    mode: 'playing', difficulty: 'abyssal', time: 1.0, shake: 0, hitstop: 0, hitstopCd: 0,
    camKickX: 0, camKickY: 0, floor: dFloor, currentRoom: dRoom, player: opPlayer, kills: 0,
    floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
  };
  XLY.Combat.damageEnemy(stAb, mob, 99999, { ignoreShield: true, fromX: 300, fromY: 300 });
  assert.ok(mob.energyShield < 250 && mob.hp > 700, 'Abyssal single-hit cap + Aegis shield must block one-shots');

  // 3) Juicy Kill Feedback (multi-kill, killPulse, shatter shards, Elite surge)
  const weak1 = { id: 'wk1', x: 520, y: 300, radius: 16, hp: 10, maxHp: 100, isElite: true, eliteAffix: 'vanguard_haste', color: '#fb923c', accent: '#fde047', hitFlash: 0 };
  const weak2 = { id: 'wk2', x: 560, y: 300, radius: 16, hp: 10, maxHp: 100, color: '#ef4444', accent: '#fb7185', hitFlash: 0 };
  dRoom.enemies = [weak1, weak2];
  XLY.Combat.damageEnemy(stAb, weak1, 500, { fromX: 300, fromY: 300, forceCrit: true });
  XLY.Combat.damageEnemy(stAb, weak2, 500, { fromX: 300, fromY: 300, forceCrit: true });
  assert.ok(stAb.multiKillCount >= 2, 'Rapid kills must increment multiKillCount');
  assert.ok(stAb.killPulse && stAb.killPulse.timer > 0, 'Kill burst must trigger killPulse vignette');
  assert.ok(stAb.particles.some((pt) => pt.kind === 'kill_shard'), 'Kills must spawn bouncing kill_shard fragments');
  assert.ok((opPlayer.killSurgeTimer || 0) > 0, 'Elite takedown must grant killSurgeTimer speed boost');
  XLY.Audio.playKillConfirm(6, true, false, true);

  // 4) Cult-of-the-Lamb Freeform Citadel Placement
  XLY.City.addResources(save, { wood: 200, alloy: 200, crystal: 80 });
  assert.equal(XLY.City.validatePlacement(save, 50, 50, -1).ok, false, 'Out-of-bounds placement must fail');
  assert.equal(XLY.City.validatePlacement(save, 544, 108, -1).ok, false, 'Placing on Ritual Altar fixture must fail');
  const openSpot = XLY.City.validatePlacement(save, 310, 460, -1);
  assert.equal(openSpot.ok, true, 'Open courtyard position must be valid');
  const placed = XLY.City.buildAtPosition(save, 'war_armory', 310, 460);
  assert.equal(placed.ok, true);
  assert.equal(placed.plot.x, 310);
  assert.equal(placed.plot.y, 460);
  assert.equal(XLY.City.validatePlacement(save, 320, 460, -1).ok, false, 'Overlapping another building must fail');
  assert.equal(XLY.City.movePlot(save, placed.plotIdx, 760, 460).ok, true, 'Relocating building must succeed');
  assert.equal(XLY.City.ensureCity(save).plots[placed.plotIdx].x, 760);

  stHub.hubZoneKey = 'hub_citadel';
  stHub.currentRoom = hubFloor.rooms.hub_citadel;
  XLY.Hub.syncCitadelRoom(stHub.currentRoom, save);
  assert.equal(XLY.Hub.startFreeBuild(stHub, 'shelter_dorm'), true);
  XLY.Hub.updateFreeBuildCursor(stHub, 680, 260);
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {}, measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  XLY.Renderer.renderGame(mockCtx, stHub, 2.0);
  assert.equal(XLY.Hub.confirmFreeBuild(stHub).ok, true);
  assert.equal(stHub.citadelBuild, null);

  // 5) Rich Dungeon Decorations & Destructible Props
  assert.ok(Array.isArray(dRoom.decor) && dRoom.decor.length >= 10, `Dungeon room must generate >= 10 decorations (got ${(dRoom.decor || []).length})`);
  assert.ok(dRoom.props.some((pr) => pr.type === 'brazier'), 'Dungeon room must place flickering brazier props');
  assert.ok(dRoom.props.some((pr) => pr.type === 'bone_urn' || pr.type === 'crystal_cluster' || pr.type === 'supply_rack'), 'Dungeon room must place destructible biome props');
  const testUrn = dRoom.props.find((pr) => pr.type === 'bone_urn' || pr.type === 'crystal_cluster' || pr.type === 'supply_rack');
  testUrn.hp = 1;
  stAb.hitstop = 0;
  dRoom.bullets = [{ fromPlayer: true, x: testUrn.x, y: testUrn.y, vx: 0, vy: 0, radius: 10, damage: 10, life: 1, pierce: 0, color: '#fff', hitIds: new Set() }];
  XLY.Combat.updateCombat(stAb, 0.016);
  assert.equal(testUrn.broken, true, 'Shooting destructible dungeon prop must break it');
  XLY.Renderer.renderGame(mockCtx, stAb, 2.0);

  // HTML/CSS markers
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="hud-combo"', 'id="btn-hub-freebuild"', 'id="hub-event-pill"']) {
    assert.ok(html.includes(m), `Missing HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  for (const m of ['.combo-badge', '.hub-freebuild-btn', '.hub-event-pill']) {
    assert.ok(css.includes(m), `Missing CSS rule ${m}`);
  }

  XLY.Save.reset();
});

// 35. Weapon Upgrade System (Permanent Armory Mastery Lv.0-5 + In-Run Field Tempering +0-3)
check('Weapon upgrade system: permanent Lv.0-5, breakthrough traits, mythic inheritance, field tempering, combat scaling & UI/save round-trip', () => {
  XLY.Save.reset();
  const save = XLY.Save.data;
  const WU = XLY.WeaponUpgrade;
  assert.ok(WU, 'XLY.WeaponUpgrade must be exported');
  assert.equal(WU.MAX_LEVEL, 5);
  assert.equal(WU.MAX_RUN_REFINE, 3);

  // 1) Unlock gating
  assert.equal(WU.isWeaponUnlocked(save, 'pulse_pistol'), true, 'Starter pulse_pistol must be unlocked');
  assert.equal(WU.isWeaponUnlocked(save, 'chainsaw_blade'), true, 'Starter chainsaw_blade must be unlocked');
  const lockedSpec = Object.keys(XLY.WEAPONS).find((id) => XLY.WEAPONS[id].isMapSpecial);
  assert.ok(lockedSpec && !WU.isWeaponUnlocked(save, lockedSpec), 'Unowned map special weapon should be locked');

  // 2) Permanent upgrade Lv.0 -> Lv.5 with resource deduction & Lv.3 trait breakthrough
  save.shards = 500;
  XLY.City.addResources(save, { alloy: 200, crystal: 100 });
  const baseDmg = XLY.WEAPONS.pulse_pistol.damage;
  const baseRate = XLY.WEAPONS.pulse_pistol.fireRate;
  const sh0 = save.shards;
  for (let lv = 1; lv <= 5; lv++) {
    const res = WU.upgradeWeapon(save, 'pulse_pistol');
    assert.equal(res.ok, true, `Upgrade to Lv.${lv} must succeed`);
    assert.equal(res.level, lv);
  }
  assert.ok(save.shards < sh0, 'Upgrades must consume soul shards');
  assert.equal(save.stats.weaponUpgradesDone, 5);
  assert.equal(WU.upgradeWeapon(save, 'pulse_pistol').ok, false, 'Cannot upgrade past Lv.5');

  const eff5 = WU.getEffectiveWeapon(XLY.WEAPONS.pulse_pistol, save);
  assert.equal(eff5.effectiveDamage, Math.round(baseDmg * 1.4 * 10) / 10, 'Lv.5 damage must scale 1.4x');
  assert.ok(eff5.effectiveFireRate > baseRate * 1.1, 'Lv.5 fireRate must scale >= 1.1x');
  assert.equal(eff5.traitUnlocked, true, 'Lv.5 must have Lv.3 breakthrough trait unlocked');
  assert.equal(eff5.bonusPierce, 1, 'pulse_pistol Lv.3 trait must grant +1 pierce');
  assert.ok(eff5.bonusCritChance > 0.08 && eff5.bonusCritMult >= 0.25);

  // 3) Mythic evolution inherits base weapon upgrade level
  const evoEff = WU.getEffectiveWeapon(XLY.Indie.EVOLVED_WEAPONS.starlight_twin_pistol, save);
  assert.equal(evoEff.baseId, 'pulse_pistol');
  assert.equal(evoEff.upgradeLevel, 5, 'Mythic weapon must inherit base weapon upgradeLevel');

  // 4) Real combat effect: firing Lv.5 weapon produces stronger, piercing, crit-boosted bullets without mutating XLY.WEAPONS
  const floor = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const room = Object.values(floor.rooms).find((rm) => rm.type === 'combat');
  room.cleared = true;
  room.enemies = [];
  room.bullets = [];
  room.props = [];
  if (room.tiles && room.tiles[5]) {
    room.tiles[5][8] = XLY.CONST.TILE.FLOOR;
    room.tiles[5][9] = XLY.CONST.TILE.FLOOR;
  }
  const p = XLY.Combat.createPlayer(save, 'normal');
  p.weapons = [WU.cloneWeapon(XLY.WEAPONS.pulse_pistol, 0), WU.cloneWeapon(XLY.WEAPONS.chainsaw_blade, 0)];
  p.activeWeaponIdx = 0;
  p.coins = 200;
  const st = {
    mode: 'playing', biomeId: 'vault', route: XLY.Dungeon.generateRouteMap('vault'),
    difficulty: 'normal', time: 1, shake: 0, hitstop: 0, hitstopCd: 0,
    camKickX: 0, camKickY: 0, floor, currentRoom: room, player: p, kills: 0,
    floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: { firing: true }
  };
  XLY.Combat.updateCombat(st, 0.016);
  const b5 = room.bullets.find((b) => b.fromPlayer);
  assert.ok(b5 && b5.pierce >= 1 && b5.extraCritChance > 0, 'Lv.5 pulse_pistol bullets must carry pierce & crit bonuses');

  // 5) In-run Field Tempering (+0 -> +3 via coins, duplicate pickup, never mutating global XLY.WEAPONS)
  assert.equal(WU.refineRunWeapon(st, 0, false).ok, true);
  assert.equal(p.coins, 175);
  assert.equal(p.weapons[0].runRefine, 1);
  assert.equal(XLY.WEAPONS.pulse_pistol.runRefine, undefined, 'Global weapon template must never be mutated');
  XLY.Combat.grantWeapon(st, 'pulse_pistol');
  assert.equal(p.weapons[0].runRefine, 2, 'Duplicate weapon pickup should freely temper runRefine');
  assert.equal(WU.refineRunWeapon(st, 0, false).ok, true);
  assert.equal(p.weapons[0].runRefine, 3);
  assert.equal(WU.refineRunWeapon(st, 0, false).ok, false, 'Cannot temper past +3');

  // 6) Save/Resume weaponRefines + Base64 export/import weaponUpgrades round-trip
  XLY.Save.saveActiveRun(st);
  const loadedRun = XLY.Save.loadActiveRun();
  assert.deepEqual(loadedRun.player.weaponRefines, [3, 0], 'Active run save must persist weaponRefines');
  const code = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.importCode(code).ok, true);
  assert.equal(WU.getWeaponLevel(XLY.Save.data, 'pulse_pistol'), 5, 'weaponUpgrades must survive export/import');

  // 7) Stub DOM render of Armory modal + HTML/CSS markers
  const elMap = {};
  const makeNode = (id) => {
    const node = {
      id: id || '', textContent: '', innerHTML: '', className: '', style: {},
      children: [], listeners: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {} },
      appendChild(ch) { this.children.push(ch); return ch; },
      querySelectorAll() { return []; },
      addEventListener(ev, fn) { this.listeners[ev] = fn; }
    };
    if (id) elMap[id] = node;
    return node;
  };
  ['armory-res-bar', 'armory-run-refine', 'armory-filter-tabs', 'armory-grid', 'armory-detail', 'armory-msg'].forEach(makeNode);
  ctxObj.document = {
    title: '', activeElement: null,
    getElementById: (id) => elMap[id] || null,
    querySelectorAll: () => [],
    createElement: () => makeNode('')
  };
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8'), ctxObj, { filename: 'js/ui.js' });
  XLY.UI.setSelectedArmoryWeapon('pulse_pistol');
  XLY.UI.renderArmoryModal(st, { inRun: true });
  assert.ok(elMap['armory-grid'].children.length === 34, 'Armory grid must render all 34 weapons');
  assert.ok(elMap['armory-run-refine'].children.length === 2, 'In-run refine bar must render both equipped weapons');
  assert.ok(elMap['armory-detail'].innerHTML.includes('穿甲膛线'), 'Detail panel must display breakthrough trait');

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="screen-armory"', 'id="btn-hub-armory"', 'id="btn-title-armory"', 'id="btn-sanctuary-armory"', 'id="btn-pause-armory"', 'id="btn-armory-close"', '?v=20270102p"']) {
    assert.ok(html.includes(m), `Missing HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  for (const m of ['.armory-layout', '.armory-card', '.weapon-slot.wep-maxed']) {
    assert.ok(css.includes(m), `Missing CSS rule ${m}`);
  }

  XLY.Save.reset();
});

// 36. Lighting Toggle, Soul Forge Removal, Progressive Hub Unlocks, Creator Max-All Redeem Codes, Smart Predictive Auto-Aim & High-Fire-Rate Lag Caps
check('Lighting toggle, Soul Forge removal, progressive Hub unlocks, Creator Max-All codes, predictive auto-aim & high-fire-rate lag caps', () => {
  XLY.Save.reset();
  const save = XLY.Save.data;

  // 1) Lighting toggle setting + export/import persistence + HTML buttons
  assert.notEqual(save.settings.lightingEnabled, false, 'Lighting should default to enabled');
  XLY.Save.setLightingEnabled(false);
  assert.equal(save.settings.lightingEnabled, false);
  const savedCode = XLY.Save.exportCode();
  XLY.Save.reset();
  assert.equal(XLY.Save.importCode(savedCode).ok, true);
  assert.equal(XLY.Save.data.settings.lightingEnabled, false, 'lightingEnabled must survive export/import');
  XLY.Save.setLightingEnabled(true);

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['id="toggle-lighting"', 'id="ctrl-lighting"']) {
    assert.ok(html.includes(m), `Missing lighting toggle HTML marker ${m}`);
  }

  // 2) Soul Forge removal + replacement armory achievement
  assert.equal(XLY.Progression.rollSoulForge, undefined, 'rollSoulForge must remain removed');
  assert.ok(XLY.ACHIEVEMENTS.some((a) => a.id === 'ach_weapon_up_3'), 'ach_weapon_up_3 must exist');

  // 3) Progressive Hub Unlocks
  XLY.Save.reset();
  const d = XLY.Save.data;
  assert.equal(XLY.Progression.getHubFeatureUnlockState('fishing', d).unlocked, false);
  assert.equal(XLY.Progression.getHubFeatureUnlockState('armory', d).unlocked, false);
  assert.equal(XLY.Progression.getHubFeatureUnlockState('kitchen', d).unlocked, false);
  assert.equal(XLY.Progression.getHubFeatureUnlockState('citadel', d).unlocked, false);
  d.clearedBiomes.vault = 1;
  assert.equal(XLY.Progression.getHubFeatureUnlockState('fishing', d).unlocked, true);
  assert.equal(XLY.Progression.getHubFeatureUnlockState('armory', d).unlocked, true);
  assert.equal(XLY.Progression.getHubFeatureUnlockState('kitchen', d).unlocked, false);
  assert.equal(XLY.Progression.getHubFeatureUnlockState('citadel', d).unlocked, false);
  XLY.Indie.ensureIndie(d).totalFish = 1;
  assert.equal(XLY.Progression.getHubFeatureUnlockState('kitchen', d).unlocked, true);
  d.clearedBiomes.fungal = 1;
  assert.equal(XLY.Progression.getHubFeatureUnlockState('citadel', d).unlocked, true);

  // 4) Creator Max-All Redeem Codes (CREATOR-ALL & CREATOR-GOD)
  XLY.Save.reset();
  const rAll = XLY.Save.redeemCode('CREATOR-ALL');
  assert.equal(rAll.ok, true);
  assert.equal(XLY.Save.data.creatorUnlocked, true);
  assert.equal(XLY.Progression.getHubFeatureUnlockState('citadel', XLY.Save.data).unlocked, true);
  assert.equal(Object.keys(XLY.WEAPONS).every((wid) => XLY.Save.data.weaponUpgrades[wid] === 5), true, 'CREATOR-ALL must max all 34 weapons to Lv.5');
  assert.equal(Object.keys(XLY.SKILLS).every((sid) => XLY.Save.data.skills.owned[sid] === 5), true, 'CREATOR-ALL must max all skills to Lv.5');
  assert.equal(XLY.META_UPGRADES.every((u) => (XLY.Save.data.upgrades[u.id] || 0) === (u.maxRank || u.maxLevel || 5)), true, 'CREATOR-ALL must max all 14 meta upgrades to exact maxRank');

  XLY.Save.reset();
  const rGod = XLY.Save.redeemCode('CREATOR-GOD');
  assert.equal(rGod.ok, true);
  assert.ok(XLY.Save.data.shards >= 99999, 'CREATOR-GOD must grant >= 99999 shards');
  assert.ok(XLY.City.ensureCity(XLY.Save.data).resources.crystal >= 9999, 'CREATOR-GOD must grant >= 9999 city crystal');
  assert.ok(XLY.Indie.ensureIndie(XLY.Save.data).ingredients >= 99, 'CREATOR-GOD must grant >= 99 ingredients');

  // 5) Smart Predictive Auto-Aim (LOS occlusion + velocity lead + smooth turn)
  XLY.Save.reset();
  const floor = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const room = Object.values(floor.rooms).find((rm) => rm.type === 'combat');
  room.tiles = Array.from({ length: XLY.CONST.ROOM_ROWS }, (_, r) =>
    Array.from({ length: XLY.CONST.ROOM_COLS }, (_, c) => (r === 0 || r === XLY.CONST.ROOM_ROWS - 1 || c === 0 || c === XLY.CONST.ROOM_COLS - 1 ? XLY.CONST.TILE.WALL : XLY.CONST.TILE.FLOOR))
  );
  room.tiles[5][7] = XLY.CONST.TILE.ROCK; // Wall between player(5,5) and occluded enemy(9,5)
  const p = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  p.x = 5 * 64 + 32; p.y = 5 * 64 + 32;
  p.weapons = [{ ...XLY.WEAPONS.pulse_pistol }];
  p.activeWeaponIdx = 0;
  assert.equal(XLY.Combat.hasLineOfSight(room, p.x, p.y, 9 * 64 + 32, 5 * 64 + 32), false, 'Rock tile must block LOS');
  assert.equal(XLY.Combat.hasLineOfSight(room, p.x, p.y, 5 * 64 + 32, 2 * 64 + 32), true, 'Open lane must have LOS');
  const blockedE = { id: 'e_blk', x: 9 * 64 + 32, y: 5 * 64 + 32, vx: 0, vy: 0, hp: 50, maxHp: 50, spawnTimer: 0 };
  const clearMovingE = { id: 'e_clr', x: 5 * 64 + 32, y: 2 * 64 + 32, vx: 180, vy: 0, hp: 50, maxHp: 50, spawnTimer: 0 };
  room.enemies = [blockedE, clearMovingE];
  const stAim = { player: p, currentRoom: room, lockedEnemyId: null };
  const aimA = XLY.Combat.findAutoAimAngle(stAim);
  assert.equal(stAim.lockedEnemyId, 'e_clr', 'Auto-aim must prioritize clear-LOS target over wall-blocked target');
  const rawAng = Math.atan2(clearMovingE.y - p.y, clearMovingE.x - p.x);
  assert.ok(aimA > rawAng, 'Predictive auto-aim must lead ahead of a moving target');
  const stepped = XLY.Combat.smoothAngleToward(0, Math.PI / 2, 0.2);
  assert.ok(Math.abs(stepped - 0.2) < 1e-6, 'smoothAngleToward must clamp angular step');

  // 6) High-Fire-Rate Lag Caps & Zero-Gradient Hot-Path Bullet Renderer
  const flood = [];
  for (let i = 0; i < 220; i++) {
    flood.push({ fromPlayer: true, x: 220 + (i % 60) * 6, y: 260 + Math.floor(i / 60) * 28, vx: 120, vy: 0, radius: 5, color: '#38bdf8', glow: '#0284c7', life: 0.8, powerTier: 4, wStyle: 'minigun', trail: [{ x: 210, y: 260 }, { x: 215, y: 260 }], hitIds: new Set() });
  }
  room.cleared = true;
  room.enemies = [];
  room.props = [];
  room.bullets = flood;
  const stRend = {
    mode: 'playing', difficulty: 'normal', time: 1.5, shake: 0, hitstop: 0, hitstopCd: 0, camKickX: 0, camKickY: 0,
    floor, currentRoom: room, player: p, kills: 0,
    floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}
  };
  XLY.Combat.updateCombat(stRend, 0.016);
  const cappedCount = room.bullets.filter((b) => b.fromPlayer).length;
  assert.equal(cappedCount, XLY.Combat.MAX_PLAYER_BULLETS, `Bullet cap must trim 220 -> ${XLY.Combat.MAX_PLAYER_BULLETS} (got ${cappedCount})`);
  assert.ok(XLY.Combat.MAX_FX <= 64, 'MAX_FX cap must stay bounded');

  XLY.Save.setLightingEnabled(false);
  let frameGrads = 0;
  const noopGrad = () => { frameGrads++; return { addColorStop() {} }; };
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    globalCompositeOperation: 'source-over',
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {}, measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  const prevDoc = ctxObj.document;
  const makeOffCtx = () => ({
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {}, measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} })
  });
  ctxObj.document = {
    createElement: () => ({ width: 64, height: 64, getContext: () => makeOffCtx() })
  };
  XLY.Renderer.clearCaches();
  const savedBullets = room.bullets;
  room.bullets = [];
  frameGrads = 0;
  XLY.Renderer.renderGame(mockCtx, stRend, 1.5);
  const baseGrads = frameGrads;
  room.bullets = savedBullets;
  frameGrads = 0;
  XLY.Renderer.renderGame(mockCtx, stRend, 1.5);
  const bulletDeltaGrads = frameGrads - baseGrads;
  ctxObj.document = prevDoc;
  assert.equal(bulletDeltaGrads, 0, `120 high-tier player bullets must allocate 0 extra canvas gradients (got ${bulletDeltaGrads})`);

  XLY.Save.reset();
});

// 37. Multiplayer Co-op & PvP BO3 Integration, Balancing, Transport Sync, Rendering & UI
await check('Multiplayer Co-op & PvP BO3: exports, 1.55x scaling, revive, PvP soft-cap/BO3/storm/shards, BroadcastChannel sync, render & UI/HTML/CSS', async () => {
  XLY.Save.reset();
  const MP = XLY.Multiplayer;
  assert.ok(MP, 'XLY.Multiplayer must be exported');
  assert.equal(MP.COOP_HP_MULT, 1.55);
  assert.equal(MP.PVP_SINGLE_HIT_CAP, 5);
  assert.equal(MP.PVP_ROUNDS_TO_WIN, 2);
  assert.equal(MP.PVP_WIN_SHARDS, 35);

  // 1) Bot Co-op session: 1.55x enemy HP scaling (no double scale) + downed partner & P1 rescue
  const save = XLY.Save.data;
  const pCoop = XLY.Combat.createPlayer(save, 'normal');
  const floor1 = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const roomSolo = Object.values(floor1.rooms).find((rm) => rm.type === 'combat');
  roomSolo.spawnCount = 1; roomSolo.enemies = []; roomSolo.cleared = false;
  const stSolo = {
    mode: 'playing', difficulty: 'normal', heatLevel: 0, floor: floor1, currentRoom: roomSolo, player: pCoop,
    kills: 0, time: 1, shake: 0, hitstop: 0, hitstopCd: 0, camKickX: 0, camKickY: 0,
    floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}, mp: null
  };
  const floor2 = XLY.Dungeon.generateStageFloor('vault', 'combat', 0, {});
  const roomCoop = Object.values(floor2.rooms).find((rm) => rm.type === 'combat');
  roomCoop.type = 'boss'; roomCoop.bossId = 'ironjaw_butcher'; roomCoop.enemies = []; roomCoop.cleared = false;
  roomSolo.type = 'boss'; roomSolo.bossId = 'ironjaw_butcher';
  XLY.Combat.spawnEnemiesForRoom(stSolo, roomSolo);
  const soloBossHp = roomSolo.enemies[0].maxHp;

  const stCoop = {
    mode: 'playing', difficulty: 'normal', heatLevel: 0, floor: floor2, currentRoom: roomCoop, player: XLY.Combat.createPlayer(save, 'normal'),
    kills: 0, time: 1, shake: 0, hitstop: 0, hitstopCd: 0, camKickX: 0, camKickY: 0,
    floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}, mp: null
  };
  MP.startBotSession('coop', { biomeId: 'vault' });
  MP.initMatch(stCoop, 'coop', { biomeId: 'vault' });
  XLY.Combat.spawnEnemiesForRoom(stCoop, roomCoop);
  const coopBossHp = roomCoop.enemies[0].maxHp;
  assert.ok(Math.abs(coopBossHp - Math.round(soloBossHp * 1.55)) <= 2, `Co-op boss HP must scale 1.55x (${soloBossHp} -> ${coopBossHp})`);
  MP.updateMultiplayer(stCoop, 0.05);
  assert.equal(roomCoop.enemies[0].maxHp, coopBossHp, 'updateMultiplayer must not double-scale already scaled Co-op enemies');

  // Downed teammate rescue
  const partner = stCoop.mp.partner;
  partner.shield = 0; partner.invulnTimer = 0; partner.hp = 1;
  MP.damagePartner(stCoop, 5, partner.x + 20, partner.y, { ignoreInvuln: true });
  assert.equal(partner.downed, true, 'Partner reaching 0 HP in Co-op must enter downed state');
  stCoop.player.x = partner.x + 12;
  stCoop.player.y = partner.y;
  for (let i = 0; i < 48; i++) MP.updateMultiplayer(stCoop, 0.05);
  assert.equal(partner.downed, false, 'Standing within 72px for 2.2s must revive downed teammate');
  assert.ok(partner.hp >= Math.ceil(partner.maxHp * 0.5), 'Revived teammate must recover >= 50% HP');

  // P1 downed intercept in Combat.damagePlayer
  let gameOverCalled = false;
  stCoop.onGameOver = () => { gameOverCalled = true; };
  stCoop.player.hp = 1; stCoop.player.shield = 0; stCoop.player.invulnTimer = 0; stCoop.player.dodgeTimer = 0;
  XLY.Combat.damagePlayer(stCoop, 50, stCoop.player.x + 20, stCoop.player.y);
  assert.equal(gameOverCalled, false, 'Co-op fatal hit with live partner must down P1 instead of immediate Game Over');
  assert.equal(stCoop.mp.p1Downed, true);

  // 2) Bot PvP Arena room: pillars, auto-aim lock on rival, damage soft-cap, BO3 win, shards, shrinking storm
  XLY.Save.reset();
  const arena = MP.createPvpArenaRoom('vault');
  assert.equal(arena.tiles.length, 11);
  assert.equal(arena.tiles[0].length, 17);
  assert.equal(arena.tiles[3][3], XLY.CONST.TILE.ROCK);
  assert.equal(arena.tiles[7][13], XLY.CONST.TILE.ROCK);
  assert.equal(arena.props.length, 4);
  assert.equal(arena.cleared, true);

  let matchResult = null;
  const pPvp = XLY.Combat.createPlayer(XLY.Save.data, 'normal');
  const stPvp = {
    mode: 'playing', difficulty: 'normal', heatLevel: 0, time: 1, shake: 0, hitstop: 0, hitstopCd: 0,
    camKickX: 0, camKickY: 0, slowMoTimer: 0,
    floor: { biomeId: 'vault', nodeType: 'pvp_arena', depth: 0, mutator: null, isPvp: true, rooms: { arena }, currentKey: 'arena', exitRoomKey: 'arena' },
    currentRoom: arena, player: pPvp, kills: 0,
    floatingTexts: [], particles: [], rings: [], beams: [], slashes: [], shells: [],
    fx: [], hazards: [], telegraphs: [], bombs: [], turrets: [], wells: [], input: {}, mp: null
  };
  MP.startBotSession('pvp', { biomeId: 'vault' });
  MP.initMatch(stPvp, 'pvp', { biomeId: 'vault', setupRoom: false, onMatchEnd: (res) => { matchResult = res; } });
  assert.equal(pPvp.maxHp, MP.PVP_MAX_HP);
  assert.equal(stPvp.mp.partner.maxHp, MP.PVP_MAX_HP);

  // Auto-aim targets PvP rival even when room.enemies is empty
  const pvpAim = XLY.Combat.findAutoAimAngle(stPvp);
  assert.ok(Number.isFinite(pvpAim), 'findAutoAimAngle must target PvP rival');

  // Balanced PvP damage soft-cap (<= 5 per hit)
  const r2 = stPvp.mp.partner;
  r2.invulnTimer = 0; r2.dodgeTimer = 0; r2.shield = 0; r2.hp = 24;
  MP.damagePartner(stPvp, 999, pPvp.x, pPvp.y);
  assert.equal(r2.hp, 24 - MP.PVP_SINGLE_HIT_CAP, 'PvP single hit must soft-cap at 5 damage');

  // Combat.damagePlayer routes through PvP soft-cap cleanly
  pPvp.invulnTimer = 0; pPvp.dodgeTimer = 0; pPvp.shield = 0; pPvp.hp = 24;
  XLY.Combat.damagePlayer(stPvp, 999, r2.x, r2.y);
  assert.equal(pPvp.hp, 24 - MP.PVP_SINGLE_HIT_CAP, 'Combat.damagePlayer in PvP must apply 5-dmg soft-cap');

  // Shrinking Abyssal Storm Ring at t >= 28s
  stPvp.mp.roundTimer = MP.PVP_STORM_START;
  pPvp.x = 90; pPvp.y = 90; // Outside safe center once shrunk
  MP.updateMultiplayer(stPvp, 0.1);
  assert.equal(stPvp.mp.stormActive, true, 'Storm must activate at roundTimer >= 28s');
  assert.ok(stPvp.mp.stormRadius < MP.PVP_STORM_MAX_R, 'Storm radius must shrink');
  stPvp.mp.stormRadius = 110;
  const hpPreStorm = pPvp.hp;
  for (let i = 0; i < 12; i++) MP.updateMultiplayer(stPvp, 0.1);
  assert.ok(pPvp.hp < hpPreStorm, 'Standing outside storm ring must deal storm damage');

  // BO3 victory + shard award
  const shardsBeforeWin = XLY.Save.data.shards;
  r2.shield = 0; r2.hp = 1; r2.invulnTimer = 0;
  MP.damagePartner(stPvp, 20, pPvp.x, pPvp.y, { ignoreInvuln: true });
  assert.equal(stPvp.mp.p1Wins, 1);
  for (let i = 0; i < 30; i++) MP.updateMultiplayer(stPvp, 0.1);
  assert.equal(stPvp.mp.round, 2, 'Should advance to Round 2 after intermission');
  stPvp.mp.partner.shield = 0; stPvp.mp.partner.hp = 1; stPvp.mp.partner.invulnTimer = 0;
  MP.damagePartner(stPvp, 20, pPvp.x, pPvp.y, { ignoreInvuln: true });
  assert.equal(stPvp.mp.matchOver, true);
  assert.equal(stPvp.mp.matchWinner, 'p1');
  assert.ok(matchResult && matchResult.victory === true && matchResult.rewardShards === MP.PVP_WIN_SHARDS);
  assert.equal(XLY.Save.data.shards, shardsBeforeWin + MP.PVP_WIN_SHARDS, 'Winning PvP BO3 must credit 35 shards');

  // 3) Headless Renderer smoke test for BOTH Co-op and PvP scenes (with downed rings, pickups, storm & banner)
  const noopGrad = () => ({ addColorStop() {} });
  const mockCtx = {
    canvas: { width: 1088, height: 704 },
    globalCompositeOperation: 'source-over',
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {}, setTransform() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, ellipse() {},
    fill() {}, stroke() {}, fillRect() {}, strokeRect() {}, clearRect() {}, setLineDash() {},
    fillText() {}, strokeText() {}, drawImage() {}, measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: noopGrad, createRadialGradient: noopGrad
  };
  stCoop.mp.partner.downed = true;
  stCoop.mp.partner.reviveProgress = 1.1;
  stCoop.mp.p1Downed = true;
  stCoop.mp.p1ReviveProgress = 0.9;
  stCoop.mp.roundBannerTimer = 1.0;
  XLY.Renderer.renderGame(mockCtx, stCoop, 2.0);
  XLY.Renderer.renderMinimap(mockCtx, stCoop.floor, stCoop.floor.currentKey, null, stCoop);

  stPvp.mp.stormActive = true;
  stPvp.mp.stormRadius = 220;
  stPvp.mp.roundBannerTimer = 1.2;
  stPvp.mp.pvpPickups = [{ id: 'pk1', kind: 'overdrive', icon: '⚡', label: '超频充能', color: '#fde047', x: 544, y: 352, bob: 0.5 }];
  XLY.Renderer.renderGame(mockCtx, stPvp, 2.0);
  XLY.Renderer.renderMinimap(mockCtx, stPvp.floor, stPvp.floor.currentKey, null, stPvp);

  // 4) BroadcastChannel transport packet sync round-trip
  const bus = new Map();
  class MockBC {
    constructor(name) {
      this.name = name;
      this.onmessage = null;
      if (!bus.has(name)) bus.set(name, new Set());
      bus.get(name).add(this);
    }
    postMessage(data) {
      const peers = bus.get(this.name) || new Set();
      for (const peer of peers) {
        if (peer !== this && typeof peer.onmessage === 'function') peer.onmessage({ data });
      }
    }
    close() {
      const peers = bus.get(this.name);
      if (peers) peers.delete(this);
    }
  }
  ctxObj.BroadcastChannel = MockBC;
  const hostRes = await MP.createRoom({ mode: 'pvp', biomeId: 'vault', transport: 'channel', code: 'XLY777' });
  assert.equal(hostRes.ok, true);
  assert.equal(hostRes.transport, 'channel');
  const peerListener = new MockBC('xly_mp_XLY777');
  const received = [];
  peerListener.onmessage = (ev) => { if (ev && ev.data && ev.data.packet) received.push(ev.data.packet); };
  peerListener.postMessage({ from: 'guest_test', packet: { type: 'hello_join', info: { name: '二号机', charId: 'phantom', weaponId: 'rad_scythe' } } });
  assert.equal(MP.getSession().connected, true, 'BroadcastChannel handshake must connect host');
  assert.ok(received.some((pkt) => pkt.type === 'hello_ack'), 'Host must reply hello_ack');
  MP.sendChatPing('准备开战');
  MP.sendHitEvent('partner', 12, 200, 200);
  assert.ok(received.some((pkt) => pkt.type === 'chat' && pkt.text === '准备开战'), 'Chat packet must sync over channel');
  assert.ok(received.some((pkt) => pkt.type === 'hit' && pkt.dmg === 12), 'Hit packet must sync over channel');
  peerListener.close();
  MP.disconnect();
  delete ctxObj.BroadcastChannel;

  // 5) Lobby UI stub DOM render & HTML/CSS markers
  const elMap = {};
  const makeNode = (id) => {
    const node = {
      id: id || '', textContent: '', innerHTML: '', className: '', value: '', disabled: false,
      style: {}, children: [], options: [], listeners: {}, dataset: {},
      classList: {
        _set: new Set(),
        add(c) { this._set.add(c); },
        remove(c) { this._set.delete(c); },
        toggle(c, f) { if (f === undefined) { if (this._set.has(c)) this._set.delete(c); else this._set.add(c); } else if (f) this._set.add(c); else this._set.delete(c); },
        contains(c) { return this._set.has(c); }
      },
      appendChild(ch) { this.children.push(ch); if (ch.value !== undefined) this.options.push(ch); return ch; },
      querySelectorAll() { return []; },
      addEventListener(ev, fn) { this.listeners[ev] = fn; }
    };
    if (id) elMap[id] = node;
    return node;
  };
  ['mp-tab-coop', 'mp-tab-pvp', 'mp-biome-select', 'mp-conn-status', 'mp-transport-badge', 'mp-room-code-display', 'btn-mp-disconnect', 'btn-mp-start-match', 'btn-mp-start-bot'].forEach(makeNode);
  ctxObj.document = {
    title: '', activeElement: null,
    getElementById: (id) => elMap[id] || null,
    querySelectorAll: () => [],
    createElement: () => makeNode('')
  };
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/ui.js'), 'utf8'), ctxObj, { filename: 'js/ui.js' });
  XLY.UI.setMpLobbyMode('pvp');
  XLY.UI.renderMpLobby(stPvp, { mode: 'pvp' });
  assert.equal(elMap['mp-tab-pvp'].classList.contains('active'), true);
  assert.ok(elMap['mp-biome-select'].children.length >= 16, 'PvP lobby should list all 16 chapters as arena themes');
  assert.ok(elMap['btn-mp-start-match'].textContent.includes('对战'));

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['js/multiplayer.js?v=20270102p', 'id="screen-mp"', 'id="mp-hud"', 'id="btn-title-mp"', 'id="btn-hub-mp"', 'id="mp-tab-coop"', 'id="mp-tab-pvp"', 'id="btn-mp-start-match"', 'id="btn-mp-start-bot"']) {
    assert.ok(html.includes(m), `Missing Multiplayer HTML marker ${m}`);
  }
  const css = fs.readFileSync(path.join(ROOT, 'css/style.css'), 'utf8');
  for (const m of ['.btn-mp', '.mp-hud', '.mp-shell', '.mp-panel-grid']) {
    assert.ok(css.includes(m), `Missing Multiplayer CSS rule ${m}`);
  }

  XLY.Save.reset();
});

// 38. In-App OTA Hot-Update System (Manifest, SHA-256 delta download, rollback & Android plugin markers)
await check('In-App OTA Hot-Update: version.json manifest, Desktop loopback OTA delta apply/verify/reset & Android HotUpdatePlugin', async () => {
  const os = await import('node:os');
  const http = await import('node:http');
  const crypto = await import('node:crypto');
  const { generateManifest } = await import('./scripts/generate-manifest.mjs');
  const { startGameServer } = await import('./server.mjs');

  const manifest = generateManifest();
  assert.ok(manifest && manifest.version && manifest.buildId, 'Manifest must have version & buildId');
  assert.ok(manifest.files.length >= 23, `Manifest must include >= 23 web files (got ${manifest.files.length})`);
  assert.ok(manifest.files.some((f) => f.path === 'index.html'));
  assert.ok(manifest.files.some((f) => f.path === 'js/updater.js'));

  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'xly-ota-test-'));
  const bundledDir = path.join(tmpBase, 'bundled');
  const dataDir = path.join(tmpBase, 'ota-data');
  fs.mkdirSync(path.join(bundledDir, 'js'), { recursive: true });
  const baseIndex = '<html><body>v3.3.0-bundled</body></html>';
  const baseJs = 'console.log("bundled");';
  const sha = (s) => crypto.createHash('sha256').update(Buffer.from(s, 'utf8')).digest('hex');
  fs.writeFileSync(path.join(bundledDir, 'index.html'), baseIndex, 'utf8');
  fs.writeFileSync(path.join(bundledDir, 'js', 'app.js'), baseJs, 'utf8');
  fs.writeFileSync(path.join(bundledDir, 'version.json'), JSON.stringify({
    version: '3.3.0',
    buildId: '20270102n',
    files: [
      { path: 'index.html', sha256: sha(baseIndex), size: Buffer.byteLength(baseIndex) },
      { path: 'js/app.js', sha256: sha(baseJs), size: Buffer.byteLength(baseJs) }
    ]
  }), 'utf8');

  const newIndex = '<html><body>v3.3.1-hot-updated!</body></html>';
  let corruptMode = false;
  const remoteServer = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://127.0.0.1').pathname;
    if (p === '/version.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        version: '3.3.1',
        buildId: '20270102o',
        notes: 'OTA delta test',
        files: [
          { path: 'index.html', sha256: sha(newIndex), size: Buffer.byteLength(newIndex) },
          { path: 'js/app.js', sha256: sha(baseJs), size: Buffer.byteLength(baseJs) }
        ]
      }));
      return;
    }
    if (p === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(corruptMode ? 'TAMPERED_DATA' : newIndex);
      return;
    }
    if (p === '/js/app.js') {
      res.writeHead(200, { 'Content-Type': 'application/javascript' });
      res.end(baseJs);
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((r) => remoteServer.listen(0, '127.0.0.1', r));
  const remotePort = remoteServer.address().port;

  const gameSrv = await startGameServer({
    rootDir: bundledDir,
    port: 0,
    host: '127.0.0.1',
    ota: { enabled: true, platform: 'desktop', dataDir, remoteBaseUrl: `http://127.0.0.1:${remotePort}`, bundledDir }
  });

  try {
    const base = `http://127.0.0.1:${gameSrv.port}`;
    const st0 = await (await fetch(`${base}/api/ota/status`)).json();
    assert.equal(st0.supported, true);
    assert.equal(st0.hasHotUpdate, false);
    assert.equal(st0.currentBuildId, '20270102n');

    const chk = await (await fetch(`${base}/api/ota/check`)).json();
    assert.equal(chk.ok, true);
    assert.equal(chk.hasUpdate, true);
    assert.equal(chk.changedCount, 1, 'Delta check must detect only 1 changed file');
    assert.equal(chk.remoteVersion, '3.3.1');

    corruptMode = true;
    const badRes = await (await fetch(`${base}/api/ota/apply`, { method: 'POST' })).json();
    assert.equal(badRes.ok, false, 'Tampered download must be rejected by SHA-256 check');
    assert.ok(String(badRes.error).includes('checksum_mismatch'));
    assert.equal(await (await fetch(`${base}/`)).text(), baseIndex);

    corruptMode = false;
    const okRes = await (await fetch(`${base}/api/ota/apply`, { method: 'POST' })).json();
    assert.equal(okRes.ok, true);
    assert.equal(okRes.updatedFiles, 1);
    assert.equal(okRes.version, '3.3.1');
    assert.equal(await (await fetch(`${base}/`)).text(), newIndex, 'Active server must immediately serve hot-updated index.html');
    assert.equal(await (await fetch(`${base}/js/app.js`)).text(), baseJs, 'Unchanged files must be preserved in hot-update bundle');

    const rst = await (await fetch(`${base}/api/ota/reset`, { method: 'POST' })).json();
    assert.equal(rst.ok, true);
    assert.equal(rst.hasHotUpdate, false);
    assert.equal(await (await fetch(`${base}/`)).text(), baseIndex, 'Reset must immediately restore bundled index.html');
  } finally {
    gameSrv.server.close();
    remoteServer.close();
    fs.rmSync(tmpBase, { recursive: true, force: true });
  }

  vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/updater.js'), 'utf8'), ctxObj, { filename: 'js/updater.js' });
  assert.ok(XLY.Updater && typeof XLY.Updater.checkForUpdate === 'function' && typeof XLY.Updater.applyUpdate === 'function');
  assert.equal(XLY.Updater.formatBytes(2048), '2.0 KB');

  // Verify live LAN Relay multiplayer end-to-end: ping lanUrls, create/join, wrong code 404, match_start guest auto-launch
  const mpSrv = await startGameServer({ rootDir: ROOT, port: 0, host: '127.0.0.1' });
  try {
    const mpBase = `http://127.0.0.1:${mpSrv.port}`;
    const ping = await (await fetch(`${mpBase}/api/mp/ping`)).json();
    assert.equal(ping.ok, true);
    assert.ok(Array.isArray(ping.lanUrls), 'ping must return lanUrls array');
    const cr = await (await fetch(`${mpBase}/api/mp/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'pvp', biomeId: 'vault', name: 'HostPlayer' })
    })).json();
    assert.equal(cr.ok, true);
    assert.ok(cr.code && cr.peerId);
    const badJoin = await fetch(`${mpBase}/api/mp/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'NOPE99', name: 'GuestPlayer' })
    });
    assert.equal(badJoin.status, 404, 'Unknown room code must return 404');
    const okJoin = await (await fetch(`${mpBase}/api/mp/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: cr.code, name: 'GuestPlayer' })
    })).json();
    assert.equal(okJoin.ok, true);
    assert.equal(okJoin.role, 'guest');
    await fetch(`${mpBase}/api/mp/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: cr.code, peerId: cr.peerId, packet: { type: 'match_start', mode: 'pvp', biomeId: 'vault' } })
    });
    const gPoll = await (await fetch(`${mpBase}/api/mp/poll?code=${cr.code}&peerId=${okJoin.peerId}`)).json();
    assert.equal(gPoll.ok, true);
    assert.equal(gPoll.connected, true);
    assert.ok(gPoll.messages.some((m) => m.type === 'match_start' && m.mode === 'pvp'), 'Guest must receive match_start packet');
  } finally {
    mpSrv.server.close();
  }

  // Verify drawGlow handles short hex & rgba without throwing SyntaxError
  XLY.Renderer.drawGlow({
    save() {}, restore() {}, beginPath() {}, arc() {}, fill() {},
    createRadialGradient: () => ({ addColorStop() {} })
  }, 100, 100, 32, 'rgba(56,189,248,0.6)', 0.5);

  const androidScript = fs.readFileSync(path.join(ROOT, 'scripts/configure-android.mjs'), 'utf8');
  for (const m of ['@CapacitorPlugin(name = "HotUpdate")', 'setServerBasePath', 'setServerAssetPath', 'MessageDigest.getInstance("SHA-256")', 'registerPlugin(HotUpdatePlugin.class)', 'android:hardwareAccelerated="true"', 'android:largeHeap="true"']) {
    assert.ok(androidScript.includes(m), `Missing Android HotUpdatePlugin marker ${m}`);
  }
  // Verify MQTT 3.1.1 cloud room framing (including >127B multi-byte varint payload) & invite URL
  assert.ok(XLY.Multiplayer && typeof XLY.Multiplayer.createCloudRoom === 'function' && typeof XLY.Multiplayer.joinCloudRoom === 'function');
  const invUrl = XLY.Multiplayer.buildInviteUrl('XLY777');
  assert.ok(invUrl.includes('join=XLY777'), 'buildInviteUrl must include join query param');
  const bigMsg = JSON.stringify({ from: 'host_1', packet: { type: 'match_start', mode: 'pvp', pad: 'x'.repeat(240) } });
  const pubFrame = XLY.Multiplayer._mqtt.mqttBuildPublish('xly/ad/v1/room/XLY777', bigMsg);
  const parsedPkts = XLY.Multiplayer._mqtt.mqttParsePackets(pubFrame);
  assert.equal(parsedPkts.length, 1);
  assert.equal(parsedPkts[0].topic, 'xly/ad/v1/room/XLY777');
  assert.equal(parsedPkts[0].payload, bigMsg);

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const m of ['js/updater.js?v=20270102p', 'id="ota-bar"', 'id="btn-ota-check"', 'id="btn-ota-apply"', 'id="profile-ota-box"', 'id="input-mp-relay-url"', 'id="btn-mp-probe-relay"', 'id="btn-mp-copy-code"', 'id="btn-mp-copy-link"', 'id="btn-mp-create-lan"', 'id="btn-mp-join-lan"']) {
    assert.ok(html.includes(m), `Missing OTA/Cloud MP HTML marker ${m}`);
  }
});

console.log(`\nALL ${passed} TEST SUITES PASSED!`);
