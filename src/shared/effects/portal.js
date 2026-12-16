// Effect 6: Doctor Strange Sling-Ring Portal
// Spinning ring of fiery golden-orange sparks rips open behind/around you, sucks your silhouette
// into a swirling mystic vortex, and snaps shut with trailing sparks onto your empty chair!

export class PortalEffect {
  constructor() {
    this.id = 'portal';
    this.sparks = [];
    this.afterSparks = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;

    const cx = bbox.cx * width;
    const cy = Math.min(height * 0.56, Math.max(height * 0.42, bbox.cy * height));
    this.cx = cx;
    this.cy = cy;
    this.maxRadius = Math.max(width * 0.21, Math.min(height * 0.44, (bbox.maxX - bbox.minX) * width * 0.65));

    // Continuous pool of tangential rim sparks
    this.sparks = [];
    for (let i = 0; i < 150; i++) {
      this.sparks.push({
        angleOffset: Math.random() * Math.PI * 2,
        phase: Math.random(),
        speed: 1.4 + Math.random() * 2.2,
        tangentLen: 26 + Math.random() * 68,
        outward: 14 + Math.random() * 44,
        thickness: 1.4 + Math.random() * 2.6,
        hueShift: Math.random(),
      });
    }

    // Lingering sparks raining down after portal snaps shut
    this.afterSparks = [];
    for (let i = 0; i < 45; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 160;
      this.afterSparks.push({
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        size: 2 + Math.random() * 3.5,
        life: 0.14 + Math.random() * 0.16,
      });
    }
  }

