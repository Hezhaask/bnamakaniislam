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
                        'goals': L.goals(), 'file': f'content/lessons/lesson-{n:02d}.json'})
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


# ---------- یاریدەدەری وانەکانی تر ----------
TF = 'ڕاستە ✓ یان هەڵەیە ✗؟'
YN = ['بەڵێ', 'نەخێر']
def story(n, num, alt, caption=None, extra=None):
    return base(n, pic(num, f'l{n:02d}-story', 1200, alt))
def scr(id_, icon, title, *blocks, part=None):
    o = {'id': id_, 'type': 'content', 'icon': icon, 'title': title, 'blocks': list(blocks)}
    if part: o['part'] = part
    return o
T = lambda *p, **k: {'type': 'text', **k, 'paragraphs': list(p)}
def rng(L, title, k, strip=True, nth=0):
    i = [j for j, x in enumerate(L.b) if x == title][nth] + 1
    return [strip_no(x) if strip else x for x in L.b[i:i+k]]
nolist = lambda L, title, k: {'type': 'points', 'items': [{'text': x} for x in rng(L, title, k)]}
bullets = lambda L, title, k: {'type': 'bullets', 'items': [x.lstrip('• ').strip() for x in rng(L, title, k)]}
AY, HA, PO = 'ئایەتی قورئانی پیرۆز', 'فەرموودەی پێغەمبەر ﷺ', 'پوختە و خاڵە گرنگەکان'
def pts_scr(L): return scr('points', 'star', PO, {'type': 'points', 'items': points(L, 3)})
def ay_scr(L, *suras, mem=False): return scr('ayah', 'quran', AY, *[ayah(L, x, mem) for x in suras])
def ha_scr(L, *starts, title=HA, id_='hadith', mem=False, note=None): return scr(id_, 'page', title, *[hadith(L, x, mem) for x in starts])
def mem_scr(L):
    i = next(i for i, x in enumerate(L.b) if x.startswith('ئەزبەری دەکەم: '))
    return scr('memorize', 'star', val(L.b[i], 'ئەزبەری دەکەم:'), {'type': 'mem', 'text': L.b[i+1]})
def exq(L, no):
    """دەقی پرسیاری ژمارە no لە بەشی ڕاهێنانی کتێبەکەدا"""
    i = L.b.index('ئەستێرەی بچووک')
    return strip_no(next(x for x in L.b[i:] if x.startswith(AR(no) + '. ')))
class Ex(list):
    def __init__(s, L): s.L = L
    def add(s, no, level, type_, prompt=None, **k):
        q = exq(s.L, no)
        s.append({'id': f'q{no}', 'bookNo': no, 'level': level, 'type': type_, 'prompt': prompt or re.sub(r'\s*\.{5,}.*$', '', q), **k}); return s
    def tf(s, no, ans, labels=None):
        i = next(i for i, x in enumerate(s.L.b) if x.startswith(AR(no) + '. ') and i > s.L.b.index('ئەستێرەی بچووک')); it = []
        for x in s.L.b[i+1:]:
            if x.startswith('☐'): continue
            it.append(x)
            if len(it) == len(ans): break
        k = {'labels': labels} if labels else {}
        return s.add(no, 'small', 'truefalse', items=[{'text': t, 'answer': a} for t, a in zip(it, ans)], **k)
    def fill(s, no, answers, bank, prompt=None, own=True, **k):
        """own: بۆشاییەکە لەناو ڕستەدایە. ئەگینا پرسیارێکە و وەڵامەکەی هەڵدەبژێردرێت."""
        if not own: return s.add(no, 'big', 'choice', options=bank, answer=answers[0], **k)
        q = exq(s.L, no); q = q.split('بکەرەوە:', 1)[1].strip() if 'بکەرەوە:' in q else q
        it = iter(range(9)); q = re.sub(r'\.{5,}', lambda m: '{%d}' % next(it), q)
        return s.add(no, 'big', 'fill', prompt or 'بۆشاییەکە پڕ بکەرەوە', text=q, answers=answers, bank=bank, **k)
    def write(s, no, lines, model=None, **k):
        if model: k['model'] = model if isinstance(model, list) else [model]
        return s.add(no, 'big', 'write', lines=lines, **k)
    def words(s, no, items, **k):
        n = len(items); step = next(z for z in (2, 3, 5, 7) if n % z and z < n or n == 2)
        shuf = [items[(j * step + 1) % n] for j in range(n)]; assert sorted(shuf) == sorted(items)
        return s.add(no, 'big', 'order', items=[{'text': t, 'order': items.index(t) + 1} for t in shuf], **k)
    def pick(s, no, options, correct, need=None): return s.add(no, 'big', 'pick', options=options, answers=correct, need=need or len(correct))
