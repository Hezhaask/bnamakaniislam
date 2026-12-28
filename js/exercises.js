// جۆرەکانی ڕاهێنان. هەر فەنکشنێک توخمێک دەگەڕێنێتەوە و کاتی تەواوبوون done() بانگ دەکات.
import { h, ar, btn, icon, image, pick, say, rich, plain } from './ui.js';

const feedback = () => h('p', { class: 'fb', hidden: true });
function tell(fb, text, ok) {
  fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'soft');
  fb.replaceChildren(icon(ok ? 'star' : 'bulb'), h('span', {}, text)); say(text);
  fb.scrollIntoView({ block: 'nearest' });
}
const wrong = (c, fb) => { tell(fb, pick(c.ui.tryAgain)); c.miss?.(); };
const nudge = el => { el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); };

function truefalse(ex, c) {
  const { ui, done, arabic } = c, fb = feedback(); let left = ex.items.length;
  return [h('ul', { class: 'tf' }, ex.items.map((it, i) => {
    const lab = `tf-${ex.id}-${i}`;
    const row = h('li', {}, h('p', { id: lab }, rich(it.text, arabic)));
    const mk = v => h('button', { type: 'button', class: 'pick', 'aria-describedby': lab, onclick: e => {
      if (row.dataset.ok) return;
      if (v !== it.answer) { nudge(e.currentTarget); wrong(c, fb); return; }
      row.dataset.ok = '1'; if (ex.paint) row.classList.add(v ? 'pg' : 'pr'); row.querySelectorAll('button').forEach(b => { b.setAttribute('aria-disabled', 'true'); });
      e.currentTarget.classList.add('right'); e.currentTarget.setAttribute('aria-pressed', 'true');
      if (it.note) row.append(h('p', { class: 'why' }, icon('bulb'), h('span', {}, rich(it.note, arabic))));
      if (--left) tell(fb, pick(ui.good), true); else { tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done(); }
    } }, ex.paint ? h('i', { class: 'dot ' + (v ? 'dg' : 'dr'), 'aria-hidden': 'true' }) : icon(v ? 'check' : 'cross'), h('span', {}, ex.labels ? ex.labels[v ? 0 : 1] : v ? ui.true : ui.false));
    row.append(h('div', { class: 'two' }, mk(true), mk(false)));
    return row;
  })), fb];
}

function match(ex, c) {
  const { ui, done } = c, fb = feedback(); let a = null, b = null, left = ex.pairs.length;
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), links = [];
  svg.setAttribute('aria-hidden', 'true');
  const draw = () => {
    const o = svg.getBoundingClientRect();
    svg.replaceChildren(...links.map(([p, w]) => {
      const r = p.getBoundingClientRect(), s = w.getBoundingClientRect(), l = document.createElementNS(NS, 'line');
      for (const [k, v] of Object.entries({ x1: r.left - o.left, y1: r.top + r.height / 2 - o.top, x2: s.right - o.left, y2: s.top + s.height / 2 - o.top })) l.setAttribute(k, v);
      return l;
    }));
  };
  const setSel = (el, group) => { group.forEach(x => x.setAttribute('aria-pressed', x === el)); };
  const tryPair = () => {
    if (!a || !b) return;
    const [p, w] = [a, b]; a = b = null; setSel(null, pics.filter(x => !x.disabled)); setSel(null, words.filter(x => !x.disabled));
    if (p.dataset.w !== w.dataset.w) { nudge(p); nudge(w); wrong(c, fb); return; }
    p.disabled = w.disabled = true; p.classList.add('right'); w.classList.add('right'); links.push([p, w]); draw();
    if (--left) tell(fb, pick(ui.good), true); else { tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done(); }
  };
  const pics = ex.pairs.map(p => h('button', { type: 'button', 'data-w': p.word, 'aria-pressed': 'false', class: 'mpic' + (p.image ? '' : ' txt'), onclick: e => { a = a === e.currentTarget ? null : e.currentTarget; setSel(a, pics.filter(x => !x.disabled)); tryPair(); } }, p.image ? image(p.image) : rich(p.left, c.arabic)));
  const words = ex.words.map(w => h('button', { type: 'button', class: 'mword', 'data-w': w, 'aria-pressed': 'false', onclick: e => { b = b === e.currentTarget ? null : e.currentTarget; setSel(b, words.filter(x => !x.disabled)); tryPair(); } }, rich(w, c.arabic)));
  const box = h('div', { class: 'match' }, h('div', {}, pics), h('div', {}, words), svg);
  new ResizeObserver(draw).observe(box);
  return [h('p', { class: 'help' }, ex.pairs[0].image ? ui.matchHelp : ui.matchHelpText), box, fb];
}

