// Ultra-stable 1-hand & 2-hand gesture classifier over MediaPipe 21-point hand landmarks.
// Engineered for ZERO false positives during live video calls:
//   - Requires hand clearly raised & upright toward camera (palmScale >= 0.09, knuckles above wrist)
//   - Thanos Snap requires >= 160ms deliberate upright tight pinch followed by sharp downward flick
//   - Static holds (V-Sign / Shinobi Seal, etc.) require steady 900ms hold + strict finger geometry
//   - Default 'safe-triggers' mode listens ONLY to deliberate Snap + upright V-Sign (never folded hands!)

import { EFFECTS } from './constants.js';

const GESTURE_TO_EFFECT = Object.fromEntries(
  EFFECTS.filter((e) => e.gestureId).map((e) => [e.gestureId, e.id])
);

export const GESTURE_LABELS = {
  snap: 'Thanos Snap',
  prayer_seal: 'Jutsu Clap / Seal',
  shinobi_seal: 'V-Sign / Shinobi Seal',
  point_up: '1-Finger Point',
  three_fingers: '3-Finger Kamui',
  shaka: 'Shaka Sign',
  horns: 'Rock-On Horns',
  open_palm: 'Open Palm',
  fist: 'Closed Fist',
};

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Hand must be deliberately raised upright (middle MCP clearly above wrist)
function isHandUpright(lm, palmScale) {
  return lm[9].y < lm[0].y - palmScale * 0.42;
}

function isFingerExtended(lm, tipIdx, pipIdx, mcpIdx) {
  const wrist = lm[0];
  const dTip = dist2D(lm[tipIdx], wrist);
  const dPip = dist2D(lm[pipIdx], wrist);
  const dMcp = dist2D(lm[mcpIdx], wrist);
  return dTip > dPip * 1.09 && dTip > dMcp * 1.32;
}

function isFingerCurled(lm, tipIdx, pipIdx, mcpIdx) {
  const wrist = lm[0];
  const dTip = dist2D(lm[tipIdx], wrist);
  const dPip = dist2D(lm[pipIdx], wrist);
  const dMcp = dist2D(lm[mcpIdx], wrist);
  return dTip < dPip * 1.04 || dTip < dMcp * 1.16;
}

function isThumbExtended(lm, palmScale) {
  const dThumbIndexMcp = dist2D(lm[4], lm[5]);
  const dThumbPinkyMcp = dist2D(lm[4], lm[17]);
  return dThumbIndexMcp > palmScale * 0.46 && dThumbPinkyMcp > palmScale * 0.90;
}

export class GestureDetector {
  constructor() {
    this.pinchWindow = [];
    this.pinchStartMs = 0;
    this.clapWindow = [];
    this.holdGesture = null;
    this.holdStartMs = 0;
    this.holdCenter = null;
    this.lastTriggerMs = -Infinity;
    this.cooldownMs = 4000;
  }

  reset() {
    this.pinchWindow = [];
    this.pinchStartMs = 0;
    this.clapWindow = [];
    this.holdGesture = null;
    this.holdStartMs = 0;
    this.holdCenter = null;
  }

  _isGestureAllowed(gestureId, mode) {
    // Default safe-triggers: ONLY deliberate Snap + steady upright V-Sign (never folded hands!)
    if (mode === 'safe-triggers') {
      return gestureId === 'snap' || gestureId === 'shinobi_seal';
    }
    if (mode === 'snap-only') return gestureId === 'snap';
    if (mode === 'clap-only') return gestureId === 'prayer_seal';
    if (mode === 'shinobi-only') return gestureId === 'shinobi_seal';
    return true; // 'active-effect' | 'per-effect'
  }

