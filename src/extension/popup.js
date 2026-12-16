import { EFFECTS, DEFAULT_CONFIG } from '../shared/constants.js';

const powerBar = document.getElementById('powerBar');
const powerTitle = document.getElementById('powerTitle');
const powerSub = document.getElementById('powerSub');
const btnPower = document.getElementById('btnPower');
const bodyControls = document.getElementById('bodyControls');
const effectsList = document.getElementById('effectsList');
const catTabs = document.getElementById('catTabs');
const meetStatus = document.getElementById('meetStatus');
const chkAutoLeave = document.getElementById('chkAutoLeave');
const chkSfx = document.getElementById('chkSfx');
const chkAlwaysHands = document.getElementById('chkAlwaysHands');
const selCompute = document.getElementById('selCompute');
const btnFire = document.getElementById('btnFire');
const btnPlate = document.getElementById('btnPlate');
const btnReset = document.getElementById('btnReset');
const btnStudio = document.getElementById('btnStudio');

let config = { ...DEFAULT_CONFIG };
let activeMeetTabId = null;
let activeCategory = 'all';

catTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cat]');
  if (!btn) return;
  activeCategory = btn.dataset.cat;
  for (const el of catTabs.querySelectorAll('.cat-tab')) {
    el.classList.toggle('active', el.dataset.cat === activeCategory);
  }
  renderEffects();
});

function renderEffects() {
  effectsList.textContent = '';
  const visible = EFFECTS.filter((ef) => activeCategory === 'all' || ef.category === activeCategory);
  for (const ef of visible) {
    const btn = document.createElement('button');
    btn.className = `ef ${config.activeEffect === ef.id ? 'active' : ''}`;

    const title = document.createElement('div');
    title.className = 'ef-title';
    const dot = document.createElement('span');
    dot.className = 'ef-dot';
    dot.style.background = ef.accent;
    title.appendChild(dot);
    title.appendChild(document.createTextNode(ef.shortName));

    const key = document.createElement('span');
    key.className = 'ef-key';
    key.textContent = ef.hotkey;

    btn.appendChild(title);
    btn.appendChild(key);
    btn.addEventListener('click', () => updateConfig({ activeEffect: ef.id }));
    effectsList.appendChild(btn);
  }
}

async function updateConfig(partial) {
  config = { ...config, ...partial };
  renderEffects();
  syncCheckboxes();
  await chrome.runtime.sendMessage({ type: 'SET_CONFIG', config: partial });
}

function syncCheckboxes() {
  const isEnabled = config.enabled !== false;
  if (powerBar) powerBar.classList.toggle('off', !isEnabled);
  if (bodyControls) bodyControls.classList.toggle('off', !isEnabled);
  if (btnPower) btnPower.textContent = isEnabled ? 'ON' : 'OFF';
  if (powerTitle) powerTitle.textContent = isEnabled ? 'MeetVanish Active' : 'MeetVanish Disabled';
  if (powerSub) {
    powerSub.textContent = isEnabled
      ? 'Click OFF to pause all effects & ML (Ctrl+Shift+P)'
      : 'Bypass mode — 0% ML, gestures & hotkeys paused';
  }
  chkAutoLeave.checked = Boolean(config.autoLeave);
  chkSfx.checked = Boolean(config.sfxEnabled);
  chkAlwaysHands.checked = Boolean(config.gestureAlwaysOn);
  if (selCompute) selCompute.value = config.computeMode || 'auto';
}

if (btnPower) {
  btnPower.addEventListener('click', () => {
    const next = config.enabled === false;
    updateConfig({ enabled: next, gestureArmed: false });
  });
}

chkAutoLeave.addEventListener('change', () => updateConfig({ autoLeave: chkAutoLeave.checked }));
chkSfx.addEventListener('change', () => updateConfig({ sfxEnabled: chkSfx.checked }));
chkAlwaysHands.addEventListener('change', () => updateConfig({ gestureAlwaysOn: chkAlwaysHands.checked }));
if (selCompute) {
  selCompute.addEventListener('change', () => updateConfig({ computeMode: selCompute.value }));
}

btnFire.addEventListener('click', () => {
  if (activeMeetTabId != null) {
    chrome.tabs.sendMessage(activeMeetTabId, { type: 'POPUP_TRIGGER', effectId: config.activeEffect }).catch(() => {});
  }
});

btnPlate.addEventListener('click', () => {
  if (activeMeetTabId != null) {
    chrome.tabs.sendMessage(activeMeetTabId, { type: 'POPUP_CAPTURE_PLATE' }).catch(() => {});
  }
});

btnReset.addEventListener('click', () => {
  if (activeMeetTabId != null) {
    chrome.tabs.sendMessage(activeMeetTabId, { type: 'POPUP_RESET' }).catch(() => {});
  }
});

btnStudio.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'OPEN_PLAYGROUND' });
});

async function init() {
  const res = await chrome.runtime.sendMessage({ type: 'GET_CONFIG' });
  if (res && res.config) {
    config = { ...DEFAULT_CONFIG, ...res.config };
  }
  renderEffects();
  syncCheckboxes();

  const tabs = await chrome.tabs.query({
    url: ['https://meet.google.com/*', 'https://web.whatsapp.com/*'],
  });
  const target = tabs.find((t) => t.active) || tabs[0];
  if (target && target.id != null) {
    activeMeetTabId = target.id;
    const isWhatsApp = (target.url || '').includes('web.whatsapp.com');
    meetStatus.textContent = isWhatsApp ? 'WhatsApp Ready' : 'Meet Connected';
    meetStatus.classList.add('live');
    btnFire.textContent = isWhatsApp ? 'Vanish in WhatsApp' : 'Vanish in Google Meet';
    btnFire.disabled = false;
    btnPlate.disabled = false;
    btnReset.disabled = false;
  }
}

init();
