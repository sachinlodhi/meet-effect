// Effect 4: Matrix Digital Data Stream
// RGB glitch slices -> silhouette converts to phosphor emerald wireframe & bold katakana/hex
// code columns cascading off the bottom of the screen until only your empty chair remains!

const MATRIX_GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓ0123456789ABCDEFZ¥$';

export class MatrixEffect {
  constructor() {
    this.id = 'matrix';
    this.greenSilhouette = document.createElement('canvas');
    this.greenCtx = this.greenSilhouette.getContext('2d');
    this.columns = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    // Pre-generate glowing Matrix emerald-tinted silhouette cutout
    this.greenSilhouette.width = width;
    this.greenSilhouette.height = height;
    const gctx = this.greenCtx;
    gctx.clearRect(0, 0, width, height);
    gctx.drawImage(personCanvas, 0, 0, width, height);
    gctx.globalCompositeOperation = 'source-atop';
    gctx.fillStyle = 'rgba(0, 235, 95, 0.58)';
    gctx.fillRect(0, 0, width, height);
    gctx.globalCompositeOperation = 'source-over';

    // Inspect silhouette columns to spawn rain streams only where the person actually is!
    const pCtx = personCanvas.getContext('2d', { willReadFrequently: true });
    const img = pCtx.getImageData(0, 0, width, height).data;

    const fontSize = Math.max(14, Math.round(width / 54));
    this.fontSize = fontSize;
    const colW = Math.round(fontSize * 0.88);
    this.columns = [];

    for (let x = Math.floor(bbox.minX * width); x < Math.ceil(bbox.maxX * width); x += colW) {
      let topY = -1;
      let botY = -1;
      const sx = Math.min(width - 1, Math.max(0, x + (colW >> 1)));
      for (let y = 0; y < height; y += 4) {
        if (img[(y * width + sx) * 4 + 3] > 80) {
          if (topY === -1) topY = y;
          botY = y;
        }
      }
      if (topY === -1) continue;

      const trailLen = 8 + Math.floor(Math.random() * 11);
      const chars = [];
      for (let c = 0; c < trailLen + 14; c++) {
        chars.push(MATRIX_GLYPHS[Math.floor(Math.random() * MATRIX_GLYPHS.length)]);
      }

      this.columns.push({
        x: sx,
        topY,
        botY,
        colW,
        startT: 0.08 + Math.random() * 0.24,
        speed: height * (0.95 + Math.random() * 0.72),
        trailLen,
        chars,
        seed: Math.floor(Math.random() * 1000),
      });
    }
  }

  render(ctx, progress) {
    const { width, height, fontSize } = this;

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Subtle digital emerald atmosphere vignette during active dissolution
    const envAlpha = Math.sin(Math.min(1, progress) * Math.PI) * 0.22;
    if (envAlpha > 0.01) {
      ctx.fillStyle = `rgba(0, 32, 12, ${envAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 3. Phase A (0.00 - 0.18): RGB horizontal glitch tear before data cascade!
    if (progress < 0.20) {
      const glitchPower = Math.sin((progress / 0.20) * Math.PI);
      const slices = 12;
      const sliceH = Math.ceil(height / slices);
      for (let s = 0; s < slices; s++) {
        const sy = s * sliceH;
        const offset = (Math.sin(s * 17.3 + progress * 90) > 0.25 ? (Math.random() - 0.5) * 42 * glitchPower : 0);
        ctx.drawImage(this.personCanvas, 0, sy, width, sliceH, offset, sy, width, sliceH);
      }

      // Phosphor emerald overlay fade-in
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, (progress / 0.18) * 0.85);
      ctx.drawImage(this.greenSilhouette, 0, 0, width, height);
      ctx.restore();
    } else if (progress < 0.78) {
      // 4. Phase B: Strip remaining emerald silhouette column-by-column as rain drops through it!
      ctx.save();
      for (const col of this.columns) {
        const elapsed = Math.max(0, progress - col.startT);
        const wipeY = col.topY + elapsed * col.speed * 0.82;
        if (wipeY >= col.botY) continue;

        const remH = Math.max(0, col.botY - wipeY);
        const colLeft = Math.max(0, col.x - col.colW * 0.55);
        const alpha = Math.max(0, 1 - elapsed * 1.8);
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          this.greenSilhouette,
          colLeft,
          wipeY,
          col.colW + 2,
          remH,
          colLeft,
          wipeY,
          col.colW + 2,
          remH
        );
      }
      ctx.restore();
    }

    // 5. Bold falling emerald Matrix code streams (high-contrast for WebRTC crispness!)
    if (progress > 0.06) {
      ctx.save();
      ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const tick = Math.floor(progress * 42);
      for (const col of this.columns) {
        if (progress < col.startT) continue;
        const dt = progress - col.startT;
        const headY = col.topY + dt * col.speed;

        // Draw leading glowing glyph + fading trail
        for (let k = 0; k < col.trailLen; k++) {
          const cy = headY - k * (fontSize * 1.04);
          if (cy < col.topY - fontSize || cy > height + fontSize) continue;

          const tailFade = 1 - k / col.trailLen;
          const endFade = progress > 0.80 ? Math.max(0, (1 - progress) / 0.20) : 1;
          const alpha = tailFade * endFade;
          if (alpha <= 0.03) continue;

          const glyph = col.chars[(k + tick + col.seed) % col.chars.length];
          if (k === 0) {
            ctx.shadowColor = '#4ade80';
            ctx.shadowBlur = 12;
            ctx.fillStyle = `rgba(235, 255, 242, ${alpha.toFixed(3)})`;
          } else if (k <= 2) {
            ctx.shadowColor = '#22c55e';
            ctx.shadowBlur = 8;
            ctx.fillStyle = `rgba(74, 222, 128, ${alpha.toFixed(3)})`;
          } else {
            ctx.shadowBlur = 0;
            ctx.fillStyle = `rgba(16, 185, 74, ${(alpha * 0.92).toFixed(3)})`;
          }
          ctx.fillText(glyph, col.x, cy);
        }
      }
      ctx.restore();
    }

    // 6. Crisp scanlines during active dissolve
    if (progress > 0.04 && progress < 0.85) {
      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (let y = 0; y < height; y += 4) {
        ctx.fillRect(0, y, width, 1);
      }
      ctx.restore();
    }
  }
}
