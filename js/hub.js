// پەڕەی یەکەمی زنجیرە: ئەگەر کتێبێک پێشتر دەست پێ کرابێت، ناو و پێشکەوتنەکە لە هەمان ئامێرەوە پیشان دەدرێت.
const ar = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
let dark = false;
for (const a of document.querySelectorAll('.bk')) {
  try {
    const d = JSON.parse(localStorage.getItem(a.dataset.key) || 'null'), p = d?.profiles?.find(x => x.id === d.current); dark ||= d?.theme === 'dark';
    if (!p?.last) continue;
    const n = Object.values(p.lessons || {}).filter(l => l.read && (l.done?.star || l.done?.['star-small'] || l.done?.['star-big'])).length;
    const at = a.querySelector('.at'); at.textContent = `${p.name}: ${ar(n)} وانە تەواو کراوە`; at.hidden = false; a.querySelector('.btn').textContent = 'بەردەوام بە';
  } catch { /* داتای نەناسراو پشتگوێ دەخرێت */ }
}
document.documentElement.toggleAttribute('data-dark', dark);
