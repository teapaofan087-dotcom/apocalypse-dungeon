(function (global) {
  'use strict';

  const XLY = (global.XLY = global.XLY || {});

  function getConst() {
    const base = XLY.CONST || {};
    const TILE_SIZE = base.TILE_SIZE || 64;
    const ROOM_COLS = base.ROOM_COLS || 17;
    const ROOM_ROWS = base.ROOM_ROWS || 11;
    const CANVAS_W = base.CANVAS_W || 1088;
    const CANVAS_H = base.CANVAS_H || 704;
    const MIN_COL = base.MIN_COL || 1;
    const MAX_COL = base.MAX_COL || 15;
    const MIN_ROW = base.MIN_ROW || 1;
    const MAX_ROW = base.MAX_ROW || 9;
    return {
      TILE_SIZE,
      ROOM_COLS,
      ROOM_ROWS,
      CANVAS_W,
      CANVAS_H,
      MIN_COL,
      MAX_COL,
      MIN_ROW,
      MAX_ROW,
      CENTER_COL: base.CENTER_COL || 8,
      CENTER_ROW: base.CENTER_ROW || 5,
      ROOM_MIN_X: base.ROOM_MIN_X || MIN_COL * TILE_SIZE,
      ROOM_MAX_X: base.ROOM_MAX_X || (MAX_COL + 1) * TILE_SIZE,
      ROOM_MIN_Y: base.ROOM_MIN_Y || MIN_ROW * TILE_SIZE,
      ROOM_MAX_Y: base.ROOM_MAX_Y || (MAX_ROW + 1) * TILE_SIZE,
      CENTER_X: base.CENTER_X || CANVAS_W / 2,
      CENTER_Y: base.CENTER_Y || CANVAS_H / 2,
      TILE: base.TILE || {
        FLOOR: 0,
        WALL: 1,
        ROCK: 2,
        PIT: 3,
        TOXIC: 4,
        LAVA: 5,
        SPIKE: 6
      }
    };
  }

  // ==================== Public Mode & Balance Constants ====================
  const COOP_HP_MULT = 1.55;
  const REVIVE_TIME = 2.2;
  const REVIVE_RADIUS = 72;

  const PVP_MAX_HP = 24;
  const PVP_MAX_SHIELD = 4;
  const PVP_ROUNDS_TO_WIN = 2;
  const PVP_DMG_SCALE = 0.42;
  const PVP_SINGLE_HIT_CAP = 5;
  const PVP_PICKUP_INTERVAL = 9.0;
  const PVP_STORM_START = 28.0;
  const PVP_STORM_MAX_R = 520;
  const PVP_STORM_MIN_R = 95;
  const PVP_STORM_SHRINK_RATE = 12.2;
  const PVP_WIN_SHARDS = 35;
  const PVP_PARTICIPATION_SHARDS = 18;

  const SYNC_INTERVAL = 1 / 20; // 20Hz state snapshots
  const RELAY_MATCH_POLL_INTERVAL = 1 / 16;
  const RELAY_LOBBY_POLL_MS = 450;
  const ICE_GATHER_TIMEOUT_MS = 4500;
  const RTC_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' }
    ]
  };
  const RELAY_STORAGE_KEY = 'xly_mp_relay_base';
  const PUBLIC_PAGES_URL = 'https://teapaofan087-dotcom.github.io/apocalypse-dungeon/';
  const CLOUD_BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];
  const CLOUD_TOPIC_PREFIX = 'xly/ad/v1/room/';
  const CLOUD_CONNECT_TIMEOUT_MS = 6000;
  const CLOUD_PING_INTERVAL_MS = 18000;

  const BOT_ROSTER = [
    { charId: 'blade_saint', name: '星穹影刃', weaponId: 'chainsaw_blade' },
    { charId: 'technomancer', name: '霓虹骇客', weaponId: 'void_staff' },
    { charId: 'juggernaut', name: '铁壁重炮', weaponId: 'scrap_shotgun' },
    { charId: 'phantom', name: '暗影夜枭', weaponId: 'rad_scythe' },
    { charId: 'vanguard', name: '荒原游骑', weaponId: 'pulse_pistol' }
  ];

  // ==================== Math & Environment Helpers ====================
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function lerpAngle(a, b, t) {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * clamp(t, 0, 1);
  }

  function hasFetch() {
    return typeof global.fetch === 'function';
  }

  function hasBroadcastChannel() {
    return typeof global.BroadcastChannel === 'function';
  }

  function hasWebRTC() {
    return typeof global.RTCPeerConnection === 'function';
  }

  function readSavedRelayBase() {
    try {
      if (global.localStorage) {
        return String(global.localStorage.getItem(RELAY_STORAGE_KEY) || '').trim();
      }
    } catch {}
    return '';
  }

  function getDefaultRelayBase() {
    const saved = readSavedRelayBase();
    if (saved) return saved;
    try {
      const loc = global.location || (global.window && global.window.location);
      if (loc && (loc.protocol === 'http:' || loc.protocol === 'https:')) {
        return `${loc.protocol}//${loc.host}`;
      }
    } catch {
      // Ignore in headless VM
    }
    return '';
  }

  function normalizeBaseUrl(baseUrl) {
    let raw = typeof baseUrl === 'string' && baseUrl.trim() ? baseUrl.trim() : getDefaultRelayBase();
    if (!raw) return '';
    if (!/^https?:\/\//i.test(raw)) {
      raw = `http://${raw}`;
    }
    return raw.replace(/\/+$/, '');
  }

  function setRelayBase(url) {
    const trimmed = String(url || '').trim();
    const normalized = trimmed ? normalizeBaseUrl(trimmed) : '';
    try {
      if (global.localStorage) {
        if (normalized) global.localStorage.setItem(RELAY_STORAGE_KEY, normalized);
        else global.localStorage.removeItem(RELAY_STORAGE_KEY);
      }
    } catch {}
    session.relayBase = normalized || normalizeBaseUrl('');
    return session.relayBase;
  }

  function getRelayBase() {
    return session.relayBase || normalizeBaseUrl('');
  }

  function encodeBase64Utf8(str) {
    if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
      return Buffer.from(String(str), 'utf8').toString('base64');
    }
    if (typeof global.btoa === 'function') {
      const bytes = encodeURIComponent(String(str)).replace(/%([0-9A-F]{2})/g, (_, p1) =>
        String.fromCharCode(parseInt(p1, 16))
      );
      return global.btoa(bytes);
    }
    return String(str);
  }

  function decodeBase64Utf8(b64) {
    if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
      return Buffer.from(String(b64), 'base64').toString('utf8');
    }
    if (typeof global.atob === 'function') {
      const bin = global.atob(String(b64));
      let pct = '';
      for (let i = 0; i < bin.length; i++) {
        pct += '%' + ('00' + bin.charCodeAt(i).toString(16)).slice(-2);
      }
      return decodeURIComponent(pct);
    }
    return String(b64);
  }

  function randomCode() {
    const digits = String(100 + Math.floor(Math.random() * 900));
    return 'XLY' + digits;
  }

  function randomPeerId(prefix) {
    const hex = Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');
    return `${prefix}_${hex}`;
  }

  function resolveCharDef(charId) {
    const chars = XLY.CHARACTERS || {};
    return chars[charId] || chars.vanguard || {
      id: charId || 'vanguard',
      name: '荒原游侠',
      color: '#38bdf8',
      accent: '#e11d48',
      coatColor: '#1e293b',
      scarfColor: '#e11d48',
      eyeColor: '#38bdf8',
      startWeapons: ['pulse_pistol'],
      mods: {}
    };
  }

  function resolveWeaponDef(weaponId, charDef) {
    const weapons = XLY.WEAPONS || {};
    if (weaponId && weapons[weaponId]) return weapons[weaponId];
    const startW = charDef && Array.isArray(charDef.startWeapons) ? charDef.startWeapons[0] : null;
    if (startW && weapons[startW]) return weapons[startW];
    return weapons.pulse_pistol || {
      id: weaponId || 'pulse_pistol',
      name: '脉冲手枪',
      damage: 12,
      fireRate: 3.2,
      bulletSpeed: 640,
      spread: 0.04,
      count: 1,
      range: 560,
      bulletSize: 6,
      color: '#38bdf8',
      glow: '#0284c7',
      behavior: 'bullet',
      recoil: 4,
      soundType: 'pistol'
    };
  }

  function readLocalPlayerInfo(opts) {
    const o = opts || {};
    const save = XLY.Save;
    const name = String(
      o.name ||
      (save && typeof save.getHeroName === 'function' ? save.getHeroName() : '') ||
      '末世行者'
    ).trim().slice(0, 24) || '末世行者';
    const charId = String(
      o.charId ||
      (save && typeof save.getCharacterId === 'function' ? save.getCharacterId() : '') ||
      'vanguard'
    );
    const charDef = resolveCharDef(charId);
    const weaponId = String(
      o.weaponId ||
      (save && save.data && save.data.stash && save.data.stash.equippedWeapon) ||
      (charDef.startWeapons && charDef.startWeapons[0]) ||
      'pulse_pistol'
    );
    return { name, charId, weaponId };
  }

  function pickBotInfo(mode, opts) {
    const o = opts || {};
    const localChar = o.localCharId || readLocalPlayerInfo(o).charId;
    if (o.botCharId) {
      const cd = resolveCharDef(o.botCharId);
      return {
        name: o.botName || (mode === 'pvp' ? `决斗者·${cd.name}` : `搭档·${cd.name}`),
        charId: cd.id,
        weaponId: o.botWeaponId || (cd.startWeapons && cd.startWeapons[0]) || 'pulse_pistol',
        isBot: true
      };
    }
    const pool = BOT_ROSTER.filter((b) => b.charId !== localChar);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || BOT_ROSTER[0];
    return {
      name: o.botName || (mode === 'pvp' ? `角斗AI·${chosen.name}` : `AI搭档·${chosen.name}`),
      charId: chosen.charId,
      weaponId: o.botWeaponId || chosen.weaponId,
      isBot: true
    };
  }

  function safeAddFloat(state, x, y, text, color, size) {
    if (XLY.Combat && typeof XLY.Combat.addFloat === 'function') {
      XLY.Combat.addFloat(state, x, y, text, color, size);
      return;
    }
    if (!state) return;
    if (!state.floatingTexts) state.floatingTexts = [];
    state.floatingTexts.push({ x, y, text, color: color || '#fff', size: size || 14, life: 0.78, maxLife: 0.78, vy: -42 });
    if (state.floatingTexts.length > 48) state.floatingTexts.shift();
  }

  function safeBurst(state, x, y, color, count, speed) {
    if (XLY.Combat && typeof XLY.Combat.spawnBurst === 'function') {
      XLY.Combat.spawnBurst(state, x, y, color, count, speed);
      return;
    }
    if (!state) return;
    if (!state.particles) state.particles = [];
    const n = Math.min(18, count || 8);
    const sp = speed || 140;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = sp * (0.4 + Math.random() * 0.7);
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        size: 3, color: color || '#38bdf8', life: 0.35, maxLife: 0.35
      });
    }
  }

  function safeShake(state, amount) {
    if (XLY.Combat && typeof XLY.Combat.addShake === 'function') {
      XLY.Combat.addShake(state, amount);
    } else if (state) {
      state.shake = Math.min(18, Math.max(state.shake || 0, amount));
    }
  }

  function safeRing(state, ring) {
    if (!state) return;
    if (!state.rings) state.rings = [];
    state.rings.push(ring);
  }

  function safeAudio(methodName, ...args) {
    if (XLY.Audio && typeof XLY.Audio[methodName] === 'function') {
      try {
        XLY.Audio[methodName](...args);
      } catch {
        // Guard audio in headless environments
      }
    }
  }

  // ==================== Tile & Collision Helpers ====================
  function tileAt(room, wx, wy) {
    const C = getConst();
    if (!room || !room.tiles) return C.TILE.FLOOR;
    const c = Math.floor(wx / C.TILE_SIZE);
    const r = Math.floor(wy / C.TILE_SIZE);
    if (r < 0 || r >= C.ROOM_ROWS || c < 0 || c >= C.ROOM_COLS) return C.TILE.WALL;
    return room.tiles[r][c];
  }

  function resolveWalls(room, ent) {
    const C = getConst();
    const r = ent.radius || 15;
    ent.x = clamp(ent.x, C.ROOM_MIN_X + r, C.ROOM_MAX_X - r);
    ent.y = clamp(ent.y, C.ROOM_MIN_Y + r, C.ROOM_MAX_Y - r);
    if (!room || !room.tiles || ent.flying) return;

    const c0 = Math.max(C.MIN_COL, Math.floor((ent.x - r) / C.TILE_SIZE));
    const c1 = Math.min(C.MAX_COL, Math.floor((ent.x + r) / C.TILE_SIZE));
    const r0 = Math.max(C.MIN_ROW, Math.floor((ent.y - r) / C.TILE_SIZE));
    const r1 = Math.min(C.MAX_ROW, Math.floor((ent.y + r) / C.TILE_SIZE));
    for (let gy = r0; gy <= r1; gy++) {
      for (let gx = c0; gx <= c1; gx++) {
        const t = room.tiles[gy][gx];
        if (t !== C.TILE.ROCK && t !== C.TILE.PIT) continue;
        const rx = gx * C.TILE_SIZE;
        const ry = gy * C.TILE_SIZE;
        const nearX = clamp(ent.x, rx, rx + C.TILE_SIZE);
        const nearY = clamp(ent.y, ry, ry + C.TILE_SIZE);
        const dx = ent.x - nearX;
        const dy = ent.y - nearY;
        const d = Math.hypot(dx, dy);
        if (d < r) {
          if (d > 0.001) {
            ent.x += (dx / d) * (r - d);
            ent.y += (dy / d) * (r - d);
          } else {
            ent.y -= r;
          }
        }
      }
    }
  }

  function updateScarf(ent, dt) {
    if (!ent.scarf || ent.scarf.length === 0) return;
    ent.scarf[0].x = ent.x - Math.cos(ent.aimAngle || 0) * 6;
    ent.scarf[0].y = ent.y - Math.sin(ent.aimAngle || 0) * 6;
    const follow = Math.min(1, dt * 22);
    for (let i = 1; i < ent.scarf.length; i++) {
      const prev = ent.scarf[i - 1];
      const cur = ent.scarf[i];
      cur.x += (prev.x - cur.x) * follow;
      cur.y += (prev.y - cur.y) * follow;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const d = Math.hypot(dx, dy);
      if (d > 7) {
        cur.x = prev.x + (dx / d) * 7;
        cur.y = prev.y + (dy / d) * 7;
      }
    }
  }

  // ==================== Session & Transport Layer ====================
  const stateListeners = new Set();
  const matchStartListeners = new Set();
  const roomSyncListeners = new Set();
  const incomingQueue = [];
  const MAX_INCOMING_QUEUE = 120;

  let bcHandle = null;
  let rtcPc = null;
  let rtcDc = null;
  let cloudWs = null;
  let cloudTopic = '';
  let cloudPingTimer = null;
  let cloudRttTimer = null;
  let relayLobbyTimer = null;
  let channelHelloTimer = null;
  let relayPollInFlight = false;
  let activeMatchStateRef = null;

  // ==================== Zero-Dependency MQTT 3.1.1 over WSS (Cloud Remote Rooms) ====================
  function utf8Encode(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(str));
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(String(str), 'utf8'));
    const s = unescape(encodeURIComponent(String(str)));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder('utf-8').decode(bytes);
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('utf8');
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(s));
  }

  function concatU8(parts) {
    let total = 0;
    for (let i = 0; i < parts.length; i++) total += parts[i].length;
    const out = new Uint8Array(total);
    let off = 0;
    for (let i = 0; i < parts.length; i++) {
      out.set(parts[i], off);
      off += parts[i].length;
    }
    return out;
  }

  function mqttEncStr(str) {
    const b = utf8Encode(str);
    return concatU8([new Uint8Array([(b.length >> 8) & 0xff, b.length & 0xff]), b]);
  }

  function mqttEncVarLen(n) {
    const out = [];
    let x = n;
    do {
      let d = x % 128;
      x = Math.floor(x / 128);
      if (x > 0) d |= 0x80;
      out.push(d);
    } while (x > 0);
    return new Uint8Array(out);
  }

  function mqttBuildConnect(clientId) {
    const vh = concatU8([mqttEncStr('MQTT'), new Uint8Array([4, 2, 0, 30])]);
    const pl = mqttEncStr(clientId);
    const body = concatU8([vh, pl]);
    return concatU8([new Uint8Array([0x10]), mqttEncVarLen(body.length), body]);
  }

  function mqttBuildSubscribe(packetId, topic) {
    const body = concatU8([
      new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]),
      mqttEncStr(topic),
      new Uint8Array([0])
    ]);
    return concatU8([new Uint8Array([0x82]), mqttEncVarLen(body.length), body]);
  }

  function mqttBuildPublish(topic, textPayload) {
    const body = concatU8([mqttEncStr(topic), utf8Encode(textPayload)]);
    return concatU8([new Uint8Array([0x30]), mqttEncVarLen(body.length), body]);
  }

  function mqttBuildPingReq() {
    return new Uint8Array([0xc0, 0x00]);
  }

  function mqttBuildDisconnect() {
    return new Uint8Array([0xe0, 0x00]);
  }

  function mqttParsePackets(u8) {
    const packets = [];
    let off = 0;
    while (off + 2 <= u8.length) {
      const header = u8[off];
      const type = header >> 4;
      const qos = (header >> 1) & 0x03;
      let mult = 1;
      let remLen = 0;
      let pos = off + 1;
      let valid = false;
      for (let i = 0; i < 4 && pos < u8.length; i++) {
        const b = u8[pos++];
        remLen += (b & 0x7f) * mult;
        mult *= 128;
        if ((b & 0x80) === 0) {
          valid = true;
          break;
        }
      }
      if (!valid || pos + remLen > u8.length) break;
      const bodyEnd = pos + remLen;
      if (type === 3) {
        if (pos + 2 <= bodyEnd) {
          const tLen = (u8[pos] << 8) | u8[pos + 1];
          const tStart = pos + 2;
          const tEnd = tStart + tLen;
          if (tEnd <= bodyEnd) {
            const topic = utf8Decode(u8.subarray(tStart, tEnd));
            const pStart = tEnd + (qos > 0 ? 2 : 0);
            const payload = pStart <= bodyEnd ? utf8Decode(u8.subarray(pStart, bodyEnd)) : '';
            packets.push({ type, topic, payload });
          }
        }
      } else {
        packets.push({ type });
      }
      off = bodyEnd;
    }
    return packets;
  }

  function stopCloudTimers() {
    if (cloudPingTimer !== null) {
      clearInterval(cloudPingTimer);
      cloudPingTimer = null;
    }
    if (cloudRttTimer !== null) {
      clearInterval(cloudRttTimer);
      cloudRttTimer = null;
    }
  }

  function buildInviteUrl(codeRaw) {
    const code = String(codeRaw || session.code || '').trim().toUpperCase();
    if (!code) return PUBLIC_PAGES_URL;
    try {
      const loc = global.location || (global.window && global.window.location);
      if (loc && loc.protocol === 'https:' && /github\.io/i.test(loc.host || '')) {
        const u = new URL(loc.origin + loc.pathname);
        u.searchParams.set('join', code);
        return u.toString();
      }
    } catch {}
    return `${PUBLIC_PAGES_URL}?join=${encodeURIComponent(code)}`;
  }

  const session = {
    active: false,
    connected: false,
    transport: null, // 'relay' | 'channel' | 'webrtc' | 'bot' | null
    role: null,      // 'host' | 'guest' | null
    code: '',
    mode: 'coop',    // 'coop' | 'pvp'
    statusText: '未连接',
    localInfo: null,
    remoteInfo: null,
    meta: null,
    peerId: null,
    relayBase: '',
    relayAvailable: false,
    lanUrls: [],
    pingMs: 0
  };

  function getSession() {
    return {
      active: session.active,
      connected: session.connected,
      transport: session.transport,
      role: session.role,
      code: session.code,
      mode: session.mode,
      statusText: session.statusText,
      localInfo: session.localInfo ? { ...session.localInfo } : null,
      remoteInfo: session.remoteInfo ? { ...session.remoteInfo } : null,
      meta: session.meta ? { ...session.meta } : null,
      peerId: session.peerId,
      relayBase: session.relayBase || normalizeBaseUrl(''),
      relayAvailable: session.relayAvailable,
      lanUrls: Array.isArray(session.lanUrls) ? session.lanUrls.slice() : [],
      pingMs: session.pingMs
    };
  }

  function emitStateChange() {
    const snap = getSession();
    for (const cb of stateListeners) {
      try {
        cb(snap);
      } catch {
        // Isolate UI listener errors
      }
    }
  }

  function onStateChange(cb) {
    if (typeof cb !== 'function') return () => {};
    stateListeners.add(cb);
    return () => stateListeners.delete(cb);
  }

  function onMatchStart(cb) {
    if (typeof cb !== 'function') return () => {};
    matchStartListeners.add(cb);
    return () => matchStartListeners.delete(cb);
  }

  function onRoomSync(cb) {
    if (typeof cb !== 'function') return () => {};
    roomSyncListeners.add(cb);
    return () => roomSyncListeners.delete(cb);
  }

  function stopChannelHelloTimer() {
    if (channelHelloTimer !== null) {
      clearInterval(channelHelloTimer);
      channelHelloTimer = null;
    }
  }

  function enqueueIncoming(packet) {
    if (!packet || typeof packet !== 'object') return;
    // Handle control / handshake packets immediately so Lobby UI reacts in real time
    if (packet.type === 'mp_ping') {
      sendPacket({ type: 'mp_pong', ts: packet.ts });
      return;
    }
    if (packet.type === 'mp_pong') {
      if (Number.isFinite(packet.ts)) {
        session.pingMs = Math.max(1, Math.min(9999, Math.round((Date.now() - packet.ts) / 2)));
        emitStateChange();
      }
      return;
    }
    if (packet.type === 'peer_joined') {
      if (packet.info) session.remoteInfo = { ...packet.info };
      session.connected = true;
      session.statusText = `已连接：${(session.remoteInfo && session.remoteInfo.name) || '联机伙伴'}`;
      emitStateChange();
      return;
    }
    if (packet.type === 'hello_join') {
      if (packet.info) session.remoteInfo = { ...packet.info };
      session.connected = true;
      session.statusText = `已连接：${(session.remoteInfo && session.remoteInfo.name) || '联机伙伴'}`;
      sendPacket({
        type: 'hello_ack',
        info: session.localInfo,
        meta: session.meta,
        mode: session.mode
      });
      emitStateChange();
      return;
    }
    if (packet.type === 'hello_ack') {
      stopChannelHelloTimer();
      if (packet.info) session.remoteInfo = { ...packet.info };
      if (packet.meta) session.meta = { ...packet.meta };
      if (packet.mode) session.mode = packet.mode === 'pvp' ? 'pvp' : 'coop';
      session.connected = true;
      session.statusText = `已连接：${(session.remoteInfo && session.remoteInfo.name) || '房主'}`;
      emitStateChange();
      return;
    }
    if (packet.type === 'match_start') {
      stopChannelHelloTimer();
      if (packet.info) session.remoteInfo = { ...packet.info };
      const mode = packet.mode === 'pvp' ? 'pvp' : 'coop';
      const biomeId = String(packet.biomeId || (session.meta && session.meta.biomeId) || 'vault');
      session.mode = mode;
      session.meta = Object.assign({}, session.meta || {}, { mode, biomeId });
      session.connected = true;
      session.statusText = `联机对局已启动（${mode === 'pvp' ? 'PvP对战' : 'Co-op刷关'}）`;
      emitStateChange();
      for (const cb of matchStartListeners) {
        try {
          cb({ mode, biomeId, info: packet.info || session.remoteInfo, ts: packet.ts || Date.now() });
        } catch {
          // Isolate callback errors
        }
      }
      return;
    }
    if (packet.type === 'room_sync') {
      for (const cb of roomSyncListeners) {
        try {
          cb(packet);
        } catch {
          // Isolate callback errors
        }
      }
      return;
    }
    if (packet.type === 'peer_left') {
      stopChannelHelloTimer();
      session.connected = false;
      session.statusText = '对方已断开连接';
      emitStateChange();
      // Also enqueue so active match can display notice
    }

    incomingQueue.push(packet);
    while (incomingQueue.length > MAX_INCOMING_QUEUE) {
      incomingQueue.shift();
    }
  }

  function stopLobbyPollTimer() {
    if (relayLobbyTimer !== null) {
      clearInterval(relayLobbyTimer);
      relayLobbyTimer = null;
    }
  }

  function startLobbyPollTimer() {
    stopLobbyPollTimer();
    if (session.transport !== 'relay' || typeof setInterval !== 'function') return;
    relayLobbyTimer = setInterval(() => {
      if (session.active && session.transport === 'relay') {
        pollRelayOnce();
      } else {
        stopLobbyPollTimer();
      }
    }, RELAY_LOBBY_POLL_MS);
    if (relayLobbyTimer && typeof relayLobbyTimer.unref === 'function') {
      relayLobbyTimer.unref();
    }
  }

  function teardownTransports(notifyPeer) {
    stopLobbyPollTimer();
    stopChannelHelloTimer();
    stopCloudTimers();
    if (notifyPeer && session.active) {
      if (session.transport === 'cloud' && cloudWs && cloudWs.readyState === 1 && cloudTopic) {
        try {
          cloudWs.send(mqttBuildPublish(cloudTopic, JSON.stringify({ from: session.peerId, packet: { type: 'peer_left', peerId: session.peerId } })));
          cloudWs.send(mqttBuildDisconnect());
        } catch {}
      } else if (session.transport === 'relay' && hasFetch() && session.code && session.peerId) {
        const url = `${session.relayBase}/api/mp/leave`;
        try {
          global.fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: session.code, peerId: session.peerId })
          }).catch(() => {});
        } catch {
          // Ignore network errors on teardown
        }
      } else if (session.transport === 'channel' && bcHandle) {
        try {
          bcHandle.postMessage({ from: session.peerId, packet: { type: 'peer_left', peerId: session.peerId } });
        } catch {
          // Ignore
        }
      } else if (session.transport === 'webrtc' && rtcDc && rtcDc.readyState === 'open') {
        try {
          rtcDc.send(JSON.stringify({ type: 'peer_left', peerId: session.peerId }));
        } catch {
          // Ignore
        }
      }
    }

    if (cloudWs) {
      try {
        cloudWs.onopen = null;
        cloudWs.onmessage = null;
        cloudWs.onerror = null;
        cloudWs.onclose = null;
        cloudWs.close();
      } catch { /* ignore */ }
      cloudWs = null;
      cloudTopic = '';
    }
    if (bcHandle) {
      try { bcHandle.close(); } catch { /* ignore */ }
      bcHandle = null;
    }
    if (rtcDc) {
      try { rtcDc.close(); } catch { /* ignore */ }
      rtcDc = null;
    }
    if (rtcPc) {
      try { rtcPc.close(); } catch { /* ignore */ }
      rtcPc = null;
    }
    relayPollInFlight = false;
    incomingQueue.length = 0;
  }

  function disconnect() {
    teardownTransports(true);
    session.active = false;
    session.connected = false;
    session.transport = null;
    session.role = null;
    session.code = '';
    session.statusText = '未连接';
    session.remoteInfo = null;
    session.meta = null;
    session.peerId = null;
    session.pingMs = 0;
    if (activeMatchStateRef && activeMatchStateRef.mp) {
      activeMatchStateRef.mp.active = false;
    }
    activeMatchStateRef = null;
    emitStateChange();
    return { ok: true };
  }

  function sendPacket(packet) {
    if (!session.active || !packet) return false;
    if (session.transport === 'bot') return false;

    if (session.transport === 'cloud' && cloudWs && cloudWs.readyState === 1 && cloudTopic) {
      try {
        cloudWs.send(mqttBuildPublish(cloudTopic, JSON.stringify({ from: session.peerId, packet })));
        return true;
      } catch {
        return false;
      }
    }

    if (session.transport === 'channel' && bcHandle) {
      try {
        bcHandle.postMessage({ from: session.peerId, packet });
        return true;
      } catch {
        return false;
      }
    }

    if (session.transport === 'webrtc' && rtcDc && rtcDc.readyState === 'open') {
      try {
        rtcDc.send(JSON.stringify(packet));
        return true;
      } catch {
        return false;
      }
    }

    if (session.transport === 'relay' && hasFetch() && session.code && session.peerId) {
      const url = `${session.relayBase}/api/mp/send`;
      try {
        global.fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: session.code, peerId: session.peerId, packet })
        }).catch(() => {});
        return true;
      } catch {
        return false;
      }
    }

    return false;
  }

  async function probeRelay(baseUrl) {
    if (!hasFetch()) {
      session.relayAvailable = false;
      return { ok: false, mode: 'offline', rooms: 0, baseUrl: '' };
    }
    const base = normalizeBaseUrl(baseUrl);
    if (!base) {
      session.relayAvailable = false;
      return { ok: false, mode: 'offline', rooms: 0, baseUrl: '' };
    }
    const start = Date.now();
    let timer = null;
    let controller = null;
    try {
      const fetchOpts = { method: 'GET', cache: 'no-store' };
      if (typeof global.AbortController === 'function') {
        controller = new global.AbortController();
        fetchOpts.signal = controller.signal;
        timer = setTimeout(() => controller.abort(), 1600);
      }
      const res = await global.fetch(`${base}/api/mp/ping`, fetchOpts);
      if (timer) clearTimeout(timer);
      if (!res || !res.ok) {
        session.relayAvailable = false;
        return { ok: false, mode: 'offline', rooms: 0, baseUrl: base };
      }
      const data = await res.json();
      const ok = Boolean(data && data.ok);
      session.relayAvailable = ok;
      if (ok) {
        session.relayBase = base;
        session.lanUrls = Array.isArray(data.lanUrls) ? data.lanUrls : [];
        session.pingMs = Math.max(1, Date.now() - start);
      } else {
        session.lanUrls = [];
      }
      return { ok, mode: (data && data.mode) || 'lan_relay', rooms: (data && data.rooms) || 0, lanUrls: session.lanUrls, baseUrl: base };
    } catch {
      if (timer) clearTimeout(timer);
      session.relayAvailable = false;
      return { ok: false, mode: 'offline', rooms: 0, baseUrl: base };
    }
  }

  async function pollRelayOnce() {
    if (relayPollInFlight || !session.active || session.transport !== 'relay' || !hasFetch()) return;
    if (!session.code || !session.peerId) return;
    relayPollInFlight = true;
    const t0 = Date.now();
    try {
      const url = `${session.relayBase}/api/mp/poll?code=${encodeURIComponent(session.code)}&peerId=${encodeURIComponent(session.peerId)}`;
      const res = await global.fetch(url, { method: 'GET', cache: 'no-store' });
      if (res && res.ok) {
        const data = await res.json();
        session.pingMs = Math.max(1, Date.now() - t0);
        if (data && data.ok) {
          let changed = false;
          if (data.peerInfo && (!session.remoteInfo || session.remoteInfo.name !== data.peerInfo.name)) {
            session.remoteInfo = { ...data.peerInfo };
            changed = true;
          }
          if (Boolean(data.connected) !== session.connected) {
            session.connected = Boolean(data.connected);
            session.statusText = session.connected
              ? `局域网已连接：${(session.remoteInfo && session.remoteInfo.name) || '联机伙伴'}`
              : `房间 ${session.code} 等待加入…`;
            changed = true;
          }
          if (Array.isArray(data.messages)) {
            for (const msg of data.messages) {
              enqueueIncoming(msg);
            }
          }
          if (changed) emitStateChange();
        }
      }
    } catch {
      // Transient network error: retry next tick
    } finally {
      relayPollInFlight = false;
    }
  }

  function attachBroadcastChannel(code) {
    if (!hasBroadcastChannel()) return false;
    const ch = new global.BroadcastChannel(`xly_mp_${code}`);
    ch.onmessage = (ev) => {
      const d = ev && ev.data;
      if (!d || d.from === session.peerId || !d.packet) return;
      enqueueIncoming(d.packet);
    };
    bcHandle = ch;
    return true;
  }

  function connectCloudBroker(brokerUrl, topic, peerId) {
    return new Promise((resolve, reject) => {
      if (typeof global.WebSocket !== 'function') {
        reject(new Error('websocket_unsupported'));
        return;
      }
      let settled = false;
      let ws = null;
      const doneOk = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ws);
      };
      const doneErr = (msg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { if (ws) ws.close(); } catch {}
        reject(new Error(msg || 'cloud_connect_failed'));
      };
      const timer = setTimeout(() => doneErr('cloud_timeout'), CLOUD_CONNECT_TIMEOUT_MS);

      try {
        ws = new global.WebSocket(brokerUrl, 'mqtt');
        ws.binaryType = 'arraybuffer';
      } catch (err) {
        doneErr((err && err.message) || 'ws_init_failed');
        return;
      }

      ws.onopen = () => {
        try {
          ws.send(mqttBuildConnect(`xly_${peerId}_${Math.floor(Math.random() * 9999)}`));
        } catch {
          doneErr('connect_send_failed');
        }
      };

      ws.onmessage = (ev) => {
        const raw = ev && ev.data;
        let u8 = null;
        if (raw instanceof ArrayBuffer) u8 = new Uint8Array(raw);
        else if (ArrayBuffer.isView(raw)) u8 = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
        if (!u8 || u8.length < 2) return;

        const pkts = mqttParsePackets(u8);
        for (const p of pkts) {
          if (p.type === 2) {
            // CONNACK -> subscribe to room topic
            try { ws.send(mqttBuildSubscribe(1, topic)); } catch { doneErr('sub_send_failed'); }
          } else if (p.type === 9) {
            // SUBACK -> ready!
            doneOk();
          } else if (p.type === 3 && p.payload) {
            try {
              const env = JSON.parse(p.payload);
              if (!env || env.from === session.peerId || !env.packet) continue;
              enqueueIncoming(env.packet);
            } catch {
              // Ignore malformed messages
            }
          }
        }
      };

      ws.onerror = () => {
        if (!settled) doneErr('cloud_ws_error');
      };

      ws.onclose = () => {
        if (!settled) {
          doneErr('cloud_ws_closed');
          return;
        }
        if (cloudWs === ws && session.active && session.transport === 'cloud') {
          stopCloudTimers();
          session.connected = false;
          session.statusText = '公网云房连接已断开，请重新创建或加入房间';
          emitStateChange();
        }
      };
    });
  }

  async function openCloudChannel(code, peerId, brokersOverride) {
    const topic = `${CLOUD_TOPIC_PREFIX}${code}`;
    const list = Array.isArray(brokersOverride) && brokersOverride.length > 0 ? brokersOverride : CLOUD_BROKERS;
    let lastErr = 'cloud_unreachable';
    for (const url of list) {
      try {
        const ws = await connectCloudBroker(url, topic, peerId);
        cloudWs = ws;
        cloudTopic = topic;
        stopCloudTimers();
        if (typeof setInterval === 'function') {
          cloudPingTimer = setInterval(() => {
            if (cloudWs && cloudWs.readyState === 1) {
              try { cloudWs.send(mqttBuildPingReq()); } catch {}
            } else {
              stopCloudTimers();
            }
          }, CLOUD_PING_INTERVAL_MS);
          if (cloudPingTimer && typeof cloudPingTimer.unref === 'function') cloudPingTimer.unref();

          cloudRttTimer = setInterval(() => {
            if (session.active && session.connected && session.transport === 'cloud') {
              sendPacket({ type: 'mp_ping', ts: Date.now() });
            }
          }, 3500);
          if (cloudRttTimer && typeof cloudRttTimer.unref === 'function') cloudRttTimer.unref();
        }
        return { ok: true, broker: url, topic };
      } catch (err) {
        lastErr = (err && err.message) || lastErr;
      }
    }
    return { ok: false, error: lastErr };
  }

  async function createCloudRoom(opts) {
    const o = opts || {};
    teardownTransports(false);
    const mode = o.mode === 'pvp' ? 'pvp' : 'coop';
    const biomeId = String(o.biomeId || 'vault');
    const localInfo = readLocalPlayerInfo(o);
    const code = (o.code ? String(o.code).trim().toUpperCase() : randomCode());
    const peerId = randomPeerId('chost');

    session.statusText = '正在连接公网云联机节点…';
    emitStateChange();

    const conn = await openCloudChannel(code, peerId, o.brokers);
    if (!conn.ok) {
      session.statusText = '公网云节点暂不可达，可改用局域网或 AI 对战';
      emitStateChange();
      return { ok: false, error: conn.error };
    }

    session.active = true;
    session.connected = false;
    session.transport = 'cloud';
    session.role = 'host';
    session.code = code;
    session.mode = mode;
    session.localInfo = localInfo;
    session.remoteInfo = null;
    session.meta = { mode, biomeId, createdAt: Date.now() };
    session.peerId = peerId;
    session.pingMs = 0;
    session.statusText = `🌐 远程房间 ${code} 已就绪！发给好友房间码或邀请链接即可直连`;
    emitStateChange();

    return {
      ok: true,
      code,
      peerId,
      role: 'host',
      transport: 'cloud',
      mode,
      meta: session.meta,
      inviteUrl: buildInviteUrl(code)
    };
  }

  async function joinCloudRoom(codeRaw, opts) {
    const o = opts || {};
    const code = String(codeRaw || '').trim().toUpperCase();
    if (!code) return { ok: false, error: 'empty_code' };
    teardownTransports(false);

    const mode = o.mode === 'pvp' ? 'pvp' : 'coop';
    const localInfo = readLocalPlayerInfo(o);
    const peerId = randomPeerId('cguest');

    session.statusText = `正在连接公网远程房间 ${code}…`;
    emitStateChange();

    const conn = await openCloudChannel(code, peerId, o.brokers);
    if (!conn.ok) {
      session.statusText = '公网云节点连接失败，请检查网络';
      emitStateChange();
      return { ok: false, error: conn.error };
    }

    session.active = true;
    session.connected = false;
    session.transport = 'cloud';
    session.role = 'guest';
    session.code = code;
    session.mode = mode;
    session.localInfo = localInfo;
    session.remoteInfo = null;
    session.meta = { mode, biomeId: String(o.biomeId || 'vault') };
    session.peerId = peerId;
    session.pingMs = 0;
    session.statusText = `正在握手远程房间 ${code}，等待房主响应…`;
    emitStateChange();

    sendPacket({ type: 'hello_join', info: localInfo, ts: Date.now() });
    if (typeof setInterval === 'function') {
      let retries = 0;
      channelHelloTimer = setInterval(() => {
        retries++;
        if (!session.active || session.connected || session.transport !== 'cloud' || retries > 30) {
          stopChannelHelloTimer();
          if (session.active && !session.connected && session.transport === 'cloud') {
            session.statusText = `尚未收到房主响应，请确认房主已创建房间 ${code}`;
            emitStateChange();
          }
          return;
        }
        sendPacket({ type: 'hello_join', info: localInfo, ts: Date.now() });
      }, 600);
      if (channelHelloTimer && typeof channelHelloTimer.unref === 'function') {
        channelHelloTimer.unref();
      }
    }

    return { ok: true, code, peerId, role: 'guest', transport: 'cloud', mode, meta: session.meta };
  }

  async function createRoom(opts) {
    const o = opts || {};
    if (o.transport === 'cloud') {
      return createCloudRoom(o);
    }
    teardownTransports(false);

    const mode = o.mode === 'pvp' ? 'pvp' : 'coop';
    const biomeId = String(o.biomeId || 'vault');
    const localInfo = readLocalPlayerInfo(o);
    const preferTransport = o.transport || 'auto';
    const base = normalizeBaseUrl(o.baseUrl);

    // 1. Try LAN Relay if requested or auto-probed
    if (preferTransport === 'relay' || (preferTransport === 'auto' && hasFetch() && base)) {
      try {
        const res = await global.fetch(`${base}/api/mp/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode,
            name: localInfo.name,
            charId: localInfo.charId,
            weaponId: localInfo.weaponId,
            biomeId
          })
        });
        if (res && res.ok) {
          const data = await res.json();
          if (data && data.ok) {
            session.active = true;
            session.connected = false;
            session.transport = 'relay';
            session.role = 'host';
            session.code = data.code;
            session.mode = mode;
            session.localInfo = localInfo;
            session.remoteInfo = null;
            session.meta = data.meta || { mode, biomeId };
            session.peerId = data.peerId;
            session.relayBase = base;
            session.relayAvailable = true;
            session.statusText = `局域网房间 ${data.code} 等待队友加入…`;
            startLobbyPollTimer();
            emitStateChange();
            return { ok: true, code: data.code, peerId: data.peerId, role: 'host', transport: 'relay', mode, meta: session.meta };
          }
        }
      } catch {
        if (preferTransport === 'relay') {
          session.statusText = '局域网中继服务器连接失败';
          emitStateChange();
          return { ok: false, error: 'relay_unreachable' };
        }
      }
    }

    // 2. Same-origin BroadcastChannel (zero-config 2-tab multiplayer on static Pages or localhost)
    if (hasBroadcastChannel()) {
      const code = (o.code ? String(o.code).trim().toUpperCase() : randomCode());
      const peerId = randomPeerId('host');
      session.active = true;
      session.connected = false;
      session.transport = 'channel';
      session.role = 'host';
      session.code = code;
      session.mode = mode;
      session.localInfo = localInfo;
      session.remoteInfo = null;
      session.meta = { mode, biomeId, createdAt: Date.now() };
      session.peerId = peerId;
      session.statusText = `同浏览器双开房间 ${code} 等待加入…`;
      attachBroadcastChannel(code);
      emitStateChange();
      return { ok: true, code, peerId, role: 'host', transport: 'channel', mode, meta: session.meta };
    }

    return { ok: false, error: 'no_transport_available' };
  }

  async function joinRoom(codeRaw, opts) {
    const o = opts || {};
    if (o.transport === 'cloud') {
      return joinCloudRoom(codeRaw, o);
    }
    const code = String(codeRaw || '').trim().toUpperCase();
    if (!code) return { ok: false, error: 'empty_code' };
    teardownTransports(false);

    const localInfo = readLocalPlayerInfo(o);
    const preferTransport = o.transport || 'auto';
    const base = normalizeBaseUrl(o.baseUrl);

    // 1. Try LAN Relay
    if (preferTransport === 'relay' || (preferTransport === 'auto' && hasFetch() && base)) {
      try {
        const res = await global.fetch(`${base}/api/mp/join`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            name: localInfo.name,
            charId: localInfo.charId,
            weaponId: localInfo.weaponId
          })
        });
        if (res) {
          const data = await res.json().catch(() => null);
          if (res.ok && data && data.ok) {
            const mode = (data.meta && data.meta.mode === 'pvp') ? 'pvp' : 'coop';
            session.active = true;
            session.connected = true;
            session.transport = 'relay';
            session.role = 'guest';
            session.code = data.code || code;
            session.mode = mode;
            session.localInfo = localInfo;
            session.remoteInfo = data.hostInfo || null;
            session.meta = data.meta || { mode, biomeId: 'vault' };
            session.peerId = data.peerId;
            session.relayBase = base;
            session.relayAvailable = true;
            session.statusText = `已加入局域网房间 ${session.code}（房主：${(data.hostInfo && data.hostInfo.name) || '房主'}）`;
            startLobbyPollTimer();
            emitStateChange();
            return { ok: true, code: session.code, peerId: data.peerId, role: 'guest', transport: 'relay', mode, meta: session.meta, hostInfo: data.hostInfo };
          }
          if (data && data.error && (res.status === 404 || res.status === 409 || preferTransport === 'relay')) {
            const errCode = data.error || 'join_failed';
            session.statusText = errCode === 'room_not_found'
              ? `房间 ${code} 不存在或已过期`
              : (errCode === 'room_full' ? `房间 ${code} 已满员` : '加入房间失败');
            emitStateChange();
            return { ok: false, error: errCode };
          }
        }
      } catch {
        if (preferTransport === 'relay') {
          session.statusText = '局域网中继服务器连接失败';
          emitStateChange();
          return { ok: false, error: 'relay_unreachable' };
        }
      }
    }

    // 2. Same-origin BroadcastChannel
    if (hasBroadcastChannel()) {
      const peerId = randomPeerId('guest');
      const mode = o.mode === 'pvp' ? 'pvp' : 'coop';
      session.active = true;
      session.connected = false;
      session.transport = 'channel';
      session.role = 'guest';
      session.code = code;
      session.mode = mode;
      session.localInfo = localInfo;
      session.remoteInfo = null;
      session.meta = { mode, biomeId: String(o.biomeId || 'vault') };
      session.peerId = peerId;
      session.statusText = `正在连接双开房间 ${code}…`;
      attachBroadcastChannel(code);
      sendPacket({ type: 'hello_join', info: localInfo, ts: Date.now() });
      if (typeof setInterval === 'function') {
        let retries = 0;
        channelHelloTimer = setInterval(() => {
          retries++;
          if (!session.active || session.connected || session.transport !== 'channel' || retries > 20) {
            stopChannelHelloTimer();
            return;
          }
          sendPacket({ type: 'hello_join', info: localInfo, ts: Date.now() });
        }, 450);
        if (channelHelloTimer && typeof channelHelloTimer.unref === 'function') {
          channelHelloTimer.unref();
        }
      }
      emitStateChange();
      return { ok: true, code, peerId, role: 'guest', transport: 'channel', mode, meta: session.meta, hostInfo: null };
    }

    return { ok: false, error: 'no_transport_available' };
  }

  // ==================== Serverless WebRTC P2P Signaling ====================
  function waitForIceGathering(pc, timeoutMs) {
    return new Promise((resolve) => {
      if (!pc || pc.iceGatheringState === 'complete') {
        resolve();
        return;
      }
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(done, timeoutMs || ICE_GATHER_TIMEOUT_MS);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === 'complete') done();
      };
      pc.onicecandidate = (ev) => {
        if (!ev || !ev.candidate) done();
      };
    });
  }

  function wireDataChannel(dc) {
    rtcDc = dc;
    dc.onopen = () => {
      session.connected = true;
      session.statusText = `P2P 直连已建立：${(session.remoteInfo && session.remoteInfo.name) || '联机伙伴'}`;
      sendPacket({
        type: 'hello_ack',
        info: session.localInfo,
        meta: session.meta,
        mode: session.mode
      });
      emitStateChange();
    };
    dc.onclose = () => {
      if (session.transport === 'webrtc') {
        session.connected = false;
        session.statusText = 'P2P 直连已关闭';
        emitStateChange();
      }
    };
    dc.onerror = () => {
      if (session.transport === 'webrtc') {
        session.statusText = 'P2P 数据通道异常';
        emitStateChange();
      }
    };
    dc.onmessage = (ev) => {
      try {
        const pkt = JSON.parse(String(ev.data || ''));
        enqueueIncoming(pkt);
      } catch {
        // Ignore malformed packets
      }
    };
  }

  async function createP2POffer(opts) {
    if (!hasWebRTC()) {
      return { ok: false, error: 'webrtc_unsupported' };
    }
    const o = opts || {};
    teardownTransports(false);

    const mode = o.mode === 'pvp' ? 'pvp' : 'coop';
    const biomeId = String(o.biomeId || 'vault');
    const localInfo = readLocalPlayerInfo(o);
    const code = randomCode();

    try {
      const pc = new global.RTCPeerConnection(RTC_CONFIG);
      rtcPc = pc;
      const dc = pc.createDataChannel('xly_mp', { ordered: true });
      wireDataChannel(dc);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await waitForIceGathering(pc, ICE_GATHER_TIMEOUT_MS);

      const payload = {
        v: 1,
        t: 'offer',
        code,
        sdp: pc.localDescription ? pc.localDescription.sdp : offer.sdp,
        meta: { mode, biomeId },
        info: localInfo
      };
      const offerCode = 'XLY-OFFER:' + encodeBase64Utf8(JSON.stringify(payload));

      session.active = true;
      session.connected = false;
      session.transport = 'webrtc';
      session.role = 'host';
      session.code = code;
      session.mode = mode;
      session.localInfo = localInfo;
      session.remoteInfo = null;
      session.meta = { mode, biomeId };
      session.peerId = randomPeerId('p2p_host');
      session.statusText = '已生成 P2P 邀请码，等待粘贴好友应答码…';
      emitStateChange();

      return { ok: true, offerCode, code, session: getSession() };
    } catch (err) {
      teardownTransports(false);
      return { ok: false, error: (err && err.message) || 'offer_failed' };
    }
  }

  async function acceptP2POffer(offerStr, opts) {
    if (!hasWebRTC()) {
      return { ok: false, error: 'webrtc_unsupported' };
    }
    const cleaned = String(offerStr || '').trim().replace(/\s+/g, '');
    if (!cleaned.startsWith('XLY-OFFER:')) {
      return { ok: false, error: 'invalid_offer_prefix' };
    }
    let parsed;
    try {
      parsed = JSON.parse(decodeBase64Utf8(cleaned.slice('XLY-OFFER:'.length)));
    } catch {
      return { ok: false, error: 'invalid_offer_payload' };
    }
    if (!parsed || !parsed.sdp) {
      return { ok: false, error: 'missing_sdp' };
    }

    const o = opts || {};
    teardownTransports(false);
    const localInfo = readLocalPlayerInfo(o);
    const mode = (parsed.meta && parsed.meta.mode === 'pvp') ? 'pvp' : 'coop';
    const biomeId = (parsed.meta && parsed.meta.biomeId) || 'vault';

    try {
      const pc = new global.RTCPeerConnection(RTC_CONFIG);
      rtcPc = pc;
      pc.ondatachannel = (ev) => {
        if (ev && ev.channel) wireDataChannel(ev.channel);
      };

      await pc.setRemoteDescription({ type: 'offer', sdp: parsed.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitForIceGathering(pc, ICE_GATHER_TIMEOUT_MS);

      const answerPayload = {
        v: 1,
        t: 'answer',
        sdp: pc.localDescription ? pc.localDescription.sdp : answer.sdp,
        info: localInfo
      };
      const answerCode = 'XLY-ANSWER:' + encodeBase64Utf8(JSON.stringify(answerPayload));

      session.active = true;
      session.connected = false;
      session.transport = 'webrtc';
      session.role = 'guest';
      session.code = parsed.code || 'P2P';
      session.mode = mode;
      session.localInfo = localInfo;
      session.remoteInfo = parsed.info || null;
      session.meta = { mode, biomeId };
      session.peerId = randomPeerId('p2p_guest');
      session.statusText = '已生成应答码，请发回房主完成 P2P 握手…';
      emitStateChange();

      return { ok: true, answerCode, remoteInfo: session.remoteInfo, mode, session: getSession() };
    } catch (err) {
      teardownTransports(false);
      return { ok: false, error: (err && err.message) || 'answer_failed' };
    }
  }

  async function acceptP2PAnswer(answerStr) {
    if (!hasWebRTC() || !rtcPc) {
      return { ok: false, error: 'no_pending_offer' };
    }
    const cleaned = String(answerStr || '').trim().replace(/\s+/g, '');
    if (!cleaned.startsWith('XLY-ANSWER:')) {
      return { ok: false, error: 'invalid_answer_prefix' };
    }
    let parsed;
    try {
      parsed = JSON.parse(decodeBase64Utf8(cleaned.slice('XLY-ANSWER:'.length)));
    } catch {
      return { ok: false, error: 'invalid_answer_payload' };
    }
    if (!parsed || !parsed.sdp) {
      return { ok: false, error: 'missing_sdp' };
    }

    try {
      await rtcPc.setRemoteDescription({ type: 'answer', sdp: parsed.sdp });
      if (parsed.info) session.remoteInfo = { ...parsed.info };
      session.statusText = 'P2P 握手完成，正在建立直连通道…';
      emitStateChange();
      return { ok: true, remoteInfo: session.remoteInfo, session: getSession() };
    } catch (err) {
      return { ok: false, error: (err && err.message) || 'set_answer_failed' };
    }
  }

  // ==================== Instant Smart Bot Session ====================
  function startBotSession(modeRaw, opts) {
    teardownTransports(false);
    const o = opts || {};
    const mode = modeRaw === 'pvp' ? 'pvp' : 'coop';
    const localInfo = readLocalPlayerInfo(o);
    const botInfo = pickBotInfo(mode, { ...o, localCharId: localInfo.charId });
    const code = (mode === 'pvp' ? 'PVP' : 'COP') + String(100 + Math.floor(Math.random() * 900));

    session.active = true;
    session.connected = true;
    session.transport = 'bot';
    session.role = 'host';
    session.code = code;
    session.mode = mode;
    session.localInfo = localInfo;
    session.remoteInfo = botInfo;
    session.meta = { mode, biomeId: String(o.biomeId || 'vault'), isBot: true };
    session.peerId = 'local_host';
    session.pingMs = 0;
    session.statusText = mode === 'pvp'
      ? `战术AI角斗就绪：${botInfo.name}`
      : `战术AI搭档就绪：${botInfo.name}`;
    emitStateChange();

    return { ok: true, code, mode, transport: 'bot', remoteInfo: botInfo, session: getSession() };
  }

  // ==================== Partner Entity & PvP Arena Room ====================
  function createPartnerEntity(info, x, y, mode) {
    const C = getConst();
    const src = (info && typeof info === 'object') ? info : {};
    const charDef = resolveCharDef(src.charId || 'vanguard');
    const wepDef = resolveWeaponDef(src.weaponId, charDef);
    const isPvp = mode === 'pvp';
    const sx = Number.isFinite(x) ? x : C.CENTER_X + 64;
    const sy = Number.isFinite(y) ? y : C.CENTER_Y;
    const cMods = charDef.mods || {};

    const maxHp = isPvp ? PVP_MAX_HP : Math.max(8, 12 + (cMods.maxHpBonus || 0));
    const shield = isPvp ? PVP_MAX_SHIELD : Math.max(2, 2 + (cMods.shieldBonus || 0));

    return {
      id: src.id || 'mp_partner',
      isPartner: true,
      isPlayer: false,
      isBot: Boolean(src.isBot),
      pvpMode: isPvp,
      name: src.name || charDef.name || '联机伙伴',
      characterId: charDef.id,
      color: isPvp ? '#f43f5e' : (charDef.color || '#38bdf8'),
      accent: charDef.accent || '#fbbf24',
      coatColor: charDef.coatColor || '#1e293b',
      scarfColor: isPvp ? '#fb7185' : (charDef.scarfColor || '#38bdf8'),
      eyeColor: charDef.eyeColor || '#38bdf8',
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      targetX: sx,
      targetY: sy,
      radius: 15,
      aimAngle: isPvp ? Math.PI : 0,
      targetAim: isPvp ? Math.PI : 0,
      facing: isPvp ? -1 : 1,
      hp: maxHp,
      maxHp,
      shield,
      maxShield: isPvp ? PVP_MAX_SHIELD : Math.max(shield, 6),
      weaponId: wepDef.id,
      weapons: [{ ...wepDef }],
      activeWeaponIdx: 0,
      speed: 255 * (1 + (cMods.moveSpeedPct || 0)),
      fireCd: 0.35,
      skillCd: isPvp ? 4.5 : 3.0,
      dodgeTimer: 0,
      dodgeCd: 0,
      dodgeDirX: 1,
      dodgeDirY: 0,
      invulnTimer: 0.8,
      hitFlash: 0,
      recoil: 0,
      muzzleFlash: 0,
      muzzleColor: isPvp ? '#fb7185' : (wepDef.color || '#38bdf8'),
      overdriveTimer: 0,
      downed: false,
      reviveProgress: 0,
      afterimages: [],
      scarf: Array.from({ length: 5 }, () => ({ x: sx, y: sy })),
      // AI tactical memory
      aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
      aiStrafeTimer: 1.2 + Math.random() * 1.4
    };
  }

  function createPvpArenaRoom(biomeId) {
    const C = getConst();
    const bId = biomeId || 'vault';
    const tiles = Array.from({ length: C.ROOM_ROWS }, (_, r) =>
      Array.from({ length: C.ROOM_COLS }, (_, c) => {
        if (r === 0 || r === C.ROOM_ROWS - 1 || c === 0 || c === C.ROOM_COLS - 1) return C.TILE.WALL;
        return C.TILE.FLOOR;
      })
    );
    // 4 symmetrical tactical ROCK pillars
    tiles[3][3] = C.TILE.ROCK;
    tiles[3][13] = C.TILE.ROCK;
    tiles[7][3] = C.TILE.ROCK;
    tiles[7][13] = C.TILE.ROCK;

    // 4 corner braziers
    const props = [
      { id: 'pvp_bz_0', type: 'brazier', x: 2 * C.TILE_SIZE + 32, y: 2 * C.TILE_SIZE + 32, hp: 9999, broken: false },
      { id: 'pvp_bz_1', type: 'brazier', x: 14 * C.TILE_SIZE + 32, y: 2 * C.TILE_SIZE + 32, hp: 9999, broken: false },
      { id: 'pvp_bz_2', type: 'brazier', x: 2 * C.TILE_SIZE + 32, y: 8 * C.TILE_SIZE + 32, hp: 9999, broken: false },
      { id: 'pvp_bz_3', type: 'brazier', x: 14 * C.TILE_SIZE + 32, y: 8 * C.TILE_SIZE + 32, hp: 9999, broken: false }
    ];

    const decor = [
      { kind: 'rune_circle', x: C.CENTER_X, y: C.CENTER_Y, r: 105, rot: 0 },
      { kind: 'warn_stripe', x: 3 * C.TILE_SIZE + 32, y: 2 * C.TILE_SIZE + 32, r: 18, rot: 0 },
      { kind: 'warn_stripe', x: 13 * C.TILE_SIZE + 32, y: 2 * C.TILE_SIZE + 32, r: 18, rot: 0 },
      { kind: 'warn_stripe', x: 3 * C.TILE_SIZE + 32, y: 8 * C.TILE_SIZE + 32, r: 18, rot: 0 },
      { kind: 'warn_stripe', x: 13 * C.TILE_SIZE + 32, y: 8 * C.TILE_SIZE + 32, r: 18, rot: 0 },
      { kind: 'wall_banner', x: 3 * C.TILE_SIZE + 32, y: 42, size: 1 },
      { kind: 'wall_banner', x: 8 * C.TILE_SIZE + 32, y: 42, size: 1 },
      { kind: 'wall_banner', x: 13 * C.TILE_SIZE + 32, y: 42, size: 1 }
    ];

    const tileVariants = Array.from({ length: C.ROOM_ROWS }, (_, r) =>
      Array.from({ length: C.ROOM_COLS }, (_, c) => (r * 7 + c * 5) % 4)
    );

    return {
      key: 'pvp_arena',
      gx: 0,
      gy: 0,
      type: 'pvp_arena',
      biomeId: bId,
      doors: {},
      visited: true,
      cleared: true,
      hasExit: false,
      portal: null,
      tiles,
      tileVariants,
      props,
      decor,
      enemies: [],
      bullets: [],
      pickups: [],
      pedestals: [],
      decals: []
    };
  }

  // ==================== Match Initialization ====================
  function getPvpSpawnCoords(role) {
    const C = getConst();
    const leftX = C.ROOM_MIN_X + 128;
    const rightX = C.ROOM_MAX_X - 128;
    const midY = C.CENTER_Y;
    if (role === 'guest') {
      return {
        p1x: rightX, p1y: midY, p1Aim: Math.PI,
        p2x: leftX, p2y: midY, p2Aim: 0
      };
    }
    return {
      p1x: leftX, p1y: midY, p1Aim: 0,
      p2x: rightX, p2y: midY, p2Aim: Math.PI
    };
  }

  function resetScarf(ent) {
    if (!ent || !Array.isArray(ent.scarf)) return;
    for (let i = 0; i < ent.scarf.length; i++) {
      ent.scarf[i].x = ent.x;
      ent.scarf[i].y = ent.y;
    }
  }

  function initMatch(state, modeRaw, opts) {
    if (!state) return null;
    const C = getConst();
    const o = opts || {};
    const mode = (modeRaw === 'pvp' || (modeRaw !== 'coop' && session.mode === 'pvp')) ? 'pvp' : 'coop';

    if (!session.active || (session.transport === 'bot' && session.mode !== mode)) {
      startBotSession(mode, o);
    }

    const p = state.player;
    const biomeId = o.biomeId || (state.floor && state.floor.biomeId) || state.biomeId || 'vault';
    const isBot = session.transport === 'bot' || Boolean(o.isBot);
    const partnerInfo = o.partnerInfo || session.remoteInfo || pickBotInfo(mode, {
      localCharId: p && p.characterId
    });
    partnerInfo.isBot = isBot;

    let p2x = C.CENTER_X + 64;
    let p2y = C.CENTER_Y;
    let p2Aim = 0;

    if (mode === 'pvp') {
      const spawns = getPvpSpawnCoords(session.role);
      p2x = spawns.p2x;
      p2y = spawns.p2y;
      p2Aim = spawns.p2Aim;

      if (o.setupRoom !== false) {
        const arena = createPvpArenaRoom(biomeId);
        state.biomeId = biomeId;
        state.floor = {
          biomeId,
          nodeType: 'pvp_arena',
          depth: 0,
          mutator: null,
          isPvp: true,
          rooms: { pvp_arena: arena },
          currentKey: 'pvp_arena',
          exitRoomKey: 'pvp_arena'
        };
        state.currentRoom = arena;
      }

      if (p) {
        p.x = spawns.p1x;
        p.y = spawns.p1y;
        p.vx = 0;
        p.vy = 0;
        p.aimAngle = spawns.p1Aim;
        p.maxHp = PVP_MAX_HP;
        p.hp = PVP_MAX_HP;
        p.shield = PVP_MAX_SHIELD;
        p.invulnTimer = 0.8;
        p.hitFlash = 0;
        p.overdriveTimer = 0;
        resetScarf(p);
      }
    } else if (p) {
      p2x = clamp(p.x + 56, C.ROOM_MIN_X + 36, C.ROOM_MAX_X - 36);
      p2y = clamp(p.y, C.ROOM_MIN_Y + 36, C.ROOM_MAX_Y - 36);
      p2Aim = p.aimAngle || 0;
    }

    const partner = createPartnerEntity(partnerInfo, p2x, p2y, mode);
    partner.aimAngle = p2Aim;
    partner.targetAim = p2Aim;

    state.mp = {
      active: true,
      mode,
      transport: session.transport || 'bot',
      role: session.role || 'host',
      code: session.code || '',
      isBot,
      partner,
      syncTimer: 0,
      pollTimer: 0,
      // Co-op
      coopHpMult: COOP_HP_MULT,
      reviveTime: REVIVE_TIME,
      reviveRadius: REVIVE_RADIUS,
      p1Downed: false,
      p1ReviveProgress: 0,
      sharedKills: 0,
      sharedShards: 0,
      // PvP BO3
      round: 1,
      roundsToWin: PVP_ROUNDS_TO_WIN,
      p1Wins: 0,
      p2Wins: 0,
      roundTimer: 0,
      roundBannerTimer: 1.6,
      roundOverTimer: 0,
      roundWinner: null,
      matchOver: false,
      matchWinner: null,
      // PvP Pickups
      pickupTimer: PVP_PICKUP_INTERVAL,
      pvpPickups: [],
      // PvP Abyssal Storm Ring
      stormActive: false,
      stormRadius: PVP_STORM_MAX_R,
      stormTargetRadius: PVP_STORM_MIN_R,
      stormStartTime: PVP_STORM_START,
      stormTickP1: 0,
      stormTickP2: 0,
      // Comms
      chatFeed: [],
      onMatchEnd: typeof o.onMatchEnd === 'function' ? o.onMatchEnd : null,
      // Internal trackers
      _lastRoomKey: state.currentRoom ? state.currentRoom.key : null,
      _lastKills: state.kills || 0,
      _scaledEnemyIds: new Set(),
      _shardsCredited: false
    };

    activeMatchStateRef = state;

    if (mode === 'coop') {
      scaleCoopEnemies(state);
    }

    if (!isBot && !o.fromRemoteStart) {
      sendPacket({
        type: 'match_start',
        mode,
        biomeId,
        info: session.localInfo,
        ts: Date.now()
      });
    }

    emitStateChange();
    return state.mp;
  }

  // ==================== Sync & Messaging API ====================
  function sendRoomSync(state) {
    if (!state || !state.mp || !state.mp.active || state.mp.isBot) return false;
    const room = state.currentRoom;
    const p = state.player;
    return sendPacket({
      type: 'room_sync',
      biomeId: (state.floor && state.floor.biomeId) || state.biomeId || 'vault',
      roomKey: room ? room.key : null,
      roomType: room ? room.type : null,
      cleared: room ? Boolean(room.cleared) : false,
      enemyCount: room && room.enemies ? room.enemies.length : 0,
      px: p ? Math.round(p.x) : 0,
      py: p ? Math.round(p.y) : 0,
      ts: Date.now()
    });
  }

  function sendHitEvent(target, dmg, fromX, fromY) {
    if (!session.active || session.transport === 'bot') return false;
    return sendPacket({
      type: 'hit',
      target: String(target || 'partner'),
      dmg: Number(dmg) || 1,
      fromX: Number.isFinite(fromX) ? Math.round(fromX) : 0,
      fromY: Number.isFinite(fromY) ? Math.round(fromY) : 0,
      ts: Date.now()
    });
  }

  function sendChatPing(text) {
    const clean = String(text || '').trim().slice(0, 48);
    if (!clean) return false;
    const sender = (session.localInfo && session.localInfo.name) || 'P1';
    if (activeMatchStateRef && activeMatchStateRef.mp) {
      const feed = activeMatchStateRef.mp.chatFeed;
      feed.push({ from: sender, isLocal: true, text: clean, life: 4.5, maxLife: 4.5 });
      if (feed.length > 6) feed.shift();
      if (activeMatchStateRef.player) {
        safeAddFloat(activeMatchStateRef, activeMatchStateRef.player.x, activeMatchStateRef.player.y - 44, `💬 ${clean}`, '#fde047', 14);
      }
    }
    return sendPacket({
      type: 'chat',
      from: sender,
      text: clean,
      ts: Date.now()
    });
  }

  // ==================== Partner Weapons & Projectiles ====================
  function firePartnerWeapon(state, partner, angle, isSkillBurst) {
    const room = state && state.currentRoom;
    const mp = state && state.mp;
    if (!room || !mp) return;
    if (!room.bullets) room.bullets = [];

    const wep = (partner.weapons && partner.weapons[partner.activeWeaponIdx || 0]) || resolveWeaponDef(partner.weaponId);
    const isPvp = mp.mode === 'pvp';
    const overdrive = (partner.overdriveTimer || 0) > 0;
    const count = isSkillBurst ? 5 : Math.min(4, Math.max(1, wep.count || 1));
    const spread = isSkillBurst ? 0.55 : (wep.spread || 0.06);
    const speed = Math.max(360, Math.min(680, (wep.bulletSpeed || 540) * (isPvp ? 0.86 : 0.96)));
    const baseDmg = isSkillBurst
      ? Math.max(10, (wep.damage || 12) * 1.15)
      : Math.max(6, (wep.damage || 12) * (overdrive ? 1.25 : 1.0));
    const range = Math.min(540, wep.range || 460);
    const life = clamp(range / speed, 0.35, 1.5);
    const color = isPvp ? (isSkillBurst ? '#fbbf24' : '#fb7185') : (wep.color || '#38bdf8');
    const glow = isPvp ? '#e11d48' : (wep.glow || '#0284c7');

    for (let i = 0; i < count; i++) {
      const offset = count === 1
        ? (Math.random() - 0.5) * spread
        : ((i / (count - 1)) - 0.5) * spread;
      const a = angle + offset;
      room.bullets.push({
        fromPlayer: true,
        fromPartner: true,
        pvpOwner: isPvp ? 'p2' : null,
        x: partner.x + Math.cos(a) * 18,
        y: partner.y + Math.sin(a) * 18,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        radius: isSkillBurst ? 6.5 : Math.max(4.5, Math.min(8, wep.bulletSize || 5.5)),
        color,
        glow,
        damage: baseDmg,
        life,
        pierce: isSkillBurst ? 1 : 0,
        bounces: 0,
        homing: Boolean(wep.behavior === 'homing'),
        hitIds: new Set(),
        trail: [{ x: partner.x, y: partner.y }]
      });
    }

    partner.recoil = Math.min(8, (wep.recoil || 4));
    partner.muzzleFlash = 0.08;
    partner.muzzleColor = color;
    if (isSkillBurst) {
      safeRing(state, { x: partner.x, y: partner.y, r: 10, maxR: 68, color, life: 0.28 });
      safeAddFloat(state, partner.x, partner.y - 34, isPvp ? '⚡ 战技爆发!' : '✦ 协同齐射!', color, 14);
      safeAudio('playSlash');
    } else {
      safeAudio('playShoot', wep.soundType || 'pistol');
    }
  }

  // ==================== PvP & Co-op Damage + BO3 Progression ====================
  function computePvpDamage(rawDmg, isTrueStormDmg) {
    if (isTrueStormDmg) return Math.max(1, Math.round(rawDmg));
    const scaled = Math.round((Number(rawDmg) || 1) * PVP_DMG_SCALE);
    return clamp(scaled, 1, PVP_SINGLE_HIT_CAP);
  }

  function handlePvpRoundKO(state, winner, opts) {
    const mp = state && state.mp;
    if (!mp || mp.mode !== 'pvp' || mp.roundOverTimer > 0 || mp.matchOver) return;
    const o = opts || {};

    const p = state.player;
    const partner = mp.partner;
    mp.roundWinner = winner;

    if (winner === 'p1') mp.p1Wins += 1;
    else if (winner === 'p2') mp.p2Wins += 1;

    // Dramatic KO Slow-Mo & Impact VFX
    state.slowMoTimer = Math.max(state.slowMoTimer || 0, 0.85);
    safeShake(state, 14);
    const loser = winner === 'p1' ? partner : p;
    if (loser) {
      safeRing(state, { x: loser.x, y: loser.y, r: 14, maxR: 155, color: winner === 'p1' ? '#38bdf8' : '#fb7185', life: 0.45 });
      safeBurst(state, loser.x, loser.y, winner === 'p1' ? '#fde047' : '#f43f5e', 24, 240);
    }
    safeAudio('playBossRoar');

    if (state.currentRoom) {
      state.currentRoom.bullets = [];
    }

    const roundLabel = winner === 'p1'
      ? `🏆 第 ${mp.round} 局 K.O.！P1 胜出 (${mp.p1Wins}:${mp.p2Wins})`
      : `💀 第 ${mp.round} 局 K.O.！${partner ? partner.name : 'P2'} 胜出 (${mp.p1Wins}:${mp.p2Wins})`;
    const C = getConst();
    safeAddFloat(state, C.CENTER_X, C.CENTER_Y - 56, roundLabel, winner === 'p1' ? '#fde047' : '#fb7185', 20);

    if (!mp.isBot && !o.fromRemote) {
      sendPacket({
        type: 'round_sync',
        round: mp.round,
        winner: winner === 'p1' ? 'me' : 'you',
        p1Wins: mp.p1Wins,
        p2Wins: mp.p2Wins,
        ts: Date.now()
      });
    }

    // Check BO3 Match Victory
    if (mp.p1Wins >= mp.roundsToWin || mp.p2Wins >= mp.roundsToWin) {
      mp.matchOver = true;
      mp.matchWinner = mp.p1Wins >= mp.roundsToWin ? 'p1' : 'p2';
      const didP1Win = mp.matchWinner === 'p1';
      const rewardShards = didP1Win ? PVP_WIN_SHARDS : PVP_PARTICIPATION_SHARDS;

      if (!mp._shardsCredited) {
        mp._shardsCredited = true;
        mp.sharedShards += rewardShards;
        if (p) p.runShards = (p.runShards || 0) + rewardShards;
        if (XLY.Save && XLY.Save.data) {
          XLY.Save.data.shards = (Number(XLY.Save.data.shards) || 0) + rewardShards;
        }
      }

      safeAddFloat(
        state,
        C.CENTER_X,
        C.CENTER_Y - 22,
        didP1Win ? `👑 决斗总胜利！灵魂碎片 +${rewardShards}` : `⚔ 决斗结束 · 参与奖励 灵魂碎片 +${rewardShards}`,
        didP1Win ? '#fde047' : '#38bdf8',
        18
      );
      if (didP1Win) safeAudio('playVictoryFanfare');

      if (typeof mp.onMatchEnd === 'function') {
        try {
          mp.onMatchEnd({
            mode: 'pvp',
            winner: mp.matchWinner,
            victory: didP1Win,
            p1Wins: mp.p1Wins,
            p2Wins: mp.p2Wins,
            roundsPlayed: mp.round,
            rewardShards,
            partnerName: partner ? partner.name : 'P2'
          });
        } catch {
          // Guard callback
        }
      }
      return;
    }

    mp.roundOverTimer = 2.2;
  }

  function startNextPvpRound(state) {
    const mp = state && state.mp;
    if (!mp || mp.mode !== 'pvp' || mp.matchOver) return;
    const p = state.player;
    const partner = mp.partner;
    const spawns = getPvpSpawnCoords(mp.role);

    mp.round += 1;
    mp.roundTimer = 0;
    mp.roundOverTimer = 0;
    mp.roundWinner = null;
    mp.roundBannerTimer = 1.6;
    mp.pickupTimer = PVP_PICKUP_INTERVAL;
    mp.pvpPickups = [];
    mp.stormActive = false;
    mp.stormRadius = PVP_STORM_MAX_R;
    mp.stormTickP1 = 0;
    mp.stormTickP2 = 0;

    if (state.currentRoom) {
      state.currentRoom.bullets = [];
    }

    if (p) {
      p.x = spawns.p1x;
      p.y = spawns.p1y;
      p.vx = 0;
      p.vy = 0;
      p.aimAngle = spawns.p1Aim;
      p.maxHp = PVP_MAX_HP;
      p.hp = PVP_MAX_HP;
      p.shield = PVP_MAX_SHIELD;
      p.invulnTimer = 0.85;
      p.hitFlash = 0;
      p.overdriveTimer = 0;
      resetScarf(p);
    }

    if (partner) {
      partner.x = spawns.p2x;
      partner.y = spawns.p2y;
      partner.targetX = spawns.p2x;
      partner.targetY = spawns.p2y;
      partner.vx = 0;
      partner.vy = 0;
      partner.aimAngle = spawns.p2Aim;
      partner.targetAim = spawns.p2Aim;
      partner.maxHp = PVP_MAX_HP;
      partner.hp = PVP_MAX_HP;
      partner.shield = PVP_MAX_SHIELD;
      partner.invulnTimer = 0.85;
      partner.hitFlash = 0;
      partner.overdriveTimer = 0;
      partner.downed = false;
      resetScarf(partner);
    }

    const C = getConst();
    safeAddFloat(state, C.CENTER_X, C.CENTER_Y - 56, `⚔ 第 ${mp.round} 局开始！(${mp.p1Wins}:${mp.p2Wins})`, '#fde047', 20);
    safeAudio('playDoorOpen');
  }

  function damagePartner(state, dmg, fromX, fromY, opts) {
    const mp = state && state.mp;
    const partner = mp && mp.partner;
    if (!mp || !mp.active || !partner) return false;
    if (mp.matchOver || mp.roundOverTimer > 0) return false;
    if (partner.downed) return false;

    const o = opts || {};
    if (!o.ignoreInvuln && ((partner.invulnTimer || 0) > 0 || (partner.dodgeTimer || 0) > 0)) {
      return false;
    }

    const isPvp = mp.mode === 'pvp';
    const finalDmg = isPvp
      ? computePvpDamage(dmg, Boolean(o.isStorm))
      : Math.max(1, Math.round(Number(dmg) || 1));

    let rem = finalDmg;
    if ((partner.shield || 0) > 0) {
      const absorbed = Math.min(partner.shield, rem);
      partner.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      partner.hp = Math.max(0, partner.hp - rem);
    }

    partner.invulnTimer = o.isStorm ? 0.15 : (isPvp ? 0.42 : 0.6);
    partner.hitFlash = 0.2;

    if (fromX !== undefined && fromY !== undefined && !o.isStorm) {
      const a = Math.atan2(partner.y - fromY, partner.x - fromX);
      partner.vx = (partner.vx || 0) + Math.cos(a) * 155;
      partner.vy = (partner.vy || 0) + Math.sin(a) * 155;
    }

    safeBurst(state, partner.x, partner.y, isPvp ? '#fb7185' : '#38bdf8', 10, 155);
    safeAddFloat(state, partner.x, partner.y - 26, `-${finalDmg}`, isPvp ? '#fde047' : '#fb7185', 15);
    safeAudio(isPvp ? 'playHit' : 'playPlayerHurt', isPvp ? finalDmg >= 4 : undefined);

    if (!mp.isBot && o.sendNetworkHit && !o.fromRemote && !o.isStorm) {
      sendHitEvent('partner', dmg, fromX, fromY);
    }

    if (partner.hp <= 0) {
      if (isPvp) {
        handlePvpRoundKO(state, 'p1');
      } else {
        partner.downed = true;
        partner.reviveProgress = 0;
        partner.vx = 0;
        partner.vy = 0;
        safeRing(state, { x: partner.x, y: partner.y, r: 10, maxR: REVIVE_RADIUS, color: '#fbbf24', life: 0.45 });
        safeAddFloat(state, partner.x, partner.y - 36, '⚠ 队友倒地！靠近救援 (2.2s)', '#fbbf24', 16);
        safeAudio('playPlayerHurt');
      }
    }

    return true;
  }

  function damageLocalPlayerPvp(state, dmg, fromX, fromY, opts) {
    const mp = state && state.mp;
    const p = state && state.player;
    if (!mp || !mp.active || mp.mode !== 'pvp' || !p) return false;
    if (mp.matchOver || mp.roundOverTimer > 0) return false;

    const o = opts || {};
    if (!o.ignoreInvuln && ((p.invulnTimer || 0) > 0 || (p.dodgeTimer || 0) > 0)) {
      return false;
    }

    const finalDmg = computePvpDamage(dmg, Boolean(o.isStorm));
    let rem = finalDmg;
    if ((p.shield || 0) > 0) {
      const absorbed = Math.min(p.shield, rem);
      p.shield -= absorbed;
      rem -= absorbed;
    }
    if (rem > 0) {
      p.hp = Math.max(0, p.hp - rem);
    }

    p.invulnTimer = o.isStorm ? 0.15 : 0.42;
    p.hitFlash = 0.2;

    if (fromX !== undefined && fromY !== undefined && !o.isStorm) {
      const a = Math.atan2(p.y - fromY, p.x - fromX);
      p.vx = (p.vx || 0) + Math.cos(a) * 165;
      p.vy = (p.vy || 0) + Math.sin(a) * 165;
    }

    safeShake(state, o.isStorm ? 4 : 8);
    safeBurst(state, p.x, p.y, '#ef4444', 10, 160);
    safeAddFloat(state, p.x, p.y - 26, `-${finalDmg}`, '#f87171', 16);
    safeAudio('playPlayerHurt');

    if (p.hp <= 0) {
      handlePvpRoundKO(state, 'p2');
    }

    return true;
  }

  function handleCoopPlayerDown(state) {
    const mp = state && state.mp;
    const p = state && state.player;
    if (!mp || !mp.active || mp.mode !== 'coop' || !p) return false;
    const partner = mp.partner;
    if (!partner || partner.downed || partner.hp <= 0) {
      // Both down -> full defeat
      return false;
    }
    mp.p1Downed = true;
    mp.p1ReviveProgress = 0;
    p.hp = 1; // Keep alive in downed state until rescued or wipe
    p.invulnTimer = 1.5;
    safeRing(state, { x: p.x, y: p.y, r: 10, maxR: REVIVE_RADIUS, color: '#fb7185', life: 0.45 });
    safeAddFloat(state, p.x, p.y - 36, '⚠ 已倒地！等待队友靠近救援…', '#fbbf24', 17);
    return true;
  }

  // ==================== Co-op Scaling & Rescue Beacon ====================
  function scaleCoopEnemies(state) {
    const mp = state && state.mp;
    const room = state && state.currentRoom;
    if (!mp || mp.mode !== 'coop' || !room || !Array.isArray(room.enemies)) return;
    for (const e of room.enemies) {
      if (!e || e.hp <= 0 || e._coopScaled) continue;
      if (e.id && mp._scaledEnemyIds.has(e.id)) {
        e._coopScaled = true;
        continue;
      }
      e._coopScaled = true;
      if (e.id) mp._scaledEnemyIds.add(e.id);
      e.maxHp = Math.max(2, Math.round((e.maxHp || e.hp) * COOP_HP_MULT));
      e.hp = Math.max(2, Math.round(e.hp * COOP_HP_MULT));
    }
  }

  function updateCoopRevive(state, dt) {
    const mp = state.mp;
    const p = state.player;
    const partner = mp.partner;
    if (!p || !partner) return;

    const d = dist(p.x, p.y, partner.x, partner.y);

    // P1 rescuing downed P2
    if (partner.downed) {
      if (!mp.p1Downed && p.hp > 0 && d <= REVIVE_RADIUS) {
        partner.reviveProgress = Math.min(REVIVE_TIME, (partner.reviveProgress || 0) + dt);
        if (partner.reviveProgress >= REVIVE_TIME) {
          partner.downed = false;
          partner.reviveProgress = 0;
          partner.hp = Math.max(2, Math.ceil(partner.maxHp * 0.5));
          partner.invulnTimer = 1.8;
          safeRing(state, { x: partner.x, y: partner.y, r: 12, maxR: 110, color: '#34d399', life: 0.42 });
          safeBurst(state, partner.x, partner.y, '#6ee7b7', 20, 190);
          safeAddFloat(state, partner.x, partner.y - 36, '💚 救援成功！恢复 50% 生命', '#34d399', 16);
          safeAudio('playHeal');
          if (!mp.isBot) sendPacket({ type: 'revive', target: 'partner', hp: partner.hp, ts: Date.now() });
        }
      } else {
        partner.reviveProgress = Math.max(0, (partner.reviveProgress || 0) - dt * 0.55);
      }
    }

    // P2 rescuing downed P1
    if (mp.p1Downed) {
      p.vx *= 0.25;
      p.vy *= 0.25;
      p.invulnTimer = Math.max(p.invulnTimer || 0, 0.25);
      if (!partner.downed && partner.hp > 0 && d <= REVIVE_RADIUS) {
        mp.p1ReviveProgress = Math.min(REVIVE_TIME, (mp.p1ReviveProgress || 0) + dt);
        if (mp.p1ReviveProgress >= REVIVE_TIME) {
          mp.p1Downed = false;
          mp.p1ReviveProgress = 0;
          p.hp = Math.max(2, Math.ceil((p.maxHp || 12) * 0.5));
          p.invulnTimer = 1.8;
          safeRing(state, { x: p.x, y: p.y, r: 12, maxR: 110, color: '#34d399', life: 0.42 });
          safeBurst(state, p.x, p.y, '#6ee7b7', 20, 190);
          safeAddFloat(state, p.x, p.y - 36, '💚 队友拉起成功！恢复 50% 生命', '#34d399', 16);
          safeAudio('playHeal');
        }
      } else {
        mp.p1ReviveProgress = Math.max(0, (mp.p1ReviveProgress || 0) - dt * 0.55);
      }
    }
  }

  // ==================== PvP Center Power-ups & Abyssal Storm Ring ====================
  const PVP_PICKUP_DEFS = [
    { kind: 'heal', icon: '💚', label: '生命补给', color: '#34d399' },
    { kind: 'overdrive', icon: '⚡', label: '超频充能', color: '#fde047' },
    { kind: 'shield', icon: '🛡', label: '护盾核心', color: '#38bdf8' }
  ];

  function applyPvpPickup(state, recipient, isLocalPlayer, pk) {
    if (!recipient || !pk) return;
    if (pk.kind === 'heal') {
      if (recipient.hp < recipient.maxHp) {
        recipient.hp = Math.min(recipient.maxHp, recipient.hp + 6);
        safeAddFloat(state, recipient.x, recipient.y - 34, '💚 治疗 +6 HP', '#34d399', 15);
      } else {
        recipient.shield = Math.min(PVP_MAX_SHIELD + 2, (recipient.shield || 0) + 2);
        safeAddFloat(state, recipient.x, recipient.y - 34, '🛡 满血转盾 +2', '#38bdf8', 15);
      }
      safeAudio('playHeal');
    } else if (pk.kind === 'overdrive') {
      recipient.overdriveTimer = Math.max(recipient.overdriveTimer || 0, 4.5);
      safeAddFloat(state, recipient.x, recipient.y - 34, '⚡ 超频充能 (4.5s)!', '#fde047', 16);
      safeAudio('playOverdrive');
    } else if (pk.kind === 'shield') {
      recipient.shield = Math.min(PVP_MAX_SHIELD + 2, (recipient.shield || 0) + 3);
      safeAddFloat(state, recipient.x, recipient.y - 34, '🛡 护盾 +3', '#38bdf8', 15);
      safeAudio('playRelic');
    }
    safeRing(state, { x: pk.x, y: pk.y, r: 8, maxR: 56, color: pk.color, life: 0.28 });
    safeBurst(state, pk.x, pk.y, pk.color, 12, 145);
    if (isLocalPlayer && state.mp && !state.mp.isBot) {
      sendPacket({ type: 'pvp_pickup_taken', id: pk.id, ts: Date.now() });
    }
  }

  function updatePvpArenaMechanics(state, dt) {
    const C = getConst();
    const mp = state.mp;
    const p = state.player;
    const partner = mp.partner;
    if (!mp || mp.mode !== 'pvp') return;

    if (mp.roundBannerTimer > 0) {
      mp.roundBannerTimer = Math.max(0, mp.roundBannerTimer - dt);
    }

    if (mp.matchOver) return;

    if (mp.roundOverTimer > 0) {
      mp.roundOverTimer = Math.max(0, mp.roundOverTimer - dt);
      if (mp.roundOverTimer <= 0) {
        startNextPvpRound(state);
      }
      return;
    }

    mp.roundTimer += dt;

    // 1. Periodic center power-up spawns every 9s (host/bot authoritative)
    const isAuthority = mp.isBot || mp.role === 'host';
    if (isAuthority) {
      mp.pickupTimer -= dt;
      if (mp.pickupTimer <= 0) {
        mp.pickupTimer = PVP_PICKUP_INTERVAL;
        if (mp.pvpPickups.length < 2) {
          const def = PVP_PICKUP_DEFS[Math.floor(Math.random() * PVP_PICKUP_DEFS.length)];
          const angle = Math.random() * Math.PI * 2;
          const off = mp.pvpPickups.length === 0 ? 0 : 48;
          const pk = {
            id: `pvp_pk_${Date.now()}_${Math.floor(Math.random() * 999)}`,
            kind: def.kind,
            icon: def.icon,
            label: def.label,
            color: def.color,
            x: C.CENTER_X + Math.cos(angle) * off,
            y: C.CENTER_Y + Math.sin(angle) * off,
            bob: 0
          };
          mp.pvpPickups.push(pk);
          safeRing(state, { x: pk.x, y: pk.y, r: 8, maxR: 54, color: pk.color, life: 0.32 });
          safeAddFloat(state, pk.x, pk.y - 26, `${pk.icon} 中央补给刷新！`, pk.color, 15);
          if (!mp.isBot) sendPacket({ type: 'pvp_pickup_spawn', pickup: pk, ts: Date.now() });
        }
      }
    }

    // Collect PvP pickups
    const keptPickups = [];
    for (const pk of mp.pvpPickups) {
      pk.bob = (pk.bob || 0) + dt * 4;
      if (p && dist(p.x, p.y, pk.x, pk.y) <= 30) {
        applyPvpPickup(state, p, true, pk);
        continue;
      }
      if (partner && dist(partner.x, partner.y, pk.x, pk.y) <= 30) {
        applyPvpPickup(state, partner, false, pk);
        continue;
      }
      keptPickups.push(pk);
    }
    mp.pvpPickups = keptPickups;

    // 2. Shrinking Abyssal Storm Ring (starts at t=28s, R=520 -> 95, 1 dmg/s outside)
    if (mp.roundTimer >= mp.stormStartTime) {
      if (!mp.stormActive) {
        mp.stormActive = true;
        safeAddFloat(state, C.CENTER_X, C.CENTER_Y - 76, '🌀 深渊缩圈启动！向中央靠拢！', '#c084fc', 19);
        safeShake(state, 6);
      }
      mp.stormRadius = Math.max(mp.stormTargetRadius, mp.stormRadius - PVP_STORM_SHRINK_RATE * dt);

      if (p && dist(p.x, p.y, C.CENTER_X, C.CENTER_Y) > mp.stormRadius) {
        mp.stormTickP1 += dt;
        if (mp.stormTickP1 >= 1.0) {
          mp.stormTickP1 -= 1.0;
          damageLocalPlayerPvp(state, 1, C.CENTER_X, C.CENTER_Y, { isStorm: true, ignoreInvuln: true });
        }
      } else {
        mp.stormTickP1 = 0;
      }

      if (partner && !mp.matchOver && mp.roundOverTimer <= 0 && dist(partner.x, partner.y, C.CENTER_X, C.CENTER_Y) > mp.stormRadius) {
        mp.stormTickP2 += dt;
        if (mp.stormTickP2 >= 1.0) {
          mp.stormTickP2 -= 1.0;
          damagePartner(state, 1, C.CENTER_X, C.CENTER_Y, { isStorm: true, ignoreInvuln: true });
        }
      } else {
        mp.stormTickP2 = 0;
      }
    }
  }

  // ==================== Bullet & Combat Collision Sync ====================
  function updateMultiplayerCombat(state, dt) {
    const mp = state.mp;
    const room = state.currentRoom;
    const p = state.player;
    const partner = mp.partner;
    if (!room || !partner) return;

    const isPvp = mp.mode === 'pvp';
    const bullets = room.bullets || [];

    // Transmit newly fired P1 bullets in networked mode
    if (!mp.isBot) {
      for (const b of bullets) {
        if (b.fromPlayer && !b.fromPartner && !b._mpSent) {
          b._mpSent = true;
          sendPacket({
            type: 'fire',
            x: Math.round(b.x),
            y: Math.round(b.y),
            vx: Math.round(b.vx),
            vy: Math.round(b.vy),
            radius: b.radius || 5,
            color: b.color || '#fde047',
            glow: b.glow || '#f59e0b',
            damage: Math.round(b.damage || 10),
            life: Number((b.life || 0.9).toFixed(2))
          });
        }
      }
    }

    if (isPvp) {
      // PvP bullet-vs-fighter collisions + homing steer
      const kept = [];
      for (const b of bullets) {
        if (b.homing) {
          const tgt = b.fromPartner ? p : partner;
          if (tgt && tgt.hp > 0) {
            const curA = Math.atan2(b.vy, b.vx);
            const tgtA = Math.atan2(tgt.y - b.y, tgt.x - b.x);
            const spd = Math.hypot(b.vx, b.vy) || 400;
            const nextA = lerpAngle(curA, tgtA, clamp(4.2 * dt, 0, 1));
            b.vx = Math.cos(nextA) * spd;
            b.vy = Math.sin(nextA) * spd;
          }
        }

        // P1 bullets hitting P2
        if (b.fromPlayer && !b.fromPartner) {
          if (dist(b.x, b.y, partner.x, partner.y) <= (partner.radius || 15) + (b.radius || 5)) {
            if (!mp.isBot) {
              // In networked PvP, the synced bullet resolves authoritatively on P2's client (avoid double-damage)
              safeBurst(state, b.x, b.y, '#fb7185', 6, 120);
              safeAudio('playHit', false);
              if ((b.pierce || 0) > 0) {
                b.pierce -= 1;
                kept.push(b);
              }
              continue;
            }
            const hit = damagePartner(state, b.damage || 10, b.x, b.y);
            if (hit) {
              if ((b.pierce || 0) > 0) {
                b.pierce -= 1;
                kept.push(b);
              }
              continue;
            }
          }
          kept.push(b);
          continue;
        }

        // P2 bullets hitting P1
        if (b.fromPartner) {
          if (p && dist(b.x, b.y, p.x, p.y) <= (p.radius || 15) + (b.radius || 5)) {
            const hit = damageLocalPlayerPvp(state, b.damage || 10, b.x, b.y);
            if (hit) {
              if ((b.pierce || 0) > 0) {
                b.pierce -= 1;
                kept.push(b);
              }
              continue;
            }
          }
          kept.push(b);
          continue;
        }

        kept.push(b);
      }
      room.bullets = kept;

      // P1 melee slashes hitting P2 & cleaving P2 bullets
      if (Array.isArray(state.slashes)) {
        for (const s of state.slashes) {
          if (s._mpChecked) continue;
          s._mpChecked = true;
          const reach = s.radius || 112;
          if (dist(s.x, s.y, partner.x, partner.y) <= reach + (partner.radius || 15)) {
            let diff = Math.atan2(partner.y - s.y, partner.x - s.x) - (s.angle || 0);
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) < 1.15) {
              damagePartner(state, 12, s.x, s.y, { sendNetworkHit: true });
            }
          }
          // Cleave P2 bullets inside P1 slash arc
          room.bullets = room.bullets.filter((b) => {
            if (!b.fromPartner) return true;
            return dist(s.x, s.y, b.x, b.y) > reach + 8;
          });
        }
      }

      // P1 beams (railgun/skills) hitting P2
      if (Array.isArray(state.beams)) {
        for (const bm of state.beams) {
          if (bm._mpChecked) continue;
          bm._mpChecked = true;
          const segX = bm.x2 - bm.x1;
          const segY = bm.y2 - bm.y1;
          const lenSq = segX * segX + segY * segY;
          if (lenSq > 1) {
            const t = clamp(((partner.x - bm.x1) * segX + (partner.y - bm.y1) * segY) / lenSq, 0, 1);
            if (dist(bm.x1 + segX * t, bm.y1 + segY * t, partner.x, partner.y) <= (partner.radius || 15) + (bm.width || 8) * 0.6) {
              damagePartner(state, 14, bm.x1, bm.y1, { sendNetworkHit: true });
            }
          }
        }
      }

      // Guard if P1 HP reached 0 from external damage source in PvP
      if (p && p.hp <= 0 && !mp.matchOver && mp.roundOverTimer <= 0) {
        handlePvpRoundKO(state, 'p2');
      }
      return;
    }

    // Co-op mode:
    // 1. Enemy bullets & enemies can hurt partner (enables downed rescue gameplay!)
    if (!partner.downed) {
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        if (b.fromPlayer) continue;
        if (dist(b.x, b.y, partner.x, partner.y) <= (partner.radius || 15) + (b.radius || 5) - 2) {
          const hit = damagePartner(state, b.damage || 1, b.x, b.y);
          if (hit) bullets.splice(i, 1);
        }
      }

      if (Array.isArray(room.enemies)) {
        for (const e of room.enemies) {
          if (e.hp <= 0 || (e.spawnTimer || 0) > 0) continue;
          if (dist(e.x, e.y, partner.x, partner.y) < (e.radius || 16) + (partner.radius || 15) - 3) {
            damagePartner(state, e.damage || 1, e.x, e.y);
          }
        }
      }
    }

    // 2. Ensure P2 bullets also damage enemies if called standalone without updateCombat
    if (Array.isArray(room.enemies) && room.enemies.length > 0) {
      for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        if (!b.fromPartner) continue;
        let dead = false;
        for (const e of room.enemies) {
          if (e.hp <= 0 || (e.spawnTimer || 0) > 0) continue;
          if (b.hitIds && b.hitIds.has(e.id)) continue;
          if (dist(b.x, b.y, e.x, e.y) <= (e.radius || 16) + (b.radius || 5)) {
            if (b.hitIds) b.hitIds.add(e.id);
            if (XLY.Combat && typeof XLY.Combat.damageEnemy === 'function') {
              XLY.Combat.damageEnemy(state, e, b.damage || 10, { fromX: b.x, fromY: b.y, knockback: 80 });
            } else {
              e.hp = Math.max(0, e.hp - Math.round(b.damage || 10));
            }
            if ((b.pierce || 0) > 0) {
              b.pierce -= 1;
            } else {
              dead = true;
              break;
            }
          }
        }
        if (dead) bullets.splice(i, 1);
      }
    }

    // 3. Track shared kills & bonus Co-op shards
    const curKills = state.kills || 0;
    if (curKills > (mp._lastKills || 0)) {
      const gained = curKills - (mp._lastKills || 0);
      mp._lastKills = curKills;
      mp.sharedKills += gained;
      if (p && Math.floor(mp.sharedKills / 4) > Math.floor((mp.sharedKills - gained) / 4)) {
        mp.sharedShards += 1;
        p.runShards = (p.runShards || 0) + 1;
      }
    }
  }

  // ==================== Smart Tactical Bot AI ====================
  function tryBotDodge(state, partner, bullets, isPvp) {
    if ((partner.dodgeCd || 0) > 0 || (partner.dodgeTimer || 0) > 0) return false;
    for (const b of bullets) {
      const dangerous = isPvp ? (b.fromPlayer && !b.fromPartner) : !b.fromPlayer;
      if (!dangerous) continue;
      const d = dist(partner.x, partner.y, b.x, b.y);
      if (d > 78) continue;
      const toPartnerX = partner.x - b.x;
      const toPartnerY = partner.y - b.y;
      const dot = toPartnerX * b.vx + toPartnerY * b.vy;
      if (dot > 0) {
        const bAng = Math.atan2(b.vy, b.vx);
        const perp = bAng + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        partner.dodgeDirX = Math.cos(perp);
        partner.dodgeDirY = Math.sin(perp);
        partner.dodgeTimer = 0.22;
        partner.dodgeCd = isPvp ? 1.85 : 1.5;
        partner.invulnTimer = Math.max(partner.invulnTimer || 0, 0.25);
        safeBurst(state, partner.x, partner.y, partner.color, 6, 120);
        return true;
      }
    }
    return false;
  }

  function updateBotPartner(state, dt) {
    const C = getConst();
    const mp = state.mp;
    const p = state.player;
    const partner = mp.partner;
    const room = state.currentRoom;
    if (!partner || !room || partner.downed) return;
    if (mp.matchOver || mp.roundOverTimer > 0) return;

    const isPvp = mp.mode === 'pvp';
    const bullets = room.bullets || [];

    // Strafe oscillation timer
    partner.aiStrafeTimer = (partner.aiStrafeTimer || 0) - dt;
    if (partner.aiStrafeTimer <= 0) {
      partner.aiStrafeDir = -(partner.aiStrafeDir || 1);
      partner.aiStrafeTimer = 0.9 + Math.random() * 1.4;
    }

    // Dodge roll motion
    if ((partner.dodgeTimer || 0) > 0) {
      partner.dodgeTimer = Math.max(0, partner.dodgeTimer - dt);
      const dashSpd = (partner.speed || 255) * 2.35;
      partner.x += partner.dodgeDirX * dashSpd * dt;
      partner.y += partner.dodgeDirY * dashSpd * dt;
      if (partner.afterimages) {
        partner.afterimages.push({ x: partner.x, y: partner.y, alpha: 0.45, color: partner.color });
        if (partner.afterimages.length > 6) partner.afterimages.shift();
      }
      resolveWalls(room, partner);
      return;
    }

    // Reactive bullet dodge
    tryBotDodge(state, partner, bullets, isPvp);

    const overdriveMult = (partner.overdriveTimer || 0) > 0 ? 1.24 : 1.0;
    const moveSpd = (partner.speed || 255) * overdriveMult;
    const wep = (partner.weapons && partner.weapons[partner.activeWeaponIdx || 0]) || resolveWeaponDef(partner.weaponId);
    const fireInterval = clamp(1 / Math.max(0.8, (wep.fireRate || 2.8) * (isPvp ? 0.78 : 0.95) * overdriveMult), 0.14, 1.1);

    let desiredX = 0;
    let desiredY = 0;
    let aimTarget = null;
    let shouldFire = false;

    if (isPvp) {
      // PvP Rival AI
      const distFromCenter = dist(partner.x, partner.y, C.CENTER_X, C.CENTER_Y);
      const inStormDanger = mp.stormActive && distFromCenter > Math.max(40, mp.stormRadius - 42);

      // Check contesting nearby center power-up
      let targetPickup = null;
      if (mp.pvpPickups && mp.pvpPickups.length > 0) {
        let bestPd = partner.hp < partner.maxHp * 0.65 ? 420 : 240;
        for (const pk of mp.pvpPickups) {
          const pd = dist(partner.x, partner.y, pk.x, pk.y);
          if (pd < bestPd) {
            bestPd = pd;
            targetPickup = pk;
          }
        }
      }

      if (inStormDanger) {
        const toC = Math.atan2(C.CENTER_Y - partner.y, C.CENTER_X - partner.x);
        desiredX = Math.cos(toC);
        desiredY = Math.sin(toC);
      } else if (targetPickup) {
        const toPk = Math.atan2(targetPickup.y - partner.y, targetPickup.x - partner.x);
        desiredX = Math.cos(toPk);
        desiredY = Math.sin(toPk);
      } else if (p) {
        const dp = dist(partner.x, partner.y, p.x, p.y);
        const angToP = Math.atan2(p.y - partner.y, p.x - partner.x);
        const idealDist = wep.behavior === 'melee_wave' || wep.behavior === 'shotgun' ? 145 : 235;
        let radial = 0;
        if (dp > idealDist + 55) radial = 0.8;
        else if (dp < idealDist - 55) radial = -0.85;
        const strafe = partner.aiStrafeDir * 0.85;
        desiredX = Math.cos(angToP) * radial - Math.sin(angToP) * strafe;
        desiredY = Math.sin(angToP) * radial + Math.cos(angToP) * strafe;
      }

      if (p && p.hp > 0) {
        const leadT = clamp(dist(partner.x, partner.y, p.x, p.y) / 900, 0.04, 0.28);
        aimTarget = {
          x: p.x + (p.vx || 0) * leadT,
          y: p.y + (p.vy || 0) * leadT
        };
        shouldFire = dist(partner.x, partner.y, p.x, p.y) < 520;
      }
    } else {
      // Co-op Smart Partner AI
      // Priority 1: Rescue downed P1
      if (mp.p1Downed && p) {
        const toP = Math.atan2(p.y - partner.y, p.x - partner.x);
        if (dist(partner.x, partner.y, p.x, p.y) > 28) {
          desiredX = Math.cos(toP);
          desiredY = Math.sin(toP);
        }
      }

      // Find nearest live enemy
      let nearestE = null;
      let bestEd = Infinity;
      for (const e of (room.enemies || [])) {
        if (e.hp <= 0 || (e.spawnTimer || 0) > 0) continue;
        const d = dist(partner.x, partner.y, e.x, e.y);
        if (d < bestEd) {
          bestEd = d;
          nearestE = e;
        }
      }

      if (nearestE) {
        aimTarget = { x: nearestE.x, y: nearestE.y };
        shouldFire = bestEd < 480;
        if (!mp.p1Downed) {
          const ang = Math.atan2(nearestE.y - partner.y, nearestE.x - partner.x);
          const ideal = wep.behavior === 'melee_wave' ? 95 : 200;
          let radial = 0;
          if (bestEd > ideal + 45) radial = 0.85;
          else if (bestEd < ideal - 45) radial = -0.85;
          const strafe = partner.aiStrafeDir * 0.72;
          desiredX = Math.cos(ang) * radial - Math.sin(ang) * strafe;
          desiredY = Math.sin(ang) * radial + Math.cos(ang) * strafe;
        }
      } else if (!mp.p1Downed && p) {
        // Follow P1 cleanly when room is peaceful
        const followX = clamp(p.x - Math.cos(p.aimAngle || 0) * 62 + 34, C.ROOM_MIN_X + 36, C.ROOM_MAX_X - 36);
        const followY = clamp(p.y - Math.sin(p.aimAngle || 0) * 62 + 20, C.ROOM_MIN_Y + 36, C.ROOM_MAX_Y - 36);
        const fd = dist(partner.x, partner.y, followX, followY);
        if (fd > 22) {
          const fa = Math.atan2(followY - partner.y, followX - partner.x);
          const pace = clamp(fd / 75, 0.35, 1.0);
          desiredX = Math.cos(fa) * pace;
          desiredY = Math.sin(fa) * pace;
        }
        aimTarget = { x: p.x + Math.cos(p.aimAngle || 0) * 120, y: p.y + Math.sin(p.aimAngle || 0) * 120 };
      }
    }

    // Apply movement & knockback damping
    const len = Math.hypot(desiredX, desiredY);
    if (len > 0.01) {
      desiredX /= len;
      desiredY /= len;
    }
    partner.x += (desiredX * moveSpd + (partner.vx || 0)) * dt;
    partner.y += (desiredY * moveSpd + (partner.vy || 0)) * dt;
    partner.vx = (partner.vx || 0) * Math.pow(0.08, dt);
    partner.vy = (partner.vy || 0) * Math.pow(0.08, dt);
    resolveWalls(room, partner);

    if (aimTarget) {
      const targetAngle = Math.atan2(aimTarget.y - partner.y, aimTarget.x - partner.x);
      partner.aimAngle = lerpAngle(partner.aimAngle || 0, targetAngle, clamp(12 * dt, 0, 1));
      partner.facing = Math.cos(partner.aimAngle) >= 0 ? 1 : -1;
    }

    // Fire weapon & periodic skill burst
    if (shouldFire && (partner.fireCd || 0) <= 0) {
      if ((partner.skillCd || 0) <= 0) {
        partner.skillCd = isPvp ? 6.2 : 5.4;
        partner.fireCd = fireInterval * 1.25;
        firePartnerWeapon(state, partner, partner.aimAngle, true);
      } else {
        partner.fireCd = fireInterval;
        firePartnerWeapon(state, partner, partner.aimAngle, false);
      }
    }
  }

  // ==================== Remote Packet Processing ====================
  function processIncomingPackets(state) {
    const mp = state.mp;
    const partner = mp.partner;
    const room = state.currentRoom;
    if (!mp || !partner) return;

    while (incomingQueue.length > 0) {
      const pkt = incomingQueue.shift();
      if (!pkt || typeof pkt !== 'object') continue;

      if (pkt.type === 'state') {
        if (Number.isFinite(pkt.x)) partner.targetX = pkt.x;
        if (Number.isFinite(pkt.y)) partner.targetY = pkt.y;
        if (Number.isFinite(pkt.aim)) partner.targetAim = pkt.aim;
        if (Number.isFinite(pkt.hp)) partner.hp = clamp(pkt.hp, 0, partner.maxHp);
        if (Number.isFinite(pkt.maxHp) && pkt.maxHp > 0) partner.maxHp = pkt.maxHp;
        if (Number.isFinite(pkt.shield)) partner.shield = Math.max(0, pkt.shield);
        if (typeof pkt.downed === 'boolean') partner.downed = pkt.downed;
        if (pkt.weaponId && pkt.weaponId !== partner.weaponId) {
          partner.weaponId = pkt.weaponId;
          partner.weapons = [{ ...resolveWeaponDef(pkt.weaponId) }];
        }
        if (pkt.charId && pkt.charId !== partner.characterId) {
          const cd = resolveCharDef(pkt.charId);
          partner.characterId = cd.id;
          partner.color = mp.mode === 'pvp' ? '#f43f5e' : cd.color;
          partner.coatColor = cd.coatColor;
          partner.scarfColor = mp.mode === 'pvp' ? '#fb7185' : cd.scarfColor;
        }
      } else if (pkt.type === 'fire' && room) {
        if (!room.bullets) room.bullets = [];
        room.bullets.push({
          fromPlayer: true,
          fromPartner: true,
          pvpOwner: mp.mode === 'pvp' ? 'p2' : null,
          x: Number(pkt.x) || partner.x,
          y: Number(pkt.y) || partner.y,
          vx: Number(pkt.vx) || 0,
          vy: Number(pkt.vy) || 0,
          radius: Number(pkt.radius) || 5.5,
          color: mp.mode === 'pvp' ? '#fb7185' : (pkt.color || '#38bdf8'),
          glow: mp.mode === 'pvp' ? '#e11d48' : (pkt.glow || '#0284c7'),
          damage: Number(pkt.damage) || 10,
          life: clamp(Number(pkt.life) || 0.9, 0.1, 2.0),
          pierce: 0,
          bounces: 0,
          hitIds: new Set(),
          trail: [{ x: partner.x, y: partner.y }]
        });
        partner.muzzleFlash = 0.08;
      } else if (pkt.type === 'hit') {
        if (mp.mode === 'pvp') {
          damageLocalPlayerPvp(state, pkt.dmg || 8, pkt.fromX, pkt.fromY, { fromRemote: true });
        }
      } else if (pkt.type === 'revive') {
        if (mp.mode === 'coop' && mp.p1Downed && state.player) {
          mp.p1Downed = false;
          mp.p1ReviveProgress = 0;
          state.player.hp = Math.max(2, Math.ceil((state.player.maxHp || 12) * 0.5));
          state.player.invulnTimer = 1.8;
          safeAddFloat(state, state.player.x, state.player.y - 36, '💚 队友已将你拉起！', '#34d399', 17);
          safeAudio('playHeal');
        }
      } else if (pkt.type === 'pvp_pickup_spawn' && pkt.pickup) {
        if (!mp.pvpPickups.some((x) => x.id === pkt.pickup.id)) {
          mp.pvpPickups.push(pkt.pickup);
        }
      } else if (pkt.type === 'pvp_pickup_taken' && pkt.id) {
        mp.pvpPickups = mp.pvpPickups.filter((x) => x.id !== pkt.id);
      } else if (pkt.type === 'round_sync' && mp.mode === 'pvp') {
        if (!mp.matchOver && mp.roundOverTimer <= 0 && pkt.round === mp.round) {
          const localWon = pkt.winner === 'you' || pkt.winner === 'local';
          handlePvpRoundKO(state, localWon ? 'p1' : 'p2', { fromRemote: true });
        }
      } else if (pkt.type === 'chat' && pkt.text) {
        mp.chatFeed.push({
          from: pkt.from || partner.name,
          isLocal: false,
          text: String(pkt.text).slice(0, 48),
          life: 4.5,
          maxLife: 4.5
        });
        if (mp.chatFeed.length > 6) mp.chatFeed.shift();
        safeAddFloat(state, partner.x, partner.y - 44, `💬 ${pkt.text}`, '#38bdf8', 14);
      } else if (pkt.type === 'peer_left') {
        safeAddFloat(state, partner.x, partner.y - 40, '⚠ 联机伙伴已断开，切换为 AI 接管', '#fbbf24', 16);
        mp.isBot = true;
        partner.isBot = true;
      }
    }
  }

  // ==================== Main Per-Frame Multiplayer Update ====================
  function updateMultiplayer(state, dtRaw) {
    if (!state || !state.mp || !state.mp.active) return;
    const dt = clamp(Number(dtRaw) || 0, 0, 0.1);
    const mp = state.mp;
    const partner = mp.partner;
    const p = state.player;
    const room = state.currentRoom;
    const C = getConst();

    activeMatchStateRef = state;

    // 1. Network polling & 20Hz state snapshots
    if (!mp.isBot) {
      if (mp.transport === 'relay') {
        mp.pollTimer = (mp.pollTimer || 0) + dt;
        if (mp.pollTimer >= RELAY_MATCH_POLL_INTERVAL) {
          mp.pollTimer = 0;
          pollRelayOnce();
        }
      }

      processIncomingPackets(state);

      mp.syncTimer = (mp.syncTimer || 0) + dt;
      if (mp.syncTimer >= SYNC_INTERVAL && p) {
        mp.syncTimer = 0;
        const activeWep = p.weapons && p.weapons[p.activeWeaponIdx || 0];
        sendPacket({
          type: 'state',
          x: Math.round(p.x),
          y: Math.round(p.y),
          aim: Number((p.aimAngle || 0).toFixed(3)),
          hp: p.hp,
          maxHp: p.maxHp,
          shield: p.shield || 0,
          downed: Boolean(mp.p1Downed),
          charId: p.characterId || 'vanguard',
          weaponId: activeWep ? activeWep.id : 'pulse_pistol'
        });
      }
    }

    // 2. Room change sync in Co-op
    if (mp.mode === 'coop' && room && room.key !== mp._lastRoomKey) {
      mp._lastRoomKey = room.key;
      if (partner && p) {
        partner.x = clamp(p.x + 48, C.ROOM_MIN_X + 32, C.ROOM_MAX_X - 32);
        partner.y = clamp(p.y, C.ROOM_MIN_Y + 32, C.ROOM_MAX_Y - 32);
        partner.targetX = partner.x;
        partner.targetY = partner.y;
        resetScarf(partner);
      }
      scaleCoopEnemies(state);
      if (!mp.isBot && mp.role === 'host') {
        sendRoomSync(state);
      }
    } else if (mp.mode === 'coop') {
      scaleCoopEnemies(state);
    }

    // 3. Partner timers, movement (Bot AI vs Remote Interpolation), scarf & afterimages
    if (partner) {
      partner.fireCd = Math.max(0, (partner.fireCd || 0) - dt);
      partner.skillCd = Math.max(0, (partner.skillCd || 0) - dt);
      partner.dodgeCd = Math.max(0, (partner.dodgeCd || 0) - dt);
      partner.invulnTimer = Math.max(0, (partner.invulnTimer || 0) - dt);
      partner.hitFlash = Math.max(0, (partner.hitFlash || 0) - dt);
      partner.recoil = Math.max(0, (partner.recoil || 0) - dt * 28);
      partner.muzzleFlash = Math.max(0, (partner.muzzleFlash || 0) - dt);
      partner.overdriveTimer = Math.max(0, (partner.overdriveTimer || 0) - dt);

      if (Array.isArray(partner.afterimages) && partner.afterimages.length > 0) {
        for (let i = partner.afterimages.length - 1; i >= 0; i--) {
          partner.afterimages[i].alpha -= dt * 2.2;
          if (partner.afterimages[i].alpha <= 0) partner.afterimages.splice(i, 1);
        }
      }

      if (mp.isBot) {
        updateBotPartner(state, dt);
      } else {
        const blend = 1 - Math.exp(-16 * dt);
        partner.x += ((partner.targetX ?? partner.x) - partner.x) * blend;
        partner.y += ((partner.targetY ?? partner.y) - partner.y) * blend;
        partner.aimAngle = lerpAngle(partner.aimAngle || 0, partner.targetAim ?? (partner.aimAngle || 0), blend);
        partner.facing = Math.cos(partner.aimAngle) >= 0 ? 1 : -1;
        resolveWalls(room, partner);
      }

      updateScarf(partner, dt);
    }

    // 4. Combat interactions (P2 bullets vs enemies in Co-op, P1/P2 bullets & slashes in PvP)
    updateMultiplayerCombat(state, dt);

    // 5. Mode-specific mechanics
    if (mp.mode === 'coop') {
      updateCoopRevive(state, dt);
    } else if (mp.mode === 'pvp') {
      updatePvpArenaMechanics(state, dt);
    }

    // 6. Decay chat feed timers
    if (Array.isArray(mp.chatFeed) && mp.chatFeed.length > 0) {
      for (let i = mp.chatFeed.length - 1; i >= 0; i--) {
        mp.chatFeed[i].life -= dt;
        if (mp.chatFeed[i].life <= 0) mp.chatFeed.splice(i, 1);
      }
    }
  }

  // ==================== Export Public API ====================
  const Multiplayer = {
    // Constants
    COOP_HP_MULT,
    REVIVE_TIME,
    REVIVE_RADIUS,
    PVP_MAX_HP,
    PVP_MAX_SHIELD,
    PVP_ROUNDS_TO_WIN,
    PVP_DMG_SCALE,
    PVP_SINGLE_HIT_CAP,
    PVP_PICKUP_INTERVAL,
    PVP_STORM_START,
    PVP_STORM_MAX_R,
    PVP_STORM_MIN_R,
    PVP_WIN_SHARDS,
    PVP_PARTICIPATION_SHARDS,

    // Session & Transports
    getSession,
    setRelayBase,
    getRelayBase,
    buildInviteUrl,
    probeRelay,
    createCloudRoom,
    joinCloudRoom,
    createRoom,
    joinRoom,
    disconnect,
    createP2POffer,
    acceptP2POffer,
    acceptP2PAnswer,
    startBotSession,
    onStateChange,
    onMatchStart,
    onRoomSync,
    _mqtt: {
      mqttBuildConnect,
      mqttBuildSubscribe,
      mqttBuildPublish,
      mqttParsePackets
    },

    // Entities, Arena & Match Lifecycle
    createPartnerEntity,
    createPvpArenaRoom,
    initMatch,
    sendRoomSync,
    sendHitEvent,
    sendChatPing,
    updateMultiplayer,
    damagePartner,
    damageLocalPlayerPvp,
    handleCoopPlayerDown
  };

  XLY.Multiplayer = Multiplayer;
})(globalThis);
