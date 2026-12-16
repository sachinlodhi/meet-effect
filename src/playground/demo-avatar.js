// Procedural animated studio room + presenter avatar canvas.
// Lets users test every exit effect & clean-plate reveal instantly even without a webcam!

export class DemoAvatarSource {
  constructor(width = 960, height = 540) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d');

    this.maskCanvas = document.createElement('canvas');
    this.maskCanvas.width = 128;
    this.maskCanvas.height = 72;
    this.maskCtx = this.maskCanvas.getContext('2d', { willReadFrequently: true });

    this.hidePerson = false;
    this.running = false;
    this.rafId = 0;
    this.startMs = performance.now();
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.render((performance.now() - this.startMs) / 1000);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  // Returns synthetic 128x72 Uint8Array mask matching the drawn avatar (for crisp demo mode)
  getSyntheticMask() {
    const data = this.maskCtx.getImageData(0, 0, 128, 72).data;
    const out = new Uint8Array(128 * 72);
    for (let i = 0; i < out.length; i++) {
      out[i] = data[i * 4 + 3];
    }
    return out;
  }

  render(t) {
    const { ctx, width: w, height: h } = this;

    // 1. Cozy home-office studio background
    const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
    wallGrad.addColorStop(0, '#1e2433');
    wallGrad.addColorStop(0.65, '#161b26');
    wallGrad.addColorStop(1, '#10141d');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, h);

    // Warm studio rim light on back wall
    const lampGlow = ctx.createRadialGradient(w * 0.82, h * 0.25, 10, w * 0.82, h * 0.25, w * 0.36);
    lampGlow.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
    lampGlow.addColorStop(0.45, 'rgba(249, 115, 22, 0.12)');
    lampGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lampGlow;
    ctx.fillRect(0, 0, w, h);

    // Subtle cool cyan LED accent on left wall
    const coolGlow = ctx.createRadialGradient(w * 0.14, h * 0.32, 10, w * 0.14, h * 0.32, w * 0.34);
    coolGlow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    coolGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coolGlow;
    ctx.fillRect(0, 0, w, h);

