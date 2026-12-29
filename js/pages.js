// پەڕەکانی تر: خشتەی ئەستێرە، ئەزبەرکردن، تاقیکردنەوە، بڕوانامە، دایک و باوک
import { h, ar, say, image, icon, btn, rich, plain, dialog } from './ui.js';
import * as store from './store.js';
import { sparkle } from './sound.js';
import { sheetList, backupNudge } from './extra.js';
import { earned, newBadges, friend, reportView, backupBox } from './report.js';

let book, ui, header, link, go, route, getJSON, BLOCK;
export const setup = x => { ({ book, ui, header, link, go, route, getJSON, BLOCK } = x); };
const cache = {};
const load = async n => cache[n] ||= await getJSON(`content/${n}.json`);
const page = (cls, title, sub, ...body) => [header(), h('main', { id: 'main', class: cls }, h('div', { class: 'wrap body' }, h('h1', { tabindex: -1 }, title), sub && h('p', { class: 'help' }, sub), ...body))];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const showDate = s => { const [y, m, d] = s.split('-'); return ar(`${+d}/${+m}/${y}`); };

/* ---------- خشتەی ئەستێرەی هەفتانە ---------- */
const saturday = shift => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 1) % 7 + shift * 7); return d; };
async function stars() {
  const T = await load('stars'), today = (new Date().getDay() + 1) % 7; let shift = 0, day = today;
  const box = h('div', { class: 'week' });
  const paint = focus => {
    const key = iso(saturday(shift)), W = store.week(key), n = () => Object.keys(W).filter(k => k !== 'seen').length;
    const total = h('b', {}, ar(n()));
    const toggle = (t, d) => { const k = `${t}-${d}`; if (W[k]) delete W[k]; else W[k] = true; store.save(); paint(`[data-k="${k}"]`); if (W[k]) sparkle(box.querySelector(`[data-k="${k}"]`)); };
    const cell = (t, d, big) => h('button', { type: 'button', class: big ? 'scell big' : 'scell', 'data-k': big ? `${t}-${d}` : null, 'aria-pressed': !!W[`${t}-${d}`], 'aria-label': `${T.tasks[t]}، ${T.days[d]}`, onclick: () => toggle(t, d) }, icon('star'));
    box.replaceChildren(
      h('p', { class: 'phead' }, h('b', {}, store.profile().name), h('span', {}, `${ui.weekOf} ${showDate(key)}`)),
      h('div', { class: 'wnav' }, btn(ui.prevWeek, () => { shift--; paint(); }, 'line', 'right'), h('p', {}, h('b', {}, shift ? `${ui.weekOf} ${showDate(key)}` : ui.thisWeek), h('span', { class: 'cnt' }, icon('star', 'on'), total)), btn(ui.nextWeek, () => { shift++; paint(); }, 'line', 'left', true)),
      h('div', { class: 'days', role: 'group' }, T.days.map((x, d) => h('button', { type: 'button', class: 'choice', 'data-d': d, 'aria-pressed': d === day, onclick: () => { day = d; paint(`[data-d="${d}"]`); } }, x))),
      h('ul', { class: 'tasks' }, T.tasks.map((x, t) => h('li', {}, h('span', {}, x), cell(t, day, true)))),
      h('h2', {}, ui.allWeek),
      h('div', { class: 'scroll' }, h('table', { class: 'grid' }, h('thead', {}, h('tr', {}, h('th', {}), T.days.map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, T.tasks.map((x, t) => h('tr', {}, h('th', { scope: 'row' }, x), T.days.map((_, d) => h('td', { 'aria-label': W[`${t}-${d}`] ? '★' : null }, icon('star', W[`${t}-${d}`] ? 'on' : '')))))))),
      h('button', { type: 'button', class: 'btn line seen', 'aria-pressed': !!W.seen, onclick: () => { if (W.seen) delete W.seen; else W.seen = true; store.save(); paint('.seen'); } }, icon('check'), h('span', {}, ui.motherSaw)));
    const nav = box.querySelectorAll('.wnav button'); nav[0].disabled = shift <= -11; nav[1].disabled = shift >= 0;
    if (focus) box.querySelector(focus)?.focus({ preventScroll: true });
  };
  paint();
  return page('starpage', T.title, T.intro, box, h('style', {}, '@media print{html,body{font-size:13pt!important}}'), h('div', { class: 'acts' }, btn(ui.printA4, () => print(), 'line')));
}

/* ---------- ئەزبەرکردن ---------- */
async function memorize() {
  const M = await load('memorize'), p = store.profile();
  const tick = (k, label) => h('button', { type: 'button', class: 'btn line tick', 'aria-pressed': !!p.mem[k], 'aria-label': `${label}: ${ui.memorized}`, onclick: e => {
    if (p.mem[k]) delete p.mem[k]; else p.mem[k] = true; store.save(); e.currentTarget.setAttribute('aria-pressed', !!p.mem[k]);
    document.querySelectorAll(`[data-m="${k}"]`).forEach(x => { if (x !== e.currentTarget) x.setAttribute('aria-pressed', !!p.mem[k]); });
  }, 'data-m': k }, icon('check'), h('span', {}, ui.memorized));
  const short = s => s.replace(/^(سورەتی|سورة) /, '');
  return page('', M.title, M.intro,
    h('div', { class: 'blocks' }, M.suras.map(s => { const k = M.list.indexOf(short(s.name)); return h('article', { class: 'holy' }, h('h2', {}, s.name), h('p', { class: 'quran', lang: 'ar' }, s.text), tick(`s${k}`, s.name)); })),
    h('h2', {}, M.zikrTitle), h('ul', { class: 'zikr' }, M.zikr.map((z, i) => h('li', {}, h('div', {}, h('b', {}, z.when), h('p', { class: 'quran', lang: 'ar' }, z.text), tick(z.key || `z${i}`, z.when))))),
    h('h2', {}, M.listTitle), h('div', { class: 'surat' }, M.list.map((n, i) => h('button', { type: 'button', class: 'choice ar', 'data-m': `s${i}`, 'aria-pressed': !!p.mem[`s${i}`], onclick: () => { const k = `s${i}`; if (p.mem[k]) delete p.mem[k]; else p.mem[k] = true; store.save(); document.querySelectorAll(`[data-m="${k}"]`).forEach(x => x.setAttribute('aria-pressed', !!p.mem[k])); } }, n))),
    h('p', { class: 'help' }, M.note));
}

/* ---------- تاقیکردنەوە ---------- */
let run = null; // وەڵامەکان تا کۆتایی تاقیکردنەوەکە لە بیرگەدا دەمێننەوە
const gradeOf = (X, n) => X.grades.find(g => n >= g.min);
const qText = q => { const a = q.text.split('{0}'); return a.length > 1 ? [rich(a[0]), h('span', { class: 'gap' }, '\u00a0'), a[1]] : [q.text]; };
async function exam() {
  const X = await load('exam'), p = store.profile(), Q = X.questions;
  if (run?.id !== p.id) run = null;
  const box = h('div', { class: 'exam' });
  const done = book.lessons.filter(m => store.peek(m.id).read).length;
  function intro() {
    box.replaceChildren(h('div', { class: 'holy' }, h('p', {}, ui.examIntro), h('p', {}, ui.examRead), h('p', {}, `${ui.examLessons} ${ar(done)} ${ui.of} ${ar(book.lessons.length)}`), p.exam && h('p', {}, h('b', {}, ui.examBest), ` ${ar(p.exam.best)} ${ui.of} ${ar(20)} · ${gradeOf(X, p.exam.best).label}`)),
      h('div', { class: 'acts' }, btn(p.exam ? ui.examAgain : ui.examStart, () => { run = { id: p.id, i: 0, a: Array(Q.length).fill(null) }; ask(true); }, 'amber big', 'left', true), p.exam?.best >= X.certificateMin && link('certificate', { class: 'btn green' }, icon('star'), h('span', {}, ui.seeCert))));
  }
  function ask(focus) {
    const i = run.i, q = Q[i], part = [...X.parts].reverse().find(x => q.no >= x.from), opts = q.type === 'truefalse' ? [[true, ui.true, 'check'], [false, ui.false, 'cross']] : q.options.map(o => [o, o]);
    const next = btn(i === Q.length - 1 ? ui.finish : ui.next, () => { if (i === Q.length - 1) finish(); else { run.i++; ask(true); } }, 'green', 'left', true); next.disabled = run.a[i] === null;
    const prev = btn(ui.prev, () => { run.i--; ask(true); }, 'line', 'right'); prev.disabled = i === 0;
    box.replaceChildren(h('p', { class: 'help' }, `${ui.question} ${ar(i + 1)} ${ui.of} ${ar(Q.length)} · ${part.title}`), h('div', { class: 'track', 'aria-hidden': 'true' }, Q.map((_, k) => h('i', { class: k < i ? 'was' : k === i ? 'now' : '' }))),
      h('h2', { tabindex: -1, class: 'eq' + (q.text.includes('﴿') ? ' quran' : '') }, qText(q)),
      h('div', { class: 'opts' }, opts.map(([v, t, ic]) => h('button', { type: 'button', class: 'pick', 'aria-pressed': run.a[i] === v, onclick: e => { run.a[i] = v; box.querySelectorAll('.pick').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); next.disabled = false; } }, ic && icon(ic), h('span', q.ar || /^[ء-ي\s]+$/.test(t) && /[يةكأإ]|الله/.test(t) ? { class: 'ar', lang: 'ar' } : {}, t)))),
      h('div', { class: 'enav' }, prev, next));
    scrollTo(0, 0); if (focus) box.querySelector('h2').focus({ preventScroll: true });
  }
  function finish() {
    const wrong = Q.filter((q, k) => run.a[k] !== q.answer), n = Q.length - wrong.length, g = gradeOf(X, n);
    const had = earned(p); store.setExam(n, iso(new Date()), wrong.map(q => q.no)); wrong.forEach(q => store.reviewMiss(`t-exam-${q.no}`)); run = null;
    box.replaceChildren(h('section', { class: 'end' }, h('div', { class: 'estars', 'aria-hidden': 'true' }, icon('star', 'on')), h('h2', { tabindex: -1 }, g.label), h('p', { class: 'big' }, `${ui.score} ${ar(n)} ${ui.of} ${ar(Q.length)}`), n < X.certificateMin && h('p', {}, ui.certNeed), friend(n >= X.certificateMin ? 'cheerExam' : 'cheerRetry', n), newBadges(p, had),
      h('div', { class: 'acts' }, n >= X.certificateMin && link('certificate', { class: 'btn amber' }, icon('star'), h('span', {}, ui.seeCert)), btn(ui.examAgain, intro, 'line'))),
      wrong.length > 0 && h('section', {}, h('h2', {}, ui.review), h('ul', { class: 'wrongs' }, wrong.map(q => h('li', {}, h('p', {}, `${ar(q.no)}. `, qText(q)), link(`lesson-${q.lesson}`, { class: 'btn line' }, `${ui.openLesson}: ${book.lessons[q.lesson - 1].title}`))))) || '');
    sparkle(box.querySelector('.estars .on'), 150); scrollTo(0, 0); box.querySelector('h2').focus({ preventScroll: true }); say(`${g.label}. ${ar(n)} ${ui.of} ${ar(Q.length)}`);
  }
  if (run) ask(); else intro();
  return page('', X.title, null, box);
}

