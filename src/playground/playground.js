// Interactive Test Studio for MeetVanish!
// Runs the EXACT same RenderEngine, 5 Effects, GestureDetector, and SfxEngine as the Meet extension,
// plus local MediaPipe Selfie Segmentation & Hand Landmarker and a built-in Demo Avatar mode!

import { FilesetResolver, ImageSegmenter, HandLandmarker } from '@mediapipe/tasks-vision';
import { EFFECTS, RANGER_COLORS, DEFAULT_CONFIG, EFFECT_MAP, GESTURE_GUIDE } from '../shared/constants.js';
import { RenderEngine } from '../shared/render-engine.js';
import { SfxEngine } from '../shared/sfx-engine.js';
import { DemoAvatarSource } from './demo-avatar.js';
import { detectHardwareProfile, resolveComputeProfile } from '../shared/hardware.js';

const stageCanvas = document.getElementById('stageCanvas');
const badgeSource = document.getElementById('badgeSource');
const badgeMl = document.getElementById('badgeMl');
const badgePlate = document.getElementById('badgePlate');
const badgeFps = document.getElementById('badgeFps');
const countdownOverlay = document.getElementById('countdownOverlay');
const cdNum = document.getElementById('cdNum');
const gesturePill = document.getElementById('gesturePill');
const gestureName = document.getElementById('gestureName');
const gesturePct = document.getElementById('gesturePct');
const gestureFill = document.getElementById('gestureFill');
const vanishedBanner = document.getElementById('vanishedBanner');
const btnBannerReappear = document.getElementById('btnBannerReappear');
const leftCallOverlay = document.getElementById('leftCallOverlay');
const leftCallSummary = document.getElementById('leftCallSummary');
const btnRejoin = document.getElementById('btnRejoin');
const meetClock = document.getElementById('meetClock');

const btnSourceWebcam = document.getElementById('btnSourceWebcam');
const btnSourceDemo = document.getElementById('btnSourceDemo');
const btnTriggerMain = document.getElementById('btnTriggerMain');
const btnResetMain = document.getElementById('btnResetMain');
const studioCatTabs = document.getElementById('studioCatTabs');
const gestureGuideGrid = document.getElementById('gestureGuideGrid');
const effectsGrid = document.getElementById('effectsGrid');
const btnCapturePlate = document.getElementById('btnCapturePlate');
const btnClearPlate = document.getElementById('btnClearPlate');
const rangerSwatches = document.getElementById('rangerSwatches');
const chkAnimeLog = document.getElementById('chkAnimeLog');
const btnLeafSakura = document.getElementById('btnLeafSakura');
const btnLeafAutumn = document.getElementById('btnLeafAutumn');
const chkAutoLeave = document.getElementById('chkAutoLeave');
const rngDelay = document.getElementById('rngDelay');
const lblDelay = document.getElementById('lblDelay');
const btnArmGesture = document.getElementById('btnArmGesture');
const btnTestSfx = document.getElementById('btnTestSfx');
const chkAlwaysOn = document.getElementById('chkAlwaysOn');
const selGestureMode = document.getElementById('selGestureMode');
const selComputeMode = document.getElementById('selComputeMode');
const chkSfx = document.getElementById('chkSfx');
const chkDebug = document.getElementById('chkDebug');

const sfx = new SfxEngine();
const demo = new DemoAvatarSource(960, 540);
let webcamVideo = null;
let webcamStream = null;
let sourceMode = 'demo'; // 'demo' | 'webcam'

// Local MediaPipe models (Auto GPU/CPU detection + live switching to CPU XNNPACK or Zero-ML Lite!)
const hwProfile = detectHardwareProfile();
let visionFileset = null;
let segmenter = null;
let handLandmarker = null;
let mlReady = false;
let mlDelegate = 'loading';
let mlBusy = false;
let lastMlTs = 0;

function disposeStudioModels() {
  try { if (segmenter) segmenter.close(); } catch (_) {}
  try { if (handLandmarker) handLandmarker.close(); } catch (_) {}
  segmenter = null;
  handLandmarker = null;
  mlReady = false;
}

