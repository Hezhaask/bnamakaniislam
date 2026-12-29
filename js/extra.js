// هاوبەشی هەر سێ کتێبەکە: پێداچوونەوەی ئەمڕۆ، پەڕەی چاپی ڕاهێنان، بیرخستنەوەی پاشەکەوت
import { h, ar, image, icon, btn, rich, plain } from './ui.js';
import * as store from './store.js';
import { renderExercise } from './exercises.js';
import { sparkle } from './sound.js';
import { saveBackup } from './report.js';

let book, ui, getJSON, page, link, go;
export const setupExtra = x => { ({ book, ui, getJSON, page, link, go } = x); };
const YOUTH = () => !!book.no && book.no > 1;
const CAP = () => YOUTH() ? 10 : 5;

/* ---------- پرسیاری تاقیکردنەوە وەک ڕاهێنان ---------- */
async function testOf(id) {
  if (id === 'exam') return getJSON('content/exam.json');
  return (await getJSON('content/tests.json')).tests.find(t => t.id === id);
}
const asExercise = q => q.type === 'truefalse' ? { id: 'q' + q.no, type: 'truefalse', prompt: ui.trueFalseAsk, items: [{ text: q.text, answer: q.answer }] }
  : q.type === 'fill' ? { id: 'q' + q.no, type: 'fill', prompt: ui.fillAsk, text: q.text, answers: [q.answer], bank: q.options, ar: q.ar }
  : { id: 'q' + q.no, type: q.type, prompt: q.text, options: q.options, answer: q.answer, ar: q.ar, area: q.type === 'write' };
async function resolve(key) { // کلیل → پرسیار و شوێنەکەی
  const t = key.match(/^t-(\w+)-(\d+)$/);
  if (t) { const X = await testOf(t[1]), q = X?.questions.find(x => x.no === +t[2]); return q && q.type !== 'write' ? { key, ex: asExercise(q), arabic: [], title: X.title, hash: q.lesson ? `lesson-${q.lesson}` : null } : null; }
  const [id, qid] = key.split('-'), m = book.lessons.find(x => x.id === +id); if (!m) return null;
  const L = await getJSON(m.file), ex = L.exercises.find(e => e.id === qid);
  return ex && ex.type !== 'write' ? { key, ex, arabic: L.arabic || [], title: m.title, hash: `lesson-${m.id}` } : null;
}

/* ---------- پێداچوونەوەی ئەمڕۆ ---------- */
export function reviewCard() {
  const n = Math.min(store.reviewDue().length, CAP());
  return n ? link('review', { class: 'revcard' }, icon('clock'), h('span', {}, h('b', {}, ui.reviewToday), h('small', {}, ui.reviewCount.replace('{n}', ar(n)))), icon('left')) : null;
}
export async function reviewPage() {
  const due = store.reviewDue(), list = [];
  for (const k of due) { if (list.length >= CAP()) break; const r = await resolve(k); if (r) list.push(r); else store.reviewDrop(k); }
  if (!list.length) { const nx = store.reviewNext(); return page('', ui.reviewToday, null, h('div', { class: 'holy' }, h('p', {}, ui.reviewNone), h('p', {}, ui.reviewHow), nx && h('p', {}, h('b', {}, `${ui.reviewNext} `), ar(nx.split('-').reverse().map(Number).join('/')))), h('div', { class: 'acts' }, link('home', { class: 'btn green' }, icon('house'), h('span', {}, ui.home)))); }
  const box = h('div', { class: 'review stage' }); let i = 0, clean = 0;
  function show(focus) {
    const r = list[i]; let miss = false, fin = false;
    const next = btn(i === list.length - 1 ? ui.finish : ui.next, () => { i++; if (i < list.length) show(true); else end(); }, 'green', 'left', true); next.disabled = true;
    box.replaceChildren(h('p', { class: 'help' }, `${ui.question} ${ar(i + 1)} ${ui.of} ${ar(list.length)} · ${r.title}`), h('div', { class: 'track', 'aria-hidden': 'true' }, list.map((_, k) => h('i', { class: k < i ? 'was' : k === i ? 'now' : '' }))),
      h('h2', { tabindex: -1, class: 'eq' }, rich(r.ex.prompt, r.arabic)),
      renderExercise(r.ex, { ui, arabic: r.arabic, isDone: false, saveText() {}, miss: () => { if (!fin) { miss = true; store.reviewMiss(r.key); } }, done: () => { if (fin) return; fin = true; if (!miss) { clean++; store.reviewOk(r.key); } store.countDay(store.today()); next.disabled = false; next.classList.add('pulse'); } }),
      h('div', { class: 'enav' }, r.hash && link(r.hash, { class: 'btn line' }, icon('book'), h('span', {}, ui.openLesson)), next));
    scrollTo(0, 0); if (focus) box.querySelector('h2').focus({ preventScroll: true });
  }
  function end() {
    const more = store.reviewDue().length;
    box.replaceChildren(h('section', { class: 'end' }, h('div', { class: 'estars', 'aria-hidden': 'true' }, icon('star', 'on')), h('h2', { tabindex: -1 }, ui.reviewDone), h('p', {}, ui.reviewScore.replace('{n}', ar(clean)).replace('{m}', ar(list.length))), h('p', {}, ui.reviewHow),
      h('div', { class: 'acts' }, more > 0 && btn(ui.reviewMore, () => go('review'), 'line'), link('home', { class: 'btn green' }, icon('house'), h('span', {}, ui.home)))));
    sparkle(box.querySelector('.estars .on'), 150); scrollTo(0, 0); box.querySelector('h2').focus({ preventScroll: true });
  }
  show();
  return page('revpage', ui.reviewToday, null, box);
}

