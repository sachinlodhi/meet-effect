// Runs in Google Meet's ISOLATED world.
// - Connects meet-main.js <-> offscreen MediaPipe ML worker (zero Meet CSP conflicts!)
// - Renders the sleek Shadow DOM Floating Director HUD (private to you, invisible to Meet participants!)
// - Registers keyboard shortcuts & executes Auto-Leave Google Meet when enabled

import {
  MSG_SOURCE_MAIN,
  MSG_SOURCE_BRIDGE,
  EFFECTS,
  RANGER_COLORS,
  DEFAULT_CONFIG,
} from '../shared/constants.js';

(function initMeetVanishBridge() {
  if (window.__MEET_VANISH_BRIDGE__) return;
  window.__MEET_VANISH_BRIDGE__ = true;

  const IS_WHATSAPP = window.location.hostname.includes('whatsapp.com');
  let userForcedHudVisible = false;
  let userHidHud = false;

  let config = { ...DEFAULT_CONFIG };
  let latestState = {
    phase: 'idle',
    activeEffectId: config.activeEffect,
    hasCleanPlate: false,
    hasMlMask: false,
    plateCountdownSec: 0,
    fps: 0,
    resolution: '',
    cameraHooked: false,
    micHooked: false,
    gesture: { detected: null, label: null, progress: 0, handsCount: 0 },
  };
  let mlStatus = { ready: false, delegate: 'loading' };
  let mlPort = null;
  let hudExpanded = false;
  let hudRefs = null;
  let reconnectTimer = null;

  function isExtAlive() {
    try {
      return Boolean(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  function safeSendMessage(payload) {
    if (!isExtAlive()) return Promise.resolve(null);
    try {
      return chrome.runtime.sendMessage(payload).catch(() => null);
    } catch (_) {
      return Promise.resolve(null);
    }
  }

  function sendToMain(payload) {
    window.postMessage({ source: MSG_SOURCE_BRIDGE, ...payload }, '*');
  }

  function disconnectMlPort() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (mlPort) {
      try { mlPort.disconnect(); } catch (_) {}
      mlPort = null;
    }
  }

  function saveAndSyncConfig(partial) {
    config = { ...config, ...partial };
    if (config.enabled === false) {
      config.gestureArmed = false;
      disconnectMlPort();
    } else if (partial.enabled === true && (!IS_WHATSAPP || latestState.cameraHooked) && !mlPort) {
      connectMlPort();
    }
    sendToMain({ type: 'SET_CONFIG', config });
    safeSendMessage({ type: 'SET_CONFIG', config: partial });
    if (partial.computeMode !== undefined && mlPort) {
      try {
        mlPort.postMessage({ type: 'SET_COMPUTE_MODE', computeMode: config.computeMode });
      } catch (_) {}
    }
    renderHudState();
  }

  // ---- Offscreen MediaPipe ML Worker Connection ----
  async function connectMlPort() {
    if (mlPort || !isExtAlive() || config.enabled === false) return;
    try {
      const resp = await safeSendMessage({ type: 'ENSURE_OFFSCREEN' });
      if (!resp || !resp.ok || !isExtAlive()) return;

      const port = chrome.runtime.connect({ name: 'meet-vanish-ml' });
      mlPort = port;
      try {
        port.postMessage({ type: 'SET_COMPUTE_MODE', computeMode: config.computeMode || 'auto' });
      } catch (_) {}

      port.onMessage.addListener((msg) => {
        if (!msg) return;
        if (msg.type === 'ML_STATUS') {
          mlStatus = { ready: Boolean(msg.mlReady), delegate: msg.delegate || 'ready' };
          renderHudState();
        } else if (msg.type === 'ML_RESULT') {
          mlStatus = { ready: Boolean(msg.mlReady), delegate: msg.delegate || mlStatus.delegate };
          sendToMain({
            type: 'ML_RESULT',
            maskBase64: msg.maskBase64,
            maskWidth: msg.maskWidth,
            maskHeight: msg.maskHeight,
            hands: msg.hands || [],
          });
        }
      });

      port.onDisconnect.addListener(() => {
        // Consume lastError cleanly so Chrome doesn't record an unchecked runtime.lastError
        void chrome.runtime.lastError;
        mlPort = null;
        if (!reconnectTimer && isExtAlive()) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connectMlPort();
          }, 1500);
        }
      });
    } catch (_) {
      // Extension context may reload
    }
  }

  // ---- Auto-Leave Call Button Finder (Google Meet + WhatsApp Web) ----
  function clickLeaveCallButton() {
    const selectors = [
      // Google Meet
      'button[aria-label*="Leave call" i]',
      'button[data-tooltip*="Leave call" i]',
      'button[jsname="CQylAd"]',
      // WhatsApp Web & universal web calling
      'button[aria-label*="End call" i]',
      'button[aria-label*="Hang up" i]',
      'button[title*="End call" i]',
      'button[title*="Hang up" i]',
      '[role="button"][aria-label*="End call" i]',
      '[data-testid="call-end"]',
      '[data-testid="end-call"]',
    ];

    for (const sel of selectors) {
      const btn = document.querySelector(sel);
      if (btn && btn.offsetParent !== null) {
        btn.click();
        return true;
      }
    }

    // WhatsApp Web icon fallback (walk up from data-icon="call-end" / "end-call" / "phone-hangup")
    const waIcons = document.querySelectorAll(
      '[data-icon="call-end"], [data-icon="end-call"], [data-icon="phone-hangup"], [data-icon="call-decline"]'
    );
    for (const ic of waIcons) {
      const clickable = ic.closest('button, [role="button"]') || ic;
      if (clickable && clickable.offsetParent !== null) {
        clickable.click();
        return true;
      }
    }

    // Google Meet text fallback
    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      const txt = (btn.textContent || '').trim().toLowerCase();
      if (txt === 'call_end' || txt.includes('leave call') || txt === 'end call') {
        btn.click();
        return true;
      }
    }
    return false;
  }

  function syncHudHostVisibility() {
    const host = document.getElementById('meet-vanish-hud-host');
    if (!host) return;
    if (userHidHud) {
      host.style.display = 'none';
      return;
    }
    if (IS_WHATSAPP) {
      // On WhatsApp Web, stay completely invisible while just chatting — auto-pop in during video calls!
      const inCall = Boolean(latestState.cameraHooked || latestState.phase !== 'idle' || userForcedHudVisible);
      host.style.display = inCall ? '' : 'none';
    } else {
      host.style.display = '';
    }
  }

  // ---- Bridge Window Messages from meet-main.js ----
  window.addEventListener('message', (event) => {
    if (event.source !== window || !event.data || event.data.source !== MSG_SOURCE_MAIN) {
      return;
    }
    const msg = event.data;

    if (msg.type === 'STATE' && msg.state) {
      const wasHooked = latestState.cameraHooked;
      latestState = { ...latestState, ...msg.state };
      if (msg.state.config) {
        config = { ...config, ...msg.state.config };
      }
      // Lazy-connect ML worker on WhatsApp Web the exact moment a video call grabs the camera!
      if (!wasHooked && latestState.cameraHooked && !mlPort) {
        connectMlPort();
      }
      syncHudHostVisibility();
      renderHudState();
    } else if (msg.type === 'ML_FRAME') {
      if (mlPort) {
        try {
          mlPort.postMessage({
            type: 'FRAME',
            dataUrl: msg.dataUrl,
            computeMode: msg.computeMode || config.computeMode || 'auto',
            runSegmentation: msg.runSegmentation,
            runHands: msg.runHands,
          });
        } catch (_) {
          mlPort = null;
          connectMlPort();
        }
      } else {
        connectMlPort();
      }
    } else if (msg.type === 'EFFECT_FINISHED') {
      if (msg.autoLeave) {
        const clicked = clickLeaveCallButton();
        showToast(clicked ? 'Vanished & left call!' : 'Vanished! (Hang-up button not found)');
      } else {
        showToast('Vanished! Snap, Clap, hold Open Palm (🖐), or Ctrl+Shift+R to reappear.');
      }
    }
  });

  // Listen for config updates from Popup / Background
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg) return false;
    if (msg.type === 'CONFIG_UPDATED' && msg.config) {
      const prevCompute = config.computeMode;
      const prevEnabled = config.enabled;
      config = { ...config, ...msg.config };
      if (config.enabled === false) {
        config.gestureArmed = false;
        disconnectMlPort();
      } else if (prevEnabled === false && (!IS_WHATSAPP || latestState.cameraHooked) && !mlPort) {
        connectMlPort();
      }
      sendToMain({ type: 'SET_CONFIG', config });
      if (config.computeMode !== prevCompute && mlPort) {
        try {
          mlPort.postMessage({ type: 'SET_COMPUTE_MODE', computeMode: config.computeMode });
        } catch (_) {}
      }
      renderHudState();
      return false;
    }
    if (msg.type === 'POPUP_TRIGGER') {
      sendToMain({ type: 'TRIGGER_EFFECT', effectId: msg.effectId || config.activeEffect });
      sendResponse({ ok: true });
      return false;
    }
    if (msg.type === 'POPUP_RESET') {
      sendToMain({ type: 'RESET_EFFECT' });
      sendResponse({ ok: true });
      return false;
    }
    if (msg.type === 'POPUP_CAPTURE_PLATE') {
      sendToMain({ type: 'CAPTURE_PLATE', countdownSec: 3 });
      sendResponse({ ok: true });
      return false;
    }
    if (msg.type === 'POPUP_STATUS') {
      sendResponse({ state: latestState, mlStatus, config });
      return false;
    }
    return false;
  });

  // ---- Global Keyboard Shortcuts (Ignored when typing in chat/inputs) ----
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) {
      return;
    }
    if (!e.shiftKey || e.metaKey) return;

    const isCtrlCombo = e.ctrlKey && !e.altKey;
    const isAltCombo = e.altKey && !e.ctrlKey;
    if (!isCtrlCombo && !isAltCombo) return;

    const upper = (e.key || '').toUpperCase();

    // Ctrl+Shift+P -> Master Pause / Enable MeetVanish (works even when disabled!)
    if (isCtrlCombo && upper === 'P') {
      e.preventDefault();
      const next = !config.enabled;
      saveAndSyncConfig({ enabled: next, gestureArmed: false });
      showToast(next ? 'MeetVanish ENABLED' : 'MeetVanish DISABLED (Bypass Mode)');
      return;
    }

    // Ctrl+Shift+H -> Hide / Show floating HUD pill (works even when disabled!)
    if (isCtrlCombo && upper === 'H') {
      e.preventDefault();
      const host = document.getElementById('meet-vanish-hud-host');
      if (host) {
        const currentlyHidden = host.style.display === 'none';
        if (currentlyHidden) {
          userHidHud = false;
          userForcedHudVisible = true;
        } else {
          userHidHud = true;
          userForcedHudVisible = false;
        }
        syncHudHostVisibility();
      }
      return;
    }

    // Ignore all effect/gesture hotkeys while disabled!
    if (!config.enabled) return;

    // Ctrl+Shift+1..0 (first 10) or Alt+Shift+1..8 (anime pack)
    const modWanted = isAltCombo ? 'alt' : 'ctrl';
    const matched = EFFECTS.find(
      (ef) => ef.hotkeyMod === modWanted && (ef.keyDigit === e.key || e.code === `Digit${ef.keyDigit}`)
    );
    if (matched) {
      e.preventDefault();
      saveAndSyncConfig({ activeEffect: matched.id });
      sendToMain({ type: 'TRIGGER_EFFECT', effectId: matched.id });
      showToast(`Triggering ${matched.name}...`);
      return;
    }

    if (!isCtrlCombo) return;
    if (upper === 'V') {
      e.preventDefault();
      sendToMain({ type: 'TRIGGER_EFFECT', effectId: config.activeEffect });
    } else if (upper === 'B') {
      e.preventDefault();
      sendToMain({ type: 'CAPTURE_PLATE', countdownSec: 3 });
      showToast('Step aside — capturing clean plate in 3s...');
    } else if (upper === 'G') {
      e.preventDefault();
      const next = !config.gestureArmed;
      saveAndSyncConfig({ gestureArmed: next });
      showToast(next ? 'Gesture Trigger ARMED!' : 'Gesture Trigger disarmed');
    } else if (upper === 'R') {
      e.preventDefault();
      sendToMain({ type: 'RESET_EFFECT' });
      showToast('Reappearing...');
    }
  });

  // ---- Shadow DOM Floating Director HUD ----
  let toastTimeout = null;
  function showToast(text) {
    if (!hudRefs || !hudRefs.toast) return;
    hudRefs.toast.textContent = text;
    hudRefs.toast.classList.add('visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      if (hudRefs && hudRefs.toast) hudRefs.toast.classList.remove('visible');
    }, 2800);
  }

  function buildHud() {
    if (document.getElementById('meet-vanish-hud-host')) return;

    // Default to TOP-LEFT so we NEVER cover Google Meet's top-right "Admit guest" / Gemini buttons!
    let savedLeft = 16;
    let savedTop = 14;
    try {
      const raw = localStorage.getItem('meetVanishHudPos');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.left === 'number' && typeof parsed.top === 'number') {
          savedLeft = Math.max(8, Math.min(window.innerWidth - 140, parsed.left));
          savedTop = Math.max(8, Math.min(window.innerHeight - 60, parsed.top));
        }
      }
    } catch (_) {}

    const host = document.createElement('div');
    host.id = 'meet-vanish-hud-host';
    host.style.cssText = `position:fixed;top:${savedTop}px;left:${savedLeft}px;z-index:2147483647;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;`;
    document.documentElement.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      * { box-sizing: border-box; user-select: none; }
      .wrap { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
      .pill {
        display: inline-flex; align-items: center; gap: 8px;
        padding: 7px 12px; border-radius: 999px;
        background: rgba(14, 17, 28, 0.88);
        border: 1px solid rgba(255, 255, 255, 0.14);
        backdrop-filter: blur(12px);
        color: #f8fafc; font-size: 12px; font-weight: 600;
        cursor: grab; box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
        transition: transform 0.14s ease, border-color 0.2s ease;
        touch-action: none;
      }
      .pill:active { cursor: grabbing; }
      .pill:hover { transform: translateY(-1px); border-color: rgba(245, 158, 11, 0.65); }
      .dot { width: 8px; height: 8px; border-radius: 50%; background: #64748b; }
      .dot.live { background: #22c55e; box-shadow: 0 0 8px #22c55e; }
      .dot.armed { background: #f59e0b; box-shadow: 0 0 10px #f59e0b; }
      .dot.vanished { background: #ef4444; box-shadow: 0 0 10px #ef4444; }
      .panel {
        width: 304px; max-height: calc(100vh - 70px); overflow-y: auto;
        border-radius: 16px; padding: 14px;
        background: rgba(13, 16, 26, 0.94);
        border: 1px solid rgba(255, 255, 255, 0.13);
        backdrop-filter: blur(18px);
        color: #e2e8f0;
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.58);
        display: none; flex-direction: column; gap: 10px;
      }
      .panel.open { display: flex; }
      .header { display: flex; align-items: center; justify-content: space-between; cursor: grab; gap: 8px; }
      .header-actions { display: flex; align-items: center; gap: 6px; }
      .power-btn {
        padding: 3px 9px; border-radius: 999px; border: 1px solid rgba(34, 197, 94, 0.45);
        background: rgba(34, 197, 94, 0.18); color: #86efac;
        font-size: 10.5px; font-weight: 800; letter-spacing: 0.04em; cursor: pointer;
      }
      .power-btn.off {
        border-color: rgba(148, 163, 184, 0.35); background: rgba(148, 163, 184, 0.14); color: #94a3b8;
      }
      .panel.disabled-state .deck-body { opacity: 0.38; pointer-events: none; }
      .deck-body { display: flex; flex-direction: column; gap: 10px; }
      .disabled-note {
        display: none; padding: 7px 9px; border-radius: 9px;
        background: rgba(148, 163, 184, 0.12); border: 1px solid rgba(148, 163, 184, 0.22);
        color: #cbd5e1; font-size: 11px; text-align: center;
      }
      .panel.disabled-state .disabled-note { display: block; }
      .title { font-size: 13px; font-weight: 700; letter-spacing: 0.02em; color: #fff; display: flex; align-items: center; gap: 6px; }
      .close-btn {
        background: rgba(255,255,255,0.08); border: none; color: #cbd5e1;
        width: 24px; height: 24px; border-radius: 7px; cursor: pointer; font-size: 13px;
      }
      .close-btn:hover { background: rgba(255,255,255,0.16); color: #fff; }
      .status-row { display: flex; gap: 6px; flex-wrap: wrap; }
      .badge {
        font-size: 10px; font-weight: 600; padding: 3px 7px; border-radius: 999px;
        background: rgba(255,255,255,0.07); color: #94a3b8;
      }
      .badge.ok { background: rgba(34, 197, 94, 0.16); color: #86efac; }
      .badge.warn { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
      .cat-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
      .cat-tab {
        padding: 5px 6px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.09);
        background: rgba(255,255,255,0.04); color: #94a3b8;
        font-size: 10.5px; font-weight: 700; cursor: pointer;
      }
      .cat-tab.active { background: rgba(245, 158, 11, 0.20); border-color: #f59e0b; color: #fde68a; }
      .effects-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; max-height: 218px; overflow-y: auto; padding-right: 2px; }
      .ef-btn {
        text-align: left; padding: 6px 8px; border-radius: 9px;
        background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08);
        color: #cbd5e1; cursor: pointer; transition: all 0.12s ease;
        display: flex; flex-direction: column; gap: 1px;
      }
      .ef-btn:hover { background: rgba(255,255,255,0.10); color: #fff; }
      .ef-btn.active { background: rgba(245, 158, 11, 0.18); border-color: #f59e0b; color: #fff; }
      .ef-name { font-size: 11px; font-weight: 700; display: flex; align-items: center; gap: 5px; }
      .ef-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
      .ef-key { font-size: 9px; color: #94a3b8; }
      .action-row { display: grid; grid-template-columns: 1fr auto; gap: 6px; }
      .primary-btn {
        padding: 10px 12px; border-radius: 11px; border: none;
        background: linear-gradient(135deg, #f59e0b, #ef4444);
        color: #fff; font-weight: 800; font-size: 12.5px; letter-spacing: 0.04em;
        cursor: pointer; box-shadow: 0 8px 20px rgba(239, 68, 68, 0.32);
      }
      .primary-btn.reappear { background: linear-gradient(135deg, #0ea5e9, #22c55e); box-shadow: 0 8px 20px rgba(14, 165, 233, 0.28); }
      .secondary-btn {
        padding: 9px 10px; border-radius: 10px;
        background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.12);
        color: #e2e8f0; font-size: 11px; font-weight: 600; cursor: pointer;
      }
      .secondary-btn:hover { background: rgba(255,255,255,0.15); }
      .secondary-btn.armed { background: rgba(245, 158, 11, 0.22); border-color: #f59e0b; color: #fde68a; }
      .toggles { display: flex; flex-direction: column; gap: 7px; padding-top: 4px; border-top: 1px solid rgba(255,255,255,0.08); }
      .toggle-row { display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; color: #cbd5e1; }
      .switch {
        width: 34px; height: 19px; border-radius: 999px; border: none; cursor: pointer;
        background: rgba(255,255,255,0.16); position: relative; transition: background 0.15s ease;
      }
      .switch.on { background: #22c55e; }
      .switch::after {
        content: ''; position: absolute; top: 2.5px; left: 2.5px;
        width: 14px; height: 14px; border-radius: 50%; background: #fff;
        transition: transform 0.15s ease;
      }
      .switch.on::after { transform: translateX(15px); }
      .select {
        background: #182034; color: #e2e8f0; border: 1px solid rgba(255,255,255,0.14);
        border-radius: 7px; padding: 3px 6px; font-size: 10.5px; max-width: 145px;
      }
      .colors-row { display: flex; gap: 6px; align-items: center; }
      .swatch {
        width: 18px; height: 18px; border-radius: 50%; border: 2px solid transparent; cursor: pointer;
      }
      .swatch.active { border-color: #fff; transform: scale(1.12); }
      .gesture-bar {
        display: none; flex-direction: column; gap: 4px; padding: 7px 9px;
        border-radius: 10px; background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.35);
      }
      .gesture-bar.show { display: flex; }
      .g-label { font-size: 10.5px; font-weight: 700; color: #fde68a; display: flex; justify-content: space-between; }
      .g-track { height: 5px; border-radius: 999px; background: rgba(255,255,255,0.14); overflow: hidden; }
      .g-fill { height: 100%; width: 0%; background: linear-gradient(90deg, #fbbf24, #f97316); transition: width 0.06s linear; }
      .countdown-banner {
        display: none; padding: 8px 10px; border-radius: 10px;
        background: rgba(14, 165, 233, 0.22); border: 1px solid #38bdf8;
        color: #e0f2fe; font-size: 12px; font-weight: 700; text-align: center;
      }
      .countdown-banner.show { display: block; }
      .toast {
        padding: 7px 12px; border-radius: 10px;
        background: rgba(15, 23, 42, 0.94); border: 1px solid rgba(245, 158, 11, 0.45);
        color: #fef3c7; font-size: 11.5px; font-weight: 600;
        opacity: 0; pointer-events: none; transform: translateY(-4px);
        transition: all 0.18s ease;
      }
      .toast.visible { opacity: 1; transform: translateY(0); }
    `;
    shadow.appendChild(style);

    const wrap = document.createElement('div');
    wrap.className = 'wrap';
    shadow.appendChild(wrap);

    // Shared drag helper for BOTH the collapsed pill AND the expanded header!
    function attachDrag(handleEl, onClickWithoutDrag = null) {
      let dragging = false;
      let moved = false;
      let startX = 0;
      let startY = 0;
      let origLeft = 16;
      let origTop = 14;

      handleEl.addEventListener('pointerdown', (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('.close-btn, .power-btn')) return;
        dragging = true;
        moved = false;
        startX = ev.clientX;
        startY = ev.clientY;
        origLeft = parseFloat(host.style.left) || 16;
        origTop = parseFloat(host.style.top) || 14;
        handleEl.setPointerCapture(ev.pointerId);
      });

      handleEl.addEventListener('pointermove', (ev) => {
        if (!dragging) return;
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (Math.hypot(dx, dy) > 4) moved = true;
        if (!moved) return;
        const nextLeft = Math.max(8, Math.min(window.innerWidth - 110, origLeft + dx));
        const nextTop = Math.max(8, Math.min(window.innerHeight - 44, origTop + dy));
        host.style.left = `${nextLeft}px`;
        host.style.top = `${nextTop}px`;
      });

      handleEl.addEventListener('pointerup', () => {
        if (!dragging) return;
        dragging = false;
        if (moved) {
          try {
            localStorage.setItem(
              'meetVanishHudPos',
              JSON.stringify({ left: parseFloat(host.style.left) || 16, top: parseFloat(host.style.top) || 14 })
            );
          } catch (_) {}
        } else if (onClickWithoutDrag) {
          onClickWithoutDrag();
        }
      });
    }

    // Compact floating pill (draggable anywhere + click to expand!)
    const pill = document.createElement('button');
    pill.className = 'pill';
    pill.title = 'Click to open MeetVanish • Drag to move • Ctrl+Shift+H to hide';
    const pillDot = document.createElement('span');
    pillDot.className = 'dot';
    const pillLabel = document.createElement('span');
    pillLabel.textContent = 'MeetVanish';
    pill.append(pillDot, pillLabel);
    attachDrag(pill, () => {
      hudExpanded = !hudExpanded;
      panel.classList.toggle('open', hudExpanded);
    });
    wrap.appendChild(pill);

    // Expanded Director Panel
    const panel = document.createElement('div');
    panel.className = 'panel';
    wrap.appendChild(panel);

    const header = document.createElement('div');
    header.className = 'header';
    const title = document.createElement('div');
    title.className = 'title';
    title.textContent = 'MeetVanish Director';
    const headerActions = document.createElement('div');
    headerActions.className = 'header-actions';
    const powerBtn = document.createElement('button');
    powerBtn.className = 'power-btn';
    powerBtn.textContent = 'ON';
    powerBtn.title = 'Disable / Enable MeetVanish completely (Ctrl+Shift+P)';
    powerBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const next = !config.enabled;
      saveAndSyncConfig({ enabled: next, gestureArmed: false });
      showToast(next ? 'MeetVanish ENABLED' : 'MeetVanish DISABLED (Bypass Mode)');
    });
    const closeBtn = document.createElement('button');
    closeBtn.className = 'close-btn';
    closeBtn.textContent = '−';
    closeBtn.addEventListener('click', () => {
      hudExpanded = false;
      panel.classList.remove('open');
    });
    headerActions.append(powerBtn, closeBtn);
    header.append(title, headerActions);
    panel.appendChild(header);

    const disabledNote = document.createElement('div');
    disabledNote.className = 'disabled-note';
    disabledNote.textContent = 'MeetVanish is OFF — 0% ML, gestures & hotkeys paused (Ctrl+Shift+P to resume)';
    panel.appendChild(disabledNote);

    const deckBody = document.createElement('div');
    deckBody.className = 'deck-body';
    panel.appendChild(deckBody);

    attachDrag(header);

    // Status badges
    const statusRow = document.createElement('div');
    statusRow.className = 'status-row';
    const camBadge = document.createElement('span');
    camBadge.className = 'badge';
    const mlBadge = document.createElement('span');
    mlBadge.className = 'badge';
    const plateBadge = document.createElement('span');
    plateBadge.className = 'badge';
    statusRow.append(camBadge, mlBadge, plateBadge);
    deckBody.appendChild(statusRow);

    // Clean plate countdown banner
    const countdownBanner = document.createElement('div');
    countdownBanner.className = 'countdown-banner';
    deckBody.appendChild(countdownBanner);

    // Gesture live progress bar
    const gestureBar = document.createElement('div');
    gestureBar.className = 'gesture-bar';
    const gLabel = document.createElement('div');
    gLabel.className = 'g-label';
    const gName = document.createElement('span');
    const gPct = document.createElement('span');
    gLabel.append(gName, gPct);
    const gTrack = document.createElement('div');
    gTrack.className = 'g-track';
    const gFill = document.createElement('div');
    gFill.className = 'g-fill';
    gTrack.appendChild(gFill);
    gestureBar.append(gLabel, gTrack);
    deckBody.appendChild(gestureBar);

    // Category filter tabs (All / Anime / Cinema)
    let activeCategory = 'all';
    const catTabs = document.createElement('div');
    catTabs.className = 'cat-tabs';
    const catBtns = new Map();
    const cats = [
      { id: 'all', label: `All (${EFFECTS.length})` },
      { id: 'anime', label: `Anime (${EFFECTS.filter((e) => e.category === 'anime').length})` },
      { id: 'cinema', label: `Cinema (${EFFECTS.filter((e) => e.category === 'cinema').length})` },
    ];

    // Effect selector grid
    const grid = document.createElement('div');
    grid.className = 'effects-grid';
    const efButtons = new Map();

    function applyCategoryFilter(cat) {
      activeCategory = cat;
      for (const [cid, cb] of catBtns.entries()) {
        cb.classList.toggle('active', cid === cat);
      }
      for (const ef of EFFECTS) {
        const btn = efButtons.get(ef.id);
        if (btn) {
          btn.style.display = cat === 'all' || ef.category === cat ? 'flex' : 'none';
        }
      }
    }

    for (const c of cats) {
      const cb = document.createElement('button');
      cb.className = `cat-tab ${c.id === 'all' ? 'active' : ''}`;
      cb.textContent = c.label;
      cb.addEventListener('click', () => applyCategoryFilter(c.id));
      catTabs.appendChild(cb);
      catBtns.set(c.id, cb);
    }
    deckBody.appendChild(catTabs);

    for (const ef of EFFECTS) {
      const b = document.createElement('button');
      b.className = 'ef-btn';
      const n = document.createElement('span');
      n.className = 'ef-name';
      const dot = document.createElement('span');
      dot.className = 'ef-dot';
      dot.style.background = ef.accent;
      n.append(dot, document.createTextNode(ef.shortName));
      const k = document.createElement('span');
      k.className = 'ef-key';
      k.textContent = ef.hotkey;
      b.append(n, k);
      b.addEventListener('click', () => {
        saveAndSyncConfig({ activeEffect: ef.id });
      });
      grid.appendChild(b);
      efButtons.set(ef.id, b);
    }
    deckBody.appendChild(grid);

    // Main VANISH / REAPPEAR + Arm Gesture action row
    const actionRow = document.createElement('div');
    actionRow.className = 'action-row';
    const triggerBtn = document.createElement('button');
    triggerBtn.className = 'primary-btn';
    triggerBtn.textContent = 'VANISH NOW';
    triggerBtn.addEventListener('click', () => {
      if (latestState.phase === 'idle') {
        sendToMain({ type: 'TRIGGER_EFFECT', effectId: config.activeEffect });
      } else {
        sendToMain({ type: 'RESET_EFFECT' });
      }
    });

    const armBtn = document.createElement('button');
    armBtn.className = 'secondary-btn';
    armBtn.textContent = 'Arm Hand';
    armBtn.title = 'Arm hand gesture trigger (Ctrl+Shift+G)';
    armBtn.addEventListener('click', () => {
      saveAndSyncConfig({ gestureArmed: !config.gestureArmed });
    });
    actionRow.append(triggerBtn, armBtn);
    deckBody.appendChild(actionRow);

    // Clean Plate + Test Studio row
    const utilRow = document.createElement('div');
    utilRow.className = 'action-row';
    const plateBtn = document.createElement('button');
    plateBtn.className = 'secondary-btn';
    plateBtn.textContent = 'Grab Clean Plate (3s)';
    plateBtn.title = 'Step aside for 3 seconds to capture an empty chair background (Ctrl+Shift+B)';
    plateBtn.addEventListener('click', () => {
      sendToMain({ type: 'CAPTURE_PLATE', countdownSec: 3 });
      showToast('Step aside — capturing empty chair in 3s...');
    });
    const studioBtn = document.createElement('button');
    studioBtn.className = 'secondary-btn';
    studioBtn.textContent = 'Studio';
    studioBtn.title = 'Open Test Studio in a new tab';
    studioBtn.addEventListener('click', () => {
      safeSendMessage({ type: 'OPEN_PLAYGROUND' });
    });
    utilRow.append(plateBtn, studioBtn);
    deckBody.appendChild(utilRow);

    // Toggles section
    const toggles = document.createElement('div');
    toggles.className = 'toggles';

    function makeSwitchRow(labelText, onToggle) {
      const row = document.createElement('div');
      row.className = 'toggle-row';
      const lbl = document.createElement('span');
      lbl.textContent = labelText;
      const sw = document.createElement('button');
      sw.className = 'switch';
      sw.addEventListener('click', onToggle);
      row.append(lbl, sw);
      toggles.appendChild(row);
      return sw;
    }

    const autoLeaveSw = makeSwitchRow('Auto-leave call after vanish', () => {
      saveAndSyncConfig({ autoLeave: !config.autoLeave });
    });
    const sfxSw = makeSwitchRow('Sound FX (mixed into mic)', () => {
      saveAndSyncConfig({ sfxEnabled: !config.sfxEnabled });
    });
    const alwaysGestureSw = makeSwitchRow('Hands always-on (no arming)', () => {
      saveAndSyncConfig({ gestureAlwaysOn: !config.gestureAlwaysOn });
    });

    // Clean gesture trigger selector right inside Google Meet HUD!
    const gModeRow = document.createElement('div');
    gModeRow.className = 'toggle-row';
    const gModeLbl = document.createElement('span');
    gModeLbl.textContent = 'Gesture trigger';
    const gModeSel = document.createElement('select');
    gModeSel.className = 'select';
    for (const [val, txt] of [
      ['safe-triggers', 'Snap + V-Sign (Strict)'],
      ['snap-only', 'Real Snap Only'],
      ['shinobi-only', 'V-Sign / Shinobi Only'],
      ['clap-only', '2-Hand Clap Only'],
      ['active-effect', 'Any -> Active'],
      ['per-effect', 'Per-Effect Signs'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = txt;
      gModeSel.appendChild(opt);
    }
    gModeSel.addEventListener('change', () => {
      saveAndSyncConfig({ gestureMode: gModeSel.value });
    });
    gModeRow.append(gModeLbl, gModeSel);
    toggles.appendChild(gModeRow);

    // Compute profile selector (Auto / GPU / CPU XNNPACK / Lite No-ML)
    const cModeRow = document.createElement('div');
    cModeRow.className = 'toggle-row';
    const cModeLbl = document.createElement('span');
    cModeLbl.textContent = 'Compute mode';
    const cModeSel = document.createElement('select');
    cModeSel.className = 'select';
    for (const [val, txt] of [
      ['auto', 'Auto (GPU/CPU)'],
      ['gpu', 'GPU (WebGL)'],
      ['cpu', 'CPU (No GPU)'],
      ['lite', 'Lite (Hotkeys, 0% ML)'],
    ]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = txt;
      cModeSel.appendChild(opt);
    }
    cModeSel.addEventListener('change', () => {
      saveAndSyncConfig({ computeMode: cModeSel.value });
      showToast(`Switched compute mode to ${cModeSel.options[cModeSel.selectedIndex].text}`);
    });
    cModeRow.append(cModeLbl, cModeSel);
    toggles.appendChild(cModeRow);

    const logSw = makeSwitchRow('Anime substitution log', () => {
      saveAndSyncConfig({ animeDropLog: !config.animeDropLog });
    });

    // Ranger color selector row
    const colorRow = document.createElement('div');
    colorRow.className = 'toggle-row';
    const cLbl = document.createElement('span');
    cLbl.textContent = 'Ranger beam color';
    const swatches = document.createElement('div');
    swatches.className = 'colors-row';
    const swatchBtns = new Map();
    for (const rc of RANGER_COLORS) {
      const s = document.createElement('button');
      s.className = 'swatch';
      s.style.background = rc.primary;
      s.title = rc.label;
      s.addEventListener('click', () => saveAndSyncConfig({ rangerColor: rc.id }));
      swatches.appendChild(s);
      swatchBtns.set(rc.id, s);
    }
    colorRow.append(cLbl, swatches);
    toggles.appendChild(colorRow);

    deckBody.appendChild(toggles);

    // Toast feedback banner
    const toast = document.createElement('div');
    toast.className = 'toast';
    wrap.appendChild(toast);

    hudRefs = {
      panel,
      powerBtn,
      pillDot,
      pillLabel,
      camBadge,
      mlBadge,
      plateBadge,
      countdownBanner,
      gestureBar,
      gName,
      gPct,
      gFill,
      efButtons,
      triggerBtn,
      armBtn,
      autoLeaveSw,
      sfxSw,
      alwaysGestureSw,
      gModeSel,
      cModeSel,
      logSw,
      swatchBtns,
      toast,
    };

    renderHudState();
  }

  function renderHudState() {
    if (!hudRefs) return;

    const {
      panel,
      powerBtn,
      pillDot,
      pillLabel,
      camBadge,
      mlBadge,
      plateBadge,
      countdownBanner,
      gestureBar,
      gName,
      gPct,
      gFill,
      efButtons,
      triggerBtn,
      armBtn,
      autoLeaveSw,
      sfxSw,
      alwaysGestureSw,
      gModeSel,
      cModeSel,
      logSw,
      swatchBtns,
    } = hudRefs;

    const activeEf = EFFECTS.find((e) => e.id === config.activeEffect) || EFFECTS[0];
    const isEnabled = config.enabled !== false;
    const isArmed = isEnabled && config.gestureEnabled && (config.gestureArmed || config.gestureAlwaysOn);

    // Master power state
    panel.classList.toggle('disabled-state', !isEnabled);
    powerBtn.classList.toggle('off', !isEnabled);
    powerBtn.textContent = isEnabled ? 'ON' : 'OFF';

    // Pill indicator
    pillDot.className = 'dot';
    if (!isEnabled) {
      pillLabel.textContent = 'MeetVanish • OFF';
    } else if (latestState.phase === 'playing' || latestState.phase === 'vanished') {
      pillDot.classList.add('vanished');
      pillLabel.textContent = 'VANISHED • Snap/Palm to Return';
    } else if (latestState.phase === 'reappearing') {
      pillDot.classList.add('live');
      pillLabel.textContent = 'Reappearing...';
    } else if (latestState.plateCountdownSec > 0) {
      pillDot.classList.add('armed');
      pillLabel.textContent = `Clean Plate: ${latestState.plateCountdownSec}s`;
    } else if (isArmed) {
      pillDot.classList.add('armed');
      pillLabel.textContent = `${activeEf.shortName} • ARMED`;
    } else if (latestState.cameraHooked) {
      pillDot.classList.add('live');
      pillLabel.textContent = `MeetVanish • ${activeEf.shortName}`;
    } else {
      pillLabel.textContent = 'MeetVanish';
    }

    // Status badges
    camBadge.textContent = latestState.cameraHooked ? `Cam ${latestState.resolution || 'ON'}` : 'Waiting for Cam';
    camBadge.className = `badge ${latestState.cameraHooked ? 'ok' : ''}`;

    const activeDel = config.computeMode === 'lite' ? 'LITE' : mlStatus.delegate;
    mlBadge.textContent =
      activeDel === 'LITE'
        ? 'Lite Chroma'
        : mlStatus.ready
        ? `ML ${activeDel}`
        : `ML ${activeDel || 'Loading...'}`;
    mlBadge.className = `badge ${mlStatus.ready || activeDel === 'LITE' ? 'ok' : 'warn'}`;

    plateBadge.textContent = latestState.hasCleanPlate ? 'Clean Plate Ready' : 'Auto Plate';
    plateBadge.className = `badge ${latestState.hasCleanPlate ? 'ok' : ''}`;

    // Countdown banner
    if (latestState.plateCountdownSec > 0) {
      countdownBanner.classList.add('show');
      countdownBanner.textContent = `Step out of frame... ${latestState.plateCountdownSec}`;
    } else {
      countdownBanner.classList.remove('show');
    }

    // Gesture live feedback (shows Poised — SNAP now! / Open Palm to Return / Hold % clearly)
    const g = latestState.gesture || {};
    const showBar = Boolean(g.detected);
    if (showBar) {
      gestureBar.classList.add('show');
      gName.textContent = g.label || g.detected;
      const pct = Math.round((g.progress || 0) * 100);
      const barActive = isArmed || latestState.phase === 'vanished';
      gPct.textContent = g.statusText || (barActive ? `${pct}%` : 'Disarmed');
      gFill.style.width = `${barActive ? pct : 0}%`;
    } else {
      gestureBar.classList.remove('show');
    }

    // Active effect buttons
    for (const [id, btn] of efButtons.entries()) {
      btn.classList.toggle('active', id === config.activeEffect);
    }

    // Trigger / Reappear button
    if (latestState.phase === 'idle') {
      triggerBtn.textContent = `VANISH (${activeEf.shortName})`;
      triggerBtn.classList.remove('reappear');
    } else {
      triggerBtn.textContent = 'REAPPEAR / RESET';
      triggerBtn.classList.add('reappear');
    }

    armBtn.classList.toggle('armed', isArmed);
    armBtn.textContent = config.gestureAlwaysOn ? 'Hands: ON' : config.gestureArmed ? 'ARMED' : 'Arm Hand';

    autoLeaveSw.classList.toggle('on', Boolean(config.autoLeave));
    sfxSw.classList.toggle('on', Boolean(config.sfxEnabled));
    alwaysGestureSw.classList.toggle('on', Boolean(config.gestureAlwaysOn));
    gModeSel.value = config.gestureMode || 'safe-triggers';
    cModeSel.value = config.computeMode || 'auto';
    logSw.classList.toggle('on', Boolean(config.animeDropLog));

    for (const [id, sw] of swatchBtns.entries()) {
      sw.classList.toggle('active', id === config.rangerColor);
    }
  }

  // ---- Boot Sequence ----
  buildHud();
  syncHudHostVisibility();

  safeSendMessage({ type: 'GET_CONFIG' })
    .then((res) => {
      if (res && res.config) {
        config = { ...DEFAULT_CONFIG, ...res.config };
        sendToMain({ type: 'SET_CONFIG', config });
        renderHudState();
        // On Google Meet, pre-warm MediaPipe ML only if plugin is enabled!
        if (!IS_WHATSAPP && config.enabled !== false) {
          connectMlPort();
        }
      }
      sendToMain({ type: 'REQUEST_STATE' });
    });
})();
