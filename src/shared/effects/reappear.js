// Cinematic Reappear Entrance Effect (950ms)
// Automatically matches how you vanished:
//   - 'crt'   : Retro CRT TV Power-ON (pinpoint star -> horizontal beam -> opens vertically into live feed!)
//   - 'anime' : Classic Shinobi cel-shaded smoke poof + impact glint + sparkles!
//   - 'beam'  : Converging golden-cyan stardust energy particles + vertical shimmer ring!

export class ReappearEffect {
  constructor() {
    this.id = 'reappear';
    this.style = 'beam';
    this.particles = [];
    this.puffs = [];
    this.smokeCanvas = document.createElement('canvas');
    this.smokeCtx = this.smokeCanvas.getContext('2d');
  }

  init({ width, height, bgCanvas, bbox, fromEffectId, fromCategory, qualityScale = 1 }) {
    this.width = width;
    this.height = height;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;
    this.smokeCanvas.width = width;
    this.smokeCanvas.height = height;

    if (fromEffectId === 'crt') {
      this.style = 'crt';
    } else if (fromCategory === 'anime') {
      this.style = 'anime';
    } else {
      this.style = 'beam';
    }

    const cx = bbox.cx * width;
    const cy = bbox.cy * height;
    const bodyW = Math.max(width * 0.24, (bbox.maxX - bbox.minX) * width);
    const bodyH = Math.max(height * 0.48, (bbox.maxY - bbox.minY) * height);

    if (this.style === 'anime') {
      const count = Math.round(24 * Math.max(0.55, qualityScale));
      this.puffs = [];
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const dist = (0.3 + Math.random() * 0.7) * Math.max(bodyW, bodyH) * 0.5;
        this.puffs.push({
          x0: cx + (Math.random() - 0.5) * bodyW * 0.65,
          y0: cy + (Math.random() - 0.5) * bodyH * 0.65,
          vx: Math.cos(ang) * dist,
          vy: Math.sin(ang) * dist - height * 0.05,
          r: Math.max(24, width * (0.045 + Math.random() * 0.05)),
        });
      }
    }

