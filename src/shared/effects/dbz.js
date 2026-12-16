// Effect 7: Super Saiyan Aura + DBZ Instant Transmission (Shunkan Ido)
// Roaring golden SSJ2 flames & electric blue bio-lightning surge around your silhouette,
// then you ZIP instantaneously out of existence leaving a glowing shockwave ring & fading afterimage!

export class DbzEffect {
  constructor() {
    this.id = 'dbz';
    this.goldCanvas = document.createElement('canvas');
    this.goldCtx = this.goldCanvas.getContext('2d');
    this.flames = [];
    this.motes = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    // Prebuild blazing golden Super Saiyan silhouette tint
    this.goldCanvas.width = width;
    this.goldCanvas.height = height;
    const gctx = this.goldCtx;
    gctx.clearRect(0, 0, width, height);
    gctx.drawImage(personCanvas, 0, 0, width, height);
    gctx.globalCompositeOperation = 'source-in';
    const grad = gctx.createLinearGradient(0, bbox.minY * height, 0, bbox.maxY * height);
    grad.addColorStop(0, '#fffbeb');
    grad.addColorStop(0.45, '#fde047');
    grad.addColorStop(1, '#f59e0b');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, width, height);
    gctx.globalCompositeOperation = 'source-over';

    const cx = bbox.cx * width;
    const bodyW = Math.max(width * 0.24, (bbox.maxX - bbox.minX) * width);

    // Rising spiky anime energy tongues
    this.flames = [];
    for (let i = 0; i < 26; i++) {
      const f = i / 25;
      this.flames.push({
        x: cx + (f - 0.5) * bodyW * 1.45,
        w: 18 + Math.random() * 34,
        h: height * (0.28 + Math.random() * 0.44),
        phase: Math.random() * Math.PI * 2,
        speed: 14 + Math.random() * 14,
        tilt: (f - 0.5) * 44,
      });
    }

