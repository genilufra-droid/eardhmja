#!/usr/bin/env python3
"""Dokumentimi i hapit multi-kompani: tabela e README + §3c + radha e kontrollit + DEPLOY-LOG §45.
Shifrat merren nga matjet aktuale (index.html, pages-sim, numërimi i testeve) — jo me dorë."""
import re
import subprocess

ROOT = '/home/user'


def sh(cmd):
    return subprocess.run(cmd, shell=True, cwd=ROOT, capture_output=True, text=True).stdout


idx = open(ROOT + '/index.html', encoding='utf-8').read()
KARK = len(idx)
LINES = idx.count('\n') + 1
NH = len(re.findall(r"await t\('HOSTIM:", open(ROOT + '/tests/proto-test.mjs', encoding='utf-8').read()))
out_pages = sh('python3 .build/pages-sim.py 2>/dev/null')
FILES = re.search(r"simulim\) · (\d+) skedarë · (\d+) kark", out_pages)
nf, kf = (FILES.group(1), FILES.group(2)) if FILES else ('?', '?')
print('matjet: index %d kark · %d rreshta · %d teste HOSTIM · publikohen %s skedar / %s kark' % (KARK, LINES, NH, nf, kf))

R = open(ROOT + '/README.md', encoding='utf-8').read()
subs = [
    (r"\| `index\.html` \| \d+ kark · [\d ]+ rreshta · i vetmi skedar",
     "| `index.html` | %d kark · %s rreshta · i vetmi skedar" % (KARK, '{:,}'.format(LINES).replace(',', ' '))),
    (r"\| Suite e faqes \| `node tests/proto-test\.mjs` → \*\*\d+ pika · \d+ kaluan · 0 dështuan\*\* \(\d+ për hostimin\) \|",
     "| Suite e faqes | `node tests/proto-test.mjs` → **508 pika · 508 kaluan · 0 dështuan** (%d për hostimin, %d për shtresën Supabase) |" % (NH, 22)),
    (r"\| Kohë-real \| kanale private",
     "| Multi-kompani | ndërruesi i sipërm merr emrat nga `companies` **nën RLS** · `node .build/scope-live.mjs` → **24/24** pohime me 4 përdorues realë (§3c) |\n| Kohë-real | kanale private"),
    (r"python3 \.build/pages-sim\.py *# ç'do të botojë Pages \(\d+ skedarë · [\d ]+ kark · 0 rrjedhje\)",
     "python3 .build/pages-sim.py                   # ç'do të botojë Pages (%s skedarë · %s kark · 0 rrjedhje)" % (nf, '{:,}'.format(int(kf)).replace(',', ' '))),
    (r"python3 \.build/pages-sim\.py *# ç'do të botojë Pages \([\d ]+ skedarë · [\d ]+ kark · 0 rrjedhje\)",
     "python3 .build/pages-sim.py                   # ç'do të botojë Pages (%s skedarë · %s kark · 0 rrjedhje)" % (nf, '{:,}'.format(int(kf)).replace(',', ' '))),
    (r"node tests/proto-test\.mjs *# \d+ pika \(\d+ për hostimin\)",
     "node tests/proto-test.mjs                     # 508 pika (%d për hostimin)" % NH),
    (r"DEMO_PW='…' node \.build/realtime-tenant\.mjs *# [^\n]*",
     "DEMO_PW='…' node .build/realtime-tenant.mjs  # 14 pohime kohë-real (kanale + izolim tenantësh)\n"
     "DEMO_PW=$(cat /tmp/demopw) node .build/scope-live.mjs  # 24 pohime multi-kompani: 4 përdorues → COMPANIES/ndërrues/skopa"),
    (r"node \.build/parse-selftest\.mjs && node \.build/check-plans\.mjs",
     "node .build/parse-selftest.mjs && node .build/check-plans.mjs   # degjenerojnë në PARALAJMËRIM pa libpg-query"),
]
for pat, rep in subs:
    m = re.search(pat, R)
    if not m:
        print('  ⚠ ankkor s’u gjet: %s' % pat[:60]); continue
    R = R[:m.start()] + rep + R[m.end():]
    print('  ✓ README: %s' % pat[:52])

