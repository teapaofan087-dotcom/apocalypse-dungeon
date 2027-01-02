import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DEFAULT_ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8765);
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

// ==================== In-Memory LAN Multiplayer Signaling / Relay ====================
const MP_ROOM_TTL_MS = 15 * 60 * 1000;
const MP_MAX_INBOX = 80;
const MP_MAX_BODY_BYTES = 64 * 1024;
const MP_CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

const mpRooms = new Map();

function cleanStaleRooms(now = Date.now()) {
  for (const [code, room] of mpRooms.entries()) {
    if (now - room.lastActiveAt > MP_ROOM_TTL_MS) {
      mpRooms.delete(code);
    }
  }
}

const cleanupTimer = setInterval(() => cleanStaleRooms(), 60 * 1000);
if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

function generateRoomCode() {
  for (let i = 0; i < 24; i++) {
    const code = 'XLY' + String(100 + crypto.randomInt(900));
    if (!mpRooms.has(code)) return code;
  }
  for (let i = 0; i < 64; i++) {
    let suffix = '';
    for (let j = 0; j < 3; j++) {
      suffix += MP_CODE_CHARS[crypto.randomInt(MP_CODE_CHARS.length)];
    }
    const code = 'XLY' + suffix;
    if (!mpRooms.has(code)) return code;
  }
  return 'XLY' + crypto.randomBytes(2).toString('hex').slice(0, 3).toUpperCase();
}

function generatePeerId(role) {
  return `${role}_${crypto.randomBytes(4).toString('hex')}`;
}

function pushInbox(queue, message) {
  queue.push(message);
  while (queue.length > MP_MAX_INBOX) {
    queue.shift();
  }
}

function sanitizePeerInfo(raw, fallbackName) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  return {
    name: String(src.name || fallbackName || '末世行者').trim().slice(0, 24) || '末世行者',
    charId: String(src.charId || 'vanguard').trim().slice(0, 32) || 'vanguard',
    weaponId: String(src.weaponId || 'pulse_pistol').trim().slice(0, 32) || 'pulse_pistol'
  };
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(res, status, data) {
  setCorsHeaders(res);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MP_MAX_BODY_BYTES) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) {
        reject(new Error('payload_too_large'));
        return;
      }
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw.trim() ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('invalid_json'));
      }
    });
    req.on('error', () => reject(new Error('read_error')));
  });
}