  update(hands, config, nowMs = performance.now()) {
    const mode = config.gestureMode || 'safe-triggers';
    const idleResult = {
      detected: null,
      label: null,
      statusText: null,
      progress: 0,
      triggered: false,
      triggeredEffectId: null,
      handCenter: null,
      handsCount: hands ? hands.length : 0,
    };

    if (!hands || hands.length === 0) {
      this.holdGesture = null;
      this.holdStartMs = 0;
      this.pinchStartMs = 0;
      return idleResult;
    }

    const active = config.gestureEnabled && (config.gestureAlwaysOn || config.gestureArmed);
    const inCooldown = nowMs - this.lastTriggerMs < this.cooldownMs;

    // 1. TWO-HAND JUTSU CLAP / PRAYER SEAL (requires BOTH hands upright & open/extended, never folded hands on desk!)
    if (hands.length >= 2 && this._isGestureAllowed('prayer_seal', mode)) {
      const h0 = hands[0];
      const h1 = hands[1];
      const s0 = dist2D(h0[0], h0[9]);
      const s1 = dist2D(h1[0], h1[9]);
      const scaleAvg = (s0 + s1) * 0.5;
      const bothUpright = isHandUpright(h0, s0) && isHandUpright(h1, s1);

      if (scaleAvg >= 0.085 && bothUpright) {
        const center0 = { x: (h0[0].x + h0[9].x) * 0.5, y: (h0[0].y + h0[9].y) * 0.5 };
        const center1 = { x: (h1[0].x + h1[9].x) * 0.5, y: (h1[0].y + h1[9].y) * 0.5 };
        const palmDist = dist2D(center0, center1) / scaleAvg;
        const midCenter = { x: (center0.x + center1.x) * 0.5, y: (center0.y + center1.y) * 0.5 };

        this.clapWindow.push({ t: nowMs, dist: palmDist });
        while (this.clapWindow.length > 0 && nowMs - this.clapWindow[0].t > 450) {
          this.clapWindow.shift();
        }

        // Sharp deliberate clap: upright palms start clearly wide (> 1.75) and slam together (< 0.62)
        const wasWideApart = this.clapWindow.some((c) => c.dist > 1.75 && nowMs - c.t >= 45);
        if (palmDist < 0.62 && wasWideApart && active && !inCooldown) {
          this.clapWindow = [];
          this.holdGesture = null;
          this.lastTriggerMs = nowMs;
          return {
            detected: 'prayer_seal',
            label: GESTURE_LABELS.prayer_seal,
            statusText: 'CLAP!',
            progress: 1,
            triggered: true,
            triggeredEffectId: this._resolveEffect('prayer_seal', config),
            handCenter: midCenter,
            handsCount: hands.length,
          };
        }

        // Steady upright Prayer Seal (palms tightly together < 0.58 + fingers upright)
        const fingersUp = h0[8].y < h0[5].y && h1[8].y < h1[5].y;
        if (palmDist < 0.58 && fingersUp) {
          return this._advanceHold('prayer_seal', midCenter, hands.length, active, inCooldown, config, nowMs);
        }
      }
    }

    // Pick largest clearly raised hand in frame
    let bestHand = hands[0];
    let bestScale = 0;
    for (const h of hands) {
      const s = dist2D(h[0], h[9]);
      if (s > bestScale) {
        bestScale = s;
        bestHand = h;
      }
    }

    // Reject distant/resting hands near keyboard or non-upright casual hand movements!
    if (bestScale < 0.09 || !isHandUpright(bestHand, bestScale)) {
      this.holdGesture = null;
      this.holdStartMs = 0;
      this.pinchStartMs = 0;
      return idleResult;
    }

    const palmScale = bestScale;
    const handCenter = {
      x: (bestHand[0].x + bestHand[9].x) * 0.5,
      y: (bestHand[0].y + bestHand[9].y) * 0.5,
    };

    // 2. STRICT BIOMECHANICAL THANOS SNAP DETECTOR
    //    - Must hold a TIGHT upright pinch (pinchDist < 0.32) for >= 160ms first (eliminates casual 1-frame touches!)
    //    - Holding pinch NEVER auto-fires! Shows "Poised — SNAP now!"
    //    - ONLY fires on explosive snap release: pinchDist jumps to > 0.64 (delta >= 0.32) while middle snaps DOWN (< 1.32)
    if (this._isGestureAllowed('snap', mode)) {
      const pinchDist = dist2D(bestHand[4], bestHand[12]) / palmScale;
      const midToWrist = dist2D(bestHand[12], bestHand[0]) / palmScale;
      const midExt = isFingerExtended(bestHand, 12, 10, 9);
      const rngCurl = isFingerCurled(bestHand, 16, 14, 13);
      const pnkCurl = isFingerCurled(bestHand, 20, 18, 17);

      const isPinched = pinchDist < 0.33 && !midExt && rngCurl && pnkCurl;

      if (isPinched) {
        if (!this.pinchStartMs) this.pinchStartMs = nowMs;
      } else if (nowMs - this.pinchStartMs > 450) {
        this.pinchStartMs = 0;
      }

      const pinchHeldMs = isPinched && this.pinchStartMs ? nowMs - this.pinchStartMs : 0;
      const coiledEnough = pinchHeldMs >= 160;

      this.pinchWindow.push({ t: nowMs, coiled: coiledEnough, pinchDist, midToWrist });
      while (this.pinchWindow.length > 0 && nowMs - this.pinchWindow[0].t > 420) {
        this.pinchWindow.shift();
      }

      // Check explosive snap release strictly AFTER a deliberate >= 160ms coiled pinch!
      if (!isPinched && pinchDist > 0.62 && !midExt && midToWrist < 1.35 && this.pinchWindow.length >= 2) {
        let minCoiledPinch = Infinity;
        let hadCoiledPinch = false;
        for (const s of this.pinchWindow) {
          const dt = nowMs - s.t;
          if (s.coiled && dt >= 30 && dt <= 380) {
            hadCoiledPinch = true;
            if (s.pinchDist < minCoiledPinch) minCoiledPinch = s.pinchDist;
          }
        }
        const deltaPinch = pinchDist - minCoiledPinch;

        if (hadCoiledPinch && deltaPinch >= 0.30) {
          this.pinchWindow = [];
          this.pinchStartMs = 0;
          this.holdGesture = null;
          if (active && !inCooldown) {
            this.lastTriggerMs = nowMs;
            return {
              detected: 'snap',
              label: GESTURE_LABELS.snap,
              statusText: 'SNAP!',
              progress: 1,
              triggered: true,
              triggeredEffectId: this._resolveEffect('snap', config),
              handCenter,
              handsCount: hands.length,
            };
          }
        }
      }

      // Only show Poised UI once held >= 160ms so brief passing finger touches don't flicker HUD
      if (coiledEnough) {
        this.holdGesture = null;
        this.holdStartMs = 0;
        return {
          detected: 'snap',
          label: GESTURE_LABELS.snap,
          statusText: active ? 'Poised — SNAP now!' : 'Poised (Disarmed)',
          progress: 0,
          triggered: false,
          triggeredEffectId: null,
          handCenter,
          handsCount: hands.length,
        };
      }
    }

    if (mode === 'snap-only' || mode === 'clap-only') {
      this.holdGesture = null;
      this.holdStartMs = 0;
      return { ...idleResult, handCenter };
    }

    // 3. Classify deliberate upright static 1-hand poses
    const pose = this._classifyPose(bestHand, palmScale);
    if (!pose || !this._isGestureAllowed(pose, mode)) {
      this.holdGesture = null;
      this.holdStartMs = 0;
      return { ...idleResult, handCenter };
    }

    return this._advanceHold(pose, handCenter, hands.length, active, inCooldown, config, nowMs);
  }