QUOTED = re.compile(r'[«]([^«»]+)[»]')
KU = re.compile('[ێۆەڕڵڤپچژگیک]')
COMMON = ['سبحان ربي العظيم', 'سبحان ربي الأعلى', 'السلام عليكم', 'وعليكم السلام', 'الحمد لله الذي أحيانا', 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا', 'أعوذ بالله من الشيطان الرجيم',
          'اللهم افتح لي أبواب رحمتك', 'صلى الله عليه وسلم', 'الله أكبر', 'سبحان الله', 'الحمد لله', 'الحمدُ لله', 'بسم الله', 'غفرانك', 'السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ', '﴿ٱقۡرَأۡ﴾']
def save(n, o, S, E, L, circles=5, link=None, image=None):
    o['screens'] = S; o['exercises'] = list(E); o['homework'] = homework(L, circles, image)
    if link: o['homework']['link'] = link
    flat = json.dumps(o, ensure_ascii=False)
    ar = {m for m in QUOTED.findall(flat) if not KU.search(m) and re.search('[\u0621-\u064a]', m) and len(m) < 90} | {c for c in COMMON if c in flat}
    o['arabic'] = sorted(ar, key=len, reverse=True)
    dump(f'lessons/lesson-{n:02d}.json', o)
colorpics = lambda ids: [pic(k, f'color-{k}', 500, f'وێنەی {AR(j+1)} بۆ ڕەنگکردن') for j, k in enumerate(ids)]

# ---------- عەقیدە ----------
L, o, S = story(2, 15, 'ڕۆژان و دایکی لەسەر بان سەیری ئەستێرەکان دەکەن')
t = 'هەموو شتێک دروستکەرێکی هەیە'
S += [scr('learn', 'bulb', t, T(*rng(L, t, 2))), ay_scr(L, 'سورەتی الزمر', mem=True), pts_scr(L)]
E = Ex(L).tf(1, [False, True]); E.add(2, 'small', 'color', images=colorpics([11, 16, 17, 18]))
E.fill(3, ['دروستکەر'], ['چیا', 'دروستکەر', 'باخچە']).fill(4, ['سبحان الله'], ['بسم الله', 'سبحان الله', 'السلام عليكم'], own=False)
save(2, o, S, E, L)

L, o, S = story(3, 19, 'ڕۆژان و دایکی ئامادەی نوێژن')
t = 'پەرستن واتە چی؟'
S += [scr('learn', 'bulb', t, T(*rng(L, t, 2))), ay_scr(L, 'سورەتی الذاريات'), scr('ikhlas', 'quran', AY, ayah(L, 'سورەتی الإخلاص', True)), pts_scr(L)]
E = Ex(L).tf(1, [True, True]).write(2, 1, rng(L, PO, 1)).write(3, 3, rng(L, t, 1)).fill(4, ['أَحَدٌ'], ['ٱلصَّمَدُ', 'أَحَدٌ', 'يُولَدۡ'], ar=True)
save(3, o, S, E, L)

L, o, S = story(4, 20, 'شاری مەدینە و مزگەوتی پێغەمبەر ﷺ')
r = rng(L, 'پێغەمبەرەکەم ﷺ', 13, False)
S += [scr('learn', 'bulb', 'پێغەمبەرەکەم ﷺ', {'type': 'info', 'rows': [[r[j], r[j+1]] for j in range(0, 12, 2)]}, T(r[12], strong=True)),
      scr('ayah', 'quran', AY, ayah(L, 'سورەتی الأحزاب')), ha_scr(L, '«مَنْ صَلَّى'), pts_scr(L), mem_scr(L)]
E = Ex(L).tf(1, [True, False, True]).fill(2, ['ئامینە', 'عەبدوڵڵا'], ['مەککە', 'عەبدوڵڵا', 'ئامینە', 'مەدینە'], anyOrder=True).fill(3, ['دە'], ['سێ', 'پێنج', 'دە'])
save(4, o, S, E, L)

L, o, S = story(5, 21, 'ڕۆژان لە شوێنێکی پاک قورئان دەخوێنێتەوە')
t = 'ئەدەبەکانی خوێندنەوەی قورئان'
S += [scr('learn', 'bulb', t, nolist(L, t, 5)), ay_scr(L, 'سورەتی العلق', 'سورەتی النحل'), ha_scr(L, '«خَيْرُكُمْ'), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True]).fill(2, ['اقرأ'], ['الحمد', 'قل', 'اقرأ'], own=False).fill(3, ['أعوذ بالله من الشيطان الرجيم'], ['غفرانك', 'أعوذ بالله من الشيطان الرجيم', 'الحمد لله'], own=False)
save(5, o, S, E, L)

L, o, S = story(6, 22, 'بینایەک لەسەر پێنج ستوون')
t = 'پێنج ستوونەکەی ئیسلام'
S += [scr('learn', 'bulb', t, nolist(L, t, 5)), ha_scr(L, '«بُنِيَ'), pts_scr(L), mem_scr(L)]
five = [x.split(':')[0] for x in rng(L, t, 5)]
E = Ex(L).tf(1, [False, True]).words(2, five).fill(3, ['نوێژ'], ['زەکات', 'نوێژ', 'حەج'], own=False)
save(6, o, S, E, L)

