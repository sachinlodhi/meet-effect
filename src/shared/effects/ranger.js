// Effect 2: Power Rangers Morph / Zordon Teleport Beam
// Crackling electric energy wraps your silhouette, transforms your body into blazing color light,
// stretches vertically into a sky-piercing plasma beam, flashes, and vanishes!

import { RANGER_COLORS } from '../constants.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export class RangerEffect {
  constructor() {
    this.id = 'ranger';
    this.tintCanvas = document.createElement('canvas');
    this.tintCtx = this.tintCanvas.getContext('2d');
    this.sparks = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox, config }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    const palette = RANGER_COLORS.find((c) => c.id === config.rangerColor) || RANGER_COLORS[0];
    this.palette = palette;
    this.rgb = hexToRgb(palette.primary);

    // Prebuild glowing Ranger-colored silhouette cutout for ultra-fast compositing
    this.tintCanvas.width = width;
    this.tintCanvas.height = height;
    const tctx = this.tintCtx;
    tctx.clearRect(0, 0, width, height);
    tctx.drawImage(personCanvas, 0, 0, width, height);
    tctx.globalCompositeOperation = 'source-in';
    const grad = tctx.createLinearGradient(0, bbox.minY * height, 0, bbox.maxY * height);
    grad.addColorStop(0, palette.core);
    grad.addColorStop(0.35, palette.glow);
    grad.addColorStop(1, palette.primary);
    tctx.fillStyle = grad;
    tctx.fillRect(0, 0, width, height);
    tctx.globalCompositeOperation = 'source-over';

    // Pre-generate rising plasma sparks
    this.sparks = [];
    const cx = bbox.cx * width;
    const spreadW = Math.max(width * 0.14, (bbox.maxX - bbox.minX) * width * 0.55);
    for (let i = 0; i < 85; i++) {
      this.sparks.push({
        x: cx + (Math.random() - 0.5) * spreadW,
        y: (bbox.minY + Math.random() * (bbox.maxY - bbox.minY)) * height,
        vx: (Math.random() - 0.5) * 90,
        vy: -(160 + Math.random() * 420),
        size: 2.5 + Math.random() * 5.5,
        start: 0.15 + Math.random() * 0.55,
        life: 0.25 + Math.random() * 0.35,
      });
    }
  }

  _drawLightning(ctx, x1, y1, x2, y2, jitter, color, lineWidth) {
    const segs = 7;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < segs; i++) {
      const f = i / segs;
      const px = x1 + (x2 - x1) * f + (Math.random() - 0.5) * jitter;
      const py = y1 + (y2 - y1) * f + (Math.random() - 0.5) * jitter * 0.5;
      ctx.lineTo(px, py);
    }
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  render(ctx, progress) {
    const { width, height, bbox, palette, rgb } = this;
    const cx = bbox.cx * width;
    const cy = bbox.cy * height;
    const bodyW = Math.max(width * 0.18, (bbox.maxX - bbox.minX) * width);

    // 1. Clean background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Phase A (0.00 - 0.52): Silhouette charges up, turns to energy, stretches vertically into beam!
    if (progress < 0.56) {
      const morphT = Math.max(0, Math.min(1, (progress - 0.16) / 0.38));
      const stretchY = 1 + Math.pow(morphT, 2.2) * 3.8;
      const squashX = Math.max(0.08, 1 - Math.pow(morphT, 1.8) * 0.88);
      const liftY = -Math.pow(morphT, 2.5) * height * 0.38;

      ctx.save();
      ctx.translate(cx, cy + liftY);
      ctx.scale(squashX, stretchY);
      ctx.translate(-cx, -cy);

      // Original person fades into pure energy
      const personAlpha = Math.max(0, 1 - morphT * 1.45);
      if (personAlpha > 0.01) {
        ctx.globalAlpha = personAlpha;
        ctx.drawImage(this.personCanvas, 0, 0, width, height);
      }

      // Blazing Ranger energy silhouette takes over
      const energyAlpha = Math.min(1, progress / 0.25) * (1 - Math.max(0, (progress - 0.44) / 0.12));
      if (energyAlpha > 0.01) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = energyAlpha;
        ctx.shadowColor = palette.primary;
        ctx.shadowBlur = 28;
        ctx.drawImage(this.tintCanvas, 0, 0, width, height);
      }
      ctx.restore();
    }

    // 3. Phase B (0.08 - 0.42): Crackling lightning arcs & horizontal morph energy rings
    if (progress > 0.06 && progress < 0.48) {
      const elecT = Math.sin(((progress - 0.06) / 0.42) * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const yA = (bbox.minY + Math.random() * (bbox.maxY - bbox.minY)) * height;
        const yB = yA + (Math.random() - 0.5) * height * 0.28;
        const xA = cx + (Math.random() - 0.5) * bodyW * 0.9;
        const xB = cx + (Math.random() - 0.5) * bodyW * 0.9;
        this._drawLightning(ctx, xA, yA, xB, yB, 34, palette.primary, 5 * elecT);
        this._drawLightning(ctx, xA, yA, xB, yB, 22, palette.core, 2 * elecT);
      }

      // Expanding vertical-scan energy rings around torso
      for (let r = 0; r < 2; r++) {
        const ringPhase = ((progress * 4.5 + r * 0.5) % 1);
        const ry = bbox.maxY * height - ringPhase * (bbox.maxY - bbox.minY) * height;
        ctx.beginPath();
        ctx.ellipse(cx, ry, bodyW * 0.45 * (1 - ringPhase * 0.35), 14, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(elecT * 0.85).toFixed(3)})`;
        ctx.lineWidth = 4;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Phase C (0.36 - 0.86): Iconic Power Rangers Vertical Teleport Beam!
    if (progress > 0.34 && progress < 0.88) {
      let beamWidthScale = 0;
      let beamAlpha = 1;
      if (progress < 0.48) {
        // Rapid blast open
        beamWidthScale = (progress - 0.34) / 0.14;
      } else if (progress < 0.70) {
        // Full pulsing plasma pillar
        beamWidthScale = 1 + Math.sin(progress * 55) * 0.14;
      } else {
        // Violent laser snap-shut!
        const shut = (progress - 0.70) / 0.18;
        beamWidthScale = Math.max(0.02, Math.pow(1 - shut, 2.2));
        beamAlpha = Math.max(0, 1 - shut * 0.85);
      }

      const maxBeamW = Math.max(width * 0.20, bodyW * 0.65) * beamWidthScale;
      const beamBottom = Math.min(height, bbox.maxY * height + 20);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Outer radiant aura
      const outerGrad = ctx.createLinearGradient(cx - maxBeamW * 1.4, 0, cx + maxBeamW * 1.4, 0);
      outerGrad.addColorStop(0, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
      outerGrad.addColorStop(0.25, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(0.45 * beamAlpha).toFixed(3)})`);
      outerGrad.addColorStop(0.5, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(0.95 * beamAlpha).toFixed(3)})`);
      outerGrad.addColorStop(0.75, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(0.45 * beamAlpha).toFixed(3)})`);
      outerGrad.addColorStop(1, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0)`);
      ctx.fillStyle = outerGrad;
      ctx.fillRect(cx - maxBeamW * 1.4, 0, maxBeamW * 2.8, beamBottom);

      // Blazing white-hot core
      const coreW = maxBeamW * 0.42;
      const coreGrad = ctx.createLinearGradient(cx - coreW, 0, cx + coreW, 0);
      coreGrad.addColorStop(0, 'rgba(255,255,255,0)');
      coreGrad.addColorStop(0.5, `rgba(255,255,255,${(0.98 * beamAlpha).toFixed(3)})`);
      coreGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = coreGrad;
      ctx.fillRect(cx - coreW, 0, coreW * 2, beamBottom);

      // High-energy lightning helix inside the beam
      if (progress < 0.76) {
        for (let b = 0; b < 3; b++) {
          this._drawLightning(
            ctx,
            cx + (Math.random() - 0.5) * maxBeamW * 0.5,
            beamBottom,
            cx + (Math.random() - 0.5) * maxBeamW * 0.5,
            0,
            maxBeamW * 0.55,
            palette.core,
            3
          );
        }
      }

      // Base impact flare ring on chair/desk
      const flareGrad = ctx.createRadialGradient(cx, beamBottom - 16, 4, cx, beamBottom - 16, maxBeamW * 1.6);
      flareGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.85 * beamAlpha).toFixed(3)})`);
      flareGrad.addColorStop(0.45, `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(0.55 * beamAlpha).toFixed(3)})`);
      flareGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = flareGrad;
      ctx.fillRect(cx - maxBeamW * 1.7, beamBottom - maxBeamW * 1.2, maxBeamW * 3.4, maxBeamW * 1.5);

      ctx.restore();
    }

    // 5. Blazing Ranger screen flash right as the beam peaks (t = 0.40 - 0.62)
    if (progress > 0.38 && progress < 0.64) {
      const f = Math.sin(((progress - 0.38) / 0.26) * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${(f * 0.32).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = `rgba(255, 255, 255, ${(f * 0.26).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 6. Rising plasma sparks (lingering onto empty chair at the end!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      if (progress < s.start) continue;
      const age = (progress - s.start) / s.life;
      if (age >= 1) continue;
      const x = s.x + s.vx * age;
      const y = s.y + s.vy * age;
      const alpha = (1 - age) * 0.95;
      ctx.fillStyle = age < 0.4 ? `rgba(255,255,255,${alpha.toFixed(3)})` : `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, s.size * (1 - age * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
