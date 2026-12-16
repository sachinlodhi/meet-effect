// Effect 3: Anime Body Flicker (Shunshin no Jutsu) + Kawarimi Substitution Log!
// Manga speedlines + glint flash -> explosive cel-shaded smoke poof -> swirling sakura petals /
// autumn leaves -> optional wooden substitution log bouncing onto your empty chair!

export class AnimeEffect {
  constructor() {
    this.id = 'anime';
    this.puffs = [];
    this.leaves = [];
    this.dropLog = true;
    this.leafStyle = 'sakura';
    this.smokeCanvas = document.createElement('canvas');
    this.smokeCtx = this.smokeCanvas.getContext('2d');
  }

  init({ width, height, personCanvas, bgCanvas, bbox, config }) {
    this.width = width;
    this.height = height;
    this.smokeCanvas.width = width;
    this.smokeCanvas.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;
    this.dropLog = config.animeDropLog !== false;
    this.leafStyle = config.animeLeafStyle || 'sakura';

    const cx = bbox.cx * width;
    const cy = bbox.cy * height;
    const bodyW = Math.max(width * 0.22, (bbox.maxX - bbox.minX) * width);
    const bodyH = Math.max(height * 0.45, (bbox.maxY - bbox.minY) * height);

    // 1. Multi-layered cel-shaded smoke cloud puffs erupting over the silhouette
    this.puffs = [];
    for (let i = 0; i < 34; i++) {
      const ang = (i / 34) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const ring = Math.random();
      const ox = cx + (Math.random() - 0.5) * bodyW * 0.8;
      const oy = cy + (Math.random() - 0.5) * bodyH * 0.72;
      const dist = (0.28 + ring * 0.85) * Math.max(bodyW, bodyH) * 0.55;
      this.puffs.push({
        x0: ox,
        y0: oy,
        vx: Math.cos(ang) * dist,
        vy: Math.sin(ang) * dist - height * 0.06,
        baseR: Math.max(24, width * (0.045 + Math.random() * 0.055)),
        shade: 236 + Math.round(Math.random() * 19),
        delay: Math.random() * 0.05,
        life: 0.44 + Math.random() * 0.24,
      });
    }

    // 2. Swirling sakura petals or autumn maple leaves
    this.leaves = [];
    const sakuraPalette = ['#ffb7d5', '#ff8cb8', '#ffe0ec', '#ff6ea8', '#fff0f6'];
    const autumnPalette = ['#ef4444', '#f97316', '#f59e0b', '#dc2626', '#fbbf24'];
    const colors = this.leafStyle === 'autumn' ? autumnPalette : sakuraPalette;

    for (let i = 0; i < 64; i++) {
      const startLeft = i < 42;
      this.leaves.push({
        x0: startLeft ? cx + (Math.random() - 0.5) * bodyW * 1.1 : -30 - Math.random() * width * 0.3,
        y0: startLeft ? cy + (Math.random() - 0.5) * bodyH * 0.9 : Math.random() * height * 0.85,
        vx: (0.48 + Math.random() * 0.9) * width,
        vy: (-0.28 + Math.random() * 0.45) * height,
        size: 8 + Math.random() * 13,
        color: colors[i % colors.length],
        rot0: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() > 0.5 ? 1 : -1) * (6 + Math.random() * 10),
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 7 + Math.random() * 9,
        swirlAmp: 18 + Math.random() * 44,
        swirlFreq: 4 + Math.random() * 5,
        delay: 0.08 + Math.random() * 0.16,
        life: 0.65 + Math.random() * 0.3,
      });
    }
  }

  _drawSpeedLines(ctx, alpha) {
    const { width, height } = this;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxR = Math.hypot(width, height) * 0.65;

    ctx.save();
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + (i % 2) * 0.02;
      const innerR = maxR * (0.42 + (i % 5) * 0.05);
      const spread = 0.018 + (i % 3) * 0.006;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.lineTo(cx + Math.cos(a - spread) * maxR, cy + Math.sin(a - spread) * maxR);
      ctx.lineTo(cx + Math.cos(a + spread) * maxR, cy + Math.sin(a + spread) * maxR);
      ctx.closePath();
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : '#111827';
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWoodenLog(ctx, progress) {
    const { width, height, bbox } = this;
    // Log drops right after smoke poof starts (t = 0.18 -> settles by 0.52)
    if (progress < 0.18) return;
    const t = Math.min(1, (progress - 0.18) / 0.34);

    // Physics drop + comedic double bounce + squash & stretch
    let yOffset = 0;
    let squashX = 1;
    let squashY = 1;
    let rot = -0.18;

    if (t < 0.45) {
      const f = t / 0.45;
      yOffset = -(1 - f * f) * height * 0.24;
      rot = -0.32 + f * 0.22;
    } else if (t < 0.72) {
      const f = (t - 0.45) / 0.27;
      yOffset = -Math.sin(f * Math.PI) * height * 0.065;
      const impact = Math.max(0, 1 - f * 3.5);
      squashX = 1 + impact * 0.16;
      squashY = 1 - impact * 0.15;
      rot = -0.10 + f * 0.06;
    } else {
      const f = (t - 0.72) / 0.28;
      yOffset = -Math.sin(f * Math.PI) * height * 0.018;
      rot = -0.04;
    }

    const logW = Math.max(105, Math.min(width * 0.25, (bbox.maxX - bbox.minX) * width * 0.52));
    const logH = logW * 0.46;
    const lx = bbox.cx * width;
    const ly = Math.min(height - logH * 0.75, (bbox.minY + (bbox.maxY - bbox.minY) * 0.68) * height) + yOffset;

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.scale(squashX, squashY);

    // Drop shadow under log
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, logH * 0.46, logW * 0.52, logH * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main bark cylinder body
    const barkGrad = ctx.createLinearGradient(0, -logH * 0.5, 0, logH * 0.5);
    barkGrad.addColorStop(0, '#9a5b32');
    barkGrad.addColorStop(0.45, '#7c4322');
    barkGrad.addColorStop(1, '#4a2511');

    ctx.fillStyle = barkGrad;
    ctx.strokeStyle = '#1f1008';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-logW * 0.42, -logH * 0.45);
    ctx.lineTo(logW * 0.42, -logH * 0.45);
    ctx.ellipse(logW * 0.42, 0, logH * 0.26, logH * 0.45, 0, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(-logW * 0.42, logH * 0.45);
    ctx.ellipse(-logW * 0.42, 0, logH * 0.26, logH * 0.45, 0, Math.PI / 2, -Math.PI / 2, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bark grain lines (anime cel style)
    ctx.strokeStyle = '#3c1d0d';
    ctx.lineWidth = 2.2;
    for (const row of [-0.22, 0.04, 0.26]) {
      ctx.beginPath();
      ctx.moveTo(-logW * 0.3, logH * row);
      ctx.quadraticCurveTo(0, logH * (row - 0.06), logW * 0.24, logH * row);
      ctx.stroke();
    }

    // Cut wood face (right end-cap with rings)
    ctx.fillStyle = '#e8c496';
    ctx.strokeStyle = '#1f1008';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(logW * 0.42, 0, logH * 0.25, logH * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#b4834e';
    ctx.lineWidth = 1.8;
    for (const s of [0.68, 0.38]) {
      ctx.beginPath();
      ctx.ellipse(logW * 0.42, 0, logH * 0.25 * s, logH * 0.44 * s, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Little green anime sprout leaf poking out the top of the log!
    ctx.strokeStyle = '#1f1008';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-logW * 0.12, -logH * 0.44);
    ctx.quadraticCurveTo(-logW * 0.18, -logH * 0.85, -logW * 0.06, -logH * 0.92);
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(-logW * 0.02, -logH * 0.92, logW * 0.11, logH * 0.15, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hemp ninja rope band tied around center
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, -logH * 0.46);
    ctx.quadraticCurveTo(logW * 0.06, 0, 0, logH * 0.46);
    ctx.stroke();
    ctx.strokeStyle = '#1f1008';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  _drawLeaf(ctx, leaf, progress) {
    if (progress < leaf.delay) return;
    const age = (progress - leaf.delay) / leaf.life;
    if (age >= 1) return;

    const x = leaf.x0 + leaf.vx * age + Math.sin(age * leaf.swirlFreq + leaf.flipPhase) * leaf.swirlAmp;
    const y = leaf.y0 + leaf.vy * age + Math.cos(age * leaf.swirlFreq * 0.7 + leaf.flipPhase) * leaf.swirlAmp * 0.65;
    const rot = leaf.rot0 + leaf.rotSpeed * age;
    const flip = Math.cos(age * leaf.flipSpeed + leaf.flipPhase);
    const alpha = age < 0.72 ? 0.95 : (1 - age) / 0.28;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, Math.max(0.22, Math.abs(flip)));
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = leaf.color;
    ctx.strokeStyle = 'rgba(30, 15, 25, 0.35)';
    ctx.lineWidth = 1.2;

    const s = leaf.size;
    ctx.beginPath();
    if (this.leafStyle === 'autumn') {
      // Stylized pointed autumn leaf
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(s * 0.85, -s * 0.2, 0, s);
      ctx.quadraticCurveTo(-s * 0.85, -s * 0.2, 0, -s);
    } else {
      // Iconic notched sakura cherry-blossom petal
      ctx.moveTo(0, s * 0.85);
      ctx.bezierCurveTo(-s * 0.9, s * 0.2, -s * 0.75, -s * 0.85, -s * 0.15, -s * 0.75);
      ctx.lineTo(0, -s * 0.45);
      ctx.lineTo(s * 0.15, -s * 0.75);
      ctx.bezierCurveTo(s * 0.75, -s * 0.85, s * 0.9, s * 0.2, 0, s * 0.85);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  render(ctx, progress) {
    const { width, height, bbox } = this;

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Person stays briefly for 0.11s during impact glint, then INSTANTLY vanishes into smoke!
    if (progress < 0.13) {
      ctx.drawImage(this.personCanvas, 0, 0, width, height);
    }

    // 3. Wooden Kawarimi substitution log sitting in your chair (drawn underneath clearing smoke!)
    if (this.dropLog && progress >= 0.18) {
      this._drawWoodenLog(ctx, progress);
    }

    // 4. Manga speedlines + sharp glint star on impact (0.00 - 0.19)
    if (progress < 0.20) {
      const spAlpha = Math.sin((progress / 0.20) * Math.PI);
      this._drawSpeedLines(ctx, spAlpha * 0.78);

      // Anime 4-point diamond glint
      const gx = bbox.cx * width;
      const gy = (bbox.minY + (bbox.maxY - bbox.minY) * 0.28) * height;
      const gr = width * 0.16 * spAlpha;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.fillStyle = `rgba(255, 255, 255, ${(spAlpha * 0.95).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, -gr);
      ctx.lineTo(gr * 0.14, -gr * 0.14);
      ctx.lineTo(gr, 0);
      ctx.lineTo(gr * 0.14, gr * 0.14);
      ctx.lineTo(0, gr);
      ctx.lineTo(-gr * 0.14, gr * 0.14);
      ctx.lineTo(-gr, 0);
      ctx.lineTo(-gr * 0.14, -gr * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 5. Explosive merged cel-shaded Naruto anime smoke cloud burst (0.08 - 0.74)
    if (progress >= 0.08 && progress < 0.74) {
      const sctx = this.smokeCtx;
      sctx.clearRect(0, 0, width, height);

      const activePuffs = [];
      let maxAlpha = 0;
      for (const p of this.puffs) {
        if (progress < 0.08 + p.delay) continue;
        const age = (progress - 0.08 - p.delay) / p.life;
        if (age >= 1) continue;

        const expand = 1 - Math.pow(1 - Math.min(1, age * 2.1), 3);
        const px = p.x0 + p.vx * expand;
        const py = p.y0 + p.vy * expand;
        const shrink = age > 0.50 ? Math.max(0.05, 1 - ((age - 0.50) / 0.50) * 0.85) : 1;
        const radius = p.baseR * (0.45 + expand * 0.88) * shrink;
        const alpha = age < 0.45 ? 1 : Math.max(0, (1 - age) / 0.55);
        maxAlpha = Math.max(maxAlpha, alpha);
        activePuffs.push({ px, py, radius });
      }

      if (activePuffs.length > 0 && maxAlpha > 0.01) {
        // Pass 1: Bold unified anime ink outline around entire cloud silhouette
        sctx.fillStyle = '#262b3b';
        for (const p of activePuffs) {
          sctx.beginPath();
          sctx.arc(p.px, p.py, Math.max(2, p.radius + 5), 0, Math.PI * 2);
          sctx.fill();
        }
        // Pass 2: Soft cool-gray cel shadow underside
        sctx.fillStyle = '#cbd5e1';
        for (const p of activePuffs) {
          sctx.beginPath();
          sctx.arc(p.px, p.py, Math.max(1, p.radius), 0, Math.PI * 2);
          sctx.fill();
        }
        // Pass 3: Bright fluffy white cloud top highlight (offset slightly up-left)
        sctx.fillStyle = '#f8fafc';
        for (const p of activePuffs) {
          sctx.beginPath();
          sctx.arc(p.px - p.radius * 0.14, p.py - p.radius * 0.16, Math.max(1, p.radius * 0.86), 0, Math.PI * 2);
          sctx.fill();
        }

        ctx.save();
        ctx.globalAlpha = Math.min(0.96, maxAlpha);
        ctx.drawImage(this.smokeCanvas, 0, 0);
        ctx.restore();
      }
    }

    // 6. Swirling sakura petals / autumn leaves whipping across frame
    for (let i = 0; i < this.leaves.length; i++) {
      this._drawLeaf(ctx, this.leaves[i], progress);
    }

    // 7. Crisp white flash burst on poof frame
    if (progress > 0.08 && progress < 0.18) {
      const flash = Math.sin(((progress - 0.08) / 0.10) * Math.PI);
      ctx.fillStyle = `rgba(255, 255, 255, ${(flash * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }
}
