import { h, ar, say, image, icon, btn, iconBtn, rich, dialog } from './ui.js';
import * as store from './store.js';
import { renderExercise } from './exercises.js';
import { PAGES, setup } from './pages.js';
import { apply, openSettings, fullButton, watchFull, fit, shrink, readBar, paintBar, focusExit } from './settings.js';
import { sparkle } from './sound.js';
import { setupExtra, reviewCard, reviewPage, sheetPage } from './extra.js';
import { setupReport, earned, newBadges, badgeList, friend } from './report.js';

const app = document.getElementById('app');
let book, ui, query = '', view = 0;
const cache = new Map();
const getJSON = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const loadLesson = async m => { if (!cache.has(m.id)) cache.set(m.id, await getJSON(m.file)); return cache.get(m.id); };
const go = hash => { if (location.hash.slice(1) === hash) route(); else location.hash = hash; };
const link = (hash, props, ...k) => h('a', { href: '#' + hash, ...props }, ...k);
const secOf = m => book.sections[m.section - 1];

/* ---------- پێشکەوتن ---------- */
// ناوی ڕاهێنانەکانی هەر ئاستێک لە book.json ـدا نییە، بۆیە ئەستێرە بە کلیلی star-small / star-big هەڵدەگیرێت.
const starsOf = id => { const d = store.peek(id).done; return ['small', 'big'].filter(l => d['star-' + l]); };
const isDone = id => store.peek(id).read && starsOf(id).length > 0;
const totals = list => ({ done: list.filter(m => isDone(m.id)).length, stars: list.reduce((n, m) => n + starsOf(m.id).length, 0) });
const nextUp = () => {
  const last = store.profile()?.last, ready = book.lessons.filter(m => m.file), cur = ready.find(m => m.id === last);
  if (cur && !isDone(cur.id)) return cur;
  const after = cur ? [...ready.filter(m => m.id > cur.id), ...ready.filter(m => m.id < cur.id)] : ready;
  return after.find(m => !isDone(m.id)) || null;
};
const bar = (v, max, label) => h('div', { class: 'bar', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': v }, h('i', { style: `width:${v / max * 100}%` }));

/* ---------- سەرپەڕە و دیالۆگەکان ---------- */
// سێ دوگمە: پەڕەی سەرەکی، پڕ شاشە، ڕێکخستن. هەموو شتەکانی تر لە ناو ڕێکخستندان.
function header(isHome) {
  return h('header', { class: 'top' }, h('div', { class: 'wrap' },
    h('img', { class: 'logo', src: 'images/logo.webp', width: 640, height: 211, alt: book.publisher }),
    h('div', { class: 'tools' },
      isHome !== true && link('home', { class: 'ibtn', 'aria-label': ui.home, title: ui.home }, icon('house')),
      fullButton(ui), iconBtn(ui.settingsTitle, 'gear', () => openSettings(ui, () => profileDialog())))));
}
const levelRadios = cur => h('fieldset', { class: 'levels' }, h('legend', {}, ui.profileLevel), ['small', 'big'].map(l => h('label', {},
  h('input', { type: 'radio', name: 'level', value: l, checked: l === cur }), h('span', {}, h('b', {}, book.levels[l].title), h('small', {}, book.levels[l].ages)))));
function profileDialog(then) {
  const list = store.profiles(), cur = store.profile();
  const finish = () => { d.close(); then ? then() : route(); };
  const err = h('p', { class: 'err', role: 'alert' });
  const name = h('input', { type: 'text', id: 'pname', maxlength: store.MAX_NAME, autocomplete: 'off', 'aria-describedby': 'perr' }); err.id = 'perr';
  const form = h('form', { novalidate: true, onsubmit: e => {
    e.preventDefault(); const bad = store.addProfile(name.value, new FormData(form).get('level'));
    if (bad) { err.textContent = ui[bad]; name.focus(); return; }
    finish();
  } }, h('label', { for: 'pname' }, list.length ? ui.profileNew : ui.profileName), name, err, levelRadios('small'), h('button', { type: 'submit', class: 'btn amber' }, list.length ? ui.profileAdd : ui.start), h('p', { class: 'help' }, store.storageOk ? ui.profileNote : ui.storageError));
  const d = dialog(ui.profileTitle, ui.close,
    list.length > 0 && h('ul', { class: 'plist' }, list.map(p => h('li', {}, h('button', { type: 'button', class: 'choice', 'aria-pressed': p === cur, onclick: () => { store.select(p.id); finish(); } }, h('b', {}, p.name), h('small', {}, book.levels[p.level].title))))),
    cur && h('div', { class: 'chg' }, h('span', {}, `${ui.changeLevel}: ${cur.name}`), h('div', { class: 'choices' }, ['small', 'big'].map(l => h('button', { type: 'button', class: 'choice', 'aria-pressed': cur.level === l, onclick: () => { store.setLevel(l); finish(); } }, h('b', {}, book.levels[l].title), h('small', {}, book.levels[l].ages))))),
    list.length ? h('details', {}, h('summary', {}, ui.profileNew), form) : form);
  if (!list.length) name.focus();
}

/* ---------- لیستی وانەکان ---------- */
function lessonItem(m, withSection) {
  const st = starsOf(m.id), s = secOf(m), inner = [
    h('span', { class: 'num', style: `background:${s.color}` }, ar(m.number)),
    h('span', { class: 'lt' }, h('b', {}, m.title), h('small', {}, withSection ? s.title : m.story)),
    h('span', { class: 'st', role: 'img', 'aria-label': `${ar(st.length)} ${ui.of} ${ar(2)} ${ui.stars}` }, ['small', 'big'].map(l => icon('star', st.includes(l) ? 'on' : '')))];
  return h('li', {}, link(`lesson-${m.id}`, { class: 'lesson' }, inner));
}
const norm = s => s.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200c]/g, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ھ/g, 'ه').replace(/ڕ/g, 'ر').replace(/ڵ/g, 'ل').replace(/ۆ/g, 'و').replace(/ێ/g, 'ی').toLowerCase().trim();