L, o, S = story(7, 23, 'ڕۆژان لەلای جۆگەیەک کە بەردی پەڕینەوەی تێدایە')
t = 'شەش ستوونەکەی ئیمان'; six = rng(L, 'باوەڕ دەهێنم بە:', 6)
S += [scr('learn', 'bulb', t, T('باوەڕ دەهێنم بە:'), {'type': 'points', 'items': [{'text': x} for x in six]}), ha_scr(L, '«أَنْ تُؤْمِنَ'), pts_scr(L), mem_scr(L)]
E = Ex(L).tf(1, [True, True]).words(2, six).fill(3, ['جبریل'], ['مووسا', 'ئادەم', 'جبریل'], own=False)
save(7, o, S, E, L)

L, o, S = story(8, 24, 'کتێبێکی کراوە لەسەر هەور')
S += [scr('angels', 'bulb', 'فریشتەکان', bullets(L, 'فریشتەکان', 3), T(rng(L, 'فریشتەکان', 4)[3])), scr('prophets', 'bulb', 'پێغەمبەران', T(rng(L, 'پێغەمبەران', 1)[0])),
      ay_scr(L, 'سورەتی البقرة', 'سورەتی الانفطار'), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True]).pick(2, ['نووح', 'جبریل', 'ئیبراهیم', 'ڕۆژان', 'عیسا', 'ئادەم', 'مووسا'], ['نووح', 'ئیبراهیم', 'عیسا', 'ئادەم', 'مووسا'], 4)
E.write(3, 1, 'با هەمیشە کاری باش بکەم، تا فریشتەکان کاری باشم بنووسن!')
save(8, o, S, E, L)

L, o, S = story(9, 25, 'تەرازوویەک لەناو باخچەیەکدا')
t = 'ئەوەی دەیزانم'
S += [scr('learn', 'bulb', t, bullets(L, t, 4)), ay_scr(L, 'سورەتی الزلزلة'), pts_scr(L)]
E = Ex(L).tf(1, [False, True]).write(2, 3).write(3, 1, bullets(L, t, 4)['items'][3])
save(9, o, S, E, L, 7, 'stars')

# ---------- فیقه ----------
L, o, S = story(10, 27, 'ڕۆژان دەستەکانی بە ئاو و سابوون دەشوات')
t = 'چی پاک ڕادەگرم؟'; c3 = rng(L, t, 3)
S += [scr('learn', 'bulb', t, {'type': 'chips', 'items': c3}), ha_scr(L, '«الطُّهُورُ'), ay_scr(L, 'سورەتی البقرة'), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True]).fill(2, ['نیوە'], ['کەمێک', 'نیوە', 'هەموو']).write(3, 3, c3)
save(10, o, S, E, L, 7)

L, o, S = story(11, 28, 'ڕۆژان لەبەردەم دەرگایەکدا وەستاوە')
st = [{'number': j+1, 'text': x, 'image': pic(29+j, f'l11-step-{j+1}', 500, f'وێنەی هەنگاوی {AR(j+1)}')} for j, x in enumerate(rng(L, 'هەنگاوەکان', 5))]
S += [scr('steps-1', 'bulb', 'هەنگاوەکان', {'type': 'steps', 'items': st[:3]}, part='١–٣'), scr('steps-2', 'bulb', 'هەنگاوەکان', {'type': 'steps', 'items': st[3:]}, part='٤–٥'),
      ha_scr(L, '«اللَّهُمَّ إِنِّي', title='دوعای چوونە ژوورەوەی ئاودەست', id_='dua1'), ha_scr(L, '«غُفْرَانَكَ»', title='دوعای هاتنە دەرەوە', id_='dua2'), pts_scr(L), mem_scr(L)]
E = Ex(L).tf(1, [True, False, True]).fill(2, ['غفرانك'], ['بسم الله', 'الله أكبر', 'غفرانك'], own=False).write(3, 1, ask=True)
save(11, o, S, E, L)

L, o, S = story(13, 54, 'دەرگای ئاودەست و جێگای خەوتن')
t = 'ئەمانە دەستنوێژ دەشکێنن'; k3 = rng(L, t, 3); after = L('دوای ئەمانە، ئەگەر')
S += [scr('learn', 'bulb', t, {'type': 'points', 'items': [{'text': x} for x in k3]}, T(after, strong=True)), ay_scr(L, 'سورەتی المائدة'), ha_scr(L, '«لاَ تُقْبَلُ'), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True, False], YN).pick(2, [k3[1], 'خواردنی سێو', k3[2], 'قسەکردن لەگەڵ هاوڕێ', k3[0]], k3).write(3, 1, after)
E[0]['prompt'] = 'ئەمە دەستنوێژ دەشکێنێت؟'
save(13, o, S, E, L)