    // Converging golden-cyan energy motes for beam/sci-fi reappear (or sparkle accent for anime)
    const pCount = Math.round((this.style === 'beam' ? 140 : 42) * Math.max(0.5, qualityScale));
    this.particles = [];
    for (let i = 0; i < pCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spread = Math.max(width, height) * (0.18 + Math.random() * 0.38);
      const tx = cx + (Math.random() - 0.5) * bodyW * 0.85;
      const ty = (bbox.minY + Math.random() * (bbox.maxY - bbox.minY)) * height;
      this.particles.push({
        sx: tx + Math.cos(ang) * spread,
        sy: ty + Math.sin(ang) * spread,
        tx,
        ty,
        size: 2.2 + Math.random() * 4.5,
        isGold: Math.random() > 0.45,
      });
    }
  }

  render(ctx, progress, liveCanvas) {
    const { width, height, bbox } = this;
    const cx = bbox.cx * width;
    const cy = bbox.cy * height;

    // 1. CRT TV POWER-ON REAPPEAR!
    if (this.style === 'crt') {
      ctx.fillStyle = '#040508';
      ctx.fillRect(0, 0, width, height);

      if (progress < 0.28) {
        // Pinpoint star expands horizontally into blazing beam
        const t = progress / 0.28;
        const ease = 1 - Math.pow(1 - t, 2.4);
        const bw = Math.max(8, width * ease);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(width * 0.5 - bw * 0.5, height * 0.5 - 2.5, bw, 5);
        const halo = ctx.createRadialGradient(width * 0.5, height * 0.5, 2, width * 0.5, height * 0.5, Math.max(30, bw * 0.35));
        halo.addColorStop(0, 'rgba(255,255,255,0.95)');
        halo.addColorStop(0.5, 'rgba(56,189,248,0.45)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
        return;
      }

      // Snaps open vertically into live webcam feed!
      const t = (progress - 0.28) / 0.72;
      const ease = 1 - Math.pow(1 - t, 3);
      const curH = Math.max(4, height * ease);
      ctx.save();
      ctx.drawImage(liveCanvas, 0, 0, width, height, 0, height * 0.5 - curH * 0.5, width, curH);
      if (t < 0.55) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(186, 230, 253, ${((1 - t / 0.55) * 0.55).toFixed(3)})`;
        ctx.fillRect(0, height * 0.5 - curH * 0.5, width, curH);
      }
      ctx.restore();
      return;
    }

    // 2. ANIME SHUNSHIN SMOKE POOF REAPPEAR!
    if (this.style === 'anime') {
      // Background until smoke pops at 0.22, then LIVE feed revealed as smoke clears!
      if (progress < 0.24) {
        ctx.drawImage(this.bgCanvas, 0, 0, width, height);
      } else {
        const liveFade = Math.min(1, (progress - 0.24) / 0.22);
        ctx.drawImage(this.bgCanvas, 0, 0, width, height);
        ctx.save();
        ctx.globalAlpha = liveFade;
        ctx.drawImage(liveCanvas, 0, 0, width, height);
        ctx.restore();
      }

      // Merged cel-shaded anime smoke cloud burst
      if (progress < 0.88) {
        const sctx = this.smokeCtx;
        sctx.clearRect(0, 0, width, height);
        const expand = 1 - Math.pow(1 - Math.min(1, progress * 1.9), 3);
        const shrink = progress > 0.45 ? Math.max(0.06, 1 - ((progress - 0.45) / 0.43) * 0.85) : 1;
        const alpha = progress < 0.42 ? 0.96 : Math.max(0, (0.88 - progress) / 0.46);

        sctx.fillStyle = '#262b3b';
        for (const p of this.puffs) {
          const px = p.x0 + p.vx * expand;
          const py = p.y0 + p.vy * expand;
          const rad = Math.max(2, p.r * (0.4 + expand * 0.9) * shrink + 4.5);
          sctx.beginPath();
          sctx.arc(px, py, rad, 0, Math.PI * 2);
          sctx.fill();
        }
        sctx.fillStyle = '#cbd5e1';
        for (const p of this.puffs) {
          const px = p.x0 + p.vx * expand;
          const py = p.y0 + p.vy * expand;
          const rad = Math.max(1, p.r * (0.4 + expand * 0.9) * shrink);
          sctx.beginPath();
          sctx.arc(px, py, rad, 0, Math.PI * 2);
          sctx.fill();
        }
        sctx.fillStyle = '#f8fafc';
        for (const p of this.puffs) {
          const px = p.x0 + p.vx * expand;
          const py = p.y0 + p.vy * expand;
          const rad = Math.max(1, p.r * (0.4 + expand * 0.9) * shrink);
          sctx.beginPath();
          sctx.arc(px - rad * 0.14, py - rad * 0.16, rad * 0.85, 0, Math.PI * 2);
          sctx.fill();
        }

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.drawImage(this.smokeCanvas, 0, 0);
        ctx.restore();
      }

      // Crisp flash star on poof
      if (progress < 0.24) {
        const f = Math.sin((progress / 0.24) * Math.PI);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255, 255, 255, ${(f * 0.42).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }
      return;
    }

    // 3. SCI-FI / CINEMA CONVERGING STARDUST MATERIALIZE!
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // Smoothly materialize live feed from 0.25..0.82
    if (progress > 0.22) {
      const fade = Math.min(1, (progress - 0.22) / 0.56);
      const ease = fade * fade * (3 - 2 * fade);
      ctx.save();
      ctx.globalAlpha = ease;
      ctx.drawImage(liveCanvas, 0, 0, width, height);
      ctx.restore();
    }

    // Converging golden-cyan energy particles snapping back into your silhouette!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const convT = Math.min(1, progress / 0.72);
    const easeConv = 1 - Math.pow(1 - convT, 3);
    const pAlpha = progress < 0.65 ? Math.min(1, progress * 3.5) : Math.max(0, (1 - progress) / 0.35);

    for (const p of this.particles) {
      const x = p.sx + (p.tx - p.sx) * easeConv;
      const y = p.sy + (p.ty - p.sy) * easeConv;
      ctx.fillStyle = p.isGold
        ? `rgba(254, 240, 138, ${(pAlpha * 0.92).toFixed(3)})`
        : `rgba(125, 211, 252, ${(pAlpha * 0.92).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, p.size * (1 - convT * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp horizontal arrival shimmer ring sweeping downward as you lock back into reality
    if (progress > 0.35 && progress < 0.90) {
      const rt = (progress - 0.35) / 0.55;
      const f = Math.sin(rt * Math.PI);
      const rad = 18 + rt * Math.min(width, height) * 0.55;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(186, 230, 253, ${(f * 0.75).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, f * 9);
      ctx.stroke();
    }
    ctx.restore();
  }
}
