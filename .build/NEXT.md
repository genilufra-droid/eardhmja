# Gjendja pas §12 + §13 + §14 (2026-11-28) — të gjitha shtyre te GitHub; `git log -1` = fundi

## E mbyllur
- **§12 — dy modelet zyrtare të faturës tatimore** (vetëfaturim Self Care + dokument i
  Platformës Qendrore, shitje **dhe** blerje): `.build/fiskmodels.js` (22 377 bait) inline në
  `index.html` me `.build/install-fiskmodels.py`; `node .build/pdf-geo-check.mjs` → **6/6
  pastër**; pohimet te blloku §15 i testeve (`python3 .build/install-fiskmodels.py --check`).
- **§14 — teksti i faqes pa shënime ndërtuesi + «Harrova fjalëkalimin?»** (dera e hyrjes,
  kartela e Migrimit, `vMigrate`, tooltip-e, Nina): `.build/sbseam.js` (derë + `sbGateView`,
  `sbForgotSend`, `sbRecoverInfo`, `sbRecoverClean`, `sbPassCheck`, `sbResetApply`) +
  `.build/install-copy.py` (idempotent · `--check`: 8 fraze të reja ×1 + 15 të vjetra larg).
  Rikthimi: email → `#/rikthim` → fjalëkalim i ri → `updateUser` → `history.replaceState`
  (pa token në URL); pa zbulim ekzistence (provë live: `POST /auth/v1/recover` → `200 {}` si
  me email ekzistues ashtu jo); `rate_limit_email_sent = 2/orë`. **E hapur:** `smtp_host = null`.