L, o, S = story(14, 55, 'خۆر لە هەڵهاتنەوە تا ئاوابوون')
r = rng(L, 'پێنج نوێژەکە', 24, False); names = [r[4+4*j] for j in range(5)]
S += [scr('learn', 'bulb', 'پێنج نوێژەکە', {'type': 'table', 'head': r[:4], 'rows': [r[4+4*j:8+4*j] for j in range(5)], 'arabicCol': 1}, T(L('کۆی ڕکاتەکان لە ڕۆژێکدا'), strong=True)), ay_scr(L, 'سورەتی النساء'), pts_scr(L)]
E = Ex(L); E.add(1, 'small', 'match', pairs=[{'left': 'بەیانی', 'word': '٢'}, {'left': 'ئێوارە', 'word': '٣'}, {'left': 'نیوەڕۆ', 'word': '٤'}], words=['٣', '٤', '٢'])
E.words(2, names).fill(3, ['١٧'], ['١٥', '١٧', '٢٠'], own=False)
save(14, o, S, E, L, 5, 'stars')

L, o, S = base(15, pic(56, 'l15-story', 700, 'حاڵەتی وەستان لە نوێژدا'))
assert L('دوو حاڵەتی نوێژ') == S[1]['blocks'][0]['paragraphs'].pop(); S[1]['blocks'][1]['caption'] = L('دوو حاڵەتی نوێژ')
S[1]['blocks'][1:] = [{'type': 'pair', 'images': [S[1]['blocks'][1], pic(57, 'l15-story-2', 700, 'حاڵەتی دانیشتن لە نوێژدا')], 'caption': S[1]['blocks'][1].pop('caption')}]
del S[1]['blocks'][1]['images'][0]['type']
PRAY = {58: 'stand', 59: 'takbir', 60: 'qiyam', 61: 'ruku', 62: 'rise', 63: 'sujud', 64: 'sit'}; same = {65: 63, 66: 60, 67: 64}
pray = lambda k, alt: pic(same.get(k, k), 'pray-' + PRAY[same.get(k, k)], 500, alt)
tt = 'هەنگاوەکانی نوێژی دوو ڕکاتی'
st = [{'number': j+1, 'text': re.sub(r'^\t', '', x), 'image': pray(58+j, f'وێنەی هەنگاوی {AR(j+1)}')} for j, x in enumerate(rng(L, tt, 10))]
S += [scr(f'steps-{q+1}', 'bulb', tt, {'type': 'steps', 'items': st[a:b]}, part=f'{AR(a+1)}–{AR(b)}') for q, (a, b) in enumerate(((0, 3), (3, 6), (6, 10)))]
h2 = hadith(L, '«أُمِرْتُ', False, 'حەوت ئەندامەکە:')
S += [ha_scr(L, '«صَلُّوا'), scr('hadith2', 'page', HA, h2), pts_scr(L)]
E = Ex(L); E.add(1, 'small', 'order', items=[{'text': '', 'order': r_, 'image': pray(k, f'وێنەی {AR(j+1)}')} for j, (k, r_) in enumerate(((63, 3), (59, 1), (61, 2), (64, 4)))])
E.fill(2, ['الله أكبر', 'سەلام'], ['بسم الله', 'سەلام', 'الله أكبر'], prompt='وەڵامی دوو پرسیارەکە لە شوێنی خۆیان دابنێ')
E.pick(3, ['دوو دەست', 'پشت', 'ناوچەوان لەگەڵ لووت', 'پەنجەی هەردوو پێ', 'هەردوو گوێ', 'دوو ئەژنۆ'], ['دوو دەست', 'ناوچەوان لەگەڵ لووت', 'پەنجەی هەردوو پێ', 'دوو ئەژنۆ'])
E.add(4, 'big', 'choice', options=['سەرم', 'ئەژنۆکانم', 'زەوی'], answer='ئەژنۆکانم')
save(15, o, S, E, L)

L = Lesson(16); o = {'id': 16, 'audio': 'audio/lesson-16.mp3'}; i = next(i for i, x in enumerate(L.b) if x.startswith('چیرۆک:'))
S = [{'id': 'goal', 'type': 'goal', 'title': 'فێر دەبم', 'goals': L.goals()}, scr('story', 'book', L.b[i], T(L.b[i+1]))]
z = rng(L, 'زیکرەکانی نوێژ', 15, False); j = 0; Z = []
for q, k in enumerate((59, 60, 61, 62, 63, 64)):
    it = {'name': z[j], 'image': pray(k, z[j]), 'text': z[j+1]}; j += 2
    if '·' in z[j]: it['note'] = z[j]; j += 1
    m = re.match(r'^(.*?) \((٣ جار)\)$', it['text'])
    if m: it['text'], it['times'] = m[1], m[2]
    it['kurdish'] = bool(KU.search(it['text'])); Z.append(it)
S += [scr('zikr-1', 'bulb', 'زیکرەکانی نوێژ', {'type': 'zikr', 'items': Z[:3]}, part='١–٣'), scr('zikr-2', 'bulb', 'زیکرەکانی نوێژ', {'type': 'zikr', 'items': Z[3:]}, part='٤–٦'),
      ha_scr(L, '«التَّحِيَّاتُ', title='تەشەهود', id_='tashahhud'), ha_scr(L, '«اللَّهُمَّ صَلِّ', title='سەڵاواتی ئیبراهیمی', id_='salawat'), scr('salam', 'bulb', 'سەلامدانەوە', T(L('لە کۆتایی نوێژدا'))), pts_scr(L)]
