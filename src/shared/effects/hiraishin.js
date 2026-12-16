// Anime Effect: Naruto — Minato Flying Thunder God (Hiraishin no Jutsu / Yellow Flash)
// A spinning golden-sealed kunai zips into frame -> blazing Hiraishin formula seal illuminates ->
// blinding golden flash streaks erase you instantaneously, leaving the glowing kunai on your chair!

export class HiraishinEffect {
  constructor() {
    this.id = 'hiraishin';
    this.streaks = [];
    this.yellowSil = document.createElement('canvas');
    this.yellowCtx = this.yellowSil.getContext('2d');
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    this.cx = bbox.cx * width;
    this.cy = bbox.cy * height;

    // Prebuild blazing Yellow Flash silhouette
    this.yellowSil.width = width;
    this.yellowSil.height = height;
    const yctx = this.yellowCtx;
    yctx.clearRect(0, 0, width, height);
    yctx.drawImage(personCanvas, 0, 0, width, height);
    yctx.globalCompositeOperation = 'source-in';
    const g = yctx.createLinearGradient(0, bbox.minY * height, 0, bbox.maxY * height);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, '#fef08a');
    g.addColorStop(1, '#f59e0b');
    yctx.fillStyle = g;
    yctx.fillRect(0, 0, width, height);
    yctx.globalCompositeOperation = 'source-over';

    // Golden Yellow-Flash light streaks bursting from body
    this.streaks = [];
    for (let i = 0; i < 42; i++) {
      const ang = (Math.random() - 0.5) * 0.45 - Math.PI * 0.12;
      this.streaks.push({
        x0: this.cx + (Math.random() - 0.5) * width * 0.34,
        y0: (bbox.minY + Math.random() * (bbox.maxY - bbox.minY)) * height,
        len: 80 + Math.random() * 240,
        vx: Math.cos(ang) * (500 + Math.random() * 700),
        vy: Math.sin(ang) * (350 + Math.random() * 500),
        w: 2.5 + Math.random() * 5.5,
        start: 0.34 + Math.random() * 0.14,
        life: 0.24 + Math.random() * 0.22,
      });
    }
  }

  _drawHiraishinKunai(ctx, x, y, angle, scale, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    // Iconic 3-pronged Minato Hiraishin kunai blade (steel-silver with dark anime ink outline)
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;

    // Center diamond dagger blade
    ctx.beginPath();
    ctx.moveTo(0, -48);
    ctx.lineTo(13, -12);
    ctx.lineTo(0, 6);
    ctx.lineTo(-13, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Left & right signature forked prongs
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 8, -10);
      ctx.lineTo(dir * 26, -24);
      ctx.lineTo(dir * 16, 4);
      ctx.lineTo(dir * 5, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // White paper talisman wrapped around grip with glowing golden Hiraishin seal marks!
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(-5.5, 6, 11, 30);
    ctx.strokeRect(-5.5, 6, 11, 30);

    // Tiny vertical seal glyphs on wrap
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 1.6;
    for (const ry of [12, 19, 26]) {
      ctx.beginPath();
      ctx.moveTo(-3, ry);
      ctx.lineTo(3, ry);
      ctx.stroke();
    }

    // Pommel ring
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 44, 7.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  _drawSealCircle(ctx, cx, cy, r, rot, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';

    ctx.strokeStyle = '#facc15';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 18;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    // Radial shinobi seal strokes around perimeter
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84);
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }

    // Inner blazing triangle seal geometry
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(a) * r * 0.78;
      const py = Math.sin(a) * r * 0.78;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  render(ctx, progress) {
    const { width, height, bbox, cx, cy } = this;

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Person remains until the blinding Yellow Flash hits at t = 0.38!
    if (progress < 0.44) {
      const flashMix = Math.max(0, Math.min(1, (progress - 0.24) / 0.16));
      const pAlpha = progress < 0.36 ? 1 : Math.max(0, 1 - (progress - 0.36) / 0.08);
      ctx.save();
      ctx.globalAlpha = pAlpha;
      ctx.drawImage(this.personCanvas, 0, 0, width, height);
      if (flashMix > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = flashMix * pAlpha;
        ctx.drawImage(this.yellowSil, 0, 0, width, height);
      }
      ctx.restore();
    }

    // 3. Glowing golden Hiraishin seal ring expanding around you (0.14..0.62)
    if (progress > 0.12 && progress < 0.65) {
      const st = (progress - 0.12) / 0.53;
      const r = Math.min(width, height) * (0.16 + Math.sin(st * Math.PI * 0.7) * 0.22);
      const a = st < 0.25 ? st / 0.25 : Math.max(0, 1 - (st - 0.25) / 0.75);
      this._drawSealCircle(ctx, cx, cy, r, progress * 3.5, a * 0.9);
    }

    // 4. Spinning 3-pronged Hiraishin Kunai drops in & sticks cleanly right in front of your empty chair!
    if (progress >= 0.04) {
      const landT = Math.min(1, (progress - 0.04) / 0.22);
      const ease = 1 - Math.pow(1 - landT, 3);
      const targetX = cx + width * 0.04;
      const targetY = Math.min(height * 0.76, (bbox.minY + (bbox.maxY - bbox.minY) * 0.68) * height);
      const kx = width * 0.12 + (targetX - width * 0.12) * ease;
      const ky = height * 0.12 + (targetY - height * 0.12) * ease;
      const kAng = landT < 1 ? landT * Math.PI * 4.3 : 2.65;
      // Subtle golden glow pulsing around the kunai right as you flash away
      if (progress > 0.26 && progress < 0.60) {
        const gAlpha = Math.sin(((progress - 0.26) / 0.34) * Math.PI) * 0.85;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const kg = ctx.createRadialGradient(kx, ky, 4, kx, ky, 76);
        kg.addColorStop(0, `rgba(255, 255, 255, ${gAlpha.toFixed(3)})`);
        kg.addColorStop(0.45, `rgba(250, 204, 21, ${(gAlpha * 0.75).toFixed(3)})`);
        kg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = kg;
        ctx.beginPath();
        ctx.arc(kx, ky, 76, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      this._drawHiraishinKunai(ctx, kx, ky, kAng, Math.max(0.85, width / 960), 1);
    }

    // 5. Blazing Yellow-Flash streaks zipping off frame (0.34..0.82)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const s of this.streaks) {
      if (progress < s.start) continue;
      const age = (progress - s.start) / s.life;
      if (age >= 1) continue;
      const x1 = s.x0 + s.vx * age;
      const y1 = s.y0 + s.vy * age;
      const mag = Math.hypot(s.vx, s.vy);
      const ux = s.vx / mag;
      const uy = s.vy / mag;
      const curLen = s.len * (1 - age * 0.5);
      const alpha = (1 - age) * 0.95;

      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha.toFixed(3)})`;
      ctx.lineWidth = s.w * (1 - age * 0.45);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - ux * curLen, y1 - uy * curLen);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, s.w * 0.35);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 - ux * curLen * 0.75, y1 - uy * curLen * 0.75);
      ctx.stroke();
    }
    ctx.restore();

    // 6. Crisp Yellow Flash radial burst (balanced so kunai, seal & golden streaks stay razor-sharp!)
    if (progress > 0.34 && progress < 0.50) {
      const f = Math.sin(((progress - 0.34) / 0.16) * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.72);
      fg.addColorStop(0, `rgba(255, 252, 232, ${(f * 0.48).toFixed(3)})`);
      fg.addColorStop(0.45, `rgba(250, 204, 21, ${(f * 0.28).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }
}