    // Left floating bookshelf
    ctx.fillStyle = '#293042';
    ctx.fillRect(w * 0.05, h * 0.24, w * 0.21, 10);
    ctx.fillRect(w * 0.05, h * 0.44, w * 0.21, 10);
    // Books & tiny potted plant
    const bookColors = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#a855f7'];
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = bookColors[i];
      const bh = 38 + (i % 3) * 10;
      ctx.fillRect(w * 0.07 + i * 16, h * 0.24 - bh, 13, bh);
    }
    // Plant pot
    ctx.fillStyle = '#d97706';
    ctx.fillRect(w * 0.19, h * 0.24 - 28, 28, 28);
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(w * 0.19 + 14, h * 0.24 - 38, 20, 14, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Framed wall art on right
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.fillRect(w * 0.72, h * 0.14, w * 0.19, h * 0.32);
    ctx.strokeRect(w * 0.72, h * 0.14, w * 0.19, h * 0.32);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(w * 0.815, h * 0.26, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(w * 0.725, h * 0.455);
    ctx.lineTo(w * 0.79, h * 0.31);
    ctx.lineTo(w * 0.85, h * 0.39);
    ctx.lineTo(w * 0.88, h * 0.33);
    ctx.lineTo(w * 0.905, h * 0.455);
    ctx.closePath();
    ctx.fill();

    // Empty ergonomic office chair backrest (the star of the vanish reveal!)
    const chairX = w * 0.5;
    ctx.save();
    // Chair back cushion
    const chairGrad = ctx.createLinearGradient(chairX - 110, h * 0.36, chairX + 110, h);
    chairGrad.addColorStop(0, '#334155');
    chairGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = chairGrad;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(chairX - 108, h * 0.39, 216, h * 0.62, [44, 44, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // Chair headrest
    ctx.fillStyle = '#273449';
    ctx.beginPath();
    ctx.roundRect(chairX - 64, h * 0.24, 128, 66, 22);
    ctx.fill();
    ctx.stroke();

    // Chair mesh texture lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 2;
    for (let y = h * 0.44; y < h; y += 16) {
      ctx.beginPath();
      ctx.moveTo(chairX - 92, y);
      ctx.lineTo(chairX + 92, y);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Foreground animated presenter (unless stepping aside for clean plate!)
    this.maskCtx.clearRect(0, 0, 128, 72);
    if (this.hidePerson) return;

    const swayX = Math.sin(t * 1.1) * 8;
    const bobY = Math.sin(t * 2.2) * 3.5;

    const drawPerson = (targetCtx, sx, sy, isMask) => {
      targetCtx.save();
      targetCtx.scale(sx, sy);
      const px = w * 0.5 + swayX;
      const py = h * 0.36 + bobY;

      // Hoodie / jacket torso & shoulders
      if (isMask) {
        targetCtx.fillStyle = '#ffffff';
      } else {
        const hoodie = targetCtx.createLinearGradient(px, py + 70, px, h + 10);
        hoodie.addColorStop(0, '#4f46e5');
        hoodie.addColorStop(0.55, '#3730a3');
        hoodie.addColorStop(1, '#1e1b4b');
        targetCtx.fillStyle = hoodie;
      }
      targetCtx.beginPath();
      targetCtx.moveTo(px - 175, h + 8);
      targetCtx.quadraticCurveTo(px - 165, py + 118, px - 68, py + 92);
      targetCtx.lineTo(px + 68, py + 92);
      targetCtx.quadraticCurveTo(px + 165, py + 118, px + 175, h + 8);
      targetCtx.closePath();
      targetCtx.fill();

      // Hoodie drawstrings & collar accent
      if (!isMask) {
        targetCtx.fillStyle = '#312e81';
        targetCtx.beginPath();
        targetCtx.ellipse(px, py + 98, 58, 22, 0, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.strokeStyle = '#e0e7ff';
        targetCtx.lineWidth = 4;
        targetCtx.lineCap = 'round';
        targetCtx.beginPath();
        targetCtx.moveTo(px - 18, py + 110);
        targetCtx.lineTo(px - 22, py + 190);
        targetCtx.moveTo(px + 18, py + 110);
        targetCtx.lineTo(px + 22, py + 185);
        targetCtx.stroke();
      }

      // Neck
      targetCtx.fillStyle = isMask ? '#ffffff' : '#d89b72';
      targetCtx.fillRect(px - 26, py + 50, 52, 54);

      // Head
      if (isMask) {
        targetCtx.fillStyle = '#ffffff';
      } else {
        const skin = targetCtx.createRadialGradient(px - 14, py - 14, 12, px, py, 88);
        skin.addColorStop(0, '#f3c19d');
        skin.addColorStop(1, '#cc895d');
        targetCtx.fillStyle = skin;
      }
      targetCtx.beginPath();
      targetCtx.ellipse(px, py, 68, 82, 0, 0, Math.PI * 2);
      targetCtx.fill();

      // Ears
      targetCtx.beginPath();
      targetCtx.ellipse(px - 67, py + 4, 12, 22, 0, 0, Math.PI * 2);
      targetCtx.ellipse(px + 67, py + 4, 12, 22, 0, 0, Math.PI * 2);
      targetCtx.fill();

      // Stylized dark hair
      targetCtx.fillStyle = isMask ? '#ffffff' : '#18181b';
      targetCtx.beginPath();
      targetCtx.ellipse(px, py - 34, 72, 58, 0, Math.PI, Math.PI * 2);
      targetCtx.quadraticCurveTo(px + 72, py - 18, px + 56, py - 24);
      targetCtx.quadraticCurveTo(px, py - 56, px - 58, py - 20);
      targetCtx.quadraticCurveTo(px - 74, py - 20, px - 72, py - 34);
      targetCtx.fill();

      // Headphones (classic remote call look!)
      targetCtx.strokeStyle = isMask ? '#ffffff' : '#0f172a';
      targetCtx.lineWidth = 11;
      targetCtx.beginPath();
      targetCtx.arc(px, py - 8, 76, Math.PI * 1.06, Math.PI * 1.94);
      targetCtx.stroke();

      targetCtx.fillStyle = isMask ? '#ffffff' : '#38bdf8';
      targetCtx.beginPath();
      targetCtx.roundRect(px - 84, py - 22, 22, 52, 10);
      targetCtx.roundRect(px + 62, py - 22, 22, 52, 10);
      targetCtx.fill();

      if (!isMask) {
        // Eyes (with natural periodic blink)
        const blink = (t % 4.2) > 4.05 ? 0.15 : 1;
        targetCtx.fillStyle = '#0f172a';
        targetCtx.beginPath();
        targetCtx.ellipse(px - 24, py - 4, 7, 8 * blink, 0, 0, Math.PI * 2);
        targetCtx.ellipse(px + 24, py - 4, 7, 8 * blink, 0, 0, Math.PI * 2);
        targetCtx.fill();

        if (blink > 0.5) {
          targetCtx.fillStyle = '#ffffff';
          targetCtx.beginPath();
          targetCtx.arc(px - 22, py - 7, 2.2, 0, Math.PI * 2);
          targetCtx.arc(px + 26, py - 7, 2.2, 0, Math.PI * 2);
          targetCtx.fill();
        }

        // Eyebrows
        targetCtx.strokeStyle = '#18181b';
        targetCtx.lineWidth = 4.5;
        targetCtx.lineCap = 'round';
        targetCtx.beginPath();
        targetCtx.moveTo(px - 38, py - 22);
        targetCtx.quadraticCurveTo(px - 24, py - 27, px - 12, py - 21);
        targetCtx.moveTo(px + 12, py - 21);
        targetCtx.quadraticCurveTo(px + 24, py - 27, px + 38, py - 22);
        targetCtx.stroke();

        // Friendly smirk
        targetCtx.strokeStyle = '#7c2d12';
        targetCtx.lineWidth = 4;
        targetCtx.beginPath();
        targetCtx.arc(px, py + 24, 20, 0.18 * Math.PI, 0.82 * Math.PI);
        targetCtx.stroke();
      }

      // Raised snapping hand on the right side (gentle hover)
      const hx = px + 148 + Math.sin(t * 2.4) * 6;
      const hy = py + 45 + Math.cos(t * 2.1) * 5;
      targetCtx.fillStyle = isMask ? '#ffffff' : '#eab38d';
      targetCtx.beginPath();
      targetCtx.roundRect(hx - 20, hy - 18, 40, 48, 16);
      targetCtx.fill();
      // Extended thumb & middle finger poised to snap
      targetCtx.beginPath();
      targetCtx.roundRect(hx - 28, hy - 28, 16, 30, 8);
      targetCtx.roundRect(hx - 4, hy - 44, 14, 34, 7);
      targetCtx.roundRect(hx + 10, hy - 34, 13, 28, 6);
      targetCtx.fill();

      targetCtx.restore();
    };

    drawPerson(ctx, 1, 1, false);
    drawPerson(this.maskCtx, 128 / w, 72 / h, true);
  }
}