function pickPersonMaskIndex(seg, masks) {
  if (!masks || masks.length === 0) return -1;
  if (masks.length === 1) return 0;
  try {
    const labels = seg.getLabels ? seg.getLabels() : [];
    const idx = labels.findIndex((l) => /selfie|person|foreground/i.test(l));
    return idx >= 0 ? idx : 1;
  } catch (_) {
    return 1;
  }
}

async function initMediaPipe(computeMode = 'auto') {
  const resolved = resolveComputeProfile(computeMode, hwProfile);

  if (!resolved.useMl) {
    disposeStudioModels();
    mlReady = true;
    mlDelegate = 'LITE';
    badgeMl.textContent = 'Lite Chroma (0% ML)';
    badgeMl.className = 'pill ok';
    return;
  }

  const wantedDelegate = resolved.delegate; // 'GPU' | 'CPU'
  if (segmenter && handLandmarker && mlReady && mlDelegate === wantedDelegate) {
    return;
  }

  try {
    disposeStudioModels();
    badgeMl.textContent = `Loading ${wantedDelegate}...`;
    badgeMl.className = 'pill warn';

    const wasmBase = new URL('./wasm', window.location.href).href;
    const segUrl = new URL('./models/selfie_segmenter_landscape.tflite', window.location.href).href;
    const handUrl = new URL('./models/hand_landmarker.task', window.location.href).href;

    if (!visionFileset) {
      visionFileset = await FilesetResolver.forVisionTasks(wasmBase);
    }

    let finalDelegate = wantedDelegate;
    async function createRunner(factory) {
      if (wantedDelegate === 'CPU') {
        finalDelegate = 'CPU';
        return factory('CPU');
      }
      try {
        return await factory('GPU');
      } catch (e) {
        console.warn('[Studio ML] GPU fallback to CPU (XNNPACK):', e);
        finalDelegate = 'CPU';
        return factory('CPU');
      }
    }

    const [seg, hand] = await Promise.all([
      createRunner((delegate) =>
        ImageSegmenter.createFromOptions(visionFileset, {
          baseOptions: { modelAssetPath: segUrl, delegate },
          runningMode: 'VIDEO',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        })
      ),
      createRunner((delegate) =>
        HandLandmarker.createFromOptions(visionFileset, {
          baseOptions: { modelAssetPath: handUrl, delegate },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.52,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.45,
        })
      ),
    ]);

    segmenter = seg;
    handLandmarker = hand;
    mlDelegate = finalDelegate;
    mlReady = true;
    badgeMl.textContent = finalDelegate === 'CPU' ? 'ML CPU (XNNPACK)' : 'ML GPU';
    badgeMl.className = 'pill ok';
  } catch (err) {
    console.error('[Studio ML] Init error:', err);
    badgeMl.textContent = 'ML Fallback';
    badgeMl.className = 'pill warn';
  }
}

const engine = new RenderEngine({
  outputCanvas: stageCanvas,
  config: { ...DEFAULT_CONFIG },
  sfx,
  onStateChange: (state) => syncUi(state),
  onEffectFinished: ({ effectId, autoLeave }) => {
    if (autoLeave) {
      const ef = EFFECT_MAP[effectId];
      leftCallSummary.textContent = `Vanished with ${ef ? ef.name : effectId} and auto-left Google Meet!`;
      leftCallOverlay.classList.remove('hidden');
    }
  },
  onMlFrameNeeded: (mlCanvas, _now, opts = {}) => {
    if (sourceMode === 'demo') {
      if (!opts.vanishWatch) {
        const mask = demo.getSyntheticMask();
        engine.applyMlResult({ mask, maskWidth: 128, maskHeight: 72, hands: [] });
      }
      return;
    }

    if (!mlReady || mlBusy) return;
    mlBusy = true;
    try {
      const now = Math.max(lastMlTs + 1, Math.floor(performance.now()));
      lastMlTs = now;
      const vanishWatch = Boolean(opts.vanishWatch);

      let mask = null;
      let maskWidth = 0;
      let maskHeight = 0;
      let hands = [];

      if (!vanishWatch && engine.config.mlSegmentation && segmenter) {
        const segRes = segmenter.segmentForVideo(mlCanvas, now);
        try {
          const idx = pickPersonMaskIndex(segmenter, segRes.confidenceMasks);
          if (idx >= 0) {
            const m = segRes.confidenceMasks[idx];
            mask = new Float32Array(m.getAsFloat32Array());
            maskWidth = m.width;
            maskHeight = m.height;
          }
        } finally {
          segRes.close();
        }
      }

      const isCpu = engine.computeProfile.delegate === 'CPU';
      const runHands = vanishWatch
        ? Boolean(engine.config.gestureEnabled)
        : engine.config.gestureEnabled &&
          (!isCpu || engine.config.gestureArmed || engine.config.gestureAlwaysOn || engine.config.debugOverlay);
      if (runHands && handLandmarker) {
        const hRes = handLandmarker.detectForVideo(mlCanvas, now);
        if (hRes && hRes.landmarks) {
          hands = hRes.landmarks;
        }
      }

      engine.applyMlResult({ mask, maskWidth, maskHeight, hands });
    } catch (err) {
      console.warn('[Studio ML] Frame error:', err);
    } finally {
      mlBusy = false;
    }
  },
});

