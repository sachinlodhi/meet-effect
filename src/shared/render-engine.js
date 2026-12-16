// Core 60fps Video Compositor, Effect State Machine, Segmentation & Gesture Orchestrator.
// Shared identically between the Google Meet Chrome Extension (MAIN world) and the Test Studio!

import { DEFAULT_CONFIG, EFFECT_MAP } from './constants.js';
import { SegmentationManager } from './segmentation.js';
import { GestureDetector } from './gesture-detector.js';
import { createEffect } from './effects/index.js';
import { ReappearEffect } from './effects/reappear.js';
import { detectHardwareProfile, resolveComputeProfile } from './hardware.js';

export class RenderEngine {
  constructor(options = {}) {
    this.config = { ...DEFAULT_CONFIG, ...(options.config || {}) };
    this.sfx = options.sfx || null;
    this.onStateChange = options.onStateChange || (() => {});
    this.onEffectFinished = options.onEffectFinished || (() => {});
    this.onMlFrameNeeded = options.onMlFrameNeeded || null;

    this.width = 640;
    this.height = 360;

    // Main output canvas (Meet captures this stream!)
    this.outputCanvas = options.outputCanvas || document.createElement('canvas');
    this.outputCanvas.width = this.width;
    this.outputCanvas.height = this.height;
    this.outputCtx = this.outputCanvas.getContext('2d', { alpha: false });

    // Frozen live frame scratch canvas (used to copy video frame once per tick)
    this.liveCanvas = document.createElement('canvas');
    this.liveCanvas.width = this.width;
    this.liveCanvas.height = this.height;
    this.liveCtx = this.liveCanvas.getContext('2d', { willReadFrequently: true });

    // Downscaled ML frame canvas (256x144 matches MediaPipe Selfie Segmenter native input!)
    this.mlCanvas = document.createElement('canvas');
    this.mlCanvas.width = 256;
    this.mlCanvas.height = 144;
    this.mlCtx = this.mlCanvas.getContext('2d', { willReadFrequently: true });

    this.segmentation = new SegmentationManager();
    this.gestures = new GestureDetector();
    this.hwProfile = detectHardwareProfile();
    this.computeProfile = resolveComputeProfile(this.config.computeMode, this.hwProfile);
    this.segmentation.useMaskBlur = this.computeProfile.useMaskBlur;

    this.source = null; // HTMLVideoElement or HTMLCanvasElement
    this.running = false;
    this.rafId = 0;

    // Playback state: 'idle' | 'delay' | 'playing' | 'vanished' | 'reappearing'
    this.phase = 'idle';
    this.activeEffectId = null;
    this.activeEffectInstance = null;
    this.lastBgCanvas = null;
    this.vanishedAtMs = 0;
    this.reappearInstance = null;
    this.reappearStartMs = 0;
    this.reappearDurationMs = 950;
    this.effectStartMs = 0;
    this.effectDurationMs = 2800;
    this.holdEmptyMs = 900;
    this.delayUntilMs = 0;
    this.pendingEffectId = null;
    this.pendingOrigin = null;
    this.finishNotified = false;

    // Clean-plate countdown timer
    this.plateCountdownEndMs = 0;
    this.plateCountdownLastSec = 0;

    // Telemetry & ML throttling
    this.lastMlSendMs = 0;
    this.mlIntervalMs = this.computeProfile.mlIntervalMs;
    this.lastHands = [];
    this.lastGestureState = { detected: null, label: null, progress: 0, handsCount: 0 };
    this.fps = 0;
    this._fpsFrames = 0;
    this._fpsLastMs = performance.now();
    this._lastStateEmitMs = 0;
  }

