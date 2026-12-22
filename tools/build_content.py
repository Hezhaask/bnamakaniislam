"""دەقی کتێبەکە ڕاستەوخۆ لە DOCX دەگوازێتەوە بۆ JSON (هیچ دەقێکی کتێب بە دەست نەنووسراوەتەوە).
بەکارهێنان: python3 tools/build_content.py <book.docx>"""
import sys, json, re, pathlib
import docx
from docx.oxml.ns import qn
ROOT = pathlib.Path(__file__).resolve().parent.parent
IMG = ROOT / 'images'

def paragraphs(path):
    d = docx.Document(path); out = []
    for p in d.element.body.iter(qn('w:p')):
        s = ''.join((e.text or '') if e.tag == qn('w:t') else '\t' if e.tag == qn('w:tab') and e.getparent().tag == qn('w:r') else ''
                    for e in p.iter())
        out.append(s.strip())
    media = {pathlib.Path(r.target_ref).name: r.target_part.blob for r in d.part.rels.values() if 'image' in r.reltype}
    return [x for x in out if x], media

P, MEDIA = paragraphs(sys.argv[1])
NUM = '٠١٢٣٤٥٦٧٨٩'
AR = lambda n: ''.join(NUM[int(c)] for c in str(n))
strip_no = lambda s: re.sub(r'^[٠-٩]+\.\s*', '', s)
ORD = ['یەکەم','دووەم','سێیەم','چوارەم','پێنجەم','شەشەم','حەوتەم','هەشتەم','نۆیەم','دەیەم']
heads = [i for i, s in enumerate(P) if re.match(r'^بەشی .+وانەی \S+$', s)]
assert len(heads) == 29, len(heads)
end = next(i for i, s in enumerate(P) if s.startswith('پاشکۆی یەکەم'))
BL = [P[a:b] for a, b in zip(heads, heads[1:] + [end])]

class Lesson:
    def __init__(s, n): s.b = BL[n-1]
    def __call__(s, start, nth=0):
        m = [x for x in s.b if x.startswith(start)]
        assert m, start
        return m[nth]
    def after(s, start, k=1): return s.b[next(i for i, x in enumerate(s.b) if x.startswith(start)) + k]
    def goals(s):
        i = s.b.index('فێر دەبم:') + 1; g = []
        while s.b[i].startswith('•'): g.append(s.b[i][1:].strip()); i += 1
        return g

from PIL import Image
import io
def img(num, name, w):
    f = next(k for k in MEDIA if re.match(rf'image{num}\.', k))
    im = Image.open(io.BytesIO(MEDIA[f])); im = im.convert('RGBA' if im.mode in ('RGBA','LA','P') else 'RGB')
    if im.width > w: im = im.resize((w, round(im.height*w/im.width)), Image.LANCZOS)
    im.save(IMG/f'{name}.webp', quality=80, method=6)
    return {'src': f'images/{name}.webp', 'w': im.width, 'h': im.height}
def pic(num, name, w, alt): return {**img(num, name, w), 'alt': alt}

