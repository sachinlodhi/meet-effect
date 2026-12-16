// Detects whether the machine has a real hardware GPU suitable for WebGL MediaPipe,
// or should automatically use MediaPipe's fast SIMD XNNPACK CPU delegate instead.

const SOFTWARE_GPU_REGEX = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic|vmware|virtualbox|mesa offscreen|angle.*swiftshader/i;

export function detectHardwareProfile() {
  const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency
    ? navigator.hardwareConcurrency
    : 4;

  let renderer = 'unknown';
  let hasRealGpu = false;

  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || 'unknown');
      } else {
        renderer = String(gl.getParameter(gl.RENDERER) || 'unknown');
      }
      hasRealGpu = !SOFTWARE_GPU_REGEX.test(renderer);
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
  } catch (_) {
    hasRealGpu = false;
  }

  return {
    cores,
    renderer,
    hasRealGpu,
    recommendedDelegate: hasRealGpu ? 'GPU' : 'CPU',
  };
}

export function resolveComputeProfile(computeMode = 'auto', hw = null) {
  const profile = hw || detectHardwareProfile();
  const mode = computeMode || 'auto';

  if (mode === 'lite') {
    return {
      mode: 'lite',
      useMl: false,
      delegate: 'LITE',
      maxWidth: 854,
      maxHeight: 480,
      mlIntervalMs: 250,
      qualityScale: 0.5,
      useMaskBlur: false,
      label: 'Lite (No ML)',
    };
  }

  const effectiveDelegate =
    mode === 'gpu' ? 'GPU' : mode === 'cpu' ? 'CPU' : profile.recommendedDelegate;

  if (effectiveDelegate === 'CPU') {
    return {
      mode: mode === 'auto' ? 'auto-cpu' : 'cpu',
      useMl: true,
      delegate: 'CPU',
      maxWidth: 960,
      maxHeight: 540,
      // ~9Hz ML inference on CPU keeps CPU load low (~15-25%) while EMA smoothing keeps mask silky!
      mlIntervalMs: profile.cores >= 8 ? 95 : 125,
      qualityScale: 0.62,
      useMaskBlur: false, // Bilinear upscale from 128x72 naturally feathers edges in <0.4ms on CPU!
      label: 'CPU (XNNPACK)',
    };
  }

  return {
    mode: mode === 'auto' ? 'auto-gpu' : 'gpu',
    useMl: true,
    delegate: 'GPU',
    maxWidth: 1280,
    maxHeight: 720,
    mlIntervalMs: 66,
    qualityScale: 1.0,
    useMaskBlur: true,
    label: 'GPU (WebGL)',
  };
}