  setConfig(partial) {
    const prevMode = this.config.computeMode;
    const prevEnabled = this.config.enabled;
    this.config = { ...this.config, ...partial };
    // Master disable: immediately restore raw live feed & clear gestures/effects!
    if (prevEnabled && this.config.enabled === false) {
      this.config.gestureArmed = false;
      this.reset(true);
    }
    if (partial.computeMode !== undefined && partial.computeMode !== prevMode) {
      this.computeProfile = resolveComputeProfile(this.config.computeMode, this.hwProfile);
      this.mlIntervalMs = this.computeProfile.mlIntervalMs;
      this.segmentation.useMaskBlur = this.computeProfile.useMaskBlur;
      if (!this.computeProfile.useMl) {
        this.segmentation.hasMlMask = false;
        this.lastHands = [];
        this.lastGestureState = { detected: null, label: null, progress: 0, handsCount: 0 };
      }
      this._syncResolution();
    }
    if (!this.config.gestureArmed && !this.config.gestureAlwaysOn) {
      this.gestures.reset();
    }
    this._emitState(true);
  }

  attachSource(sourceEl) {
    this.source = sourceEl;
    this._syncResolution();
  }

  _syncResolution() {
    if (!this.source) return;
    const sw = this.source.videoWidth || this.source.width || 0;
    const sh = this.source.videoHeight || this.source.height || 0;
    if (sw > 0 && sh > 0) {
      const maxW = this.computeProfile ? this.computeProfile.maxWidth : 1280;
      const maxH = this.computeProfile ? this.computeProfile.maxHeight : 720;
      const scale = Math.min(1, maxW / sw, maxH / sh);
      const nextW = Math.max(320, Math.round(sw * scale));
      const nextH = Math.max(180, Math.round(sh * scale));

      if (nextW !== this.width || nextH !== this.height) {
        this.width = nextW;
        this.height = nextH;

        this.outputCanvas.width = this.width;
        this.outputCanvas.height = this.height;
        this.liveCanvas.width = this.width;
        this.liveCanvas.height = this.height;
        this.segmentation.resize(this.width, this.height);
      }
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    // Use requestAnimationFrame normally, plus background fallback timer when tab is unfocused
    const loop = () => {
      if (!this.running) return;
      try {
        this.tick();
      } catch (err) {
        console.error('[MeetVanish] Render tick error (auto-recovering):', err);
        this.reset();
      }
      if (document.hidden) {
        this.rafId = window.setTimeout(loop, 33);
      } else {
        this.rafId = window.requestAnimationFrame(loop);
      }
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      window.cancelAnimationFrame(this.rafId);
      window.clearTimeout(this.rafId);
      this.rafId = 0;
    }
  }

  // Receive ML segmentation mask + 21-point hand landmarks
  applyMlResult({ mask, maskWidth, maskHeight, hands }) {
    if (!this.config.enabled) return;
    if (mask && maskWidth && maskHeight) {
      this.segmentation.updateMlMask(mask, maskWidth, maskHeight);
    }
    this.lastHands = hands || [];

    // Evaluate vanish gestures while idle, OR reappear gestures (Snap / Clap / Open Palm) while vanished!
    const now = performance.now();
    if (this.phase === 'idle') {
      const gState = this.gestures.update(this.lastHands, this.config, now);
      this.lastGestureState = gState;
      if (gState.triggered && gState.triggeredEffectId) {
        this.triggerEffect(gState.triggeredEffectId, {
          origin: gState.handCenter,
          skipDelay: true,
        });
      }
    } else if (this.phase === 'vanished' && now - this.vanishedAtMs > 1200) {
      const rState = this.gestures.updateForReappear(this.lastHands, this.config, now);
      this.lastGestureState = rState;
      if (rState.triggered) {
        this.reappear();
      }
    }
  }

  startCleanPlateCapture(countdownSec = 3) {
    if (countdownSec <= 0) {
      this.captureCleanPlateNow();
      return;
    }
    this.plateCountdownEndMs = performance.now() + countdownSec * 1000;
    this.plateCountdownLastSec = countdownSec + 1;
    this._emitState(true);
  }

  captureCleanPlateNow() {
    if (!this.source) return;
    this._syncResolution();
    this.liveCtx.drawImage(this.source, 0, 0, this.width, this.height);
    this.segmentation.captureCleanPlate(this.liveCanvas);
    this.plateCountdownEndMs = 0;
    if (this.sfx) this.sfx.play('shutter', { ...this.config, sfxIntoMic: false });
    this._emitState(true);
  }

  clearCleanPlate() {
    this.segmentation.clearCleanPlate();
    this._emitState(true);
  }

  triggerEffect(effectId = null, opts = {}) {
    if (!this.config.enabled) return;
    const id = effectId || this.config.activeEffect || 'thanos';
    const meta = EFFECT_MAP[id] || EFFECT_MAP.thanos;
    const delayMs = opts.skipDelay ? 0 : Math.max(0, Number(this.config.triggerDelayMs) || 0);

    if (delayMs > 0) {
      this.phase = 'delay';
      this.pendingEffectId = meta.id;
      this.pendingOrigin = opts.origin || null;
      this.delayUntilMs = performance.now() + delayMs;
      this._emitState(true);
      return;
    }

    this._beginEffectNow(meta.id, opts.origin || null);
  }

  _beginEffectNow(effectId, origin) {
    const meta = EFFECT_MAP[effectId] || EFFECT_MAP.thanos;
    this._syncResolution();

    if (this.source) {
      this.liveCtx.drawImage(this.source, 0, 0, this.width, this.height);
    }

    // Ensure mask is fresh before freezing the cutout
    const useMlSeg = Boolean(this.config.mlSegmentation && this.computeProfile.useMl);
    this.segmentation.stepIdle(this.liveCanvas, useMlSeg);

    const bgCanvas = this.segmentation.buildBackgroundSnapshot(this.liveCanvas);
    const personCanvas = document.createElement('canvas');
    personCanvas.width = this.width;
    personCanvas.height = this.height;
    this.segmentation.extractPersonCutout(this.liveCanvas, personCanvas);

    const instance = createEffect(meta.id);
    instance.init({
      width: this.width,
      height: this.height,
      personCanvas,
      bgCanvas,
      liveFrameCanvas: this.liveCanvas,
      bbox: { ...this.segmentation.bbox },
      origin,
      qualityScale: this.computeProfile.qualityScale,
      config: this.config,
    });

    this.activeEffectId = meta.id;
    this.activeEffectInstance = instance;
    this.lastBgCanvas = bgCanvas;
    this.effectDurationMs = meta.durationMs;
    this.holdEmptyMs = meta.holdEmptyMs;
    this.effectStartMs = performance.now();
    this.phase = 'playing';
    this.finishNotified = false;

    // Disarm gesture safety after triggering so it doesn't loop if reset
    if (this.config.gestureArmed && !this.config.gestureAlwaysOn) {
      this.config.gestureArmed = false;
    }

    if (this.sfx) {
      this.sfx.play(meta.id, this.config);
    }

    this._emitState(true);
  }

  // Cinematic animated return back into your live webcam feed!
  reappear() {
    if (this.phase === 'idle' || this.phase === 'reappearing') return;
    const prevId = this.activeEffectId || this.config.activeEffect;
    const prevMeta = EFFECT_MAP[prevId] || EFFECT_MAP.thanos;
    const bgCanvas = this.lastBgCanvas || this.segmentation.buildBackgroundSnapshot(this.liveCanvas);

    const rep = new ReappearEffect();
    rep.init({
      width: this.width,
      height: this.height,
      bgCanvas,
      bbox: { ...this.segmentation.bbox },
      fromEffectId: prevMeta.id,
      fromCategory: prevMeta.category,
      qualityScale: this.computeProfile.qualityScale,
    });

    this.reappearInstance = rep;
    this.reappearStartMs = performance.now();
    this.phase = 'reappearing';
    this.activeEffectInstance = null;
    this.pendingEffectId = null;
    this.gestures.reset();
    this.gestures.lastTriggerMs = performance.now();

    if (this.sfx) {
      this.sfx.play('reappear', this.config);
    }
    this._emitState(true);
  }

  reset(instant = true) {
    if (!instant && (this.phase === 'vanished' || this.phase === 'playing')) {
      this.reappear();
      return;
    }
    this.phase = 'idle';
    this.activeEffectId = null;
    this.activeEffectInstance = null;
    this.reappearInstance = null;
    this.pendingEffectId = null;
    this.finishNotified = false;
    this.gestures.reset();
    this.lastGestureState = { detected: null, label: null, statusText: null, progress: 0, handsCount: 0 };
    this._emitState(true);
  }

  tick(now = performance.now()) {
    // FPS counter
    this._fpsFrames++;
    if (now - this._fpsLastMs >= 1000) {
      this.fps = Math.round((this._fpsFrames * 1000) / (now - this._fpsLastMs));
      this._fpsFrames = 0;
      this._fpsLastMs = now;
    }

    if (!this.source) return;
    if (this.source instanceof HTMLVideoElement && this.source.readyState < 2) {
      return;
    }

    this._syncResolution();

    // 1. Copy latest live frame
    this.liveCtx.drawImage(this.source, 0, 0, this.width, this.height);

    // Master OFF / Bypass: pure zero-overhead raw camera pass-through (0% ML, 0% segmentation, 0% gestures!)
    if (!this.config.enabled) {
      this.outputCtx.drawImage(this.liveCanvas, 0, 0, this.width, this.height);
      if (now - this._lastStateEmitMs > 400) {
        this._emitState(false);
      }
      return;
    }

    // 2. Clean-plate countdown check
    if (this.plateCountdownEndMs > 0) {
      const remMs = this.plateCountdownEndMs - now;
      const remSec = Math.ceil(remMs / 1000);
      if (remSec <= 0) {
        this.captureCleanPlateNow();
      } else if (remSec !== this.plateCountdownLastSec) {
        this.plateCountdownLastSec = remSec;
        if (this.sfx) this.sfx.play('countdown', { ...this.config, sfxIntoMic: false });
        this._emitState(true);
      }
    }

    // 3. Dispatch downscaled ML frame when idle/delaying OR quietly watching hands to reappear while vanished!
    const watchingReappear =
      this.phase === 'vanished' &&
      this.config.gestureEnabled &&
      this.computeProfile.useMl &&
      now - this.vanishedAtMs > 1000;
    const activeInterval = watchingReappear ? Math.max(105, this.mlIntervalMs) : this.mlIntervalMs;

    if (
      (this.phase === 'idle' || this.phase === 'delay' || watchingReappear) &&
      this.computeProfile.useMl &&
      this.onMlFrameNeeded &&
      (this.config.mlSegmentation || this.config.gestureEnabled) &&
      now - this.lastMlSendMs >= activeInterval
    ) {
      this.lastMlSendMs = now;
      this.mlCtx.drawImage(this.liveCanvas, 0, 0, this.mlCanvas.width, this.mlCanvas.height);
      this.onMlFrameNeeded(this.mlCanvas, now, { vanishWatch: watchingReappear });
    }

    // 4. Phase rendering
    const ctx = this.outputCtx;

    if (this.phase === 'delay') {
      ctx.drawImage(this.liveCanvas, 0, 0, this.width, this.height);
      if (now >= this.delayUntilMs) {
        this._beginEffectNow(this.pendingEffectId, this.pendingOrigin);
      }
    } else if (this.phase === 'playing' && this.activeEffectInstance) {
      const elapsed = now - this.effectStartMs;
      const progress = Math.min(1, elapsed / this.effectDurationMs);
      this.activeEffectInstance.render(ctx, progress);

      if (progress >= 1) {
        this.phase = 'vanished';
        this.vanishedAtMs = now;
        this.gestures.reset();
        this._emitState(true);
      }
    } else if (this.phase === 'vanished' && this.activeEffectInstance) {
      // Keep rendering the final empty-chair / substitution-log / dark CRT frame!
      this.activeEffectInstance.render(ctx, 1.0);

      const elapsedAfterEnd = now - (this.effectStartMs + this.effectDurationMs);
      if (!this.finishNotified && elapsedAfterEnd >= this.holdEmptyMs) {
        this.finishNotified = true;
        this.onEffectFinished({
          effectId: this.activeEffectId,
          autoLeave: Boolean(this.config.autoLeave),
        });
        this._emitState(true);
      }
    } else if (this.phase === 'reappearing' && this.reappearInstance) {
      const elapsed = now - this.reappearStartMs;
      const progress = Math.min(1, elapsed / this.reappearDurationMs);
      this.reappearInstance.render(ctx, progress, this.liveCanvas);

      if (progress >= 1) {
        this.phase = 'idle';
        this.reappearInstance = null;
        this.activeEffectId = null;
        this.gestures.reset();
        this.gestures.lastTriggerMs = now;
        this.lastGestureState = { detected: null, label: null, statusText: null, progress: 0, handsCount: 0 };
        this._emitState(true);
      }
    } else {
      // Idle: pass live camera frame straight through!
      const useMlSeg = Boolean(this.config.mlSegmentation && this.computeProfile.useMl);
      this.segmentation.stepIdle(this.liveCanvas, useMlSeg);
      ctx.drawImage(this.liveCanvas, 0, 0, this.width, this.height);

      if (this.config.debugOverlay) {
        this._drawDebugOverlay(ctx);
      }
    }

    if (now - this._lastStateEmitMs > 180) {
      this._emitState(false);
    }
  }

  _drawDebugOverlay(ctx) {
    const { width, height } = this;
    // Semi-transparent neon cyan person mask preview
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.drawImage(this.segmentation.maskFullCanvas, 0, 0, width, height);
    ctx.restore();

    // Person bounding box
    const b = this.segmentation.bbox;
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(
      b.minX * width,
      b.minY * height,
      (b.maxX - b.minX) * width,
      (b.maxY - b.minY) * height
    );
    ctx.restore();

    // Hand landmarks skeleton
    if (this.lastHands && this.lastHands.length > 0) {
      const connections = [
        [0,1],[1,2],[2,3],[3,4],
        [0,5],[5,6],[6,7],[7,8],
        [5,9],[9,10],[10,11],[11,12],
        [9,13],[13,14],[14,15],[15,16],
        [13,17],[17,18],[18,19],[19,20],[0,17],
      ];
      ctx.save();
      for (const hand of this.lastHands) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        for (const [a, c] of connections) {
          ctx.beginPath();
          ctx.moveTo(hand[a].x * width, hand[a].y * height);
          ctx.lineTo(hand[c].x * width, hand[c].y * height);
          ctx.stroke();
        }
        for (let i = 0; i < hand.length; i++) {
          ctx.fillStyle = i === 4 || i === 12 ? '#ef4444' : '#ffffff';
          ctx.beginPath();
          ctx.arc(hand[i].x * width, hand[i].y * height, i === 4 || i === 12 ? 5 : 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }

  getSnapshotState() {
    const remMs = Math.max(0, this.plateCountdownEndMs - performance.now());
    return {
      phase: this.phase,
      activeEffectId: this.activeEffectId || this.config.activeEffect,
      hasCleanPlate: this.segmentation.hasManualCleanPlate,
      hasMlMask: this.segmentation.hasMlMask,
      plateCountdownSec: remMs > 0 ? Math.ceil(remMs / 1000) : 0,
      fps: this.fps,
      resolution: `${this.width}x${this.height}`,
      computeProfile: this.computeProfile,
      gesture: this.lastGestureState,
      config: this.config,
    };
  }

  _emitState(force) {
    const now = performance.now();
    if (!force && now - this._lastStateEmitMs < 160) return;
    this._lastStateEmitMs = now;
    this.onStateChange(this.getSnapshotState());
  }
}
