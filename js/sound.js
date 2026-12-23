// دەنگی کورتی دوگمە و ئەستێرە. لەناو وێبگەڕەکەدا دروست دەکرێت: بێ فایل و بێ ئاواز.
import * as store from './store.js';

let ac = null;
function ready() {
  if (!store.settings().sound) return null;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state !== 'running') ac.resume().catch(() => { /* */ });
    return ac;
  } catch { return null; }
}
function sweep(from, to, at, len, vol) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.012, len / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02);
}
let hiss = null;
function shimmer(at, len, vol) {
  if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = ac.currentTime + at, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  n.buffer = hiss; f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(4000, t); f.frequency.exponentialRampToValueAtTime(9000, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  n.connect(f).connect(g).connect(ac.destination); n.start(t); n.stop(t + len);
}
export const click = () => { if (ready()) sweep(900, 380, 0, .05, .16); };
export const starSound = (at = 0) => { if (ready()) { sweep(420, 1300, at, .16, .2); shimmer(at + .06, .42, .12); } };

// ئەستێرە کاتێک پڕ دەکرێتەوە: گەشانەوە، پریشک و دەنگ
export function sparkle(el, delay = 0) {
  if (!el) return;
  starSound(delay / 1000);
  if (store.settings().calm || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  setTimeout(() => {
    if (!el.isConnected) return;
    const box = document.createElement('span'); box.className = 'sparks'; box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 8; i++) { const s = document.createElement('i'); s.style.setProperty('--a', `${i * 45}deg`); box.append(s); }
    el.classList.remove('shine'); void el.offsetWidth; el.classList.add('shine'); el.append(box);
    setTimeout(() => { box.remove(); el.classList.remove('shine'); }, 900);
  }, delay);
}
addEventListener('click', e => { if (e.target.closest?.('button,a[href],summary,input[type=radio]')) click(); }, true);
