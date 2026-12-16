// Real-time Clean Plate Manager + ML / Chroma Foreground Segmentation Engine.
// Handles:
// 1. Manual clean-plate snapshot (highest realism for empty-chair reveal)
// 2. Smart progressive auto-plate + horizontal edge-inpaint fallback (works even with zero setup!)
// 3. Smooth EMA temporal filtering + feathered alpha mask from MediaPipe Selfie Segmentation
// 4. Fast YCbCr background-diff fallback when ML mask isn't ready yet

export class SegmentationManager {
  constructor() {
    this.width = 640;
    this.height = 360;

    // Clean plate (full-res background canvas)
    this.cleanPlateCanvas = document.createElement('canvas');
    this.cleanPlateCtx = this.cleanPlateCanvas.getContext('2d', { willReadFrequently: true });
    this.hasManualCleanPlate = false;

    // Auto-learned clean plate (progressively captures confirmed background pixels)
    this.autoPlateCanvas = document.createElement('canvas');
    this.autoPlateCtx = this.autoPlateCanvas.getContext('2d', { willReadFrequently: true });
    this.autoPlateConfidence = null; // Float32Array at mask res tracking seen background pixels
    this.autoPlateInitialized = false;

    // Mask buffer at low-res (128x72) for super-fast temporal smoothing & bounding box calc
    this.maskW = 128;
    this.maskH = 72;
    this.smoothMask = new Float32Array(this.maskW * this.maskH);
    this.hasMlMask = false;
    this.lastMlTimestamp = 0;

    this.maskSmallCanvas = document.createElement('canvas');
    this.maskSmallCanvas.width = this.maskW;
    this.maskSmallCanvas.height = this.maskH;
    this.maskSmallCtx = this.maskSmallCanvas.getContext('2d', { willReadFrequently: true });
    this.maskImageData = this.maskSmallCtx.createImageData(this.maskW, this.maskH);

    // Scratch low-res canvases for fast background-diff fallback
    this.diffLiveCanvas = document.createElement('canvas');
    this.diffLiveCanvas.width = this.maskW;
    this.diffLiveCanvas.height = this.maskH;
    this.diffLiveCtx = this.diffLiveCanvas.getContext('2d', { willReadFrequently: true });

    this.diffPlateCanvas = document.createElement('canvas');
    this.diffPlateCanvas.width = this.maskW;
    this.diffPlateCanvas.height = this.maskH;
    this.diffPlateCtx = this.diffPlateCanvas.getContext('2d', { willReadFrequently: true });
    this.diffPlateData = null;

    // Full-resolution feathered alpha mask canvas
    this.maskFullCanvas = document.createElement('canvas');
    this.maskFullCtx = this.maskFullCanvas.getContext('2d');

    // Segmented person-only cutout canvas (RGBA)
    this.personCanvas = document.createElement('canvas');
    this.personCtx = this.personCanvas.getContext('2d', { willReadFrequently: true });

    // Computed normalized person bounding box (0..1)
    this.bbox = { minX: 0.25, maxX: 0.75, minY: 0.12, maxY: 1.0, cx: 0.5, cy: 0.56, coverage: 0.35 };
    this.frameCounter = 0;
    this.useMaskBlur = true;
  }

  resize(width, height) {
    if (this.width === width && this.height === height && this.cleanPlateCanvas.width === width) {
      return;
    }

    // Preserve existing Clean Plate image across resolution changes (e.g. GPU 720p <-> CPU 540p <-> Lite 480p)!
    let savedPlate = null;
    if (this.hasManualCleanPlate && this.cleanPlateCanvas.width > 0 && this.cleanPlateCanvas.height > 0) {
      savedPlate = document.createElement('canvas');
      savedPlate.width = this.cleanPlateCanvas.width;
      savedPlate.height = this.cleanPlateCanvas.height;
      savedPlate.getContext('2d').drawImage(this.cleanPlateCanvas, 0, 0);
    }

    this.width = width;
    this.height = height;

    this.cleanPlateCanvas.width = width;
    this.cleanPlateCanvas.height = height;
    if (savedPlate) {
      this.cleanPlateCtx.drawImage(savedPlate, 0, 0, width, height);
    }

    this.autoPlateCanvas.width = width;
    this.autoPlateCanvas.height = height;
    this.maskFullCanvas.width = width;
    this.maskFullCanvas.height = height;
    this.personCanvas.width = width;
    this.personCanvas.height = height;
    this.autoPlateConfidence = new Float32Array(this.maskW * this.maskH);
    this.autoPlateInitialized = false;
    // Immediately repopulate full-res mask from cached low-res mask so resizing never blanks it out!
    if (this.hasMlMask) {
      this._syncMaskCanvasAndBbox();
    }
  }

