// Effect 10: Black Hole Singularity
// An interstellar gravitational singularity with a blazing accretion disk opens at center,
// spaghettifies & spirals your silhouette into the event horizon, and pops out with a Hawking flash!

export class BlackHoleEffect {
  constructor() {
    this.id = 'blackhole';
    this.strips = [];
    this.orbitSparks = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox, qualityScale = 1 }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    this.cx = bbox.cx * width;
    this.cy = Math.min(height * 0.55, Math.max(height * 0.42, bbox.cy * height));

    // Pre-sample colorful body chunks that spiral & spaghettify into the event horizon!
    const pCtx = personCanvas.getContext('2d', { willReadFrequently: true });
    const img = pCtx.getImageData(0, 0, width, height).data;
    const stepDiv = qualityScale >= 0.85 ? 82 : qualityScale >= 0.55 ? 60 : 48;
    const step = Math.max(8, Math.round(width / stepDiv));
    this.chunks = [];

    for (let y = Math.floor(bbox.minY * height); y < Math.ceil(bbox.maxY * height); y += step) {
      for (let x = Math.floor(bbox.minX * width); x < Math.ceil(bbox.maxX * width); x += step) {
        if (x < 0 || x >= width || y < 0 || y >= height) continue;
        const idx = (y * width + x) * 4;
        if (img[idx + 3] < 80) continue;
        const dx = x - this.cx;
        const dy = y - this.cy;
        const dist = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        this.chunks.push({
          r0: dist,
          a0: ang,
          r: img[idx],
          g: img[idx + 1],
          b: img[idx + 2],
          size: step * 1.08,
          delay: (dist / Math.max(width, height)) * 0.28,
        });
      }
    }

