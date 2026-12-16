// Effect 5: Retro CRT TV Power-Off
// Entire webcam feed snaps vertically into a blazing phosphor beam, collapses into a glowing
// white center star, and fades into pure CRT black. Zero clean plate required!

export class CrtEffect {
  constructor() {
    this.id = 'crt';
    this.frozenFrame = document.createElement('canvas');
    this.frozenCtx = this.frozenFrame.getContext('2d');
  }

  init({ width, height, liveFrameCanvas }) {
    this.width = width;
    this.height = height;
    this.frozenFrame.width = width;
    this.frozenFrame.height = height;
    this.frozenCtx.drawImage(liveFrameCanvas, 0, 0, width, height);
  }

  render(ctx, progress) {
    const { width, height } = this;
    const cx = width * 0.5;
    const cy = height * 0.5;

    // Deep obsidian CRT glass base
    ctx.fillStyle = '#040508';
    ctx.fillRect(0, 0, width, height);

    // Phase 1 (0.00 - 0.14): VHS jitter + brightness surge + heavy scanlines
    if (progress < 0.14) {
      const t = progress / 0.14;
      const jitter = (Math.random() - 0.5) * 14 * (1 - t);
      ctx.save();
      ctx.drawImage(this.frozenFrame, jitter, 0, width, height);
      ctx.fillStyle = `rgba(220, 245, 255, ${(t * 0.35).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);

      // Scanlines
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      for (let y = 0; y < height; y += 4) {
        ctx.fillRect(0, y, width, 2);
      }
      ctx.restore();
      return;
    }

    // Phase 2 (0.14 - 0.46): Vertical collapse to blazing horizontal phosphor beam
    if (progress < 0.46) {
      const t = (progress - 0.14) / 0.32;
      const ease = 1 - Math.pow(1 - t, 3);
      const curH = Math.max(3, height * (1 - ease));
      const curW = width * (1 + ease * 0.04);

      ctx.save();
      ctx.drawImage(
        this.frozenFrame,
        0,
        0,
        width,
        height,
        cx - curW * 0.5,
        cy - curH * 0.5,
        curW,
        curH
      );

      // Rising white-blue phosphor overdrive as beam compresses
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(210, 240, 255, ${(ease * 0.92).toFixed(3)})`;
      ctx.fillRect(cx - curW * 0.5, cy - curH * 0.5, curW, curH);

      // Glowing bloom around the beam
      const bloomH = Math.max(24, curH * 1.4);
      const bloom = ctx.createLinearGradient(0, cy - bloomH, 0, cy + bloomH);
      bloom.addColorStop(0, 'rgba(56, 189, 248, 0)');
      bloom.addColorStop(0.5, `rgba(186, 230, 253, ${(ease * 0.65).toFixed(3)})`);
      bloom.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = bloom;
      ctx.fillRect(0, cy - bloomH, width, bloomH * 2);
      ctx.restore();
      return;
    }

    // Phase 3 (0.46 - 0.72): Horizontal collapse into glowing center pinpoint star
    if (progress < 0.72) {
      const t = (progress - 0.46) / 0.26;
      const ease = 1 - Math.pow(1 - t, 2.6);
      const beamW = Math.max(6, width * (1 - ease));
      const beamH = Math.max(3, 5 * (1 - ease * 0.3));

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Cyan halo glow
      const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(26, beamW * 0.35));
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      halo.addColorStop(0.35, 'rgba(125, 211, 252, 0.55)');
      halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);

      // Razor horizontal core
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - beamW * 0.5, cy - beamH * 0.5, beamW, beamH);
      ctx.restore();
      return;
    }

    // Phase 4 (0.72 - 1.00): Center phosphor dot fades smoothly to dark
    const t = (progress - 0.72) / 0.28;
    const alpha = Math.max(0, Math.pow(1 - t, 1.8));
    if (alpha > 0.005) {
      const r = Math.max(2, 28 * (1 - t * 0.7));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const dot = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
      dot.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
      dot.addColorStop(0.4, `rgba(125, 211, 252, ${(alpha * 0.6).toFixed(3)})`);
      dot.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = dot;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
