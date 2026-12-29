// ئەپی کتێبی دووەم و سێیەم: ناوەڕۆکیان لە book2/content و book3/content ـدایە، کۆدەکە هاوبەشە.
import { h, ar, say, image, icon, btn, iconBtn, rich, plain, dialog } from './ui.js';
import * as store from './store.js';
import { renderExercise } from './exercises.js';
import { apply, openSettings, fullButton, watchFull, fit, shrink, readBar, paintBar, focusExit } from './settings.js';
import { sparkle } from './sound.js';
import { setupReport, backupBox } from './report.js';
import { norm, words as split, buildIndex, find as lookup, excerpt } from './search.js';
import { setupExtra, reviewCard, reviewPage, sheetPage, sheetList, backupNudge } from './extra.js';

const app = document.getElementById('app');
let book, ui, T, query = '', view = 0, keys = null;
const cache = new Map();
const getJSON = async u => { if (!cache.has(u)) { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); cache.set(u, await r.json()); } return cache.get(u); };
const go = hash => { if (location.hash.slice(1) === hash) route(); else location.hash = hash; };
const link = (hash, props, ...k) => h('a', { href: '#' + hash, ...props }, ...k);
const secOf = m => book.sections[m.section - 1];
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const showDate = s => { const [y, m, d] = s.split('-'); return ar(`${+d}/${+m}/${y}`); };
const bar = (v, max, label) => h('div', { class: 'bar', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': v }, h('i', { style: `width:${v / max * 100}%` }));
// وەڵامی عەرەبیی ڕووت بە فۆنتی Amiri
const isAr = t => /^[ء-ي\u064B-\u0652\s«»،.…؟:()]+$/.test(t) && /[يةكأإآىذضظ]|ال/.test(t);
const answerText = t => h('span', isAr(t) ? { class: 'ar', lang: 'ar' } : {}, t);

/* ---------- پێشکەوتن ---------- */
const stateOf = id => { const l = store.peek(id); return l.read && l.done.star ? 2 : l.read || l.step > 0 || Object.keys(l.done).length ? 1 : 0; };
const doneIn = ls => ls.filter(m => stateOf(m.id) === 2).length;
const nextUp = () => {
  const cur = book.lessons.find(m => m.id === store.profile()?.last);
  if (cur && stateOf(cur.id) !== 2) return cur;
  const after = cur ? [...book.lessons.filter(m => m.id > cur.id), ...book.lessons.filter(m => m.id < cur.id)] : book.lessons;
  return after.find(m => stateOf(m.id) !== 2) || null;
};
const grade = (n, of) => T.grades.find(g => n / of * 100 >= g.min).label;

/* ---------- سەرپەڕە و ناو ---------- */
function header(isHome) {
  return h('header', { class: 'top' }, h('div', { class: 'wrap' },
    h('img', { class: 'logo', src: 'images/logo.webp', width: 640, height: 211, alt: book.publisher }),
    h('div', { class: 'tools' }, isHome !== true && link('home', { class: 'ibtn', 'aria-label': ui.home, title: ui.home }, icon('house')),
      fullButton(ui), iconBtn(ui.settingsTitle, 'gear', () => openSettings(ui, () => profileDialog())))));
}
const page = (cls, title, sub, ...body) => [header(), h('main', { id: 'main', class: cls }, h('div', { class: 'wrap body' }, h('h1', { tabindex: -1 }, title), sub && h('p', { class: 'help' }, sub), ...body))];
function profileDialog(then) {
  const list = store.profiles(), cur = store.profile(), finish = () => { d.close(); then ? then() : route(); };
  const err = h('p', { class: 'err', role: 'alert', id: 'perr' }), name = h('input', { type: 'text', id: 'pname', maxlength: store.MAX_NAME, autocomplete: 'off', 'aria-describedby': 'perr' });
  const form = h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); const bad = store.addProfile(name.value, 'big'); if (bad) { err.textContent = ui[bad]; name.focus(); return; } finish(); } },
    h('label', { for: 'pname' }, list.length ? ui.profileNew : ui.profileName), name, err, h('button', { type: 'submit', class: 'btn amber' }, list.length ? ui.profileAdd : ui.start), h('p', { class: 'help' }, store.storageOk ? ui.profileNote : ui.storageError));
  const d = dialog(ui.profileTitle, ui.close, list.length > 0 && h('ul', { class: 'plist' }, list.map(p => h('li', {}, h('button', { type: 'button', class: 'choice', 'aria-pressed': p === cur, onclick: () => { store.select(p.id); finish(); } }, h('b', {}, p.name))))), list.length ? h('details', {}, h('summary', {}, ui.profileNew), form) : form);
  if (!list.length) name.focus();
}

