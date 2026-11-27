#!/usr/bin/env python3
"""Multi-kompani: heq 'c1'-në e fiksuar si parazgjedhje të formave (në cloud tenantët janë UUID)
   dhe mban ekranin e magazinierit të blloqeshëm kur një tenant nuk ka magazina."""
import re
import sys

APP = '/home/user/index.html'
s = open(APP, encoding='utf-8').read()
n0 = len(s)

# (1) ndihmësi i përbashkët, menjëherë pas co/act/wh
ANCHOR = "const wh=id=>WAREHOUSES.find(w=>w.id===id)||ghost(id,'magazinë');\n"
HELP = ("/* parazgjedhje e firmës për format: kur struktura vjen nga cloud-i tenantët janë UUID dhe\n"
        "   'c1' s’ekziston më → merret firma e parë e disponueshme (pa emër të fiksuar në kod) */\n"
        "const defCo=()=>S.companyId!=='all'?S.companyId:(COMPANIES.length?COMPANIES[0].id:'c1');\n")
if HELP.strip() not in s:
    if s.count(ANCHOR) != 1:
        print('✗ ankor i co/act/wh: %d' % s.count(ANCHOR)); sys.exit(2)
    s = s.replace(ANCHOR, ANCHOR + HELP, 1)
    print('✓ defCo() u përkufizua')
else:
    print('✓ defCo() (tashmë)')

# (2) çdo 'all' → 'c1' i fiksuar
pat = re.compile(r"S\.companyId==='all'\?'c1':S\.companyId")
hits = len(pat.findall(s))
if hits:
    s = pat.sub('defCo()', s)
    print('✓ S.companyId===' + chr(39) + 'all' + chr(39) + "?'c1':S.companyId → defCo() × %d" % hits)
else:
    print('✓ form-at e vjetra: 0 (tashmë të zëvendësuara)')

# (3) variante të ngjashme
for old, new, name in (
    ("const cid = S.companyId === 'all' ? (docs[0] ? docs[0].company_id : 'c1') : S.companyId;",
     "const cid = S.companyId === 'all' ? (docs[0] ? docs[0].company_id : defCo()) : S.companyId;", 'zbatimet e fushave (harta e skanimit)'),
    ("const whs=WAREHOUSES.filter(w=>w.company_id===cid);if(!whs.some(w=>w.id===mob.wh))mob.wh=whs[0].id;",
     "const whs=WAREHOUSES.filter(w=>w.company_id===cid);if(!whs.length)mob.wh=null;else if(!whs.some(w=>w.id===mob.wh))mob.wh=whs[0].id;",
     'ekrani i magazinës pa magazinë'),
    ("<b>${esc(wh(mob.wh).name)}</b>", "<b>${esc(mob.wh?wh(mob.wh).name:'pa magazinë në këtë tenant')}</b>", 'titulli i telefonit'),
):
    if new in s:
        print('✓ %s (tashmë)' % name); continue
    if s.count(old) != 1:
        print('✗ %s: %d përputhje' % (name, s.count(old))); sys.exit(2)
    s = s.replace(old, new, 1); print('✓ %s' % name)

if re.search(r"S\.companyId==='all'\?'c1'", s):
    print('✗ ka mbetur ' + chr(39) + 'c1' + chr(39) + ' i fiksuar'); sys.exit(3)

open(APP, 'w', encoding='utf-8').write(s)
print('✓ index.html: %d → %d kark · %d rreshta' % (n0, len(s), s.count('\n') + 1))
