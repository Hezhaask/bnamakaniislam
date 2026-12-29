// نیشانەکان، هاوڕێی فێربوون، ڕاپۆرتی پێشکەوتن، پاشەکەوت و گەڕاندنەوە
import { h, ar, pick, image, icon, btn, dialog } from './ui.js';
import * as store from './store.js';
import { sparkle } from './sound.js';

let book, ui, link, getJSON;
export const setupReport = x => { ({ book, ui, link, getJSON } = x); };

/* ---------- ژمارەکان ---------- */
const lessonOf = (p, id) => p?.lessons[id] || { done: {}, miss: {} };
const starCount = l => ['small', 'big'].filter(k => l.done['star-' + k]).length;
const complete = l => !!l.read && starCount(l) > 0;
const exDone = l => Object.keys(l.done).filter(k => /^q\d+$/.test(k)).length;
const missSum = l => Object.values(l.miss || {}).reduce((a, b) => a + b, 0);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const date = s => { const [y, m, d] = s.split('-'); return ar(`${+d}/${+m}/${y}`); };
const PASS = 12;

/* ---------- نیشانەکان: لە پێشکەوتنەوە هەژمار دەکرێن، جیا هەڵناگیرێن ---------- */
export function badges(p) {
  const n = ls => ls.filter(m => complete(lessonOf(p, m.id))).length, all = n(book.lessons);
  return [
    { id: 'first', name: ui.badgeFirst, icon: 'book', n: Math.min(all, 1), of: 1 },
    ...book.sections.map(s => { const ls = book.lessons.filter(m => m.section === s.id); return { id: 's' + s.id, name: s.title, image: s.icon, n: n(ls), of: ls.length }; }),
    { id: 'all', name: ui.badgeAll, icon: 'star', n: all, of: book.lessons.length },
    { id: 'exam', name: ui.badgeExam, icon: 'pencil', n: Math.min(p?.exam?.best || 0, PASS), of: PASS }
  ].map(b => ({ ...b, on: b.n >= b.of }));
}
export const earned = p => badges(p).filter(b => b.on).map(b => b.id);
const medal = b => h('span', { class: 'bmedal' + (b.on ? ' on' : '') }, b.image ? image({ ...b.image, alt: '' }) : icon(b.icon));
export const badgeList = p => h('ul', { class: 'badges' }, badges(p).map(b => h('li', { class: b.on ? 'on' : '' }, medal(b), h('b', {}, b.name), h('small', {}, b.on ? ui.badgeGot : `${ar(b.n)} ${ui.of} ${ar(b.of)}`))));
// ئەو نیشانانەی تازە بەدەست هاتوون
export function newBadges(p, had) {
  const list = badges(p).filter(b => b.on && !had.includes(b.id));
  if (!list.length) return null;
  const box = h('div', { class: 'newbadge' }, h('p', {}, ui.badgeNew), h('ul', { class: 'badges' }, list.map(b => h('li', { class: 'on' }, medal(b), h('b', {}, b.name)))));
  setTimeout(() => box.isConnected && box.querySelectorAll('.bmedal').forEach(m => sparkle(m)), 1000);
  return box;
}

/* ---------- هاوڕێی فێربوون: پەری یان کانی لە کتێبەکەوە ---------- */
export function friend(kind, seed = 0) {
  if (!store.settings().friend) return null;
  const pals = [book.people[0], book.people[4]], who = pals[seed % 2];
  return h('div', { class: 'friend' }, h('span', { class: 'face' }, image({ ...who.image, alt: who.name }, '', true)), h('p', {}, pick(ui[kind])));
}