function fill(ex, c) {
  const { ui, done } = c, fb = feedback(), val = ex.answers.map(() => null); let fin = false;
  const chips = ex.bank.map((w, i) => h('button', { type: 'button', class: 'chip' + (ex.ar ? ' ar' : ''), onclick: () => {
    if (fin || val.includes(i)) return;
    const k = val.indexOf(null); if (k < 0) return;
    val[k] = i; paint();
    if (!val.includes(null)) judge();
  } }, w));
  const slots = ex.answers.map((_, k) => h('button', { type: 'button', class: 'slot', onclick: () => { if (!fin && val[k] != null) { const i = val[k]; val[k] = null; paint(); chips[i].focus(); } } }));
  function paint() {
    chips.forEach((b, i) => { b.setAttribute('aria-disabled', val.includes(i)); });
    slots.forEach((s, k) => { const w = val[k] == null ? '' : ex.bank[val[k]]; s.textContent = w || '\u00a0'; s.setAttribute('aria-label', `${ui.blank} ${ar(k + 1)}: ${w || ui.empty}`); });
  }
  function judge() {
    const ok = (v, k) => ex.anyOrder ? ex.answers.includes(ex.bank[v]) : ex.bank[v] === ex.answers[k];
    const bad = val.map((v, k) => ok(v, k) ? -1 : k).filter(k => k >= 0);
    if (bad.length) { bad.forEach(k => nudge(slots[k])); wrong(c, fb); setTimeout(() => { bad.forEach(k => { val[k] = null; }); paint(); }, 650); return; }
    fin = true; slots.forEach(s => s.classList.add('right')); tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done();
  }
  paint();
  const parts = ex.text.split(/\{(\d)\}/).map((t, i) => i % 2 ? slots[+t] : t);
  return [h('p', { class: 'help' }, ui.fillHelp), h('p', { class: 'fill' + (ex.ar ? ' quran' : '') }, parts.map(x => typeof x === 'string' ? rich(x, c.arabic) : x)), h('div', { class: 'bank' }, chips), fb];
}

function order(ex, c) {
  const { ui, done } = c, fb = feedback(), n = ex.items.length, slots = Array(n).fill(null); let fin = false;
  const kind = ex.items[0].image ? '' : ' words', tray = h('div', { class: 'tray' + kind }), row = h('ol', { class: 'slots' + kind });
  const put = (i, k) => { const old = slots.indexOf(i); if (old >= 0) slots[old] = null; slots[k] = i; paint(); if (!slots.includes(null)) judge(); };
  const card = (it, i, placed) => {
    const b = h('button', { type: 'button', class: 'ocard' + (it.image ? '' : ' txt'), 'data-i': i }, it.image && image(it.image, '', true), it.text && h('span', ex.ar ? { class: 'ar', lang: 'ar' } : {}, it.text));
    let moved = false;
    b.addEventListener('click', () => {
      if (fin || moved) { moved = false; return; }
      if (placed) { slots[slots.indexOf(i)] = null; paint(); tray.querySelector(`[data-i="${i}"]`)?.focus(); }
      else { put(i, slots.indexOf(null)); (tray.querySelector('button') || row).focus?.(); }
    });
    b.addEventListener('pointerdown', e => { // ڕاکێشان: هەم بە پەنجە و هەم بە ماوس
      if (fin || e.button) return;
      const x = e.clientX, y = e.clientY; moved = false;
      const mv = m => {
        const dx = m.clientX - x, dy = m.clientY - y;
        if (!moved && Math.hypot(dx, dy) < 10) return;
        if (!moved) { moved = true; b.classList.add('drag'); b.setPointerCapture?.(m.pointerId); }
        b.style.transform = `translate(${dx}px,${dy}px)`;
      };
      const up = u => {
        b.removeEventListener('pointermove', mv); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up);
        b.classList.remove('drag'); b.style.transform = '';
        if (!moved) return;
        setTimeout(() => { moved = false; }, 0);
        if (u.type === 'pointercancel') return;
        const k = [...row.children].findIndex(s => { const r = s.getBoundingClientRect(); return u.clientX >= r.left && u.clientX <= r.right && u.clientY >= r.top && u.clientY <= r.bottom; });
        if (k >= 0) put(i, k); else if (placed) { slots[slots.indexOf(i)] = null; paint(); }
      };
      b.addEventListener('pointermove', mv); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    });
    return b;
  };
  function paint() {
    tray.replaceChildren(...ex.items.map((it, i) => slots.includes(i) ? null : card(it, i)).filter(Boolean));
    tray.hidden = !tray.children.length;
    row.replaceChildren(...slots.map((i, k) => h('li', { class: i == null ? '' : fin ? 'right' : 'full' }, h('b', { 'aria-label': `${ui.orderSlot} ${ar(k + 1)}${i == null ? ` ${ui.empty}` : ''}` }, ar(k + 1)), i != null && card(ex.items[i], i, true))));
  }
  function judge() {
    const bad = slots.map((i, k) => ex.items[i].order === k + 1 ? -1 : k).filter(k => k >= 0);
    if (!bad.length) { fin = true; paint(); tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done(); return; }
    bad.forEach(k => nudge(row.children[k])); wrong(c, fb);
    setTimeout(() => { bad.forEach(k => { slots[k] = null; }); paint(); }, 900);
  }
  paint();
  return [h('p', { class: 'help' }, kind ? ui.orderHelpText : ui.orderHelp), row, tray, fb];
}

