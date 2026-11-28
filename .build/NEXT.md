# Gjendja pas §15b + §15c + NINË dygjuhëshe live (28-11-2026)

## E mbyllur dhe e matur këtë raund
- **§15b · FLETA E PRINTIMIT** — ekrani = printimi = PDF-ja. `#fiskPrint` + `FISK_PRINT_CSS`
  gjenerohen nga `fiskBlocksSelfcare` / `fiskBlocksEfature` (të njëjtat blloqe me PDF-në), pa CSS
  që rregullon layout-in e app-it. `body.fp-on>*:not(#fiskPrint){display:none!important}` +
  `@media print button,select,input[type=file]{display:none!important}`; `.fp-page{min-height:258mm;
  display:flex}` + `.fp-foot{margin-top:auto}` + `.fp-page:last-child{page-break-after:auto}`.
  `beforeprint` → `fiskRender(id, model)` kur dokumenti është hapur në modal; `afterprint` →
  `fiskPrintClose()`. Kontrata: `fiskPrintHtml/fiskRender/fiskPrint/fiskPrintGo/fiskPrintClose/
  fiskQrSvg/fiskPrintPages(cfg)/FISK_PRINT_ON`.
- **NINA pa sugjerime, me zë, dygjuhëshe** — `NINA_STARTERS=[]`, `nina-chips` 0; një fushë;
  urdhërat `ninaCmd`→`ninaAct` ekzekutohen dhe flluska mban vetëm konfirmimin
  (`ninaCmdSay`) + butonin e veprimit me etiketën sipas gjuhës; EN ndërtuar amtare me `ninaAskEn`
  (mbi `lateList`/`sums`/`scopeDocs`); `ninaGl` me kufij `\p{L}` (`giu`); live me
  `SpeechRecognition` + ringjallje automatike të dëgjimit (`ninaAfterReply`).
- `.build/fiskmodels.js` **41 329 kark** · `.build/nina.js` **60 684 kark** · `index.html`
  **588 157 kark · 596 216 bait · 6 583 rreshta** — `proto-test` **601 · 601 ✓ · 0 ✗**. `node --check` OK · `proto-test`
  **600 · 600 ✓ · 0 ✗** · `pdf-geo-check` 6/6 · `pages-sim` 10 skedarë · 0 rrjedhje ·
  të 4 instaluesit `--check` OK · `check_migrations` 221/0/2 · `typecheck.sh` OK · `mkseed` OK.
- Proof i ruajtur në `.build/proof/`: `15b-sheet-ef-print.pdf` · `15b-sheet-self-print.pdf`
  (dalja e vërtetë e printimit, A4) + `15b-sheet-ef-p1..p5.png` · `15b-sheet-self-p1.png`
  (faqet e renderuara) + `15b-nina-en-report.png` · `15b-nina-sq-execute.png`.
  Rikrijohet me `python3 -m http.server 8099` + `page.pdf(format='A4', prefer_css_page_size=True)`
  (skriptet e përkohshme ishin `/tmp/topdf.py`, `/tmp/shots9.py`).
- **Paralajmërim**: faqësimin i printimit MATET me `page.pdf()`, jo me numërim të `.fp-page` në DOM
  (kontejneri `position:fixed` printonte 1 faqe ndërsa DOM-i dërgonte 5; rregulli
  `body.fp-on #fiskPrint, #fiskPrint{position:static!important…}` + pohimi te §15b e ndalën
  rikthimin).

## Kontrolli që duhet ribërë pas çdo ndryshimi (radha e detyrueshme)
```
python3 .build/reinstall-seam.py            # 1) burimi i faqes
python3 .build/install-fiskmodels.py        # 2) moduli §12/§15 + patch-et e printimit
python3 .build/install-nina.py              # 3) moduli §13
python3 .build/install-copy.py              # 4) tekstet §14
python3 .build/splice-tests.py              # 5) blloqet e testeve në tests/proto-test.mjs
node tests/proto-test.mjs                   #    600 pika · 600 ✓ · 0 ✗
node .build/pdf-geo-check.mjs               #    6 dokumente · 0 anormale
python3 .build/install-fiskmodels.py --check   # 38 shenjues ×1 · moduli 1:1
python3 .build/install-nina.py --check         # 16 presentë · 3 të ndaluara 0 · 1:1
python3 .build/install-copy.py --check && python3 .build/mknina.py --check
python3 .build/pages-sim.py                 #    10 skedarë · 0 rrjedhje · ./assets ✓
awk '/<script>/{f=1;next} /<\/script>/{f=0} f' index.html > /tmp/all.js && node --check /tmp/all.js
python3 supabase/tools/check_migrations.py && bash supabase/tools/typecheck.sh && node .build/mkseed.mjs --check
```
**Rregulli që u dash nga dhembja:** `node --check` pas *splicimit* është dëshmia — jo para; dhe
nuk futet kurrë JS me regex nëpër dy shtresa heredoc (patch-i i parë i `ninaGl` dyfishoi
backslash-at → `missing ) after argument list`). Shkruaj bllokun në skedar të vetëm
(`/tmp/*.js`, `node --check` aty) dhe kopjo tekstin, ose shmang regex-in në patch.

## §15c (i fundit) — modali i dokumentit
- Një buton hyrjeje `🖨 Fatura · print / PDF` (`fiskPrint(id)` pa model → `fiskModelFor`);
  ndërruesi i modelit te shiriti i fletës (`.fp-sw`, `fiskModelShort`); pjesa tjetër te
  `⋯ Më shumë` (`<details class="more">` + CSS `fiskUiStyle` i injektuar nga moduli).
- Rajoni ndërrohet nga `install-fiskmodels.py` (`showDoc:fleta`) **brenda kufijve të `showDoc`** —
  mos e ankoroni tek `<div class="flex dof">` pa kufij, se `showPartner` e ka të njëjtin rresht.

## E hapur
1. **Publikimi — bërë**: `fbc0add → 8bb587f`, Pages `built`, faqja e gjallë 593 503 bait me
   **sha256 identike** me lokalin. Ç'do raund i ri kërkon token nga përdoruesi (të vjetrat u
   `shred`-uan); radha: `umask 077` + `/tmp/ghtok` → `GIT_TERMINAL_PROMPT=0 git -c credential.helper=
   push --porcelain https://x-access-token:${TOK}@…/eardhmja.git main:main` → `pages/builds/latest`
   → `shred -u /tmp/ghtok`. Tokeni i fundit duhet revokuar nga github.com/settings/tokens.
2. **QR i pagesës** kërkon IBAN: `S.iban[company_id]` vendoset te Cilësimet (`waIban`), nuk është
   në seed as në skemën live — sjellje e qëllimshme (s'shpiket llogari bankare).
3. `smtp_host = null` + 7 shabllonet angleze të Auth (tekstet gati në `supabase/AUTH-EMAILS-SQ.md`).
4. Edge Functions të padeployuara (`sync-cis` → `404`) dhe `seed.sql` i pangarkuar — parathënie
   të njëjta si §53.