  captureCleanPlate(sourceCanvasOrVideo) {
    this.cleanPlateCtx.drawImage(sourceCanvasOrVideo, 0, 0, this.width, this.height);
    this.hasManualCleanPlate = true;

    // Cache downscaled plate for fast fallback background subtraction
    this.diffPlateCtx.drawImage(this.cleanPlateCanvas, 0, 0, this.maskW, this.maskH);
    this.diffPlateData = this.diffPlateCtx.getImageData(0, 0, this.maskW, this.maskH).data;
  }

  clearCleanPlate() {
    this.hasManualCleanPlate = false;
    this.diffPlateData = null;
    this.autoPlateInitialized = false;
  }

  // Receive raw 0..255 confidence mask from MediaPipe (either Uint8Array or Float32Array)
  updateMlMask(rawMask, w, h) {
    if (!rawMask || !w || !h) return;
    const isFloat = rawMask instanceof Float32Array;
    const alpha = this.hasMlMask ? 0.55 : 1.0; // EMA smoothing removes mask jitter
    const inv = 1.0 - alpha;

    for (let y = 0; y < this.maskH; y++) {
      const sy = Math.min(h - 1, Math.floor((y * h) / this.maskH));
      const rowDst = y * this.maskW;
      const rowSrc = sy * w;
      for (let x = 0; x < this.maskW; x++) {
        const sx = Math.min(w - 1, Math.floor((x * w) / this.maskW));
        const val = isFloat ? rawMask[rowSrc + sx] : rawMask[rowSrc + sx] / 255;
        // Sharpen probability around 0.45 for crisp silhouettes
        const shaped = Math.max(0, Math.min(1, (val - 0.28) / 0.44));
        const idx = rowDst + x;
        this.smoothMask[idx] = this.smoothMask[idx] * inv + shaped * alpha;
      }
    }

    this.hasMlMask = true;
    this.lastMlTimestamp = performance.now();
    this._syncMaskCanvasAndBbox();
  }

  // Fast YCbCr clean-plate difference mask when ML is off or still booting
  computeChromaDiffMask(sourceCanvasOrVideo) {
    if (!this.diffPlateData) {
      // No clean plate & no ML yet -> fall back to centered torso silhouette oval
      this._fillFallbackOvalMask();
      return;
    }

    this.diffLiveCtx.drawImage(sourceCanvasOrVideo, 0, 0, this.maskW, this.maskH);
    const live = this.diffLiveCtx.getImageData(0, 0, this.maskW, this.maskH).data;
    const bg = this.diffPlateData;

    const alpha = 0.5;
    const inv = 1 - alpha;
    const n = this.maskW * this.maskH;

    for (let i = 0; i < n; i++) {
      const p = i * 4;
      const dr = live[p] - bg[p];
      const dg = live[p + 1] - bg[p + 1];
      const db = live[p + 2] - bg[p + 2];

      // Weight chrominance higher than luminance to reject chair/wall shadows
      const dy = 0.299 * dr + 0.587 * dg + 0.114 * db;
      const dcb = -0.169 * dr - 0.331 * dg + 0.5 * db;
      const dcr = 0.5 * dr - 0.419 * dg - 0.081 * db;
      const dist = Math.sqrt(dy * dy * 0.45 + dcb * dcb * 2.2 + dcr * dcr * 2.2);

      const prob = Math.max(0, Math.min(1, (dist - 18) / 24));
      this.smoothMask[i] = this.smoothMask[i] * inv + prob * alpha;
    }

    this._syncMaskCanvasAndBbox();
  }

  _fillFallbackOvalMask() {
    for (let y = 0; y < this.maskH; y++) {
      const ny = y / this.maskH;
      for (let x = 0; x < this.maskW; x++) {
        const nx = (x / this.maskW - 0.5) * 2;
        // Head + shoulders synthetic silhouette
        const head = Math.hypot(nx / 0.30, (ny - 0.34) / 0.22);
        const body = Math.hypot(nx / 0.62, (ny - 0.85) / 0.42);
        const d = Math.min(head, body);
        this.smoothMask[y * this.maskW + x] = Math.max(0, Math.min(1, (1.05 - d) * 4.5));
      }
    }
    this._syncMaskCanvasAndBbox();
  }

