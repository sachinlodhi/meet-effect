// Anime Effect: Demon Slayer — Hinokami Kagura (Sun Breathing Flame Cyclone)
// Ufotable ukiyo-e brush-painted fiery crimson/orange/gold flame ribbons whip in a sweeping
// spiral around your silhouette with roaring embers -> as the fire clears, you've vanished!

export class HinokamiEffect {
  constructor() {
    this.id = 'hinokami';
    this.ribbons = [];
    this.embers = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    this.cx = bbox.cx * width;
    this.cy = bbox.cy * height;
    this.bodyW = Math.max(width * 0.24, (bbox.maxX - bbox.minX) * width);
    this.bodyH = Math.max(height * 0.48, (bbox.maxY - bbox.minY) * height);

    // 5 layered ukiyo-e sweeping flame ribbons spiraling up around the person
    this.ribbons = [
      { phase: 0.0, radiusScale: 0.62, width: 34, yStart: 1.05, yEnd: -0.25, dir: 1 },
      { phase: 2.1, radiusScale: 0.78, width: 28, yStart: 1.12, yEnd: -0.18, dir: 1 },
      { phase: 4.2, radiusScale: 0.54, width: 38, yStart: 0.98, yEnd: -0.32, dir: 1 },
      { phase: 1.0, radiusScale: 0.88, width: 22, yStart: 1.08, yEnd: -0.10, dir: 1 },
      { phase: 3.1, radiusScale: 0.44, width: 30, yStart: 0.92, yEnd: -0.35, dir: 1 },
    ];

    // 110 glowing golden-crimson fire sparks whipping upward
    this.embers = [];
    for (let i = 0; i < 110; i++) {
      this.embers.push({
        ang0: Math.random() * Math.PI * 2,
        rad: this.bodyW * (0.2 + Math.random() * 0.85),
        y0: (bbox.minY + Math.random() * (bbox.maxY - bbox.minY)) * height,
        vy: -(160 + Math.random() * 340),
        spin: 3.5 + Math.random() * 6,
        size: 2 + Math.random() * 5,
        start: 0.08 + Math.random() * 0.45,
        life: 0.35 + Math.random() * 0.38,
        gold: Math.random() > 0.42,
      });
    }
  }

  _drawBrushFlameRibbon(ctx, ribbon, progress, pass) {
    const { cx, bodyW, height } = this;
    const headT = Math.min(1.25, progress * 1.48);
    const tailT = Math.max(0, headT - 0.52);
    if (tailT >= 1.0 || headT <= 0.01) return;

    const steps = 28;
    const pts = [];
    for (let s = 0; s <= steps; s++) {
      const f = s / steps; // 0 = tail, 1 = blazing head
      const u = tailT + (headT - tailT) * f;
      if (u < 0 || u > 1.15) continue;

      const ang = ribbon.phase + u * Math.PI * 3.8 * ribbon.dir;
      const radX = bodyW * ribbon.radiusScale * (0.65 + Math.sin(u * Math.PI) * 0.6);
      const px = cx + Math.cos(ang) * radX;
      const py = height * (ribbon.yStart + (ribbon.yEnd - ribbon.yStart) * u) + Math.sin(ang) * 28;
      // Taper width cleanly at tail & leading tip like a Japanese ink brush stroke!
      const taper = Math.sin(f * Math.PI) * (0.55 + f * 0.65);
      // Ukiyo-e serrated flame wave modulation
      const serrate = 1 + Math.sin(f * 18 + progress * 24) * 0.22;
      pts.push({ x: px, y: py, w: ribbon.width * taper * serrate, front: Math.sin(ang) >= 0 });
    }

    if (pts.length < 3) return;

    const fade = progress > 0.72 ? Math.max(0, (1 - progress) / 0.28) : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const strokePath = (widthScale, color, shadowColor = null, blur = 0) => {
      if (shadowColor) {
        ctx.shadowColor = shadowColor;
        ctx.shadowBlur = blur;
      } else {
        ctx.shadowBlur = 0;
      }
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        if ((pass === 'back' && a.front) || (pass === 'front' && !a.front)) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.5, ((a.w + b.w) * 0.5) * widthScale);
        ctx.stroke();
      }
    };

    // Authentic Ufotable layered ukiyo-e fire: ink contour -> deep crimson -> blazing orange -> molten gold core!
    strokePath(1.24, '#2b0905');
    strokePath(1.04, '#dc2626', '#ef4444', 18);
    strokePath(0.68, '#f97316', '#f97316', 12);
    strokePath(0.32, '#fef08a');
    ctx.restore();
  }

  render(ctx, progress) {
    const { width, height, cx, cy } = this;

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // Warm fiery bounce-light illuminating the room while the cyclone peaks
    const glowEnv = Math.sin(Math.min(1, progress) * Math.PI);
    if (glowEnv > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.62);
      rg.addColorStop(0, `rgba(251, 146, 60, ${(glowEnv * 0.34).toFixed(3)})`);
      rg.addColorStop(0.55, `rgba(220, 38, 38, ${(glowEnv * 0.18).toFixed(3)})`);
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 2. Back half of spiraling Hinokami flame ribbons (passing BEHIND your body!)
    for (const r of this.ribbons) {
      this._drawBrushFlameRibbon(ctx, r, progress, 'back');
    }

    // 3. Person silhouette consumed cleanly from feet upward as the flame cyclone wraps over them (0..0.54)
    if (progress < 0.56) {
      const wipeT = Math.max(0, Math.min(1, (progress - 0.18) / 0.36));
      const wipeY = height * (1 - wipeT);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, wipeY);
      ctx.clip();
      ctx.globalAlpha = Math.max(0, 1 - wipeT * 0.55);
      ctx.drawImage(this.personCanvas, 0, 0, width, height);
      ctx.restore();
    }

    // 4. Front half of spiraling Hinokami flame ribbons (whipping IN FRONT of your body!)
    for (const r of this.ribbons) {
      this._drawBrushFlameRibbon(ctx, r, progress, 'front');
    }

    // 5. Spiraling golden & crimson fire sparks rising off the empty chair
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of this.embers) {
      if (progress < e.start) continue;
      const age = (progress - e.start) / e.life;
      if (age >= 1) continue;
      const ang = e.ang0 + age * e.spin;
      const rad = e.rad * (1 + age * 0.65);
      const ex = cx + Math.cos(ang) * rad;
      const ey = e.y0 + e.vy * age;
      const alpha = (1 - age) * 0.95;
      ctx.fillStyle = e.gold
        ? `rgba(254, 240, 138, ${alpha.toFixed(3)})`
        : `rgba(251, 146, 60, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ex, ey, e.size * (1 - age * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
