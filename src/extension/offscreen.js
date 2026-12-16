// Offscreen ML Engine — Runs completely inside extension origin (zero Google Meet CSP issues!).
// Supports Auto (hardware GPU detection), GPU (WebGL), CPU (XNNPACK SIMD), and Lite (Zero-ML)!

const _origConsoleError = console.error.bind(console);
console.error = (...args) => {
  const first = typeof args[0] === 'string' ? args[0] : '';
  if (
    /^(INFO:|WARNING:|I\d{4}\s|W\d{4}\s|Created TensorFlow Lite|OpenGL error checking|gl_context|Graph successfully)/i.test(
      first.trim()
    )
  ) {
    console.info(...args);
    return;
  }
  _origConsoleError(...args);
};

import { FilesetResolver, ImageSegmenter, HandLandmarker } from '@mediapipe/tasks-vision';
import { detectHardwareProfile, resolveComputeProfile } from '../shared/hardware.js';

const hwProfile = detectHardwareProfile();
let visionFileset = null;
let segmenter = null;
let handLandmarker = null;
let activeDelegate = null; // 'GPU' | 'CPU' | 'LITE' | null
let desiredComputeMode = 'auto';
let initPromise = null;
let lastTimestamp = 0;
let activePorts = new Set();

const MASK_W = 128;
const MASK_H = 72;

const frameCanvas = document.createElement('canvas');
frameCanvas.width = 256;
frameCanvas.height = 144;
const frameCtx = frameCanvas.getContext('2d', { willReadFrequently: true });

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function broadcastStatus(mlReady, delegate, error = null) {
  for (const p of activePorts) {
    try {
      p.postMessage({ type: 'ML_STATUS', mlReady, delegate, error });
    } catch (_) {}
  }
}

function disposeModels() {
  try { if (segmenter) segmenter.close(); } catch (_) {}
  try { if (handLandmarker) handLandmarker.close(); } catch (_) {}
  segmenter = null;
  handLandmarker = null;
  activeDelegate = null;
}