    // Accretion disk orbiting plasma sparks
    this.orbitSparks = [];
    for (let i = 0; i < 110; i++) {
      this.orbitSparks.push({
        angle: Math.random() * Math.PI * 2,
        orbitR: 38 + Math.random() * Math.min(width, height) * 0.24,
        speed: 4.5 + Math.random() * 8,
        size: 1.8 + Math.random() * 3.4,
        tilt: 0.34 + Math.random() * 0.14,
        hot: Math.random() > 0.45,
      });
    }
  }

  render(ctx, progress) {
    const { width, height, cx, cy } = this;

    // 1. Clean background plate
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // Singularity scale envelope: opens (0..0.22), devours (0.22..0.76), implodes (0.76..0.90)
    let holeScale = 0;
    if (progress < 0.22) {
      const t = progress / 0.22;
      holeScale = 1 - Math.pow(1 - t, 3);
    } else if (progress < 0.76) {
      holeScale = 1 + Math.sin(progress * 26) * 0.04;
    } else if (progress < 0.90) {
      const t = (progress - 0.76) / 0.14;
      holeScale = Math.max(0, Math.pow(1 - t, 2.4));
    }

    const coreR = Math.min(width, height) * 0.115 * holeScale;

    // 2. Gravitational lensing dark halo behind accretion disk
    if (holeScale > 0.02) {
      const lensR = coreR * 3.4;
      const lens = ctx.createRadialGradient(cx, cy, coreR * 0.85, cx, cy, lensR);
      lens.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
      lens.addColorStop(0.35, 'rgba(30, 12, 58, 0.55)');
      lens.addColorStop(0.68, 'rgba(99, 102, 241, 0.16)');
      lens.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lens;
      ctx.beginPath();
      ctx.arc(cx, cy, lensR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Person silhouette getting twisted, spaghettified, and spiraled into the singularity!
    if (progress < 0.26) {
      // Intact person briefly warps inward before breaking into spiraling matter streams
      const wt = progress / 0.26;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(wt * wt * 0.45);
      ctx.scale(1 - wt * 0.12, 1 - wt * 0.12);
      ctx.translate(-cx, -cy);
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, (wt - 0.55) / 0.45));
      ctx.drawImage(this.personCanvas, 0, 0, width, height);
      ctx.restore();
    }

    if (progress >= 0.12 && progress < 0.80) {
      const baseT = (progress - 0.12) / 0.64;
      const maxDim = Math.max(width, height) * 0.55;
      for (let i = 0; i < this.chunks.length; i++) {
        const c = this.chunks[i];
        const localT = Math.max(0, Math.min(1, (baseT - c.delay * 0.85) / (1 - c.delay * 0.85)));
        if (localT >= 0.98) continue;

        const rNorm = Math.min(1, c.r0 / maxDim);
        const pull = Math.pow(localT, 1.55);
        const curR = c.r0 * (1 - pull);
        // True Keplerian differential vortex: inner matter whips dramatically faster than outer matter!
        const keplerSpeed = 2.6 + (1.0 - rNorm) * 7.8;
        const spiralAng = c.a0 + Math.pow(localT, 1.35) * keplerSpeed;
        const px = cx + Math.cos(spiralAng) * curR;
        const py = cy + Math.sin(spiralAng) * curR;

        // Spaghettification ribbon stretch along tangent as chunk spirals into event horizon!
        const stretch = 1 + pull * 4.4;
        const squeeze = Math.max(0.20, 1 - pull * 0.72);
        const heat = Math.max(0, (pull - 0.45) / 0.55);

        const r = Math.min(255, Math.round(c.r + (255 - c.r) * heat * 0.88));
        const g = Math.min(255, Math.round(c.g + (182 - c.g) * heat * 0.78));
        const b = Math.min(255, Math.round(c.b + (95 - c.b) * heat * 0.5));

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(spiralAng + Math.PI * 0.5);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(1 - pull * 0.55).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, c.size * stretch * 0.55, c.size * squeeze * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 4. Blazing Interstellar Accretion Disk + Pure Obsidian Event Horizon Core!
    if (holeScale > 0.02) {
      ctx.save();
      ctx.translate(cx, cy);

      // Tilted glowing accretion disk ring
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(-0.26);
      ctx.scale(1, 0.34);

      const diskR = coreR * 2.75;
      const diskGrad = ctx.createRadialGradient(0, 0, coreR * 0.95, 0, 0, diskR);
      diskGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      diskGrad.addColorStop(0.24, 'rgba(255, 206, 110, 0.94)');
      diskGrad.addColorStop(0.58, 'rgba(249, 115, 22, 0.62)');
      diskGrad.addColorStop(0.84, 'rgba(139, 92, 246, 0.25)');
      diskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = diskGrad;
      ctx.beginPath();
      ctx.arc(0, 0, diskR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Signature Interstellar Gargantua upper & lower gravitational lensing light arches!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(-0.26);
      const archGrad = ctx.createRadialGradient(0, 0, coreR * 0.96, 0, 0, coreR * 1.72);
      archGrad.addColorStop(0, 'rgba(255, 245, 220, 0.95)');
      archGrad.addColorStop(0.32, 'rgba(251, 146, 60, 0.72)');
      archGrad.addColorStop(0.7, 'rgba(168, 85, 247, 0.25)');
      archGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = archGrad;
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Photon sphere blazing ring around black center
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      ctx.arc(0, 0, coreR * 1.08, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 236, 179, 0.95)';
      ctx.lineWidth = Math.max(2.5, coreR * 0.13);
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 22;
      ctx.stroke();
      ctx.restore();

      // Pure black event horizon core
      ctx.fillStyle = '#020206';
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Foreground blazing horizontal accretion bar crossing IN FRONT of the black core!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(-0.26);
      const barGrad = ctx.createLinearGradient(-coreR * 2.5, 0, coreR * 2.5, 0);
      barGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
      barGrad.addColorStop(0.25, 'rgba(255, 192, 85, 0.85)');
      barGrad.addColorStop(0.5, 'rgba(255, 252, 235, 0.98)');
      barGrad.addColorStop(0.75, 'rgba(255, 192, 85, 0.85)');
      barGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.ellipse(0, coreR * 0.08, coreR * 2.45, Math.max(3, coreR * 0.18), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Orbiting plasma sparks strictly OUTSIDE the obsidian event horizon (or along the front disk!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(-0.26);
      for (const sp of this.orbitSparks) {
        const a = sp.angle + progress * sp.speed;
        const rad = Math.max(coreR * 1.15, sp.orbitR * holeScale);
        const sx = Math.cos(a) * rad;
        const sy = Math.sin(a) * rad * sp.tilt;
        // Hide sparks passing behind the obsidian core
        if (Math.sin(a) < 0 && Math.hypot(sx, sy) < coreR * 1.04) continue;
        ctx.fillStyle = sp.hot ? 'rgba(255, 242, 195, 0.92)' : 'rgba(251, 146, 60, 0.82)';
        ctx.beginPath();
        ctx.arc(sx, sy, sp.size * holeScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    }

    // 5. Hawking radiation pop-flash right when singularity collapses (0.84..1.00)
    if (progress > 0.84) {
      const t = (progress - 0.84) / 0.16;
      const f = Math.sin(t * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fr = 18 + t * Math.min(width, height) * 0.35;
      const fg = ctx.createRadialGradient(cx, cy, 0, cx, cy, fr);
      fg.addColorStop(0, `rgba(255, 255, 255, ${(f * 0.95).toFixed(3)})`);
      fg.addColorStop(0.45, `rgba(167, 139, 250, ${(f * 0.55).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(cx, cy, fr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
