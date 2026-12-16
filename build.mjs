import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const isWatch = process.argv.includes('--watch');
const ROOT = path.resolve(import.meta.dirname);
const DIST = path.join(ROOT, 'dist');

const MODEL_FILES = [
  {
    name: 'selfie_segmenter_landscape.tflite',
    url: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter_landscape/float16/latest/selfie_segmenter_landscape.tflite',
  },
  {
    name: 'hand_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task',
  },
];

async function ensureModels() {
  const modelsDir = path.join(ROOT, 'assets/models');
  ensureDir(modelsDir);
  for (const m of MODEL_FILES) {
    const dest = path.join(modelsDir, m.name);
    if (fs.existsSync(dest) && fs.statSync(dest).size > 10000) continue;
    console.log(`[meet-vanish] Downloading official MediaPipe model: ${m.name}...`);
    const res = await fetch(m.url);
    if (!res.ok) throw new Error(`Failed to download ${m.name}: HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(dest, buf);
  }
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFile(src, dst) {
  ensureDir(path.dirname(dst));
  fs.copyFileSync(src, dst);
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  ensureDir(dst);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

// Generate crisp PNG icons (purple-gold cosmic snap sparkle badge) with pure Node + zlib
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function makeIconPng(size, { cwsPadding = false } = {}) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = (size - 1) / 2;
  const cy = (size - 1) / 2;
  // Chrome Web Store guidelines: 128x128 store icon should have 96x96 artwork + 16px transparent margin
  const rOuter = cwsPadding ? size * 0.375 : size * 0.46;

  for (let y = 0; y < size; y++) {
    const rowOff = y * (size * 4 + 1);
    raw[rowOff] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const nx = dx / rOuter;
      const ny = dy / rOuter;

      // Squircle mask
      const squircle = Math.pow(Math.abs(nx), 4.2) + Math.pow(Math.abs(ny), 4.2);
      const sd = Math.pow(squircle, 0.25);
      const edgeAlpha = Math.max(0, Math.min(1, (1.0 - sd) * size * 0.22 + 0.5));

      let r = 15, g = 18, b = 34, a = edgeAlpha;

      // Soft ambient drop shadow in the 16px CWS margin (subtle dark glow, never clipping edges)
      if (cwsPadding && edgeAlpha < 1) {
        const sdx = dx / rOuter;
        const sdy = (dy - size * 0.025) / rOuter;
        const sDist = Math.pow(Math.pow(Math.abs(sdx), 4.2) + Math.pow(Math.abs(sdy), 4.2), 0.25);
        if (sDist > 0.96 && sDist < 1.24) {
          const shadow = Math.max(0, 1 - (sDist - 0.96) / 0.28);
          const sa = shadow * shadow * 0.28;
          if (edgeAlpha <= 0.001) {
            const off = rowOff + 1 + x * 4;
            raw[off] = 6;
            raw[off + 1] = 8;
            raw[off + 2] = 18;
            raw[off + 3] = Math.round(sa * 255);
            continue;
          }
        }
      }

      // Deep indigo -> ember sunset diagonal gradient background
      const t = (nx + ny + 2) / 4;
      r = Math.round(18 + 38 * Math.max(0, Math.min(1, t)));
      g = Math.round(14 + 18 * (1 - Math.max(0, Math.min(1, t))));
      b = Math.round(46 + 44 * (1 - Math.max(0, Math.min(1, t))));

      // Glowing 4-point snap star in center
      const ax = Math.abs(nx);
      const ay = Math.abs(ny);
      const dist = Math.hypot(nx, ny);
      const star = Math.max(0, 1 - (Math.pow(ax, 0.55) + Math.pow(ay, 0.55)) * 1.15);
      const coreGlow = Math.exp(-dist * dist * 4.5);

      // Scattering ember dust dots drifting top-right
      let dust = 0;
      const specks = [
        [0.38, -0.34, 0.11],
        [0.54, -0.46, 0.08],
        [0.48, -0.18, 0.07],
        [0.26, -0.52, 0.075],
        [0.62, -0.28, 0.06],
        [-0.42, 0.36, 0.07],
      ];
      for (const [sx, sy, sr] of specks) {
        const d = Math.hypot(nx - sx, ny - sy);
        if (d < sr) dust = Math.max(dust, 1 - d / sr);
      }

      const glow = Math.min(1, star * 1.6 + coreGlow * 0.65 + dust * 1.2);
      if (glow > 0) {
        r = Math.min(255, Math.round(r + (255 - r) * glow));
        g = Math.min(255, Math.round(g + (196 - g) * glow * 0.92 + star * 55));
        b = Math.min(255, Math.round(b + (90 - b) * glow * 0.4 + star * 140));
      }

      // Subtle golden rim
      const rim = Math.max(0, 1 - Math.abs(sd - 0.93) * 14);
      if (rim > 0) {
        r = Math.min(255, Math.round(r + 140 * rim));
        g = Math.min(255, Math.round(g + 95 * rim));
        b = Math.min(255, Math.round(b + 210 * rim));
      }

      const off = rowOff + 1 + x * 4;
      raw[off] = r;
      raw[off + 1] = g;
      raw[off + 2] = b;
      raw[off + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function copyStaticAssets() {
  ensureDir(DIST);
  ensureDir(path.join(DIST, 'icons'));

  // Icons (128x128 follows Chrome Web Store 96x96 + 16px margin spec)
  for (const sz of [16, 48, 128]) {
    fs.writeFileSync(
      path.join(DIST, 'icons', `icon-${sz}.png`),
      makeIconPng(sz, { cwsPadding: sz === 128 })
    );
  }

  // Manifest & HTML/CSS files
  copyFile(path.join(ROOT, 'src/extension/manifest.json'), path.join(DIST, 'manifest.json'));
  copyFile(path.join(ROOT, 'src/extension/offscreen.html'), path.join(DIST, 'offscreen.html'));
  copyFile(path.join(ROOT, 'src/extension/popup.html'), path.join(DIST, 'popup.html'));
  copyFile(path.join(ROOT, 'src/playground/playground.html'), path.join(DIST, 'playground.html'));
  copyFile(path.join(ROOT, 'src/playground/playground.css'), path.join(DIST, 'playground.css'));

  // MediaPipe WASM & Models
  copyDir(path.join(ROOT, 'node_modules/@mediapipe/tasks-vision/wasm'), path.join(DIST, 'wasm'));
  copyDir(path.join(ROOT, 'assets/models'), path.join(DIST, 'models'));
}

const buildConfigs = [
  // Extension content scripts (must be self-contained IIFE)
  {
    entryPoints: [path.join(ROOT, 'src/extension/meet-main.js')],
    outfile: path.join(DIST, 'meet-main.js'),
    bundle: true,
    format: 'iife',
    target: ['chrome120'],
    sourcemap: false,
  },
  {
    entryPoints: [path.join(ROOT, 'src/extension/meet-bridge.js')],
    outfile: path.join(DIST, 'meet-bridge.js'),
    bundle: true,
    format: 'iife',
    target: ['chrome120'],
    sourcemap: false,
  },
  // Service worker (ESM)
  {
    entryPoints: [path.join(ROOT, 'src/extension/background.js')],
    outfile: path.join(DIST, 'background.js'),
    bundle: true,
    format: 'esm',
    target: ['chrome120'],
    sourcemap: false,
  },
  // Offscreen ML engine (ESM)
  {
    entryPoints: [path.join(ROOT, 'src/extension/offscreen.js')],
    outfile: path.join(DIST, 'offscreen.js'),
    bundle: true,
    format: 'esm',
    target: ['chrome120'],
    sourcemap: false,
  },
  // Popup (ESM)
  {
    entryPoints: [path.join(ROOT, 'src/extension/popup.js')],
    outfile: path.join(DIST, 'popup.js'),
    bundle: true,
    format: 'esm',
    target: ['chrome120'],
    sourcemap: false,
  },
  // Playground Studio (ESM)
  {
    entryPoints: [path.join(ROOT, 'src/playground/playground.js')],
    outfile: path.join(DIST, 'playground.js'),
    bundle: true,
    format: 'esm',
    target: ['chrome120'],
    sourcemap: false,
  },
];

async function run() {
  await ensureModels();
  copyStaticAssets();

  if (isWatch) {
    const contexts = await Promise.all(buildConfigs.map((cfg) => esbuild.context(cfg)));
    await Promise.all(contexts.map((ctx) => ctx.watch()));
    console.log('[meet-vanish] Watching for changes... dist/ ready.');
  } else {
    await Promise.all(buildConfigs.map((cfg) => esbuild.build(cfg)));
    console.log('[meet-vanish] Build complete -> dist/');
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
