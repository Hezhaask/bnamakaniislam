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
const MIN_FIT = +root.dataset.minfit || 12; // بچووکترین قەبارە کاتێک هەنگاوێک لە شاشەکەدا جێ دەکرێتەوە
const fitting = () => wide() && !!document.querySelector('.player');
const rootPx = () => parseFloat(getComputedStyle(root).fontSize);
// لە شاشەی گەورەدا هەر هەنگاوێکی وانە بچووک دەکرێتەوە تا بێ سکڕۆڵ جێی ببێتەوە.
function squeeze() {
  let px = rootPx();
  while (root.scrollHeight > innerHeight + 1 && px > MIN_FIT) { px = Math.max(MIN_FIT, px * .96); root.style.fontSize = `${px}px`; }
}
// ئەگەر بەکارهێنەر بە A+ گەورەی کردبێت، ڕێزی لێ دەگیرێت و سکڕۆڵ ڕێگەپێدراوە.
export function shrink() { if (fitting() && store.settings().size <= 100) squeeze(); }
export function fit() { // سەرەتا قەبارەی گونجاو بۆ شاشەکە، پاشان گەورەکردنی دەق
  const k = store.settings().size / 100;
  root.style.fontSize = '';
  if (fitting()) { root.style.setProperty('--size', 1); squeeze(); }
  root.style.setProperty('--size', k);
}
function paintTheme() {
  const dark = store.settings().theme === 'dark';
  root.toggleAttribute('data-dark', dark);
  document.querySelector('meta[name=theme-color]').content = dark ? '#101813' : '#F8F6EF';
  document.querySelector('meta[name=color-scheme]').content = dark ? 'dark' : 'light only';
}
export function apply() {
  const s = store.settings(), b = isBoard();
  root.toggleAttribute('data-board', b); root.toggleAttribute('data-calm', s.calm); root.toggleAttribute('data-focus', s.focus);
  paintTheme(); fit(); keepAwake(b);
}
export function setSize(n) { // تەنها قەبارەی دەق، نەک دوگمە و وێنە و بۆکس
  const { min, max } = store.SIZE;
  store.setSetting('size', Math.min(max, Math.max(min, n))); apply();
}
let timer; addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(apply, 120); });
document.fonts?.ready.then(fit);

/* ---------- هێڵی خوێندنەوە و دۆخی خوێندنەوە ---------- */
// هێڵە تەنکەکە تەنها کاتێک دەردەکەوێت کە هێڵی هەنگاوەکان بە سکڕۆڵ لە شاشە دەرچووبێت.
export const readBar = () => h('div', { class: 'rbar', 'aria-hidden': 'true' }, h('i'));
export function paintBar() {
  const b = document.querySelector('.rbar'), t = document.querySelector('.player .track'); if (!b || !t) return;
  const n = t.children.length, i = +t.getAttribute('aria-valuenow') - 1, room = root.scrollHeight - innerHeight;
  b.classList.toggle('on', t.getBoundingClientRect().bottom < 0);
  b.firstChild.style.width = `${Math.min(100, (i + (room > 8 ? scrollY / room : 1)) / n * 100)}%`;
}
addEventListener('scroll', paintBar, { passive: true });
export const focusExit = ui => iconBtn(ui.focusOff, 'cross', () => { store.setSetting('focus', false); apply(); }, 'unfocus');

let install = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; });
addEventListener('appinstalled', () => { install = null; });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
// ئەپی دامەزراو: داوا لە وێبگەڕ دەکرێت داتاکە خۆکارانە نەسڕێتەوە
if (standalone()) navigator.storage?.persist?.().catch(() => { /* */ });
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const framed = () => { try { return self.top !== self; } catch { return true; } };

export function openSettings(ui, onProfile) {
  const sw = (title, text, on, set) => {
    const b = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': on(), onclick: () => { set(!on()); apply(); b.setAttribute('aria-checked', on()); } },
      h('span', {}, h('b', {}, title), h('small', {}, text)), h('i', { 'aria-hidden': 'true' }));
    return b;
  };
  const { min, max, step } = store.SIZE, out = h('output', { 'aria-live': 'polite' });
  const change = n => { setSize(n); paint(); };
  const minus = h('button', { type: 'button', dir: 'ltr', 'aria-label': ui.smaller, onclick: () => change(store.settings().size - step) }, 'A−'), plus = h('button', { type: 'button', dir: 'ltr', 'aria-label': ui.bigger, onclick: () => change(store.settings().size + step) }, 'A+');
  const paint = () => { const n = store.settings().size; out.textContent = `${ar(n)}٪`; minus.disabled = n <= min; plus.disabled = n >= max; };
  paint();
  const who = store.profile();
  const rows = [h('button', { type: 'button', class: 'switch', onclick: () => { d.close(); onProfile(); } }, h('span', {}, h('b', {}, who ? who.name : ui.profileTitle), h('small', {}, ui.profileChange)), icon('person')),
    h('h3', {}, ui.settings), h('div', { class: 'stepper', role: 'group', 'aria-label': ui.settings }, plus, out, minus),
    wide() && sw(ui.board, ui.boardText, isBoard, v => store.setSetting('board', v ? 'on' : 'off')),
    sw(ui.dark, ui.darkText, () => store.settings().theme === 'dark', v => store.setSetting('theme', v ? 'dark' : 'light')),
    ui.friend && sw(ui.friend, ui.friendText, () => store.settings().friend, v => store.setSetting('friend', v)),
    sw(ui.focus, ui.focusText, () => store.settings().focus, v => store.setSetting('focus', v)),
    sw(ui.sound, ui.soundText, () => store.settings().sound, v => store.setSetting('sound', v)),
    sw(ui.calm, ui.calmText, () => store.settings().calm, v => store.setSetting('calm', v))];
  if (canFull()) rows.push(btn(fsEl() ? ui.fullOff : ui.fullOn, () => { d.close(); toggleFull(); }, 'line wide', fsEl() ? 'unfull' : 'full'));
  if (framed()) rows.push(h('a', { class: 'btn line wide', href: location.href.split('#')[0], target: '_blank', rel: 'noopener' }, icon('full'), h('span', {}, ui.newWindow)));
  else if (!standalone()) {
    if (install) rows.push(btn(ui.install, async () => { const p = install; install = null; d.close(); try { await p.prompt(); } catch { /* */ } }, 'line wide', 'house'));
    else rows.push(h('details', { class: 'inst' }, h('summary', {}, ui.install), h('p', { class: 'help' }, ui.installWhy), h('ol', {}, (apple() ? ui.installApple : ui.installOther).map(x => h('li', {}, x)))));
  }
  rows.push(btn(ui.defaults, () => { store.setSetting('board', 'auto'); store.setSetting('calm', false); store.setSetting('focus', false); store.setSetting('sound', true); store.setSetting('friend', true); store.setSetting('theme', 'light'); setSize(100); d.close(); }, 'plain'));
  const d = dialog(ui.settingsTitle, ui.close, h('div', { class: 'sets' }, rows));
}