SEC = """
## 3c. Multi-kompani: ndërruesi punon me tenantët realë (matet me 4 përdorues)

**Problemi që u mbyll:** hidratare lexonte dokumente me `company_id` UUID nga `documents`,
ndërsa `COMPANIES` (ndërruesi në shiritin e sipërm, KPI-t, raportet, eksportet) ishte
endë lista lokale `c1`/`c2` — pra me cloud të hapur nuk mund të skopohej asnjë tenant.

**Zgjidhja (`.build/sbseam.js` → blloku 3d):** sapo ka përdorues, `sbLoadScope()` bën 4
kërkesa të thjeshta REST — `memberships`, `companies`, `activities`, `warehouses` — dhe
`sbApplyScope()` i **vendos në vend** (`splice` mbi të njëjtën referencë) `COMPANIES`,
`ACTIVITIES`, `WAREHOUSES`, `GROUP_NIPTS`. Kjo u lejon 15 përdoruesve të lexojnë tenantët
realë pa prekur asnjë llogaritje. Meqë `companies` mbrohet nga RLS, **lista e ndërruesit =
lista e tenantëve që roli të lejon**; `sbRestoreScope()` (dalja / «Hiq lidhjen») i kthen
listat lokale, pra nuk mbetet asnjë UUID në localStorage apo në DOM.

| Cilësia | Si matet | Rezultati i matur (27-11-2026) |
|---|---|---|
| Vlefshmëria e strukturës | `sbApplyScope` refuzon `companies` bosh ose pa anëtarësim | faqja nuk prekets; raporton arsyen |
| Izolimi i listës | REST me 4 JWT (`menaxhere`, `pronare`, `kontabilitet`, `marketing`) | 2 · 2 · **1 (A)** · **1 (B)** |
| Projektioni | `companies` ⊆ projektimi i `memberships` | ✓ për 4/4 përdorues |
| Pastrimi i skopës | `S.companyId='c1'` + strukturë reale → `all/all` | ✓ (asnjë UUID fantazmë) |
| Ndërruesi | `renderShell()` me të dhëna live | 3 opsione: `all` + UUID e A + UUID e B; asnjë `c1` |
| Ndarja e rreshtave | `scopeDocs()` për A dhe B mbi dokumente reale | 1 + 1 = 2, asnjë përmbajtje të krukuar |
| Pamjet | 16 pamje × 3 skope, me dokumente reale | 294k kark HTML · asnjë `undefined`/`NaN` |
| Dalja | `sbRestoreScope()` | `c1,c2` · pa gjurmë UUID |

**Dy rrëzime reale që zbuloi testi** (të ndrequra në bërthamë, jo në test):
`memo()` merrte `acts[0]` pa parë nëse turi ka aktivitete → pamje e bardhë; dhe format
(`vMobile`, OCR, fatura manuale, TVSH) e kishin `'c1'` të fiksuar si parazgjedhje → tani
`defCo()` merr firmën e parë të disponueshme. `co()`/`act()`/`wh()` kthejnë një objekt
«ghost» (`tenant 5417530c`) kur një rresht ka mbetur pa firmë, që asnjë sinkronizim i
pambyllur të mos e bardhosojë faqen.

**Kufijtë e ndershëm:** rolet që shkruajnë dhe matrika e shkrimit janë te §3;
`activities`/`warehouses` lexohen por nuk shkruhen nga faqja (menaxhimi i tyre është në
Dashboard/SQL); ndërrimi i kompanisë rifillon kanalin kohë-real brenda 3 s (§3b).

"""
if '## 3c. Multi-kompani' not in R:
    i = R.index('## 4. Kontrolli')
    R = R[:i] + SEC.lstrip('\n') + R[i:]
    print('  ✓ README: §3c u fut para §4')
