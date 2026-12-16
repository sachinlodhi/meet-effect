// Effect 8: Star Trek Transporter ("Beam Me Up")
// Shimmering vertical golden-cyan light columns rise around your silhouette as hundreds of
// twinkling transporter sparkles dissolve your body upward until only your empty chair remains!

export class BeamEffect {
  constructor() {
    this.id = 'beam';
    this.sparkles = [];
    this.goldSilhouette = document.createElement('canvas');
    this.goldCtx = this.goldSilhouette.getContext('2d');
  }

  init({ width, height, personCanvas, bgCanvas, bbox, qualityScale = 1 }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    // Prebuild shimmering golden-cyan silhouette overlay
    this.goldSilhouette.width = width;
    this.goldSilhouette.height = height;
    const gctx = this.goldCtx;
    gctx.clearRect(0, 0, width, height);
    gctx.drawImage(personCanvas, 0, 0, width, height);
    gctx.globalCompositeOperation = 'source-in';
    const grad = gctx.createLinearGradient(0, bbox.minY * height, 0, bbox.maxY * height);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.5, '#fde68a');
    grad.addColorStop(1, '#38bdf8');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, width, height);
    gctx.globalCompositeOperation = 'source-over';

    // Sample sparkling stardust motes strictly inside the person's actual silhouette pixels!
    const pCtx = personCanvas.getContext('2d', { willReadFrequently: true });
    const img = pCtx.getImageData(0, 0, width, height).data;
    this.sparkles = [];
    const targetCount = Math.round(460 * Math.max(0.45, qualityScale));
    const minX = Math.floor(bbox.minX * width);
    const maxX = Math.ceil(bbox.maxX * width);
    const minY = Math.floor(bbox.minY * height);
    const maxY = Math.ceil(bbox.maxY * height);

    let attempts = 0;
    while (this.sparkles.length < targetCount && attempts < targetCount * 8) {
      attempts++;
      const x = minX + Math.floor(Math.random() * Math.max(1, maxX - minX));
      const y = minY + Math.floor(Math.random() * Math.max(1, maxY - minY));
      if (x < 0 || x >= width || y < 0 || y >= height) continue;
      if (img[(y * width + x) * 4 + 3] < 90) continue;

      this.sparkles.push({
        x,
        y,
        phase: Math.random() * Math.PI * 2,
        freq: 14 + Math.random() * 20,
        riseSpeed: 28 + Math.random() * 95,
        size: 2.2 + Math.random() * 4.5,
        isCyan: Math.random() > 0.62,
      });
    }
  }

  render(ctx, progress) {
    const { width, height, bbox } = this;
    const cx = bbox.cx * width;
    const bodyW = Math.max(width * 0.22, (bbox.maxX - bbox.minX) * width);

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // Envelope for transporter energy column (builds 0..0.25, holds 0.25..0.72, fades 0.72..0.96)
    let beamEnv = 0;
    if (progress < 0.22) beamEnv = progress / 0.22;
    else if (progress < 0.72) beamEnv = 1;
    else beamEnv = Math.max(0, 1 - (progress - 0.72) / 0.24);

    // 2. Soft vertical transporter containment column behind silhouette
    if (beamEnv > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const colW = bodyW * 0.65;
      const colGrad = ctx.createLinearGradient(cx - colW, 0, cx + colW, 0);
      colGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      colGrad.addColorStop(0.28, `rgba(56, 189, 248, ${(beamEnv * 0.16).toFixed(3)})`);
      colGrad.addColorStop(0.5, `rgba(254, 243, 199, ${(beamEnv * 0.30).toFixed(3)})`);
      colGrad.addColorStop(0.72, `rgba(56, 189, 248, ${(beamEnv * 0.16).toFixed(3)})`);
      colGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = colGrad;
      ctx.fillRect(cx - colW, 0, colW * 2, height);

      // Ethereal volumetric vertical shimmer shafts (soft blurred light beams)
      for (let i = 0; i < 6; i++) {
        const bx = cx + ((i / 5) - 0.5) * bodyW * 0.9;
        const flicker = 0.4 + 0.6 * Math.sin(progress * 22 + i * 1.9);
        const sw = 18;
        const sg = ctx.createLinearGradient(bx - sw, 0, bx + sw, 0);
        sg.addColorStop(0, 'rgba(255, 248, 220, 0)');
        sg.addColorStop(0.5, `rgba(255, 248, 220, ${(beamEnv * flicker * 0.14).toFixed(3)})`);
        sg.addColorStop(1, 'rgba(255, 248, 220, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(bx - sw, 0, sw * 2, height);
      }

      // Cinema-grade glowing horizontal transporter dematerialization scan wave!
      const scanY = (bbox.maxY - ((progress * 1.35) % 1) * (bbox.maxY - bbox.minY)) * height;
      const scanGrad = ctx.createLinearGradient(0, scanY - 26, 0, scanY + 26);
      scanGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      scanGrad.addColorStop(0.5, `rgba(224, 242, 254, ${(beamEnv * 0.55).toFixed(3)})`);
      scanGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = scanGrad;
      ctx.fillRect(cx - colW, scanY - 26, colW * 2, 52);
      ctx.restore();
    }

    // 3. Dematerializing person silhouette (shimmers & smoothly dissolves into light 0.15..0.76)
    if (progress < 0.78) {
      const fadeT = Math.max(0, Math.min(1, (progress - 0.16) / 0.58));
      const flicker = 0.88 + 0.12 * Math.sin(progress * 44);
      const personAlpha = Math.max(0, (1 - Math.pow(fadeT, 1.35)) * flicker);

      if (personAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = personAlpha;
        ctx.drawImage(this.personCanvas, 0, 0, width, height);
        ctx.restore();
      }

      // Bright golden-cyan shimmer scan over silhouette peaks in the middle of dematerialization
      const glowAlpha = Math.sin(Math.min(1, progress / 0.78) * Math.PI) * 0.72;
      if (glowAlpha > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = glowAlpha;
        ctx.drawImage(this.goldSilhouette, 0, 0, width, height);
        ctx.restore();
      }
    }

    // 4. Twinkling transporter stardust sparkles (classic horizontal glints + rising golden motes!)
    if (beamEnv > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const riseT = Math.max(0, progress - 0.12);

      for (const s of this.sparkles) {
        const twinkle = Math.pow(0.5 + 0.5 * Math.sin(progress * s.freq + s.phase), 2.2);
        const alpha = beamEnv * (0.25 + twinkle * 0.75);
        if (alpha <= 0.04) continue;

        const sx = s.x + Math.sin(progress * 9 + s.phase) * 3;
        const sy = s.y - riseT * s.riseSpeed;
        const sz = s.size * (0.65 + twinkle * 0.85);

        ctx.fillStyle = s.isCyan
          ? `rgba(186, 230, 253, ${alpha.toFixed(3)})`
          : `rgba(254, 240, 138, ${alpha.toFixed(3)})`;

        // Crisp 4-point classic transporter star glint
        ctx.fillRect(sx - sz * 1.5, sy - 0.9, sz * 3.0, 1.8);
        ctx.fillRect(sx - 0.9, sy - sz * 1.1, 1.8, sz * 2.2);
        ctx.beginPath();
        ctx.arc(sx, sy, sz * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
