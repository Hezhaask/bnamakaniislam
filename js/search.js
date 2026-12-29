// گەڕان لە هەموو دەقی کتێبەکەدا. پێڕستەکە تەنها لە یەکەم گەڕاندا دروست دەکرێت و لە بیرگەدا دەمێنێتەوە.
import { h, plain } from './ui.js';

const DROP = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200c-\u200f]/g;
const fold = s => s.normalize('NFKC').replace(DROP, '').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ھ/g, 'ه').replace(/ڕ/g, 'ر').replace(/ڵ/g, 'ل').replace(/ۆ/g, 'و').replace(/ێ/g, 'ی').replace(/[أإآٱ]/g, 'ا').toLowerCase();
export const norm = s => fold(s).trim();
export const words = q => norm(q).split(/\s+/).filter(Boolean);
const long = s => s.replace(/\u0670/g, 'ا'); // «ٱلۡعَٰلَمِينَ» بە «العالمين» یش دەدۆزرێتەوە

const SKIP = new Set(['type', 'icon', 'tone', 'memorize', 'part', 'answer', 'ok']);
const isRich = a => a.length > 0 && a.every(x => Array.isArray(x) && x.length === 2 && ['', 'b', 'a', 'ba'].includes(x[0]) && typeof x[1] === 'string');
function texts(o, out = []) {
  if (typeof o === 'string') out.push(o);
  else if (Array.isArray(o)) { if (isRich(o)) out.push(plain(o)); else o.forEach(x => texts(x, out)); }
  else if (o && typeof o === 'object') for (const k in o) if (!SKIP.has(k)) texts(o[k], out);
  return out;
}
let index = null;
export function buildIndex(book, getJSON) {
  return index ||= (async () => {
    const files = await Promise.all(book.lessons.map(m => getJSON(m.file))), G = await getJSON('content/glossary.json'), list = [];
    files.forEach((L, i) => L.screens.forEach((s, step) => {
      const text = texts(s.type === 'goal' ? { a: s.ask, g: s.goals } : s.blocks).join(' • '), title = plain(s.title), all = `${title} ${text}`;
      list.push({ m: book.lessons[i], step, title, text, a: norm(all), b: all.includes('\u0670') ? norm(long(all)) : '' });
    }));
    return { list, glossary: G.map(x => ({ x, a: norm(x.map(plain).join(' ')) })) };
  })().catch(e => { index = null; throw e; });
}
export function find(I, ws) {
  const has = r => ws.every(w => r.a.includes(w)) || (r.b && ws.every(w => r.b.includes(w)));
  return { text: I.list.filter(has), glossary: I.glossary.filter(has).map(r => r.x) };
}
// پارچەیەکی کورت لە دەوری یەکەم دۆزینەوە، بە نیشانکردنی تەواوی وشەکە (تا پیتە عەرەبییەکان لە یەک نەترازێن)
export function excerpt(text, ws, span = 70) {
  const parts = text.match(/\S+/g) || [], hit = parts.map(p => ws.some(w => norm(p).includes(w) || norm(long(p)).includes(w)));
  let i = Math.max(hit.indexOf(true), 0), a = i, b = i, n = 0;
  while (n < span * 2 && (a > 0 || b < parts.length - 1)) { if (a > 0 && i - a <= b - i) n += parts[--a].length + 1; else if (b < parts.length - 1) n += parts[++b].length + 1; else n += parts[--a].length + 1; }
  const p = h('span', { class: 'exc' }, a > 0 && '… ');
  for (let k = a; k <= b; k++) p.append(hit[k] ? h('mark', {}, parts[k]) : parts[k], k < b ? ' ' : '');
  if (b < parts.length - 1) p.append(' …');
  return p;
}