/* ---------- پەڕەی چاپی A4: ڕاهێنانی وانە یان تاقیکردنەوە، بێ وەڵام ---------- */
const lines = n => Array.from({ length: n }, () => h('i', { class: 'pline' }));
const box1 = () => h('i', { class: 'pbox' });
const PRINT = {
  truefalse: e => h('ol', { class: 'plines' }, e.items.map((x, i) => h('li', {}, h('span', {}, `${ar(i + 1)}. `, rich(x.text)), h('span', { class: 'ptf' }, box1(), e.labels ? e.labels[0] : '✓', box1(), e.labels ? e.labels[1] : '✗')))),
  choice: (e, a) => h('ul', { class: 'popts' }, e.options.map(o => h('li', {}, box1(), h('span', e.ar ? { class: 'ar', lang: 'ar' } : {}, e.ar ? o : rich(o, a))))),
  pick: (e, a) => PRINT.choice(e, a),
  fill: e => [h('p', { class: e.ar ? 'ar pfill' : 'pfill', lang: e.ar ? 'ar' : null }, e.text.split(/\{\d\}/).flatMap((t, i) => i ? [h('i', { class: 'pgap' }), t] : [t])), h('p', { class: 'pbank' }, `${ui.wordBank} `, e.bank.map((w, i) => [i > 0 && ' – ', h('span', e.ar ? { class: 'ar', lang: 'ar' } : {}, w)]))],
  match: (e, a) => h('div', { class: 'pmatch' }, h('ul', {}, e.pairs.map(p => h('li', {}, p.image ? image(p.image, '', true) : h('b', {}, rich(p.left, a)), h('i', { class: 'pdot' })))), h('ul', {}, e.words.map(w => h('li', {}, h('i', { class: 'pdot' }), h('b', {}, rich(w, a)))))),
  order: e => h('ul', { class: e.items[0].image ? 'porder' : 'popts' }, e.items.map(x => h('li', {}, box1(), x.image && image(x.image, '', true), x.text && h('span', e.ar ? { class: 'ar', lang: 'ar' } : {}, x.text)))),
  color: e => h('div', { class: 'pcolor' }, e.images.map(i => image(i, '', true))),
  write: e => h('div', {}, lines(e.area ? 4 : Math.max(e.lines || 1, 2)))
};
export async function sheetPage(id) {
  let title, list, arabic = [];
  if (/^\d+$/.test(id)) { const m = book.lessons.find(x => x.id === +id); if (!m) return null; const L = await getJSON(m.file); title = `${ui.lesson} ${ar(m.id)}: ${m.title}`; list = L.exercises; arabic = L.arabic || []; }
  else { const X = await testOf(id); if (!X) return null; title = X.title; list = X.questions.map(asExercise); }
  return page('sheetpage', ui.sheetTitle, null, h('div', { class: 'acts noprint' }, btn(ui.printA4, () => print(), 'amber')),
    h('style', {}, '@media print{@page{size:A4 portrait;margin:14mm 13mm}html,body{font-size:12pt!important}}'),
    h('article', { class: 'sheet' }, h('header', {}, h('img', { src: 'images/logo.webp', alt: book.publisher, width: 640, height: 211 }), h('div', {}, h('b', {}, title), h('p', {}, book.title))),
      h('p', { class: 'pwho' }, h('span', {}, `${ui.sheetName} `, h('i', { class: 'pgap wide' })), h('span', {}, `${ui.date}: `, h('i', { class: 'pgap' }))),
      list.map((e, i) => h('section', {}, h('h2', {}, `${ar(i + 1)}. `, rich(e.prompt, arabic)), e.type === 'order' && h('p', { class: 'phelp' }, ui.sheetOrder), e.type === 'match' && h('p', { class: 'phelp' }, ui.sheetMatch), PRINT[e.type]?.(e, arabic)))));
}
export const sheetList = () => h('details', { class: 'inst sheets' }, h('summary', {}, ui.sheetTitle), h('p', { class: 'help' }, ui.sheetText), h('ul', { class: 'names' }, book.lessons.map(m => h('li', {}, link(`sheet-${m.id}`, { class: 'nl' }, `${ar(m.id)}. ${m.title}`)))));

/* ---------- بیرخستنەوەی پاشەکەوت: دوای هەر پێنج وانەی تەواوکراو ---------- */
export function backupNudge(all) {
  if (!store.backupDue(all)) return null;
  const msg = h('p', { class: 'help', role: 'status' }), box = h('aside', { class: 'nudgebox noprint' }, h('p', {}, h('b', {}, ui.nudgeTitle), ' ', all ? ui.nudgeParents : ui.nudgeText),
    h('div', { class: 'acts' }, btn(ui.nudgeYes, () => saveBackup(msg), 'green'), btn(ui.later, () => { store.backupSeen(); box.remove(); }, 'line')), msg);
  return box;
}