/* ---------- پەڕەی سەرەکی ---------- */
const STATE = ['notYet', 'going', 'doneWord'];
function lessonItem(m, withSection) {
  const st = stateOf(m.id);
  return h('li', {}, link(`lesson-${m.id}`, { class: 'lesson' }, h('span', { class: 'num s' + m.section }, ar(m.number)), h('span', { class: 'lt' }, h('b', {}, m.title), withSection && h('small', {}, secOf(m).title)),
    h('span', { class: 'state', role: 'img', 'aria-label': ui[STATE[st]], title: ui[STATE[st]] }, st === 2 ? icon('check', 'ok') : st === 1 ? icon('clock') : '')));
}
function home() {
  const p = store.profile(), n = doneIn(book.lessons), up = nextUp();
  const begin = () => go(`lesson-${(nextUp() || book.lessons[0]).id}`);
  const results = h('div', { class: 'results' }), rest = h('div', {});
  const search = h('input', { type: 'search', id: 'q', placeholder: ui.search, 'aria-label': ui.search, autocomplete: 'off', onfocus: () => buildIndex(book, getJSON).catch(() => { /* لە کاتی گەڕاندا دووبارە هەوڵ دەدرێتەوە */ }), oninput: e => { query = e.target.value; clearTimeout(wait); wait = setTimeout(find, 160); } }); search.value = query; let wait, turn = 0;
  async function find(more) {
    const ws = split(query), me = ++turn; rest.hidden = ws.length > 0;
    if (!ws.length) { results.replaceChildren(); return; }
    const hit = book.lessons.filter(m => { const x = norm([m.title, secOf(m).title].join(' ')); return ws.every(w => x.includes(w)); });
    const top = () => hit.length > 0 && [h('h2', {}, ui.lessonWord), h('ul', { class: 'list' }, hit.map(m => lessonItem(m, true)))];
    if (ws.every(w => w.length < 2)) { results.replaceChildren(...[top()].flat().filter(Boolean)); return; }
    if (!results.children.length) results.replaceChildren(h('p', { class: 'help' }, ui.searching));
    let R; try { R = lookup(await buildIndex(book, getJSON), ws); } catch { if (me === turn) results.replaceChildren(h('p', {}, ui.loadError)); return; }
    if (me !== turn) return;
    const max = more === true ? R.text.length : 15, n = hit.length + R.text.length + R.glossary.length;
    results.replaceChildren(...[top(),
      R.glossary.length > 0 && [h('h2', {}, ui.glossary), h('dl', { class: 'gloss' }, R.glossary.slice(0, 6).map(([a, b, c]) => h('div', {}, h('dt', {}, h('b', {}, a), h('span', { class: 'ar', lang: 'ar' }, b)), h('dd', {}, rich(c)))))],
      R.text.length > 0 && [h('h2', {}, `${ui.inText} (${ar(R.text.length)})`), h('ul', { class: 'hits' }, R.text.slice(0, max).map(r => h('li', {}, link(`lesson-${r.m.id}@${r.step}`, { class: 'hit' }, h('small', {}, `${ui.lesson} ${ar(r.m.id)}: ${r.m.title}`), h('b', {}, r.title), excerpt(r.text || r.title, ws)))))],
      R.text.length > max && h('div', { class: 'acts' }, btn(ui.showAll, () => find(true), 'line')), !n && h('p', {}, ui.noResult)].flat().filter(Boolean));
    say(n ? `${ar(n)} ${ui.results}` : ui.noResult);
  }
  rest.append(h('h2', {}, ui.sections),
    h('div', { class: 'secs' }, book.sections.map(s => { const ls = book.lessons.filter(m => m.section === s.id), d = doneIn(ls); return link(`section-${s.id}`, { class: 'sec s' + s.id }, h('span', { class: 'medal' }, icon(s.icon)), h('span', { class: 'sect' }, h('small', {}, s.label), h('b', {}, s.title), h('span', {}, `${ar(d)} ${ui.of} ${ar(ls.length)} ${ui.lessons}`), bar(d, ls.length, s.title))); })),
    h('h2', {}, ui.more),
    h('div', { class: 'tiles' }, [['tests', 'pencil', ui.tests, ui.testsShort], ['glossary', 'search', ui.glossary, ui.glossaryShort], ['intro', 'book', ui.intro, ui.introShort], ['progress', 'list', ui.progressTitle, ui.progressShort]].map(([to, ic, a, b]) => link(to, { class: 'tile' }, icon(ic), h('span', {}, h('b', {}, a), h('small', {}, b))))),
    h('h2', {}, ui.otherBooks), h('ul', { class: 'list' }, ui.series.filter(x => x.no !== book.no).map(x => h('li', {}, h('a', { class: 'lesson', href: x.href }, h('span', { class: 'num s1' }, ar(x.no)), h('span', { class: 'lt' }, h('b', {}, x.title), h('small', {}, x.ages)))))), h('div', { class: 'acts' }, h('a', { class: 'btn line', href: '../books/' }, icon('book'), h('span', {}, ui.allBooks))),
    h('footer', { class: 'foot' }, h('b', {}, book.publisher), h('p', {}, book.preparedBy), h('p', {}, book.series), book.quranNote && h('p', {}, book.quranNote)));
  find();
  return [header(true), h('main', { id: 'main' },
    h('section', { class: 'hero yhero' }, h('div', { class: 'wrap' }, h('div', { class: 'ycover' }, image(book.cover, '', true)),
      h('div', { class: 'say' }, h('h1', { tabindex: -1 }, book.title), h('p', {}, p ? `${ui.hello} ${p.name}` : book.ages),
        up ? btn(p?.last ? ui.resume : ui.start, () => p ? begin() : profileDialog(begin), 'amber big', 'left', true) : link('test-all', { class: 'btn amber big' }, h('span', {}, ui.finalTest), icon('left')),
        p?.last && up && h('p', { class: 'at' }, `${ui.resumeAt} ${up.title}`), !up && h('p', { class: 'at' }, ui.allDone),
        h('div', { class: 'prog' }, h('div', {}, h('span', {}, `${ar(n)} ${ui.of} ${ar(book.lessons.length)} ${ui.lessons}`)), bar(n, book.lessons.length, ui.progress))))),
    h('div', { class: 'wrap body' }, h('div', { class: 'search' }, icon('search'), search), p && reviewCard(), results, rest))];
}
function section(id) {
  const s = book.sections[id - 1], ls = book.lessons.filter(m => m.section === id), t = store.profile()?.tests[`s${id}`];
  return [header(), h('main', { id: 'main' }, h('section', { class: 'shead s' + id }, h('div', { class: 'wrap' }, h('span', { class: 'medal' }, icon(s.icon)), h('div', {}, h('p', {}, s.label), h('h1', { tabindex: -1 }, s.title), h('p', {}, `${ar(doneIn(ls))} ${ui.of} ${ar(ls.length)} ${ui.lessons}`)))),
    h('div', { class: 'wrap body' }, h('ul', { class: 'list' }, ls.map(m => lessonItem(m))), h('div', { class: 'acts' }, link(`test-s${id}`, { class: 'btn line' }, icon('pencil'), h('span', {}, t ? `${ui.sectionTest} (${ar(t.best)} ${ui.of} ${ar(t.of)})` : ui.sectionTest)))))];
}