function write(ex, c) {
  const { ui, done, saved, saveText } = c, fb = feedback();
  const n = ex.area ? 1 : ex.lines; // area: وەڵامی درێژ لە یەک خانەدا
  const inputs = Array.from({ length: n }, (_, i) => {
    const x = ex.area ? h('textarea', { id: `w-${ex.id}-${i}`, rows: 4, maxlength: 1500, 'aria-label': plain(ex.prompt) }) : h('input', { type: 'text', id: `w-${ex.id}-${i}`, maxlength: 120, autocomplete: 'off', 'aria-label': `${plain(ex.prompt)} ${ar(i + 1)}` });
    x.value = saved?.[i] || ''; x.addEventListener('change', () => saveText(inputs.map(v => v.value.trim())));
    return x;
  });
  const form = h('form', { class: 'write', novalidate: true, onsubmit: e => {
    e.preventDefault(); const v = inputs.map(x => x.value.trim()); saveText(v);
    const miss = v.findIndex(x => !x);
    if (miss >= 0) { inputs[miss].focus(); tell(fb, ui.writeNeed); return; }
    tell(fb, ui.writeSaved, true); showModel(); done();
  } }, inputs.map((x, i) => h('div', {}, n > 1 && h('b', { 'aria-hidden': 'true' }, ar(i + 1)), x)), h('button', { type: 'submit', class: 'btn green' }, ui.save));
  const model = h('div', { class: 'model', hidden: true });
  function showModel() {
    if (!ex.model && !ex.ask) return;
    model.hidden = false;
    model.replaceChildren(h('b', {}, ex.ask ? ui.askParent : ui.bookAnswer), ex.model && (ex.model.length > 1 ? h('ul', {}, ex.model.map(x => h('li', {}, rich(x, c.arabic)))) : h('p', {}, rich(ex.model[0], c.arabic))) || '');
  }
  if (c.isDone) showModel();
  return [form, h('p', { class: 'help' }, ui.writeHelp), fb, model];
}

function choice(ex, c) {
  const { ui, done } = c, fb = feedback(); let fin = false;
  return [h('div', { class: 'opts' }, ex.options.map(o => h('button', { type: 'button', class: 'pick', onclick: e => {
    if (fin) return;
    if (o !== ex.answer) { nudge(e.currentTarget); wrong(c, fb); return; }
    fin = true; e.currentTarget.classList.add('right'); e.currentTarget.setAttribute('aria-pressed', 'true');
    e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-disabled', 'true'));
    tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done();
  } }, h('span', ex.ar ? { class: 'ar', lang: 'ar' } : {}, ex.ar ? o : rich(o, c.arabic))))), fb];
}

function pickMany(ex, c) {
  const { ui, done } = c, fb = feedback(); let left = ex.need;
  const cnt = h('p', { class: 'help' }), paint = () => { cnt.textContent = `${ui.pickHelp} ${ar(ex.need - left)} ${ui.of} ${ar(ex.need)}`; };
  paint();
  return [cnt, h('div', { class: 'opts' }, ex.options.map(o => h('button', { type: 'button', class: 'pick', 'aria-pressed': 'false', onclick: e => {
    const b = e.currentTarget; if (!left || b.classList.contains('right')) return;
    if (!ex.answers.includes(o)) { nudge(b); wrong(c, fb); return; }
    b.classList.add('right'); b.setAttribute('aria-pressed', 'true'); left--; paint();
    if (left) tell(fb, pick(ui.good), true); else { tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done(); }
  } }, h('span', {}, rich(o, c.arabic))))), fb];
}

