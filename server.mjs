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

async function handleMpApi(req, res, parsedUrl, boundPort) {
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
    const p = Number(boundPort) || PORT;
    sendJson(res, 200, { ok: true, mode: 'lan_relay', rooms: mpRooms.size, port: p, lanUrls: getLanUrls(p) });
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

// ==================== OTA Hot-Update Engine (Desktop EXE Loopback API) ====================
const SAFE_OTA_PATH_RE = /^[a-zA-Z0-9._/-]+$/;

function isSafeOtaRelPath(rel) {
  if (typeof rel !== 'string' || !rel || rel.length > 160) return false;
  if (rel.startsWith('/') || rel.includes('..') || rel.includes('\\')) return false;
  return SAFE_OTA_PATH_RE.test(rel);
}

function isLoopbackReq(req) {
  const addr = String((req && req.socket && req.socket.remoteAddress) || '');
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function readJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function sha256FileIfExists(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return sha256Buffer(fs.readFileSync(filePath));
  } catch {
    return null;
  }
}

function createOtaController(otaCfg, defaultRootDir) {
  if (!otaCfg || !otaCfg.enabled || !otaCfg.dataDir) return null;
  const dataDir = path.resolve(otaCfg.dataDir);
  const bundledDir = path.resolve(otaCfg.bundledDir || defaultRootDir);
  const remoteBaseUrl = String(otaCfg.remoteBaseUrl || 'https://teapaofan087-dotcom.github.io/apocalypse-dungeon').replace(/\/+$/, '');
  const bundlesDir = path.join(dataDir, 'bundles');
  const statePath = path.join(dataDir, 'state.json');

  fs.mkdirSync(bundlesDir, { recursive: true });

  function getBundledManifest() {
    return readJsonSafe(path.join(bundledDir, 'version.json')) || { version: '3.3.0', buildId: 'bundled', files: [] };
  }

  function resolveActiveDir() {
    const bundled = getBundledManifest();
    const st = readJsonSafe(statePath);
    if (!st || !st.activeBuildId) return null;
    // If user installed a newer EXE whose bundled buildId is >= stored activeBuildId, ignore stale hot update
    if (bundled.buildId && st.activeBuildId && String(bundled.buildId) >= String(st.activeBuildId) && st.bundledBuildId !== bundled.buildId) {
      return null;
    }
    const candidate = path.join(bundlesDir, String(st.activeBuildId));
    if (fs.existsSync(path.join(candidate, 'index.html')) && fs.existsSync(path.join(candidate, 'version.json'))) {
      return candidate;
    }
    return null;
  }

  function getActiveManifest() {
    const activeDir = resolveActiveDir();
    if (activeDir) {
      const m = readJsonSafe(path.join(activeDir, 'version.json'));
      if (m) return { manifest: m, activeDir, hasHotUpdate: true };
    }
    return { manifest: getBundledManifest(), activeDir: null, hasHotUpdate: false };
  }

  function getStatus() {
    const bundled = getBundledManifest();
    const cur = getActiveManifest();
    return {
      ok: true,
      supported: true,
      platform: otaCfg.platform || 'desktop',
      currentVersion: cur.manifest.version || bundled.version || '3.3.0',
      currentBuildId: cur.manifest.buildId || bundled.buildId || 'bundled',
      bundledVersion: bundled.version || '3.3.0',
      bundledBuildId: bundled.buildId || 'bundled',
      hasHotUpdate: cur.hasHotUpdate,
      remoteBaseUrl
    };
  }

  async function fetchRemoteManifest() {
    const url = `${remoteBaseUrl}/version.json?t=${Date.now()}`;
    const resp = await fetch(url, { cache: 'no-store' });
    if (!resp.ok) throw new Error(`remote_manifest_http_${resp.status}`);
    const data = await resp.json();
    if (!data || !Array.isArray(data.files) || data.files.length === 0 || !data.buildId) {
      throw new Error('invalid_remote_manifest');
    }
    for (const f of data.files) {
      if (!f || !isSafeOtaRelPath(f.path) || typeof f.sha256 !== 'string' || f.sha256.length !== 64) {
        throw new Error(`invalid_manifest_entry:${f && f.path}`);
      }
    }
    return data;
  }

  function computeDiff(remoteManifest) {
    const cur = getActiveManifest();
    const localBaseDir = cur.activeDir || bundledDir;
    const changed = [];
    const unchanged = [];
    let downloadBytes = 0;

    for (const f of remoteManifest.files) {
      const localPath = path.join(localBaseDir, f.path);
      const fallbackPath = path.join(bundledDir, f.path);
      const localHash = sha256FileIfExists(localPath);
      if (localHash && localHash === f.sha256) {
        unchanged.push({ file: f, srcPath: localPath });
      } else {
        const bundledHash = cur.activeDir ? sha256FileIfExists(fallbackPath) : null;
        if (bundledHash && bundledHash === f.sha256) {
          unchanged.push({ file: f, srcPath: fallbackPath });
        } else {
          changed.push(f);
          downloadBytes += Number(f.size || 0);
        }
      }
    }
    const buildChanged = String(remoteManifest.buildId) !== String(cur.manifest.buildId || '');
    return {
      hasUpdate: changed.length > 0 || (buildChanged && String(remoteManifest.buildId) > String(cur.manifest.buildId || '')),
      changed,
      unchanged,
      downloadBytes,
      current: cur
    };
  }

  async function checkUpdate() {
    const status = getStatus();
    const remote = await fetchRemoteManifest();
    const diff = computeDiff(remote);
    return {
      ok: true,
      ...status,
      hasUpdate: diff.hasUpdate,
      remoteVersion: remote.version || status.currentVersion,
      remoteBuildId: remote.buildId,
      releasedAt: remote.releasedAt || null,
      notes: remote.notes || '',
      changedCount: diff.changed.length,
      totalFiles: remote.files.length,
      downloadBytes: diff.downloadBytes
    };
  }

  let applyInFlight = null;

  async function applyUpdate() {
    if (applyInFlight) return applyInFlight;
    applyInFlight = (async () => {
      const bundled = getBundledManifest();
      const remote = await fetchRemoteManifest();
      const diff = computeDiff(remote);
      const safeBuildId = String(remote.buildId).replace(/[^a-zA-Z0-9._-]/g, '_');
      if (!safeBuildId) throw new Error('invalid_build_id');

      const stagingDir = path.join(dataDir, `staging_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`);
      const targetDir = path.join(bundlesDir, safeBuildId);
      fs.mkdirSync(stagingDir, { recursive: true });

      try {
        // 1. Copy unchanged files locally (zero network cost)
        for (const item of diff.unchanged) {
          const dst = path.join(stagingDir, item.file.path);
          fs.mkdirSync(path.dirname(dst), { recursive: true });
          fs.copyFileSync(item.srcPath, dst);
        }

        // 2. Download changed files and verify SHA-256 strictly
        for (const f of diff.changed) {
          const fileUrl = `${remoteBaseUrl}/${f.path}?v=${encodeURIComponent(remote.buildId)}`;
          const resp = await fetch(fileUrl, { cache: 'no-store' });
          if (!resp.ok) throw new Error(`download_failed_${f.path}_http_${resp.status}`);
          const buf = Buffer.from(await resp.arrayBuffer());
          const actualHash = sha256Buffer(buf);
          if (actualHash !== f.sha256) {
            throw new Error(`checksum_mismatch_${f.path}`);
          }
          const dst = path.join(stagingDir, f.path);
          fs.mkdirSync(path.dirname(dst), { recursive: true });
          fs.writeFileSync(dst, buf);
        }

        if (!fs.existsSync(path.join(stagingDir, 'index.html'))) {
          throw new Error('missing_index_html');
        }
        fs.writeFileSync(path.join(stagingDir, 'version.json'), JSON.stringify(remote, null, 2), 'utf8');

        // 3. Move staging -> versioned bundle dir and commit state.json
        fs.rmSync(targetDir, { recursive: true, force: true });
        fs.renameSync(stagingDir, targetDir);

        const nextState = {
          activeBuildId: safeBuildId,
          activeVersion: remote.version || '3.3.0',
          bundledBuildId: bundled.buildId || 'bundled',
          updatedAt: new Date().toISOString()
        };
        const tmpState = `${statePath}.tmp`;
        fs.writeFileSync(tmpState, JSON.stringify(nextState, null, 2), 'utf8');
        fs.renameSync(tmpState, statePath);

        // 4. Prune obsolete bundles
        for (const entry of fs.readdirSync(bundlesDir)) {
          if (entry !== safeBuildId) {
            try { fs.rmSync(path.join(bundlesDir, entry), { recursive: true, force: true }); } catch {}
          }
        }

        return {
          ok: true,
          version: remote.version,
          buildId: safeBuildId,
          updatedFiles: diff.changed.length,
          downloadBytes: diff.downloadBytes
        };
      } catch (err) {
        try { fs.rmSync(stagingDir, { recursive: true, force: true }); } catch {}
        throw err;
      }
    })();

    try {
      return await applyInFlight;
    } finally {
      applyInFlight = null;
    }
  }

  function resetUpdate() {
    try { fs.rmSync(statePath, { force: true }); } catch {}
    try { fs.rmSync(bundlesDir, { recursive: true, force: true }); } catch {}
    fs.mkdirSync(bundlesDir, { recursive: true });
    return { ok: true, ...getStatus() };
  }

  async function handleOtaApi(req, res, parsedUrl) {
    if (!isLoopbackReq(req)) {
      sendJson(res, 403, { ok: false, error: 'loopback_only' });
      return;
    }
    const pathname = parsedUrl.pathname;
    const method = (req.method || 'GET').toUpperCase();
    if (method === 'OPTIONS') {
      setCorsHeaders(res);
      res.writeHead(204);
      res.end();
      return;
    }
    try {
      if (pathname === '/api/ota/status' && method === 'GET') {
        sendJson(res, 200, getStatus());
        return;
      }
      if (pathname === '/api/ota/check' && method === 'GET') {
        const result = await checkUpdate();
        sendJson(res, 200, result);
        return;
      }
      if (pathname === '/api/ota/apply' && method === 'POST') {
        const result = await applyUpdate();
        sendJson(res, 200, result);
        return;
      }
      if (pathname === '/api/ota/reset' && method === 'POST') {
        const result = resetUpdate();
        sendJson(res, 200, result);
        return;
      }
      sendJson(res, 404, { ok: false, error: 'unknown_ota_endpoint' });
    } catch (err) {
      sendJson(res, 500, { ok: false, error: String((err && err.message) || err || 'ota_error') });
    }
  }

  return { resolveActiveDir, getStatus, handleOtaApi };
}

// ==================== HTTP Static + Relay + OTA Server ====================
export function createGameServer(rootDir = DEFAULT_ROOT, otaCfg = null) {
  const ROOT = path.resolve(rootDir);
  const ota = createOtaController(otaCfg, ROOT);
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
      const addr = req.socket && req.socket.localPort ? req.socket.localPort : PORT;
      handleMpApi(req, res, parsedUrl, addr).catch(() => {
        if (!res.headersSent) {
          sendJson(res, 500, { ok: false, error: 'internal_error' });
        }
      });
      return;
    }

    if (urlPath.startsWith('/api/ota/')) {
      if (!ota) {
        sendJson(res, 200, { ok: true, supported: false, platform: 'web' });
        return;
      }
      ota.handleOtaApi(req, res, parsedUrl).catch(() => {
        if (!res.headersSent) {
          sendJson(res, 500, { ok: false, error: 'ota_internal_error' });
        }
      });
      return;
    }

    const relPath = urlPath === '/' ? '/index.html' : urlPath;
    const normalizedRel = '.' + path.normalize(relPath);
    const activeOtaDir = ota ? ota.resolveActiveDir() : null;
    let fullPath = null;

    if (activeOtaDir) {
      const otaCandidate = path.resolve(activeOtaDir, normalizedRel);
      if (otaCandidate.startsWith(activeOtaDir) && fs.existsSync(otaCandidate) && fs.statSync(otaCandidate).isFile()) {
        fullPath = otaCandidate;
      }
    }

    if (!fullPath) {
      const bundledCandidate = path.resolve(ROOT, normalizedRel);
      if (!bundledCandidate.startsWith(ROOT)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      fullPath = bundledCandidate;
    }

    fs.readFile(fullPath, (err, content) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
      if (ota) headers['Cache-Control'] = 'no-store';
      res.writeHead(200, headers);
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

export function startGameServer({ rootDir = DEFAULT_ROOT, port = PORT, host = HOST, ota = null } = {}) {
  return new Promise((resolve, reject) => {
    const srv = createGameServer(rootDir, ota);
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
