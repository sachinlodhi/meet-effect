// High-reliability 1-hand & 2-hand gesture classifier over MediaPipe 21-point hand landmarks.
//
// KEY DESIGN FOR THANOS SNAP:
//   Holding thumb + middle finger pinched together NEVER auto-fires!
//   Instead it enters a "Snap Poised" state and ONLY fires when you ACTUALLY SNAP
//   (rapid separation of thumb & middle finger with middle finger flicking DOWN toward palm,
//   NOT slowly opening your hand).
//
// Gesture Modes:
//   - 'snap-only'     : Only a real Finger Snap triggers your selected effect (default — zero false triggers!)
//   - 'clap-only'     : Only a 2-Hand Jutsu Clap / Prayer Seal triggers your selected effect
//   - 'shinobi-only'  : Only a 2-Finger Shinobi Seal hold triggers your selected effect
//   - 'active-effect' : Any of the 9 gestures triggers your selected effect
//   - 'per-effect'    : Each gesture triggers its mapped signature effect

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

function isFingerExtended(lm, tipIdx, pipIdx, mcpIdx) {
  const wrist = lm[0];
  const dTip = dist2D(lm[tipIdx], wrist);
  const dPip = dist2D(lm[pipIdx], wrist);
  const dMcp = dist2D(lm[mcpIdx], wrist);
  return dTip > dPip * 1.05 && dTip > dMcp * 1.22;
}

function isFingerCurled(lm, tipIdx, pipIdx, mcpIdx) {
  const wrist = lm[0];
  const dTip = dist2D(lm[tipIdx], wrist);
  const dPip = dist2D(lm[pipIdx], wrist);
  const dMcp = dist2D(lm[mcpIdx], wrist);
  return dTip < dPip * 1.12 || dTip < dMcp * 1.24;
}

function isThumbExtended(lm, palmScale) {
  const dThumbIndexMcp = dist2D(lm[4], lm[5]);
  const dThumbPinkyMcp = dist2D(lm[4], lm[17]);
  return dThumbIndexMcp > palmScale * 0.42 && dThumbPinkyMcp > palmScale * 0.85;
}

export class GestureDetector {
  constructor() {
    this.pinchWindow = [];
    this.clapWindow = [];
    this.holdGesture = null;
    this.holdStartMs = 0;
    this.lastTriggerMs = -Infinity;
    this.cooldownMs = 3600;
  }

  reset() {
    this.pinchWindow = [];
    this.clapWindow = [];
    this.holdGesture = null;
    this.holdStartMs = 0;
  }