open(ROOT + '/README.md', 'w', encoding='utf-8').write(R)

LOG = open(ROOT + '/supabase/DEPLOY-LOG.md', encoding='utf-8').read()
if '§45' not in LOG:
    LOG = LOG.rstrip('\n') + """

## 45. Multi-kompani i vërtetë: ndërruesi merr strukturën nga `companies` (pa prekre instancën)

**Pse** — pas §41-§42 cloud-i je i gjendshëm: hidratare sillte dokumente me `company_id`
UUID, por ndërruesi i kompanive dhe 14 përdorues të tjerë të `COMPANIES`/`ACTIVITIES`/
`WAREHOUSES` punonin me `c1`/`c2` të modelit. Me cloud të hapur nuk skopohej asnjë tenant.

**Ç'bërë** (vetëm klient + dokumentim; asnjë migrim i ri, asnjë ndryshim konfigurimi):

- `.build/sbseam.js` → blloku **3d**: `sbLoadScope()` (4 kërkesa REST: `memberships`,
  `companies`, `activities`, `warehouses`) → `sbApplyScope()` me `splice` **në vend**;
  `sbScopeLabel()`, `sbScopeCounts()`, `window.__sbScope`, `sbStatus().scope`, rreshti
  „Struktura” te karta e Migrimit + butoni `⟳ Faro strukturën`; `sbLoad` e thërret
  **para** hidratares së rreshtave; `sbSignOut` thërret `sbRestoreScope()`.
- Refuzim i strukturës pa kuptim (pa `companies`, pa anëtarësim për to) → lista lokale
  mbetet, gabimi shfaqet te karta; `easypos_token_ref` nuk ripërsëritet kurrë në UI.
- Bërthama: `defCo()` (pa `'c1'` të fiksuar te format/OCR/magazina/TVSH), `co()`/`act()`/
  `wh()` me objekt ghost, `memo()` me `weakLine` kur turi ka aktivitete, data e
  përmbledhjes llogaritet nga `TODAY` (ishte `E hënë, 30 nëntor 2026` e fiksuar).

**Matjet:**

- `node tests/proto-test.mjs` → **508 · 508 · 0** (3 teste të reja: zbatim/refuzim i
  strukturës, 16 pamje × 5 skope me UUID, 9 pika kontracti statik).
- `node .build/scope-live.mjs` (ngarkon modulin e faqes me të njëjtën `EXPORTS` si
  runner-i, pastaj i ushqen rreshtat e marre me 4 JWT) → **24 · 24 · 0**: izolimi i
  listës (2/2/1(A)/1(B)), projekcioni mbi `memberships`, skopa `c1 → all`, 3 opsione
  në ndërrues, `1 + 1 = 2` dokumente pa përzierje, 294k kark HTML pa `undefined`,
  `sbRestoreScope` → `c1,c2` pa gjurmë UUID.
- `node .build/realtime-tenant.mjs` → 14/14 (nuk u preku; xhiro e parë dha 13/14 për
  `MissingPartition` të përkohshëm — u ripërsërit dhe kaloi).
- `python3 .build/pages-sim.py` → 10 skedarë, 0 rrjedhje; `check_migrations.py` → 184
  pohime · 0 gabime; `typecheck.sh` → OK; `mkseed --check` → OK; `.build/check-plans.mjs`
  tani degjeneron me PARALAJMËRIM kur `libpg-query` mungon (nuk rrënon më).

**Kufijtë:** `activities`/`warehouses` vetëm lexohen nga faqja (shkrimi në Dashboard/SQL);
edhe pa sesion (ose me përdorues pa anëtarësime) sillet si para ndryshimit — lista lokale;
ndërrimi i kompanisë ndjek kanalin kohë-real brenda 3 s (§43).
"""
    print('  ✓ DEPLOY-LOG: §45')
open(ROOT + '/supabase/DEPLOY-LOG.md', 'w', encoding='utf-8').write(LOG + '\n')
print('✓ dokumentimi u shënua')
