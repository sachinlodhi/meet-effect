import { DEFAULT_CONFIG } from '../shared/constants.js';

let creatingOffscreen = null;
let offscreenReadyResolve = null;

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL('offscreen.html');

  if (chrome.runtime.getContexts) {
    const existing = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [offscreenUrl],
    });
    if (existing.length > 0) return true;
  }

  if (creatingOffscreen) {
    await creatingOffscreen;
    return true;
  }

  const readyPromise = new Promise((resolve) => {
    offscreenReadyResolve = resolve;
    setTimeout(resolve, 650);
  });

  creatingOffscreen = chrome.offscreen
    .createDocument({
      url: 'offscreen.html',
      reasons: ['WORKERS'],
      justification: 'Run local MediaPipe Selfie Segmentation and Hand Landmarker WASM/GPU models',
    })
    .then(() => readyPromise)
    .catch((err) => {
      if (!String(err).includes('Only a single offscreen document')) {
        throw err;
      }
    })
    .finally(() => {
      creatingOffscreen = null;
      offscreenReadyResolve = null;
    });

  await creatingOffscreen;
  return true;
}

async function syncActionBadge(enabled) {
  try {
    if (enabled === false) {
      await chrome.action.setBadgeText({ text: 'OFF' });
      await chrome.action.setBadgeBackgroundColor({ color: '#475569' });
    } else {
      await chrome.action.setBadgeText({ text: '' });
    }
  } catch (_) {}
}

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get('meetVanishConfig');
  if (!stored.meetVanishConfig) {
    await chrome.storage.local.set({ meetVanishConfig: { ...DEFAULT_CONFIG, _v: 5 } });
    syncActionBadge(true);
  } else {
    syncActionBadge(stored.meetVanishConfig.enabled !== false);
  }
});

chrome.runtime.onStartup?.addListener(async () => {
  const stored = await chrome.storage.local.get('meetVanishConfig');
  syncActionBadge(stored.meetVanishConfig?.enabled !== false);
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  if (msg.type === 'OFFSCREEN_READY') {
    if (offscreenReadyResolve) offscreenReadyResolve();
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'ENSURE_OFFSCREEN') {
    ensureOffscreenDocument()
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  if (msg.type === 'OPEN_PLAYGROUND') {
    chrome.tabs.create({ url: chrome.runtime.getURL('playground.html') });
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'GET_CONFIG') {
    chrome.storage.local.get('meetVanishConfig').then(async (res) => {
      let saved = res.meetVanishConfig || {};
      if (saved._v !== 5) {
        saved = {
          ...DEFAULT_CONFIG,
          ...saved,
          gestureMode: 'safe-triggers',
          gestureHoldMs: 900,
          gestureAlwaysOn: false,
          gestureArmed: false,
          _v: 5,
        };
        await chrome.storage.local.set({ meetVanishConfig: saved });
      }
      // Never start a fresh page/call pre-armed!
      const finalCfg = { ...DEFAULT_CONFIG, ...saved, gestureArmed: false };
      syncActionBadge(finalCfg.enabled !== false);
      sendResponse({ config: finalCfg });
    });
    return true;
  }

  if (msg.type === 'SET_CONFIG') {
    chrome.storage.local.get('meetVanishConfig').then(async (res) => {
      const merged = { ...DEFAULT_CONFIG, ...(res.meetVanishConfig || {}), ...(msg.config || {}) };
      // Never persist temporary arm state to storage
      const toPersist = { ...merged, gestureArmed: false };
      await chrome.storage.local.set({ meetVanishConfig: toPersist });
      syncActionBadge(merged.enabled !== false);
      // Notify any active Google Meet or WhatsApp Web tabs
      const tabs = await chrome.tabs.query({
        url: ['https://meet.google.com/*', 'https://web.whatsapp.com/*'],
      });
      for (const tab of tabs) {
        if (tab.id != null) {
          chrome.tabs.sendMessage(tab.id, { type: 'CONFIG_UPDATED', config: merged }).catch(() => {});
        }
      }
      sendResponse({ ok: true, config: merged });
    });
    return true;
  }

  return false;
});
