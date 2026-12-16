// Effect: Mirror Dimension Glass Shatter (Ultra-fast Pre-Baked Shards!)
// Pre-crops each glass shard onto a tiny tight offscreen sprite ONCE in init() so render() does
// ZERO per-frame ctx.clip() flushes — stays locked at 60 FPS even on 1280x720+ webcams!

export class ShatterEffect {
  constructor() {
    this.id = 'shatter';
    this.shards = [];
    this.cracks = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    const minX = Math.max(0, Math.floor((bbox.minX - 0.02) * width));
    const maxX = Math.min(width, Math.ceil((bbox.maxX + 0.02) * width));
    const minY = Math.max(0, Math.floor((bbox.minY - 0.02) * height));
    const maxY = Math.min(height, Math.ceil((bbox.maxY + 0.02) * height));

    const cx = Math.max(20, Math.min(width - 20, bbox.cx * width));
    const cy = Math.max(20, Math.min(height - 20, (bbox.minY + (bbox.maxY - bbox.minY) * 0.42) * height));
    this.impactX = cx;
    this.impactY = cy;

    // 12 spokes x 4 rings = bold, razor-sharp cinema glass shards (~55-75 active shards)
    const spokes = 12;
    const rings = 4;
    const maxR = Math.max(
      80,
      Math.hypot(Math.max(cx - minX, maxX - cx), Math.max(cy - minY, maxY - cy)) * 1.12
    );

    const angles = [];
    for (let s = 0; s < spokes; s++) {
      angles.push((s / spokes) * Math.PI * 2 + (Math.random() - 0.5) * (Math.PI / spokes) * 0.55);
    }

    const ringPts = [];
    for (let r = 0; r <= rings; r++) {
      const pts = [];
      const baseFrac = r === 0 ? 0 : Math.pow(r / rings, 1.15);
      for (let s = 0; s < spokes; s++) {
        const rad = r === 0 ? 0 : maxR * baseFrac * (0.86 + Math.random() * 0.28);
        pts.push({
          x: cx + Math.cos(angles[s]) * rad,
          y: cy + Math.sin(angles[s]) * rad,
        });
      }
      ringPts.push(pts);
    }

    const pCtx = personCanvas.getContext('2d', { willReadFrequently: true });
    const img = pCtx.getImageData(0, 0, width, height).data;

    this.shards = [];
    this.cracks = [];

    const hasPersonPixel = (px, py) => {
      const ix = Math.max(0, Math.min(width - 1, Math.round(px)));
      const iy = Math.max(0, Math.min(height - 1, Math.round(py)));
      return img[(iy * width + ix) * 4 + 3] > 30;
    };

    const addPolyShard = (poly, ringIdx, requireCoverage) => {
      let sx = 0, sy = 0;
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      for (const p of poly) {
        sx += p.x;
        sy += p.y;
        if (p.x < bx0) bx0 = p.x;
        if (p.y < by0) by0 = p.y;
        if (p.x > bx1) bx1 = p.x;
        if (p.y > by1) by1 = p.y;
      }
      const pcx = sx / poly.length;
      const pcy = sy / poly.length;

      if (requireCoverage) {
        let hitCount = 0;
        const samples = [
          [pcx, pcy],
          ...poly.map((p) => [(p.x + pcx) * 0.5, (p.y + pcy) * 0.5]),
          ...poly.map((p) => [p.x, p.y]),
        ];
        for (const [sxPt, syPt] of samples) {
          if (hasPersonPixel(sxPt, syPt)) hitCount++;
        }
        if (hitCount < Math.ceil(samples.length * 0.40)) return;
      }

      // Clamp shard bounding box into frame + 4px padding for crisp bevel stroke
      const pad = 4;
      const x0 = Math.max(0, Math.floor(bx0 - pad));
      const y0 = Math.max(0, Math.floor(by0 - pad));
      const x1 = Math.min(width, Math.ceil(bx1 + pad));
      const y1 = Math.min(height, Math.ceil(by1 + pad));
      const bw = x1 - x0;
      const bh = y1 - y0;
      if (bw < 6 || bh < 6) return;

      // PRE-BAKE tiny shard sprite ONCE in init() (eliminates 100% of render-time ctx.clip()!)
      const sprite = document.createElement('canvas');
      sprite.width = bw;
      sprite.height = bh;
      const sctx = sprite.getContext('2d');

      sctx.beginPath();
      sctx.moveTo(poly[0].x - x0, poly[0].y - y0);
      for (let k = 1; k < poly.length; k++) {
        sctx.lineTo(poly[k].x - x0, poly[k].y - y0);
      }
      sctx.closePath();

      sctx.save();
      sctx.clip();
      sctx.drawImage(personCanvas, x0, y0, bw, bh, 0, 0, bw, bh);
      // Subtle icy refractive glass highlight wash on the shard
      const grad = sctx.createLinearGradient(0, 0, bw, bh);
      grad.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
      grad.addColorStop(1, 'rgba(125, 211, 252, 0.16)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, bw, bh);
      sctx.restore();

      // Razor-sharp glass bevel outline baked straight onto the sprite!
      sctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
      sctx.lineWidth = 1.8;
      sctx.stroke();

      // Also pre-bake a pure bright white mirror-glint silhouette of the shard for 3D flash!
      const glintSprite = document.createElement('canvas');
      glintSprite.width = bw;
      glintSprite.height = bh;
      const gctx = glintSprite.getContext('2d');
      gctx.fillStyle = 'rgba(232, 248, 255, 0.92)';
      gctx.beginPath();
      gctx.moveTo(poly[0].x - x0, poly[0].y - y0);
      for (let k = 1; k < poly.length; k++) {
        gctx.lineTo(poly[k].x - x0, poly[k].y - y0);
      }
      gctx.closePath();
      gctx.fill();

      const dx = pcx - cx;
      const dy = pcy - cy;
      const dist = Math.max(10, Math.hypot(dx, dy));
      const nx = dx / dist;
      const ny = dy / dist;
      const burstSpeed = (220 + (1 - ringIdx / rings) * 320 + Math.random() * 210);

      this.shards.push({
        sprite,
        glintSprite,
        offsetX: x0 - pcx,
        offsetY: y0 - pcy,
        bw,
        bh,
        cx: pcx,
        cy: pcy,
        vx: nx * burstSpeed + (Math.random() - 0.5) * 100,
        vy: ny * burstSpeed - 120 - Math.random() * 140,
        rotSpeed: (Math.random() > 0.5 ? 1 : -1) * (3.0 + Math.random() * 6.5),
        flipFreq: 4.0 + Math.random() * 6.5,
        flipPhase: Math.random() * Math.PI * 2,
        delay: 0.22 + (ringIdx / rings) * 0.07 + Math.random() * 0.04,
        glintAngle: Math.random() * Math.PI * 2,
      });

      for (let i = 0; i < poly.length; i++) {
        const a = poly[i];
        const b = poly[(i + 1) % poly.length];
        this.cracks.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, ringIdx });
      }
    };