/* ---------- بلۆکەکانی وانە ---------- */
const P = (x, cls) => h('p', cls ? { class: cls } : {}, rich(x));
const notes = b => b.notes && h('div', { class: 'ynotes' }, b.notes.map(x => P(x)));
const cells = b => h('div', { class: 'scroll' }, h('table', { class: b.head.length > 2 || b.rows[0].length > 2 ? 'wide3' : '' }, b.head.some(Boolean) && h('thead', {}, h('tr', {}, b.head.map(x => h('th', { scope: 'col' }, rich(x))))),
  h('tbody', {}, b.rows.map(r => h('tr', {}, r.map((x, i) => h(i ? 'td' : 'th', { scope: i ? null : 'row', 'data-l': b.head[i] ? plain(b.head[i]) : null }, rich(x))))))));
const BLOCK = {
  text: b => h('div', { class: 'text' }, b.paragraphs.map(x => P(x))),
  points: b => h('ol', { class: 'ypoints' }, b.items.map((x, i) => h('li', {}, h('b', { 'aria-hidden': 'true' }, ar(i + 1)), h('span', {}, rich(x.text))))),
  bullets: b => h('ul', { class: 'bul' }, b.items.map(x => h('li', {}, icon('check'), h('span', {}, rich(x))))),
  table: b => cells(b),
  def: b => h('div', { class: 'ydef' }, b.rows.map(x => P(x)), notes(b)),
  ayah: b => h('article', { class: 'holy' }, h('p', { class: 'ref' }, b.ref), h('p', { class: 'quran', lang: 'ar' }, b.text), h('p', {}, h('b', {}, ui.meaningAyah + ' '), rich(b.meaning)), notes(b)),
  hadith: b => h('article', { class: 'holy had' }, b.label && h('p', { class: 'ref' }, b.label), h('p', { class: 'quran', lang: 'ar' }, b.text), h('p', {}, h('b', {}, ui.meaning + ' '), rich(b.meaning)), notes(b), h('p', { class: 'ref' }, b.source)),
  note: b => h('div', { class: 'ynote ' + b.tone }, P(b.text)),
  views: b => h('section', { class: 'yviews' }, h('h2', {}, b.title), cells(b)),
  issues: b => h('div', { class: 'yissues' }, b.items.map(x => h('section', {}, h('h2', {}, x.title), x.text && P(x.text), x.more?.map(y => P(y))))),
  myths: b => h('ul', { class: 'ymyths' }, b.items.map(([wrong, right]) => h('li', {}, h('p', { class: 'no' }, icon('cross'), h('span', {}, rich(wrong))), h('p', { class: 'yes' }, icon('check'), h('span', {}, rich(right)))))),
  case: b => h('section', { class: 'ycase' }, b.text.map(x => P(x)), h('ol', { class: 'ypoints' }, b.points.map((x, i) => h('li', {}, h('b', { 'aria-hidden': 'true' }, ar(i + 1)), h('span', {}, rich(x))))), b.answer && h('details', {}, h('summary', {}, ui.caseAnswer), P(b.answer)))
};