    // Lingering golden ki motes floating up after vanish
    this.motes = [];
    for (let i = 0; i < 70; i++) {
      this.motes.push({
        x: cx + (Math.random() - 0.5) * bodyW * 1.4,
        y: (bbox.minY + Math.random() * (bbox.maxY - bbox.minY)) * height,
        vy: -(80 + Math.random() * 240),
        vx: (Math.random() - 0.5) * 70,
        r: 2 + Math.random() * 4.5,
        phase: Math.random() * 0.35,
      });
    }
  }

  _drawBolt(ctx, x1, y1, x2, y2, jitter, color, lw) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      ctx.lineTo(
        x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter,
        y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter
      );
    }
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  render(ctx, progress) {
    const { width, height, bbox } = this;
    const cx = bbox.cx * width;
    const cy = bbox.cy * height;
    const bodyW = Math.max(width * 0.22, (bbox.maxX - bbox.minX) * width);

    // Camera power-up shake during aura charge (0.04..0.58)
    ctx.save();
    if (progress > 0.04 && progress < 0.60) {
      const intensity = Math.sin(((progress - 0.04) / 0.56) * Math.PI) * 7;
      ctx.translate((Math.random() - 0.5) * intensity, (Math.random() - 0.5) * intensity);
    }

    // 1. Clean background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Phase A (0.00 - 0.58): Roaring Super Saiyan Golden Aura + SSJ2 Blue Lightning!
    if (progress < 0.60) {
      const charge = Math.min(1, progress / 0.25) * (progress > 0.52 ? (0.60 - progress) / 0.08 : 1);

      // Ambient golden glow bathing the room
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const roomGlow = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.55);
      roomGlow.addColorStop(0, `rgba(254, 240, 138, ${(charge * 0.42).toFixed(3)})`);
      roomGlow.addColorStop(0.45, `rgba(245, 158, 11, ${(charge * 0.24).toFixed(3)})`);
      roomGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = roomGlow;
      ctx.fillRect(0, 0, width, height);

      // Spiky blazing golden flame aura pillars rising behind you
      const baseY = Math.min(height + 20, bbox.maxY * height + 30);
      for (const fl of this.flames) {
        const pulse = 0.72 + 0.35 * Math.sin(progress * fl.speed + fl.phase);
        const fh = fl.h * pulse * (0.5 + charge * 0.65);
        const fx = fl.x + Math.sin(progress * fl.speed * 0.7 + fl.phase) * 10;

        const fg = ctx.createLinearGradient(fx, baseY, fx + fl.tilt, baseY - fh);
        fg.addColorStop(0, `rgba(245, 158, 11, ${(0.85 * charge).toFixed(3)})`);
        fg.addColorStop(0.55, `rgba(253, 224, 71, ${(0.65 * charge).toFixed(3)})`);
        fg.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(fx - fl.w * 0.6, baseY);
        ctx.quadraticCurveTo(fx - fl.w * 0.2, baseY - fh * 0.55, fx + fl.tilt, baseY - fh);
        ctx.quadraticCurveTo(fx + fl.w * 0.45, baseY - fh * 0.5, fx + fl.w * 0.6, baseY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Person silhouette with blazing golden rim glow
      ctx.save();
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 24 * charge;
      ctx.drawImage(this.personCanvas, 0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.32 * charge;
      ctx.drawImage(this.goldCanvas, 0, 0, width, height);
      ctx.restore();

      // Iconic SSJ2 crackling cyan-white bio-electricity bolts!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let b = 0; b < 5; b++) {
        const xA = cx + (Math.random() - 0.5) * bodyW * 1.3;
        const yA = (bbox.minY + Math.random() * (bbox.maxY - bbox.minY)) * height;
        const xB = xA + (Math.random() - 0.5) * bodyW * 0.85;
        const yB = yA + (Math.random() - 0.5) * height * 0.36;
        this._drawBolt(ctx, xA, yA, xB, yB, 34, `rgba(56, 189, 248, ${(charge * 0.9).toFixed(3)})`, 5);
        this._drawBolt(ctx, xA, yA, xB, yB, 22, `rgba(240, 249, 255, ${charge.toFixed(3)})`, 2);
      }
      ctx.restore();
    }

    // 3. Phase B (0.56 - 0.80): INSTANT TRANSMISSION (Shunkan Ido) ZIP VANISH!
    if (progress >= 0.54 && progress < 0.84) {
      const zt = (progress - 0.54) / 0.30;

      // Iconic rapid horizontal/vertical stretched speed-blur afterimages zipping out!
      if (zt < 0.42) {
        const snapT = zt / 0.42;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // Primary stretched silhouette snapping into thin cyan-gold flash line
        ctx.translate(cx, cy);
        ctx.scale(1 + snapT * 2.8, Math.max(0.06, 1 - snapT * 0.9));
        ctx.translate(-cx, -cy);
        ctx.globalAlpha = Math.max(0, 1 - snapT);
        ctx.drawImage(this.goldCanvas, 0, 0, width, height);
        ctx.restore();
      }

      // Dramatic expanding sonic shockwave ring where you stood
      const ringR = 16 + Math.pow(zt, 0.72) * Math.max(width, height) * 0.55;
      const ringAlpha = Math.max(0, 1 - zt);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(254, 240, 138, ${(ringAlpha * 0.88).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, ringAlpha * 16);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, ringR * 0.72, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(125, 211, 252, ${(ringAlpha * 0.75).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, ringAlpha * 7);
      ctx.stroke();

      // Blinding white-gold teleport impact star
      if (zt < 0.32) {
        const f = 1 - zt / 0.32;
        ctx.fillStyle = `rgba(255, 252, 232, ${(f * 0.58).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }

    // 4. Rising golden ki sparks lingering over the empty chair
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      if (progress < m.phase) continue;
      const age = Math.min(1, (progress - m.phase) / (1 - m.phase));
      const mx = m.x + m.vx * age;
      const my = m.y + m.vy * age;
      const alpha = Math.sin(age * Math.PI) * (progress > 0.75 ? (1 - progress) / 0.25 : 1);
      if (alpha <= 0.02) continue;
      ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r * (1 - age * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
  }
}