// Expose for debugging / automated verification
window.__MEET_VANISH_STUDIO__ = {
  engine,
  demo,
  initMediaPipe,
  getMlStatus: () => ({ mlReady, mlDelegate, hwProfile }),
};

// ---- Source Switching ----
function useDemoSource() {
  if (webcamStream) {
    webcamStream.getTracks().forEach((t) => t.stop());
    webcamStream = null;
  }
  sourceMode = 'demo';
  demo.hidePerson = false;
  demo.start();
  engine.attachSource(demo.canvas);
  engine.start();

  // Auto-capture a pristine clean plate from demo room right on startup so demo looks 10/10!
  demo.hidePerson = true;
  demo.render(0);
  engine.captureCleanPlateNow();
  demo.hidePerson = false;
  demo.render(0);

  badgeSource.textContent = 'Demo Avatar';
  badgeSource.className = 'pill ok';
  btnSourceDemo.classList.add('active');
  btnSourceWebcam.classList.remove('active');
}

async function useWebcamSource() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
      audio: false,
    });
    demo.stop();
    if (webcamStream) {
      webcamStream.getTracks().forEach((t) => t.stop());
    }
    webcamStream = stream;

    if (!webcamVideo) {
      webcamVideo = document.createElement('video');
      webcamVideo.muted = true;
      webcamVideo.autoplay = true;
      webcamVideo.playsInline = true;
    }
    webcamVideo.srcObject = stream;
    await webcamVideo.play();

    sourceMode = 'webcam';
    engine.clearCleanPlate();
    engine.attachSource(webcamVideo);
    engine.start();

    badgeSource.textContent = 'Live Webcam';
    badgeSource.className = 'pill ok';
    btnSourceWebcam.classList.add('active');
    btnSourceDemo.classList.remove('active');
  } catch (err) {
    alert(`Could not access webcam: ${err.message}\nStaying on Demo Avatar mode.`);
  }
}

// ---- Build Effect List, Category Filter, Gesture Guide & Swatches ----
let activeCategory = 'all';
const efEls = new Map();
for (const ef of EFFECTS) {
  const btn = document.createElement('button');
  btn.className = 'effect-item';
  btn.innerHTML = `
    <div>
      <div class="effect-title">
        <span class="effect-dot" style="background:${ef.accent}"></span>
        ${ef.shortName}
      </div>
      <div class="effect-desc">${ef.tagline}</div>
    </div>
    <div class="effect-meta">
      <span class="kbd">${ef.hotkey}</span>
    </div>
  `;
  btn.addEventListener('click', () => {
    engine.setConfig({ activeEffect: ef.id });
    if (engine.phase !== 'idle') {
      engine.reset();
    }
  });
  effectsGrid.appendChild(btn);
  efEls.set(ef.id, btn);
}

if (studioCatTabs) {
  studioCatTabs.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-cat]');
    if (!tab) return;
    activeCategory = tab.dataset.cat;
    for (const el of studioCatTabs.querySelectorAll('.cat-tab')) {
      el.classList.toggle('active', el.dataset.cat === activeCategory);
    }
    for (const ef of EFFECTS) {
      const el = efEls.get(ef.id);
      if (el) el.style.display = activeCategory === 'all' || ef.category === activeCategory ? 'flex' : 'none';
    }
  });
}

