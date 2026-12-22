// پێشکەوتن تەنها لە localStorage ـی ئەم ئامێرەدا هەڵدەگیرێت.
const KEY = 'sunna-basics-v1';
export const MAX_PROFILES = 40;
export const MAX_NAME = 40;
const fresh = () => ({ v: 1, current: null, scale: 0, profiles: [] });
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const level = x => x === 'big' ? 'big' : 'small';

function cleanLesson(l) {
  const o = { step: Number.isInteger(l.step) && l.step >= 0 ? l.step : 0, read: l.read === true, done: {}, text: {}, hw: [] };
  if (isObj(l.done)) for (const k in l.done) if (l.done[k] === true) o.done[k] = true;
  if (isObj(l.text)) for (const k in l.text) if (Array.isArray(l.text[k])) o.text[k] = l.text[k].map(x => String(x).slice(0, 300));
  if (Array.isArray(l.hw)) o.hw = l.hw.map(Boolean);
  return o;
}
function clean(d) {
  const s = fresh();
  if (!isObj(d) || d.v !== 1) return s;
  if ([0, 1, 2].includes(d.scale)) s.scale = d.scale;
  for (const p of Array.isArray(d.profiles) ? d.profiles.slice(0, MAX_PROFILES) : []) {
    if (!isObj(p) || typeof p.id !== 'string' || typeof p.name !== 'string' || !p.name.trim()) continue;
    const lessons = {};
    if (isObj(p.lessons)) for (const k in p.lessons) if (/^\d+$/.test(k) && isObj(p.lessons[k])) lessons[k] = cleanLesson(p.lessons[k]);
    s.profiles.push({ id: p.id, name: p.name.trim().slice(0, MAX_NAME), level: level(p.level), last: Number.isInteger(p.last) ? p.last : null, lessons });
  }
  s.current = s.profiles.some(p => p.id === d.current) ? d.current : s.profiles[0]?.id ?? null;
  return s;
}

let state = fresh();
export let storageOk = true;
try { state = clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { storageOk = false; }
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageOk = true; } catch { storageOk = false; }
}
// ئەگەر ئەپەکە لە دوو پەنجەرەدا کراوە بێت، گۆڕانکارییەکان لەگەڵ یەک دەگونجێن.
addEventListener('storage', e => { if (e.key === KEY) try { state = clean(JSON.parse(e.newValue || 'null')); } catch { /* داتای تێکچوو پشتگوێ دەخرێت */ } });

export const profiles = () => state.profiles;
export const profile = () => state.profiles.find(p => p.id === state.current) || null;
export const scale = () => state.scale;
export const setScale = n => { state.scale = n; save(); };
export const select = id => { state.current = id; save(); };
export const setLevel = l => { const p = profile(); if (p) { p.level = level(l); save(); } };
export function addProfile(name, lv) {
  name = name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
  if (!name) return 'profileNameError';
  if (state.profiles.some(p => p.name === name)) return 'profileExists';
  if (state.profiles.length >= MAX_PROFILES) return 'profileFull';
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  state.profiles.push({ id, name, level: level(lv), last: null, lessons: {} });
  state.current = id; save();
  return null;
}
export const peek = id => profile()?.lessons[id] || cleanLesson({});
export function lesson(id) {
  const p = profile();
  if (!p) return cleanLesson({});
  return p.lessons[id] ||= cleanLesson({});
}