- **§13 — Nina** (asistentja në cepin e poshtëm djathtas mbi ç'do pamje, me 12 veprime reale):
  `.build/nina.js` inline me `.build/install-nina.py` (10 shenjues ×1 · 1:1 · rib-xhirrimi +0),
  hyrja „🤖 Asistenti AI‟ `hidden:1`, hook `ninaSync()` te `render()`, boot `ninaMount()` **pas**
  bllokut `hashchange`; pohimet te blloku §16 (16 pika).
- `index.html` **522 297 kark · 529 689 bait · 5 846 rreshta (wc -l)** (§12 + §13 + §14; `node --check`
  mbi `<script>` → OK); testet **591 · 591 · 0** (§17 = 16 pohime për derën + rikthimin).
  §12 + §13 + §14 janë shtyer te GitHub, Pages rindërtohet vetë në çdo shtytje (matur:
  faqja e gjallë = e njëjta sha256 me skedarin lokal · `supabase/*`, `tests/*`, `.build/*`,
  `uploads/*`, `vercel.json` → 404). **E hapur te Auth:** `smtp_host = null` → email-et e
  rikthimit shkojnë vetëm te pronari i projektit derisa të vendoset SMTP (ose `hook_send_email`);
  `mailer_subjects_recovery`/`mailer_templates_recovery_content` janë ende anglisht (ndryshim
  vetëm në panelin e Auth). Kur të ndryshohet rrjedha, proof: `POST {url}/auth/v1/recover?redirect_to=…#/rikthim`
  → `200 {}` për email ekzistues DHE jo-ekzistues.
- Shtytja: u krye me token-in e dhënë nga përdoruesi (PAT klasik `ghp_…`, i shkruar vetëm në
  `/tmp/ghtok` me `umask 077` dhe `shred`-uar pas punës; asnjë gjurmë në depo — `git diff --cached`
  s'përmban `ghp_`). Pas ç'do raundi: `GIT_TERMINAL_PROMPT=0 git push --porcelain
  "https://x-access-token:${TOK}@github.com/genilufra-droid/eardhmja.git" main:main` dhe
  `curl -H "Authorization: Bearer $TOK" …/pages/builds/latest` (`building` → `built` ~30 s).
  **Kujdes:** tokeni klasik qarkulloi në bisedë → revokohet; për shtytje të reja preferohet
  fine-grained me `Contents:write` + `Pages:write`.
- 8 breshkat e `EASYPOS-MODELET.md` §10 janë të zbatuara: app-i (para §12: 465 629 kark ·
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
node tests/proto-test.mjs                     # 591 pika: 591 kaluan / 0 dështuan
python3 .build/install-copy.py --check        # §14: asnjë gjurmë zhvilluesi në faqe · fraqet e reja ×1
node .build/pdf-geo-check.mjs                 # gjeometria e PDF e modeleve: 6 dokumente · 0 anormale
python3 .build/install-fiskmodels.py --check  # §12 1:1 me .build/fiskmodels.js (8 shenjues)
python3 .build/install-nina.py --check        # §13 1:1 me .build/nina.js (10 shenjues)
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
7. ~~Asistenti virtual~~ **MBYLLUR (§13)**: paneli i Ninës mbi ç'do pamje me 12 veprime. E
   hapur: lidhja e butonave me hyrjet live të cloud-it (WhatsApp/eksporte tani punojnë mbi
   të dhënat e faqes), dhe `askUser` për modelet e reja (p.sh. „Faturë proforme‟) kur të
   kërkohet. Faqja e publikuar ende është 465 629 bait — §12/§13 s'janë shtyer.

## Kurthe që s'duhet përsëritur
- **Zëvendësimi i një RRESHTI brenda template-literal**: rreshti i fundit i `sbCard()` mbaronte
  me `</p>`;`; e zëvendësova me një rresht të ri pa `` ` ``+`; → template i pamylluar, dhe
  gabimi u shfaq 20 rreshta më larg (`Unexpected identifier 'i'`). Pas ç'do zëvendësimi
  rreshtash: `node --check` mbi të gjithë `<script>`-in (e kap menjëherë).
- **`EX_NEW` pa presje në hyrje** bashkon tokenët fqinjë (`SB_AUTO_MAP` + `"NINA"` →
  `SB_AUTO_MAPNINA`); `ast.parse` s'e kap — vetëm xhirrimi.
- **Shqipja me `’` brenda stringjeve**: titujt e testeve me `'` të drejtë (`s'bëhet`) thyenin
  sintaksën; në `.build/tests*.mjs` përdor vetëm `’`. Kontroll: `node --check .build/testsNN.mjs`
  para `splice-tests.py`.
- **`placeholder` s'lexohet si tekst**: testi që stripon tagjet (`txt()`) s'mund të kërkojë
  udhëzimet që jepen si `placeholder` — ato maten në markup, tek i pastri vetëm përmbajtja.
- **PDF**: `gap` te `{t:'text'}` **s'është** shtesë mbi `lh` (`y -= (it.gap || (lh+1))`) →
  `gap ≥ size + 6`; `pdfDoc` pa `wrap:true` nuk e mbështell kurrë tekstin (mbi ~608 pt del
  jashtë marinas); koka 2-rreshtore e tabelës kërkon `headUp` + `perHead` (p.sh.
  `Math.max(27, it.hH + 5) + headUp`) përndryshe rreshti i parë fshihet poshtë saj.
- **Instalues të rinj**: çdo zëvendësim `sub()` duhet të ruajë numërimin e kllapave (humba një
  `}` → `render()` u gjymtua dhe `node --check` dha `Unexpected end of input`); riparo me
  `git checkout -- index.html` → `install-fiskmodels.py` → `install-nina.py` → `--check`.
  Boot-i i ri vihet **pas** bllokut `hashchange` (testi i §11 e kërkon `render();` + `if (typeof
  window !== 'undefined')` rreshta fqinjë).
- **`splice-tests.py`**: blloqi i ri në `EX_NEW` duhet të nisë me **presje** — pa të Python
  bashkon tokenët fqinjë (`'SB_AUTO_MAP'` + `"NINA"` → `SB_AUTO_MAPNINA`) dhe skripta del me
  „përshikasi“; `ast.parse` s'e kap, vetëm xhirrimi.
- **shim-i i testeve** nuk implementon `outerHTML` → `ninaPaint`/`ninaMount` shkruajnë
  `innerHTML` te `#ninaLayer`, dhe dukshmëria bëhet vetëm me CSS (`#ninaLayer.open …`).
- **shqipja në Python**: stringje me `’` + `''` brenda thonjëzash të thjeshta → `SyntaxError`;
  përdor `"` jashtë. Tek `pip install`/`/tmp/*` nuk ruhen midis mesazheve (`pypdf`, `/tmp/app.js`).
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