if (gestureGuideGrid) {
  for (const item of GESTURE_GUIDE) {
    const card = document.createElement('div');
    card.className = 'gg-item';
    card.innerHTML = `
      <div class="gg-pose">${item.label}</div>
      <div class="gg-map">→ ${item.mapped}</div>
    `;
    gestureGuideGrid.appendChild(card);
  }
}

const swatchEls = new Map();
for (const rc of RANGER_COLORS) {
  const sw = document.createElement('button');
  sw.className = 'swatch';
  sw.style.background = rc.primary;
  sw.title = `${rc.label} Ranger`;
  sw.addEventListener('click', () => engine.setConfig({ rangerColor: rc.id }));
  rangerSwatches.appendChild(sw);
  swatchEls.set(rc.id, sw);
}

// ---- Control Wiring ----
btnSourceDemo.addEventListener('click', useDemoSource);
btnSourceWebcam.addEventListener('click', useWebcamSource);

btnTriggerMain.addEventListener('click', () => {
  leftCallOverlay.classList.add('hidden');
  engine.triggerEffect(engine.config.activeEffect);
});

btnResetMain.addEventListener('click', () => {
  leftCallOverlay.classList.add('hidden');
  engine.reappear();
});

btnBannerReappear.addEventListener('click', () => {
  leftCallOverlay.classList.add('hidden');
  engine.reappear();
});

btnRejoin.addEventListener('click', () => {
  leftCallOverlay.classList.add('hidden');
  engine.reappear();
});

btnCapturePlate.addEventListener('click', () => {
  if (sourceMode === 'demo') {
    // In demo mode, simulate stepping out of chair during the 3s countdown!
    demo.hidePerson = true;
    engine.startCleanPlateCapture(2);
    setTimeout(() => {
      demo.hidePerson = false;
    }, 2350);
  } else {
    engine.startCleanPlateCapture(3);
  }
});

btnClearPlate.addEventListener('click', () => engine.clearCleanPlate());

chkAnimeLog.addEventListener('change', () => engine.setConfig({ animeDropLog: chkAnimeLog.checked }));
btnLeafSakura.addEventListener('click', () => engine.setConfig({ animeLeafStyle: 'sakura' }));
btnLeafAutumn.addEventListener('click', () => engine.setConfig({ animeLeafStyle: 'autumn' }));
chkAutoLeave.addEventListener('change', () => engine.setConfig({ autoLeave: chkAutoLeave.checked }));

rngDelay.addEventListener('input', () => {
  const v = Number(rngDelay.value);
  lblDelay.textContent = String(v);
  engine.setConfig({ triggerDelayMs: v });
});

btnArmGesture.addEventListener('click', () => {
  engine.setConfig({ gestureArmed: !engine.config.gestureArmed });
});

btnTestSfx.addEventListener('click', () => {
  sfx.play(engine.config.activeEffect, { ...engine.config, sfxIntoMic: false, sfxLocalPreview: true });
});

chkAlwaysOn.addEventListener('change', () => engine.setConfig({ gestureAlwaysOn: chkAlwaysOn.checked }));
selGestureMode.addEventListener('change', () => engine.setConfig({ gestureMode: selGestureMode.value }));
if (selComputeMode) {
  selComputeMode.addEventListener('change', () => {
    const mode = selComputeMode.value;
    engine.setConfig({ computeMode: mode });
    initMediaPipe(mode);
  });
}
chkSfx.addEventListener('change', () => engine.setConfig({ sfxEnabled: chkSfx.checked }));
chkDebug.addEventListener('change', () => engine.setConfig({ debugOverlay: chkDebug.checked }));