E = Ex(L); E.add(1, 'small', 'match', pairs=[{'left': 'ڕکووع', 'word': 'سبحان ربي العظيم'}, {'left': 'سوجدە', 'word': 'سبحان ربي الأعلى'}, {'left': 'دەستپێک', 'word': 'الله أكبر'}], words=['الله أكبر', 'سبحان ربي العظيم', 'سبحان ربي الأعلى'], ar=True)
E.fill(2, [Z[5]['text']], [Z[4]['text'], Z[5]['text'], Z[0]['text']], own=False, ar=True).add(3, 'big', 'choice', options=[Z[3]['text'], Z[2]['text'], Z[0]['text']], answer=Z[3]['text'], ar=True)
save(16, o, S, E, L)

L, o, S = story(17, 74, 'ڕۆژان و دایکی بەرەو مزگەوت دەڕۆن')
t = 'ئەدەبەکانی مزگەوت'
S += [scr('learn', 'bulb', t, nolist(L, t, 6)), ha_scr(L, '«اللَّهُمَّ افْتَحْ', title='دوعای مزگەوت', id_='dua', mem=True), ha_scr(L, '«إِذَا دَخَلَ'), pts_scr(L)]
E = Ex(L).tf(1, [False, True, True]).write(2, 3, rng(L, t, 6))
save(17, o, S, E, L)

L, o, S = story(18, 75, 'سفرەی بەربانگ')
t = 'ڕۆژوو واتە چی؟'; d = rng(L, t, 3); t2 = 'هاوەڵان چۆن منداڵەکانیان ڕادەهێنا؟'
S += [scr('learn', 'bulb', t, T(d[0]), {'type': 'bullets', 'items': [x.lstrip('• ') for x in d[1:]]}), ay_scr(L, 'سورەتی البقرة'), ha_scr(L, '«تَسَحَّرُوا'), scr('sahaba', 'book', t2, T(rng(L, t2, 1)[0])), pts_scr(L)]
E = Ex(L).tf(1, [False, True, True]).write(2, 1, 'لە بەرەبەیانەوە تا ئاوابوونی خۆر').fill(3, ['ڕەمەزان'], ['شەعبان', 'ڕەمەزان', 'شەوال'], own=False)
save(18, o, S, E, L)

L = Lesson(19); o = {'id': 19, 'audio': 'audio/lesson-19.mp3'}; i = next(i for i, x in enumerate(L.b) if x.startswith('چیرۆک:'))
S = [{'id': 'goal', 'type': 'goal', 'title': 'فێر دەبم', 'goals': L.goals()}, scr('story', 'book', L.b[i], T(L.b[i+1], L.b[i+2]))]
hj = rng(L, 'حەج', 2, False)
S += [scr('zakat', 'bulb', 'زەکات', T(rng(L, 'زەکات', 1)[0]), ayah(L, 'سورەتی التوبة')), scr('hajj', 'bulb', 'حەج', T(hj[0]), {'type': 'image', **pic(76, 'l19-kaaba', 1200, 'کەعبە لە مەککە'), 'caption': hj[1]}), scr('ayah', 'quran', AY, ayah(L, 'سورەتی آل عمران')), pts_scr(L)]
E = Ex(L).tf(1, [True, False]).write(2, 1, rng(L, PO, 1)).fill(3, ['مەککە'], ['هەولێر', 'مەدینە', 'مەککە'], own=False)
save(19, o, S, E, L)

# ---------- ئەخلاق ----------
L, o, S = story(20, 78, 'ڕۆژان لە چێشتخانەدا لەگەڵ دایکی قسە دەکات')
t = 'ڕاستگۆیی چییە؟'
S += [scr('learn', 'bulb', t, T(*rng(L, t, 2))), ha_scr(L, '«إِنَّ الصِّدْقَ'), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True], YN).fill(2, ['بەهەشت'], ['بازاڕ', 'بەهەشت', 'قوتابخانە'], own=False).write(3, 1)
E[0]['prompt'] = 'ئەم کچە ڕاستگۆیە؟'
save(20, o, S, E, L)

L, o, S = story(21, 79, 'ڕۆژان چا بۆ دایک و باوکی دەهێنێت')
t = 'چۆن ڕێزی دایک و باوکم دەگرم؟'; dua = L('﴿رَّبِّ')
S += [scr('learn', 'bulb', t, nolist(L, t, 5)), ay_scr(L, 'سورەتی الإسراء'), mem_scr(L), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True], YN).write(2, 3).words(3, dua.strip('﴿﴾').split(), ar=True)
E[0]['prompt'] = 'ئەم کارە باشە؟'
save(21, o, S, E, L)

