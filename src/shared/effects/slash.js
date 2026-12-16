// Anime Effect: Katana Dimensional Slash (Bleach / Vergil Judgment Cut)
// Blazing cyan-white katana arcs speed-slice diagonally across your silhouette -> dramatic
// anime pause where glowing cut seams gleam -> sliced body segments slide apart & dissolve into reishi petals!

export class SlashEffect {
  constructor() {
    this.id = 'slash';
    this.slashes = [];
    this.bands = [];
    this.reishi = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    const minX = bbox.minX * width;
    const maxX = bbox.maxX * width;
    const minY = bbox.minY * height;
    const maxY = bbox.maxY * height;
    const cx = bbox.cx * width;
    const cy = bbox.cy * height;
    this.cx = cx;
    this.cy = cy;

    // 4 clean diagonal katana slash planes slicing cleanly through the person's body!
    const angle = -0.34; // dramatic diagonal angle (~ -20 deg)
    this.angle = angle;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Cut offsets along the perpendicular normal axis across the torso & head
    const span = Math.max(height * 0.52, (maxY - minY) * 0.85);
    const cutYs = [-0.34, -0.09, 0.14, 0.36].map((f) => f * span);

    this.slashes = cutYs.map((offset, idx) => {
      const mx = cx - sinA * offset;
      const my = cy + cosA * offset;
      const halfLen = Math.max(width * 0.42, (maxX - minX) * 0.9);
      const reverse = idx % 2 === 1;
      return {
        x1: mx + (reverse ? 1 : -1) * cosA * halfLen,
        y1: my + (reverse ? 1 : -1) * sinA * halfLen,
        x2: mx + (reverse ? -1 : 1) * cosA * halfLen,
        y2: my + (reverse ? -1 : 1) * sinA * halfLen,
        startT: 0.04 + idx * 0.068,
        offset,
      };
    });

    // 5 sliced polygon strips (between the 4 cut planes) that slide cleanly apart after the sword clicks shut!
    const bounds = [-height * 1.4, ...cutYs, height * 1.4];
    this.bands = [];
    for (let i = 0; i < bounds.length - 1; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      this.bands.push({
        yMin: bounds[i],
        yMax: bounds[i + 1],
        slideDist: dir * (width * (0.14 + (i % 3) * 0.055)),
        dropY: (i - 2) * 16 + 24,
        delay: (i % 3) * 0.025,
      });
    }

    // Glowing cyan spiritual reishi sparks drifting off the cut seams
    this.reishi = [];
    for (let i = 0; i < 80; i++) {
      const sl = this.slashes[i % this.slashes.length];
      const u = 0.15 + Math.random() * 0.7;
      this.reishi.push({
        x: sl.x1 + (sl.x2 - sl.x1) * u,
        y: sl.y1 + (sl.y2 - sl.y1) * u,
        vx: (Math.random() - 0.5) * 180,
        vy: -40 - Math.random() * 140,
        size: 2 + Math.random() * 4.2,
        start: 0.42 + Math.random() * 0.18,
        life: 0.34 + Math.random() * 0.24,
      });
    }
  }

  render(ctx, progress) {
    const { width, height, cx, cy, angle } = this;

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // Subtle cool nocturnal anime contrast tint during the flurry of slashes (0..0.48)
    if (progress < 0.52) {
      const darkT = Math.sin((progress / 0.52) * Math.PI) * 0.32;
      ctx.fillStyle = `rgba(6, 12, 28, ${darkT.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Phase A (0.00 - 0.44): Intact silhouette takes 4 rapid katana flashes + tense anime freeze!
    if (progress < 0.44) {
      ctx.drawImage(this.personCanvas, 0, 0, width, height);

      // Glowing razor slash trails slicing across the silhouette!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const sl of this.slashes) {
        if (progress < sl.startT) continue;
        const dt = progress - sl.startT;
        const drawFrac = Math.min(1, dt / 0.065);
        const fade = dt < 0.14 ? 1 : Math.max(0.28, 1 - (dt - 0.14) / 0.30);

        const ex = sl.x1 + (sl.x2 - sl.x1) * drawFrac;
        const ey = sl.y1 + (sl.y2 - sl.y1) * drawFrac;

        // Outer electric cyan slash glow
        ctx.strokeStyle = `rgba(56, 189, 248, ${(fade * 0.92).toFixed(3)})`;
        ctx.lineWidth = dt < 0.08 ? 14 : 5;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Razor white-hot blade core
        ctx.shadowBlur = 0;
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, fade * 1.15).toFixed(3)})`;
        ctx.lineWidth = dt < 0.08 ? 5 : 2;
        ctx.beginPath();
        ctx.moveTo(sl.x1, sl.y1);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    } else if (progress < 0.94) {
      // 3. Phase B (0.44 - 0.94): *Click* sword sheathed -> sliced bands slide cleanly apart along the diagonal cuts & fade!
      const st = (progress - 0.44) / 0.50;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      for (const band of this.bands) {
        const localT = Math.max(0, Math.min(1, (st - band.delay) / (1 - band.delay)));
        const ease = 1 - Math.pow(1 - localT, 2.4);
        const slide = band.slideDist * ease;
        const drop = band.dropY * localT * localT;
        const alpha = localT < 0.45 ? 1 : Math.max(0, (1 - localT) / 0.55);
        if (alpha <= 0.01) continue;

        ctx.save();
        ctx.globalAlpha = alpha;
        // Translate the sliced strip cleanly along the slash plane!
        ctx.translate(cosA * slide, sinA * slide + drop);

        // Clip to exact diagonal strip between yMin & yMax in slash-aligned coordinates
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.rect(-width * 1.5, band.yMin, width * 3.0, band.yMax - band.yMin);
        ctx.clip();
        ctx.rotate(-angle);
        ctx.translate(-cx, -cy);

        ctx.drawImage(this.personCanvas, 0, 0, width, height);
        ctx.restore();

        // Glowing cyan spirit edge along the freshly split seam!
        if (localT < 0.65) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.translate(cx, cy);
          ctx.rotate(angle);
          ctx.strokeStyle = `rgba(125, 211, 252, ${((1 - localT / 0.65) * 0.72).toFixed(3)})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-width * 0.4, band.yMin);
          ctx.lineTo(width * 0.4, band.yMin);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // 4. Crisp sword-sheathe diamond glint at t = 0.40..0.52 (right before body parts slide apart!)
    if (progress > 0.38 && progress < 0.52) {
      const gt = Math.sin(((progress - 0.38) / 0.14) * Math.PI);
      const gr = 56 * gt;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, cy);
      ctx.fillStyle = `rgba(224, 242, 254, ${(gt * 0.95).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, -gr);
      ctx.lineTo(gr * 0.10, -gr * 0.10);
      ctx.lineTo(gr * 1.8, 0);
      ctx.lineTo(gr * 0.10, gr * 0.10);
      ctx.lineTo(0, gr);
      ctx.lineTo(-gr * 0.10, gr * 0.10);
      ctx.lineTo(-gr * 1.8, 0);
      ctx.lineTo(-gr * 0.10, -gr * 0.10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 5. Drifting spiritual reishi embers floating off the slices onto your empty chair
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.reishi) {
      if (progress < r.start) continue;
      const age = (progress - r.start) / r.life;
      if (age >= 1) continue;
      const rx = r.x + r.vx * age;
      const ry = r.y + r.vy * age;
      const alpha = (1 - age) * 0.92;
      ctx.fillStyle = `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(rx, ry, r.size * (1 - age * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
