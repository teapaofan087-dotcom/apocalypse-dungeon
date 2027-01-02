import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT, 'assets');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Precompute CRC32 table for PNG chunks
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function blendPixel(buf, idx, r, g, b, a) {
  const srcA = clamp01(a);
  if (srcA <= 0) return;
  const dstA = buf[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) return;
  buf[idx] = Math.round((r * srcA + buf[idx] * dstA * (1 - srcA)) / outA);
  buf[idx + 1] = Math.round((g * srcA + buf[idx + 1] * dstA * (1 - srcA)) / outA);
  buf[idx + 2] = Math.round((b * srcA + buf[idx + 2] * dstA * (1 - srcA)) / outA);
  buf[idx + 3] = Math.round(outA * 255);
}

function sdRoundedBox(px, py, bx, by, r) {
  const qx = Math.abs(px) - bx + r;
  const qy = Math.abs(py) - by + r;
  const ox = Math.max(qx, 0);
  const oy = Math.max(qy, 0);
  return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r;
}

function renderIconRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ny = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const idx = (y * size + x) * 4;

      // Rounded obsidian emblem silhouette
      const dBox = sdRoundedBox(nx, ny, 0.92, 0.92, 0.24);
      const aa = 2.4 / size;
      const boxAlpha = clamp01((0.0 - dBox) / aa + 0.5);
      if (boxAlpha <= 0) continue;

      const dist = Math.hypot(nx, ny);
      const ang = Math.atan2(ny, nx);

      // Base deep space dungeon gradient
      const bgR = 8 + 14 * (1 - clamp01(dist));
      const bgG = 11 + 18 * (1 - clamp01(dist));
      const bgB = 24 + 34 * (1 - clamp01(dist));
      blendPixel(buf, idx, bgR, bgG, bgB, boxAlpha);

      // Golden metallic outer border
      const borderMask = clamp01((0.045 - Math.abs(dBox + 0.05)) / aa);
      if (borderMask > 0) {
        const sheen = 0.78 + 0.22 * Math.sin((nx - ny) * 3.2);
        blendPixel(buf, idx, 245 * sheen, 178 * sheen, 42 * sheen, borderMask * boxAlpha);
      }

      // Arcane rift portal glow (cyan + crimson spiral energy)
      const portalGlow = Math.exp(-Math.pow((dist - 0.44) / 0.16, 2));
      const spiral = 0.5 + 0.5 * Math.sin(ang * 4 + dist * 10);
      blendPixel(buf, idx, 56, 189, 248, portalGlow * (0.35 + 0.42 * spiral) * boxAlpha);

      const coreGlow = Math.exp(-Math.pow(dist / 0.34, 2));
      blendPixel(buf, idx, 244, 63, 94, coreGlow * 0.55 * boxAlpha);

      // Glowing arcane ring
      const ringDist = Math.abs(dist - 0.56);
      const ringA = clamp01((0.028 - ringDist) / aa);
      if (ringA > 0) {
        blendPixel(buf, idx, 251, 191, 36, ringA * 0.9 * boxAlpha);
      }

      // Heroic vertical dungeon blade + crossguard emblem
      const ax = Math.abs(nx);
      // Blade body (tapered tip at top)
      const bladeHalfW = ny < -0.42
        ? Math.max(0, 0.105 * (1 - (-0.42 - ny) / 0.26))
        : 0.105;
      if (ny >= -0.68 && ny <= 0.26) {
        const dBlade = ax - bladeHalfW;
        const bA = clamp01((-dBlade) / aa + 0.5);
        if (bA > 0) {
          const isLeft = nx < 0;
          const r = isLeft ? 248 : 196;
          const g = isLeft ? 250 : 216;
          const b = isLeft ? 252 : 242;
          blendPixel(buf, idx, r, g, b, bA * boxAlpha);
          // Central cyan fuller line
          if (ax < 0.026 && ny > -0.44 && ny < 0.2) {
            blendPixel(buf, idx, 56, 189, 248, 0.92 * bA * boxAlpha);
          }
        }
      }

      // Crossguard (golden winged bar)
      if (ny >= 0.20 && ny <= 0.34 && ax <= 0.34) {
        const wingCurve = 0.27 + ax * ax * 0.35;
        const dGuard = Math.abs(ny - wingCurve) - 0.052;
        const gA = clamp01((-dGuard) / aa + 0.5);
        if (gA > 0) {
          blendPixel(buf, idx, 251, 191, 36, gA * boxAlpha);
        }
      }

      // Hilt + glowing crimson pommel
      if (ny > 0.30 && ny <= 0.56 && ax <= 0.062) {
        const hA = clamp01((0.062 - ax) / aa + 0.5);
        blendPixel(buf, idx, 146, 64, 14, hA * boxAlpha);
      }
      const pommelD = Math.hypot(nx, ny - 0.59) - 0.088;
      const pA = clamp01((-pommelD) / aa + 0.5);
      if (pA > 0) {
        blendPixel(buf, idx, 251, 191, 36, pA * boxAlpha);
        const gemD = Math.hypot(nx, ny - 0.59) - 0.044;
        const gemA = clamp01((-gemD) / aa + 0.5);
        if (gemA > 0) blendPixel(buf, idx, 244, 63, 94, gemA * boxAlpha);
      }

      // Corner rune diamonds
      for (const [cx, cy] of [[-0.64, -0.64], [0.64, -0.64], [-0.64, 0.64], [0.64, 0.64]]) {
        const dDia = Math.abs(nx - cx) + Math.abs(ny - cy) - 0.075;
        const diaA = clamp01((-dDia) / aa + 0.5);
        if (diaA > 0) {
          blendPixel(buf, idx, 56, 189, 248, diaA * 0.85 * boxAlpha);
        }
      }
    }
  }
  return buf;
}

function encodeIco(pngEntries) {
  const count = pngEntries.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(count, 4);

  const dirEntries = [];
  let offset = 6 + count * 16;
  for (const { size, png } of pngEntries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0;
    entry[3] = 0;
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((e) => e.png)]);
}

const pngSizes = [512, 256, 192, 144, 128, 96, 72, 64, 48, 32];
const generated = new Map();
for (const sz of pngSizes) {
  const rgba = renderIconRgba(sz);
  const png = encodePng(sz, sz, rgba);
  generated.set(sz, png);
  if ([512, 256, 192, 144, 96, 72, 48].includes(sz)) {
    fs.writeFileSync(path.join(OUT_DIR, `icon-${sz}.png`), png);
  }
}

const icoSizes = [256, 128, 64, 48, 32];
const icoBuf = encodeIco(icoSizes.map((sz) => ({ size: sz, png: generated.get(sz) })));
fs.writeFileSync(path.join(OUT_DIR, 'icon.ico'), icoBuf);

console.log(`Generated PNG icons + multi-size Windows icon.ico in ${OUT_DIR}`);
