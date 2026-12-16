// Runs in Google Meet's MAIN world at document_start.
// 100% Trusted-Types & CSP compliant: zero innerHTML, zero eval, zero external fetches.
// Hooks navigator.mediaDevices.getUserMedia (video + audio) and runs the 60fps RenderEngine.

import { MSG_SOURCE_MAIN, MSG_SOURCE_BRIDGE, DEFAULT_CONFIG } from '../shared/constants.js';
import { RenderEngine } from '../shared/render-engine.js';
import { SfxEngine } from '../shared/sfx-engine.js';

(function installMeetVanishMain() {
  if (window.__MEET_VANISH_INSTALLED__) return;
  window.__MEET_VANISH_INSTALLED__ = true;

  const sfx = new SfxEngine();
  let mlInFlight = false;
  let mlInFlightSince = 0;
  let activeVideoSessions = new Set();
  let cameraHooked = false;
  let micHooked = false;

  function postToBridge(payload) {
    window.postMessage({ source: MSG_SOURCE_MAIN, ...payload }, '*');
  }

  function base64ToUint8(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  const engine = new RenderEngine({
    config: { ...DEFAULT_CONFIG },
    sfx,
    onStateChange: (state) => {
      postToBridge({
        type: 'STATE',
        state: {
          ...state,
          cameraHooked,
          micHooked,
        },
      });
    },
    onEffectFinished: (info) => {
      postToBridge({ type: 'EFFECT_FINISHED', ...info });
    },
    onMlFrameNeeded: (mlCanvas, _now, opts = {}) => {
      const now = performance.now();
      // Backpressure guard (reset if offscreen worker took > 1.5s)
      if (mlInFlight && now - mlInFlightSince < 1500) return;
      mlInFlight = true;
      mlInFlightSince = now;
      try {
        const dataUrl = mlCanvas.toDataURL('image/jpeg', 0.72);
        const vanishWatch = Boolean(opts.vanishWatch);
        const isCpuMode = engine.computeProfile.delegate === 'CPU';
        const handsActive = vanishWatch
          ? Boolean(engine.config.gestureEnabled)
          : engine.config.gestureEnabled &&
            (!isCpuMode || engine.config.gestureArmed || engine.config.gestureAlwaysOn || engine.config.debugOverlay);
        postToBridge({
          type: 'ML_FRAME',
          dataUrl,
          computeMode: engine.config.computeMode || 'auto',
          runSegmentation: vanishWatch ? false : Boolean(engine.config.mlSegmentation),
          runHands: Boolean(handsActive),
        });
      } catch (_) {
        mlInFlight = false;
      }
    },
  });

  // Unlock AudioContext on first user interaction so mic pass-through & SFX never stay suspended
  const unlockAudio = () => {
    if (sfx.ctx && sfx.ctx.state === 'suspended') {
      sfx.ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
  window.addEventListener('keydown', unlockAudio, { capture: true, passive: true });

  // Listen to bridge messages from ISOLATED world HUD / popup / offscreen ML worker
  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.source !== MSG_SOURCE_BRIDGE) {
      return;
    }
    const msg = event.data;

    switch (msg.type) {
      case 'SET_CONFIG':
        engine.setConfig(msg.config || {});
        break;
      case 'TRIGGER_EFFECT':
        engine.triggerEffect(msg.effectId || null, { skipDelay: Boolean(msg.skipDelay) });
        break;
      case 'RESET_EFFECT':
        engine.reappear();
        break;
      case 'CAPTURE_PLATE':
        engine.startCleanPlateCapture(msg.countdownSec ?? 3);
        break;
      case 'CLEAR_PLATE':
        engine.clearCleanPlate();
        break;
      case 'TEST_SFX':
        sfx.play(msg.effectId || engine.config.activeEffect, {
          ...engine.config,
          sfxIntoMic: false,
          sfxLocalPreview: true,
        });
        break;
      case 'REQUEST_STATE':
        postToBridge({
          type: 'STATE',
          state: {
            ...engine.getSnapshotState(),
            cameraHooked,
            micHooked,
          },
        });
        break;
      case 'ML_RESULT': {
        mlInFlight = false;
        let mask = null;
        if (msg.maskBase64) {
          try {
            mask = base64ToUint8(msg.maskBase64);
          } catch (_) {
            mask = null;
          }
        }
        engine.applyMlResult({
          mask,
          maskWidth: msg.maskWidth,
          maskHeight: msg.maskHeight,
          hands: msg.hands || [],
        });
        break;
      }
      default:
        break;
    }
  });

  // Patch MediaDevices.prototype.getUserMedia BEFORE Google Meet initializes
  if (navigator.mediaDevices && typeof MediaDevices !== 'undefined') {
    const nativeGUM = MediaDevices.prototype.getUserMedia;

    async function patchedGetUserMedia(constraints) {
      const rawStream = await nativeGUM.call(this, constraints);

      // Do not touch screen-share or non-camera streams if no video/audio
      if (!constraints) return rawStream;

      const hasVideo = rawStream.getVideoTracks().length > 0 && Boolean(constraints.video);
      const hasAudio = rawStream.getAudioTracks().length > 0 && Boolean(constraints.audio);

      if (!hasVideo && !hasAudio) {
        return rawStream;
      }

      const outTracks = [];

      // 1. Intercept Video -> Route through RenderEngine canvas
      if (hasVideo) {
        const rawVideoTrack = rawStream.getVideoTracks()[0];
        const videoEl = document.createElement('video');
        videoEl.muted = true;
        videoEl.autoplay = true;
        videoEl.playsInline = true;
        videoEl.srcObject = new MediaStream([rawVideoTrack]);

        // Wait briefly for first video metadata so canvas gets exact camera dimensions
        await new Promise((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            resolve();
          };
          videoEl.onloadeddata = finish;
          videoEl.play().then(finish).catch(finish);
          setTimeout(finish, 450);
        });

        engine.attachSource(videoEl);
        engine.start();
        cameraHooked = true;

        const canvasStream = engine.outputCanvas.captureStream(30);
        const outVideoTrack = canvasStream.getVideoTracks()[0];

        const session = { videoEl, rawVideoTrack, outVideoTrack };
        activeVideoSessions.add(session);

        // Preserve Meet-expected getSettings() metadata (deviceId, facingMode, groupId)
        const origGetSettings = outVideoTrack.getSettings.bind(outVideoTrack);
        outVideoTrack.getSettings = () => {
          const rawSet = rawVideoTrack.getSettings ? rawVideoTrack.getSettings() : {};
          const canvasSet = origGetSettings();
          return {
            ...rawSet,
            ...canvasSet,
            width: engine.width,
            height: engine.height,
            frameRate: 30,
          };
        };

        // Never fail when Meet tunes constraints dynamically
        outVideoTrack.applyConstraints = async (c) => {
          try {
            await rawVideoTrack.applyConstraints(c);
          } catch (_) {}
        };

        // Forward stop() so Meet cleanly turns off the physical webcam LED
        const origStop = outVideoTrack.stop.bind(outVideoTrack);
        outVideoTrack.stop = () => {
          activeVideoSessions.delete(session);
          try { rawVideoTrack.stop(); } catch (_) {}
          try { videoEl.srcObject = null; } catch (_) {}
          try { origStop(); } catch (_) {}
          if (activeVideoSessions.size === 0) {
            cameraHooked = false;
            engine.stop();
          } else {
            // Reattach most recent remaining active camera session
            const latest = Array.from(activeVideoSessions).pop();
            if (latest) engine.attachSource(latest.videoEl);
          }
          postToBridge({
            type: 'STATE',
            state: { ...engine.getSnapshotState(), cameraHooked, micHooked },
          });
        };

        rawVideoTrack.addEventListener('ended', () => {
          activeVideoSessions.delete(session);
          try { origStop(); } catch (_) {}
          if (activeVideoSessions.size === 0) {
            cameraHooked = false;
            engine.stop();
          }
        });

        outTracks.push(outVideoTrack);
      }

      // 2. Intercept Audio -> Transparently mix procedural SFX into Meet's outgoing mic
      if (hasAudio) {
        const mixedAudioTrack = sfx.wrapMicStream(rawStream);
        if (mixedAudioTrack) {
          micHooked = true;
          outTracks.push(mixedAudioTrack);
        } else {
          for (const t of rawStream.getAudioTracks()) outTracks.push(t);
        }
      }

      postToBridge({
        type: 'STATE',
        state: { ...engine.getSnapshotState(), cameraHooked, micHooked },
      });

      return new MediaStream(outTracks);
    }

    MediaDevices.prototype.getUserMedia = patchedGetUserMedia;
    if (Object.prototype.hasOwnProperty.call(navigator.mediaDevices, 'getUserMedia')) {
      navigator.mediaDevices.getUserMedia = patchedGetUserMedia.bind(navigator.mediaDevices);
    }
  }
})();