  _syncMaskCanvasAndBbox() {
    const data = this.maskImageData.data;
    let minX = this.maskW, maxX = 0, minY = this.maskH, maxY = 0;
    let fgCount = 0;
    let sumX = 0, sumY = 0;

    for (let y = 0; y < this.maskH; y++) {
      for (let x = 0; x < this.maskW; x++) {
        const idx = y * this.maskW + x;
        const v = this.smoothMask[idx];
        const byte = Math.round(v * 255);
        const p = idx * 4;
        data[p] = 255;
        data[p + 1] = 255;
        data[p + 2] = 255;
        data[p + 3] = byte;

        if (v > 0.42) {
          fgCount++;
          sumX += x;
          sumY += y;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    this.maskSmallCtx.putImageData(this.maskImageData, 0, 0);

    // Upscale with gentle feathering (skip software Gaussian blur in CPU/Lite mode — bilinear upscale from 128x72 is ~40x faster!)
    this.maskFullCtx.save();
    this.maskFullCtx.clearRect(0, 0, this.width, this.height);
    if (this.useMaskBlur) {
      this.maskFullCtx.filter = 'blur(2.5px)';
    } else {
      this.maskFullCtx.imageSmoothingEnabled = true;
      this.maskFullCtx.imageSmoothingQuality = 'high';
    }
    this.maskFullCtx.drawImage(this.maskSmallCanvas, 0, 0, this.width, this.height);
    this.maskFullCtx.restore();

    if (fgCount > 25) {
      this.bbox = {
        minX: minX / this.maskW,
        maxX: maxX / this.maskW,
        minY: minY / this.maskH,
        maxY: maxY / this.maskH,
        cx: sumX / fgCount / this.maskW,
        cy: sumY / fgCount / this.maskH,
        coverage: fgCount / (this.maskW * this.maskH),
      };
    }
  }

  // Update background clean-plate estimation every few frames when idle
  updateAutoPlate(liveSource) {
    if (this.hasManualCleanPlate) return;
    this.frameCounter++;

    if (!this.autoPlateInitialized) {
      this.autoPlateCtx.drawImage(liveSource, 0, 0, this.width, this.height);
      this.autoPlateInitialized = true;
      return;
    }

    // Only update background every 6th frame to keep CPU usage negligible
    if (this.frameCounter % 6 !== 0) return;

    // Copy confirmed background regions (inverse of person mask) onto autoPlateCanvas
    const ctx = this.autoPlateCtx;
    ctx.save();
    // Create temporary inverted background draw via personCanvas scratch? No, keep it super light:
    // If we have a real ML mask, paint non-person pixels slowly onto autoPlate.
    if (this.hasMlMask) {
      // Draw inverse mask -> update unseen background areas when user shifts
      const tmp = this.personCanvas;
      const tctx = this.personCtx;
      tctx.save();
      tctx.globalCompositeOperation = 'source-over';
      tctx.clearRect(0, 0, this.width, this.height);
      tctx.drawImage(liveSource, 0, 0, this.width, this.height);
      tctx.globalCompositeOperation = 'destination-out';
      tctx.drawImage(this.maskFullCanvas, 0, 0, this.width, this.height);
      tctx.restore();

      ctx.globalAlpha = 0.22;
      ctx.drawImage(tmp, 0, 0);
      ctx.globalAlpha = 1.0;

      // Mark seen background cells
      if (this.autoPlateConfidence) {
        for (let i = 0; i < this.smoothMask.length; i++) {
          if (this.smoothMask[i] < 0.15) {
            this.autoPlateConfidence[i] = Math.min(1, this.autoPlateConfidence[i] + 0.35);
          }
        }
      }
    }
    ctx.restore();
  }

  // Produce a clean empty-room plate right when an effect starts!
  // If user captured a manual clean plate, returns that pixel-perfect plate.
  // Otherwise, performs smooth dilated scanline interpolation across the occluded person region
  // so there is no hard center seam or dark head-outline halo even without a reference frame.
  buildBackgroundSnapshot(liveSource) {
    const out = document.createElement('canvas');
    out.width = this.width;
    out.height = this.height;
    const ctx = out.getContext('2d');

    if (this.hasManualCleanPlate) {
      ctx.drawImage(this.cleanPlateCanvas, 0, 0, this.width, this.height);
      return out;
    }

    // Start from current auto-plate (or live frame)
    ctx.drawImage(this.autoPlateInitialized ? this.autoPlateCanvas : liveSource, 0, 0, this.width, this.height);

    // Work at mask resolution (128x72) for fast, seamless per-scanline inpainting!
    const w = this.maskW;
    const h = this.maskH;
    const lowCanvas = document.createElement('canvas');
    lowCanvas.width = w;
    lowCanvas.height = h;
    const lctx = lowCanvas.getContext('2d', { willReadFrequently: true });
    lctx.drawImage(out, 0, 0, w, h);
    const img = lctx.getImageData(0, 0, w, h);
    const data = img.data;

    // 1. Dilate person mask by 3 low-res pixels (~18px full-res) so hair/shoulder edge halos vanish
    const occluded = new Uint8Array(w * h);
    const dilateR = 3;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (this.smoothMask[y * w + x] > 0.14) {
          const y0 = Math.max(0, y - dilateR);
          const y1 = Math.min(h - 1, y + dilateR);
          const x0 = Math.max(0, x - dilateR);
          const x1 = Math.min(w - 1, x + dilateR);
          for (let yy = y0; yy <= y1; yy++) {
            const row = yy * w;
            for (let xx = x0; xx <= x1; xx++) {
              occluded[row + xx] = 1;
            }
          }
        }
      }
    }

    // 2. Smoothly interpolate each occluded horizontal run from clean left & right wall samples
    const copy = new Uint8ClampedArray(data);
    const samplePx = (sx, sy) => {
      const cx = Math.max(0, Math.min(w - 1, sx));
      const cy = Math.max(0, Math.min(h - 1, sy));
      const i = (cy * w + cx) * 4;
      return [copy[i], copy[i + 1], copy[i + 2]];
    };

    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < w) {
        if (!occluded[y * w + x]) {
          x++;
          continue;
        }
        const runStart = x;
        while (x < w && occluded[y * w + x]) x++;
        const runEnd = x - 1;
        const span = Math.max(1, runEnd - runStart + 1);

        const hasLeft = runStart > 1;
        const hasRight = runEnd < w - 2;

        // Average a 3-pixel clean strip just outside left/right edge for smooth noise-free wall color
        let lr = 0, lg = 0, lb = 0;
        let rr = 0, rg = 0, rb = 0;
        if (hasLeft) {
          for (let k = 1; k <= 3; k++) {
            const [r, g, b] = samplePx(runStart - k, y);
            lr += r; lg += g; lb += b;
          }
          lr /= 3; lg /= 3; lb /= 3;
        }
        if (hasRight) {
          for (let k = 1; k <= 3; k++) {
            const [r, g, b] = samplePx(runEnd + k, y);
            rr += r; rg += g; rb += b;
          }
          rr /= 3; rg /= 3; rb /= 3;
        }
        if (!hasLeft && hasRight) { lr = rr; lg = rg; lb = rb; }
        if (!hasRight && hasLeft) { rr = lr; rg = lg; rb = lb; }

        for (let px = runStart; px <= runEnd; px++) {
          // Smoothstep crossfade left -> right (no center seam!)
          const u = (px - runStart + 0.5) / span;
          const s = u * u * (3 - 2 * u);
          const idx = (y * w + px) * 4;
          data[idx] = Math.round(lr + (rr - lr) * s);
          data[idx + 1] = Math.round(lg + (rg - lg) * s);
          data[idx + 2] = Math.round(lb + (rb - lb) * s);
          data[idx + 3] = 255;
        }
      }
    }

