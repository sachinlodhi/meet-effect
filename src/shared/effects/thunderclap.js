// Anime Effect: Demon Slayer — Zenitsu Thunderclap & Flash (Hekireki Issen)
// Golden lightning coils violently around your silhouette -> stark black-and-gold manga impact
// frame -> blinding horizontal thunderbolt slashes across the screen as you dash out at lightspeed!

export class ThunderclapEffect {
  constructor() {
    this.id = 'thunderclap';
    this.sparks = [];
    this.goldSil = document.createElement('canvas');
    this.goldCtx = this.goldSil.getContext('2d');
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    this.cx = bbox.cx * width;
    this.cy = bbox.cy * height;

    // Prebuild electric golden silhouette for high-speed dash smear
    this.goldSil.width = width;
    this.goldSil.height = height;
    const gctx = this.goldCtx;
    gctx.clearRect(0, 0, width, height);
    gctx.drawImage(personCanvas, 0, 0, width, height);
    gctx.globalCompositeOperation = 'source-in';
    const g = gctx.createLinearGradient(0, 0, width, height);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#fde047');
    g.addColorStop(1, '#38bdf8');
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, width, height);
    gctx.globalCompositeOperation = 'source-over';

    this.sparks = [];
    for (let i = 0; i < 95; i++) {
      this.sparks.push({
        x: Math.random() * width,
        y: this.cy + (Math.random() - 0.5) * height * 0.45,
        vx: (260 + Math.random() * 520),
        vy: (Math.random() - 0.5) * 180,
        len: 12 + Math.random() * 34,
        start: 0.44 + Math.random() * 0.14,
        life: 0.25 + Math.random() * 0.30,
        cyan: Math.random() > 0.65,
      });
    }
  }

  _drawBolt(ctx, x1, y1, x2, y2, jitter, segs, color, lw) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      ctx.lineTo(
        x1 + (x2 - x1) * f + (Math.random() - 0.5) * jitter * 0.45,
        y1 + (y2 - y1) * f + (Math.random() - 0.5) * jitter
      );
    }
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  render(ctx, progress) {
    const { width, height, bbox, cx, cy } = this;
    const bodyW = Math.max(width * 0.22, (bbox.maxX - bbox.minX) * width);

    ctx.save();
    if (progress > 0.36 && progress < 0.62) {
      const sh = Math.sin(((progress - 0.36) / 0.26) * Math.PI) * 13;
      ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    }

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Phase A (0.00 - 0.40): Lightning Breathing charge-up — golden & cyan static coils around you!
    if (progress < 0.40) {
      const ch = progress / 0.40;
      // Dramatic storm darkening around edges as voltage spikes
      ctx.fillStyle = `rgba(6, 10, 22, ${(ch * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);

      ctx.drawImage(this.personCanvas, 0, 0, width, height);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let b = 0; b < 7; b++) {
        const xA = cx + (Math.random() - 0.5) * bodyW * 1.4;
        const yA = (bbox.minY + Math.random() * (bbox.maxY - bbox.minY)) * height;
        const xB = xA + (Math.random() - 0.5) * bodyW * 0.9;
        const yB = yA + (Math.random() - 0.5) * height * 0.34;
        this._drawBolt(ctx, xA, yA, xB, yB, 34, 6, b % 3 === 0 ? '#38bdf8' : '#facc15', 4.5 * (0.4 + ch));
        this._drawBolt(ctx, xA, yA, xB, yB, 22, 6, '#ffffff', 1.8);
      }
      ctx.restore();
    }

    // 3. Phase B (0.40 - 0.48): ICONIC ANIME IMPACT FRAME! Stark obsidian-and-gold thunderbolt flash!
    if (progress >= 0.40 && progress < 0.49) {
      ctx.fillStyle = '#04060d';
      ctx.fillRect(0, 0, width, height);

      // Blazing stretched golden speed-smear of your silhouette zipping right!
      const dashT = (progress - 0.40) / 0.09;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx + dashT * width * 0.65, cy);
      ctx.scale(2.8, 0.58);
      ctx.translate(-cx, -cy);
      ctx.globalAlpha = 1 - dashT * 0.7;
      ctx.drawImage(this.goldSil, 0, 0, width, height);
      ctx.restore();
    }

    // 4. Phase C (0.42 - 0.78): MASSIVE HORIZONTAL THUNDERCLAP BOLT ACROSS THE FRAME!
    if (progress >= 0.41 && progress < 0.80) {
      const bt = (progress - 0.41) / 0.39;
      const alpha = bt < 0.18 ? 1 : Math.max(0, 1 - (bt - 0.18) / 0.82);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Horizontal golden-cyan plasma wake band
      const wakeH = Math.max(14, 130 * alpha);
      const wg = ctx.createLinearGradient(0, cy - wakeH, 0, cy + wakeH);
      wg.addColorStop(0, 'rgba(250, 204, 21, 0)');
      wg.addColorStop(0.5, `rgba(254, 240, 138, ${(alpha * 0.65).toFixed(3)})`);
      wg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = wg;
      ctx.fillRect(0, cy - wakeH, width, wakeH * 2);

      // Primary jagged main thunderbolt ripping left -> right
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 28;
      this._drawBolt(ctx, 0, cy + 16, width, cy - 22, 85 * alpha, 14, `rgba(250, 204, 21, ${alpha.toFixed(3)})`, Math.max(3, 20 * alpha));
      this._drawBolt(ctx, 0, cy - 12, width, cy + 18, 95 * alpha, 12, `rgba(56, 189, 248, ${(alpha * 0.85).toFixed(3)})`, Math.max(2, 10 * alpha));
      ctx.shadowBlur = 0;
      this._drawBolt(ctx, 0, cy + 16, width, cy - 22, 55 * alpha, 14, `rgba(255, 255, 255, ${alpha.toFixed(3)})`, Math.max(1.5, 7 * alpha));

      // Sonic thunderclap ring erupting from your empty chair!
      const ringR = 20 + bt * Math.max(width, height) * 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(254, 240, 138, ${(alpha * 0.72).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, alpha * 10);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Trailing golden electric sparks flying rightward past the empty chair
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const s of this.sparks) {
      if (progress < s.start) continue;
      const age = (progress - s.start) / s.life;
      if (age >= 1) continue;
      const x = s.x + s.vx * age;
      const y = s.y + s.vy * age;
      const alpha = (1 - age) * 0.92;
      ctx.strokeStyle = s.cyan
        ? `rgba(125, 211, 252, ${alpha.toFixed(3)})`
        : `rgba(254, 240, 138, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2.5 * (1 - age * 0.5);
      ctx.beginPath();
      ctx.moveTo(x - s.len * (1 - age * 0.4), y);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }
}