// Keyboard shortcuts matching Google Meet extension (Ctrl+Shift+1..0 & Alt+Shift+1..8)!
window.addEventListener('keydown', (e) => {
  if (!e.shiftKey || e.metaKey) return;
  const isCtrl = e.ctrlKey && !e.altKey;
  const isAlt = e.altKey && !e.ctrlKey;
  if (!isCtrl && !isAlt) return;

  const modWanted = isAlt ? 'alt' : 'ctrl';
  const ef = EFFECTS.find(
    (item) => item.hotkeyMod === modWanted && (item.keyDigit === e.key || e.code === `Digit${item.keyDigit}`)
  );
  if (ef) {
    e.preventDefault();
    leftCallOverlay.classList.add('hidden');
    engine.setConfig({ activeEffect: ef.id });
    engine.triggerEffect(ef.id);
    return;
  }
  if (!isCtrl) return;
  const u = (e.key || '').toUpperCase();
  if (u === 'R') {
    e.preventDefault();
    leftCallOverlay.classList.add('hidden');
    engine.reappear();
  } else if (u === 'G') {
    e.preventDefault();
    engine.setConfig({ gestureArmed: !engine.config.gestureArmed });
  } else if (u === 'B') {
    e.preventDefault();
    btnCapturePlate.click();
  } else if (u === 'V') {
    e.preventDefault();
    leftCallOverlay.classList.add('hidden');
    engine.triggerEffect(engine.config.activeEffect);
  }
});

// ---- Live UI Sync ----
function syncUi(state) {
  const cfg = state.config || engine.config;
  badgeFps.textContent = `${state.fps} FPS`;
  badgePlate.textContent = state.hasCleanPlate ? 'Clean Plate Ready' : 'Auto Plate';
  badgePlate.className = `pill ${state.hasCleanPlate ? 'ok' : ''}`;

  // Clean plate countdown overlay
  if (state.plateCountdownSec > 0) {
    countdownOverlay.classList.remove('hidden');
    cdNum.textContent = String(state.plateCountdownSec);
  } else {
    countdownOverlay.classList.add('hidden');
  }

  // Vanished banner
  if (state.phase === 'vanished') {
    vanishedBanner.classList.remove('hidden');
  } else {
    vanishedBanner.classList.add('hidden');
  }

  // Gesture charge HUD (shows poised/tracking/reappear state clearly!)
  const g = state.gesture || {};
  const isArmed = cfg.gestureEnabled && (cfg.gestureArmed || cfg.gestureAlwaysOn);
  const barActive = isArmed || state.phase === 'vanished';
  if (g.detected) {
    gesturePill.classList.remove('hidden');
    gestureName.textContent = g.label || g.detected;
    const pct = Math.round((g.progress || 0) * 100);
    gesturePct.textContent = g.statusText || (barActive ? `${pct}%` : 'Disarmed');
    gestureFill.style.width = `${barActive ? pct : 0}%`;
  } else {
    gesturePill.classList.add('hidden');
  }

  for (const [id, el] of efEls.entries()) {
    el.classList.toggle('active', id === cfg.activeEffect);
  }
  for (const [id, el] of swatchEls.entries()) {
    el.classList.toggle('active', id === cfg.rangerColor);
  }

  btnArmGesture.classList.toggle('armed', isArmed);
  btnArmGesture.textContent = cfg.gestureAlwaysOn
    ? 'Gestures: ALWAYS ON'
    : cfg.gestureArmed
    ? 'GESTURE ARMED'
    : 'Arm Hand Trigger';

  btnLeafSakura.classList.toggle('active', cfg.animeLeafStyle !== 'autumn');
  btnLeafAutumn.classList.toggle('active', cfg.animeLeafStyle === 'autumn');
  chkAnimeLog.checked = Boolean(cfg.animeDropLog);
  chkAutoLeave.checked = Boolean(cfg.autoLeave);
  chkAlwaysOn.checked = Boolean(cfg.gestureAlwaysOn);
  chkSfx.checked = Boolean(cfg.sfxEnabled);
  chkDebug.checked = Boolean(cfg.debugOverlay);
  selGestureMode.value = cfg.gestureMode || 'safe-triggers';
  if (selComputeMode) selComputeMode.value = cfg.computeMode || 'auto';
}

// Update mock Meet clock
function updateClock() {
  meetClock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
updateClock();
setInterval(updateClock, 15000);

// Boot Studio
useDemoSource();
initMediaPipe();
syncUi(engine.getSnapshotState());
