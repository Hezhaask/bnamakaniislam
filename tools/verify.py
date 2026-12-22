"""هەموو دەقێکی کتێب لە JSON ـەکاندا پیت بە پیت (بە حەرەکەوە) لەگەڵ DOCX بەراورد دەکات.
بەکارهێنان: python3 tools/verify.py <book.docx>"""
import sys, json, re, pathlib, docx
from docx.oxml.ns import qn
ROOT = pathlib.Path(__file__).resolve().parent.parent
paras = [''.join(e.text or '' for e in p.iter(qn('w:t'))) for p in docx.Document(sys.argv[1]).element.body.iter(qn('w:p'))]
WHOLE = {re.sub(r'\.{5,}', '…', p).replace('دەکێشم .', 'دەکێشم.').strip() for p in paras}
SKIP = {'src','alt','audio','file','id','key','type','icon','color','level','part','bank','options','labels','from','grade','year','teacher','manager','labels','arabic','source_file','growingUpFile','link'}  # دەقی ئەپ، نەک کتێب
ok = bad = holy = 0; miss = []
def check(s, path, exact=False):
    global ok, bad
    t = re.sub(r'\{\d\}', '…', s)
    if s.startswith('وەڵامی دوو پرسیارەکە لە شوێنی'): return  # ڕێنمایی ئەپ
    if (t in WHOLE) if exact else any(t in p for p in WHOLE): ok += 1
    else: bad += 1; miss.append((path, s))
def walk(o, path, holytext=False):
    global holy
    if isinstance(o, dict):
        h = o.get('type') in ('ayah', 'hadith')
        for k, v in o.items():
            if k in SKIP and not (k == 'type'): continue
            if k == 'type': continue
            if h and k == 'text': holy += 1; check(v, f'{path}.{k}', True); continue
            walk(v, f'{path}.{k}')
    elif isinstance(o, list):
        for i, v in enumerate(o): walk(v, f'{path}[{i}]')
    elif isinstance(o, str): check(o, path)
for f in [ROOT/'content/book.json', *[ROOT/f'content/{n}.json' for n in ('memorize','stars','exam','parents','growing-up') if (ROOT/f'content/{n}.json').exists()], *sorted((ROOT/'content/lessons').glob('*.json'))]: walk(json.loads(f.read_text('utf-8')), f.name)
print(f'یەکسان: {ok} | جیاواز: {bad} | ئایەت و فەرموودە (تەواوی بڕگە): {holy}')
for m in miss: print('  ✗', *m)
# ژمارەی پرسیارەکان: هەر پرسیارێکی ژمارەداری کتێب دەبێت لە JSON ـدا هەبێت
P = [p.strip() for p in paras if p.strip()]
heads = [i for i, s in enumerate(P) if re.match(r'^بەشی .+وانەی \S+$', s)] + [next(i for i, s in enumerate(P) if s.startswith('پاشکۆی یەکەم'))]
AR = '٠١٢٣٤٥٦٧٨٩'; total = 0
for n in range(29):
    b = P[heads[n]:heads[n+1]]; b = b[b.index('ئەستێرەی بچووک'):]; big = b.index('ئەستێرەی گەورە'); b = b[:next(i for i, x in enumerate(b) if x.startswith('ئەرکی ماڵەوە'))]
    want = [(int(''.join(str(AR.index(c)) for c in re.match(r'^([٠-٩]+)\. ', s)[1])), 'small' if i < big else 'big') for i, s in enumerate(b) if re.match(r'^[٠-٩]+\. ', s)]
    L = json.loads((ROOT/f'content/lessons/lesson-{n+1:02d}.json').read_text('utf-8'))
    got = [(e['bookNo'], e['level']) for e in L['exercises']]
    if want != got: bad += 1; print('  ✗ پرسیار', n+1, want, got)
    total += len(got)
    for e in L['exercises']:
        if e['type'] == 'fill': assert all(a in e['bank'] for a in e['answers']), (n+1, e)
        if e['type'] in ('choice',): assert e['answer'] in e['options'], (n+1, e)
        if e['type'] == 'pick': assert all(a in e['options'] for a in e['answers']) and e['need'] <= len(e['answers'])
print('وانە: 29 | پرسیاری وانەکان:', total, '| پرسیاری تاقیکردنەوە:', len(json.loads((ROOT/'content/exam.json').read_text('utf-8'))['questions']))
sys.exit(bool(bad))