    lctx.putImageData(img, 0, 0);

    // 3. Build a dilated feathered mask at full-res and blend the smooth inpaint seamlessly over out
    const dilatedMaskCanvas = document.createElement('canvas');
    dilatedMaskCanvas.width = w;
    dilatedMaskCanvas.height = h;
    const dctx = dilatedMaskCanvas.getContext('2d');
    const dmImg = dctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      dmImg.data[i * 4] = 255;
      dmImg.data[i * 4 + 1] = 255;
      dmImg.data[i * 4 + 2] = 255;
      dmImg.data[i * 4 + 3] = occluded[i] ? 255 : 0;
    }
    dctx.putImageData(dmImg, 0, 0);

    const patchFull = document.createElement('canvas');
    patchFull.width = this.width;
    patchFull.height = this.height;
    const pctx = patchFull.getContext('2d');
    pctx.save();
    if (this.useMaskBlur) pctx.filter = 'blur(10px)';
    pctx.drawImage(lowCanvas, 0, 0, this.width, this.height);
    pctx.globalCompositeOperation = 'destination-in';
    if (this.useMaskBlur) pctx.filter = 'blur(8px)';
    pctx.drawImage(dilatedMaskCanvas, 0, 0, this.width, this.height);
    pctx.restore();

    ctx.drawImage(patchFull, 0, 0);
    return out;
  }

  // Extract a crisp transparent-background cutout of ONLY the person from liveSource
  extractPersonCutout(liveSource, targetCanvas = null) {
    const out = targetCanvas || this.personCanvas;
    if (out.width !== this.width || out.height !== this.height) {
      out.width = this.width;
      out.height = this.height;
    }
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.drawImage(liveSource, 0, 0, this.width, this.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(this.maskFullCanvas, 0, 0, this.width, this.height);
    ctx.restore();
    return out;
  }

  // Step per frame when no effect is active
  stepIdle(liveSource, mlEnabled) {
    const mlFresh = this.hasMlMask && (performance.now() - this.lastMlTimestamp < 2500);
    if (!mlEnabled || !mlFresh) {
      this.computeChromaDiffMask(liveSource);
    }
    this.updateAutoPlate(liveSource);
  }
}