  _isGestureAllowed(gestureId, mode) {
    if (mode === 'safe-triggers') {
      return gestureId === 'snap' || gestureId === 'shinobi_seal' || gestureId === 'prayer_seal';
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
      return idleResult;
    }

    const active = config.gestureEnabled && (config.gestureAlwaysOn || config.gestureArmed);
    const inCooldown = nowMs - this.lastTriggerMs < this.cooldownMs;

    // 1. Check TWO-HAND ANIME JUTSU CLAP / PRAYER SEAL
    if (hands.length >= 2 && this._isGestureAllowed('prayer_seal', mode)) {
      const h0 = hands[0];
      const h1 = hands[1];
      const scaleAvg = Math.max(0.04, (dist2D(h0[0], h0[9]) + dist2D(h1[0], h1[9])) * 0.5);
      if (scaleAvg >= 0.065) {
        const center0 = { x: (h0[0].x + h0[9].x) * 0.5, y: (h0[0].y + h0[9].y) * 0.5 };
        const center1 = { x: (h1[0].x + h1[9].x) * 0.5, y: (h1[0].y + h1[9].y) * 0.5 };
        const palmDist = dist2D(center0, center1) / scaleAvg;
        const midCenter = { x: (center0.x + center1.x) * 0.5, y: (center0.y + center1.y) * 0.5 };

        this.clapWindow.push({ t: nowMs, dist: palmDist });
        while (this.clapWindow.length > 0 && nowMs - this.clapWindow[0].t > 520) {
          this.clapWindow.shift();
        }

        // Dynamic Boogie-Woogie Clap: hands were apart (> 1.45) and slammed together (< 0.82)!
        const wasApart = this.clapWindow.some((c) => c.dist > 1.45 && nowMs - c.t >= 40);
        if (palmDist < 0.82 && wasApart && active && !inCooldown) {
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

        // Steady Prayer / Domain Seal hold (palms close together)
        if (palmDist < 0.82) {
          return this._advanceHold('prayer_seal', midCenter, hands.length, active, inCooldown, config, nowMs);
        }
      }
    }

    // Pick largest clearly-visible hand in frame
    let bestHand = hands[0];
    let bestScale = 0;
    for (const h of hands) {
      const s = dist2D(h[0], h[9]);
      if (s > bestScale) {
        bestScale = s;
        bestHand = h;
      }
    }

    // Ignore tiny distant hands (e.g. resting on keyboard/desk) to prevent false triggers
    if (bestScale < 0.072) {
      this.holdGesture = null;
      this.holdStartMs = 0;
      return idleResult;
    }

    const palmScale = bestScale;
    const handCenter = {
      x: (bestHand[0].x + bestHand[9].x) * 0.5,
      y: (bestHand[0].y + bestHand[9].y) * 0.5,
    };

    // 2. TRUE BIOMECHANICAL THANOS SNAP DETECTOR
    //    - Holding thumb + middle pinched NEVER fires! Shows "Snap Poised — Flick!"
    //    - ONLY fires on actual snap release: rapid thumb/middle separation + middle finger
    //      snapping DOWN into palm (NOT simply opening your fingers outward!)
    if (this._isGestureAllowed('snap', mode)) {
      const pinchDist = dist2D(bestHand[4], bestHand[12]) / palmScale;
      const midToWrist = dist2D(bestHand[12], bestHand[0]) / palmScale;
      const midExt = isFingerExtended(bestHand, 12, 10, 9);
      const rngCurl = isFingerCurled(bestHand, 16, 14, 13);
      const pnkCurl = isFingerCurled(bestHand, 20, 18, 17);

      // Coiled snap pinch: thumb tip (4) pressed against middle tip (12), middle not straight up, ring & pinky curled
      const isPinched = pinchDist < 0.40 && !midExt && rngCurl && pnkCurl;

      this.pinchWindow.push({ t: nowMs, pinched: isPinched, pinchDist, midToWrist });
      while (this.pinchWindow.length > 0 && nowMs - this.pinchWindow[0].t > 450) {
        this.pinchWindow.shift();
      }

      // Check for true snap flick right after being pinched!
      if (!isPinched && pinchDist > 0.52 && !midExt && midToWrist < 1.52 && this.pinchWindow.length >= 2) {
        let minRecentPinch = Infinity;
        let hadPinch = false;
        for (const s of this.pinchWindow) {
          const dt = nowMs - s.t;
          if (s.pinched && dt >= 30 && dt <= 420) {
            hadPinch = true;
            if (s.pinchDist < minRecentPinch) minRecentPinch = s.pinchDist;
          }
        }
        const deltaPinch = pinchDist - minRecentPinch;

        if (hadPinch && deltaPinch >= 0.20) {
          this.pinchWindow = [];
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

      // While holding the snap wind-up pinch, clearly tell user we're poised & waiting for the snap!
      if (isPinched) {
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

    // If mode is 'snap-only' or 'clap-only', don't trigger on any static 1-hand hold poses!
    if (mode === 'snap-only' || mode === 'clap-only') {
      this.holdGesture = null;
      this.holdStartMs = 0;
      return { ...idleResult, handCenter };
    }

    // 3. Classify deliberate static 1-hand poses (never returns 'snap' — snap is dynamic-only!)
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

    if (this.holdGesture !== pose) {
      this.holdGesture = pose;
      this.holdStartMs = nowMs;
    }

    const holdRequired = Math.max(400, config.gestureHoldMs ?? 750);
    const elapsed = nowMs - this.holdStartMs;
    const progress = Math.min(1, elapsed / holdRequired);

    if (progress >= 1) {
      this.holdGesture = null;
      this.holdStartMs = 0;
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

    // 1. Matrix Horns (index + pinky up, middle + ring curled)
    if (idxExt && pnkExt && midCurl && rngCurl) {
      return 'horns';
    }

    // 2. Shaka Sign (thumb + pinky extended, index + middle + ring curled)
    if (thumbExt && pnkExt && idxCurl && midCurl && rngCurl) {
      return 'shaka';
    }

    // 3. Three Fingers Up (index + middle + ring extended, pinky curled)
    if (idxExt && midExt && rngExt && pnkCurl) {
      return 'three_fingers';
    }

    // 4. V-Shape Peace Sign / Anime Shinobi Two-Finger Seal!
    //    Works for BOTH a wide V peace sign AND tight Naruto 2-finger seal at any laptop cam angle!
    if (
      idxExt &&
      midExt &&
      !rngExt &&
      !pnkExt &&
      lm[8].y < lm[6].y &&
      lm[12].y < lm[10].y &&
      lm[16].y > lm[6].y &&
      lm[20].y > lm[6].y
    ) {
      return 'shinobi_seal';
    }

    // 5. One-Finger Point Up (only index upright, middle + ring + pinky curled)
    if (idxExt && midCurl && rngCurl && pnkCurl && lm[8].y < lm[5].y) {
      return 'point_up';
    }

    // 6. Open Palm (all 4 fingers + thumb spread)
    if (idxExt && midExt && rngExt && pnkExt && thumbExt) {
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
  //   1. Real Finger Snap ("The Blip!" — snap again to snap back into frame!)
  //   2. 2-Hand Clap
  //   3. Open Palm held up for 550ms ("I'm back!" wave/hand)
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
      return idle;
    }

    // 1. 2-Hand Clap to reappear
    if (hands.length >= 2) {
      const h0 = hands[0];
      const h1 = hands[1];
      const scaleAvg = Math.max(0.04, (dist2D(h0[0], h0[9]) + dist2D(h1[0], h1[9])) * 0.5);
      if (scaleAvg >= 0.065) {
        const c0 = { x: (h0[0].x + h0[9].x) * 0.5, y: (h0[0].y + h0[9].y) * 0.5 };
        const c1 = { x: (h1[0].x + h1[9].x) * 0.5, y: (h1[0].y + h1[9].y) * 0.5 };
        const palmDist = dist2D(c0, c1) / scaleAvg;

        this.clapWindow.push({ t: nowMs, dist: palmDist });
        while (this.clapWindow.length > 0 && nowMs - this.clapWindow[0].t > 520) {
          this.clapWindow.shift();
        }
        const wasApart = this.clapWindow.some((c) => c.dist > 1.45 && nowMs - c.t >= 40);
        if (palmDist < 0.82 && wasApart) {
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

    // Pick largest hand
    let bestHand = hands[0];
    let bestScale = 0;
    for (const h of hands) {
      const s = dist2D(h[0], h[9]);
      if (s > bestScale) {
        bestScale = s;
        bestHand = h;
      }
    }
    if (bestScale < 0.072) {
      this.holdGesture = null;
      this.holdStartMs = 0;
      return idle;
    }

    const palmScale = bestScale;
    const pinchDist = dist2D(bestHand[4], bestHand[12]) / palmScale;
    const midToWrist = dist2D(bestHand[12], bestHand[0]) / palmScale;
    const midExt = isFingerExtended(bestHand, 12, 10, 9);
    const rngCurl = isFingerCurled(bestHand, 16, 14, 13);
    const pnkCurl = isFingerCurled(bestHand, 20, 18, 17);
    const isPinched = pinchDist < 0.40 && !midExt && rngCurl && pnkCurl;

    this.pinchWindow.push({ t: nowMs, pinched: isPinched, pinchDist, midToWrist });
    while (this.pinchWindow.length > 0 && nowMs - this.pinchWindow[0].t > 450) {
      this.pinchWindow.shift();
    }

    // 2. Real Finger Snap to reappear ("The Blip!")
    if (!isPinched && pinchDist > 0.52 && !midExt && midToWrist < 1.52 && this.pinchWindow.length >= 2) {
      let minRecentPinch = Infinity;
      let hadPinch = false;
      for (const s of this.pinchWindow) {
        const dt = nowMs - s.t;
        if (s.pinched && dt >= 30 && dt <= 420) {
          hadPinch = true;
          if (s.pinchDist < minRecentPinch) minRecentPinch = s.pinchDist;
        }
      }
      if (hadPinch && pinchDist - minRecentPinch >= 0.20) {
        this.pinchWindow = [];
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

    if (isPinched) {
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

    // 3. Open Palm Hold (550ms) — raise open hand ("I'm back!")
    const pose = this._classifyPose(bestHand, palmScale);
    if (pose === 'open_palm') {
      if (this.holdGesture !== 'reappear_palm') {
        this.holdGesture = 'reappear_palm';
        this.holdStartMs = nowMs;
      }
      const progress = Math.min(1, (nowMs - this.holdStartMs) / 550);
      if (progress >= 1) {
        this.holdGesture = null;
        this.holdStartMs = 0;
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
