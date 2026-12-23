// ڕێکخستنەکان: قەبارەی دەق، دۆخی Smart Board، پڕ شاشە، دامەزراندن
import { h, ar, btn, iconBtn, icon, dialog } from './ui.js';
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
document.addEventListener('visibilitychange', () => keepAwake(isBoard()));

const wide = () => innerWidth >= 900 && innerHeight >= 520;
// 'auto': شاشەی زۆر پان و دەستلێدان (Smart Board) خۆکارانە دەناسرێتەوە
export function isBoard() {
  const b = store.settings().board;
  return wide() && (b === 'on' || (b === 'auto' && innerWidth >= 1500 && matchMedia('(pointer: coarse)').matches));
}
const MIN_FIT = 12;
// لە شاشەی گەورەدا هەر هەنگاوێکی وانە بچووک دەکرێتەوە تا بێ سکڕۆڵ جێی ببێتەوە.
export function shrink() {
  if (!wide() || !document.querySelector('.player')) return;
  let px = parseFloat(getComputedStyle(root).fontSize);
  while (root.scrollHeight > innerHeight + 1 && px > MIN_FIT) { px = Math.max(MIN_FIT, px * .96); root.style.fontSize = `${px}px`; }
}
export function fit() { root.style.fontSize = ''; shrink(); }
export function apply() {
  const s = store.settings(), b = isBoard();
  root.style.setProperty('--k', s.size / 100);
  root.toggleAttribute('data-board', b); root.toggleAttribute('data-calm', s.calm);
  fit(); keepAwake(b);
}
let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(apply, 120); });
document.fonts?.ready.then(fit);

let install = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; });
addEventListener('appinstalled', () => { install = null; });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const framed = () => { try { return self.top !== self; } catch { return true; } };

export function openSettings(ui) {
  const sw = (title, text, on, set) => {
    const b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': on(), onclick: () => { set(!on()); apply(); b.setAttribute('aria-checked', on()); } },
      h('span', {}, h('b', {}, title), h('small', {}, text)), h('i', { 'aria-hidden': 'true' }));
    return b;
  };
  const { min, max, step } = store.SIZE, out = h('output', { 'aria-live': 'polite' });
  const change = n => { store.setSetting('size', Math.min(max, Math.max(min, n))); apply(); paint(); };
  const minus = h('button', { type: 'button', 'aria-label': ui.smaller, onclick: () => change(store.settings().size - step) }, '−'), plus = h('button', { type: 'button', 'aria-label': ui.bigger, onclick: () => change(store.settings().size + step) }, '+');
  const paint = () => { const n = store.settings().size; out.textContent = `${ar(n)}٪`; minus.disabled = n <= min; plus.disabled = n >= max; };
  paint();
  const rows = [h('h3', {}, ui.settings), h('div', { class: 'stepper', role: 'group', 'aria-label': ui.settings }, plus, out, minus),
    wide() ? sw(ui.board, ui.boardText, isBoard, v => store.setSetting('board', v ? 'on' : 'off')) : h('p', { class: 'help' }, ui.boardNote),
    sw(ui.calm, ui.calmText, () => store.settings().calm, v => store.setSetting('calm', v))];
  if (canFull()) rows.push(btn(fsEl() ? ui.fullOff : ui.fullOn, () => { d.close(); toggleFull(); }, 'line wide', fsEl() ? 'unfull' : 'full'));
  if (framed()) rows.push(h('a', { class: 'btn line wide', href: location.href.split('#')[0], target: '_blank', rel: 'noopener' }, icon('full'), h('span', {}, ui.newWindow)));
  else if (!standalone()) {
    if (install) rows.push(btn(ui.install, async () => { const p = install; install = null; d.close(); try { await p.prompt(); } catch { /* */ } }, 'line wide', 'house'));
    else rows.push(h('details', { class: 'inst' }, h('summary', {}, ui.install), h('p', { class: 'help' }, ui.installWhy), h('ol', {}, (apple() ? ui.installApple : ui.installOther).map(x => h('li', {}, x)))));
  }
  rows.push(btn(ui.defaults, () => { store.setSetting('size', 100); store.setSetting('board', 'auto'); store.setSetting('calm', false); apply(); d.close(); }, 'plain'));
  const d = dialog(ui.settingsTitle, ui.close, h('div', { class: 'sets' }, rows));
}