  _advanceHold(pose, handCenter, handsCount, active, inCooldown, config, nowMs) {
    if (!active || inCooldown) {
      return {
        detected: pose,
        label: GESTURE_LABELS[pose],
        statusText: inCooldown ? 'Cooldown' : 'Disarmed',
        progress: 0,
        triggered: false,
        triggeredEffectId: null,
        handCenter,
        handsCount,
      };
    }

    // Require hand to stay reasonably steady while charging (resets if waving/moving rapidly!)
    if (this.holdGesture !== pose) {
      this.holdGesture = pose;
      this.holdStartMs = nowMs;
      this.holdCenter = { ...handCenter };
    } else if (this.holdCenter && dist2D(this.holdCenter, handCenter) > 0.14) {
      // Hand moved too fast (talking/waving) -> restart hold timer cleanly!
      this.holdStartMs = nowMs;
      this.holdCenter = { ...handCenter };
    }

    const holdRequired = Math.max(550, config.gestureHoldMs ?? 900);
    const elapsed = nowMs - this.holdStartMs;
    const progress = Math.min(1, elapsed / holdRequired);

    if (progress >= 1) {
      this.holdGesture = null;
      this.holdStartMs = 0;
      this.holdCenter = null;
      this.lastTriggerMs = nowMs;
      return {
        detected: pose,
        label: GESTURE_LABELS[pose],
        statusText: 'TRIGGERED!',
        progress: 1,
        triggered: true,
        triggeredEffectId: this._resolveEffect(pose, config),
        handCenter,
        handsCount,
      };
    }

    return {
      detected: pose,
      label: GESTURE_LABELS[pose],
      statusText: `Hold ${Math.round(progress * 100)}%`,
      progress,
      triggered: false,
      triggeredEffectId: null,
      handCenter,
      handsCount,
    };
  }

