// Procedural WebAudio SFX synthesizer + optional Meet microphone stream mixer.
// Zero external audio files — 100% CSP/Trusted-Types safe.

export class SfxEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.micMixDest = null;
    this.micSource = null;
    this.micGain = null;
    this.sfxMicBus = null;
    this.sfxLocalBus = null;
    this.wrappedAudioTrack = null;
    this.rawAudioTrack = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.sfxLocalBus = this.ctx.createGain();
      this.sfxLocalBus.gain.value = 0.7;
      this.sfxLocalBus.connect(this.ctx.destination);

      this.sfxMicBus = this.ctx.createGain();
      this.sfxMicBus.gain.value = 0.75;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // Wrap an outgoing microphone stream so SFX can be mixed directly into Google Meet's audio track.
  wrapMicStream(rawStream) {
    const audioTracks = rawStream.getAudioTracks();
    if (!audioTracks.length) return null;

    try {
      const ctx = this.ensureContext();
      if (!ctx) return null;

      this.rawAudioTrack = audioTracks[0];
      const micOnlyStream = new MediaStream([this.rawAudioTrack]);

      this.micSource = ctx.createMediaStreamSource(micOnlyStream);
      this.micGain = ctx.createGain();
      this.micGain.gain.value = 1.0;

      this.micMixDest = ctx.createMediaStreamDestination();
      this.micSource.connect(this.micGain);
      this.micGain.connect(this.micMixDest);
      this.sfxMicBus.connect(this.micMixDest);

      const mixedTrack = this.micMixDest.stream.getAudioTracks()[0];
      this.wrappedAudioTrack = mixedTrack;

      // Forward stop() so Meet cleanly releases the real mic
      const origStop = mixedTrack.stop.bind(mixedTrack);
      const rawTrack = this.rawAudioTrack;
      mixedTrack.stop = () => {
        try { rawTrack.stop(); } catch (_) {}
        try { origStop(); } catch (_) {}
      };

      // Preserve getSettings / applyConstraints compatibility
      if (rawTrack.getSettings) {
        const origGetSettings = mixedTrack.getSettings.bind(mixedTrack);
        mixedTrack.getSettings = () => ({
          ...origGetSettings(),
          deviceId: rawTrack.getSettings().deviceId,
        });
      }

      // Mirror enabled mute state onto mic gain so Meet's mute button still mutes the mic!
      let enabledVal = true;
      Object.defineProperty(mixedTrack, 'enabled', {
        configurable: true,
        get: () => enabledVal,
        set: (v) => {
          enabledVal = Boolean(v);
          rawTrack.enabled = enabledVal;
          if (this.micGain && this.ctx) {
            this.micGain.gain.setValueAtTime(enabledVal ? 1.0 : 0.0, this.ctx.currentTime);
          }
        },
      });

      return mixedTrack;
    } catch (err) {
      console.warn('[MeetVanish] Mic audio wrap skipped, using raw mic:', err);
      return null;
    }
  }

  getNoiseBuffer(ctx) {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  getMasterOutput(config = {}) {
    const ctx = this.ensureContext();
    if (!ctx) return null;

    const vol = Math.max(0, Math.min(1, config.sfxVolume ?? 0.75));
    const out = ctx.createGain();
    out.gain.value = vol;

    if (config.sfxLocalPreview !== false && this.sfxLocalBus) {
      out.connect(this.sfxLocalBus);
    }
    if (config.sfxIntoMic !== false && this.sfxMicBus && this.micMixDest) {
      out.connect(this.sfxMicBus);
    }
    return { ctx, out };
  }

  play(effectId, config = {}) {
    if (config.sfxEnabled === false) return;
    const bus = this.getMasterOutput(config);
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime + 0.01;

    switch (effectId) {
      case 'thanos':
        this._playThanos(ctx, out, now);
        break;
      case 'ranger':
        this._playRanger(ctx, out, now);
        break;
      case 'anime':
        this._playAnime(ctx, out, now, config.animeDropLog !== false);
        break;
      case 'matrix':
        this._playMatrix(ctx, out, now);
        break;
      case 'crt':
        this._playCrt(ctx, out, now);
        break;
      case 'portal':
        this._playPortal(ctx, out, now);
        break;
      case 'shatter':
        this._playShatter(ctx, out, now);
        break;
      case 'dbz':
        this._playDbz(ctx, out, now);
        break;
      case 'beam':
        this._playBeam(ctx, out, now);
        break;
      case 'blackhole':
        this._playBlackHole(ctx, out, now);
        break;
      case 'kamui':
        this._playKamui(ctx, out, now);
        break;
      case 'crows':
        this._playCrows(ctx, out, now);
        break;
      case 'hollow':
        this._playHollow(ctx, out, now);
        break;
      case 'slash':
        this._playSlash(ctx, out, now);
        break;
      case 'hinokami':
        this._playHinokami(ctx, out, now);
        break;
      case 'thunderclap':
        this._playThunderclap(ctx, out, now);
        break;
      case 'sao':
        this._playSao(ctx, out, now);
        break;
      case 'hiraishin':
        this._playHiraishin(ctx, out, now);
        break;
      case 'reappear':
        this._playReappear(ctx, out, now);
        break;
      case 'countdown':
        this._playBeep(ctx, out, now, 880, 0.07, 0.25);
        break;
      case 'shutter':
        this._playShutter(ctx, out, now);
        break;
      default:
        break;
    }
  }

  _playBeep(ctx, out, t, freq, dur, gainVal) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainVal, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _playShutter(ctx, out, t) {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, t);
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(t);
    src.stop(t + 0.11);
  }

  _playThanos(ctx, out, t) {
    // 1. Sharp metallic finger snap transient
    const snapNoise = ctx.createBufferSource();
    snapNoise.buffer = this.getNoiseBuffer(ctx);
    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(2600, t);
    snapFilter.Q.value = 3.2;
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.9, t);
    snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    snapNoise.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(out);
    snapNoise.start(t);
    snapNoise.stop(t + 0.09);

    // Snap woody click resonance
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1450, t);
    clickOsc.frequency.exponentialRampToValueAtTime(340, t + 0.045);
    clickGain.gain.setValueAtTime(0.55, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    clickOsc.connect(clickGain);
    clickGain.connect(out);
    clickOsc.start(t);
    clickOsc.stop(t + 0.07);

    // 2. Cosmic bass drop shockwave
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, t + 0.02);
    sub.frequency.exponentialRampToValueAtTime(32, t + 1.15);
    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.65, t + 0.05);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 1.3);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(t);
    sub.stop(t + 1.35);

    // 3. Swirling ash/dust wind sweep
    const wind = ctx.createBufferSource();
    wind.buffer = this.getNoiseBuffer(ctx);
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(600, t + 0.15);
    windFilter.frequency.exponentialRampToValueAtTime(3600, t + 1.5);
    windFilter.frequency.exponentialRampToValueAtTime(900, t + 2.8);
    windFilter.Q.value = 1.8;

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.001, t + 0.1);
    windGain.gain.linearRampToValueAtTime(0.32, t + 0.65);
    windGain.gain.exponentialRampToValueAtTime(0.001, t + 2.85);

    wind.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(out);
    wind.start(t + 0.08);
    wind.stop(t + 2.95);
  }

  _playRanger(ctx, out, t) {
    // Classic 5-note communicator chirp (beep-beep-beep-beep-BEEP!)
    const notes = [
      { dt: 0.00, f: 1568, d: 0.065 },
      { dt: 0.09, f: 1568, d: 0.065 },
      { dt: 0.18, f: 1397, d: 0.065 },
      { dt: 0.27, f: 1568, d: 0.065 },
      { dt: 0.36, f: 2093, d: 0.14 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(n.f, t + n.dt);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3800;
      g.gain.setValueAtTime(0.001, t + n.dt);
      g.gain.linearRampToValueAtTime(0.22, t + n.dt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + n.dt + n.d);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(t + n.dt);
      osc.stop(t + n.dt + n.d + 0.02);
    }

    // Rising plasma teleport beam with rapid FM shimmer
    const beamStart = t + 0.45;
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const beamGain = ctx.createGain();

    carrier.type = 'sawtooth';
    carrier.frequency.setValueAtTime(220, beamStart);
    carrier.frequency.exponentialRampToValueAtTime(1950, beamStart + 1.25);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(28, beamStart);
    mod.frequency.linearRampToValueAtTime(64, beamStart + 1.25);
    modGain.gain.setValueAtTime(90, beamStart);
    modGain.gain.linearRampToValueAtTime(240, beamStart + 1.25);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(800, beamStart);
    bp.frequency.exponentialRampToValueAtTime(3200, beamStart + 1.25);
    bp.Q.value = 2.0;

    beamGain.gain.setValueAtTime(0.001, beamStart);
    beamGain.gain.linearRampToValueAtTime(0.38, beamStart + 0.2);
    beamGain.gain.setValueAtTime(0.38, beamStart + 1.05);
    beamGain.gain.exponentialRampToValueAtTime(0.001, beamStart + 1.55);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(bp);
    bp.connect(beamGain);
    beamGain.connect(out);

    mod.start(beamStart);
    carrier.start(beamStart);
    mod.stop(beamStart + 1.6);
    carrier.stop(beamStart + 1.6);
  }

  _playAnime(ctx, out, t, dropLog) {
    // 1. Anime metallic "SHING!" glint
    const shing = ctx.createOscillator();
    const shingGain = ctx.createGain();
    shing.type = 'sine';
    shing.frequency.setValueAtTime(2800, t);
    shing.frequency.exponentialRampToValueAtTime(4200, t + 0.14);
    shingGain.gain.setValueAtTime(0.001, t);
    shingGain.gain.linearRampToValueAtTime(0.26, t + 0.015);
    shingGain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    shing.connect(shingGain);
    shingGain.connect(out);
    shing.start(t);
    shing.stop(t + 0.21);

    // 2. Classic punchy "POOF!" smoke burst
    const poofTime = t + 0.14;
    const thump = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(220, poofTime);
    thump.frequency.exponentialRampToValueAtTime(52, poofTime + 0.22);
    thumpGain.gain.setValueAtTime(0.7, poofTime);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, poofTime + 0.26);
    thump.connect(thumpGain);
    thumpGain.connect(out);
    thump.start(poofTime);
    thump.stop(poofTime + 0.28);

    const puff = ctx.createBufferSource();
    puff.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, poofTime);
    lp.frequency.exponentialRampToValueAtTime(380, poofTime + 0.65);
    const puffGain = ctx.createGain();
    puffGain.gain.setValueAtTime(0.55, poofTime);
    puffGain.gain.exponentialRampToValueAtTime(0.001, poofTime + 0.7);
    puff.connect(lp);
    lp.connect(puffGain);
    puffGain.connect(out);
    puff.start(poofTime);
    puff.stop(poofTime + 0.72);

    // 3. Wooden Kawarimi log *clunk-bounce*
    if (dropLog) {
      const knocks = [
        { dt: 0.48, freq: 310, vol: 0.42 },
        { dt: 0.64, freq: 345, vol: 0.22 },
      ];
      for (const k of knocks) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(k.freq, t + k.dt);
        osc.frequency.exponentialRampToValueAtTime(k.freq * 0.55, t + k.dt + 0.08);
        g.gain.setValueAtTime(k.vol, t + k.dt);
        g.gain.exponentialRampToValueAtTime(0.001, t + k.dt + 0.09);
        osc.connect(g);
        g.connect(out);
        osc.start(t + k.dt);
        osc.stop(t + k.dt + 0.11);
      }
    }
  }

  _playMatrix(ctx, out, t) {
    // Glitch stutter burst
    const glitch = ctx.createBufferSource();
    glitch.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, t);
    bp.Q.value = 6.0;
    const gg = ctx.createGain();
    gg.gain.setValueAtTime(0.38, t);
    gg.gain.setValueAtTime(0.05, t + 0.06);
    gg.gain.setValueAtTime(0.42, t + 0.1);
    gg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    glitch.connect(bp);
    bp.connect(gg);
    gg.connect(out);
    glitch.start(t);
    glitch.stop(t + 0.3);

    // Cascading digital data-stream arpeggio
    const freqs = [1760, 1568, 1318, 1175, 988, 880, 784, 659, 523, 440, 330, 220];
    freqs.forEach((f, idx) => {
      const start = t + 0.14 + idx * 0.11;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, start);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(start);
      osc.stop(start + 0.18);
    });

    // Low synth power-down hum
    const hum = ctx.createOscillator();
    const humG = ctx.createGain();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(110, t + 0.2);
    hum.frequency.exponentialRampToValueAtTime(38, t + 2.0);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 320;
    humG.gain.setValueAtTime(0.001, t + 0.2);
    humG.gain.linearRampToValueAtTime(0.24, t + 0.45);
    humG.gain.exponentialRampToValueAtTime(0.001, t + 2.1);
    hum.connect(lp);
    lp.connect(humG);
    humG.connect(out);
    hum.start(t + 0.2);
    hum.stop(t + 2.15);
  }

  _playCrt(ctx, out, t) {
    // Mechanical power switch clack
    const clack = ctx.createBufferSource();
    clack.buffer = this.getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.55, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    clack.connect(hp);
    hp.connect(cg);
    cg.connect(out);
    clack.start(t);
    clack.stop(t + 0.05);

    // Classic high-voltage CRT flyback collapse whine
    const whine = ctx.createOscillator();
    const wg = ctx.createGain();
    whine.type = 'sine';
    whine.frequency.setValueAtTime(5200, t + 0.03);
    whine.frequency.exponentialRampToValueAtTime(140, t + 0.72);
    wg.gain.setValueAtTime(0.001, t + 0.02);
    wg.gain.linearRampToValueAtTime(0.24, t + 0.05);
    wg.gain.exponentialRampToValueAtTime(0.001, t + 0.78);
    whine.connect(wg);
    wg.connect(out);
    whine.start(t + 0.02);
    whine.stop(t + 0.82);

    // Soft static discharge pop
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(180, t + 0.04);
    thud.frequency.exponentialRampToValueAtTime(42, t + 0.3);
    tg.gain.setValueAtTime(0.45, t + 0.04);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    thud.connect(tg);
    tg.connect(out);
    thud.start(t + 0.04);
    thud.stop(t + 0.38);
  }

  _playPortal(ctx, out, t) {
    // Swirling fiery crackle whoosh
    const fire = ctx.createBufferSource();
    fire.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, t);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 1.1);
    bp.frequency.exponentialRampToValueAtTime(700, t + 2.25);
    bp.Q.value = 1.6;
    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.001, t);
    fg.gain.linearRampToValueAtTime(0.45, t + 0.35);
    fg.gain.setValueAtTime(0.42, t + 1.85);
    fg.gain.exponentialRampToValueAtTime(0.001, t + 2.38);
    fire.connect(bp);
    bp.connect(fg);
    fg.connect(out);
    fire.start(t);
    fire.stop(t + 2.45);

    // Mystic crystalline rotating chime harmonics
    const freqs = [392, 587.3, 880];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.linearRampToValueAtTime(f * 1.12, t + 1.8);
      lfo.frequency.value = 7 + idx * 2.5;
      lfoG.gain.value = 18;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.25);
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);
      osc.connect(g);
      g.connect(out);
      lfo.start(t);
      osc.start(t);
      lfo.stop(t + 2.3);
      osc.stop(t + 2.3);
    });

    // Portal snap-shut resonant FWOMP!
    const snapT = t + 2.18;
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(195, snapT);
    sub.frequency.exponentialRampToValueAtTime(36, snapT + 0.28);
    sg.gain.setValueAtTime(0.65, snapT);
    sg.gain.exponentialRampToValueAtTime(0.001, snapT + 0.32);
    sub.connect(sg);
    sg.connect(out);
    sub.start(snapT);
    sub.stop(snapT + 0.36);
  }

  _playShatter(ctx, out, t) {
    // 1. Crisp crystal crack fracture at t = 0
    const crack = ctx.createBufferSource();
    crack.buffer = this.getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.6, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    crack.connect(hp);
    hp.connect(cg);
    cg.connect(out);
    crack.start(t);
    crack.stop(t + 0.1);

    // High crystalline ping
    const ping = ctx.createOscillator();
    const pg = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(3400, t);
    ping.frequency.exponentialRampToValueAtTime(2200, t + 0.2);
    pg.gain.setValueAtTime(0.24, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    ping.connect(pg);
    pg.connect(out);
    ping.start(t);
    ping.stop(t + 0.26);

    // 2. Full Mirror Dimension glass burst + tinkling falling shards at t = 0.62s!
    const burstT = t + 0.62;
    const burst = ctx.createBufferSource();
    burst.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(4200, burstT);
    bp.Q.value = 0.9;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.72, burstT);
    bg.gain.exponentialRampToValueAtTime(0.001, burstT + 0.45);
    burst.connect(bp);
    bp.connect(bg);
    bg.connect(out);
    burst.start(burstT);
    burst.stop(burstT + 0.48);

    // Cascading metallic glass shard chimes
    const glassFreqs = [4186, 3520, 4698, 2960, 5274, 3136, 3951, 2637, 4434];
    glassFreqs.forEach((f, idx) => {
      const st = burstT + idx * 0.085 + (idx % 2) * 0.02;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.14 * (1 - idx / 12), st + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.26);
      o.connect(g);
      g.connect(out);
      o.start(st);
      o.stop(st + 0.28);
    });
  }

  _playDbz(ctx, out, t) {
    // 1. Roaring Super Saiyan aura wind + low harmonic surge (0..1.4s)
    const aura = ctx.createBufferSource();
    aura.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(280, t);
    lp.frequency.exponentialRampToValueAtTime(920, t + 1.35);
    lp.Q.value = 1.4;
    const ag = ctx.createGain();
    ag.gain.setValueAtTime(0.001, t);
    ag.gain.linearRampToValueAtTime(0.55, t + 0.25);
    ag.gain.setValueAtTime(0.52, t + 1.35);
    ag.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
    aura.connect(lp);
    lp.connect(ag);
    ag.connect(out);
    aura.start(t);
    aura.stop(t + 1.55);

    // Crackling bio-lightning zaps during aura
    for (let i = 0; i < 4; i++) {
      const zt = t + 0.22 + i * 0.31;
      const zap = ctx.createOscillator();
      const zg = ctx.createGain();
      zap.type = 'sawtooth';
      zap.frequency.setValueAtTime(2400 + i * 320, zt);
      zap.frequency.exponentialRampToValueAtTime(620, zt + 0.06);
      zg.gain.setValueAtTime(0.16, zt);
      zg.gain.exponentialRampToValueAtTime(0.001, zt + 0.07);
      zap.connect(zg);
      zg.connect(out);
      zap.start(zt);
      zap.stop(zt + 0.09);
    }

    // 2. Classic DBZ Instant Transmission (Shunkan Ido) ZWOOP-POP at t = 1.42s!
    const zipT = t + 1.42;
    const zip = ctx.createOscillator();
    const zipG = ctx.createGain();
    zip.type = 'sine';
    zip.frequency.setValueAtTime(720, zipT);
    zip.frequency.exponentialRampToValueAtTime(3600, zipT + 0.08);
    zip.frequency.exponentialRampToValueAtTime(140, zipT + 0.22);
    zipG.gain.setValueAtTime(0.001, zipT);
    zipG.gain.linearRampToValueAtTime(0.58, zipT + 0.02);
    zipG.gain.exponentialRampToValueAtTime(0.001, zipT + 0.28);
    zip.connect(zipG);
    zipG.connect(out);
    zip.start(zipT);
    zip.stop(zipT + 0.32);
  }

  _playBeam(ctx, out, t) {
    // Classic Star Trek shimmering multi-harmonic bell/chime transporter sweep
    const harmonics = [523.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
    harmonics.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      const g = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 0.94, t);
      osc.frequency.linearRampToValueAtTime(f * 1.08, t + 2.45);

      lfo.type = 'sine';
      lfo.frequency.value = 11 + idx * 3.1;
      lfoG.gain.value = 14 + idx * 4;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.10 / (1 + idx * 0.22), t + 0.45);
      g.gain.setValueAtTime(0.10 / (1 + idx * 0.22), t + 1.75);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.55);

      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);
      osc.connect(g);
      g.connect(out);
      lfo.start(t);
      osc.start(t);
      lfo.stop(t + 2.6);
      osc.stop(t + 2.6);
    });
  }

  _playBlackHole(ctx, out, t) {
    // Deep interstellar gravity sub-bass rumble + pitch bend inward
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(74, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 2.25);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, t);
    lp.frequency.exponentialRampToValueAtTime(620, t + 2.25);
    subG.gain.setValueAtTime(0.001, t);
    subG.gain.linearRampToValueAtTime(0.42, t + 0.4);
    subG.gain.setValueAtTime(0.45, t + 2.25);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 2.65);
    sub.connect(lp);
    lp.connect(subG);
    subG.connect(out);
    sub.start(t);
    sub.stop(t + 2.7);

    // Accelerating Doppler spiral whine
    const spiral = ctx.createOscillator();
    const spG = ctx.createGain();
    spiral.type = 'sine';
    spiral.frequency.setValueAtTime(180, t + 0.2);
    spiral.frequency.exponentialRampToValueAtTime(1650, t + 2.48);
    spG.gain.setValueAtTime(0.001, t + 0.2);
    spG.gain.linearRampToValueAtTime(0.18, t + 1.4);
    spG.gain.exponentialRampToValueAtTime(0.001, t + 2.62);
    spiral.connect(spG);
    spG.connect(out);
    spiral.start(t + 0.2);
    spiral.stop(t + 2.66);

    // Vacuum Hawking implosion SNAP at t = 2.55s!
    const popT = t + 2.55;
    const pop = ctx.createOscillator();
    const popG = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(240, popT);
    pop.frequency.exponentialRampToValueAtTime(28, popT + 0.26);
    popG.gain.setValueAtTime(0.75, popT);
    popG.gain.exponentialRampToValueAtTime(0.001, popT + 0.30);
    pop.connect(popG);
    popG.connect(out);
    pop.start(popT);
    pop.stop(popT + 0.34);
  }

  _playKamui(ctx, out, t) {
    // Eerie Mangekyo chime
    const chime = ctx.createOscillator();
    const cg = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(1920, t);
    chime.frequency.exponentialRampToValueAtTime(1240, t + 0.38);
    cg.gain.setValueAtTime(0.001, t);
    cg.gain.linearRampToValueAtTime(0.24, t + 0.02);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    chime.connect(cg);
    cg.connect(out);
    chime.start(t);
    chime.stop(t + 0.45);

    // Swirling Kamui spacetime vacuum suction
    const swirl = ctx.createBufferSource();
    swirl.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320, t + 0.12);
    bp.frequency.exponentialRampToValueAtTime(2400, t + 1.95);
    bp.Q.value = 3.6;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, t + 0.12);
    sg.gain.linearRampToValueAtTime(0.45, t + 0.6);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 2.25);
    swirl.connect(bp);
    bp.connect(sg);
    sg.connect(out);
    swirl.start(t + 0.12);
    swirl.stop(t + 2.3);

    // Pinch-out dimensional snap at t = 2.08s
    const snap = ctx.createOscillator();
    const sng = ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(840, t + 2.08);
    snap.frequency.exponentialRampToValueAtTime(65, t + 2.28);
    sng.gain.setValueAtTime(0.55, t + 2.08);
    sng.gain.exponentialRampToValueAtTime(0.001, t + 2.32);
    snap.connect(sng);
    sng.connect(out);
    snap.start(t + 2.08);
    snap.stop(t + 2.36);
  }

  _playCrows(ctx, out, t) {
    // 1. Deep ominous Tsukuyomi temple bell / sub-gong drop!
    const gong = ctx.createOscillator();
    const gg = ctx.createGain();
    gong.type = 'sine';
    gong.frequency.setValueAtTime(118, t);
    gong.frequency.exponentialRampToValueAtTime(42, t + 1.35);
    gg.gain.setValueAtTime(0.001, t);
    gg.gain.linearRampToValueAtTime(0.75, t + 0.03);
    gg.gain.exponentialRampToValueAtTime(0.001, t + 1.45);
    gong.connect(gg);
    gg.connect(out);
    gong.start(t);
    gong.stop(t + 1.5);

    // 2. Eerie Sharingan crystalline chime glint
    this._playBeep(ctx, out, t + 0.04, 2489, 0.24, 0.24);
    this._playBeep(ctx, out, t + 0.12, 1864, 0.30, 0.16);

    // 3. Layered echoing chorus of dramatic crow caws (close + distant!)
    const caws = [
      { dt: 0.34, f: 590, vol: 0.34, dur: 0.28 },
      { dt: 0.46, f: 685, vol: 0.30, dur: 0.26 },
      { dt: 0.62, f: 520, vol: 0.36, dur: 0.30 },
      { dt: 0.85, f: 640, vol: 0.26, dur: 0.25 },
      { dt: 1.15, f: 550, vol: 0.22, dur: 0.28 },
      { dt: 1.85, f: 615, vol: 0.16, dur: 0.34 }, // haunting lone distant caw over empty chair!
    ];
    for (const c of caws) {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(c.f * 1.18, t + c.dt);
      osc.frequency.exponentialRampToValueAtTime(c.f * 0.72, t + c.dt + c.dur);
      bp.type = 'bandpass';
      bp.frequency.value = 1480;
      bp.Q.value = 3.0;
      g.gain.setValueAtTime(0.001, t + c.dt);
      g.gain.linearRampToValueAtTime(c.vol, t + c.dt + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + c.dt + c.dur);
      osc.connect(bp);
      bp.connect(g);
      g.connect(out);
      osc.start(t + c.dt);
      osc.stop(t + c.dt + c.dur + 0.04);
    }

    // 4. Heavy rushing storm of giant beating crow wings past the mic!
    const wing = ctx.createBufferSource();
    wing.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(1650, t + 0.32);
    lp.frequency.exponentialRampToValueAtTime(320, t + 2.35);
    lp.Q.value = 0.85;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, t + 0.30);
    wg.gain.linearRampToValueAtTime(0.60, t + 0.65);
    wg.gain.exponentialRampToValueAtTime(0.001, t + 2.45);
    wing.connect(lp);
    lp.connect(wg);
    wg.connect(out);
    wing.start(t + 0.30);
    wing.stop(t + 2.5);
  }

  _playHollow(ctx, out, t) {
    // Blue + Red dual cursed energy convergence tones (0..1.1s)
    [293.66, 440].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.75, t + 1.08);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.14);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 1.18);
    });

    // Hollow Purple massive erasure bass blast at t = 1.16s!
    const blastT = t + 1.16;
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, blastT);
    sub.frequency.exponentialRampToValueAtTime(28, blastT + 1.1);
    subG.gain.setValueAtTime(0.85, blastT);
    subG.gain.exponentialRampToValueAtTime(0.001, blastT + 1.2);
    sub.connect(subG);
    subG.connect(out);
    sub.start(blastT);
    sub.stop(blastT + 1.25);

    const roar = ctx.createBufferSource();
    roar.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600, blastT);
    bp.frequency.exponentialRampToValueAtTime(280, blastT + 1.2);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.55, blastT);
    rg.gain.exponentialRampToValueAtTime(0.001, blastT + 1.25);
    roar.connect(bp);
    bp.connect(rg);
    rg.connect(out);
    roar.start(blastT);
    roar.stop(blastT + 1.3);
  }

  _playSlash(ctx, out, t) {
    // 4 rapid katana blade slashes!
    for (let i = 0; i < 4; i++) {
      const st = t + 0.08 + i * 0.19;
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(3800 + i * 350, st);
      hp.Q.value = 2.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.55, st);
      ng.gain.exponentialRampToValueAtTime(0.001, st + 0.12);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(out);
      noise.start(st);
      noise.stop(st + 0.14);

      this._playBeep(ctx, out, st, 2600 + i * 320, 0.09, 0.16);
    }

    // Iconic sword-sheathe *CLICK* + shatter shimmer at t = 1.15s!
    const clickT = t + 1.12;
    this._playBeep(ctx, out, clickT, 4400, 0.045, 0.34);
    this._playBeep(ctx, out, clickT + 0.06, 1760, 0.45, 0.18);
  }

  _playHinokami(ctx, out, t) {
    // Taiko drum strike at start
    const drum = ctx.createOscillator();
    const dg = ctx.createGain();
    drum.type = 'sine';
    drum.frequency.setValueAtTime(145, t);
    drum.frequency.exponentialRampToValueAtTime(52, t + 0.32);
    dg.gain.setValueAtTime(0.72, t);
    dg.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    drum.connect(dg);
    dg.connect(out);
    drum.start(t);
    drum.stop(t + 0.42);

    // Roaring ukiyo-e fire cyclone whoosh
    const fire = ctx.createBufferSource();
    fire.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(420, t + 0.05);
    lp.frequency.exponentialRampToValueAtTime(1950, t + 1.1);
    lp.frequency.exponentialRampToValueAtTime(380, t + 2.35);
    lp.Q.value = 1.1;
    const fg = ctx.createGain();
    fg.gain.setValueAtTime(0.001, t);
    fg.gain.linearRampToValueAtTime(0.62, t + 0.35);
    fg.gain.exponentialRampToValueAtTime(0.001, t + 2.45);
    fire.connect(lp);
    lp.connect(fg);
    fg.connect(out);
    fire.start(t);
    fire.stop(t + 2.5);
  }

  _playThunderclap(ctx, out, t) {
    // Rising electric static charge (0..0.9s)
    for (let i = 0; i < 4; i++) {
      this._playBeep(ctx, out, t + i * 0.21, 1800 + i * 420, 0.06, 0.18);
    }

    // MASSIVE THUNDERCLAP BOOM + CRACKLE at t = 0.94s!
    const boomT = t + 0.94;
    const thunder = ctx.createBufferSource();
    thunder.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(5200, boomT);
    lp.frequency.exponentialRampToValueAtTime(190, boomT + 1.15);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.88, boomT);
    tg.gain.exponentialRampToValueAtTime(0.001, boomT + 1.22);
    thunder.connect(lp);
    lp.connect(tg);
    tg.connect(out);
    thunder.start(boomT);
    thunder.stop(boomT + 1.28);

    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, boomT);
    sub.frequency.exponentialRampToValueAtTime(32, boomT + 0.72);
    sg.gain.setValueAtTime(0.82, boomT);
    sg.gain.exponentialRampToValueAtTime(0.001, boomT + 0.8);
    sub.connect(sg);
    sg.connect(out);
    sub.start(boomT);
    sub.stop(boomT + 0.85);
  }

  _playSao(ctx, out, t) {
    // Classic holographic anime UI chime + ascending crystalline polygon cascade!
    this._playBeep(ctx, out, t, 1318.5, 0.12, 0.24);
    this._playBeep(ctx, out, t + 0.11, 1975.5, 0.18, 0.22);

    const notes = [1046.5, 1318.5, 1567.98, 2093, 2637, 3136, 3520, 4186];
    notes.forEach((f, idx) => {
      this._playBeep(ctx, out, t + 0.36 + idx * 0.14, f, 0.32, 0.14);
    });
  }

  _playHiraishin(ctx, out, t) {
    // Kunai metallic spin + thud
    this._playBeep(ctx, out, t + 0.05, 3100, 0.08, 0.22);
    this._playBeep(ctx, out, t + 0.48, 420, 0.09, 0.32);

    // Blinding Yellow Flash teleport ZWOOSH at t = 0.82s!
    const ft = t + 0.82;
    const flash = ctx.createOscillator();
    const fg = ctx.createGain();
    flash.type = 'sawtooth';
    flash.frequency.setValueAtTime(480, ft);
    flash.frequency.exponentialRampToValueAtTime(3400, ft + 0.12);
    flash.frequency.exponentialRampToValueAtTime(210, ft + 0.36);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    fg.gain.setValueAtTime(0.001, ft);
    fg.gain.linearRampToValueAtTime(0.46, ft + 0.03);
    fg.gain.exponentialRampToValueAtTime(0.001, ft + 0.44);
    flash.connect(lp);
    lp.connect(fg);
    fg.connect(out);
    flash.start(ft);
    flash.stop(ft + 0.48);
  }

  _playReappear(ctx, out, t) {
    // Bright ascending cinematic materialize whoosh + crisp arrival chime!
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, t);
    bp.frequency.exponentialRampToValueAtTime(2800, t + 0.58);
    bp.Q.value = 1.8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.36, t + 0.25);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    noise.start(t);
    noise.stop(t + 0.76);

    // Ascending luminous harmonic triad
    [523.25, 659.25, 1046.5].forEach((f, idx) => {
      this._playBeep(ctx, out, t + 0.16 + idx * 0.10, f, 0.26, 0.16);
    });
  }
}
