// Offscreen ML Engine — Runs completely inside extension origin (zero Google Meet CSP issues!).
// Loads local bundled MediaPipe Selfie Segmenter + Hand Landmarker on GPU (with CPU auto-fallback).

// MediaPipe's C++/WASM runtime writes normal INFO/WARNING diagnostics to stderr (console.error),
// which Chrome surfaces as red extension "Errors" badges. Route benign MediaPipe C++ info logs to console.info.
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

let segmenter = null;
let handLandmarker = null;
let initPromise = null;
let delegateUsed = 'initializing';
let lastTimestamp = 0;

const MASK_W = 128;
const MASK_H = 72;

// Scratch canvas to decode incoming 256x144 JPEG frames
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

async function initModels() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const wasmPath = chrome.runtime.getURL('wasm');
    const segModelPath = chrome.runtime.getURL('models/selfie_segmenter_landscape.tflite');
    const handModelPath = chrome.runtime.getURL('models/hand_landmarker.task');

    const vision = await FilesetResolver.forVisionTasks(wasmPath);

    async function createWithFallback(createFn) {
      try {
        const res = await createFn('GPU');
        delegateUsed = 'GPU';
        return res;
      } catch (gpuErr) {
        console.warn('[MeetVanish ML] GPU delegate unavailable, falling back to CPU:', gpuErr);
        delegateUsed = 'CPU';
        return createFn('CPU');
      }
    }

    const [seg, hand] = await Promise.all([
      createWithFallback((delegate) =>
        ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: segModelPath,
            delegate,
          },
          runningMode: 'VIDEO',
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        })
      ),
      createWithFallback((delegate) =>
        HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: handModelPath,
            delegate,
          },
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
    console.log('[MeetVanish ML] Ready! Delegate:', delegateUsed);
    return true;
  })().catch((err) => {
    console.error('[MeetVanish ML] Initialization failed:', err);
    delegateUsed = 'error';
    initPromise = null;
    throw err;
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
  if (!segmenter || !handLandmarker) {
    await initModels();
  }

  // Decode dataUrl -> ImageBitmap -> draw onto 256x144 canvas
  const res = await fetch(msg.dataUrl);
  const blob = await res.blob();
  const bmp = await createImageBitmap(blob);

  if (frameCanvas.width !== bmp.width || frameCanvas.height !== bmp.height) {
    frameCanvas.width = bmp.width;
    frameCanvas.height = bmp.height;
  }
  frameCtx.drawImage(bmp, 0, 0);
  bmp.close();

  // Strictly monotonic timestamp required by MediaPipe VIDEO mode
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
    delegate: delegateUsed,
  };
}

// Move listener registration BEFORE announcing readiness so background/bridge can connect cleanly
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'meet-vanish-ml') return;

  let busy = false;
  let disconnected = false;

  port.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    disconnected = true;
  });

  // Announce readiness once loaded
  initModels()
    .then(() => {
      if (!disconnected) {
        port.postMessage({ type: 'ML_STATUS', mlReady: true, delegate: delegateUsed });
      }
    })
    .catch((err) => {
      if (!disconnected) {
        port.postMessage({ type: 'ML_STATUS', mlReady: false, error: String(err) });
      }
    });

  port.onMessage.addListener(async (msg) => {
    if (!msg || msg.type !== 'FRAME' || busy || disconnected) return;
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

// Announce listener readiness to background.js immediately, then pre-warm models
chrome.runtime.sendMessage({ type: 'OFFSCREEN_READY' }).catch(() => {});
initModels().catch(() => {});
