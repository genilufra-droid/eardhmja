# Përbën .build/feat2.js (motori + koduesi QR + kanali fiskal) dhe lidh butonin 📲 në feat3/p4
import re, sys

B = '/home/user/.build/'
base = open(B + 'feat2.base.js', encoding='utf-8').read().rstrip('\n')
qr = open(B + 'qr.js', encoding='utf-8').read()
qr = re.sub(r'^/\* -+ QR i vërtetë.*?\*/\n', '', qr).rstrip('\n')
fisk = open(B + 'fisk.js', encoding='utf-8').read().rstrip('\n')
for nm, t in (('qr', qr), ('fisk', fisk)):
    assert '</script' not in t.lower(), nm + ' përmban </script'
open(B + 'feat2.js', 'w', encoding='utf-8').write(base + '\n' + qr + '\n' + fisk + '\n')
print('feat2.js:', len((base + qr + fisk).split('\n')), 'rreshta')

# ── feat3: butoni 📲 → waSendDoc (dokumenti fiskal nga easyPos) + karta e konfigurimit ──
f3 = open(B + 'feat3.js', encoding='utf-8').read()
NEW = open(B + 'walink.js', encoding='utf-8').read().rstrip('\n')
fl = f3.split('\n')
try:
    a0 = next(k for k, l in enumerate(fl) if l.startswith('function waLink(doc, label)'))
except StopIteration:
    print('FEAT3: waLink nuk u gjet'); sys.exit(2)
a1 = a0
while a1 < len(fl) and not fl[a1].startswith('}'):
    a1 += 1
if 'waSendDoc' in '\n'.join(fl[a0:a1 + 1]):
    print('feat3: waLink tashmë i përditësuar')
else:
    fl[a0:a1 + 1] = NEW.split('\n')
    f3 = '\n'.join(fl)
    print('feat3: waLink → waSendDoc (linjat %d..%d)' % (a0 + 1, a1 + 1))

CARD_MARK = 'Kanali fiskal (easyPos Self Care)'
card = open(B + 'fiskcard.txt', encoding='utf-8').read().rstrip('\n').split('\n')
fl = f3.split('\n')
at = [k for k, l in enumerate(fl) if l.strip().startswith('<h3>' + CARD_MARK) or ('<h3>' + CARD_MARK) in l]
if at:
    e = at[0]
    while e < len(fl) and 'nga standardi' not in fl[e]:
        e += 1
    if e >= len(fl) or not fl[e + 1].strip().startswith('</div>'):
        print('FEAT3: karta fiskal ka struktur të papritur'); sys.exit(2)
    fl[at[0]:e + 2] = card
    print('feat3: karta fiskal u rishkrua nga fiskcard.txt')
else:
    anch = [k for k, l in enumerate(fl) if 'Numrat e kontaktit ruhen' in l]
    if not anch:
        print('FEAT3: anchori i kart\u00ebs IBAN nuk u gjet'); sys.exit(2)
    fl[anch[0] + 1:anch[0] + 1] = card
    print('feat3: karta fiskal u shtua pas kart\u00ebs IBAN')
f3 = '\n'.join(fl)
open(B + 'feat3.js', 'w', encoding='utf-8').write(f3)

# ── p4: kolona e veprimeve → buton 📲 me dokument real nga easyPos ──
p4 = open(B + 'p4.py', encoding='utf-8').read()
pl = p4.split('\n')
try:
    k = next(x for x, l in enumerate(pl) if 'icob' in l and '_blank' in l and 'waHref' not in l)
except StopIteration:
    k = -1
if k >= 0 and 'waSendDoc' not in '\n'.join(pl[k:k + 2]):
    NB = ("             '<button class=\"icob\" title=\"K\u00ebrko fatur\u00ebn fiskale nga easyPos (Self Care) dhe d\u00ebrgoje n\u00eb WhatsApp\" '\n"
          "             'onclick=\"waSendDoc(\\'${d.id}\\',event)\">\U0001F4F2</button>'")
    pl[k:k + 2] = NB.split('\n')
    open(B + 'p4.py', 'w', encoding='utf-8').write('\n'.join(pl))
    print('p4: butoni 📲 i kolonës act → waSendDoc (rreshti %d)' % (k + 1))
elif 'waSendDoc' in p4:
    print('p4: butoni 📲 tashmë i përditësuar')
else:
    print('P4: anchori i butonit 📲 nuk u gjet'); sys.exit(2)