L, o, S = story(22, 80, 'ڕۆژان ئاو بۆ پشیلەیەک دادەنێت')
S += [ha_scr(L, '«الرَّاحِمُونَ'), scr('hadith2', 'page', HA, hadith(L, '«فِي كُلِّ')), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True], YN).fill(2, ['میهرەبانەکان'], ['دەوڵەمەندەکان', 'میهرەبانەکان', 'جووتیارەکان'], own=False).write(3, 2)
E[0]['prompt'] = 'ئەمە میهرەبانییە؟'
save(22, o, S, E, L)

L, o, S = story(23, 81, 'دەستێک نان لە قاپێک دەخوات')
t = 'ئەدەبەکانی خواردن'
S += [scr('learn', 'bulb', t, nolist(L, t, 6)), ha_scr(L, '«يَا غُلاَمُ'), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True]).pick(2, ['بە دەستی ڕاست بخۆ', 'زوو بخەوە', 'بسم الله بکە', 'بە دەستی چەپ بخۆ', 'لە بەردەمی خۆتەوە بخۆ'], ['بە دەستی ڕاست بخۆ', 'بسم الله بکە', 'لە بەردەمی خۆتەوە بخۆ']).write(3, 1, ask=True)
save(23, o, S, E, L, 3)

L, o, S = story(24, 82, 'ڕۆژان لە جێگاکەیدا خەوتووە')
t = 'ئەدەبەکانی خەوتن'
S += [scr('learn', 'bulb', t, nolist(L, t, 5)), ha_scr(L, '«بِاسْمِكَ', title='دوعای خەوتن', id_='dua1', mem=True), ha_scr(L, '«الْحَمْدُ', title='دوعای هەستانەوە', id_='dua2', mem=True), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True]).words(2, L('«بِاسْمِكَ').strip('«»').split(), ar=True).write(3, 2, rng(L, t, 5))
save(24, o, S, E, L)

L, o, S = story(25, 83, 'ڕۆژان و باوکی بە گوندەکەدا دەڕۆن')
t = 'سڵاوی ئیسلامی'; r = rng(L, t, 5, False)
S += [scr('learn', 'bulb', t, {'type': 'zikr', 'items': [{'name': r[0], 'text': r[1]}, {'name': r[2], 'text': r[3]}]}, T(r[4])), ay_scr(L, 'سورەتی النساء'), ha_scr(L, '«أَوَلاَ'), pts_scr(L)]
E = Ex(L); E.add(1, 'small', 'match', pairs=[{'left': 'السلام عليكم', 'word': 'وعليكم السلام'}, {'left': 'پێش خواردن', 'word': 'بسم الله'}], words=['بسم الله', 'وعليكم السلام'], ar=True)
w = r[1].split(); E.words(2, [w[0], w[1], ' '.join(w[2:4]), w[4]], ar=True).fill(3, ['خۆشەویستی'], ['بێدەنگی', 'خۆشەویستی', 'دووری'], own=False)
save(25, o, S, E, L)

L, o, S = story(26, 84, 'ڕۆژان لە نێوان باخچەی گوڵ و دڕکدا')
r = rng(L, 'زمانی من', 2, False); gd, bd = [x.split(k, 1)[1].strip() for x, k in zip(r, ('قسەی باش', 'قسەی خراپ'))]
S += [scr('learn', 'bulb', 'زمانی من', {'type': 'compare', 'good': {'title': 'قسەی باش', 'text': gd}, 'bad': {'title': 'قسەی خراپ', 'text': bd}}), ha_scr(L, '«مَنْ كَانَ'), pts_scr(L)]
E = Ex(L); E.add(1, 'small', 'truefalse', labels=['سەوز', 'سوور'], paint=True, items=[{'text': t_, 'answer': a} for t_, a in (('سوپاس', True), ('درۆ', False), ('ببورە', True), ('جنێو', False), ('سڵاو', True))])
E.write(2, 3, gd).write(3, 1)
save(26, o, S, E, L)

L, o, S = story(27, 85, 'ڕۆژان و ژینۆ پێکەوە دەخوێنن')
t = 'هاوڕێی باش...'
S += [scr('learn', 'bulb', t, bullets(L, t, 4)), ha_scr(L, '«مَثَلُ'), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True], YN).write(2, 3, bullets(L, t, 4)['items']).write(3, 1)
E[0]['prompt'] = 'ئەمە هاوڕێی باشە؟'
save(27, o, S, E, L)

L, o, S = story(28, 86, 'ڕۆژان جانتای داپیرەیەک هەڵدەگرێت')
t = 'دەتوانم یارمەتی بدەم...'
S += [ha_scr(L, '«وَاللَّهُ'), scr('learn', 'bulb', t, {'type': 'bullets', 'items': rng(L, t, 3)}), pts_scr(L)]
E = Ex(L).tf(1, [True, False, True], YN).write(2, 2, rng(L, t, 2))
E[0]['prompt'] = 'ئەمە یارمەتیدانە؟'
save(28, o, S, E, L)

