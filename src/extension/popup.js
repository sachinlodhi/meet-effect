import { EFFECTS, DEFAULT_CONFIG } from '../shared/constants.js';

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
  effectsList.innerHTML = '';
  const visible = EFFECTS.filter((ef) => activeCategory === 'all' || ef.category === activeCategory);
  for (const ef of visible) {
    const btn = document.createElement('button');
    btn.className = `ef ${config.activeEffect === ef.id ? 'active' : ''}`;
    btn.innerHTML = `
      <div class="ef-title"><span class="ef-dot" style="background:${ef.accent}"></span>${ef.shortName}</div>
      <span class="ef-key">${ef.hotkey}</span>
    `;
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
  chkAutoLeave.checked = Boolean(config.autoLeave);
  chkSfx.checked = Boolean(config.sfxEnabled);
  chkAlwaysHands.checked = Boolean(config.gestureAlwaysOn);
  if (selCompute) selCompute.value = config.computeMode || 'auto';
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