/* ---------- پەڕەی سەرەکی ---------- */
function home() {
  const p = store.profile(), t = totals(book.lessons), up = nextUp();
  const begin = () => { const m = nextUp() || book.lessons.find(x => x.file); go(`lesson-${m.id}`); };
  const results = h('div', { class: 'results' }), rest = h('div', {});
  const search = h('input', { type: 'search', id: 'q', placeholder: ui.search, 'aria-label': ui.search, autocomplete: 'off', oninput: e => { query = e.target.value; find(); } });
  search.value = query;
  function find() {
    const words = norm(query).split(/\s+/).filter(Boolean); rest.hidden = words.length > 0;
    if (!words.length) { results.replaceChildren(); return; }
    const hit = book.lessons.filter(m => { const x = norm([m.title, m.story, ...m.goals, secOf(m).title].join(' ')); return words.every(w => x.includes(w)); });
    results.replaceChildren(h('h2', {}, ui.results), hit.length ? h('ul', { class: 'list' }, hit.map(m => lessonItem(m, true))) : h('p', {}, ui.noResult));
    say(hit.length ? `${ar(hit.length)} ${ui.lesson}` : ui.noResult);
  }
  rest.append(...[
    h('h2', {}, ui.sections),
    h('div', { class: 'secs' }, book.sections.map(s => {
      const ls = book.lessons.filter(m => m.section === s.id), x = totals(ls);
      return link(`section-${s.id}`, { class: 'sec', style: `--c:${s.color}` }, h('span', { class: 'medal' }, image({ ...s.icon, alt: '' })), h('span', { class: 'sect' }, h('small', {}, s.label), h('b', {}, s.title), h('span', {}, `${ar(x.done)} ${ui.of} ${ar(ls.length)} ${ui.lessons}`), bar(x.done, ls.length, s.title)));
    })),
    h('h2', {}, ui.more),
    h('div', { class: 'tiles' }, [['stars', 'star', book.starsTitle, ui.starsShort], ['memorize', 'quran', book.memorizeTitle, ui.memShort], ['exam', 'pencil', book.examTitle, ui.examShort], ['parents', 'person', ui.parents, store.backupDue(true) ? ui.nudgeTile : ui.parentsShort]].map(([to, ic, a, b]) => link(to, { class: 'tile' }, icon(ic), h('span', {}, h('b', {}, a), h('small', {}, b))))),
    p && h('h2', {}, ui.badges), p && badgeList(p),
    h('h2', {}, book.peopleTitle), h('div', { class: 'family' }, image({ ...book.family, alt: '' })),
    h('ul', { class: 'people' }, book.people.map(x => h('li', {}, image({ ...x.image, alt: '' }), h('div', {}, h('b', {}, x.name), h('p', {}, x.text))))),
    h('footer', { class: 'foot' }, h('b', {}, book.publisher), h('p', {}, book.preparedBy), h('p', {}, book.quranNote))].filter(Boolean));
  find();
  return [header(true), h('main', { id: 'main' },
    h('section', { class: 'hero' }, h('div', { class: 'pic' }, image(book.cover, '', true)),
      h('div', { class: 'say' }, h('h1', { tabindex: -1 }, book.title), h('p', {}, p ? `${ui.hello} ${p.name}` : book.ages),
        up ? h('button', { type: 'button', class: 'btn amber big', onclick: () => p ? begin() : profileDialog(begin) }, h('span', {}, p?.last ? ui.resume : ui.start), icon('left')) : link('exam', { class: 'btn amber big' }, h('span', {}, book.examTitle), icon('left')), !up && h('p', { class: 'at' }, ui.allDone),
        p?.last && up && h('p', { class: 'at' }, `${ui.resumeAt} ${up.title}`),
        h('div', { class: 'prog' }, h('div', {}, h('span', {}, `${ar(t.done)} ${ui.of} ${ar(book.lessons.length)} ${ui.lessons}`), h('span', { class: 'cnt' }, icon('star', 'on'), ar(t.stars))), bar(t.done, book.lessons.length, ui.progress)))),
    h('div', { class: 'wrap body' }, h('div', { class: 'search' }, icon('search'), search), p && reviewCard(), results, rest))];
}
function section(id) {
  const s = book.sections[id - 1], ls = book.lessons.filter(m => m.section === id), t = totals(ls);
  return [header(), h('main', { id: 'main' },
    h('section', { class: 'shead', style: `--c:${s.color}` }, h('div', { class: 'wrap' }, h('span', { class: 'medal' }, image({ ...s.icon, alt: '' }, '', true)), h('div', {}, h('p', {}, s.label), h('h1', { tabindex: -1 }, s.title), h('p', {}, `${ar(t.done)} ${ui.of} ${ar(ls.length)} ${ui.lessons}`)))),
    h('div', { class: 'wrap body' }, h('ul', { class: 'list' }, ls.map(m => lessonItem(m)))))];
}

