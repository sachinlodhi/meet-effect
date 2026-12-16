// Anime Effect: Itachi Uchiha — Tsukuyomi Crow Genjutsu (DRAMATIC CINEMA EDITION!)
// Crimson blood-moon Tsukuyomi atmosphere drops over your room -> Itachi's Mangekyo Sharingan
// flashes -> your silhouette turns to ink shadow & erupts into dark smoke + 52 multi-depth
// flapping crows (including GIANT foreground crows swooping straight past your webcam lens with
// crimson eye trails!) -> 85 dark feathers flutter quietly down over your empty chair!

export class CrowsEffect {
  constructor() {
    this.id = 'crows';
    this.darkSil = document.createElement('canvas');
    this.darkCtx = this.darkSil.getContext('2d');
    this.crows = [];
    this.smoke = [];
    this.feathers = [];
  }

  init({ width, height, personCanvas, bgCanvas, bbox, qualityScale = 1 }) {
    this.width = width;
    this.height = height;
    this.personCanvas = personCanvas;
    this.bgCanvas = bgCanvas;
    this.bbox = bbox;
    this.qualityScale = qualityScale;

    const minX = Math.floor(bbox.minX * width);
    const maxX = Math.ceil(bbox.maxX * width);
    const minY = Math.floor(bbox.minY * height);
    const maxY = Math.ceil(bbox.maxY * height);
    const cx = bbox.cx * width;
    const cy = bbox.cy * height;
    this.cx = cx;
    this.cy = cy;
    this.eyeY = (bbox.minY + (bbox.maxY - bbox.minY) * 0.27) * height;

    // Prebuild pure obsidian shadow-silhouette of the person for dramatic dark-ink dissolution
    this.darkSil.width = width;
    this.darkSil.height = height;
    const dctx = this.darkCtx;
    dctx.clearRect(0, 0, width, height);
    dctx.drawImage(personCanvas, 0, 0, width, height);
    dctx.globalCompositeOperation = 'source-in';
    const sg = dctx.createLinearGradient(0, minY, 0, maxY);
    sg.addColorStop(0, '#1c0408');
    sg.addColorStop(0.5, '#09050a');
    sg.addColorStop(1, '#020205');
    dctx.fillStyle = sg;
    dctx.fillRect(0, 0, width, height);
    dctx.globalCompositeOperation = 'source-over';

    // Sample pixel mask so crows burst authentically out of your actual body
    const pCtx = personCanvas.getContext('2d', { willReadFrequently: true });
    const img = pCtx.getImageData(0, 0, width, height).data;

    // 1. Dark billowing genjutsu ink-smoke clouds erupting as you turn into crows
    const smokeCount = Math.round(22 * Math.max(0.5, qualityScale));
    this.smoke = [];
    for (let i = 0; i < smokeCount; i++) {
      const a = (i / smokeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const dist = Math.max(width * 0.08, (maxX - minX) * (0.25 + Math.random() * 0.65));
      this.smoke.push({
        x0: cx + (Math.random() - 0.5) * (maxX - minX) * 0.65,
        y0: cy + (Math.random() - 0.5) * (maxY - minY) * 0.6,
        vx: Math.cos(a) * dist,
        vy: Math.sin(a) * dist - height * 0.06,
        r: Math.max(30, width * (0.045 + Math.random() * 0.055)),
        delay: 0.14 + Math.random() * 0.08,
        life: 0.38 + Math.random() * 0.22,
      });
    }

    // 2. 52 Multi-Depth Crows:
    //    - 20 Background distant flock
    //    - 24 Midground swirling storm bursting out of your silhouette
    //    - 8 GIANT Foreground swoopers flying directly toward & right past the camera lens!
    const mainCrowTarget = Math.round(44 * Math.max(0.5, qualityScale));
    const bgCrowCut = Math.round(20 * Math.max(0.5, qualityScale));
    this.crows = [];
    let attempts = 0;
    while (this.crows.length < mainCrowTarget && attempts < 500) {
      attempts++;
      const x = minX + Math.random() * Math.max(10, maxX - minX);
      const y = minY + Math.random() * Math.max(10, maxY - minY);
      const ix = Math.min(width - 1, Math.max(0, Math.floor(x)));
      const iy = Math.min(height - 1, Math.max(0, Math.floor(y)));
      if (img[(iy * width + ix) * 4 + 3] < 65 && attempts < 340) continue;

      const isBg = this.crows.length < bgCrowCut;
      const dx = x - cx;
      const dy = y - cy;
      const baseAng = Math.atan2(dy - height * 0.15, dx + (Math.random() - 0.5) * 110);
      const speed = width * (isBg ? 0.55 + Math.random() * 0.55 : 0.78 + Math.random() * 0.82);

      this.crows.push({
        layer: isBg ? 0 : 1,
        x0: x,
        y0: y,
        vx: Math.cos(baseAng) * speed,
        vy: Math.sin(baseAng) * speed - height * 0.12,
        curve: (Math.random() - 0.5) * 185,
        scale: isBg ? 0.45 + Math.random() * 0.45 : 0.85 + Math.random() * 0.85,
        growth: isBg ? 0.15 : 0.55,
        flapSpeed: 20 + Math.random() * 14,
        flapPhase: Math.random() * Math.PI * 2,
        delay: 0.15 + Math.random() * 0.20,
        life: 0.55 + Math.random() * 0.22,
        facingRight: Math.cos(baseAng) >= 0,
      });
    }

    // 8 GIANT FOREGROUND CAMERA-SWOOP CROWS!
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const ang = (i / 8) * Math.PI * 2 + 0.35;
      this.crows.push({
        layer: 2,
        x0: cx + (Math.random() - 0.5) * width * 0.16,
        y0: cy + (Math.random() - 0.5) * height * 0.16,
        vx: (side * (0.68 + Math.random() * 0.52) + Math.cos(ang) * 0.2) * width,
        vy: (Math.sin(ang) * 0.45 - 0.12) * height,
        curve: side * (80 + Math.random() * 90),
        scale: 1.25 + Math.random() * 0.55,
        growth: 2.35, // Zooms straight toward the camera lens!
        flapSpeed: 17 + Math.random() * 9,
        flapPhase: Math.random() * Math.PI * 2,
        delay: 0.20 + i * 0.045,
        life: 0.46 + Math.random() * 0.14,
        facingRight: side > 0,
      });
    }

    // 3. Dark obsidian feathers fluttering dramatically through the room
    const featherCount = Math.round(85 * Math.max(0.45, qualityScale));
    this.feathers = [];
    for (let i = 0; i < featherCount; i++) {
      this.feathers.push({
        x0: cx + (Math.random() - 0.5) * width * 0.85,
        y0: Math.random() * height * 0.72,
        vx: (Math.random() - 0.5) * 240,
        vy: 55 + Math.random() * 165,
        swayAmp: 22 + Math.random() * 44,
        swayFreq: 4 + Math.random() * 5,
        rot0: Math.random() * Math.PI * 2,
        rotSpd: (Math.random() - 0.5) * 6.5,
        size: 11 + Math.random() * 16,
        delay: 0.16 + Math.random() * 0.28,
        life: 0.55 + Math.random() * 0.35,
        redRim: Math.random() > 0.62,
      });
    }
  }