    const buildGrid = (requireCoverage) => {
      for (let r = 0; r < rings; r++) {
        for (let s = 0; s < spokes; s++) {
          const ns = (s + 1) % spokes;
          if (r === 0) {
            addPolyShard([ringPts[0][0], ringPts[1][s], ringPts[1][ns]], r, requireCoverage);
          } else {
            const p00 = ringPts[r][s];
            const p01 = ringPts[r][ns];
            const p11 = ringPts[r + 1][ns];
            const p10 = ringPts[r + 1][s];
            addPolyShard([p00, p01, p11], r, requireCoverage);
            addPolyShard([p00, p11, p10], r, requireCoverage);
          }
        }
      }
    };

    buildGrid(true);
    // Safety fallback if person mask was momentarily sparse
    if (this.shards.length < 6) {
      buildGrid(false);
    }
  }

  render(ctx, progress) {
    const { width, height, impactX, impactY } = this;

    ctx.save();
    if (progress < 0.09) {
      const s = (1 - progress / 0.09) * 6;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    } else if (progress > 0.21 && progress < 0.31) {
      const s = (1 - (progress - 0.21) / 0.10) * 9;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. Phase A (0.00 - 0.22): Tension crack web propagates across silhouette
    if (progress < 0.22) {
      ctx.drawImage(this.personCanvas, 0, 0, width, height);

      const crackT = Math.min(1, progress / 0.13);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';

      const maxRingVisible = crackT * 4.5;
      for (let i = 0; i < this.cracks.length; i++) {
        const cr = this.cracks[i];
        if (cr.ringIdx > maxRingVisible) continue;
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.88)';
        ctx.lineWidth = cr.ringIdx === 0 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cr.ax, cr.ay);
        ctx.lineTo(cr.bx, cr.by);
        ctx.stroke();
      }

      if (progress > 0.005 && progress < 0.17) {
        const f = Math.sin((progress / 0.17) * Math.PI);
        const gr = Math.max(2, 54 * f);
        const g = ctx.createRadialGradient(impactX, impactY, 0, impactX, impactY, gr);
        g.addColorStop(0, `rgba(255, 255, 255, ${(f * 0.95).toFixed(3)})`);
        g.addColorStop(0.4, `rgba(186, 230, 253, ${(f * 0.68).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(impactX, impactY, gr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      ctx.restore();
      return;
    }

    // 3. Phase B (0.22 - 1.00): Fast hardware-blitted 3D tumbling crystal glass shards!
    const gravity = height * 2.25;

    for (let i = 0; i < this.shards.length; i++) {
      const sh = this.shards[i];
      const dt = Math.max(0, progress - sh.delay);
      const life = 0.74;
      const age = dt / life;
      if (age >= 1) continue;

      const xOff = sh.vx * dt;
      const yOff = sh.vy * dt + 0.5 * gravity * dt * dt;
      const rot = sh.rotSpeed * dt;
      const tumble = Math.cos(dt * sh.flipFreq + sh.flipPhase);
      const scaleY = Math.sign(tumble || 1) * Math.max(0.18, Math.abs(tumble));
      const alpha = age < 0.66 ? 1 : Math.max(0, (1 - age) / 0.34);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sh.cx + xOff, sh.cy + yOff);
      ctx.rotate(rot);
      ctx.scale(1, scaleY);
      ctx.drawImage(sh.sprite, sh.offsetX, sh.offsetY);

      // Specular flash glint when shard catches light mid-tumble!
      const glint = Math.pow(Math.max(0, Math.sin(dt * sh.flipFreq * 1.4 + sh.glintAngle)), 5);
      if (glint > 0.10) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * glint * 0.75;
        ctx.drawImage(sh.glintSprite, sh.offsetX, sh.offsetY);
      }
      ctx.restore();
    }

    // Brief crystalline shatter flash at t = 0.22..0.33
    if (progress > 0.21 && progress < 0.33) {
      const f = Math.sin(((progress - 0.21) / 0.12) * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(224, 242, 254, ${(f * 0.30).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    ctx.restore();
  }
}