/* ---------- بلۆکەکانی وانە ---------- */
export const BLOCK = {
  text: (b, a) => h('div', { class: 'text' + (b.strong ? ' strong' : '') }, b.paragraphs.map(p => h('p', {}, rich(p, a)))),
  image: b => h('figure', {}, image(b, '', true), b.caption && h('figcaption', {}, b.caption)),
  chips: b => h('ul', { class: 'facts' }, b.items.map(x => h('li', {}, x))),
  pair: b => h('figure', { class: 'pairfig' }, h('div', {}, b.images.map(i => image(i, '', true))), h('figcaption', {}, b.caption)),
  bullets: (b, a) => h('ul', { class: 'bul' }, b.items.map(x => h('li', {}, icon('star'), h('span', {}, rich(x, a))))),
  info: (b, a) => h('dl', { class: 'info' }, b.rows.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
  table: (b, a) => h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, b.head.map(x => h('th', { scope: 'col' }, rich(x))))), h('tbody', {}, b.rows.map(r => h('tr', {}, r.map((x, i) => i ? h('td', i === b.arabicCol ? { class: 'ar', lang: 'ar' } : {}, rich(x)) : h('th', { scope: 'row' }, rich(x)))))))),
  zikr: b => h('ul', { class: 'zikr' }, b.items.map(x => h('li', {}, x.image && image(x.image, '', true), h('div', {}, h('b', {}, x.name), h('p', x.kurdish ? {} : { class: 'quran', lang: 'ar' }, x.text), x.times && h('span', { class: 'times' }, x.times), x.note && h('small', {}, rich(x.note)))))),
  compare: b => h('div', { class: 'cmp' }, ['good', 'bad'].map(k => h('div', { class: k }, icon(k === 'good' ? 'check' : 'cross'), h('b', {}, b[k].title), h('p', {}, b[k].text)))),
  mem: b => h('article', { class: 'holy memo' }, h('p', { class: 'mem' }, icon('star'), ui.memorize), h('p', { class: 'quran', lang: 'ar' }, b.text), b.meaning && h('p', {}, `${ui.meaning} ${b.meaning}`), b.source && h('p', {}, b.source)),
  points: (b, a) => h('ol', { class: 'points' }, b.items.map((x, i) => h('li', {}, h('b', { 'aria-hidden': 'true' }, ar(i + 1)), h('span', {}, rich(x.text, a)), x.image && image(x.image)))),
  steps: (b, a) => h('ol', { class: 'steps', start: b.items[0].number }, b.items.map(x => h('li', {}, image(x.image, '', true), h('div', {}, h('b', {}, ar(x.number)), h('p', {}, rich(x.text, a)), x.times && h('span', { class: 'times' }, x.times))))),
  ayah: b => h('article', { class: 'holy' }, b.memorize && h('p', { class: 'mem' }, icon('star'), ui.memorize), h('p', { class: 'ref' }, b.ref), h('p', { class: 'quran', lang: 'ar' }, b.text), h('p', {}, h('b', {}, ui.meaningAyah + ' '), rich(b.meaning)), b.note && h('p', { class: 'note' }, icon('star'), h('span', {}, rich(b.note)))),
  hadith: b => h('article', { class: 'holy had' }, b.memorize && h('p', { class: 'mem' }, icon('star'), ui.memorize), h('p', { class: 'quran', lang: 'ar' }, b.text), h('p', {}, h('b', {}, ui.meaning + ' '), rich(b.meaning)), b.note && h('p', { class: 'note' }, icon('star'), h('span', {}, rich(b.note))), h('p', { class: 'ref' }, b.source))
};