L, o, S = story(29, 87, 'قورئانێک لەسەر ڕەحلە و بەرماڵێک')
t = 'بەرنامەی ڕۆژانەی من'; r = [x for x in rng(L, t, 14, False) if x[0] not in '☐✓']; r = r[:8]
S += [ha_scr(L, '«اقْرَءُوا'), scr('learn', 'bulb', t, {'type': 'table', 'head': r[:2], 'rows': [r[j:j+2] for j in (2, 4, 6)]}), pts_scr(L)]
E = Ex(L); E.add(1, 'small', 'color', images=colorpics([88, 89, 90])); E.write(2, 1, rng(L, PO, 1)).write(3, 1)
save(29, o, S, E, L, 5, 'stars')

# ---------- وانەی ١ و ١٢ بە هەمان شێوە ----------
for n_ in (1, 12):
    f = ROOT/f'content/lessons/lesson-{n_:02d}.json'; x = json.loads(f.read_text('utf-8')); flat = json.dumps(x, ensure_ascii=False)
    x['arabic'] = sorted(set(x['arabic']) | {c for c in COMMON if c in flat}, key=len, reverse=True); dump(f'lessons/lesson-{n_:02d}.json', x)

# ---------- پاشکۆی یەکەم: ئەزبەرکردن ----------
a = next(i for i, x in enumerate(P) if x.startswith('پاشکۆی یەکەم')); b_ = next(i for i, x in enumerate(P) if x.startswith('پاشکۆی دووەم')); c_ = next(i for i, x in enumerate(P) if x.startswith('پاشکۆی سێیەم')); x_ = P.index('تاقیکردنەوەی گشتی')
A = [x for x in P[a:b_] if x not in ('☐', '✓')]
zi = A.index('زیکرە ڕۆژانەکانم'); zt = A[zi+1:]; end_ = zt.index('خشتەی سورەتە ئەزبەرکراوەکانم')
rows = zt[2:end_]; assert len(rows) == 20, rows
su = [x.replace('☐', '').strip() for x in zt[end_+1:]]
dump('memorize.json', {'title': val(A[0], ':'), 'intro': A[1], 'suras': [{'name': A[2+2*j], 'text': A[3+2*j]} for j in range(6)],
  'zikrTitle': A[zi], 'zikr': [{'when': rows[j], 'text': rows[j+1]} for j in range(0, 20, 2)], 'listTitle': zt[end_], 'list': su[:12], 'note': su[12]})
assert len(su) == 13, su

# ---------- پاشکۆی دووەم: خشتەی ئەستێرە ----------
B = P[b_:c_]; k = B.index('کار')
dump('stars.json', {'title': val(B[0], ':'), 'intro': B[1].split(' .')[0] + '.', 'days': B[k+1:k+8], 'tasks': B[k+8:k+17]})
assert B[k+16] == 'یارمەتیدانی دایکم', B[k:k+18]

# ---------- تاقیکردنەوە ----------
X = P[x_:]; opts = lambda s_: [y.strip() for y in s_.split('☐') if y.strip()]
ans = ['خوای گەورە', 'مەککە', 'اقرأ', '٦', 'جبریل', '٢', 'سبحان ربي الأعلى', 'غفرانك', 'بسم الله', 'فرۆشیاری بۆنی خۆش', True, False, True, True, True, True, 'ٱلۡعَٰلَمِينَ', 'پێنج', 'أَمُوتُ', 'براکەی']
frm = [1, 4, 5, 7, 8, 14, 16, 11, 23, 27, 10, 23, 13, 20, 19, 19, 1, 6, 24, 28]
bank = {17: ['ٱلۡفَلَقِ', 'ٱلۡعَٰلَمِينَ', 'ٱلنَّاسِ'], 18: ['سێ', 'شەش', 'پێنج'], 19: ['أَعُوذُ', 'أَمُوتُ', 'أَسْأَلُكَ'], 20: ['دراوسێکەی', 'براکەی', 'هاوڕێکەی']}
Q = []
for n in range(1, 21):
    i = next(i for i, y in enumerate(X) if y.startswith(AR(n) + '. ')); q = {'no': n, 'lesson': frm[n-1]}
    if n <= 10: q.update(type='choice', text=strip_no(X[i]), options=opts(X[i+1])); assert ans[n-1] in q['options'], q
    elif n <= 16: q.update(type='truefalse', text=strip_no(X[i]))
    else: q.update(type='fill', text=re.sub(r'\.{5,}', '{0}', strip_no(X[i])), options=bank[n])
    q['answer'] = ans[n-1]
    if n in (7, 8, 17, 19): q['ar'] = True
    Q.append(q)
