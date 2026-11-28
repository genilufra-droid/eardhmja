# Gjendja pas commit-it `c16dacc` (2026-11-27)

## E mbyllur
- 8 breshkat e `EASYPOS-MODELET.md` §10 janë të zbatuara: app-i (`index.html`, 465 629 kark ·
  5 003 rreshta, 19 nën-ndryshime me `.build/patch-market.py`) + struktura
  (`supabase/migrations/0012_market_fiscal.sql`) + shtresa cloud (`.build/sbseam.js`).
- Suita: `node tests/proto-test.mjs` → **542 · 542 · 0** (`tests/proto-test.mjs` gjenerohet
  me `python3 .build/splice-tests.py` nga `.build/tests{7,9,10,11,14}.mjs`).
- `supabase/seed.sql` = identik me commit-in para-patch (devijim 0 app↔seed).
- Dokumentet: `README.md` §1, `supabase/README.md` (0012, madhësia, `ready`),
  `supabase/DEPLOY-LOG.md` §48, `EASYPOS-MODELET.md` §10 (tabelë statusi + 4 devijime).

## Kontrolli që duhet ribërë pas çdo ndryshimi
```
python3 .build/reinstall-seam.py && python3 .build/splice-tests.py
node tests/proto-test.mjs                     # 543 pika: 543 kaluan / 0 dështuan
awk '/<script>/{f=1;next} /<\/script>/{f=0} f' index.html > /tmp/all.js && node --check /tmp/all.js
node .build/mkseed.mjs && node .build/mkseed.mjs --check
python3 supabase/tools/check_migrations.py    # 221 pohime · 0 gabime · 2 paralajmërime
node .build/pgparse.mjs                        # kërkon `npm i libpg-query` (nuk ruhet midis mesazheve)
node .build/parse-selftest.mjs && node .build/check-plans.mjs
bash supabase/tools/typecheck.sh
python3 .build/pages-sim.py                    # 10 skedarë · 836 077 kark · 0 rrjedhje
python3 .build/pages-export.py                 # deploy-out/ = e njëjta bashkësi për Vercel
DEMO_PW=$(cat /tmp/demopw) node .build/scope-live.mjs        # live: 32/32 (multi-company)
DEMO_PW=$(cat /tmp/demopw) node .build/realtime-tenant.mjs   # live: 14/14 (kohë-real)
node .build/cash-live.mjs                     # live: 16/16 (cash_days RLS + NIVF fic numerik)
node .build/cashday-live.mjs                  # live: 12/12 (veprim i app-it -> cloud -> S.cashDays)
```

## E hapur (rend)
1. ~~Aplikimi i 0012~~ **MBYLLUR 2026-11-27**: 0012 u aplikua live me `execute_query` (në 2
   grupe; `do $$` u zëvendësua me `alter publication … add table cash_days`), historiku 12
   rreshta, `documents` 37 kolona (`fic` = text), `cash_days` 15 kolona · RLS me 4 politika,
   `pub_tables` 14, `v_vat_month` 9 kolona. `cash_writable()` u shtua sepse `writable_roles()`
   s'i lejon kasierit të hapë arkën. Matjet: `cash-live.mjs` 16/16 · `cashday-live.mjs` 12/12 ·
   `rls_selftest` 52 kontrolle (seria e plotë `psql -f` s'u xhirova këtu: mungon `create user`).
2. ~~Shtytja te GitHub~~ **MBYLLUR**: `c16dacc` → `4b25223` → `6101f36` → `d246a52` të shtyura;
   Pages me `index.html` 465 629 bait (sha256 = skedari lokal), `vercel.json` → 404, SQL → 404,
   `autopilot.supabase.json` → 200. Tokeni u `shred`-ua; për punë të reja duhet token i ri,
   preferohet fine-grained me `Contents:write` + `Pages:write`.
3. **Vercel: LIHET POSHTË me vendim të përdoruesit (2026-11-27).** Bllokimi qe `400 · Failed
   to link … You need to add a Login Connection to your GitHub account first` (llogaria
   `rlushnje-6218` / team `parcelat`, plan `hobby`). Nëse hapet më vonë: `vercel.com/github` →
   instalo për `genilufra-droid/eardhmja`, projekti me `buildCommand: python3
   .build/pages-export.py`, `outputDirectory: deploy-out`, `installCommand: true`, team
   `team_bP5Cp0Hoe0fJXNb9F3FFTCBV`. Pastaj mat: `curl -s https://<host>/ | wc -c` = 465629 ·
   `/supabase/migrations/0012_market_fiscal.sql` → 404 · `/vercel.json` → 404 ·
   `/autopilot.supabase.json` → 200. Mos i hiq `deploy-out`/`vercel.json` nga `exclude:` te
   `_config.yml` — përndryshe Pages publikon skedarët e ndërtimit.
4. Token prodhimi për `fiskReady()` → thirrjet reale `/retransmit-e-invoice`
   dhe `/fiscalisation-service/v1/invoice/pdf` (tani shënohen në radhë).
5. Arka për **magazinë** (tani një ditë për kompani; `cash_days` ka `unique (company_id, day)`).
6. `pay_state` të ushqehet nga API e bankës/terminalit.
7. **Asistenti virtual** (detyra (e) e përdoruesit) — ende i hapur.

## Kurthe që s'duhet përsëritur
- Çdo zëvendësues i `uuid()` në seed duhet të thithë **32 vizata** (`nivo` me 14 e rrëzoi
  stream-in → 256/376/66 vs 253/370/63). `LIMIT=n` te `patch-market.py` + `cp
  /tmp/pre-market-index.html index.html` = mjeti për ndarjen e fajit.
- Regex-at e eksportuar nga `splice-tests.py` duhet të jenë në **deklarime të veçanta**
  (`const IIC_RE=…;` rresht veç, `const FIC_RE=…;` rresht veç).
- Komente brenda tekstit që futet në `.py` duhet të jenë `#`, jo `/* ── */` (dash em i
  jashtëm → `SyntaxError`). Për rreshta me regex, redakto **sipas numrit të rreshtit**.
- `reinstall-seam.py` e rishkruan zonën e seam-it: `SB_TABLES`/`SB_RT_TABLES` ndryshohen
  te `.build/sbseam.js`, jo te `index.html`.

## Përditësim pas §48b (e njëjta ditë)
- 0012 **u aplikua live** (execute_query në 2 grupe) + historiku `supabase_migrations` 10 → 12.
- `cash_writable()` u shtua (kasieri/magazinieri e hapin arkën) — përndryshe `kase` merrte 42501.
- `autopilot.supabase.json`: `ready: [documents, goods_receipts, cash_days]`.
- Teste live: `DEMO_PW=$(cat /tmp/demopw) node .build/cash-live.mjs` → **16/16** (riprita kur
  ndryshohen politika/role). `rls_selftest.sql` → 52 kontrolle (C1..C6); serinë e plotë
  `psql -f` s'e ka xhiros ky mjedis.
- Faqja: shtytur + rindërtuar (GitHub Pages `build: building → live 465 629 bait`, 0 rrjedhje).
- `node .build/cashday-live.mjs` → **12/12** (veprim i app-it → `cash_days` → `sbLoad`,
  me `sbSet(ready=['cash_days'])` + klient që përkthen REST). Kur të ndryshohet forma e
  `sbWrite`/`sbCashDay`, ky është testi i parë për ta rikontrolluar.
