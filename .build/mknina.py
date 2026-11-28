#!/usr/bin/env python3
"""Rigjeneron (ose verifikon) figurën e Ninës që futet brenda `.build/nina.js` si data-URI.

Pse brenda skedarit dhe jo si aset i jashtëm: faqja publikohet si 10 skedarë dhe nuk
ka CDN as `http(s)://` në figurë — prandaj avatari vjen i koduar me base64 një herë të
vetme (ndryshuesja CSS `--nina-face`) dhe përdoret nga koka, flluskat dhe butoni nxitës.

Burimi:  .build/nina-avatar.png   (1024×1024, e gjeneruar nga vegla e imazheve)
Procesi: 192×192 LANCZOS → 96 ngjyra (FASTOCTREE) → PNG i optimizuar → base64
Përdorimi: python3 .build/mknina.py          # shkruan ndryshuesen ne .build/nina.js
           python3 .build/mknina.py --check  # vetëm krahason (për radhën e kontrollit)
Dalja: 0 = përputhet (ose u shkrua); 1 = ndryshim ose mungesë burimi.
"""
import base64
import io
import re
import sys
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PNG = os.path.join(ROOT, '.build', 'nina-avatar.png')
JS = os.path.join(ROOT, '.build', 'nina.js')
VAR = '--nina-face:url(data:image/png;base64,%s)}'


def make_uri():
    from PIL import Image
    im = Image.open(PNG).convert('RGBA').resize((192, 192), Image.LANCZOS)
    im = im.quantize(colors=96, method=Image.FASTOCTREE).convert('RGBA')
    buf = io.BytesIO()
    im.save(buf, format='PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()


def current_uri(txt):
    m = re.search(r'--nina-face:url\((data:image/png;base64,[0-9A-Za-z+/=]+)\)', txt)
    return m.group(1) if m else ''


def main():
    check = '--check' in sys.argv[1:]
    if not os.path.exists(PNG):
        print('mungon burimi: .build/nina-avatar.png')
        return 1
    want = make_uri()
    txt = io.open(JS, encoding='utf-8').read()
    have = current_uri(txt)
    n = len(re.findall(r'data:image/png;base64,', txt))
    if have == want:
        print('  figura e Ninës: 1:1 me burimin (%d kark base64 · %d herë në skedar)' % (len(want), n))
        return 0
    if n != 1 and have:
        print('NIJET: data-URI shfaqet %d herë (duhet 1 — ndryshuesja e vetme CSS)' % n)
        return 1
    if check:
        print('figura e Ninës ndryshon nga burimi → xhiro: python3 .build/mknina.py')
        return 1
    if not txt.startswith('/*'):
        print('forma e .build/nina.js u prish (kokë çuditë)')
        return 1
    if have:
        txt = txt.replace(current_uri(txt), want, 1)
    else:
        txt = txt.replace(':root{', ':root{' + VAR.replace('}', '') + '}', 1)
    io.open(JS, 'w', encoding='utf-8').write(txt)
    print('  .build/nina.js: ndryshuesja --nina-face u rifreskua (%d kark base64)' % len(want))
    return 0


if __name__ == '__main__':
    sys.exit(main())