/* ---------- لێدەری وانە ---------- */
async function lessonView(m, id, jump) {
  const L = await getJSON(m.file); if (id !== view) return null;
  const S = store.lesson(m.id), exs = L.exercises, allDone = () => exs.every(e => S.done[e.id]);
  const steps = [...L.screens, ...exs.map(e => ({ type: 'exercise', ex: e })), ...(L.homework ? [{ type: 'homework' }] : []), { type: 'end' }];
  const todo = () => L.screens.length + Math.max(exs.findIndex(e => !S.done[e.id]), 0);
  let i = Math.min(S.step, steps.length - 1); if (i === steps.length - 1) i = 0;
  let hold = jump != null && jump < L.screens.length; if (hold) i = jump; // لە گەڕانەوە: شوێنی پێشووی خوێندن ناگۆڕدرێت
  const prof = store.profile(); prof.last = m.id; store.save();
  const stage = h('div', { class: 'stage' }), track = h('div', { class: 'track', role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': steps.length }, steps.map(() => h('i')));
  const prev = btn(ui.prev, () => move(-1), 'line', 'right'), next = btn(ui.next, () => move(1), 'green', 'left', true);
  const title = (ic, t, part) => h('h1', { tabindex: -1, class: 'stitle' }, icon(ic), h('span', {}, t), part && h('small', {}, `${ar(part[0])} ${ui.of} ${ar(part[1])}`));
  const ICON = { pen: 'pencil', think: 'chat', x: 'cross', hadith: 'quran' };
  function body(x) {
    if (x.type === 'goal') return [h('div', { class: 'cover s' + m.section }, h('span', { class: 'num' }, ar(m.number)), h('div', {}, link(`section-${m.section}`, { class: 'csec' }, secOf(m).title), h('h1', { tabindex: -1 }, m.title))),
      x.ask && h('section', { class: 'yask' }, h('b', {}, x.askTitle), h('p', {}, x.ask)), h('section', { class: 'goals' }, h('h2', {}, icon('target'), x.title), h('ul', {}, x.goals.map(g => h('li', {}, icon('check'), h('span', {}, rich(g))))))];
    if (x.type === 'content') return [title(ICON[x.icon] || x.icon, rich(x.title), x.part), h('div', { class: 'blocks' }, x.blocks.map(b => BLOCK[b.type](b)))];
    if (x.type === 'exercise') { let miss = 0, counted = false; const e = x.ex; return [h('p', { class: 'lvl' }, `${ui.exercise} ${ar(exs.indexOf(e) + 1)} ${ui.of} ${ar(exs.length)}`), title('pencil', rich(e.prompt)), renderExercise(e, {
      ui, arabic: [], isDone: !!S.done[e.id], saved: S.text[e.id], saveText: v => { S.text[e.id] = v; store.save(); }, miss: () => { S.miss[e.id] = ++miss; store.reviewMiss(`${m.id}-${e.id}`); store.save(); },
      done: () => { if (!miss) delete S.miss[e.id]; miss = 0; if (!counted) { counted = true; store.countDay(iso(new Date())); } S.done[e.id] = true; if (allDone()) S.done.star = true; store.save(); next.classList.add('pulse'); }
    })]; }
    if (x.type === 'homework') return [title('house', ui.homework), h('div', { class: 'holy' }, h('p', { class: 'hwt' }, rich(L.homework))), h('button', { type: 'button', class: 'btn line tick', 'aria-pressed': !!S.hw[0], onclick: e => { S.hw = [!S.hw[0]]; store.save(); e.currentTarget.setAttribute('aria-pressed', S.hw[0]); if (S.hw[0]) sparkle(e.currentTarget.firstChild); } }, icon('check'), h('span', {}, ui.homeworkDone))];
    const ok = allDone(), nx = book.lessons.find(q => q.id === m.id + 1), last = !nx || nx.section !== m.section;
    S.read = true; S.step = 0; store.save();
    return [h('section', { class: 'end' }, h('div', { class: 'estars', 'aria-hidden': 'true' }, icon('star', ok ? 'on' : '')), h('h1', { tabindex: -1 }, ok ? ui.wonTitle : ui.almostTitle), h('p', {}, ok ? m.title : ui.almostText),
      h('div', { class: 'acts' }, !ok && btn(ui.toExercises, () => { i = todo(); show(); }, 'amber', 'pencil'), last && link(`test-s${m.section}`, { class: 'btn ' + (ok ? 'amber' : 'line') }, icon('pencil'), h('span', {}, `${ui.sectionTest}: ${secOf(m).title}`)),
        nx && link(`lesson-${nx.id}`, { class: 'btn ' + (ok && !last ? 'amber' : 'line') }, h('span', {}, `${ui.nextLesson}: ${nx.title}`), icon('left')), link(`section-${m.section}`, { class: 'btn line' }, ui.backSection), link(`sheet-${m.id}`, { class: 'btn line' }, icon('page'), h('span', {}, ui.sheetTitle))), backupNudge())];
  }
  function show(focus = true) {
    const x = steps[i]; stage.replaceChildren(...body(x).filter(Boolean)); stage.dataset.type = x.type;
    if (x.type !== 'end' && !hold) { S.step = i; store.save(); } hold = false;
    [...track.children].forEach((d, k) => { d.className = k < i ? 'was' : k === i ? 'now' : ''; });
    track.setAttribute('aria-valuenow', i + 1); track.setAttribute('aria-label', `${ui.step} ${ar(i + 1)} ${ui.of} ${ar(steps.length)}`);
    prev.disabled = i === 0; next.hidden = x.type === 'end'; next.classList.remove('pulse'); next.firstChild.textContent = i === steps.length - 2 ? ui.finish : ui.next;
    if (x.type === 'end') sparkle(stage.querySelector('.estars .on'), 150);
    fit(); scrollTo(0, 0); paintBar(); if (focus) stage.querySelector('h1')?.focus({ preventScroll: true });
  }
  const move = d => { if (steps[i + d]) { i += d; show(); } };
  keys = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowLeft' && !next.hidden) move(1); if (e.key === 'ArrowRight') move(-1); };
  show(false); new ResizeObserver(shrink).observe(stage);
  return [header(), h('main', { id: 'main', class: 'player' }, readBar(), focusExit(ui), track, stage), h('nav', { class: 'nav', 'aria-label': ui.lesson }, h('div', { class: 'wrap' }, prev, next))];
}
addEventListener('keydown', e => keys?.(e));

/* ---------- تاقیکردنەوەکان ---------- */
let run = null; // وەڵامەکان تا کۆتایی تاقیکردنەوەکە تەنها لە بیرگەدا دەمێننەوە
const auto = X => X.questions.filter(q => q.type !== 'write');
function tests() {
  const p = store.profile();
  return page('', ui.tests, ui.testsIntro, h('ul', { class: 'list' }, T.tests.map((X, k) => { const r = p?.tests[X.id]; return h('li', {}, link(`test-${X.id}`, { class: 'lesson' }, h('span', { class: 'num s' + (k < 3 ? k + 1 : 4) }, k < 3 ? ar(k + 1) : icon('star')), h('span', { class: 'lt' }, h('b', {}, X.title), h('small', {}, r ? `${ui.best} ${ar(r.best)} ${ui.of} ${ar(r.of)} · ${grade(r.best, r.of)}` : `${ar(X.questions.length)} ${ui.questionWord}`)))); })),
    p?.tests.all && passed(p) && h('div', { class: 'acts' }, link('certificate', { class: 'btn green' }, icon('star'), h('span', {}, ui.seeCert))), h('h2', {}, ui.printing), h('p', { class: 'help' }, ui.sheetTests), h('div', { class: 'acts' }, T.tests.map(X => link(`sheet-${X.id}`, { class: 'btn line' }, icon('page'), h('span', {}, X.title)))), sheetList());
}
const passed = p => p.tests.all && p.tests.all.best / p.tests.all.of >= .5;
function test(tid) {
  const X = T.tests.find(x => x.id === tid), Q = X.questions, p = store.profile(), box = h('div', { class: 'exam' });
  if (run?.id !== p.id || run?.t !== tid) run = null;
  const intro = () => { const r = p.tests[tid]; box.replaceChildren(h('div', { class: 'holy' }, h('p', {}, X.intro), h('p', {}, ui.testHow), r && h('p', {}, h('b', {}, ui.best + ' '), `${ar(r.best)} ${ui.of} ${ar(r.of)} · ${grade(r.best, r.of)}`)), h('div', { class: 'acts' }, btn(r ? ui.examAgain : ui.examStart, () => { run = { id: p.id, t: tid, i: 0, a: Array(Q.length).fill(null) }; ask(true); }, 'amber big', 'left', true))); };
  function ask(focus) {
    const i = run.i, q = Q[i], next = btn(i === Q.length - 1 ? ui.finish : ui.next, () => { if (i === Q.length - 1) finish(); else { run.i++; ask(true); } }, 'green', 'left', true), prev = btn(ui.prev, () => { run.i--; ask(true); }, 'line', 'right');
    next.disabled = q.type !== 'write' && run.a[i] === null; prev.disabled = i === 0;
    let field;
    if (q.type === 'write') { field = h('textarea', { rows: 6, maxlength: 1500, 'aria-label': q.text, oninput: e => { run.a[i] = e.target.value; } }); field.value = run.a[i] || ''; } else {
      const opts = q.type === 'truefalse' ? [[true, ui.true, 'check'], [false, ui.false, 'cross']] : q.options.map(o => [o, o]);
      field = h('div', { class: 'opts' }, opts.map(([v, t, ic]) => h('button', { type: 'button', class: 'pick', 'aria-pressed': run.a[i] === v, onclick: e => { run.a[i] = v; box.querySelectorAll('.pick').forEach(b => b.setAttribute('aria-pressed', b === e.currentTarget)); next.disabled = false; } }, ic && icon(ic), answerText(t))));
    }
    box.replaceChildren(h('p', { class: 'help' }, `${ui.question} ${ar(i + 1)} ${ui.of} ${ar(Q.length)}`), h('div', { class: 'track', 'aria-hidden': 'true' }, Q.map((_, k) => h('i', { class: k < i ? 'was' : k === i ? 'now' : '' }))), h('h2', { tabindex: -1, class: 'eq' }, q.text), field, h('div', { class: 'enav' }, prev, next));
    scrollTo(0, 0); if (focus) box.querySelector('h2').focus({ preventScroll: true });
  }
  function finish() {
    const A = run.a, of = auto(X).length, wrong = Q.map((q, k) => [q, A[k]]).filter(([q, a]) => q.type !== 'write' && a !== q.answer), n = of - wrong.length, W = Q.map((q, k) => [q, A[k]]).filter(([q]) => q.type === 'write'), g = grade(n, of);
    const val = (q, v) => q.type === 'truefalse' ? (v ? ui.true : ui.false) : v;
    store.setTest(tid, n, of, iso(new Date())); wrong.forEach(([q]) => store.reviewMiss(`t-${tid}-${q.no}`)); run = null;
    box.replaceChildren(h('section', { class: 'end' }, h('div', { class: 'estars', 'aria-hidden': 'true' }, icon('star', 'on')), h('h2', { tabindex: -1 }, g), h('p', { class: 'big' }, `${ui.score} ${ar(n)} ${ui.of} ${ar(of)}`), tid === 'all' && !passed(p) && h('p', {}, ui.certNeed),
      h('div', { class: 'acts' }, tid === 'all' && passed(p) && link('certificate', { class: 'btn amber' }, icon('star'), h('span', {}, ui.seeCert)), btn(ui.examAgain, intro, 'line'), link('tests', { class: 'btn line' }, ui.tests))),
      ...(wrong.length ? [h('h2', {}, ui.review), h('ul', { class: 'wrongs' }, wrong.map(([q, a]) => h('li', {}, h('p', {}, `${ar(q.no)}. ${q.text}`), h('p', { class: 'ans no' }, icon('cross'), h('span', {}, `${ui.yourAnswer} `, answerText(val(q, a)))), h('p', { class: 'ans yes' }, icon('check'), h('span', {}, `${ui.rightAnswer} `, answerText(val(q, q.answer)))))))] : []),
      h('h2', {}, ui.written), h('p', { class: 'help' }, ui.writtenHelp), h('ul', { class: 'wrongs' }, W.map(([q, a]) => h('li', {}, h('b', {}, `${ar(q.no)}. ${q.text}`), h('p', {}, h('small', {}, ui.yourAnswer), ` ${a?.trim() || '—'}`), h('p', { class: 'ans yes' }, icon('check'), h('span', {}, `${ui.modelAnswer} `, q.model))))));
    sparkle(box.querySelector('.estars .on'), 150); scrollTo(0, 0); box.querySelector('h2').focus({ preventScroll: true }); say(`${g}. ${ar(n)} ${ui.of} ${ar(of)}`);
  }
  if (run) ask(); else intro();
  return page('', X.title, null, box);
}
function certificate() {
  const C = T.certificate, p = store.profile();
  if (!passed(p)) return page('', C.title, null, h('p', {}, ui.certNeed), h('div', { class: 'acts' }, link('test-all', { class: 'btn amber' }, ui.finalTest)));
  const r = p.tests.all, name = h('strong', {}, p.name), year = h('b', {}, p.year || '\u00a0');
  const field = (id, label, v, on, max) => { const i = h('input', { type: 'text', id, maxlength: max, autocomplete: 'off', oninput: () => on(i.value) }); i.value = v; return h('label', { for: id }, label, i); };
  return page('certpage', C.title, null, h('div', { class: 'certform' }, field('cname', ui.certName, p.name, v => { name.textContent = v.trim() || '\u00a0'; }, 60), field('cyear', ui.certYear, p.year || '', v => { p.year = v.trim(); store.save(); year.textContent = p.year || '\u00a0'; }, 20), h('button', { type: 'button', class: 'btn amber', onclick: () => print() }, ui.print)),
    h('section', { class: 'cert' }, h('img', { src: 'images/logo.webp', alt: '', width: 640, height: 211 }), h('p', {}, book.publisher), h('h2', {}, C.title), h('p', {}, C.to), name, h('p', {}, C.line2), h('h3', {}, book.title), h('p', {}, C.level),
      h('p', { class: 'crow' }, h('span', {}, `${ui.gradeWord}: `, h('b', {}, `${grade(r.best, r.of)} (${ar(r.best)} ${ui.of} ${ar(r.of)})`)), h('span', {}, `${ui.certYear}: `, year)), h('div', { class: 'sign' }, h('span', {}, C.teacher), h('span', {}, C.manager))));
}

/* ---------- فەرهەنگ، پێشەکی، پێشکەوتن ---------- */
async function glossary() {
  const G = await getJSON('content/glossary.json'), list = h('dl', { class: 'gloss' }), none = h('p', { hidden: true }, ui.noResultWord);
  const draw = v => { const w = norm(v), hit = G.filter(x => !w || norm(x.map(plain).join(' ')).includes(w)); list.replaceChildren(...hit.map(([a, b, c]) => h('div', {}, h('dt', {}, h('b', {}, a), h('span', { class: 'ar', lang: 'ar' }, b)), h('dd', {}, rich(c))))); none.hidden = hit.length > 0; };
  draw('');
  return page('', ui.glossary, null, h('div', { class: 'search' }, icon('search'), h('input', { type: 'search', placeholder: ui.searchWord, 'aria-label': ui.searchWord, autocomplete: 'off', oninput: e => draw(e.target.value) })), list, none);
}
async function intro() {
  const I = await getJSON('content/intro.json');
  return page('', ui.intro, null, I.map(x => h('details', { class: 'yintro' }, h('summary', {}, x.title), h('div', { class: 'blocks' }, x.secs.map(s => [s.title && h('h2', {}, rich(s.title)), s.blocks.map(b => BLOCK[b.type](b))])))));
}
let note = '';
function ask(title, text, yes) { const d = dialog(title, ui.close, h('p', {}, text), h('div', { class: 'acts' }, btn(ui.yesDelete, () => { yes(); d.close(); route(); }, 'amber'), btn(ui.cancel, () => d.close(), 'line'))); }
async function writings(p) {
  const out = [];
  for (const m of book.lessons) { const t = p.lessons[m.id]?.text; if (!t || !Object.keys(t).length) continue; const L = await getJSON(m.file); for (const e of L.exercises) if (t[e.id]?.some(Boolean)) out.push(h('li', {}, h('small', {}, m.title), h('b', {}, plain(e.prompt)), h('p', { class: 'pre' }, t[e.id].filter(Boolean).join('\n')))); }
  dialog(`${ui.writing}: ${p.name}`, ui.close, out.length ? h('ul', { class: 'wrongs' }, out) : h('p', {}, ui.noWriting));
}
function progress() {
  const p = store.profile(), keep = backupBox(t => { note = t; route(); }); keep.msg.textContent = note; if (note) setTimeout(() => keep.msg.scrollIntoView({ block: 'center' }), 50); note = '';
  const stat = (n, of, label) => h('li', {}, h('b', {}, ar(n), of > 0 && h('small', {}, ` ${ui.of} ${ar(of)}`)), h('span', {}, label));
  const weak = p ? book.lessons.filter(m => Object.values(p.lessons[m.id]?.miss || {}).reduce((a, b) => a + b, 0) >= 2) : [], names = l => h('ul', { class: 'names' }, l.map(m => h('li', {}, link(`lesson-${m.id}`, { class: 'nl' }, `${ar(m.id)}. ${m.title}`))));
  const part = (t, ...k) => h('section', {}, h('h2', {}, t), ...k);
  return page('reppage', ui.progressTitle, ui.progressText, p && backupNudge(), p ? [h('div', { class: 'acts noprint' }, btn(ui.printPdf, () => print(), 'amber'), btn(ui.writing, () => writings(p), 'line')),
    h('article', { class: 'report' }, h('style', {}, '@media print{@page{size:A4 portrait;margin:12mm}html,body{font-size:11pt!important}}'), h('header', {}, h('img', { src: 'images/logo.webp', alt: book.publisher, width: 640, height: 211 }), h('div', {}, h('b', {}, p.name), h('p', {}, book.title), h('p', {}, `${ui.date}: ${showDate(iso(new Date()))}`))),
      h('ul', { class: 'stats' }, stat(doneIn(book.lessons), book.lessons.length, ui.repLessons), stat(Object.keys(p.days).length, 0, ui.studyDays), T.tests.map(X => { const r = p.tests[X.id]; return r ? stat(r.best, r.of, X.title.replace(/^تاقیکردنەوەی /, '')) : h('li', {}, h('b', {}, '–'), h('span', {}, X.title.replace(/^تاقیکردنەوەی /, ''))); })),
      part(ui.repSections, h('ul', { class: 'rbars' }, book.sections.map(s => { const ls = book.lessons.filter(m => m.section === s.id), n = doneIn(ls); return h('li', {}, h('span', {}, s.title), h('div', { class: 'bar', 'aria-hidden': 'true' }, h('i', { style: `width:${n / ls.length * 100}%` })), h('b', {}, `${ar(n)} ${ui.of} ${ar(ls.length)}`)); }))),
      part(ui.repPractice, weak.length ? names(weak) : h('p', {}, ui.repNoPractice)), part(ui.repDone, doneIn(book.lessons) ? names(book.lessons.filter(m => stateOf(m.id) === 2)) : h('p', {}, ui.repNoDone)))] : h('p', {}, ui.noProfiles),
    h('div', { class: 'noprint' }, h('h2', {}, ui.backupTitle), keep.box, p && h('h2', {}, `${ui.manage}: ${p.name}`), p && h('div', { class: 'acts' }, btn(ui.reset, () => ask(ui.reset, ui.resetAsk.replace('{n}', p.name), () => store.resetProfile(p.id)), 'line'), btn(ui.remove, () => ask(ui.remove, ui.removeAsk.replace('{n}', p.name), () => store.removeProfile(p.id)), 'line')), h('p', { class: 'help' }, ui.privacy)));
}

/* ---------- ڕێگاکان ---------- */
const PAGES = { tests, certificate, glossary, intro, progress };
async function route(first) {
  const id = ++view, hash = location.hash.slice(1); keys = null; if (hash === 'main') return;
  const s = hash.match(/^section-([1-3])$/), l = hash.match(/^lesson-(\d{1,2})(?:@(\d{1,2}))?$/), sh = hash.match(/^sheet-(\d{1,2}|s[1-3]|all)$/), t = hash.match(/^test-(s[1-3]|all)$/), m = l && book.lessons.find(x => x.id === +l[1]);
  let out;
  try {
    if ((m || t || hash === 'certificate' || hash === 'review') && !store.profile()) { app.replaceChildren(...home()); profileDialog(() => route()); return; }
    out = m ? await lessonView(m, id, l[2] && +l[2]) : s ? section(+s[1]) : t ? test(t[1]) : hash === 'review' ? await reviewPage() : sh ? await sheetPage(sh[1]) || home() : Object.hasOwn(PAGES, hash) ? await PAGES[hash]() : home();
  } catch (e) { console.error(e); out = failure(() => route()); }
  if (!out || id !== view) return;
  app.replaceChildren(...out); fit(); scrollTo(0, 0);
  const h1 = app.querySelector('h1'); document.title = h1 && hash && hash !== 'home' ? `${h1.textContent} · ${book.title}` : book.title;
  if (first !== true) h1?.focus({ preventScroll: true });
}
const failure = retry => [h('main', { id: 'main', class: 'boot' }, h('h1', { tabindex: -1 }, ui?.loadError || 'ناوەڕۆکەکە نەکرایەوە. پەیوەندی ئینتەرنێت بپشکنە و دووبارە هەوڵ بدەوە.'), btn(ui?.retry || 'دووبارە هەوڵ بدەوە', retry, 'green'))];
async function boot() {
  try { const [b, u, y, t] = await Promise.all(['content/book.json', '../content/ui.json', '../content/ui-youth.json', 'content/tests.json'].map(getJSON)); book = b; ui = { ...u, ...y }; T = t; if (book.no === 3) ui = { ...ui, ...y.adult }; }
  catch (e) { console.error(e); app.replaceChildren(...failure(() => location.reload())); return; }
  setupReport({ book, ui, link, getJSON }); setupExtra({ book, ui, link, go, getJSON, page }); apply(); await route(true);
}
watchFull(() => document.querySelectorAll('.fs').forEach(b => b.replaceWith(fullButton(ui))));
addEventListener('hashchange', e => { if (!ui) return; if (location.hash === '#main') { document.querySelector('main h1')?.focus(); history.replaceState(null, '', e.oldURL); return; } route(); });
if ('serviceWorker' in navigator && isSecureContext) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* ئەپەکە بەبێ ئەمەش کار دەکات */ }));
boot();
