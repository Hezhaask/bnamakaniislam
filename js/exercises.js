// جۆرەکانی ڕاهێنان. هەر فەنکشنێک توخمێک دەگەڕێنێتەوە و کاتی تەواوبوون done() بانگ دەکات.
import { h, ar, btn, icon, image, pick, say, rich } from './ui.js';

const feedback = () => h('p', { class: 'fb', hidden: true });
function tell(fb, text, ok) {
  fb.hidden = false; fb.className = 'fb ' + (ok ? 'ok' : 'soft');
  fb.replaceChildren(icon(ok ? 'star' : 'bulb'), h('span', {}, text)); say(text);
  fb.scrollIntoView({ block: 'nearest' });
}
const nudge = el => { el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); };

function truefalse(ex, c) {
  const { ui, done, arabic } = c, fb = feedback(); let left = ex.items.length;
  return [h('ul', { class: 'tf' }, ex.items.map((it, i) => {
    const lab = `tf-${ex.id}-${i}`;
    const row = h('li', {}, h('p', { id: lab }, rich(it.text, arabic)));
    const mk = v => h('button', { type: 'button', class: 'pick', 'aria-describedby': lab, onclick: e => {
      if (row.dataset.ok) return;
      if (v !== it.answer) { nudge(e.currentTarget); tell(fb, pick(ui.tryAgain)); return; }
      row.dataset.ok = '1'; row.querySelectorAll('button').forEach(b => { b.setAttribute('aria-disabled', 'true'); });
      e.currentTarget.classList.add('right'); e.currentTarget.setAttribute('aria-pressed', 'true');
      if (--left) tell(fb, pick(ui.good), true); else { tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done(); }
    } }, icon(v ? 'check' : 'cross'), h('span', {}, v ? ui.true : ui.false));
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
    if (p.dataset.w !== w.dataset.w) { nudge(p); nudge(w); tell(fb, pick(ui.tryAgain)); return; }
    p.disabled = w.disabled = true; p.classList.add('right'); w.classList.add('right'); links.push([p, w]); draw();
    if (--left) tell(fb, pick(ui.good), true); else { tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done(); }
  };
  const pics = ex.pairs.map(p => h('button', { type: 'button', class: 'mpic', 'data-w': p.word, 'aria-pressed': 'false', onclick: e => { a = a === e.currentTarget ? null : e.currentTarget; setSel(a, pics.filter(x => !x.disabled)); tryPair(); } }, p.image ? image(p.image) : p.left));
  const words = ex.words.map(w => h('button', { type: 'button', class: 'mword', 'data-w': w, 'aria-pressed': 'false', onclick: e => { b = b === e.currentTarget ? null : e.currentTarget; setSel(b, words.filter(x => !x.disabled)); tryPair(); } }, w));
  const box = h('div', { class: 'match' }, h('div', {}, pics), h('div', {}, words), svg);
  new ResizeObserver(draw).observe(box);
  return [h('p', { class: 'help' }, ui.matchHelp), box, fb];
}

function fill(ex, c) {
  const { ui, done } = c, fb = feedback(), val = ex.answers.map(() => null); let fin = false;
  const chips = ex.bank.map((w, i) => h('button', { type: 'button', class: 'chip', onclick: () => {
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
    const bad = val.map((v, k) => ex.bank[v] === ex.answers[k] ? -1 : k).filter(k => k >= 0);
    if (bad.length) { bad.forEach(k => nudge(slots[k])); tell(fb, pick(ui.tryAgain)); setTimeout(() => { bad.forEach(k => { val[k] = null; }); paint(); }, 650); return; }
    fin = true; slots.forEach(s => s.classList.add('right')); tell(fb, `${pick(ui.good)} ${ui.exerciseDone}`, true); done();
  }
  paint();
  const parts = ex.text.split(/\{(\d)\}/).map((t, i) => i % 2 ? slots[+t] : t);
  return [h('p', { class: 'help' }, ui.fillHelp), h('p', { class: 'fill' }, parts), h('div', { class: 'bank' }, chips), fb];
}

function order(ex, c) {
  const { ui, done } = c, fb = feedback(), n = ex.items.length, slots = Array(n).fill(null); let fin = false;
  const tray = h('div', { class: 'tray' }), row = h('ol', { class: 'slots' });
  const put = (i, k) => { const old = slots.indexOf(i); if (old >= 0) slots[old] = null; slots[k] = i; paint(); if (!slots.includes(null)) judge(); };
  const card = (it, i, placed) => {
    const b = h('button', { type: 'button', class: 'ocard', 'data-i': i }, image(it.image, '', true), h('span', {}, it.text));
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
    bad.forEach(k => nudge(row.children[k])); tell(fb, pick(ui.tryAgain));
    setTimeout(() => { bad.forEach(k => { slots[k] = null; }); paint(); }, 900);
  }
  paint();
  return [h('p', { class: 'help' }, ui.orderHelp), row, tray, fb];
}

function write(ex, c) {
  const { ui, done, saved, saveText } = c, fb = feedback();
  const inputs = Array.from({ length: ex.lines }, (_, i) => {
    const x = h('input', { type: 'text', id: `w-${ex.id}-${i}`, maxlength: 120, autocomplete: 'off', 'aria-label': `${ex.prompt} ${ar(i + 1)}` });
    x.value = saved?.[i] || ''; x.addEventListener('change', () => saveText(inputs.map(v => v.value.trim())));
    return x;
  });
  const form = h('form', { class: 'write', novalidate: true, onsubmit: e => {
    e.preventDefault(); const v = inputs.map(x => x.value.trim()); saveText(v);
    const miss = v.findIndex(x => !x);
    if (miss >= 0) { inputs[miss].focus(); tell(fb, ui.writeNeed); return; }
    tell(fb, ui.writeSaved, true); done();
  } }, inputs.map((x, i) => h('div', {}, ex.lines > 1 && h('b', { 'aria-hidden': 'true' }, ar(i + 1)), x)), h('button', { type: 'submit', class: 'btn green' }, ui.save));
  return [form, h('p', { class: 'help' }, ui.writeHelp), fb];
}

const KINDS = { truefalse, match, fill, order, write };
export function renderExercise(ex, ctx) {
  const box = h('div', { class: 'ex' }), make = KINDS[ex.type];
  const fillBox = () => box.replaceChildren(...make(ex, ctx));
  if (!make) box.append(ex.prompt);
  else if (ctx.isDone && ex.type !== 'write') box.append(h('p', { class: 'fb ok' }, icon('star'), h('span', {}, ctx.ui.exerciseDone)), btn(ctx.ui.again, () => { fillBox(); box.querySelector('button')?.focus(); }, 'line'));
  else fillBox();
  return box;
}