async function ensureModels(computeMode = desiredComputeMode) {
  desiredComputeMode = computeMode || 'auto';
  const resolved = resolveComputeProfile(desiredComputeMode, hwProfile);

  if (!resolved.useMl) {
    disposeModels();
    activeDelegate = 'LITE';
    broadcastStatus(true, 'LITE');
    return true;
  }

  const wantedDelegate = resolved.delegate; // 'GPU' or 'CPU'
  if (segmenter && handLandmarker && activeDelegate === wantedDelegate) {
    return true;
  }

  if (initPromise) {
    await initPromise;
    if (activeDelegate === wantedDelegate) return true;
  }

  initPromise = (async () => {
    disposeModels();
    broadcastStatus(false, `loading ${wantedDelegate}...`);

    const wasmPath = chrome.runtime.getURL('wasm');
    const segModelPath = chrome.runtime.getURL('models/selfie_segmenter_landscape.tflite');
    const handModelPath = chrome.runtime.getURL('models/hand_landmarker.task');

    if (!visionFileset) {
      visionFileset = await FilesetResolver.forVisionTasks(wasmPath);
    }

    let finalDelegate = wantedDelegate;

    async function createRunner(factory) {
      if (wantedDelegate === 'CPU') {
        finalDelegate = 'CPU';
        return factory('CPU');
      }
      try {
        return await factory('GPU');
      } catch (gpuErr) {
        console.warn('[MeetVanish ML] GPU delegate unavailable, falling back to CPU (XNNPACK):', gpuErr);
        finalDelegate = 'CPU';
        return factory('CPU');
      }
    }

    const [seg, hand] = await Promise.all([
      createRunner((delegate) =>
        ImageSegmenter.createFromOptions(visionFileset, {
          baseOptions: { modelAssetPath: segModelPath, delegate },
          runningMode: 'VIDEO',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        })
      ),
      createRunner((delegate) =>
        HandLandmarker.createFromOptions(visionFileset, {
          baseOptions: { modelAssetPath: handModelPath, delegate },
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
    activeDelegate = finalDelegate;
    console.log(`[MeetVanish ML] Ready! Delegate: ${activeDelegate} (HW: ${hwProfile.renderer})`);
    broadcastStatus(true, activeDelegate);
    return true;
  })()
    .catch((err) => {
      console.error('[MeetVanish ML] Initialization failed:', err);
      activeDelegate = 'error';
      broadcastStatus(false, 'error', String(err));
      throw err;
    })
    .finally(() => {
      initPromise = null;
    });

  return initPromise;
}

function downsampleConfidenceMask(floatMask, srcW, srcH) {
  const out = new Uint8Array(MASK_W * MASK_H);
  for (let y = 0; y < MASK_H; y++) {
    const sy = Math.min(srcH - 1, Math.floor((y * srcH) / MASK_H));
    const rowDst = y * MASK_W;
    const rowSrc = sy * srcW;
    for (let x = 0; x < MASK_W; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x * srcW) / MASK_W));
      const v = floatMask[rowSrc + sx];
      out[rowDst + x] = v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255);
    }
  }
  return out;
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

async function processFrame(msg) {
  if (msg.computeMode && msg.computeMode !== desiredComputeMode) {
    await ensureModels(msg.computeMode);
  }
  if (activeDelegate === 'LITE') {
    return {
      type: 'ML_RESULT',
      maskBase64: null,
      maskWidth: MASK_W,
      maskHeight: MASK_H,
      hands: [],
      mlReady: true,
      delegate: 'LITE',
    };
  }
  if (!segmenter || !handLandmarker) {
    await ensureModels(desiredComputeMode);
  }

  const res = await fetch(msg.dataUrl);
  const blob = await res.blob();
  const bmp = await createImageBitmap(blob);

  if (frameCanvas.width !== bmp.width || frameCanvas.height !== bmp.height) {
    frameCanvas.width = bmp.width;
    frameCanvas.height = bmp.height;
  }
  frameCtx.drawImage(bmp, 0, 0);
  bmp.close();

  const now = Math.max(lastTimestamp + 1, Math.floor(performance.now()));
  lastTimestamp = now;

  let maskBase64 = null;
  let hands = [];

  if (msg.runSegmentation && segmenter) {
    const segResult = segmenter.segmentForVideo(frameCanvas, now);
    try {
      const masks = segResult.confidenceMasks;
      const idx = pickPersonMaskIndex(segmenter, masks);
      if (idx >= 0 && masks[idx]) {
        const m = masks[idx];
        const floats = m.getAsFloat32Array();
        const bytes = downsampleConfidenceMask(floats, m.width, m.height);
        maskBase64 = bytesToBase64(bytes);
      }
    } finally {
      segResult.close();
    }
  }

  if (msg.runHands && handLandmarker) {
    const handResult = handLandmarker.detectForVideo(frameCanvas, now);
    if (handResult && handResult.landmarks && handResult.landmarks.length > 0) {
      hands = handResult.landmarks.map((hand) =>
        hand.map((p) => ({
          x: Math.round(p.x * 10000) / 10000,
          y: Math.round(p.y * 10000) / 10000,
          z: Math.round(p.z * 10000) / 10000,
        }))
      );
    }
  }

  return {
    type: 'ML_RESULT',
    maskBase64,
    maskWidth: MASK_W,
    maskHeight: MASK_H,
    hands,
    mlReady: true,
    delegate: activeDelegate,
  };
}

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'meet-vanish-ml') return;

  activePorts.add(port);
  let busy = false;
  let disconnected = false;

  port.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    disconnected = true;
    activePorts.delete(port);
  });

  if (activeDelegate) {
    port.postMessage({ type: 'ML_STATUS', mlReady: activeDelegate !== 'error', delegate: activeDelegate });
  } else {
    ensureModels(desiredComputeMode).catch(() => {});
  }

  port.onMessage.addListener(async (msg) => {
    if (!msg || disconnected) return;

    if (msg.type === 'SET_COMPUTE_MODE') {
      ensureModels(msg.computeMode || 'auto').catch(() => {});
      return;
    }

    if (msg.type !== 'FRAME' || busy) return;
    busy = true;
    try {
      const result = await processFrame(msg);
      if (!disconnected) {
        port.postMessage(result);
      }
    } catch (err) {
      console.warn('[MeetVanish ML] Frame error:', err);
    } finally {
      busy = false;
    }
  });
});

chrome.runtime.sendMessage({ type: 'OFFSCREEN_READY' }).catch(() => {});
ensureModels('auto').catch(() => {});