// دوگمەی دەنگ تەنها کاتێک دەردەکەوێت کە فایلەکە بەڕاستی هەبێت.
async function audioButton(url, slot, id) {
  try {
    const r = await fetch(url, { method: 'HEAD' });
    if (!r.ok || !/^audio\//.test(r.headers.get('content-type') || '') || id !== view) return;
  } catch { return; }
  const a = new Audio(url); a.preload = 'none';
  const b = h('button', { type: 'button', class: 'btn line', onclick: () => a.paused ? a.play().catch(() => b.remove()) : a.pause() });
  const paint = () => b.replaceChildren(icon(a.paused ? 'sound' : 'pause'), h('span', {}, a.paused ? ui.listen : ui.pause));
  for (const e of ['play', 'pause', 'ended']) a.addEventListener(e, paint);
  a.addEventListener('error', () => b.remove());
  addEventListener('hashchange', () => a.pause(), { once: true });
  paint(); slot.append(b);
}

/* ---------- لێدەری وانە ---------- */
async function lessonView(m, forced, id) {
  const L = await loadLesson(m); if (id !== view) return null;
  const s = secOf(m), P = store.lesson(m.id), lv = forced || store.profile()?.level || 'small', other = lv === 'small' ? 'big' : 'small';
  const exs = L.exercises.filter(e => e.level === lv), doneAll = l => L.exercises.filter(e => e.level === l).every(e => P.done[e.id]);
  const steps = [...L.screens, ...exs.map(e => ({ type: 'exercise', id: e.id, ex: e })), { type: 'homework', id: 'homework' }, { type: 'end', id: 'end' }];
  const firstEx = L.screens.length;
  const todo = () => { const k = exs.findIndex(e => !P.done[e.id]); return firstEx + Math.max(k, 0); };
  let i = forced ? todo() : Math.min(P.step, steps.length - 1);
  if (!forced && i === steps.length - 1) i = 0;
  const had = earned(store.profile());
  const prof = store.profile(); if (prof) { prof.last = m.id; store.save(); }

  // وێنەکانی وانەکە پێشوەختە بار دەکرێن، تا هەنگاوەکان بێ چاوەڕوانی بکرێنەوە
  for (const u of new Set(JSON.stringify(L).match(/images\/[\w-]+\.webp/g))) new Image().src = u;

  const stage = h('div', { class: 'stage' }), track = h('div', { class: 'track', role: 'progressbar', 'aria-valuemin': 1, 'aria-valuemax': steps.length }, steps.map(() => h('i')));
  const prev = btn(ui.prev, () => move(-1), 'line', 'right'), next = btn(ui.next, () => move(1), 'green', 'left', true);
  const sound = h('div', { class: 'sound' });
  audioButton(L.audio, sound, id);

  const title = (ic, t, part) => h('h1', { tabindex: -1, class: 'stitle' }, icon(ic), h('span', {}, t), part && h('small', {}, part));
  function body(x) {
    if (x.type === 'goal') return [h('div', { class: 'cover', style: `--c:${s.color}` }, h('span', { class: 'num' }, ar(m.number)), h('div', {}, link(`section-${s.id}`, { class: 'csec' }, s.title), h('h1', { tabindex: -1 }, m.title))), h('section', { class: 'goals' }, h('h2', {}, icon('target'), x.title), h('ul', {}, x.goals.map(g => h('li', {}, icon('check'), h('span', {}, rich(g, L.arabic)))))), sound];
    if (x.type === 'content') return [title(x.icon, x.title, x.part), h('div', { class: 'blocks' + (x.blocks.some(b => b.type === 'image') ? ' side' : '') }, x.blocks.map(b => BLOCK[b.type]?.(b, L.arabic)))];
    if (x.type === 'exercise') { let miss = 0, counted = false; return [h('p', { class: 'lvl ' + x.ex.level }, icon('star'), book.levels[x.ex.level].title), title('pencil', rich(x.ex.prompt, L.arabic)), renderExercise(x.ex, {
      ui, arabic: L.arabic, isDone: !!P.done[x.ex.id], saved: P.text[x.ex.id], saveText: v => { P.text[x.ex.id] = v; store.save(); },
      miss: () => { P.miss[x.ex.id] = ++miss; store.reviewMiss(`${m.id}-${x.ex.id}`); store.save(); }, // هەوڵە هەڵەکانی دواین جار، بۆ ڕاپۆرتی دایک و باوک
      done: () => {
        if (!miss) delete P.miss[x.ex.id]; miss = 0;
        if (!counted) { counted = true; const d = new Date(); store.countDay(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); }
        P.done[x.ex.id] = true; if (doneAll(x.ex.level)) P.done['star-' + x.ex.level] = true; store.save(); next.classList.add('pulse');
      }
    })]; }
    if (x.type === 'homework') { const w = L.homework; return [title('house', w.title), h('section', { class: 'hw' }, w.image && image(w.image, '', true), h('p', { class: 'hwt' }, rich(w.text, L.arabic)), w.link && link(w.link, { class: 'btn line' }, icon('star'), h('span', {}, ui.toStars)), h('p', { class: 'help' }, ui.homeworkHelp),
      h('div', { class: 'hstars' }, Array.from({ length: w.circles }, (_, k) => h('button', { type: 'button', 'aria-pressed': !!P.hw[k], 'aria-label': `${ui.homeworkStar} ${ar(k + 1)}`, onclick: e => { P.hw = Array.from({ length: w.circles }, (_, q) => !!P.hw[q]); P.hw[k] = !P.hw[k]; e.currentTarget.setAttribute('aria-pressed', P.hw[k]); store.save(); if (P.hw[k]) sparkle(e.currentTarget); } }, icon('star')))))]; }
    const ok = doneAll(lv), nx = book.lessons.find(q => q.id > m.id && q.file);
    P.read = true; P.step = 0; store.save();
    return [h('section', { class: 'end' }, h('div', { class: 'estars', 'aria-hidden': 'true' }, ['small', 'big'].map(l => icon('star', doneAll(l) ? 'on' : ''))), h('h1', { tabindex: -1 }, ok ? ui.wonTitle : ui.almostTitle), h('p', {}, ok ? m.title : ui.almostText), friend(ok ? 'cheerWon' : 'cheerAlmost', m.id), newBadges(store.profile(), had),
      h('div', { class: 'acts' }, !ok && btn(ui.toExercises, () => { i = todo(); show(); }, 'amber', 'pencil'),
        ok && nx && link(`lesson-${nx.id}`, { class: 'btn amber' }, h('span', {}, `${ui.nextLesson}: ${nx.title}`), icon('left')),
        link(`section-${s.id}`, { class: 'btn line' }, ui.backSection)),
      !doneAll(other) && h('div', { class: 'more' }, h('p', {}, ui.otherLevel), link(`lesson-${m.id}-${other}`, { class: 'btn line' }, icon('star'), h('span', {}, book.levels[other].title))))];
  }
  function show(focus = true) {
    const x = steps[i];
    stage.replaceChildren(...body(x)); stage.dataset.type = x.type;
    if (!forced && x.type !== 'end') { P.step = i; store.save(); }
    [...track.children].forEach((d, k) => { d.className = k < i ? 'was' : k === i ? 'now' : ''; });
    track.setAttribute('aria-valuenow', i + 1); track.setAttribute('aria-label', `${ui.step} ${ar(i + 1)} ${ui.of} ${ar(steps.length)}`);
    prev.disabled = i === 0; next.hidden = x.type === 'end'; next.classList.remove('pulse');
    next.firstChild.textContent = i === steps.length - 2 ? ui.finish : ui.next;
    if (x.type === 'end') stage.querySelectorAll('.estars .on').forEach((s, k) => sparkle(s, 150 + k * 350));
    fit(); scrollTo(0, 0); paintBar(); if (focus) stage.querySelector('h1')?.focus({ preventScroll: true });
  }
  const move = d => { if (steps[i + d]) { i += d; show(); } };
  keys = e => { if (/INPUT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowLeft' && !next.hidden) move(1); if (e.key === 'ArrowRight') move(-1); };
  show(false);
  new ResizeObserver(shrink).observe(stage);
  return [header(), h('main', { id: 'main', class: 'player' }, readBar(), focusExit(ui), track, stage), h('nav', { class: 'nav', 'aria-label': ui.lesson }, h('div', { class: 'wrap' }, prev, next))];
}
let keys = null;
addEventListener('keydown', e => keys?.(e));

/* ---------- ڕێگاکان ---------- */
async function route(first) {
  const id = ++view, hash = location.hash.slice(1); keys = null;
  if (hash === 'main') return; // بەستەری «بڕۆ بۆ ناوەڕۆک»
  let out; const s = hash.match(/^section-([1-3])$/), l = hash.match(/^lesson-(\d{1,2})(?:-(small|big))?$/), sh = hash.match(/^sheet-(\d{1,2}|exam)$/);
  try {
    const m = l && book.lessons.find(x => x.id === +l[1] && x.file);
    if ((m || ['stars', 'memorize', 'exam', 'certificate', 'review'].includes(hash)) && !store.profile()) { app.replaceChildren(...home()); profileDialog(() => route()); return; }
    out = m ? await lessonView(m, l[2], id) : s ? section(+s[1]) : hash === 'review' ? await reviewPage() : sh ? await sheetPage(sh[1]) || home() : PAGES[hash] ? await PAGES[hash]() : home();
  } catch (e) { console.error(e); out = failure(() => route()); }
  if (!out || id !== view) return;
  app.replaceChildren(...out); fit(); scrollTo(0, 0);
  const h1 = app.querySelector('h1'); document.title = h1 && hash && hash !== 'home' ? `${h1.textContent} · ${book.title}` : book.title;
  if (first !== true) h1?.focus({ preventScroll: true });
}
const failure = retry => [h('main', { id: 'main', class: 'boot' }, h('h1', { tabindex: -1 }, ui?.loadError || 'ناوەڕۆکەکە نەکرایەوە. پەیوەندی ئینتەرنێت بپشکنە و دووبارە هەوڵ بدەوە.'), btn(ui?.retry || 'دووبارە هەوڵ بدەوە', retry, 'green'))];

async function boot() {
  try { [book, ui] = await Promise.all([getJSON('content/book.json'), getJSON('content/ui.json')]); }
  catch (e) { console.error(e); app.replaceChildren(...failure(() => location.reload())); return; }
  setupReport({ book, ui, link, getJSON });
  setup({ book, ui, header, link, go, route, getJSON, BLOCK });
  setupExtra({ book, ui, link, go, getJSON, page: (cls, title, sub, ...body) => [header(), h('main', { id: 'main', class: cls }, h('div', { class: 'wrap body' }, h('h1', { tabindex: -1 }, title), sub && h('p', { class: 'help' }, sub), ...body))] });
  apply(); await route(true);
}
watchFull(() => document.querySelectorAll('.fs').forEach(b => b.replaceWith(fullButton(ui))));
addEventListener('hashchange', e => { if (!ui) return; if (location.hash === '#main') { document.querySelector('main h1')?.focus(); history.replaceState(null, '', e.oldURL); return; } route(); });
if ('serviceWorker' in navigator && isSecureContext) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => { /* ئەپەکە بەبێ ئەمەش کار دەکات */ }));
boot();
