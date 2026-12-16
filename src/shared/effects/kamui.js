// Anime Effect: Kamui Spacetime Vortex (Obito / Kakashi Mangekyo Sharingan)
// Spinning crimson Mangekyo glint locks on -> concentric rings of your silhouette warp into a
// tight clockwise Kamui spacetime swirl until you vanish cleanly into the focal point!

export class KamuiEffect {
  constructor() {
    this.id = 'kamui';
    this.ringCanvases = [];
    this.rings = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    // Kamui focal point locks near the right eye / upper chest!
    this.fx = (bbox.cx + (bbox.maxX - bbox.minX) * 0.08) * width;
    this.fy = (bbox.minY + (bbox.maxY - bbox.minY) * 0.28) * height;
    this.maxR = Math.hypot(
      Math.max(this.fx, width - this.fx),
      Math.max(this.fy, height - this.fy)
    );

    // Pre-slice concentric annular rings around the Kamui focal point for silky 60fps real-pixel twist!
    // (Outer rings twist slightly less & pull later; inner rings spiral violently inward first!)
    const ringCount = 16;
    this.rings = [];
    for (let i = 0; i < ringCount; i++) {
      const rIn = (i / ringCount) * this.maxR * 0.85;
      const rOut = ((i + 1) / ringCount) * this.maxR * 0.85 + 2;
      this.rings.push({
        idx: i,
        frac: i / (ringCount - 1),
        rIn,
        rOut,
      });
    }
  }

  _drawMangekyoGlint(ctx, cx, cy, r, rot, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;

    // Crimson glowing iris
    const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
    grad.addColorStop(0, '#09090b');
    grad.addColorStop(0.28, '#dc2626');
    grad.addColorStop(0.75, '#991b1b');
    grad.addColorStop(1, '#18181b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Outer razor crimson aura
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 18;
    ctx.stroke();

    // 3 curved Kamui pinwheel shuriken blades
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#09090b';
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.16);
      ctx.quadraticCurveTo(r * 0.62, -r * 0.45, r * 0.88, 0);
      ctx.quadraticCurveTo(r * 0.42, r * 0.08, r * 0.18, r * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Glowing red center pupil ring
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  render(ctx, progress) {
    const { width, height, fx, fy } = this;

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Concentric Kamui spacetime spiral distortion (0.06..0.86)
    if (progress < 0.88) {
      const warpT = Math.max(0, Math.min(1, (progress - 0.06) / 0.78));

      // Draw rings from outer -> inner so the tightening vortex overlaps cleanly
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        // Inner rings accelerate & collapse sooner than outer rings (signature Kamui swirl!)
        const localT = Math.max(0, Math.min(1, warpT * (1.42 - rg.frac * 0.45)));
        if (localT >= 0.995) continue;

        const scale = Math.max(0.015, 1 - Math.pow(localT, 1.55));
        const rot = Math.pow(localT, 1.35) * (5.6 - rg.frac * 2.4);
        const alpha = localT < 0.72 ? 1 : Math.max(0, (1 - localT) / 0.28);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(fx, fy);
        ctx.rotate(rot);
        ctx.scale(scale, scale);

        // Clip to this concentric ring band
        ctx.beginPath();
        ctx.arc(0, 0, rg.rOut, 0, Math.PI * 2);
        if (rg.rIn > 1) {
          ctx.arc(0, 0, rg.rIn, 0, Math.PI * 2, true);
        }
        ctx.clip('evenodd');

        ctx.translate(-fx, -fy);
        ctx.drawImage(this.personCanvas, 0, 0, width, height);
        ctx.restore();
      }

      // Subtle swirling air/spacetime vortex lines spiraling into the Kamui focal point
      if (warpT > 0.04 && warpT < 0.94) {
        const lineAlpha = Math.sin(warpT * Math.PI) * 0.52;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(warpT * 8.5);
        for (let a = 0; a < 7; a++) {
          const baseA = (a / 7) * Math.PI * 2;
          ctx.beginPath();
          for (let s = 0; s <= 18; s++) {
            const f = s / 18;
            const rad = (1 - f) * (1 - warpT * 0.55) * Math.min(width, height) * 0.44;
            const ang = baseA + f * 3.1;
            const x = Math.cos(ang) * rad;
            const y = Math.sin(ang) * rad;
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = a % 2 === 0
            ? `rgba(239, 68, 68, ${(lineAlpha * 0.72).toFixed(3)})`
            : `rgba(226, 232, 240, ${(lineAlpha * 0.58).toFixed(3)})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 3. Signature Mangekyo Sharingan flash right at focal point (0.00..0.34)
    if (progress < 0.36) {
      const mt = progress / 0.36;
      const alpha = mt < 0.25 ? mt / 0.25 : Math.max(0, 1 - (mt - 0.25) / 0.75);
      const r = Math.min(width, height) * (0.075 + Math.sin(mt * Math.PI) * 0.045);
      this._drawMangekyoGlint(ctx, fx, fy, r, progress * 7.5, alpha * 0.92);
    }

    // 4. Final focal point dimensional pinch flash (0.76..0.94)
    if (progress > 0.75 && progress < 0.96) {
      const pt = (progress - 0.75) / 0.21;
      const f = Math.sin(pt * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pr = 14 + f * 58;
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, pr);
      g.addColorStop(0, `rgba(255, 255, 255, ${(f * 0.95).toFixed(3)})`);
      g.addColorStop(0.4, `rgba(239, 68, 68, ${(f * 0.72).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