  _classifyPose(lm, palmScale) {
    const idxExt = isFingerExtended(lm, 8, 6, 5);
    const midExt = isFingerExtended(lm, 12, 10, 9);
    const rngExt = isFingerExtended(lm, 16, 14, 13);
    const pnkExt = isFingerExtended(lm, 20, 18, 17);

    const idxCurl = isFingerCurled(lm, 8, 6, 5);
    const midCurl = isFingerCurled(lm, 12, 10, 9);
    const rngCurl = isFingerCurled(lm, 16, 14, 13);
    const pnkCurl = isFingerCurled(lm, 20, 18, 17);
    const thumbExt = isThumbExtended(lm, palmScale);

    // 1. Matrix Horns (index + pinky clearly up, middle + ring tightly curled)
    if (idxExt && pnkExt && midCurl && rngCurl && lm[8].y < lm[6].y && lm[20].y < lm[18].y) {
      return 'horns';
    }

    // 2. Shaka Sign (thumb + pinky extended, index + middle + ring tightly curled)
    if (thumbExt && pnkExt && idxCurl && midCurl && rngCurl) {
      return 'shaka';
    }

    // 3. Three Fingers Up (index + middle + ring extended, pinky tightly curled)
    if (idxExt && midExt && rngExt && pnkCurl && lm[8].y < lm[6].y && lm[12].y < lm[10].y && lm[16].y < lm[14].y) {
      return 'three_fingers';
    }

    // 4. STRICT V-Shape Peace Sign / Anime Shinobi Two-Finger Seal!
    //    - Both index & middle strongly straight upright (tip clearly above PIP, well above wrist)
    //    - Ring & pinky genuinely curled below knuckles (prevents false triggers from waving/angled hands!)
    if (
      idxExt &&
      midExt &&
      !rngExt &&
      !pnkExt &&
      rngCurl &&
      pnkCurl &&
      lm[8].y < lm[6].y - palmScale * 0.25 &&
      lm[12].y < lm[10].y - palmScale * 0.25 &&
      lm[16].y > lm[10].y &&
      lm[20].y > lm[10].y
    ) {
      return 'shinobi_seal';
    }

    // 5. One-Finger Point Up (only index clearly upright, middle + ring + pinky curled)
    if (idxExt && midCurl && rngCurl && pnkCurl && lm[8].y < lm[6].y - palmScale * 0.25) {
      return 'point_up';
    }

    // 6. Open Palm (all 4 fingers + thumb clearly extended upright)
    if (
      idxExt &&
      midExt &&
      rngExt &&
      pnkExt &&
      thumbExt &&
      lm[8].y < lm[6].y &&
      lm[12].y < lm[10].y &&
      lm[16].y < lm[14].y
    ) {
      return 'open_palm';
    }

    // 7. Closed Fist (all 4 fingers + thumb tightly curled)
    if (idxCurl && midCurl && rngCurl && pnkCurl && !thumbExt) {
      return 'fist';
    }

    return null;
  }

