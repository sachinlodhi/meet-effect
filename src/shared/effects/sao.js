// Anime Effect: Sword Art Online — Holographic Polygon Logout (LINK END)
// Sleek anime holographic HUD status pops briefly -> your silhouette cleanly shatters into
// hundreds of glowing cyan-ice 3D polygonal crystal shards floating skyward off your empty chair!

export class SaoEffect {
  constructor() {
    this.id = 'sao';
    this.polygons = [];
    this.holoSil = document.createElement('canvas');
    this.holoCtx = this.holoSil.getContext('2d');
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    // Prebuild glowing holographic cyan wireframe-tint silhouette
    this.holoSil.width = width;
    this.holoSil.height = height;
    const hctx = this.holoCtx;
    hctx.clearRect(0, 0, width, height);
    hctx.drawImage(personCanvas, 0, 0, width, height);
    hctx.globalCompositeOperation = 'source-in';
    const g = hctx.createLinearGradient(0, bbox.minY * height, 0, bbox.maxY * height);
    g.addColorStop(0, '#e0f2fe');
    g.addColorStop(0.5, '#38bdf8');
    g.addColorStop(1, '#0284c7');
    hctx.fillStyle = g;
    hctx.fillRect(0, 0, width, height);
    hctx.globalCompositeOperation = 'source-over';

    // Sample crisp polygonal diamond/triangle crystals strictly inside the person's silhouette!
    const pCtx = personCanvas.getContext('2d', { willReadFrequently: true });
    const img = pCtx.getImageData(0, 0, width, height).data;
    const step = Math.max(12, Math.round(width / 62));
    this.polygons = [];

    const minX = Math.floor(bbox.minX * width);
    const maxX = Math.ceil(bbox.maxX * width);
    const minY = Math.floor(bbox.minY * height);
    const maxY = Math.ceil(bbox.maxY * height);
    const spanY = Math.max(1, maxY - minY);

    const palette = ['#e0f2fe', '#7dd3fc', '#38bdf8', '#a5f3fc', '#c4b5fd'];

    for (let y = minY; y < maxY; y += step) {
      for (let x = minX; x < maxX; x += step) {
        if (x < 0 || x >= width || y < 0 || y >= height) continue;
        if (img[(y * width + x) * 4 + 3] < 80) continue;

        // Bottom-to-top disintegration wave (classic SAO logout sweep!)
        const ny = 1 - (y - minY) / spanY;
        const triggerT = 0.16 + ny * 0.36 + Math.random() * 0.10;
        this.polygons.push({
          x: x + (Math.random() - 0.5) * step * 0.5,
          y: y + (Math.random() - 0.5) * step * 0.5,
          vx: (Math.random() - 0.5) * 140,
          vy: -(90 + Math.random() * 230),
          size: step * (0.48 + Math.random() * 0.52),
          sides: Math.random() > 0.45 ? 3 : 4,
          rot0: Math.random() * Math.PI * 2,
          rotSpd: (Math.random() - 0.5) * 8,
          flipFreq: 6 + Math.random() * 7,
          color: palette[Math.floor(Math.random() * palette.length)],
          triggerT,
          life: 0.32 + Math.random() * 0.24,
        });
      }
    }
  }

  _drawHoloBadge(ctx, progress) {
    if (progress > 0.46) return;
    const { width, bbox } = this;
    const t = progress < 0.10 ? progress / 0.10 : progress > 0.34 ? Math.max(0, 1 - (progress - 0.34) / 0.12) : 1;
    const cx = bbox.cx * width;
    const by = Math.max(46, bbox.minY * this.height - 16);
    const bw = 212;
    const bh = 38;

    ctx.save();
    ctx.globalAlpha = t * 0.94;
    ctx.translate(cx, by);
    ctx.scale(0.88 + t * 0.12, 1);

    // Translucent glass diamond-cut anime HUD frame
    ctx.fillStyle = 'rgba(10, 22, 38, 0.82)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-bw * 0.5 + 10, -bh * 0.5);
    ctx.lineTo(bw * 0.5, -bh * 0.5);
    ctx.lineTo(bw * 0.5 - 10, bh * 0.5);
    ctx.lineTo(-bw * 0.5, bh * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing cyan status dot + crisp monospace LINK END text
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(-bw * 0.5 + 24, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LINK END // LOGOUT', 10, 1);
    ctx.restore();
  }

  render(ctx, progress) {
    const { width, height, bbox } = this;
    const minY = bbox.minY * height;
    const maxY = bbox.maxY * height;

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Remaining person silhouette dissolving cleanly bottom -> top behind a blazing cyan scan line!
    if (progress < 0.62) {
      const sweepT = Math.max(0, Math.min(1, (progress - 0.16) / 0.44));
      const cutY = maxY - sweepT * (maxY - minY + 24);

      if (cutY > minY - 10) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, width, Math.max(0, cutY));
        ctx.clip();

        ctx.drawImage(this.personCanvas, 0, 0, width, height);

        // Rising digital cyan hologram glow right as silhouette converts to crystal polygons
        const holoAlpha = Math.min(0.62, progress * 1.4);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = holoAlpha;
        ctx.drawImage(this.holoSil, 0, 0, width, height);
        ctx.restore();
      }

      // Razor cyan logout scan-ring right at the cut line!
      if (progress > 0.14 && progress < 0.60) {
        const cx = bbox.cx * width;
        const rw = Math.max(width * 0.24, (bbox.maxX - bbox.minX) * width * 0.62);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const lg = ctx.createLinearGradient(cx - rw, cutY, cx + rw, cutY);
        lg.addColorStop(0, 'rgba(56, 189, 248, 0)');
        lg.addColorStop(0.5, 'rgba(224, 242, 254, 0.95)');
        lg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(cx - rw, cutY - 3, rw * 2, 6);
        ctx.restore();
      }
    }

    // 3. Ascending glowing 3D polygonal SAO glass crystals!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.polygons.length; i++) {
      const p = this.polygons[i];
      if (progress < p.triggerT) continue;
      const age = (progress - p.triggerT) / p.life;
      if (age >= 1) continue;

      const x = p.x + p.vx * age;
      const y = p.y + p.vy * age;
      const rot = p.rot0 + p.rotSpd * age;
      const flip = Math.max(0.2, Math.abs(Math.cos(age * p.flipFreq + p.rot0)));
      const alpha = age < 0.6 ? 0.9 : Math.max(0, (1 - age) / 0.4) * 0.9;
      const sz = p.size * (1 - age * 0.45);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(1, flip);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;

      ctx.beginPath();
      if (p.sides === 3) {
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.88, sz * 0.72);
        ctx.lineTo(-sz * 0.88, sz * 0.72);
      } else {
        // Sleek elongated diamond crystal
        ctx.moveTo(0, -sz * 1.15);
        ctx.lineTo(sz * 0.72, 0);
        ctx.lineTo(0, sz * 1.15);
        ctx.lineTo(-sz * 0.72, 0);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // 4. Holographic "LINK END // LOGOUT" floating badge above head
    this._drawHoloBadge(ctx, progress);
  }
}
