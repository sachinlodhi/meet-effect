// Effect 1: Thanos Snap Disintegration
// Samples real pixel chunks from the segmented person silhouette, eats away the body along a
// glowing amber/ember crackle front, and sweeps ash shards away in curl-noise turbulence.

function hash2D(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export class ThanosEffect {
  constructor() {
    this.id = 'thanos';
    this.particles = [];
    this.grid = null;
    this.workCanvas = document.createElement('canvas');
    this.workCtx = this.workCanvas.getContext('2d');
    this.cellSize = 5;
    this.origin = { x: 0.5, y: 0.45 };
  }

  init({ width, height, personCanvas, bgCanvas, bbox, origin, qualityScale = 1 }) {
    this.width = width;
    this.height = height;
    this.bgCanvas = bgCanvas;
    this.personCanvas = personCanvas;
    this.bbox = bbox;
    this.qualityScale = qualityScale;
    this.origin = origin || { x: bbox.cx, y: Math.max(0.25, bbox.cy - 0.08) };

    this.workCanvas.width = width;
    this.workCanvas.height = height;

    // Sample pixel blocks directly from the frozen person cutout
    const pCtx = personCanvas.getContext('2d', { willReadFrequently: true });
    const imgData = pCtx.getImageData(0, 0, width, height).data;

    // Slightly chunkier shards on CPU/Lite keep visual density lush with 2-3x fewer draw calls
    const baseDiv = qualityScale >= 0.85 ? 150 : qualityScale >= 0.55 ? 112 : 90;
    this.cellSize = Math.max(4, Math.round(width / baseDiv));
    const step = this.cellSize;
    const cols = Math.ceil(width / step);
    const rows = Math.ceil(height / step);

    this.particles = [];
    const minX = Math.max(0, Math.floor((bbox.minX - 0.04) * width));
    const maxX = Math.min(width, Math.ceil((bbox.maxX + 0.04) * width));
    const minY = Math.max(0, Math.floor((bbox.minY - 0.04) * height));
    const maxY = Math.min(height, Math.ceil((bbox.maxY + 0.04) * height));
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);

    // Precompute cell thresholds so both solid-body erasure and detached particles match 1:1
    this.cells = [];
    const maxParticles = Math.round(2800 * Math.max(0.38, qualityScale));
    const activeCells = [];

    for (let gy = Math.floor(minY / step); gy < Math.min(rows, Math.ceil(maxY / step)); gy++) {
      const py = gy * step;
      for (let gx = Math.floor(minX / step); gx < Math.min(cols, Math.ceil(maxX / step)); gx++) {
        const px = gx * step;
        const cx = Math.min(width - 1, px + (step >> 1));
        const cy = Math.min(height - 1, py + (step >> 1));
        const idx = (cy * width + cx) * 4;
        const a = imgData[idx + 3];
        if (a < 65) continue;

        // Organic diagonal disintegration wave (starts top-right, sweeps down-left)
        const nx = (px - minX) / spanX; // 0 left -> 1 right
        const ny = (py - minY) / spanY; // 0 top -> 1 bottom
        const n1 = valueNoise(gx * 0.14, gy * 0.14);
        const n2 = valueNoise(gx * 0.34 + 17.3, gy * 0.34 + 9.1);
        const wave = (1.0 - nx) * 0.58 + ny * 0.24 + n1 * 0.26 + n2 * 0.12;
        const triggerT = 0.08 + Math.max(0, Math.min(1, wave * 0.85)) * 0.56;

        activeCells.push({
          x: px,
          y: py,
          r: imgData[idx],
          g: imgData[idx + 1],
          b: imgData[idx + 2],
          a: a / 255,
          triggerT,
        });
      }
    }

    this.cells = activeCells;

    // Subsample particles evenly if silhouette is huge so frame rate stays locked at 60fps
    const stride = Math.max(1, Math.ceil(activeCells.length / maxParticles));
    for (let i = 0; i < activeCells.length; i += stride) {
      const c = activeCells[i];
      const seed = hash2D(c.x * 0.17, c.y * 0.23);
      const seed2 = hash2D(c.y * 0.31, c.x * 0.13);
      // Warm ash blend target
      const gray = Math.round(c.r * 0.28 + c.g * 0.26 + c.b * 0.22 + 28);
      this.particles.push({
        x: c.x + step * 0.5,
        y: c.y + step * 0.5,
        r: c.r,
        g: c.g,
        b: c.b,
        ashR: Math.min(255, gray + 28),
        ashG: Math.min(255, gray + 10),
        ashB: Math.max(0, gray - 12),
        size: step * (0.72 + seed * 0.72),
        triggerT: c.triggerT,
        life: 0.22 + seed2 * 0.26,
        vx: (0.22 + seed * 0.55) * width * 0.55,
        vy: (-0.18 - seed2 * 0.45) * height * 0.48,
        curlPhase: seed * Math.PI * 2,
        curlFreq: 2.5 + seed2 * 3.5,
        spin: (seed - 0.5) * 9,
        angle: seed2 * Math.PI * 2,
      });
    }
  }

  render(ctx, progress) {
    const { width, height, cellSize } = this;

    // Micro camera tremor right on the snap
    ctx.save();
    if (progress < 0.14) {
      const shake = (1 - progress / 0.14) * 5;
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // 1. Draw clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Render remaining intact silhouette onto workCanvas by erasing dissolved cells
    if (progress < 0.72) {
      const wctx = this.workCtx;
      wctx.clearRect(0, 0, width, height);
      wctx.drawImage(this.personCanvas, 0, 0, width, height);

      // Erase dissolved cells & glow active disintegration edge organically
      wctx.save();
      wctx.globalCompositeOperation = 'destination-out';
      const eraseR = cellSize * 0.82;
      for (let i = 0; i < this.cells.length; i++) {
        const c = this.cells[i];
        if (progress >= c.triggerT) {
          wctx.beginPath();
          wctx.arc(c.x + cellSize * 0.5, c.y + cellSize * 0.5, eraseR, 0, Math.PI * 2);
          wctx.fill();
        }
      }
      wctx.restore();

      ctx.drawImage(this.workCanvas, 0, 0);

      // Glowing amber-gold ember rim right along the active disintegration boundary
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.cells.length; i++) {
        const c = this.cells[i];
        const dt = c.triggerT - progress;
        if (dt > -0.015 && dt < 0.048) {
          const glow = 1 - Math.abs(dt - 0.014) / 0.036;
          if (glow <= 0) continue;
          const cx = c.x + cellSize * 0.5;
          const cy = c.y + cellSize * 0.5;
          const r = cellSize * (0.75 + glow * 0.55);
          ctx.fillStyle = `rgba(255, ${Math.round(130 + glow * 105)}, 32, ${(glow * 0.58).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 3. Draw detached real-pixel ash/dust shards blowing away in wind currents
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (progress < p.triggerT) continue;
      const age = (progress - p.triggerT) / p.life;
      if (age >= 1) continue;

      const ease = age * age * (1.8 - 0.8 * age);
      const swirlX = Math.sin(age * p.curlFreq + p.curlPhase) * 26 * age;
      const swirlY = Math.cos(age * p.curlFreq * 0.8 + p.curlPhase) * 20 * age;
      const px = p.x + p.vx * ease + swirlX;
      const py = p.y + p.vy * ease + swirlY;

      // Transition from real pixel color -> fiery ember -> warm charcoal ash
      let r, g, b;
      if (age < 0.16) {
        const ember = age / 0.16;
        r = Math.min(255, Math.round(p.r + (255 - p.r) * ember * 0.7));
        g = Math.min(255, Math.round(p.g + (165 - p.g) * ember * 0.6));
        b = Math.round(p.b * (1 - ember * 0.6));
      } else {
        const ashT = Math.min(1, (age - 0.16) / 0.45);
        r = Math.round(p.r + (p.ashR - p.r) * ashT);
        g = Math.round(p.g + (p.ashG - p.g) * ashT);
        b = Math.round(p.b + (p.ashB - p.b) * ashT);
      }

      const alpha = age < 0.65 ? 1 : (1 - age) / 0.35;
      const sz = Math.max(1.5, p.size * (1 - age * 0.68));

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.max(0, alpha).toFixed(3)})`;
      if (this.qualityScale < 0.8) {
        // Fast path on CPU/Lite: skip per-particle save/rotate/restore (4x faster on software Canvas2D!)
        ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz * 0.85);
      } else {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle + p.spin * age);
        ctx.fillRect(-sz * 0.5, -sz * 0.5, sz, sz * 0.82);
        ctx.restore();
      }
    }

    // 4. Cosmic golden-violet snap shockwave ring at t = 0..0.24
    if (progress < 0.26) {
      const t = progress / 0.26;
      const ox = this.origin.x * width;
      const oy = this.origin.y * height;
      const maxR = Math.hypot(width, height) * 0.72;
      const rad = 12 + t * t * maxR;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Brief warm golden flash
      if (t < 0.35) {
        const flashAlpha = (1 - t / 0.35) * 0.34;
        const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, maxR * 0.6);
        grad.addColorStop(0, `rgba(255, 224, 130, ${flashAlpha})`);
        grad.addColorStop(0.5, `rgba(192, 92, 255, ${flashAlpha * 0.45})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      // Expanding ring
      ctx.beginPath();
      ctx.arc(ox, oy, rad, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(2, (1 - t) * 18);
      ctx.strokeStyle = `rgba(255, 200, 95, ${((1 - t) * 0.72).toFixed(3)})`;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}