/* ---------- بڕوانامە ---------- */
async function certificate() {
  const X = await load('exam'), C = X.certificate, p = store.profile(), n = p.exam?.best || 0;
  if (n < X.certificateMin) return page('', C.title, null, h('p', {}, p.exam ? ui.certNeed : ui.noExam), link('exam', { class: 'btn amber' }, X.title));
  const name = h('strong', {}, p.name), year = h('b', {}, p.year || '\u00a0');
  const field = (id, label, v, on, max) => { const i = h('input', { type: 'text', id, maxlength: max, autocomplete: 'off', oninput: () => on(i.value) }); i.value = v; return h('label', { for: id }, label, i); };
  return page('certpage', C.title, null,
    h('div', { class: 'certform' }, field('cname', ui.certName, p.name, v => { name.textContent = v.trim() || '\u00a0'; }, 60), field('cyear', ui.certYear, p.year || '', v => { p.year = v.trim(); store.save(); year.textContent = p.year || '\u00a0'; }, 20), h('button', { type: 'button', class: 'btn amber', onclick: () => print() }, h('span', {}, ui.print))),
    h('section', { class: 'cert' }, h('img', { src: 'images/logo.webp', alt: '', width: 640, height: 211 }), h('p', {}, C.publisher), h('h2', {}, C.title), h('p', {}, C.line1), name, h('p', {}, C.line2), h('h3', {}, C.book),
      h('p', { class: 'crow' }, h('span', {}, `${C.grade}: `, h('b', {}, `${gradeOf(X, n).label} (${ar(n)} ${ui.of} ${ar(20)})`)), h('span', {}, `${C.year}: `, year)),
      h('div', { class: 'sign' }, h('span', {}, C.teacher), h('span', {}, C.manager))));
}