/* ---------- ڕاپۆرت ---------- */
const stat = (n, of, label) => h('li', {}, h('b', {}, ar(n), of > 0 && h('small', {}, ` ${ui.of} ${ar(of)}`)), h('span', {}, label));
export async function reportView(p) {
  const L = book.lessons, files = await Promise.all(L.map(m => getJSON(m.file))), totalEx = files.reduce((n, f) => n + f.exercises.length, 0);
  const st = L.map(m => ({ m, l: lessonOf(p, m.id), all: files[m.id - 1].exercises.length }));
  const done = st.filter(x => complete(x.l)), going = st.filter(x => !complete(x.l) && (x.l.read || x.l.step > 0 || exDone(x.l) > 0));
  const weak = st.filter(x => missSum(x.l) >= 2), examWeak = [...new Set((p.exam?.wrong || []))];
  const X = examWeak.length ? await getJSON('content/exam.json') : null;
  const examLessons = X ? [...new Set(examWeak.map(no => X.questions.find(q => q.no === no)?.lesson).filter(Boolean))].map(id => L[id - 1]) : [];
  const practice = [...new Map([...weak.map(x => x.m), ...examLessons].sort((a, b) => a.id - b.id).map(m => [m.id, m])).values()];
  // چالاکی: ٧ ڕۆژی ڕابردوو
  const day = k => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - k); return d; };
  const week = Array.from({ length: 7 }, (_, k) => { const d = day(6 - k); return { name: ui.weekdays[d.getDay()], n: p.days[iso(d)] || 0 }; }), top = Math.max(1, ...week.map(d => d.n));
  const month = Array.from({ length: 28 }, (_, k) => p.days[iso(day(k))] || 0), active = month.filter(Boolean).length;
  const names = list => h('ul', { class: 'names' }, list.map(m => h('li', {}, `${ar(m.id)}. ${m.title}`)));
  const part = (title, ...k) => h('section', {}, h('h2', {}, title), ...k);
  const memo = Object.keys(p.mem).filter(k => k[0] === 's').length;
  return h('article', { class: 'report' },
    h('style', {}, '@media print{@page{size:A4 portrait;margin:12mm}html,body{font-size:11pt!important}}'),
    h('header', {}, h('img', { src: 'images/logo.webp', alt: book.publisher, width: 640, height: 211 }), h('div', {}, h('b', {}, p.name), h('p', {}, `${ui.profileLevel}: ${book.levels[p.level].title}`), h('p', {}, `${ui.date}: ${date(iso(new Date()))}`))),
    h('ul', { class: 'stats' }, stat(done.length, L.length, ui.repLessons), stat(st.reduce((n, x) => n + starCount(x.l), 0), L.length * 2, ui.stars), stat(st.reduce((n, x) => n + Math.min(exDone(x.l), x.all), 0), totalEx, ui.exercise),
      p.exam ? stat(p.exam.best, 20, ui.repExam) : h('li', {}, h('b', {}, '–'), h('span', {}, ui.repExam)), stat(memo, 0, ui.repMem)),
    part(ui.repSections, h('ul', { class: 'rbars' }, book.sections.map(s => { const x = st.filter(q => q.m.section === s.id), n = x.filter(q => complete(q.l)).length; return h('li', {}, h('span', {}, s.title), h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${n / x.length * 100}%` })), h('b', {}, `${ar(n)} ${ui.of} ${ar(x.length)}`)); }))),
    part(ui.repWeek, h('ol', { class: 'daybars' }, week.map(d => h('li', {}, h('b', {}, ar(d.n)), h('i', { style: `--h:${d.n / top}`, 'aria-hidden': 'true' }), h('span', {}, d.name)))), h('p', { class: 'help' }, ui.repMonth.replace('{d}', ar(active)).replace('{n}', ar(month.reduce((a, b) => a + b, 0))))),
    part(ui.repBadges, badgeList(p)),
    part(ui.repGoing, going.length ? names(going.map(x => x.m)) : h('p', {}, ui.repNoGoing)),
    part(ui.repPractice, practice.length ? names(practice) : h('p', {}, ui.repNoPractice), h('p', { class: 'help' }, ui.repPracticeNote)),
    part(ui.repDone, done.length ? names(done.map(x => x.m)) : h('p', {}, ui.repNoDone)),
    h('p', { class: 'help' }, `${book.title} · ${book.publisher}`));
}

/* ---------- پاشەکەوت و گەڕاندنەوە ---------- */
export async function saveBackup(msg) {
  const name = `bnamakani-islam${book.no ? '-' + book.no : ''}-${iso(new Date())}.json`, blob = new Blob([JSON.stringify(store.backup())], { type: 'application/json' });
  try { // iPhone و iPad: پەڕەی هاوبەشکردن (Save to Files)
    const file = new File([blob], name, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); store.backupSeen(); msg.textContent = ui.backupDone; return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000); store.backupSeen(); msg.textContent = ui.backupDone;
}
export function backupBox(after) {
  const msg = h('p', { class: 'help', role: 'status' });
  const file = h('input', { type: 'file', accept: '.json,application/json', class: 'sr', tabindex: -1, 'aria-label': ui.restore, onchange: async () => {
    const f = file.files[0]; file.value = ''; if (!f) return;
    let data = null;
    try { if (f.size < 5e6) data = store.readBackup(JSON.parse(await f.text())); } catch { /* فایلی نادروست */ }
    if (!data) { msg.textContent = ui.restoreBad; return; }
    const d = dialog(ui.restore, ui.close, h('p', {}, ui.restoreAsk), h('ul', { class: 'names' }, data.map(p => h('li', {}, p.name))), h('div', { class: 'acts' }, btn(ui.restoreYes, () => {
      const r = store.restore(data); d.close();
      after(!store.storageOk ? ui.storageError : r.skipped ? ui.restoreSome.replace('{n}', ar(r.skipped)) : ui.restoreDone);
    }, 'green'), btn(ui.cancel, () => d.close(), 'line')));
  } });
  return { msg, box: h('div', { class: 'holy' }, h('p', {}, ui.backupText), h('div', { class: 'acts' }, btn(ui.backup, () => saveBackup(msg), 'green'), btn(ui.restore, () => file.click(), 'line')), file, msg) };
}
