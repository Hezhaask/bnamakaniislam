// پێشکەوتن تەنها لە localStorage ـی ئەم ئامێرەدا هەڵدەگیرێت.
const KEY = 'sunna-basics-v1';
export const MAX_PROFILES = 40;
export const MAX_NAME = 40;
export const SIZE = { min: 70, max: 180, step: 10 };
const MAX_WEEKS = 12;
const fresh = () => ({ v: 1, current: null, size: 100, board: 'auto', calm: false, profiles: [] });
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const level = x => x === 'big' ? 'big' : 'small';

function cleanLesson(l) {
  const o = { step: Number.isInteger(l.step) && l.step >= 0 ? l.step : 0, read: l.read === true, done: {}, text: {}, hw: [] };
  if (isObj(l.done)) for (const k in l.done) if (l.done[k] === true) o.done[k] = true;
  if (isObj(l.text)) for (const k in l.text) if (Array.isArray(l.text[k])) o.text[k] = l.text[k].map(x => String(x).slice(0, 300));
  if (Array.isArray(l.hw)) o.hw = l.hw.map(Boolean);
  return o;
}
const flags = (o, re) => { const r = {}; if (isObj(o)) for (const k in o) if (o[k] === true && re.test(k)) r[k] = true; return r; };
function cleanExtra(p) {
  const weeks = {}, e = isObj(p.exam) ? p.exam : null;
  if (isObj(p.weeks)) for (const k of Object.keys(p.weeks).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-MAX_WEEKS)) weeks[k] = flags(p.weeks[k], /^(\d-\d|seen)$/);
  const ok = e && Number.isInteger(e.score) && e.score >= 0 && e.score <= 20 && Number.isInteger(e.best) && e.best >= e.score && e.best <= 20;
  return { weeks, mem: flags(p.mem, /^[sz]\d{1,2}$/), exam: ok ? { score: e.score, best: e.best, date: String(e.date || '').slice(0, 10) } : null, year: typeof p.year === 'string' ? p.year.slice(0, 20) : '' };
}
function clean(d) {
  const s = fresh();
  if (!isObj(d) || d.v !== 1) return s;
  if (Number.isInteger(d.size) && d.size >= SIZE.min && d.size <= SIZE.max) s.size = d.size;
  else if ([1, 2].includes(d.scale)) s.size = d.scale === 1 ? 120 : 140; // وەشانی کۆن
  s.board = ['on', 'off'].includes(d.board) ? d.board : 'auto'; s.calm = d.calm === true;
  for (const p of Array.isArray(d.profiles) ? d.profiles.slice(0, MAX_PROFILES) : []) {
    if (!isObj(p) || typeof p.id !== 'string' || typeof p.name !== 'string' || !p.name.trim()) continue;
    const lessons = {};
    if (isObj(p.lessons)) for (const k in p.lessons) if (/^\d+$/.test(k) && isObj(p.lessons[k])) lessons[k] = cleanLesson(p.lessons[k]);
    s.profiles.push({ id: p.id, name: p.name.trim().slice(0, MAX_NAME), level: level(p.level), last: Number.isInteger(p.last) ? p.last : null, lessons, ...cleanExtra(p) });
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
export const settings = () => ({ size: state.size, board: state.board, calm: state.calm });
export const setSetting = (k, v) => { if (['size', 'board', 'calm'].includes(k)) { state[k] = v; save(); } };
export const select = id => { state.current = id; save(); };
export const setLevel = l => { const p = profile(); if (p) { p.level = level(l); save(); } };
export function addProfile(name, lv) {
  name = name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME);
  if (!name) return 'profileNameError';
  if (state.profiles.some(p => p.name === name)) return 'profileExists';
  if (state.profiles.length >= MAX_PROFILES) return 'profileFull';
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  state.profiles.push({ id, name, level: level(lv), last: null, lessons: {}, ...cleanExtra({}) });
  state.current = id; save();
  return null;
}
export const peek = id => profile()?.lessons[id] || cleanLesson({});
export function lesson(id) {
  const p = profile();
  if (!p) return cleanLesson({});
  return p.lessons[id] ||= cleanLesson({});
}
export function week(key) {
  const p = profile(); if (!p) return {};
  p.weeks[key] ||= {};
  for (const k of Object.keys(p.weeks).sort().slice(0, -MAX_WEEKS)) delete p.weeks[k];
  return p.weeks[key] || {};
}
export function setExam(score, date) { const p = profile(); if (p) { p.exam = { score, best: Math.max(score, p.exam?.best || 0), date }; save(); } }
export function resetProfile(id) { const p = state.profiles.find(x => x.id === id); if (p) { Object.assign(p, { last: null, lessons: {} }, cleanExtra({})); save(); } }
export function removeProfile(id) { state.profiles = state.profiles.filter(p => p.id !== id); if (state.current === id) state.current = state.profiles[0]?.id ?? null; save(); }