/* ---------- دایک و باوک ---------- */
let open = false, reportId = null, note = '';
addEventListener('hashchange', () => { if (!/^#(parents|growing-up|report|sheet-\w+)$/.test(location.hash)) open = false; });
function gate(then) {
  let a, b; const q = h('b', { class: 'sum', dir: 'ltr' }), err = h('p', { class: 'err', role: 'alert' }), x = h('input', { type: 'text', inputmode: 'numeric', id: 'gate', maxlength: 4, autocomplete: 'off', 'aria-label': ui.gateText });
  const fresh = () => { a = 6 + Math.floor(Math.random() * 4); b = 12 + Math.floor(Math.random() * 7); q.textContent = `${ar(a)} × ${ar(b)} = ؟`; x.value = ''; };
  fresh();
  return page('', ui.gateTitle, null, h('form', { class: 'gate', novalidate: true, onsubmit: e => {
    e.preventDefault(); const v = x.value.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).trim();
    if (v === String(a * b)) { open = true; then(); } else { fresh(); err.textContent = ui.gateWrong; x.focus(); }
  } }, h('p', {}, ui.gateText), q, x, err, h('button', { type: 'submit', class: 'btn green' }, ui.gateOpen)));
}
function confirmBox(text, yes) {
  const d = dialog(ui.parents, ui.close, h('p', {}, text), h('div', { class: 'acts' }, btn(ui.yesDelete, () => { yes(); d.close(); route(); }, 'amber'), btn(ui.cancel, () => d.close(), 'line')));
}
async function parents() {
  if (!open) return gate(() => route());
  const F = await load('parents');
  const written = async p => {
    const out = [];
    for (const m of book.lessons) { const t = p.lessons[m.id]?.text; if (!t || !Object.keys(t).length) continue; const L = await getJSON(m.file); for (const e of L.exercises) if (t[e.id]?.some(Boolean)) out.push(h('li', {}, h('small', {}, m.title), h('b', {}, plain(e.prompt)), h('p', {}, t[e.id].filter(Boolean).join('، ')))); }
    dialog(`${ui.writing}: ${p.name}`, ui.close, out.length ? h('ul', { class: 'wrongs' }, out) : h('p', {}, ui.noWriting));
  };
  const keep = backupBox(text => { note = text; route(); }); keep.msg.textContent = note; if (note) setTimeout(() => keep.msg.scrollIntoView({ block: 'center' }), 50); note = '';
  return page('', F.title, F.intro, backupNudge(true),
    h('ol', { class: 'points' }, F.tips.map((x, i) => { const [a, ...r] = x.split(':'); return h('li', {}, h('b', { 'aria-hidden': 'true' }, ar(i + 1)), h('span', {}, h('strong', {}, a + ':'), r.join(':'))); })),
    h('h2', {}, F.howTitle), h('p', {}, F.how),
    F.showGrowingUp && link('growing-up', { class: 'btn green' }, h('span', {}, F.growingUpTitle), icon('left')),
    h('h2', {}, ui.childProgress), store.profiles().length ? h('ul', { class: 'kids' }, store.profiles().map(p => {
      const ls = Object.values(p.lessons), st = ls.reduce((n, l) => n + ['small', 'big'].filter(k => l.done['star-' + k]).length, 0);
      return h('li', {}, h('div', {}, h('b', {}, p.name), h('small', {}, book.levels[p.level].title), h('p', {}, `${ar(ls.filter(l => l.read && (l.done['star-small'] || l.done['star-big'])).length)} ${ui.of} ${ar(29)} ${ui.lessons} · ${ar(st)} ${ui.stars}${p.exam ? ` · ${ui.exam}: ${ar(p.exam.best)} ${ui.of} ${ar(20)}` : ''}`)),
        h('div', { class: 'acts' }, btn(ui.report, () => { reportId = p.id; go('report'); }, 'green'), btn(ui.writing, () => written(p), 'line'), btn(ui.reset, () => confirmBox(ui.resetAsk.replace('{n}', p.name), () => store.resetProfile(p.id)), 'line'), btn(ui.remove, () => confirmBox(ui.removeAsk.replace('{n}', p.name), () => store.removeProfile(p.id)), 'line')));
    })) : h('p', {}, ui.noProfiles),
    h('h2', {}, ui.printing), sheetList(), h('div', { class: 'acts' }, link('sheet-exam', { class: 'btn line' }, icon('pencil'), h('span', {}, book.examTitle)), link('stars', { class: 'btn line' }, icon('star'), h('span', {}, book.starsTitle))),
    h('h2', {}, ui.backupTitle), keep.box,
    h('h2', {}, ui.otherBooks), h('ul', { class: 'list' }, book.series2.map(x => h('li', {}, h('a', { class: 'lesson', href: x.href }, h('span', { class: 'num', style: 'background:#14532D' }, ar(x.no)), h('span', { class: 'lt' }, h('b', {}, x.title), h('small', {}, x.ages)))))), h('div', { class: 'acts' }, h('a', { class: 'btn line', href: 'books/' }, icon('book'), h('span', {}, ui.allBooks))),
    h('p', { class: 'help' }, ui.privacy), btn(ui.lock, () => { open = false; go('home'); }, 'line'));
}
async function growingUp() {
  const F = await load('parents');
  if (!F.showGrowingUp) return parents();
  if (!open) return gate(() => route());
  const G = await getJSON(F.growingUpFile);
  const out = page('', G.title, null, h('div', { class: 'holy' }, h('p', {}, G.forParents)), h('div', { class: 'blocks grow' }, BLOCK.image(G.image), G.sections.map(s => h('section', { class: 'blocks' }, h('h2', {}, s.title), s.blocks.map(b => BLOCK[b.type](b, []))))));
  return out;
}
async function report() {
  if (!open) return gate(() => route());
  const p = store.profiles().find(x => x.id === reportId) || store.profile();
  if (!p) return parents();
  return page('reppage', ui.reportTitle, ui.reportText, h('div', { class: 'acts noprint' }, btn(ui.printPdf, () => print(), 'amber'), link('parents', { class: 'btn line' }, ui.parents)), await reportView(p));
}
export const PAGES = { report, stars, memorize, exam, certificate, parents, 'growing-up': growingUp };