async function handleMpApi(req, res, parsedUrl) {
  const pathname = parsedUrl.pathname;
  const method = (req.method || 'GET').toUpperCase();

  if (method === 'OPTIONS') {
    setCorsHeaders(res);
    res.writeHead(204);
    res.end();
    return;
  }

  const now = Date.now();
  cleanStaleRooms(now);

  if (pathname === '/api/mp/ping' && method === 'GET') {
    sendJson(res, 200, { ok: true, mode: 'lan_relay', rooms: mpRooms.size });
    return;
  }

  if (pathname === '/api/mp/create' && method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.message === 'payload_too_large' ? 413 : 400, { ok: false, error: err.message });
      return;
    }
    const mode = body.mode === 'pvp' ? 'pvp' : 'coop';
    const biomeId = String(body.biomeId || 'vault').trim().slice(0, 32) || 'vault';
    const hostInfo = sanitizePeerInfo(body, '房主');
    const code = generateRoomCode();
    const peerId = generatePeerId('host');
    const meta = { mode, biomeId, createdAt: now };

    mpRooms.set(code, {
      code,
      meta,
      hostPeerId: peerId,
      guestPeerId: null,
      hostInfo,
      guestInfo: null,
      hostInbox: [],
      guestInbox: [],
      createdAt: now,
      lastActiveAt: now
    });

    sendJson(res, 200, { ok: true, code, peerId, role: 'host', meta });
    return;
  }

  if (pathname === '/api/mp/join' && method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.message === 'payload_too_large' ? 413 : 400, { ok: false, error: err.message });
      return;
    }
    const code = String(body.code || '').trim().toUpperCase();
    const room = mpRooms.get(code);
    if (!room) {
      sendJson(res, 404, { ok: false, error: 'room_not_found' });
      return;
    }
    if (room.guestPeerId && body.peerId !== room.guestPeerId) {
      sendJson(res, 409, { ok: false, error: 'room_full' });
      return;
    }
    const guestInfo = sanitizePeerInfo(body, '联机行者');
    const peerId = room.guestPeerId || generatePeerId('guest');
    room.guestPeerId = peerId;
    room.guestInfo = guestInfo;
    room.lastActiveAt = now;

    pushInbox(room.hostInbox, {
      type: 'peer_joined',
      peerId,
      info: guestInfo,
      ts: now
    });

    sendJson(res, 200, {
      ok: true,
      code: room.code,
      peerId,
      role: 'guest',
      meta: room.meta,
      hostInfo: room.hostInfo
    });
    return;
  }

  if (pathname === '/api/mp/send' && method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      sendJson(res, err.message === 'payload_too_large' ? 413 : 400, { ok: false, error: err.message });
      return;
    }
    const code = String(body.code || '').trim().toUpperCase();
    const peerId = String(body.peerId || '').trim();
    const room = mpRooms.get(code);
    if (!room) {
      sendJson(res, 404, { ok: false, error: 'room_not_found' });
      return;
    }

    let targetInbox = null;
    if (peerId === room.hostPeerId) {
      targetInbox = room.guestInbox;
    } else if (peerId === room.guestPeerId) {
      targetInbox = room.hostInbox;
    } else {
      sendJson(res, 403, { ok: false, error: 'invalid_peer' });
      return;
    }

    if (body.packet !== undefined) {
      pushInbox(targetInbox, body.packet);
    }
    room.lastActiveAt = now;
    sendJson(res, 200, { ok: true });
    return;
  }

  if (pathname === '/api/mp/poll' && method === 'GET') {
    const code = String(parsedUrl.searchParams.get('code') || '').trim().toUpperCase();
    const peerId = String(parsedUrl.searchParams.get('peerId') || '').trim();
    const room = mpRooms.get(code);
    if (!room) {
      sendJson(res, 404, { ok: false, error: 'room_not_found' });
      return;
    }

    let messages;
    let connected;
    let peerInfo;
    if (peerId === room.hostPeerId) {
      messages = room.hostInbox.splice(0, room.hostInbox.length);
      connected = Boolean(room.guestPeerId);
      peerInfo = room.guestInfo;
    } else if (peerId === room.guestPeerId) {
      messages = room.guestInbox.splice(0, room.guestInbox.length);
      connected = Boolean(room.hostPeerId);
      peerInfo = room.hostInfo;
    } else {
      sendJson(res, 403, { ok: false, error: 'invalid_peer' });
      return;
    }

    room.lastActiveAt = now;
    sendJson(res, 200, { ok: true, messages, connected, peerInfo });
    return;
  }

  if (pathname === '/api/mp/leave' && method === 'POST') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      body = {};
    }
    const code = String(body.code || '').trim().toUpperCase();
    const peerId = String(body.peerId || '').trim();
    const room = mpRooms.get(code);
    if (room) {
      if (peerId === room.hostPeerId) {
        if (room.guestPeerId) {
          pushInbox(room.guestInbox, { type: 'peer_left', peerId, ts: now });
        }
        room.hostPeerId = null;
      } else if (peerId === room.guestPeerId) {
        if (room.hostPeerId) {
          pushInbox(room.hostInbox, { type: 'peer_left', peerId, ts: now });
        }
        room.guestPeerId = null;
        room.guestInfo = null;
      }
      if (!room.hostPeerId && !room.guestPeerId) {
        mpRooms.delete(code);
      } else {
        room.lastActiveAt = now;
      }
    }
    sendJson(res, 200, { ok: true });
    return;
  }

  sendJson(res, 404, { ok: false, error: 'unknown_endpoint' });
}

// ==================== HTTP Static + Relay Server ====================
export function createGameServer(rootDir = DEFAULT_ROOT) {
  const ROOT = path.resolve(rootDir);
  return http.createServer((req, res) => {
    let parsedUrl;
    try {
      parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    const urlPath = parsedUrl.pathname;
    if (urlPath.startsWith('/api/mp/')) {
      handleMpApi(req, res, parsedUrl).catch(() => {
        if (!res.headersSent) {
          sendJson(res, 500, { ok: false, error: 'internal_error' });
        }
      });
      return;
    }

    const relPath = urlPath === '/' ? '/index.html' : urlPath;
    const fullPath = path.resolve(ROOT, '.' + path.normalize(relPath));

    if (!fullPath.startsWith(ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    fs.readFile(fullPath, (err, content) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(content);
    });
  });
}

export function getLanUrls(port) {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    if (!list) continue;
    for (const info of list) {
      if (info && info.family === 'IPv4' && !info.internal) {
        urls.push(`http://${info.address}:${port}/`);
      }
    }
  }
  return urls;
}

export function startGameServer({ rootDir = DEFAULT_ROOT, port = PORT, host = HOST } = {}) {
  return new Promise((resolve, reject) => {
    const srv = createGameServer(rootDir);
    srv.once('error', reject);
    srv.listen(port, host, () => {
      const addr = srv.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      resolve({ server: srv, port: actualPort, lanUrls: getLanUrls(actualPort) });
    });
  });
}

const isDirectEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectEntry) {
  startGameServer({ rootDir: DEFAULT_ROOT, port: PORT, host: HOST }).then(({ port, lanUrls }) => {
    console.log(`Apocalypse Dungeon server running at http://127.0.0.1:${port}/`);
    console.log(`Multiplayer LAN relay API ready at http://127.0.0.1:${port}/api/mp/ping`);
    if (lanUrls.length > 0) {
      console.log('Mobile / LAN URLs:');
      for (const u of lanUrls) console.log(`  ${u}`);
    }
  }).catch((err) => {
    console.error('Failed to start Apocalypse Dungeon server:', err);
    process.exit(1);
  });
}
