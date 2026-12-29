// پێشکەوتن تەنها لە localStorage ـی ئەم ئامێرەدا هەڵدەگیرێت.
// هەر کتێبێک کلیلی خۆی هەیە (data-store لە index.html)؛ کتێبی یەکەم وەک خۆی دەمێنێتەوە.
const BOOK = document.documentElement.dataset.store || '';
const KEY = 'sunna-basics-v1' + BOOK;
export const MAX_PROFILES = 40;
export const MAX_NAME = 40;
export const SIZE = { min: 80, max: 160, step: 10 }; // تەنها قەبارەی دەق
const MAX_WEEKS = 12;
const MAX_DAYS = 90;
const fresh = () => ({ v: 1, current: null, size: 100, board: 'auto', calm: false, theme: 'light', sound: true, friend: true, focus: false, profiles: [] });
const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const level = x => x === 'big' ? 'big' : 'small';

function cleanLesson(l) {
  const o = { step: Number.isInteger(l.step) && l.step >= 0 ? l.step : 0, read: l.read === true, done: {}, text: {}, hw: [], miss: {} };
  if (isObj(l.done)) for (const k in l.done) if (l.done[k] === true) o.done[k] = true;
  if (isObj(l.text)) for (const k in l.text) if (Array.isArray(l.text[k])) o.text[k] = l.text[k].map(x => String(x).slice(0, BOOK ? 1500 : 300));
  if (isObj(l.miss)) for (const k in l.miss) if (/^q\d+$/.test(k) && Number.isInteger(l.miss[k]) && l.miss[k] > 0) o.miss[k] = Math.min(l.miss[k], 99);
  if (Array.isArray(l.hw)) o.hw = l.hw.map(Boolean);
  return o;
}
// تاقیکردنەوەکانی کتێبی دووەم و سێیەم: نمرەی دواین جار و باشترین نمرە
function cleanTests(t) {
  const r = {}; if (!isObj(t)) return r;
  for (const k of ['s1', 's2', 's3', 'all']) { const e = t[k]; if (isObj(e) && Number.isInteger(e.of) && e.of > 0 && e.of <= 200 && Number.isInteger(e.score) && e.score >= 0 && e.score <= e.of && Number.isInteger(e.best) && e.best >= e.score && e.best <= e.of) r[k] = { score: e.score, best: e.best, of: e.of, date: String(e.date || '').slice(0, 10) }; }
  return r;
}
/* پێداچوونەوە: { "5-q3": [قۆناغ، "ڕۆژی داهاتوو"] }. قۆناغەکان: دوای ١، ٣ و ٧ ڕۆژ */
const GAPS = [1, 3, 7], MAX_REV = 300;
const REV = /^(\d{1,2}-q\d{1,2}|t-(s1|s2|s3|all|exam)-\d{1,2})$/;
export const today = (plus = 0) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + plus); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function cleanRev(r) {
  const o = {};
  for (const k of Object.keys(r).slice(0, MAX_REV)) { const v = r[k]; if (REV.test(k) && Array.isArray(v) && [0, 1, 2].includes(v[0]) && /^\d{4}-\d\d-\d\d$/.test(v[1])) o[k] = [v[0], v[1]]; }
  return o;
}
// داتای کۆن: ئەو ڕاهێنانانەی پێشتر هەڵەیان تێدا تۆمار کراوە، یەکەم لیست پێک دەهێنن
const seedRev = lessons => { const o = {}; for (const id in lessons) for (const q in lessons[id].miss) if (REV.test(`${id}-${q}`)) o[`${id}-${q}`] = [0, today()]; return o; };
const flags = (o, re) => { const r = {}; if (isObj(o)) for (const k in o) if (o[k] === true && re.test(k)) r[k] = true; return r; };
function cleanExtra(p) {
  const weeks = {}, days = {}, e = isObj(p.exam) ? p.exam : null;
  if (isObj(p.weeks)) for (const k of Object.keys(p.weeks).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-MAX_WEEKS)) weeks[k] = flags(p.weeks[k], /^(\d-\d|seen)$/);
  if (isObj(p.days)) for (const k of Object.keys(p.days).filter(k => /^\d{4}-\d\d-\d\d$/.test(k)).sort().slice(-MAX_DAYS)) if (Number.isInteger(p.days[k]) && p.days[k] > 0) days[k] = Math.min(p.days[k], 999);
  const ok = e && Number.isInteger(e.score) && e.score >= 0 && e.score <= 20 && Number.isInteger(e.best) && e.best >= e.score && e.best <= 20;
  return { ...(BOOK ? { tests: cleanTests(p.tests) } : {}), weeks, days, rev: isObj(p.rev) ? cleanRev(p.rev) : {}, bk: Number.isInteger(p.bk) && p.bk >= 0 ? Math.min(p.bk, 99) : 0, mem: flags(p.mem, /^[sz]\d{1,2}$/), exam: ok ? { score: e.score, best: e.best, date: String(e.date || '').slice(0, 10), wrong: Array.isArray(e.wrong) ? e.wrong.filter(n => Number.isInteger(n) && n > 0 && n <= 20) : [] } : null, year: typeof p.year === 'string' ? p.year.slice(0, 20) : '' };
}
function clean(d) {
  const s = fresh();
  if (!isObj(d) || d.v !== 1) return s;
  if (Number.isInteger(d.size)) s.size = Math.min(SIZE.max, Math.max(SIZE.min, d.size));
  else if ([1, 2].includes(d.scale)) s.size = d.scale === 1 ? 120 : 140; // وەشانی کۆن
  s.board = ['on', 'off'].includes(d.board) ? d.board : 'auto'; s.calm = d.calm === true;
  s.theme = d.theme === 'dark' ? 'dark' : 'light'; s.sound = d.sound !== false; s.friend = d.friend !== false; s.focus = d.focus === true;
  for (const p of Array.isArray(d.profiles) ? d.profiles.slice(0, MAX_PROFILES) : []) {
    if (!isObj(p) || typeof p.id !== 'string' || typeof p.name !== 'string' || !p.name.trim()) continue;
    const lessons = {};
    if (isObj(p.lessons)) for (const k in p.lessons) if (/^\d+$/.test(k) && isObj(p.lessons[k])) lessons[k] = cleanLesson(p.lessons[k]);
    s.profiles.push({ id: p.id, name: p.name.trim().slice(0, MAX_NAME), level: level(p.level), last: Number.isInteger(p.last) ? p.last : null, lessons, ...cleanExtra(p), ...(isObj(p.rev) ? {} : { rev: seedRev(lessons) }) });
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
export const settings = () => ({ size: state.size, board: state.board, calm: state.calm, theme: state.theme, sound: state.sound, friend: state.friend, focus: state.focus });
export const setSetting = (k, v) => { if (['size', 'board', 'calm', 'theme', 'sound', 'friend', 'focus'].includes(k)) { state[k] = v; save(); } };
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
export function setExam(score, date, wrong = []) { const p = profile(); if (p) { p.exam = { score, best: Math.max(score, p.exam?.best || 0), date, wrong }; save(); } }
export function setTest(id, score, of, date) { const p = profile(); if (p) { const o = p.tests[id]; p.tests[id] = { score, of, date, best: Math.max(score, o?.of === of ? o.best : 0) }; save(); } }
export function resetProfile(id) { const p = state.profiles.find(x => x.id === id); if (p) { Object.assign(p, { last: null, lessons: {} }, cleanExtra({})); save(); } }
export function removeProfile(id) { state.profiles = state.profiles.filter(p => p.id !== id); if (state.current === id) state.current = state.profiles[0]?.id ?? null; save(); }

// چالاکیی ڕۆژانە: چەند ڕاهێنان لەو ڕۆژەدا تەواو کراوە
export function countDay(key) {
  const p = profile(); if (!p) return;
  p.days[key] = (p.days[key] || 0) + 1;
  for (const k of Object.keys(p.days).sort().slice(0, -MAX_DAYS)) delete p.days[k];
  save();
}

/* ---------- پێداچوونەوە ---------- */
export const reviewDue = () => { const r = profile()?.rev || {}, t = today(); return Object.keys(r).filter(k => r[k][1] <= t).sort((a, b) => r[a][1].localeCompare(r[b][1]) || r[a][0] - r[b][0]); };
export const reviewNext = () => Object.values(profile()?.rev || {}).map(v => v[1]).sort()[0] || null;
export function reviewMiss(k) { const p = profile(); if (p && REV.test(k) && (p.rev[k] || Object.keys(p.rev).length < MAX_REV)) { p.rev[k] = [0, today(GAPS[0])]; save(); } }
export function reviewOk(k) { const p = profile(), v = p?.rev[k]; if (!v) return; if (v[0] >= GAPS.length - 1) delete p.rev[k]; else p.rev[k] = [v[0] + 1, today(GAPS[v[0] + 1])]; save(); }
export function reviewDrop(k) { const p = profile(); if (p) { delete p.rev[k]; save(); } }

/* ---------- بیرخستنەوەی پاشەکەوت ---------- */
const finished = p => Object.values(p.lessons).filter(l => l.read && (l.done.star || l.done['star-small'] || l.done['star-big'])).length;
export const backupDue = all => (all ? state.profiles : [profile()]).some(p => p && finished(p) - p.bk >= 5);
export function backupSeen() { for (const p of state.profiles) p.bk = finished(p); save(); }

/* ---------- پاشەکەوت و گەڕاندنەوە ---------- */
const APP = 'bnamakaniislam' + BOOK;
export const backup = () => ({ app: APP, backup: 1, date: new Date().toISOString(), data: { v: 1, profiles: state.profiles } });
export function readBackup(x) { // فایلی نەناسراو یان بەتاڵ: null
  if (!isObj(x) || x.app !== APP || x.backup !== 1) return null;
  const list = clean(x.data).profiles;
  return list.length ? list : null;
}
// هیچ پێشکەوتنێکی ئێستا ناسڕێتەوە: هەردووکیان پێکەوە کۆدەکرێنەوە.
function mergeProfile(a, b) {
  // پرسیارێک کە لێرە پێشتر تەواو کراوە، بە فایلی کۆن ناگەڕێتەوە بۆ لیستی پێداچوونەوە
  for (const k in b.rev) { const [id, q] = k.split('-'); if (!a.rev[k] && !a.lessons[id]?.done[q]) a.rev[k] = b.rev[k]; }
  for (const id in b.lessons) {
    const y = b.lessons[id], x = a.lessons[id] ||= cleanLesson({});
    x.step ||= y.step; x.read ||= y.read; x.done = { ...y.done, ...x.done }; x.text = { ...y.text, ...x.text }; x.miss = { ...y.miss, ...x.miss };
    x.hw = Array.from({ length: Math.max(x.hw.length, y.hw.length) }, (_, i) => !!(x.hw[i] || y.hw[i]));
  }
  for (const k in b.weeks) a.weeks[k] = { ...b.weeks[k], ...a.weeks[k] };
  for (const k in b.days) a.days[k] = Math.max(a.days[k] || 0, b.days[k]);
  for (const k in b.tests || {}) { const x = a.tests[k], y = b.tests[k]; a.tests[k] = x ? { ...(x.date >= y.date ? x : y), best: x.of === y.of ? Math.max(x.best, y.best) : (x.date >= y.date ? x : y).best } : y; }
  a.mem = { ...b.mem, ...a.mem }; a.year ||= b.year; a.last ??= b.last;
  if (b.exam) { const n = a.exam && a.exam.date >= b.exam.date ? a.exam : b.exam; a.exam = { ...n, best: Math.max(a.exam?.best || 0, b.exam.best) }; }
}
const untouched = p => !p.exam && !Object.keys(p.tests || {}).length && ![p.days, p.mem, ...Object.values(p.weeks)].some(o => Object.keys(o).length) && !Object.values(p.lessons).some(l => l.read || Object.keys(l.done).length || Object.keys(l.text).length);
export function restore(list) {
  let skipped = 0;
  for (const b of list) {
    const a = state.profiles.find(p => p.id === b.id);
    if (a) { mergeProfile(a, b); continue; }
    const blank = state.profiles.find(p => p.name === b.name && untouched(p)); // هەمان ناو، بەڵام هێشتا بەتاڵ
    if (blank) { const was = state.current === blank.id; Object.assign(blank, b); if (was) state.current = b.id; continue; }
    if (state.profiles.length >= MAX_PROFILES) { skipped++; continue; }
    let name = b.name, n = 2; // دوو منداڵی هاوناو لەگەڵ یەک تێکەڵ ناکرێن
    while (state.profiles.some(p => p.name === name)) name = `${b.name.slice(0, MAX_NAME - 5)} (${String(n++).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d])})`;
    state.profiles.push({ ...b, name });
  }
  state.current ||= state.profiles[0]?.id ?? null; state = clean(state); save();
  return { skipped };
}
