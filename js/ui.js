// یاریدەدەرەکانی دروستکردنی DOM. دەق هەمیشە وەک textContent دادەنرێت، نەک HTML.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null) continue;
    if (k.startsWith('aria-')) { el.setAttribute(k, String(v)); continue; } // aria-pressed="false" یش پێویستە بنووسرێت
    if (v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false));
  return el;
}
export const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const say = t => { const l = document.getElementById('live'); l.textContent = ''; setTimeout(() => { l.textContent = t; }, 60); };
export const image = (i, cls, eager) => h('img', { src: i.src, alt: i.alt ?? '', width: i.w, height: i.h, class: cls, loading: eager ? 'eager' : 'lazy', decoding: 'async', draggable: 'false' });

const PATHS = {
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
  book: '<path d="M12 6c-2-1.6-5-2-9-2v14c4 0 7 .4 9 2 2-1.6 5-2 9-2V4c-4 0-7 .4-9 2zv14"/>',
  quran: '<path d="M12 5c-2-1.5-5-2-8-2v11c3 0 6 .5 8 2 2-1.5 5-2 8-2V3c-3 0-6 .5-8 2zv11M7 21l5-5 5 5"/>',
  bulb: '<path d="M9 18h6M10 21h4M8.5 15A6.5 6.5 0 1 1 15.500 15c-.6.600-1 1.400-1 3h-5c0-1.600-.4-2.400-1-3z"/>',
  page: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>',
  star: '<path d="M12 3l2.700 5.800 6.300.800-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300l1.200-6.300L3 9.600l6.300-.8z"/>',
  pencil: '<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>',
  house: '<path d="M3 11l9-7 9 7M6 9.500V20h12V9.500M10 20v-6h4v6"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7"/>',
  cross: '<path d="M6 6l12 12M18 6L6 18"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.5-4.500 3.500-7 8-7s7.500 2.500 8 7"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10zM16 9c1.500 1.800 1.500 4.200 0 6M18.500 6.500c3 3.200 3 7.800 0 11"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  gear: '<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M18.700 5.300l-2.100 2.100M7.400 16.600l-2.100 2.100"/><circle cx="12" cy="12" r="6.500"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  unfull: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
  moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300l1.800 1.800M16.900 16.900l1.800 1.800M18.700 5.300l-1.800 1.800M7.100 16.900l-1.800 1.800"/>',
  mosque: '<path d="M4 21V11M20 21V11M4 21h16M7 21v-6c0-3 2-4.500 5-7 3 2.500 5 4 5 7v6M12 8V4.500M10.500 21v-3a1.500 1.500 0 0 1 3 0v3M4 11l0-3M20 11l0-3"/>',
  heart: '<path d="M12 20C5 15.500 3 12 3 8.800A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.800C21 12 19 15.500 12 20z"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4zM8 9h8M8 12h5"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>'
};
export function icon(name, cls = '') {
  const s = document.createElement('span');
  s.className = 'ico ' + cls; s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PATHS[name] || ''}</svg>`; // تەنها هێماکانی سەرەوە
  return s;
}
export const plain = t => Array.isArray(t) ? t.map(x => x[1]).join('') : t;
export const btn = (label, onclick, cls = '', ic, after) => h('button', { type: 'button', class: 'btn ' + cls, onclick }, !after && ic && icon(ic), h('span', {}, label), after && ic && icon(ic));
export const iconBtn = (label, ic, onclick, cls = '') => h('button', { type: 'button', class: 'ibtn ' + cls, 'aria-label': label, title: label, onclick }, icon(ic));

// دەقی کوردی، لەگەڵ جیاکردنەوەی بڕگە عەرەبییەکان بۆ فۆنتی Amiri
// یان لیستی [نیشانە، دەق]: b = تۆخ، a = عەرەبی
export function rich(text, arabic = []) {
  const f = document.createDocumentFragment();
  if (Array.isArray(text)) {
    for (const [k, t] of text) {
      const s = k.includes('a') ? h('span', { class: 'ar', lang: 'ar' }, t) : t;
      f.append(k.includes('b') ? h('b', {}, s) : s);
    }
    return f;
  }
  let rest = text;
  while (rest) {
    const hit = arabic.map(a => [rest.indexOf(a), a]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0])[0];
    if (!hit) { f.append(rest); break; }
    f.append(rest.slice(0, hit[0]), h('span', { class: 'ar', lang: 'ar' }, hit[1]));
    rest = rest.slice(hit[0] + hit[1].length);
  }
  return f;
}
export function dialog(title, closeLabel, ...body) {
  const d = h('dialog', { 'aria-labelledby': 'dlg-title' },
    h('div', { class: 'dlg-head' }, h('h2', { id: 'dlg-title', tabindex: -1, autofocus: true }, title), iconBtn(closeLabel, 'cross', () => d.close())), body);
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
  return d;
}
