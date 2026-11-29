#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""## 68e · Publikimi (matjet e shtytjes, Pages, dhe re-pin-i i `nina-voice`)."""
import io

P = 'supabase/DEPLOY-LOG.md'
s = io.open(P, encoding='utf-8').read()

OLD = """### 68d · Të hapura (të matura, jo premtime)

1. **Publikimi**: duhet shtytje në GitHub (token jepet vetëm nga përdoruesi, nuk ruhet
   kurrë) dhe pastaj `python3 .build/deploy-fn.py <SHA> nina-voice` për të rirregulluar
   pin-in (v2 → v3), që `prompt`-i i klientit të dëgjohet nga porta. `index.html` publik
   ende `568624f8c1e1` = para këtij ritulli.
2. **Talk-to-talk"""
NEW = """### 68d · Publikimi (u mat pas shtytjes)

- `main` → **`a6f2ed8`** (shtytja me token që u dha një herë, pa u ruajur kurrë:
  `grep -c ghp_ .git/config` → **0**, `git remote -v` pa kredenciale, 0 skedarë me token).
- GitHub Pages konvergjoi në provën e parë: `index.html` publik **756 320 bait ·
  sha256[:12] `123c95974f70`** == lokalja (para ritullit ishte `568624f8c1e1`).
- `nina-voice` **v3 ACTIVE** (`verify_jwt:true`), ngarkuesi pin-on artefaktin te SHA e
  shtytjes; `assets/fn/nina-voice.js` 29 560 bait · `93781a4ecc77` == ajo që shërben nga
  jsdelivr ✓. `.build/patch/vcheck.py`: GET → 405 · pa Bearer → 401 · me sesion →
  **503 + hint** (sekretet e ofruesit mungojnë, gjendje e saktë, jo BOOT_ERROR).
- Në URL-në publike, me Chromium: `voicestates.py` → **11/11 · 0 gabime faqeje**
  (3000 ms bisht · shuarje pas 3 kuadrash · X pastron gjithçka · fragmenti `partial`) dhe
  `facecheck.py` → **4/4 gjendje** + `reduced-motion` pa animacion; `live-probe.py --login`
  (sesion i vërtetë, porta e publikuar) → **pohime R2 15/15 · 0 gabime**.

### 68e · Të hapura (të matura, jo premtime)

1. **Talk-to-talk"""
assert s.count(OLD) == 1, 'anchor 68d'
s = s.replace(OLD, NEW)

# rivërtetimi i numërimit: itemi i publimit u hoq, të tjerët u riklasifikuan
io.open(P, 'w', encoding='utf-8').write(s)
print('✓ ## 68d (publikimi) + 68e (të hapurat) u shkruan')
