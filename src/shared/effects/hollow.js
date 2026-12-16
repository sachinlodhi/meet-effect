// Anime Effect: Jujutsu Kaisen — Hollow Purple (Gojo Satoru "Murasaki")
// Cursed Technique Lapse: Blue + Reversal: Red collide violently at center -> blazing Hollow Purple
// singularity with black-violet cursed lightning erases your silhouette -> empty chair!

export class HollowEffect {
  constructor() {
    this.id = 'hollow';
    this.embers = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    this.cx = bbox.cx * width;
    this.cy = Math.min(height * 0.56, Math.max(height * 0.40, bbox.cy * height));

    this.embers = [];
    for (let i = 0; i < 95; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 340;
      this.embers.push({
        a,
        spd,
        size: 2.2 + Math.random() * 5.2,
        delay: 0.42 + Math.random() * 0.14,
        life: 0.34 + Math.random() * 0.24,
        isBlackFlash: Math.random() > 0.72,
      });
    }
  }

  _drawOrb(ctx, x, y, r, inner, mid, outer) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.2);
    g.addColorStop(0, inner);
    g.addColorStop(0.32, mid);
    g.addColorStop(0.68, outer);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Hot glowing sphere core
    ctx.fillStyle = inner;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCursedLightning(ctx, x1, y1, x2, y2, color, lw) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < 7; i++) {
      const f = i / 7;
      ctx.lineTo(
        x1 + (x2 - x1) * f + (Math.random() - 0.5) * 44,
        y1 + (y2 - y1) * f + (Math.random() - 0.5) * 44
      );
    }
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  render(ctx, progress) {
    const { width, height, cx, cy } = this;

    // Dramatic screen tremor right as Hollow Purple detonates!
    ctx.save();
    if (progress > 0.40 && progress < 0.70) {
      const shake = Math.sin(((progress - 0.40) / 0.30) * Math.PI) * 11;
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // 1. Clean background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Person remains until Hollow Purple consumes them at t = 0.46..0.60
    if (progress < 0.60) {
      const pAlpha = progress < 0.44 ? 1 : Math.max(0, 1 - (progress - 0.44) / 0.16);
      ctx.save();
      ctx.globalAlpha = pAlpha;
      ctx.drawImage(this.personCanvas, 0, 0, width, height);
      ctx.restore();
    }

    // 3. Phase A (0.00 - 0.42): Lapse Blue (Left) & Reversal Red (Right) orbit and converge!
    if (progress < 0.43) {
      const t = progress / 0.42;
      const ease = t * t * (3 - 2 * t);
      const sep = width * 0.25 * (1 - ease);
      const orbitAng = t * 1.45;
      const bx = cx - Math.cos(orbitAng) * sep;
      const by = cy - Math.sin(orbitAng) * sep * 0.45;
      const rx = cx + Math.cos(orbitAng) * sep;
      const ry = cy + Math.sin(orbitAng) * sep * 0.45;
      const r = 18 + Math.sin(t * Math.PI * 0.85) * 26;

      this._drawOrb(ctx, bx, by, r, '#e0f2fe', 'rgba(56, 189, 248, 0.92)', 'rgba(37, 99, 235, 0.42)');
      this._drawOrb(ctx, rx, ry, r, '#ffe4e6', 'rgba(244, 63, 94, 0.92)', 'rgba(185, 28, 28, 0.42)');

      // Crackling attraction arc bridging Blue & Red as they near collision
      if (t > 0.35) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        this._drawCursedLightning(ctx, bx, by, rx, ry, 'rgba(192, 132, 252, 0.85)', 4);
        this._drawCursedLightning(ctx, bx, by, rx, ry, '#ffffff', 1.8);
        ctx.restore();
      }
    }

    // 4. Phase B (0.41 - 0.84): HOLLOW PURPLE (MURASAKI) ERUPTION!
    if (progress >= 0.40 && progress < 0.86) {
      const ht = (progress - 0.40) / 0.46;
      let orbScale = 0;
      if (ht < 0.25) orbScale = 1 - Math.pow(1 - ht / 0.25, 3);
      else if (ht < 0.62) orbScale = 1 + Math.sin(ht * 45) * 0.08;
      else orbScale = Math.max(0, Math.pow(1 - (ht - 0.62) / 0.38, 2));

      const maxOrbR = Math.min(width, height) * 0.34 * orbScale;

      // Violet ambient aura flooding the frame
      if (orbScale > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const wash = ctx.createRadialGradient(cx, cy, maxOrbR * 0.1, cx, cy, Math.max(width, height) * 0.72);
        wash.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * orbScale).toFixed(3)})`);
        wash.addColorStop(0.24, `rgba(216, 180, 254, ${(0.90 * orbScale).toFixed(3)})`);
        wash.addColorStop(0.46, `rgba(147, 51, 234, ${(0.72 * orbScale).toFixed(3)})`);
        wash.addColorStop(0.75, `rgba(88, 28, 135, ${(0.28 * orbScale).toFixed(3)})`);
        wash.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, width, height);

        // Crisp glowing Hollow Purple sphere core
        const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxOrbR);
        core.addColorStop(0, '#ffffff');
        core.addColorStop(0.42, '#e879f9');
        core.addColorStop(0.78, '#7e22ce');
        core.addColorStop(1, 'rgba(88, 28, 135, 0)');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(cx, cy, maxOrbR, 0, Math.PI * 2);
        ctx.fill();

        // Expanding cursed shockwave rings
        const ringR = maxOrbR * 0.5 + ht * Math.max(width, height) * 0.68;
        const ringAlpha = Math.max(0, 1 - ht * 1.15);
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(232, 121, 249, ${(ringAlpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = Math.max(2, ringAlpha * 14);
        ctx.stroke();

        // JJK-style black-and-violet jagged cursed lightning bolts radiating outward!
        if (ht < 0.75) {
          for (let k = 0; k < 7; k++) {
            const ang = (k / 7) * Math.PI * 2 + progress * 5;
            const len = maxOrbR * (1.2 + Math.random() * 0.9);
            const ex = cx + Math.cos(ang) * len;
            const ey = cy + Math.sin(ang) * len;
            this._drawCursedLightning(ctx, cx, cy, ex, ey, '#090214', 8 * orbScale);
            this._drawCursedLightning(ctx, cx, cy, ex, ey, '#c084fc', 4.5 * orbScale);
            this._drawCursedLightning(ctx, cx, cy, ex, ey, '#ffffff', 1.8 * orbScale);
          }
        }
        ctx.restore();
      }

      // Dramatic manga white-violet impact flash on collision frame (0.41..0.52)
      if (ht < 0.22) {
        const f = Math.sin((ht / 0.22) * Math.PI);
        ctx.fillStyle = `rgba(243, 232, 255, ${(f * 0.65).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    // 5. Dissipating violet cursed embers & black-flash sparks over empty chair
    for (const e of this.embers) {
      if (progress < e.delay) continue;
      const age = (progress - e.delay) / e.life;
      if (age >= 1) continue;
      const dist = e.spd * Math.pow(age, 0.72);
      const px = cx + Math.cos(e.a) * dist;
      const py = cy + Math.sin(e.a) * dist;
      const alpha = (1 - age) * 0.95;

      ctx.save();
      if (e.isBlackFlash) {
        ctx.fillStyle = `rgba(15, 5, 28, ${alpha.toFixed(3)})`;
        ctx.strokeStyle = `rgba(216, 180, 254, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, e.size * (1 - age * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(192, 132, 252, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, e.size * (1 - age * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