  render(ctx, progress) {
    const { width, height, cx, cy, maxRadius } = this;

    // 1. Clean background plate
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // Portal radius envelope: whips open (0..0.28), holds/spins (0.28..0.68), snaps shut (0.68..0.84)
    let radius = 0;
    let ringIntensity = 0;
    if (progress < 0.28) {
      const t = progress / 0.28;
      const ease = 1 - Math.pow(1 - t, 3);
      radius = maxRadius * ease;
      ringIntensity = Math.min(1, t * 1.6);
    } else if (progress < 0.68) {
      radius = maxRadius * (1 + Math.sin(progress * 32) * 0.025);
      ringIntensity = 1;
    } else if (progress < 0.84) {
      const t = (progress - 0.68) / 0.16;
      const ease = Math.pow(1 - t, 2.2);
      radius = maxRadius * ease;
      ringIntensity = Math.max(0, 1 - t * 0.7);
    }

    // 2. Swirling dark cosmic portal interior (behind the person!)
    if (radius > 4) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      const vortex = ctx.createRadialGradient(cx, cy, radius * 0.05, cx, cy, radius);
      vortex.addColorStop(0, '#090418');
      vortex.addColorStop(0.55, '#1d1042');
      vortex.addColorStop(0.84, '#7c2d12');
      vortex.addColorStop(1, '#fb923c');
      ctx.fillStyle = vortex;
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

      // Spinning mystic mandala spiral arms inside portal
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(progress * 11);
      ctx.strokeStyle = 'rgba(255, 196, 92, 0.35)';
      ctx.lineWidth = 2.5;
      for (let arm = 0; arm < 8; arm++) {
        const a0 = (arm / 8) * Math.PI * 2;
        ctx.beginPath();
        for (let k = 0; k <= 16; k++) {
          const f = k / 16;
          const a = a0 + f * 1.9;
          const r = f * radius * 0.96;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();

      // 3. Draw person being pulled & twisted into the portal vortex!
      if (progress < 0.74) {
        const pullT = Math.max(0, Math.min(1, (progress - 0.24) / 0.48));
        const scale = Math.max(0.02, 1 - Math.pow(pullT, 1.65));
        const twist = Math.pow(pullT, 1.9) * 2.4;
        const alpha = Math.max(0, 1 - Math.pow(pullT, 2.4));

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cx, cy);
        ctx.rotate(twist);
        ctx.scale(scale, scale);
        ctx.translate(-cx, -cy);
        ctx.drawImage(this.personCanvas, 0, 0, width, height);
        ctx.restore();
      }

      ctx.restore();
    }

    // While portal is still opening (0..0.28), draw the part of the person outside the growing circle
    if (progress < 0.34) {
      const outsideAlpha = progress < 0.22 ? 1 : Math.max(0, 1 - (progress - 0.22) / 0.12);
      if (outsideAlpha > 0.01) {
        ctx.save();
        // Clip to exterior of portal so the interior vortex pull stays crisp
        ctx.beginPath();
        ctx.rect(0, 0, width, height);
        if (radius > 4) {
          ctx.arc(cx, cy, radius * 0.96, 0, Math.PI * 2, true);
        }
        ctx.clip('evenodd');
        ctx.globalAlpha = outsideAlpha;
        ctx.drawImage(this.personCanvas, 0, 0, width, height);
        ctx.restore();
      }
    }

    // 4. Blazing Doctor Strange fiery sling-ring rim + tangential spark shower!
    if (radius > 3 && ringIntensity > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Outer ambient warm bounce-light illuminating the room around the portal
      const bounceR = radius * 1.65;
      const bounce = ctx.createRadialGradient(cx, cy, radius * 0.7, cx, cy, bounceR);
      bounce.addColorStop(0, `rgba(251, 146, 60, ${(0.28 * ringIntensity).toFixed(3)})`);
      bounce.addColorStop(0.6, `rgba(234, 88, 12, ${(0.12 * ringIntensity).toFixed(3)})`);
      bounce.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bounce;
      ctx.beginPath();
      ctx.arc(cx, cy, bounceR, 0, Math.PI * 2);
      ctx.fill();

      // Subtle rotating Eldritch sacred-geometry rune ring right inside the fiery rim!
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-progress * 3.2);
      ctx.strokeStyle = `rgba(255, 214, 128, ${(0.42 * ringIntensity).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      const runeR = radius * 0.91;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const x = Math.cos(a) * runeR;
        const y = Math.sin(a) * runeR;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const x = Math.cos(a) * runeR;
        const y = Math.sin(a) * runeR;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Outer orange glow ring
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 118, 16, ${(0.85 * ringIntensity).toFixed(3)})`;
      ctx.lineWidth = Math.max(6, radius * 0.11);
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 24;
      ctx.stroke();

      // White-gold hot inner core ring
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 242, 184, ${(0.95 * ringIntensity).toFixed(3)})`;
      ctx.lineWidth = Math.max(2.5, radius * 0.036);
      ctx.stroke();

      // Spinning tangential fire sparks flying off the ring!
      ctx.shadowBlur = 0;
      ctx.lineCap = 'round';
      for (const s of this.sparks) {
        const lifeT = (progress * s.speed + s.phase) % 1;
        const baseAng = s.angleOffset + progress * 10.5;
        const sx = cx + Math.cos(baseAng) * radius;
        const sy = cy + Math.sin(baseAng) * radius;

        // Tangent direction (spinning counter-clockwise/clockwise) + slight outward drift + gravity
        const tx = -Math.sin(baseAng);
        const ty = Math.cos(baseAng);
        const ox = Math.cos(baseAng);
        const oy = Math.sin(baseAng);

        const distAlong = lifeT * s.tangentLen * (radius / maxRadius + 0.35);
        const distOut = lifeT * s.outward;
        const grav = lifeT * lifeT * 26;

        const x1 = sx + tx * distAlong * 0.55 + ox * distOut * 0.55;
        const y1 = sy + ty * distAlong * 0.55 + oy * distOut * 0.55 + grav * 0.4;
        const x2 = sx + tx * distAlong + ox * distOut;
        const y2 = sy + ty * distAlong + oy * distOut + grav;

        const alpha = (1 - lifeT) * ringIntensity;
        ctx.strokeStyle =
          s.hueShift > 0.65
            ? `rgba(255, 246, 200, ${alpha.toFixed(3)})`
            : `rgba(255, ${Math.round(135 + s.hueShift * 85)}, 22, ${alpha.toFixed(3)})`;
        ctx.lineWidth = s.thickness * (1 - lifeT * 0.45);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Snap-shut golden flash + trailing ember sparks raining onto empty chair (0.80 - 1.00)
    if (progress > 0.78) {
      const t = (progress - 0.78) / 0.22;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (t < 0.35) {
        const f = 1 - t / 0.35;
        const flashR = 26 + f * 95;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, flashR);
        g.addColorStop(0, `rgba(255, 255, 235, ${f.toFixed(3)})`);
        g.addColorStop(0.4, `rgba(255, 160, 40, ${(f * 0.75).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, flashR, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const sp of this.afterSparks) {
        const age = Math.min(1, t / (sp.life / 0.22));
        if (age >= 1) continue;
        const px = cx + sp.vx * age * 0.65;
        const py = cy + sp.vy * age * 0.65 + age * age * 115;
        ctx.fillStyle = `rgba(255, 192, 72, ${((1 - age) * 0.92).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(px, py, sp.size * (1 - age * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