// ڕەنگکردن: وێنە هێڵکارییەکە دەکرێت بە چەند ناوچەیەک و بە لێدانێک پڕ دەکرێتەوە.
const PALETTE = [['#F3BD4A', 'زەرد'], ['#2E8B57', 'سەوز'], ['#4A90C2', 'شین'], ['#D9627F', 'پەمەیی'], ['#C8641E', 'پرتەقاڵی'], ['#8E6BBF', 'مۆر']];
function color(ex, c) {
  const { ui, done } = c, fb = feedback(), filled = new Set(); let cur = 0, fin = false;
  const pots = PALETTE.map(([v, n], i) => h('button', { type: 'button', class: 'pot', style: `--p:${v}`, 'aria-label': n, title: n, 'aria-pressed': i === 0, onclick: () => { cur = i; pots.forEach((p, k) => p.setAttribute('aria-pressed', k === i)); } }));
  const pics = ex.images.map((im, k) => {
    const S = 300, cv = h('canvas', { width: S, height: S }), g = cv.getContext('2d', { willReadFrequently: true }), map = new Int16Array(S * S); let areas = [], turn = 0;
    const b = h('button', { type: 'button', class: 'paint', 'aria-label': im.alt, onclick: e => {
      if (!areas.length) return;
      let id;
      if (e.detail) { // لێدان بە پەنجە یان ماوس
        const r = cv.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * S), y = Math.floor((e.clientY - r.top) / r.height * S);
        for (let d = 0; d < 26 && !(id > 0); d += 2) for (const [dx, dy] of [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]]) { const q = map[(y + dy) * S + x + dx]; if (q > 0) { id = q; break; } }
      } else id = areas[turn++ % areas.length]; // تەختەکلیل
      if (!(id > 0)) { tell(fb, ui.colorInside); return; }
      const [R, G, B] = PALETTE[cur][0].match(/\w\w/g).map(v => parseInt(v, 16)), d = g.getImageData(0, 0, S, S);
      for (let i = 0; i < map.length; i++) if (map[i] === id) { d.data[i * 4] = R; d.data[i * 4 + 1] = G; d.data[i * 4 + 2] = B; }
      g.putImageData(d, 0, 0); filled.add(k); b.classList.add('done');
      if (!fin && filled.size === ex.images.length) { fin = true; tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done(); }
    } }, cv);
    const img = new Image();
    img.onload = () => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); g.drawImage(img, 0, 0, S, S);
      const d = g.getImageData(0, 0, S, S).data, open = i => map[i] === 0 && d[i * 4] > 150;
      let id = 0;
      for (let s = 0; s < S * S; s++) {
        if (!open(s)) continue;
        const me = s === 0 ? -1 : ++id, st = [s]; map[s] = me; let n = 0;
        while (st.length) { const i = st.pop(), x = i % S; n++; for (const j of [x > 0 ? i - 1 : -1, x < S - 1 ? i + 1 : -1, i - S, i + S]) if (j >= 0 && j < S * S && open(j)) { map[j] = me; st.push(j); } }
        if (me > 0 && n > 250) areas.push(me);
      }
    };
    img.src = im.src;
    return b;
  });
  return [h('p', { class: 'help' }, ui.colorHelp), h('div', { class: 'pots', role: 'group', 'aria-label': ui.colors }, pots), h('div', { class: 'paints' }, pics), fb];
}

const KINDS = { truefalse, match, fill, order, write, choice, pick: pickMany, color };
export function renderExercise(ex, ctx) {
  const box = h('div', { class: 'ex' }), make = KINDS[ex.type];
  const fillBox = () => box.replaceChildren(...make(ex, ctx));
  if (!make) box.append(ex.prompt);
  else if (ctx.isDone && ex.type !== 'write') box.append(h('p', { class: 'fb ok' }, icon('star'), h('span', {}, ctx.ui.exerciseDone)), btn(ctx.ui.again, () => { fillBox(); box.querySelector('button')?.focus(); }, 'line'));
  else fillBox();
  return box;
}
