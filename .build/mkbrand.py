#!/usr/bin/env python3
"""Nxjerr asetet e markës nga logot e zgjedhur (brand/autopilot-logo.png).

Bëhet me matje, jo me koordinata të fiksuara: kufiri i përmbajtjes gjetet me profil
kolonash, ndarja markë|tekst me hendekun më të madh, dhe ngjyra e errët zëvendësohet
për versionin e lehtë (portë hyrjeje e errët → teksti i errët do të ishte i padukshëm).

Daljet:
  assets/brand/autopilot-lockup-dark.png    ngjyrat origjinale, sfond transparent  (mbi të bardhë)
  assets/brand/autopilot-lockup-light.png   i njëjti siluetë, boja e ndritshme      (mbi të errët)
  assets/brand/autopilot-mark.png           vetë marka (256, transparente), katror, transparente
  assets/brand/autopilot-mark-512.png       për madhësi të mëdha
  assets/brand/favicon-32.png  favicon-180.png (180 = apple-touch-icon, me sfond)
"""
import json
import os
from PIL import Image, ImageDraw

ROOT = '/home/user'
SRC = os.path.join(ROOT, 'brand', 'autopilot-logo.png')
OUT = os.path.join(ROOT, 'assets', 'brand')
os.makedirs(OUT, exist_ok=True)

im = Image.open(SRC).convert('RGBA')
W, H = im.size
px = im.load()

def luma(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]

# 1) maska e bojes: çfarë është larg së bardhës = përmbajtje
ink = [0] * W
rows_ink = [0] * H
box_pts = []
# kampionojmë rrjetin e plotë (imazhi është 2656×880 → ~2.3M pikselë, ende i përballueshëm me hapa 2)
for y in range(0, H, 2):
    for x in range(0, W, 2):
        c = px[x, y]
        if luma(c) < 236:
            ink[x] += 1
            rows_ink[y] += 1
xs = [x for x in range(W) if ink[x] > 0]
ys = [y for y in range(H) if rows_ink[y] > 0]
l, r, t, b = min(xs), max(xs), min(ys), max(ys)
print('përmbajtja: x %d–%d · y %d–%d (%d×%d px)' % (l, r, t, b, r - l, b - t))

# 2) hendeku më i madh brenda boshtit x → ndan markën nga teksti
best, cur = (0, l), (0, l)
for x in range(l, r + 1):
    if ink[x] == 0:
        cur = (cur[0] + 1, cur[1])
        if cur[0] > best[0]:
            best = (cur[0], cur[1])
    else:
        cur = (0, x)
gap = best[1] + best[0] // 2
print('hendeku: %d px (ndarja në x=%d)' % (best[0], gap))
mark_box = (l, t, gap - max(6, best[0] // 4), b)
text_box = (gap + max(6, best[0] // 4), t, r, b)
# sigurohemi që marka të jetë blloku i vetëm i majtë me përmbajtje
sub = [x for x in range(mark_box[0], mark_box[2]) if ink[x] > 0]
if not sub:
    raise SystemExit('✗ marka u gjet bosh — ndarja dështoi')

crop = im.crop(mark_box)
lockup = im.crop((l, t, r, b))

# 3) ngjyra mesatare e bojes (për rikolorim) — matet, nuk hamendësohet
def avg_ink(img):
    p, n, acc = img.load(), 0, [0, 0, 0]
    for yy in range(0, img.height, 2):
        for xx in range(0, img.width, 2):
            c = p[xx, yy]
            if c[3] > 40 and luma(c) < 150:
                acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; n += 1
    return tuple(v // max(1, n) for v in acc), n
DARK, ndark = avg_ink(lockup)
print('boja mesatare e errët: %s (n=%d pikselë të kampionuar)' % (DARK, ndark))

def cutout(img, light=False):
    """Sfondi i bardhë →透明 (alfa nga drita), dhe versioni 'light' zë vendon bojën e errët.
       Alfa llogaritet nga lumina (jo nga kanali alfa i burimit, që është 255 kudo)."""
    out = Image.new('RGBA', img.size, (0, 0, 0, 0))
    p, q = img.load(), out.load()
    for y in range(img.height):
        for x in range(img.width):
            c = p[x, y]
            L = luma(c)
            if L >= 236:
                continue                                    # sfond → plotësisht transparent
            a = 255 if L < 176 else int(min(255, max(0, (236 - L) * 255 / 60)))
            is_dark = L < 165
            if light and is_dark:
                q[x, y] = (243, 248, 246, a)                 # për porta me sfond të errët
            else:
                q[x, y] = (c[0], c[1], c[2], a)
    return out


def square(img, pad=8):
    s = max(img.size) + pad * 2
    o = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    o.paste(img, ((s - img.width) // 2, (s - img.height) // 2), img)
    return o

def save(img, name, size=None):
    if size:
        img = img.resize((size, size) if isinstance(size, int) else size, Image.LANCZOS)
    p = os.path.join(OUT, name)
    img.save(p, optimize=True)
    return {'file': 'assets/brand/' + name, 'bytes': os.path.getsize(p), 'dim': img.size}

man = []
cut = cutout(im, light=False)                       # e gjithë pëlhura, me alfa të vërtetë
cut_l = cutout(im, light=True)
crop_a = cut.crop(mark_box); lockup_a = cut.crop((l, t, r, b))
crop_l = cut_l.crop(mark_box); lockup_l = cut_l.crop((l, t, r, b))
man.append(save(lockup_a, 'autopilot-lockup-dark.png'))
man.append(save(lockup_l, 'autopilot-lockup-light.png'))
man.append(save(square(crop_a), 'autopilot-mark.png', 256))
man.append(save(square(crop_a), 'favicon-32.png', 32))
man.append(save(square(crop_l), 'autopilot-mark-light.png', 256))   # për shiritin e errët anësor
# apple-touch-icon: sfond i errët + markë e ndritshme (favicon-at pa sfond humbet në iOS)
bgc = (15, 60, 54, 255)
big = Image.new('RGBA', (180, 180), bgc)
m = square(crop_l).resize((132, 132), Image.LANCZOS)
big.alpha_composite(m, (24, 24))
d = ImageDraw.Draw(big)
d.rounded_rectangle([0, 0, 179, 179], radius=34, outline=(120, 214, 178, 90), width=3)
man.append(save(big, 'favicon-180.png'))
for m_ in man:
    print('  %-34s %7d bajt · %s' % (m_['file'], m_['bytes'], m_['dim']))
open(os.path.join(ROOT, 'brand', 'manifest.json'), 'w', encoding='utf-8').write(
    json.dumps({'source': 'brand/autopilot-logo.png', 'assets': man, 'darkInk': list(DARK)}, indent=1, ensure_ascii=False) + '\n')
print('✓ %d asetete · gjithsej %d bajt' % (len(man), sum(m['bytes'] for m in man)))