def dump(path, o): (ROOT/'content'/path).write_text(json.dumps(o, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
val = lambda s, k: s.split(k, 1)[1].strip()

# ---------- book.json ----------
SEC = [('aqida', 9, 9, '#14532D'), ('fiqh', 10, 26, '#166534'), ('akhlaq', 10, 77, '#B45309')]
sections, lessons, n = [], [], 0
for k, (key, cnt, icon, color) in enumerate(SEC):
    i = P.index('بەشی ' + ORD[k])
    sections.append({'id': k+1, 'key': key, 'label': P[i], 'title': P[i+1], 'color': color, 'icon': img(icon, 'section-'+key, 320)})
    for j in range(cnt):
        n += 1; L = Lesson(n)
        t = strip_no(P[i+3+j])
        head = L.b[1]; assert head == f'{AR(j+1)}\t{t}' or re.sub(r'^[٠-٩]+\s*', '', head) == t, (head, t)
        story = [x for x in L.b if x.startswith('چیرۆک:')][0]
        lessons.append({'id': n, 'section': k+1, 'number': j+1, 'title': t, 'story': val(story, 'چیرۆک:'),
                        'goals': L.goals(), 'file': f'content/lessons/lesson-{n:02d}.json' if n in (1, 12) else None})
ci = P.index('ئەمانە هاوڕێکانمانن'); people = []
for m, name in zip(range(3, 8), ['rojan','mother','father','grandmother','zhino']):
    a = ci + 2 + (m-3)*2
    people.append({'name': P[a], 'text': P[a+1], 'image': pic(m, 'person-'+name, 250, P[a])})
img(1, 'logo', 640)
star = lambda t: P[next(i for i, x in enumerate(P) if x.startswith(t))+1]
dump('book.json', {'schemaVersion': 1, 'title': P[2], 'publisher': P[0], 'series': P[1], 'ages': P[3], 'preparedBy': P[4],
  'quranNote': next(x for x in P if x.startswith('دەقی ئایەتەکان')),
  'cover': pic(2, 'cover', 1500, 'ڕۆژان لە ژێر دارێکدا کتێب دەخوێنێتەوە'),
  'levels': {'small': {'title': 'ئەستێرەی بچووک', 'ages': '٦–٩ ساڵ', 'text': star('ئەستێرەی بچووک · ٦–٩ ساڵ')},
             'big': {'title': 'ئەستێرەی گەورە', 'ages': '٩–١٢ ساڵ', 'text': star('ئەستێرەی گەورە · ٩–١٢ ساڵ')}},
  'peopleTitle': P[ci], 'people': people, 'sections': sections, 'lessons': lessons})

def ayah(L, sura, mem=False, note=None):
    i = next(i for i, x in enumerate(L.b) if x.startswith(sura))
    o = {'type': 'ayah', 'ref': L.b[i], 'text': L.b[i+1], 'meaning': val(L.b[i+2], 'واتای ئایەتەکە:'), 'memorize': mem}
    if note: o['note'] = L(note)
    return o
def hadith(L, start, mem=False, note=None):
    i = next(i for i, x in enumerate(L.b) if x.startswith(start))
    o = {'type': 'hadith', 'text': L.b[i], 'meaning': val(L.b[i+1], 'واتا:'), 'source': next(x for x in L.b[i:] if x.startswith('ڕیوایەتی')), 'memorize': mem}
    if note: o['note'] = L(note)
    return o
def points(L, k):
    i = L.b.index('پوختە و خاڵە گرنگەکان') + 1
    return [{'text': strip_no(x)} for x in L.b[i:i+k]]
def base(n, img_):
    L = Lesson(n); i = next(i for i, x in enumerate(L.b) if x.startswith('چیرۆک:'))
    return L, {'id': n, 'audio': f'audio/lesson-{n:02d}.mp3'}, [
      {'id': 'goal', 'type': 'goal', 'title': 'فێر دەبم', 'goals': L.goals()},
      {'id': 'story', 'type': 'content', 'icon': 'book', 'title': L.b[i], 'blocks': [
         {'type': 'text', 'paragraphs': [L.b[i+1], L.b[i+2]]}, {'type': 'image', **img_, 'caption': L.b[i+3]}]}]
def homework(L, circles, image=None):
    o = {'title': 'ئەرکی ماڵەوە لەگەڵ دایکم', 'text': val(L('ئەرکی ماڵەوە لەگەڵ دایکم:'), 'دایکم:'), 'circles': circles}
    if image: o['image'] = image
    return o

# ---------- وانەی ١ ----------
L, o, S = base(1, pic(10, 'l01-story', 1200, 'ڕۆژان و دایکی لەناو کێڵگەی گەنمدا'))
S += [{'id': 'learn', 'type': 'content', 'icon': 'bulb', 'title': L('پەروەردگار واتە چی؟'), 'blocks': [
        {'type': 'text', 'paragraphs': [L('پەروەردگار ئەوەیە کە:')]},
        {'type': 'chips', 'items': [L('دروستی کردووین'), L('خواردن و ئاومان'), L('هەمیشە ئاگای')]},
        {'type': 'text', 'strong': True, 'paragraphs': [L('پەروەردگاری من و تۆ')]}]},
      {'id': 'ayah', 'type': 'content', 'icon': 'quran', 'title': L('ئایەتی قورئانی پیرۆز'), 'blocks': [ayah(L, 'سورەتی الفاتحة', True, 'ئەم ئایەتە لە هەموو')]},
      {'id': 'hadith', 'type': 'content', 'icon': 'page', 'title': L('فەرموودەی پێغەمبەر ﷺ'), 'blocks': [hadith(L, '«إِنَّ')]},
      {'id': 'points', 'type': 'content', 'icon': 'star', 'title': L('پوختە و خاڵە'), 'blocks': [{'type': 'points', 'items': points(L, 3)}]}]
q4 = strip_no(L('٤. سێ نیعمەت'))
o.update(screens=S, exercises=[
  {'id': 'q1', 'bookNo': 1, 'level': 'small', 'type': 'truefalse', 'prompt': strip_no(L('١. ڕاستە')), 'items': [
     {'text': L('خوای گەورە بارانمان'), 'answer': True}, {'text': L('سێو بە تەنها'), 'answer': False}, {'text': L('دوای خواردن دەڵێم'), 'answer': True}]},
  {'id': 'q2', 'bookNo': 2, 'level': 'small', 'type': 'match', 'prompt': strip_no(L('٢. هەر وێنەیەک')),
   'pairs': [{'image': pic(11, 'icon-sun', 300, 'وێنەی یەکەم'), 'word': 'خۆر'}, {'image': pic(12, 'icon-apple', 300, 'وێنەی دووەم'), 'word': 'سێو'}, {'image': pic(13, 'icon-water', 300, 'وێنەی سێیەم'), 'word': 'ئاو'}],
   'words': ['ئاو', 'خۆر', 'سێو']},
  {'id': 'q3', 'bookNo': 3, 'level': 'big', 'type': 'fill', 'prompt': 'بۆشاییەکە پڕ بکەرەوە',
   'text': re.sub(r'\.{5,}', '{0}', val(L('٣. بۆشاییەکە'), 'بکەرەوە:')), 'answers': ['خوای گەورە'], 'bank': ['مرۆڤ', 'خوای گەورە', 'خۆر']},
  {'id': 'q4', 'bookNo': 4, 'level': 'big', 'type': 'write', 'prompt': q4, 'lines': 3}],
  homework=homework(L, 5), arabic=['الحمدُ لله', 'الحمد لله'])
dump('lessons/lesson-01.json', o)

# ---------- وانەی ١٢: دەستنوێژ ----------
L, o, S = base(12, pic(34, 'l12-story', 1200, 'ڕۆژان و دایکی لەلای دەستشۆرەکە'))
i0 = L.b.index('هەنگاوەکانی دەستنوێژ') + 1; steps = []
for j in range(10):
    t = strip_no(L.b[i0+j]); m = re.match(r'^(.*?)\s*([٠-٩]+ جار)$', t)
    st = {'number': j+1, 'text': m[1] if m else t}
    if m: st['times'] = m[2]
    st['image'] = pic(35+j, f'l12-step-{j+1:02d}', 500, f'وێنەی هەنگاوی {AR(j+1)}'); steps.append(st)
pts = points(L, 3)
for p, k, a in zip(pts, (45, 46, 47), ('ڕۆژان لەبەردەم دەرگا', 'ڕۆژان دەستی دەشوات', 'ڕۆژان بەلوعەکە دادەخات')): p['image'] = pic(k, f'l12-point-{k-44}', 500, a)
S += [{'id': f'steps-{a+1}', 'type': 'content', 'icon': 'bulb', 'title': 'هەنگاوەکانی دەستنوێژ', 'part': f'{AR(a+1)}–{AR(b)}', 'blocks': [{'type': 'steps', 'items': steps[a:b]}]} for a, b in ((0, 3), (3, 6), (6, 10))]
S += [{'id': 'ayah', 'type': 'content', 'icon': 'quran', 'title': L('ئایەتی قورئانی پیرۆز'), 'blocks': [ayah(L, 'سورەتی المائدة')]},
      {'id': 'dua', 'type': 'content', 'icon': 'page', 'title': L('دوعای دوای دەستنوێژ'), 'blocks': [hadith(L, '«أَشْهَدُ', True, 'پێغەمبەر ﷺ مژدەی')]},
      {'id': 'points', 'type': 'content', 'icon': 'star', 'title': L('پوختە و خاڵە'), 'blocks': [{'type': 'points', 'items': pts}]}]
f2 = strip_no(L('٢. دەستەکانم تا')); it = iter('01'); f2 = re.sub(r'\.{5,}', lambda m: '{%s}' % next(it), f2)
f3 = re.sub(r'\.{5,}', '{0}', strip_no(L('٣. مەسحی سەر')))
o.update(screens=S, exercises=[
  {'id': 'q1', 'bookNo': 1, 'level': 'small', 'type': 'order', 'prompt': strip_no(L('١. ڕیزی وێنەکان')), 'items': [
     {'text': t, 'order': r, 'image': pic(k, f'l12-order-{k-47}', 400, t)} for k, t, r in ((48, 'پێیەکان', 4), (49, 'دەموچاو', 2), (50, 'دەستەکان', 1), (51, 'دەست تا ئانیشک', 3))]},
  {'id': 'q2', 'bookNo': 2, 'level': 'big', 'type': 'fill', 'prompt': 'بۆشاییەکان پڕ بکەرەوە', 'text': f2, 'answers': ['ئانیشک', 'گوێزینگ (قولەپێ)'], 'bank': ['گوێزینگ (قولەپێ)', 'ئانیشک']},
  {'id': 'q3', 'bookNo': 3, 'level': 'big', 'type': 'fill', 'prompt': 'بۆشاییەکە پڕ بکەرەوە', 'text': f3, 'answers': ['١'], 'bank': ['٣', '١', '٢']}],
  homework=homework(L, 5, pic(53, 'l12-homework', 500, 'ڕۆژان و دایکی پێکەوە دەست دەشۆن')), arabic=['بسم الله'])
dump('lessons/lesson-12.json', o)

# ئایکۆنی ئەپ: ئەستێرەی بەشی سێیەمی کتێبەکە (نەک لۆگۆی نوێ)
s = Image.open(io.BytesIO(MEDIA['image77.png'])).convert('RGBA')
for size, frac, nm in ((192, .8, 'icon-192'), (512, .8, 'icon-512'), (512, .58, 'maskable-512'), (180, .72, 'apple-180')):
    bg = Image.new('RGB', (size, size), '#F8F6EF'); q = s.resize((int(size*frac),)*2, Image.LANCZOS); bg.paste(q, ((size-q.width)//2,)*2, q); bg.save(ROOT/f'icons/{nm}.png')
files = ['./'] + [f'{d}/{p.relative_to(ROOT/d).as_posix()}' for d in ('css','js','content','images','fonts','icons') for p in sorted((ROOT/d).rglob('*')) if p.is_file() and p.suffix != '.txt'] + ['index.html', 'manifest.webmanifest']
(ROOT/'precache.json').write_text(json.dumps(files, indent=0))
print('lessons', len(lessons), 'files', len(files))
