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
node tests/proto-test.mjs                     # 542 pika
awk '/<script>/{f=1;next} /<\/script>/{f=0} f' index.html > /tmp/all.js && node --check /tmp/all.js
node .build/mkseed.mjs && node .build/mkseed.mjs --check
python3 supabase/tools/check_migrations.py    # 219 · 0 · 2
node .build/pgparse.mjs                        # kërkon `npm i libpg-query` (nuk ruhet midis mesazheve)
node .build/parse-selftest.mjs && node .build/check-plans.mjs
bash supabase/tools/typecheck.sh
python3 .build/pages-sim.py                    # 10 skedarë · 836 060 kark · 0 rrjedhje
```

## E hapur (rend)
1. **Aplikimi i 0012** te instance live `uqwcccvhihwzegntoikj` (Dashboard → SQL editor ose
   `supabase db push`). Mbledhësi MCP `execute_query` refuzon `do $$` → përdor psql/CLI.
   Pastaj: `ready: ["documents","goods_receipts","cash_days"]` te `autopilot.supabase.json`,
   `DEMO_PW=$(cat /tmp/demopw) node .build/sbseam-live.mjs`-stil matjet
   (`scope-live.mjs` 32/32, `realtime-tenant.mjs` 14/14 — s'ka test për `cash_days` live derisa
   tabela të ekzistojë).
2. **Shtytja te GitHub**: s'ka token (`/tmp/ghtok` u shred). Duhet token i ri me scopes repo+pages:
   `GIT_TERMINAL_PROMPT=0 git push --porcelain "https://x-access-token:${TOK}@github.com/genilufra-droid/eardhmja.git" main:main`
3. Token prodhimi për `fiskReady()` → thirrjet reale `/retransmit-e-invoice`
   dhe `/fiscalisation-service/v1/invoice/pdf` (tani shënohen në radhë).
4. Arka për **magazinë** (tani një ditë për kompani; `cash_days` ka `unique (company_id, day)`).
5. `pay_state` të ushqehet nga API e bankës/terminalit.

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
