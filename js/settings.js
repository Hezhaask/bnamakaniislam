// ڕێکخستنەکان: قەبارەی دەق، دۆخی Smart Board، پڕ شاشە، دامەزراندن
import { h, btn, iconBtn, icon, dialog } from './ui.js';
import * as store from './store.js';

const root = document.documentElement;
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
export const canFull = () => !!((document.fullscreenEnabled || document.webkitFullscreenEnabled) && (root.requestFullscreen || root.webkitRequestFullscreen));
export async function toggleFull() {
  try {
    if (fsEl()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
  } catch { /* وێبگەڕەکە ڕێگەی نەدا */ }
}
export function fullButton(ui) {
  if (!canFull()) return null;
  const on = !!fsEl(), b = iconBtn(on ? ui.fullOff : ui.fullOn, on ? 'unfull' : 'full', toggleFull, 'fs');
  return b;
}
export const watchFull = redraw => { for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, redraw); };

let lock = null;
async function keepAwake(on) { // لە دۆخی Smart Board ـدا شاشەکە ناکوژێتەوە
  try {
    if (on && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); }
    if (!on && lock) await lock.release();
  } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => keepAwake(store.settings().board));
export function apply() {
  const s = store.settings();
  root.dataset.scale = s.scale; root.toggleAttribute('data-board', s.board); root.toggleAttribute('data-calm', s.calm);
  keepAwake(s.board);
}

let install = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; });
addEventListener('appinstalled', () => { install = null; });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const framed = () => { try { return self.top !== self; } catch { return true; } };

export function openSettings(ui) {
  const sw = (key, title, text) => {
    const b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': store.settings()[key], onclick: () => { const v = !store.settings()[key]; store.setSetting(key, v); apply(); b.setAttribute('aria-checked', v); } },
      h('span', {}, h('b', {}, title), h('small', {}, text)), h('i', { 'aria-hidden': 'true' }));
    return b;
  };
  const sizes = h('div', { class: 'choices sizes', role: 'group', 'aria-label': ui.settings }, ui.sizes.map((s, k) => h('button', { type: 'button', class: 'choice', 'aria-pressed': store.settings().scale === k - 1, onclick: e => {
    store.setSetting('scale', k - 1); apply(); sizes.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget));
  } }, s)));
  const rows = [h('h3', {}, ui.settings), sizes, (matchMedia('(min-width:900px)').matches || store.settings().board) && sw('board', ui.board, ui.boardText), sw('calm', ui.calm, ui.calmText)];
  if (canFull()) rows.push(btn(fsEl() ? ui.fullOff : ui.fullOn, () => { d.close(); toggleFull(); }, 'line wide', fsEl() ? 'unfull' : 'full'));
  if (framed()) rows.push(h('a', { class: 'btn line wide', href: location.href.split('#')[0], target: '_blank', rel: 'noopener' }, icon('full'), h('span', {}, ui.newWindow)));
  else if (!standalone()) {
    if (install) rows.push(btn(ui.install, async () => { const p = install; install = null; d.close(); try { await p.prompt(); } catch { /* */ } }, 'line wide', 'house'));
    else rows.push(h('details', { class: 'inst', open: apple() && !canFull() }, h('summary', {}, ui.install), h('p', { class: 'help' }, ui.installWhy), h('ol', {}, (apple() ? ui.installApple : ui.installOther).map(x => h('li', {}, x)))));
  }
  rows.push(btn(ui.defaults, () => { store.setSetting('scale', 0); store.setSetting('board', false); store.setSetting('calm', false); apply(); d.close(); }, 'plain'));
  const d = dialog(ui.settingsTitle, ui.close, h('div', { class: 'sets' }, rows.filter(Boolean)));
}
