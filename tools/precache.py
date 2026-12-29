"""precache.json بۆ هەر سێ کتێبەکە نوێ دەکاتەوە. دوای زیادکردن یان سڕینەوەی هەر فایلێک: python3 tools/precache.py"""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def files(d, *subs):
    out = []
    for s in subs:
        for p, ds, fs in os.walk(os.path.join(R, d, s)):
            ds.sort()
            out += [os.path.relpath(os.path.join(p, f), os.path.join(R, d)).replace(os.sep, '/') for f in sorted(fs) if not f.endswith('.txt') and not f.startswith('.')]
    return out
def write(d, lst):
    with open(os.path.join(R, d, 'precache.json'), 'w', encoding='utf-8') as f: f.write('[\n' + ',\n'.join(json.dumps(x) for x in lst) + '\n]\n')
    print(d or 'book1', len(lst))
YOUTH = {'js/youth.js', 'js/search.js', 'css/youth.css', 'content/ui-youth.json'}
one = [f for f in files('', 'books', 'css', 'js', 'content', 'fonts', 'icons', 'images') if f not in YOUTH and f != 'content/growing-up.json']
write('', ['./', 'index.html', 'manifest.webmanifest'] + one)
shared = [f'../{f}' for f in files('', 'css', 'js', 'fonts') if f not in ('js/app.js', 'js/pages.js', 'js/hub.js')] + ['../content/ui.json', '../content/ui-youth.json']
for b in ('book2', 'book3'): write(b, ['./', 'index.html', 'manifest.webmanifest'] + shared + files(b, 'content', 'icons', 'images'))