  _resolveEffect(gestureId, config) {
    const mode = config.gestureMode || 'safe-triggers';
    if (mode === 'per-effect') {
      return GESTURE_TO_EFFECT[gestureId] || config.activeEffect || 'thanos';
    }
    return config.activeEffect || 'thanos';
  }

  // Dedicated detector while VANISHED (no manual re-arming required!).
  // Reappears cinematically on:
  //   1. Deliberate Real Finger Snap (>= 160ms tight upright pinch -> sharp downward release)
  //   2. Upright 2-Hand Clap
  //   3. Steady Upright Open Palm Hold (750ms)
  updateForReappear(hands, config, nowMs = performance.now()) {
    const idle = {
      detected: null,
      label: null,
      statusText: null,
      progress: 0,
      triggered: false,
      handsCount: hands ? hands.length : 0,
    };

    if (!config.gestureEnabled || !hands || hands.length === 0) {
      this.holdGesture = null;
      this.holdStartMs = 0;
      this.pinchStartMs = 0;
      return idle;
    }

    // 1. Upright 2-Hand Clap to reappear
    if (hands.length >= 2) {
      const h0 = hands[0];
      const h1 = hands[1];
      const s0 = dist2D(h0[0], h0[9]);
      const s1 = dist2D(h1[0], h1[9]);
      const scaleAvg = (s0 + s1) * 0.5;
      if (scaleAvg >= 0.085 && isHandUpright(h0, s0) && isHandUpright(h1, s1)) {
        const c0 = { x: (h0[0].x + h0[9].x) * 0.5, y: (h0[0].y + h0[9].y) * 0.5 };
        const c1 = { x: (h1[0].x + h1[9].x) * 0.5, y: (h1[0].y + h1[9].y) * 0.5 };
        const palmDist = dist2D(c0, c1) / scaleAvg;

        this.clapWindow.push({ t: nowMs, dist: palmDist });
        while (this.clapWindow.length > 0 && nowMs - this.clapWindow[0].t > 450) {
          this.clapWindow.shift();
        }
        const wasWideApart = this.clapWindow.some((c) => c.dist > 1.75 && nowMs - c.t >= 45);
        if (palmDist < 0.62 && wasWideApart) {
          this.clapWindow = [];
          this.holdGesture = null;
          this.lastTriggerMs = nowMs;
          return {
            detected: 'reappear_clap',
            label: 'Clap to Reappear',
            statusText: 'REAPPEARING!',
            progress: 1,
            triggered: true,
            handsCount: hands.length,
          };
        }
      }
    }

    // Pick largest raised upright hand
    let bestHand = hands[0];
    let bestScale = 0;
    for (const h of hands) {
      const s = dist2D(h[0], h[9]);
      if (s > bestScale) {
        bestScale = s;
        bestHand = h;
      }
    }
    if (bestScale < 0.09 || !isHandUpright(bestHand, bestScale)) {
      this.holdGesture = null;
      this.holdStartMs = 0;
      this.pinchStartMs = 0;
      return idle;
    }

    const palmScale = bestScale;
    const handCenter = {
      x: (bestHand[0].x + bestHand[9].x) * 0.5,
      y: (bestHand[0].y + bestHand[9].y) * 0.5,
    };

    // 2. Deliberate Finger Snap to reappear
    const pinchDist = dist2D(bestHand[4], bestHand[12]) / palmScale;
    const midToWrist = dist2D(bestHand[12], bestHand[0]) / palmScale;
    const midExt = isFingerExtended(bestHand, 12, 10, 9);
    const rngCurl = isFingerCurled(bestHand, 16, 14, 13);
    const pnkCurl = isFingerCurled(bestHand, 20, 18, 17);
    const isPinched = pinchDist < 0.33 && !midExt && rngCurl && pnkCurl;

    if (isPinched) {
      if (!this.pinchStartMs) this.pinchStartMs = nowMs;
    } else if (nowMs - this.pinchStartMs > 450) {
      this.pinchStartMs = 0;
    }
    const coiledEnough = isPinched && this.pinchStartMs && nowMs - this.pinchStartMs >= 160;

    this.pinchWindow.push({ t: nowMs, coiled: coiledEnough, pinchDist, midToWrist });
    while (this.pinchWindow.length > 0 && nowMs - this.pinchWindow[0].t > 420) {
      this.pinchWindow.shift();
    }

    if (!isPinched && pinchDist > 0.62 && !midExt && midToWrist < 1.35 && this.pinchWindow.length >= 2) {
      let minCoiledPinch = Infinity;
      let hadCoiledPinch = false;
      for (const s of this.pinchWindow) {
        const dt = nowMs - s.t;
        if (s.coiled && dt >= 30 && dt <= 380) {
          hadCoiledPinch = true;
          if (s.pinchDist < minCoiledPinch) minCoiledPinch = s.pinchDist;
        }
      }
      if (hadCoiledPinch && pinchDist - minCoiledPinch >= 0.30) {
        this.pinchWindow = [];
        this.pinchStartMs = 0;
        this.holdGesture = null;
        this.lastTriggerMs = nowMs;
        return {
          detected: 'reappear_snap',
          label: 'Snap to Reappear',
          statusText: 'REAPPEARING!',
          progress: 1,
          triggered: true,
          handsCount: hands.length,
        };
      }
    }

    if (coiledEnough) {
      this.holdGesture = null;
      this.holdStartMs = 0;
      return {
        detected: 'reappear_snap',
        label: 'Reappear Snap',
        statusText: 'Poised — SNAP to return!',
        progress: 0,
        triggered: false,
        handsCount: hands.length,
      };
    }

    // 3. Steady Upright Open Palm Hold (750ms) to return
    const pose = this._classifyPose(bestHand, palmScale);
    if (pose === 'open_palm') {
      if (this.holdGesture !== 'reappear_palm') {
        this.holdGesture = 'reappear_palm';
        this.holdStartMs = nowMs;
        this.holdCenter = { ...handCenter };
      } else if (this.holdCenter && dist2D(this.holdCenter, handCenter) > 0.14) {
        this.holdStartMs = nowMs;
        this.holdCenter = { ...handCenter };
      }
      const progress = Math.min(1, (nowMs - this.holdStartMs) / 750);
      if (progress >= 1) {
        this.holdGesture = null;
        this.holdStartMs = 0;
        this.holdCenter = null;
        this.lastTriggerMs = nowMs;
        return {
          detected: 'reappear_palm',
          label: 'Open Palm Reappear',
          statusText: 'REAPPEARING!',
          progress: 1,
          triggered: true,
          handsCount: hands.length,
        };
      }
      return {
        detected: 'reappear_palm',
        label: 'Open Palm to Return',
        statusText: `Hold ${Math.round(progress * 100)}%`,
        progress,
        triggered: false,
        handsCount: hands.length,
      };
    }

    this.holdGesture = null;
    this.holdStartMs = 0;
    return idle;
  }
}