  _drawItachiMangekyo(ctx, cx, cy, r, rot, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = alpha;

    // Dramatic horizontal crimson Sharingan eye flare streak!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flare = ctx.createLinearGradient(-r * 6.5, 0, r * 6.5, 0);
    flare.addColorStop(0, 'rgba(220, 38, 38, 0)');
    flare.addColorStop(0.35, 'rgba(239, 68, 68, 0.55)');
    flare.addColorStop(0.5, 'rgba(255, 220, 220, 0.95)');
    flare.addColorStop(0.65, 'rgba(239, 68, 68, 0.55)');
    flare.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = flare;
    ctx.fillRect(-r * 6.5, -r * 0.16, r * 13, r * 0.32);
    ctx.restore();

    ctx.rotate(rot);

    // Blood-red iris
    const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    grad.addColorStop(0, '#090408');
    grad.addColorStop(0.24, '#ef4444');
    grad.addColorStop(0.75, '#b91c1c');
    grad.addColorStop(1, '#09090b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(2.5, r * 0.09);
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 24;
    ctx.stroke();

    // Itachi's signature curved 3-blade black Mangekyo pinwheel!
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#050508';
    for (let k = 0; k < 3; k++) {
      ctx.save();
      ctx.rotate((k * Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.14);
      ctx.bezierCurveTo(r * 0.45, -r * 0.65, r * 0.96, -r * 0.25, r * 0.86, r * 0.18);
      ctx.bezierCurveTo(r * 0.52, r * 0.02, r * 0.28, r * 0.15, r * 0.14, r * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Center glowing crimson pinpoint
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCrow(ctx, x, y, prevX, prevY, scale, flap, facingRight, headingAng, alpha, isHero) {
    ctx.save();

    // Glowing Uchiha crimson eye trail streaking behind fast crows!
    if (isHero || scale > 1.0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(239, 68, 68, ${(alpha * (isHero ? 0.85 : 0.45)).toFixed(3)})`;
      ctx.lineWidth = Math.max(2, scale * (isHero ? 3.2 : 1.8));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(x + (facingRight ? 14 : -14) * scale, y - 1.5 * scale);
      ctx.stroke();
      ctx.restore();
    }

    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(headingAng * 0.28);
    ctx.scale(facingRight ? scale : -scale, scale);

    const wingLift = Math.sin(flap);
    const rimColor = isHero ? 'rgba(239, 68, 68, 0.55)' : 'rgba(148, 163, 184, 0.36)';

    // Back wing
    ctx.fillStyle = '#050509';
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.quadraticCurveTo(-20, -34 * wingLift - 12, -44, -24 * wingLift - 6);
    ctx.lineTo(-32, -12 * wingLift - 2);
    ctx.quadraticCurveTo(-18, -3 * wingLift, -4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sleek aggressive crow body, sharp tail fan & beak
    ctx.fillStyle = '#07070c';
    ctx.beginPath();
    ctx.moveTo(-30, 5);
    ctx.lineTo(-16, 0);
    ctx.quadraticCurveTo(3, -8, 17, -2);
    ctx.lineTo(27, 1.5);
    ctx.lineTo(16, 5);
    ctx.quadraticCurveTo(2, 10, -16, 8);
    ctx.lineTo(-31, 13);
    ctx.lineTo(-24, 7);
    ctx.closePath();
    ctx.fill();

    // Sweeping front wing with jagged dramatic primary feathers
    ctx.fillStyle = '#0d0d16';
    ctx.beginPath();
    ctx.moveTo(-2, -1);
    ctx.quadraticCurveTo(6, -38 * wingLift - 8, -26, -42 * wingLift - 5);
    ctx.lineTo(-16, -24 * wingLift - 1);
    ctx.lineTo(-30, -20 * wingLift + 3);
    ctx.lineTo(-15, -10 * wingLift + 3);
    ctx.quadraticCurveTo(-6, 5, 4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Blazing crimson Uchiha eye + tiny horizontal glow
    ctx.fillStyle = '#ff2a2a';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = isHero ? 14 : 7;
    ctx.beginPath();
    ctx.arc(15, -1.5, isHero ? 2.4 : 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawFeather(ctx, f, progress) {
    if (progress < f.delay) return;
    const age = (progress - f.delay) / f.life;
    if (age >= 1) return;

    const x = f.x0 + f.vx * age + Math.sin(age * f.swayFreq + f.rot0) * f.swayAmp;
    const y = f.y0 + f.vy * age;
    const rot = f.rot0 + f.rotSpd * age;
    const flip = Math.max(0.25, Math.abs(Math.cos(age * 7 + f.rot0)));
    const alpha = age < 0.72 ? 0.94 : Math.max(0, (1 - age) / 0.28);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(1, flip);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#09090f';
    ctx.strokeStyle = f.redRim ? 'rgba(239, 68, 68, 0.55)' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.2;
    const s = f.size;
    ctx.beginPath();
    ctx.moveTo(-s, 0);
    ctx.quadraticCurveTo(0, -s * 0.38, s, 0);
    ctx.quadraticCurveTo(0, s * 0.34, -s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  render(ctx, progress) {
    const { width, height, cx, cy, eyeY } = this;

    // Dramatic impact tremor right on the crow explosion (0.14..0.34)
    ctx.save();
    if (progress > 0.13 && progress < 0.34) {
      const sh = Math.sin(((progress - 0.13) / 0.21) * Math.PI) * 9;
      ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    }

    // 1. Clean empty-room background
    ctx.drawImage(this.bgCanvas, 0, 0, width, height);

    // 2. DRAMATIC TSUKUYOMI BLOOD-MOON ATMOSPHERE (0.00 - 0.84)
    if (progress < 0.86) {
      let env = 0;
      if (progress < 0.12) env = progress / 0.12;
      else if (progress < 0.58) env = 1;
      else env = Math.max(0, 1 - (progress - 0.58) / 0.28);

      // Deep dark crimson-noir genjutsu sky wash
      ctx.fillStyle = `rgba(18, 4, 8, ${(env * 0.54).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);

      // Looming glowing Tsukuyomi Blood Moon behind your silhouette!
      const moonR = Math.min(width, height) * 0.34;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const halo = ctx.createRadialGradient(cx, eyeY, moonR * 0.4, cx, eyeY, moonR * 2.0);
      halo.addColorStop(0, `rgba(220, 38, 38, ${(env * 0.52).toFixed(3)})`);
      halo.addColorStop(0.5, `rgba(153, 27, 27, ${(env * 0.26).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      // Crisp crimson moon disc
      ctx.save();
      ctx.globalAlpha = env * 0.36;
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(cx, eyeY, moonR * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Heavy crimson outer vignette
      const vig = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.18, width * 0.5, height * 0.5, width * 0.72);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, `rgba(127, 29, 29, ${(env * 0.65).toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }

    // 3. Person silhouette turns rapidly into ink-black genjutsu shadow & shatters into crows (0.00..0.34)
    if (progress < 0.36) {
      const darkT = Math.max(0, Math.min(1, (progress - 0.06) / 0.14));
      const fadeOut = progress < 0.18 ? 1 : Math.max(0, 1 - (progress - 0.18) / 0.18);

      ctx.save();
      ctx.globalAlpha = fadeOut * (1 - darkT * 0.85);
      ctx.drawImage(this.personCanvas, 0, 0, width, height);
      if (darkT > 0.01) {
        ctx.globalAlpha = fadeOut * darkT;
        ctx.drawImage(this.darkSil, 0, 0, width, height);
      }
      ctx.restore();
    }

    // 4. Ink-black genjutsu smoke plumes bursting from body (0.14..0.68)
    for (const sm of this.smoke) {
      if (progress < sm.delay) continue;
      const age = (progress - sm.delay) / sm.life;
      if (age >= 1) continue;
      const exp = 1 - Math.pow(1 - Math.min(1, age * 1.8), 3);
      const sx = sm.x0 + sm.vx * exp;
      const sy = sm.y0 + sm.vy * exp;
      const rad = sm.r * (0.5 + exp * 1.15);
      const alpha = (age < 0.35 ? age / 0.35 : (1 - age) / 0.65) * 0.62;

      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
      sg.addColorStop(0, `rgba(12, 4, 10, ${alpha.toFixed(3)})`);
      sg.addColorStop(0.65, `rgba(69, 10, 18, ${(alpha * 0.55).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Itachi's Mangekyo Sharingan dramatic lock-on glint (0.02..0.28)
    if (progress > 0.01 && progress < 0.30) {
      const st = (progress - 0.01) / 0.29;
      const a = st < 0.25 ? st / 0.25 : Math.max(0, 1 - (st - 0.25) / 0.75);
      const r = Math.min(width, height) * (0.09 + Math.sin(st * Math.PI) * 0.05);
      this._drawItachiMangekyo(ctx, cx, eyeY, r, progress * 6.5, a * 0.95);
    }

    // 6. Drifting obsidian feathers (behind foreground crows)
    for (let i = 0; i < this.feathers.length; i++) {
      this._drawFeather(ctx, this.feathers[i], progress);
    }

    // 7. 52 Multi-Depth Flapping Obsidian Crows (rendered back -> mid -> GIANT hero foreground swoopers!)
    for (let layer = 0; layer <= 2; layer++) {
      for (let i = 0; i < this.crows.length; i++) {
        const c = this.crows[i];
        if (c.layer !== layer || progress < c.delay) continue;
        const age = (progress - c.delay) / c.life;
        if (age >= 1.12) continue;

        const fly = Math.pow(age, 1.16);
        const prevFly = Math.pow(Math.max(0, age - 0.065), 1.16);
        const x = c.x0 + c.vx * fly;
        const y = c.y0 + c.vy * fly + Math.sin(age * Math.PI) * c.curve;
        const prevX = c.x0 + c.vx * prevFly;
        const prevY = c.y0 + c.vy * prevFly + Math.sin(Math.max(0, age - 0.065) * Math.PI) * c.curve;

        const popIn = Math.min(1, age * 7);
        const fadeOut = age > 0.80 ? Math.max(0, 1 - (age - 0.80) / 0.32) : 1;
        const sc = c.scale * (0.45 + popIn * 0.55) * (1 + Math.pow(age, 1.25) * c.growth);
        const heading = Math.atan2(c.vy, Math.abs(c.vx));

        this._drawCrow(
          ctx,
          x,
          y,
          prevX,
          prevY,
          sc,
          progress * c.flapSpeed + c.flapPhase,
          c.facingRight,
          heading,
          popIn * fadeOut,
          layer === 2
        );
      }
    }

    // 8. Sharp crimson Sharingan flash burst right on the crow detonation (0.12..0.24)
    if (progress > 0.12 && progress < 0.25) {
      const f = Math.sin(((progress - 0.12) / 0.13) * Math.PI);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(220, 38, 38, ${(f * 0.38).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    ctx.restore();
  }
}
