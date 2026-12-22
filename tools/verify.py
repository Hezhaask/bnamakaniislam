"""هەموو دەقێکی کتێب لە JSON ـەکاندا پیت بە پیت (بە حەرەکەوە) لەگەڵ DOCX بەراورد دەکات.
بەکارهێنان: python3 tools/verify.py <book.docx>"""
import sys, json, re, pathlib, docx
from docx.oxml.ns import qn
ROOT = pathlib.Path(__file__).resolve().parent.parent
paras = [''.join(e.text or '' for e in p.iter(qn('w:t'))) for p in docx.Document(sys.argv[1]).element.body.iter(qn('w:p'))]
WHOLE = {re.sub(r'\.{5,}', '…', p).strip() for p in paras}
SKIP = {'src','alt','audio','file','id','key','type','icon','color','level','part','bank'}  # دەقی ئەپ، نەک کتێب
ok = bad = holy = 0; miss = []
def check(s, path, exact=False):
    global ok, bad
    t = re.sub(r'\{\d\}', '…', s)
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
for f in [ROOT/'content/book.json', *sorted((ROOT/'content/lessons').glob('*.json'))]: walk(json.loads(f.read_text('utf-8')), f.name)
print(f'یەکسان: {ok} | جیاواز: {bad} | ئایەت و فەرموودە (تەواوی بڕگە): {holy}')
for m in miss: print('  ✗', *m)
sys.exit(bool(bad))