gr = next(y for y in X if y.startswith('زۆر باش (')); gp = X.index('ڕێنمایی دایک و باوک'); cp = X.index('بڕوانامەی تەواوکردن')
g = [y.strip() for y in gr.split('·')]
dump('exam.json', {'title': X[0], 'parts': [{'from': 1, 'title': next(y for y in X if y.startswith('یەکەم: '))}, {'from': 11, 'title': next(y for y in X if y.startswith('دووەم: '))}, {'from': 17, 'title': next(y for y in X if y.startswith('سێیەم: '))}],
  'questions': Q, 'grades': [{'min': 17, 'label': g[0].split(' (')[0], 'text': g[0]}, {'min': 12, 'label': g[1].split(' (')[0], 'text': g[1]}, {'min': 0, 'label': g[2].split(' (')[0], 'text': g[2]}], 'certificateMin': 12,
  'certificate': {'publisher': X[cp-1], 'title': X[cp], 'line1': X[cp+1], 'line2': X[cp+3], 'book': X[cp+4], 'grade': 'پلە', 'year': 'ساڵی خوێندن', 'teacher': 'مامۆستا', 'manager': 'بەڕێوەبەری بنکە'}})

# ---------- دایک و باوک ----------
G = X[gp:cp-1]; W = P.index('بۆ دایکان و مامۆستایان')
def growing():
    C = P[c_:x_]; at = lambda t: C.index(t); MARK = 'پێویستی بە پێداچوونەوەی زانستی'
    f = lambda a, b: [strip_no(y.replace(MARK, '').strip()) for y in C[a:b] if y.replace(MARK, '').strip()]
    h1 = at('پێغەمبەر ﷺ بە دایکمان عائیشەی فەرموو'); h2_ = at('عائیشە، خوای لێ ڕازی بێت، دەفەرموێت')
    s1, s2, s3 = at('پێگەیشتن (بلوغ) واتە چی؟'), at('نیشانەکانی پێگەیشتن لە کچاندا'), at('سووڕی مانگانە (حەیض)'); s4 = at('کاتێک دەستی پێکرد، چی بکەم؟')
    had = lambda i: {'type': 'hadith', 'text': C[i+1], 'meaning': val(C[i+2], 'واتا:')}
    e1 = had(h1); e1['note'] = C[h1+3]; e1['source'] = C[h1+4]; e2 = had(h2_); e2['source'] = C[h2_+3]; n2 = f(s2+1, s3)
    return {'title': val(C[0], ':'), 'forParents': C[2], 'image': {**pic(91, 'growing', 1200, 'ڕۆژان و دایکی ئاو دەدەن بە گوڵ'), 'caption': C[3]},
      'sections': [{'title': C[s1], 'blocks': [T(*f(s1+1, s2))]}, {'title': C[s2], 'blocks': [{'type': 'points', 'items': [{'text': y} for y in n2[:3]]}, T(*n2[3:])]},
        {'title': C[s3], 'blocks': [T(*f(s3+1, h1))]}, {'title': C[h1], 'blocks': [e1]}, {'title': C[s4], 'blocks': [{'type': 'points', 'items': [{'text': y} for y in f(s4+1, h2_)]}]},
        {'title': C[h2_], 'blocks': [e2]}, {'title': 'تێبینی', 'blocks': [T(*f(at('تێبینی:')+1, len(C)))]}]}
tips = [strip_no(y) for y in G[2:9]]; assert len(tips) == 7
dump('parents.json', {'title': G[0], 'intro': G[1], 'tips': tips, 'howTitle': P[W], 'how': P[W+1], 'showGrowingUp': False, 'growingUpTitle': growing()['title'], 'growingUpFile': 'content/growing-up.json'})
dump('growing-up.json', growing())
bk = json.loads((ROOT/'content/book.json').read_text('utf-8'))
load = lambda n: json.loads((ROOT/f'content/{n}.json').read_text('utf-8'))
bk.update(family=pic(8, 'family', 1200, 'بنەماڵەی ڕۆژان'), starsTitle=load('stars')['title'], memorizeTitle=load('memorize')['title'], examTitle=load('exam')['title'])
dump('book.json', bk)

# ئایکۆنی ئەپ: ڕۆژان و کتێبەکەی، بڕاو لە وێنەی بەرگی کتێبەکە (x, y, درێژیی لا)
s = Image.open(io.BytesIO(MEDIA['image2.jpg'])).convert('RGB')
for nm, size, (x, y, w) in (('app-192', 192, (288, 262, 500)), ('app-512', 512, (288, 262, 500)), ('app-apple-180', 180, (288, 262, 500)), ('app-maskable-512', 512, (208, 190, 650))):
    s.crop((x, y, x + w, y + w)).resize((size, size), Image.LANCZOS).save(ROOT/f'icons/{nm}.png', optimize=True)
files = ['./'] + [f'{d}/{p.relative_to(ROOT/d).as_posix()}' for d in ('css','js','content','images','fonts','icons') for p in sorted((ROOT/d).rglob('*')) if p.is_file() and p.suffix != '.txt' and (p.name != 'growing-up.json' or load('parents')['showGrowingUp'])] + ['index.html', 'manifest.webmanifest']
(ROOT/'precache.json').write_text(json.dumps(files, indent=0))
print('lessons', len(lessons), 'files', len(files))
