import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function collectWebRuntimeFiles() {
  const rels = ['index.html', 'css/style.css'];
  const jsDir = path.join(ROOT, 'js');
  const jsFiles = fs.readdirSync(jsDir)
    .filter((f) => f.endsWith('.js'))
    .sort((a, b) => a.localeCompare(b));
  for (const f of jsFiles) {
    rels.push(`js/${f}`);
  }
  return rels;
}

function sha256File(filePath) {
  const buf = fs.readFileSync(filePath);
  return {
    sha256: crypto.createHash('sha256').update(buf).digest('hex'),
    size: buf.length
  };
}

export function generateManifest(opts = {}) {
  const pkgPath = path.join(ROOT, 'package.json');
  const pkg = fs.existsSync(pkgPath) ? JSON.parse(fs.readFileSync(pkgPath, 'utf8')) : { version: '3.3.0' };
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const verMatch = html.match(/\?v=([a-zA-Z0-9._-]+)/);
  const buildId = opts.buildId || (verMatch ? verMatch[1] : String(Date.now()));
  const version = opts.version || pkg.version || '3.3.0';
  const notes = opts.notes || '支持 Windows EXE 与 Android APK 应用内增量热更新、SHA-256 校验与一键还原内置版';

  const rels = collectWebRuntimeFiles();
  const files = [];
  let totalBytes = 0;
  for (const rel of rels) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const { sha256, size } = sha256File(abs);
    files.push({ path: rel, sha256, size });
    totalBytes += size;
  }

  const manifest = {
    schema: 1,
    appId: 'com.teapaofan.apocalypsedungeon',
    version,
    buildId,
    releasedAt: new Date().toISOString(),
    notes,
    totalBytes,
    files
  };

  const outPath = path.join(ROOT, 'version.json');
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  const notesArgIdx = process.argv.indexOf('--notes');
  const notes = notesArgIdx >= 0 ? process.argv[notesArgIdx + 1] : undefined;
  const manifest = generateManifest({ notes });
  console.log(`Generated version.json: v${manifest.version} (${manifest.buildId}), ${manifest.files.length} files, ${(manifest.totalBytes / 1024).toFixed(1)} KB`);
}
