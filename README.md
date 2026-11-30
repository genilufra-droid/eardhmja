# AutoPilot · back-office me TVSH, stok, pagesa dhe marketing

Një aplikacion i vetëm HTML (pa build, pa server) + një shtresë opsionale Supabase.
**Kjo degë (rrënja e repo-s) është ajo që shërbehet nga GitHub Pages:** `index.html` i
plotë — 16 pamjet (`VIEWS`), 114 raportet (`REPORTS`, 7 grupe), TVSH-ja, përputhja e
pranimeve, Bordi, eksportet xlsx/PDF, regjistrimi fiskal, zëri dhe thellimi i URL-së `#doc=`.

| Sa | Vlera (e matur, jo e supozuar) |
|---|---|
| `index.html` | 643 390 kark · 652 547 bait · 7 533 rreshta · i vetmi skedar që kërkon shfletuesi për të punuar (plus `./assets/brand/*` për markën dhe `./assets/ocr/*` për motorët e skanerit) |
| Motorët e skanerit | `assets/ocr/` · **9.5 MB · 7 skedarë** (pdf.js 20 KB + worker, tesseract.js + worker + core SIMD, `eng`/`sqi` të ngjeshur) + `PROVENANCE.txt` (versionet · sha256 · lejet Apache-2.0) · të vinçuar në depo, pa CDN |
| `vendor/supabase-2.45.0.js` | 108 678 kark · UMD, `createClient` — SDK i vinçuar në repo, pa detyrim CDN |
| `supabase/migrations/` | **12 skedarë**, të 12 zbatuar në instancën `uqwcccvhihwzegntoikj` (0011 = kohë-real · 0012 = pariteti me tregun) |
| Struktura live | **22 tabela · 8 pamje · 1 matview · 51 politika · RLS aktive 22/22** · `documents` 37 kolona · publikimi kohë-real 14 tabela · Postgres 17.12 (introspektim me `information_schema`/`pg_policies`, §48) |
| Prova e identitetit | `select * from public.rls_selftest()` → **45/45** (matje live para 0012); skeda ka tani **52 kontrolle** — grupi i ri `C1..C6` për arkën e ditës u verifikua me prober ekuivalentë live (`§48`) dhe `psql -f e rinxjeh të gjithë serinë` |
| Demo live | 6 role (`manager`, `accountant`, `cashier`, `warehouse`, `marketing`, **`owner`**) · tabela e matur te §3 |
| Suite e faqes | `node tests/proto-test.mjs` → **615 pika · 542 kaluan · 0 dështuan** (18 për hostimin, 24 për shtresën Supabase, 18 për paritetin me tregun §10: 15 në app + 3 në cloud; ~26 s, pa timeout-e të humbur) |
| Multi-kompani | ndërruesi i sipërm merr emrat nga `companies` **nën RLS** · `node .build/scope-live.mjs` → **32/32** pohime me 5 përdorues realë (§3c, §3d) |
| Automatizime | pamja 17: **12 rregulla** Ekonomist/Jurist/Magazinier me prag L1–L2 + shkrim në cloud (`sbPatch`) + gate «arka e ditës» · §3d, §48 |
| Kohë-real | kanale private `autopilot:<companyId>` · **14/14** pohime mbi REST+WebSocket (`node .build/realtime-tenant.mjs`) · 2 kompani demo |
| Faqja live | <https://genilufra-droid.github.io/eardhmja/> · u rindërtua për commit-in e §15c: **596 216 bait** (përputhet me skedarin), 0 rrjedhje (SQL/testet/`.build` → 404) |
| Hostim i dytë (Vercel) | konfiguruar në depo: `vercel.json` + `.build/pages-export.py` (eksport i të njëjtës bashkësi, 10 skedarë · 836 077 kark) · **deri te hapi i autorizimit** (§49) |
| Paritet me tregun (§10) | formatet DPT të detyrueshme (NSLF 32-hex · NIVF numerik), korrigjueset NK/ND, pagesë e panjohur, radhë ritransmetimi, faturë përmbledhëse, arka e ditës · `node .build/cash-live.mjs` → **16/16** me 4 përdorues realë në cloud · §48 |

---

## 1. Publikimi — bërë, faqja është online

**URL:** <https://genilufra-droid.github.io/eardhmja/> · **repo:** <https://github.com/genilufra-droid/eardhmja>
(dega `main`, Pages nga rrënja, Jekyll me `exclude:`)

Ripublikimi është vetëm shtytje:

```bash
git add -A && git commit -m "…" && git push origin main     # Pages rindërtohet vetë (30–90 s)
```

Verifikimi që u bë mbi faqen live (sha256 i njëjtë me skedarët lokalë, `curl` nga jashtë):

| Kërkesa | E matur |
|---|---|
| `GET /eardhmja/` | `200` · 403 421 kark *(build i atij momenti, `286055b`)* · sha256 `0ac65da2…` **identike** me `index.html` · `<html lang="sq">` |
| `GET /eardhmja/vendor/supabase-2.45.0.js` | `200` · 108 678 kark · identik |
| `GET /eardhmja/vendor/26.supabase.js` | `200` · 221 kark · identik (chunk-u `ws` i të njëjtit UMD) |
| `GET /eardhmja/autopilot.supabase.json` | `200` · 196 kark · identik |
| `/eardhmja/supabase/seed.sql`, `/supabase/migrations/0001_tables.sql`, `/supabase/README.md`, `/tests/proto-test.mjs`, `/.build/sbseam.js`, `/_config.yml`, `/README.md`, `/package.json` | **`404`** — përjashtimet e `_config.yml` funksionojnë |
| `OPTIONS /auth/v1/token?grant_type=password` me `Origin: https://genilufra-droid.github.io` | `200` |
| `POST /auth/v1/token` me të njëjtin `Origin` | `200` · `access-control-allow-origin: https://genilufra-droid.github.io` · `user.role=authenticated` → **hyrja punon nga faqja e hostuar** |
| `GET /rest/v1/…` pa sesion | `401 · 42501 permission denied` (siç duhet) |

Hapat e API-së që u bënë një herë (për referencë, nëse rifillohet repo-ja):

```bash
curl -X POST https://api.github.com/repos/genilufra-droid/eardhmja/pages \
  -H "Authorization: Bearer <PAT>" -d '{"source":{"branch":"main","path":"/"},"build_type":"legacy"}'   # → 201
curl https://api.github.com/repos/genilufra-droid/eardhmja/pages/builds/latest    # → status: built
```

Nëse ndonjëherë do që të publikohet gjithçka (repo private që shërben edhe si dokumentacion),
fshi `_config.yml` dhe vi `.nojekyll`. Kujdes: atëherë `supabase/migrations/*.sql` dhe
`seed.sql` (351 430 kark) shërbehen nga faqja — jo nga repo-ja.

## 2. Lidhja me Supabase (opsionale, por e gatshme)

`./autopilot.supabase.json` (në të njëjtën dege me `index.html`) e heq hapin manual:

```json
{ "url": "https://uqwcccvhihwzegntoikj.supabase.co",
  "anonKey": "sb_publishable_…",
  "ready": ["documents"], "autoload": false }
```

Radha e zbulimit është (parakuptohet pa pyetur): `window.__AUTOPILOT_SB` →
`<script type="application/json" id="autopilot-sb-config">` brenda HTML → `./autopilot.supabase.json`
→ `localStorage` (ç'ruan kartela **Migrimi → Shtresa e të dhënave**). `autoload: true` bën
hidrataren nëse ka sesion; `ready` është lista e tabelave që Supabase i zëvendëson (mbetja
mbetet lokale — kjo është marrëveshja e migrimit hap pas hapi).

Kodi refuzon në hyrje çelësin e gabuar: `sb_secret_…` dhe një JWT me `role=service_role`
nuk pranohen kurrë në browser (faqja publike e ka kodin e hapur); `url` duhet të përputhet
me `^https://<ref>.supabase.co$`. Kyçi publik (publishable/anon) është i pari për
të qenën publik — sigurinë e mban RLS-ja, jo fshehtja e kyçit.

## 3. Hyrja dhe rolet (të matura mbi instancën, 27-11-2026)

Karta e Migrimit ka `email + fjalëkalim → Hyr` (`auth.signInWithPassword`), pastaj
`⟳ Faro nga Supabase`. `./autopilot.supabase.json` ka `ready: ["documents","goods_receipts"]`
(dokumente + pranime nga baza, pjesa tjetër mbetet lokale).

6 përdorues demo (të njëjtin fjalëkalim). Fjalëkalimi ** nuk është në repo**: u rrotullua
pas shtytjes së parë, andaj kopja që ndeshet në historikun `286055b` (`.build/role-matrix.mjs`
i vjetër) është i vdekur — `POST /auth/v1/token` me të kthen `400 · invalid_credentials`, me të
 riun `200`. Vlera aktuale merret nga bloku i konfigurimit të projektit; për scripte vendoset si `DEMO_PW`.

| Email | Roli në `memberships` | `GET documents` | `POST documents` | `POST goods_receipts` (Qendrore) | (tjetër) | `PATCH pranimet` | `DELETE documents` |
|---|---|---|---|---|---|---|---|
| `menaxhere@…` | `manager` | 1 rresht | **201** | `403` (s’ është magazinier) | 4 rreshta stok | 2 rreshta | 0 (`owner` vetëm) |
| `kontabilitet@…` | `accountant` | 1 | **201** | `403` | 4 | 2 | 0 |
| `kase@…` | `cashier` | 1 | **`403 · 42501`** | `403` | 4 | **0 rreshta** | 0 |
| `magaziniere@…` | `warehouse` + `warehouse_id`=Qendrore | 1 | `403` | **201** | **2 rreshta** (vetëm magazina e vet) | 2 | 0 |
| `marketing@…` | `marketing` | 1 | `403` | `403` | 4 | **0 rreshta** | 0 |
| `pronare@…` | `owner` | 1 | **201** | `403` | 4 | 2 | **3 rreshta** (polika e vetme që lejon fshirje) |

Që rreshtat të mos jenë thjesht të parë, por të matur: kolonat vijnë nga të njëjtat
kërkesa REST që bën shfletuesi, dhe duket edhe kufizimi i revokuar — `documents_read` /
`stock_read` / `v_rpt_stock` filtojnë nga `memberships.warehouse_id`, prandaj magazinierit i
dalin 2 nga 4 lëvizje. Ky është saktësisht ai që do të trashëgojë `vision.ts`.

Ripërsërit matjen me:

```bash
DEMO_PW='<fjalëkalimi i demo-s>' node .build/role-matrix.mjs
```

Skripti lexon në një kalvari dhe shkruan në tjetrin (përndryshe numrat e leximit rriten nga
rreshtat `MTRIX*` që vetë prova hodhi), fjalëkalimin e merr vetëm nga mjedisi, dhe pas
shkrimeve pastron: `DELETE documents` ia lejon vetëm `owner`-it (polika `documents_delete`),
për `goods_receipts` s'ka politikë `delete` fare — andaj pranimet e provës pastrohen me SQL.
**Kurth që u ndreq gjatë kësaj:** `204` nga PostgREST nuk do të thotë "u fshi" — kthehet edhe
kur RLS nuk prek asnjë rresht; prandaj pastrimi kërkon `Prefer: return=representation` dhe
numëron kthimin.

Rreshtat e demonstrimit: 1 kompani (`Demo AutoPilot sh.p.k.` · NIPT `L42618903P`), 2 magazinë,
1 faturë prurjeje `187/2026` (40 000 + 8 000 TVSH = 48 000 L) me 1 resht, 1 kundërshtar,
2 pranime (njëra `ok`, tjetra `missing_invoice` → exception-at e Bordit), 4 lëvizje stok.
Për t’i hequr: `delete from public.documents; delete from public.goods_receipts;
delete from public.stock_movements; delete from public.companies;` +
`delete from auth.users where email like '%@autopilot.al';`.
Krijuar me `POST /auth/v1/signup` (jo me insert manual — shih `supabase/DEPLOY-LOG.md` §31 dhe
§42 për pronarin); `disable_signup` u kthye në `true` dhe `mailer_autoconfirm` në `false` pas
provës (konfigurimi tregon edhe `site_url = https://genilufra-droid.github.io/eardhmja/`).

## 3a. Marka dhe hyrja profesionale

Logoja e zgjedhur është burimi `brand/autopilot-logo.png` (2656×880); asetet e faqes
gjenerohen me `python3 .build/mkbrand.py` (PRNG i njëjtë → të ripërsëritshme):

| Skedari | Për | Përmasa · bajt |
|---|---|---|
| `assets/brand/autopilot-lockup-light.png` | porta e hyrjes (sfond i errët) | 1368×282 · 36 416 |
| `assets/brand/autopilot-lockup-dark.png` | fatura/eksperte mbi të bardhë | 1368×282 · 151 573 |
| `assets/brand/autopilot-mark-light.png` | shiriti anësor (i errët) | 256×256 · 23 861 |
| `assets/brand/autopilot-mark.png` | dokumente, PDF, dërgesa | 256×256 · 37 000 |
| `assets/brand/favicon-32.png` · `favicon-180.png` | skeda e shfletuesit · apple-touch | 32 · 180 |

Si punon pa u prishur kurrë:
- çdo referencë është `./assets/...` (relativ) → funksionon nën `https://…/eardhmja/`
  **dhe** me `file://`; testi e mat këtë (0 referenca absolute);
- nëse aseteti s'mbërrihet (offline, `file://` pa dosje), `onerror` kthen markën inline SVG
  te porta dhe emojin „⚡" te shiriti — faqja s'ka pamje të thyer;
- PNG-të kontrollohen me kokë të vërtetë + madhësi në `pages-sim` dhe në testin e markës;
- burimi (`brand/`) dhe variantet e refuzuara (`Unselected files/`) janë të përjashtuara nga
  publikimi (`_config.yml exclude`), por mbeten në repo.

Koka e faqes ka `favicon-32`, `apple-touch-icon` (180), `theme-color #0f3c36`.

## 3b. Sinkronizim kohë-real (multi-user) — si punon

- **Kanal nga kompania:** `autopilot:<uuid i kompanisë>`, `private: true`. Hyrja autorizohet
  nga politika `autopilot_channel_subscribe` te `realtime.messages` (migrimi **0011**): jo-anëtarët
  dhe `anon` merr `Unauthorized`, prandaj kanali s'është rrugë dalëse përtej RLS-së.
- **Çfarë dëgjohet:** `postgres_changes` për `documents`, `goods_receipts`, `goods_receipt_lines`,
  `stock_movements`, `campaigns`, `wa_messages`, `memberships` → debounce 350 ms → `sbLoad([tabelë])`
  → `render()`. Të dhënat e tabelave lokale (`!sbOn`) përjashtohen me `ignored`; ngjarjet e një
  kompanie tjetër me `skipped` (filtër sipas `record.company_id`, sepse dërgesa e rreshtit
  filtrohet nga RLS e *tabelës*, jo nga tema).
- **Prania:** `ch.track({email, company, at})` + `presence` → ndisha „● live · N brenda"
  (`window.AutoPilot.supabase.rt.badge()`); politika `autopilot_channel_publish` e bën `track()`
  të lejuar vetëm për anëtarët.
- **Porta e hyrjes:** kur ka konfigurim por s'ka sesion, `sbGateShow()` hap një ekran të vetëm
  me markën SVG, email/fjalëkalim, gabim të lexueshëm dhe daljen „Vazhdo pa u identifikuar"
  (prototipi lokal nuk bllokohet kurrë). Pas `signInWithPassword` porta mbytet vetë, hidrataret
  dhe nisen kanalet.
- **Rrotullimi i kompanisë** nuk kërkon kod në aplikacion: një watcher 3 s në `sbRtStart()`
  e rifillon kanalin kur `S.companyId` ndryshon (vetëm kur dokumenta është e dukshme).

Prova e mbi instancën (të 14 pohimet): `DEMO_PW='…' node .build/realtime-tenant.mjs` —
INSERT/UPDATE mbërrijnë me `record` të plotë (me `company_id`); përdorues i vetëm në A
s'merr lajm për B; `anon` refuzohet; broadcast + presence kalojnë; ndalja lë 0 kanale/timerë.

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
| Vlefshmëria e strukturës | `sbApplyScope` refuzon `companies` bosh ose pa anëtarësim | faqja nuk preket; arsyeja njoftohet te karta |
| Izolimi i listës | REST me 4 JWT (`menaxhere`, `pronare`, `kontabilitet`, `marketing`) | 2 · 2 · **1 (A)** · **1 (B)** |
| Projektioni | `companies` ⊆ projektimi i `memberships` | ✓ për 4/4 përdorues |
| Pastrimi i skopës | `S.companyId='c1'` + strukturë reale → `all/all` | ✓ (asnjë UUID fantazmë) |
| Ndërruesi | `renderShell()` me të dhëna live | 3 opsione: `all` + UUID e A + UUID e B; asnjë `c1` |
| Ndarja e rreshtave | `scopeDocs()` për A dhe B mbi dokumente reale | 1 + 1 = 2, asnjë dokument i përzier |
| Pamjet | 16 pamje × 3 skope, me dokumente reale | 294k kark HTML · asnjë `undefined`/`NaN` |
| Dalja | `sbRestoreScope()` | `c1,c2` · pa gjurmë UUID |

**Dy gabime reale që zbuloi matja** (të ndrequra në bërthamë, jo në test):
`memo()` merrte `acts[0]` pa parë se a ka aktivitete tenant → pamje e bardhë; dhe format
(`vMobile`, OCR, fatura manuale, TVSH) e kishin `'c1'` të fiksuar si parazgjedhje → tani
`defCo()` merr firmën e parë të disponueshme. `co()`/`act()`/`wh()` kthejnë një objekt
«ghost» (`tenant 5417530c`) kur një rresht ka mbetur pa firmë, që asnjë sinkronizim i
pambyllur të mos e bardhosojë faqen.

**Kufijtë:** rolet që shkruajnë dhe matrika e shkrimit janë te §3;
`activities`/`warehouses` lexohen por nuk shkruhen nga faqja (menaxhimi i tyre është në
Dashboard/SQL); ndërrimi i kompanisë rifillon kanalin kohë-real brenda 3 s (§3b).

## 3d. Automatizimet e roleve (pamja 17) — ç'bëhet pa njeri, ç'kërkon një klikim

Pamja **⚡ Automatizimet** (`vAuto` + `AUTO_RULES`) merr punën që ekonomisti, juristi dhe
magazinieri e bënin me dorë. Çdo rregull është i mbyllur në vete: filtri mbi gjendjen
aktuale (lista shkurtvetë kur puna mbaron), shkalla (`auto` / `propozim` / `njoftim`),
dhe veprimi. Nuk ka rregulla dekorative — secili gjendet në test se ka objekt.

| Rregulli | Rol | Shkalla | Veprimi | Prag autonomia |
|---|---|---|---|---|
| `post-hc` | Ekonomist | auto | faturë OCR ≥97% me FIC + rreshta të përputhur → `status=posted` | L2 |
| `link-gr` | Magazinier | auto | blerje e regjistruar pa pranim → gjenerohet `goods_receipt` 1:1 | L2 |
| `ask-inv` | Magazinier | auto | pranim pa faturë > 3 ditë → kërkohet fatura + shënim | L2 |
| `diff-ok` | Magazinier | propozim | diferencë sasje ≤5% → mbyllet si korrigjim stoku | L1 |
| `late-pay` | Ekonomist | propozim | shitje pas afati → paketë modalesh (WhatsApp + email) | L1 |
| `legal-case` | Jurist | propozim | detyrim 30+ ditë → dosje ndjekjeje (shënim te dokumenti) | L1 |
| `legal-nipt` | Jurist | njoftim | faturë joparash pa NIPT blerësi (rrezik TVSH) | — |
| `legal-exp` | Jurist | njoftim | lotë që skadojnë brenda 21 ditëve | — |
| `stock-neg` | Magazinier | njoftim | stok negativ / pa çmim (integritet llogaritjesh) | — |
| `vat-close` | Ekonomist | njoftim | muaji pa dokumente të hapura → libri i TVSH-së gati | — |

**Nivelet:** L0 nuk lëviz asgjë · L1 lejon vetëm propozimet (një klikim) · L2+ lejon
auto-regjistrimet. Butoni «⚡ Ekzekuto gjithçka të sigurt» ka vetëm rregujt `auto` —
propozimet s'mbyllen kurrë pa njeri. Çdo veprim lë rresht në `S.audit` me prefiks `⚡ `.

**Shkrimi në cloud (blloku 3e i shtresës):** pas veprimit, bërthama troket në hook-un
`window.__sbAutoAfter(id, objekt)`; shtresa e përkthen në **PATCH** REST (`sbPatch`) për
rregujt që kanë kolona të forta (status/reviewed_at te `documents`, match/note te
`goods_receipts`) — jo `upsert`, sepse payload-i i pjesshëm dështon te NOT NULL. Pa
konfigurim ose kur tabela është `lokale`, veprimi mbetet thjesht lokal (s'ka gabim).
RLS është leja e vetme: nëse roli s'ka `update`, ndryshimi kthehet me 0 rreshta.

**Si matet:** `node .build/scope-live.mjs` (§5) e xhiron `sbPatch`-n e dërguar me klient
REST real dhe 5 përdorues: kontabiliteti e kthen dokumentin A në `review` (1 rresht),
përdoruesi i B mbi të njëjtin dokument → 0 rreshta (RLS e filtroj), menaxheri e kthen
`posted`, kontabiliteti nuk e prek dot dokumentin e B, magazinieria shkruan `note+match`
te pranimi — dhe të dhënat demo kthehen si ishin.

## 3e. Dy modelet zyrtare të faturës tatimore (§12)

Çdo faturë tatimore — **shitje dhe blerje** — printohet me njërën nga dy formatet zyrtare, të
ndërtuara 1:1 mbi dy mostrea reale (printi „FATURË TATIMORE · Vetëfaturim‟ i DPT-së dhe
„Faturë Elektronike · PLATFORMA QENDRORE E FATURAVE‟, EN 16931 / `urn:cen.eu:en16931:2017`):

| Modeli (`fiskCfg().model`) | Ç'shtyp | Kur përdoret |
| --- | --- | --- |
| `selfcare` (paracaktuar) | titulli **FATURË TATIMORE** + numri + „- Vetëfaturim -‟; `Data/Ora · Fatura Nr. · Kodi.biznesit · Kodi operatorit · NSLF · NIVF`; dy kode QR (**Kodi QR Pagesa** + **Kodi QR Fiskalizmi**); blloqet **SHITËSI / BLERËSI** + afati/mënyra/banka/IBAN/SWIFT/monedha/kursi; tabela 8-shtyllëshe me `Total sasia`; `Kodi TVSH-së · Vlera pa TVSH · Vlera e TVSH-s`; `PA TVSH · TVSH · TOTALI PER TU PAGUAR · TOTALI ALL`; `Shënimet:`; nënshkrimet Shitësi/Blerësi; ligji 87/2019 + Udhëzimi 16/2020 | dora te klienti, arkë, printim |
| `efature` | **5 faqe A4, të radhitura si mostra**: 1 · koka *Faturë Elektronike / PLATFORMA QENDRORE E FATURAVE* + karta e shitësit + `INFORMACIONE TË FATURËS` (kod/loj **388 · Faturë tatimore**, `urn:cen.eu:en16931:2017`, `Lloji i Procesit P1`, `Faturë borxh i keq False`) + `TË DHËNAT E FATURËS` (numri, data+ora, monedha, periudha e dokumentit, `Kodi i vendit të ushtrimit të veprimtarisë së biznesit`, `Kodi i operatorit`, `NIVF`, `NSLF`) + karta **BLERËSI / KLIENTI**; 2 · `ARTIKUJT E FATURËS` (tabelë 11-shtyllëshe, `Ulja e çmimit` dhe `Vlera e shtesës` + totalët e kolonave) + `SHPËRNDARJA E TVSH-SË` + `TOTAL NË ALL` (5 rreshta, `= totali me TVSH - pagesat`); 3 · `INFORMACIONI I PAGESËS` me `Afati i pagesës` + **një bllok për çdo llogari** (`Mënyra e pagesës · Emri i llogarisë (KOD)(ALL) · IBAN · SWIFT · Emri i bankës · Përshkrimi i pagesës`); 4 · dy **Kod QR** (`Kodi QR Pagesa`, `Kodi QR Fiskalizimi`) me tekstin e nënshtruar të mostrës; 5 · `Specifikimi i hollësishëm i artikullit të faturës` (tabelë + `Shuma bazë` me 4 shifra dhjetore me pikë, `Sasia` pa njësi, `Njësia e Matjes`); në fund të çdo faqeje blloqet DPT `0800 14 14` / AKSHI + `faqja n/5` | dërgesa në platformë, kontabilitet |
| `udhezim` | paraqitja sipas Udhëzimit 16/2020 (e mëparshmja) | krahasim / dokumentim |

**Rregullat e zbatuara** (maten me `tests/proto-test.mjs`, blloku §15 — 19 pohime):

* asnjë numër nuk llogaritet në model: rreshtat, nëntotalet, TVSH dhe totalët lexohen nga
  dokumenti (`d.items`, `d.total_wo_vat`, `d.vat`, `d.total`); `NSLF = d.iic`, `NIVF = d.fic`;
* monedha konvertohet nga `d.currency{code,rate}` — `TOTALI ALL` është gjithmonë vlera në ALL,
  ç'do shumë e faturës kalon nga `fiskCur(d).of()`; numrat `1234.56` te vetëfaturimi dhe
  `1 234,56` te platforma (si në mostër);
* pagesa/IBAN/SWIFT merren nga `S.iban[company_id]` + `fiskIds()`; QR e pagesës printohet vetëm
  kur ka IBAN, QR fiskale = `DPT_VERIFY + iic`; pa `iic` s'ka QR dhe dokumenti shënohet
  „pa fiskalizim‟; pa `NSLF/NIVF` modeli e thotë hapur (s'falsifikohet asnjëherë);
* te **blerja** rolet kthehen (`fiskParties`): furnitori shfaqet te bllokua i shitësit vetëm
  kur dokumenti e ka atë rol — te blerja „ne‟ jemi blerësi;
* **fideliteti me mostër**: `Shuma bazë` printohet `29.2407` (4 shifra, pikë), datat `dd.mm.vjjjj`,
  shumat `81 632,10 ALL` (hapësirë + presje); kartat e palëve kanë 8 rreshtat e mostrës (`Emri · Emri
  tregtar · NIPT · Adresa · Qyteti dhe Kodi postar · Shteti · Personi i kontaktit · Adresa elektronike`)
  dhe ç'do seksion ka titull me **vijë nënë**, si në PDF-në burim; kur dokumentit i mungon diçka (IBAN,
  NSLF, NIVF, kodi i biznesit) faqja e printuar e **thotë hapur**, nuk mbush me vlera të shpika;
* motorri i PDF-së u zgjerua për këtë model (nga i njëjti instalues, 7 patch-e, të gjitha të
  përsëritshme): bllok `page` (faqe e detyruar + `faqja n/N`), `kv` që mbështjell **edhe etiketat**
  kur kolona ngushtohet nga `cols`, karta që kalon në faqe tjetër nëse nuk nxirret, footer me shumë
  rreshta; dhe u ndreq teza WinAnsi ku `‘` dhe `’` ishin të shkëmbyera (thonjëzat printoheshin përmbys);
* ID-të e DPT-së (kodi i biznesit, kodi i operatorit, banka, SWIFT) **vendosen manualisht** te
  Cilësimet → kanali fiskal (`fiskIds`), se i krijon sistemi i administratës; dhe modeli i
  paracaktuar zgjidhet aty (`FISK_SET_CO()` mban zgjedhjen për kompani).

Burimi i modulit: `.build/fiskmodels.js` (38 593 kark) + instaluesi `.build/install-fiskmodels.py`
(`--check` vërteton 1:1 me faqen). Gjeometria e printuar matet me `node .build/pdf-geo-check.mjs`
(marina, mbivendosje me kokën e tabelës, avancimi i rreshtave — 6 dokumente, 0 anormale).

### 3e′. Ekrani = printimi = PDF (§15b)

Fatura nuk «ngjan» me modelin vetëm kur eksportohet PDF: e njëjta fletë A4 shfaqet **në ekran**
dhe del nga **Ctrl/⌘+P**. `fiskPrintHtml(d, model)` ushqehet me **të njëjtat blloqe**
(`fiskBlocksSelfcare` / `fiskBlocksEfature`) që ushqejnë PDF-në — pra në fletë nuk ka as rreshta
shtesë, as numra të rishkruar, as CSS që përpiqet të rregullojë layout-in e aplikacionit.

* struktura: `#fiskPrint` + `body.fp-on`; `FISK_PRINT_CSS` vendos `@page{size:A4}`,
  `page-break-after:always` midis faqeve (dhe `auto` te e fundit, që të mos dalë faqe bosh),
  `.fp-page{min-height:258mm}` me `display:flex` dhe `.fp-foot{margin-top:auto}` — footer-i
  `0800 14 14 · einvoice_support@tatime.gov.al · AKSHI +355 422 77750 · faqja n/5` ulet poshtë
  ç'do faqeje, si në mostër;
* faqësimin e bën vetë shfletuesi: `@media print` duhet t'i kthejë kontejnerin në
  `position:static` me **të njëjtën specifikë** si rregullin e ekranit (`body.fp-on #fiskPrint`),
  përndryshe Chromium printon vetëm faqen e parë; `page.pdf()` i testohet me
  `prefer_css_page_size` → 5 faqe A4 (`.build/proof/15b-sheet-ef-print.pdf`);
* **pa butona**: `body.fp-on>*:not(#fiskPrint){display:none!important}` fsheh aplikacionin,
  panelin e Ninës dhe shiritin e mjeteve; në `@media print` fshihen edhe `button`, `select`,
  `input[type=file]` — dhe fleta vetë nuk ka asnjë `<button>`/`onclick`, andaj Ctrl+P direkt
  nga modalin e dokumentit printon **vetëm faturën** (`beforeprint` e gjeneron fletën,
  `afterprint` e çliron);
* QR-at sjellin faqen 4: me IBAN të vendosur te Cilësimet delën **dy** kode (verifikimi +
  pagesa, si në mostër), pa IBAN vetëm ai i verifikimit dhe shkruhet hapur pse mungon;
* `Esc` e mbyll; shiriti `🖨 Printo · ⬇ PDF · ✕ Mbyll` është `.noprint` dhe mban edhe
  **ndërruesin e modelit** (`Vetëfaturim DPT · Faturë elektronike`, `fiskModelShort`) — pra modeli
  ndryshohet aty ku shihet fleta, jo në modalin e dokumentit;
* **modali i dokumentit është i qetë (§15c)**: një buton `🖨 Fatura · print / PDF`
  (`fiskPrint(id)` → modeli i konfiguruar te Cilësimet), `📲 Dërgo në WhatsApp`, `✎ Redakto`,
  `Mbyll`, plus `⋯ Më shumë` (`<details>` + CSS `fiskUiStyle`, pa biblioteka) ku jetojnë
  `↩ Notë Krediti` · `↪ Notë Debiti` · `⬇ PDF i modelit` · `📄 Fatura si PDF` · `🔗 Kopjo linkun` ·
  `🖨 Printo pamjen`; kur dokumenta është `review` shtohen `Refuzo` · `✓ Konfirmo & regjistro`.
  Asnjë veprim s'u hoq — nuk ka më dy butona të njëjtin model (12 elemente → 4 + ⋯);
  Poronia e tij te testet: `fiskPrint('<id>','selfcare'|'efature')`.

## 3f. Nina — asistentja në cepin e poshtëm (§13, sjellje si Nina e Nitro)

Asistenti nuk është më një buton në menu: **Nina** jeton në cepin e poshtëm djathtas mbi ç'do
pamje (fab me **figurën e Ninës** + pikë „online‟) dhe hap një panel 392 px i gjerë me: kokë (figura, emri, statusi,
ç'sheh tani), bisedë me flluska, tregues „Nina po shkruan…‟ (3 pika), një fushë e vetme
(`Pyet ose urdhëro Nina…`) me diktim nga mikrofoni, dhe `Lexo me zë / ⏹ / kopjo / ripro`
te ç'do përgjigje. **Nuk ka pyetje sugjeruese** — as filisa në fillim, as chip-e nën flluska
(`NINA_STARTERS = []`, `grep -c 'nina-chips' index.html` → **0**): personi flet ose shkruan,
Nina ekzekuton. Kur biseda është bosh, paneli jep **kartën me hapat 1-2-3** („Pyet · Numrat janë
të njëjtë · Vepro‟), si faqet e konvertimit të Nitro, jo një rresht të vetëm mirëseardhjeje. Mbyllet
me `✕` ose `Esc`; `Ctrl/⌘+K` e hap; kur hapet mbi kartën e hyrjes merr `z-index` mbi derë
(`body.sbGating`), pra punon edhe para identifikimit. Print-mode e fsheh panelin.

**Sjellja sipas modelit të Diellës** (e-Albania/AKSHI: avatar + gjuhë e thjeshtë + të fton të
pyesësh + e gjen shërbimin vetë + vepron me një komandë): koka e flluskës fillon me
**përshëndetjen sipas orës** (`Mirëmëngjes`/`Mirëdita`/`Mbrëmje e mirë`) + sa dokumente lexon për
shtrirjen aktive; poshtë shfaqen **4 hyrje** (`Faturat me vonesë` — vetëm kur ka vonesa,
`Gjendja e stokut`, `Xeha e sotme`, `TVSH e muajit`) që thërrasin të njëjtin trur, jo pullë të
dytë; pyetjet e ditës së kasës (`xeha sot`, `sa para ka në arkë`) përgjigjen nga e njëjta shtresë
që ushqen pamjen Kasa, jo nga «s'e kuptova»; dhe numrat lexohen me zë si *lekë/ditë/data e
nërishme* (## 66). Kritika e Diellës (Qendra për Gjuhën Shqipe: robo-shqe, intonacion i
shtrënguar) trajtohet tek 20 tekstet e portalit — të gjitha në shqip me diakritikë, pa
«provoma»/«planin u krye».

Veprimet e panelit **ekzekutohen** në app (12 butona veprimi, të gjithë funksione ekzistuese;

kur njihet një urdhër, flluska mban konfirmimin „U ekzekutua: …“ + butonin e veprimit, jo raport tjetër):

`🧾 Fatura me vonesë` · `🖨 Vetëfaturim DPT` · `📄 Faturë elektronike` · `📊 Excel / CSV` ·
`🧮 Libri i TVSH-së` · `📲 Dërgo WhatsApp` · `✅ Shëno e paguar` · `🏛 Deklarata mujore` ·
`🏢 Ndrysho kompaninë` · `🎯 Ndrysho aktivitetin` · `⤢ Pamja e plotë` · `🧹 Pastro bisedën`

Përgjigjet vijin nga i njëjti motor (shtresa semantike `answerEx` → SQL readonly, pa shifra të
shpikura) dhe i njëjti zë (§11). **Bisedë live**: 🎙 në kokë ndez `ninaLiveToggle()` — paneli
hapet vetë, `SpeechRecognition` (`sq-AL` / `en-US`) dëgjon — kur dok-u i bisedës e ka mikrofonin,
`micAsk`/`ninaListen` dorëzohen aty (një mikrofon e njëherë) dhe `ninaAfterReply` nuk e lexon dy herë
të njëjtën radhë, `ninaSpeak` e lexon përgjigjen me zë
dhe `ninaAfterReply` e rindez dëgjimin (420 ms, kur dok-u i bisedës s'e ka kanalin) — bisedë me radhë, pa ndonjë rrjet: gjithçka
ndodh në shfletues. **Dygjuhëshe**: SQ/EN në kokë (`ninaLangToggle`) dhe Nina njeh gjuhën nga
mesazhi (`ninaLangOf`); kur biseda është anglisht përgjigjet ndërtohen **amtare** nga e njëjta
të dhënë (`ninaAskEn`: `lateList`/`sums`/`scopeDocs` → „Invoices awaiting payment — … 3 are past
the payment deadline“, jo përkthim fjalë-për-fjalë), etiketat e veprimeve vijnë nga
`NINA_ACTIONS_EN`, dhe `ninaGl` përkthen vetëm fjalët e plota të raporteve të përbashkëta.
Fijja e bisedës është e përbashkët me pamjen `#assist`
(`S.chat[chatKey()]`, kap 40 mesazhe). Gjendja e panelit (hapur/fshirë, „po shkruan‟) **nuk**
ruhet në `localStorage` — rifreskimi fillon me panelin e mbyllur. Pa rrjet, pa CDN, pa çelësa:
`tests/proto-test.mjs` bloku §16 (22 pohime) e lexon burimin dhe refuzon `fetch(`, `XMLHttpRequest`,
`WebSocket`, `http(s)://`, `@import`, `url(http`, `service_role`, `eyJ`, `ghp_`.

Burimi: `.build/nina.js` (60 684 kark) + instaluesi `.build/install-nina.py` (`--check`: 16 shenjues
presentë + 3 të ndaluara 0 + moduli 1:1 me burimin; hyrja „🤖 Asistenti AI‟ në menu shënohet `hidden:1` nga
instaluesi, por kodi i pamjes mbetet dhe thirret nga chip-i `⤢ Pamje e plotë`). Figura vjen nga
`.build/nina-avatar.png` → `.build/mknina.py` (e kodon base64 një herë dhe e fut si `--nina-face` në CSS,
dhe e vendos te koka e panelit, te flluskat, te butoni nxitës dhe te rreshti „Nina · asistentja juaj‟ në
kartën e hyrjes); `--check` konfirmon 1:1, prandaj `assets/` dhe lista e skedarëve të publikuar nuk ndryshojnë.

## 3g. Hyrja: pa shënime ndërtuesi dhe me «Harrova fjalëkalimin» (§14)

Rregulli i tekstit: **në pamjet e biznesit s'shkruhet asnjë fjalë arkitekture** — pa «JWT»,
«RLS», «localStorage», «Supabase», «Edge Function», «prototip» dhe pa negociata projekti
(«Ti: kërko tokenin», «Vercel kur të vijë momenti»). Termat teknikë që administratorit i duhen
vërtet (URL, `anonKey`, lista e tabelave) mbeten vetëm në kartelën e konfigurimit; pjesa tjetër
shkruhet si flet njeriu: „Hyrja bëhet me llogarinë e punës; shihen vetëm të dhënat që roli yt
lejohet t'i shohë‟. Karta e hyrjes ka tani: nëntitull 1 rreshti, email + fjalëkalim,
`Harrova fjalëkalimin?`, `Vazhdo pa u identifikuar`, `Ndihmë` — pa footer shpjegimesh.

Kur harron fjalëkalimin (vetë-shërbyese, pa telefonatë):

| Hapi | Ç'bën app-i | Ç'shikon përdoruesi |
| --- | --- | --- |
| 1 | `Harrova fjalëkalimin?` → `sbGateView('forgot')` në të njëjtën kartë | fusha e emailit + „Dërgo udhëzimet‟ + „← Kthehu te hyrja‟ |
| 2 | `sbForgotSend()` → `resetPasswordForEmail(email, { redirectTo: origin+pathname+'#/rikthim' })`; email normalizohet; pa konfigurim s'bëhet asnjë kërkesë | „Nëse ky email ka llogari, ke marrë një email me udhëzimet. Kontrollo edhe folderin Spam.‟ |
| 3 | ç'do gabim ekzistence/SMTP kthehet si **e njëjta** përgjigje (pa zbuluar nëse llogaria ekziston); `rate limit` → „Prit një minutë‟ | asnjë "user not found", asnjë anglisht |
| 4 | lidhja e emailit (`#type=recovery&access_token=…` ose `#/rikthim?code=…`) e hap dera direkt `sbGateResetHtml()`; lidhja vlen 1 orë | „Fjalëkalim i ri‟ + matësi i fortësisë + „Përsërit fjalëkalimin‟ |
| 5 | `sbPassCheck` (≥8, përputhje, s'është email, jo fjalë e parashikueshme) → `sbResetApply`: nëse erdhi me `code` dhe SDK s'e ka shkëmbyer ende, bëhet `exchangeCodeForSession(code)` ** një herë**, pastaj `updateUser({password})` + `refreshSession()` | „Fjalëkalimi u ndryshua‟ dhe hyn direkt brenda; lidhje e skaduar → „Lidhja e rikthimit ka skaduar ose është përdorur. Kërko një tjetër.‟ |
| 6 | `sbRecoverClean()` me `history.replaceState` | asnjë `access_token`/`code` në URL ose në historik |

Lidhjet e derës (`reset`, pa `forgot`) s'mulen si gjendje: `sbGateWant()` e rimerr vetëm kur URL-ja mban shenjën e rikthimit.

Rregulla shtesë: fjalëkalimi nuk shkruhet kurrë në HTML (as si `value=`) dhe tokeni nuk futet
në DOM; kërkesa e app-it (≥8) është më e rreptë se e shërbyesit (`password_min_length = 6`),
prandaj s'ka refuzime të papritura. *Live:* `POST /auth/v1/recover` me `redirect_to`-n tonë
kthen `200 {}` si për email ekzistues ashtu dhe për jo-ekzistues (matet në
`supabase/DEPLOY-LOG.md` §52); emails deri tani shkojnë vetëm te pronari i projektit
(`smtp_host = null`) — hapi i mbetur është SMTP në panelin e Auth.

## 3h · Skaneri i dokumenteve (§16) — foto/PDF → fusha, pa rrjet, pa mostra

Lajmi që u krye në këtë raund: **skanimi lexon realisht dokumentin**. Përpara ishte simulim —
një buton «Ngarko mostra» që hidhte tekst të parashkruar në kod (bloku i vjetër `vOCR` +
`ocrSim` = **9 379 kark**). Ai u hoq plotësisht — `NEGATIVES` i instaluesit numëron **0** goditje
për çdo gjurmë të simulimit (`const SAMPLES=`, `pickSample`, `runOCR`, `saveOCR`,
„Duke ngarkuar mostrën", `let ocr={step`, `OCR_ASSET`) — dhe në vend të tij `index.html` mban §16:
**55 443 kark · 916 rreshta** (burimi `.build/ocr.js`, i instaluar me `python3 .build/install-ocr.py`).
Brenda §16 **nuk ka asnjë deklaratë SQL** (`select…from`/`insert into`/`update…set` → 0) dhe
**asnjë `http(s)://`** (0), pra as CDN, as thirrje në rrjet.

Ç'bën:

| Hapi | Realiteti i matur |
|---|---|
| Hyrja | **një buton i madh** (`#ocrGo`) mbi drop-zone: pa skedar thotë „📷 Zgjidh foton ose PDF-në e faturës" (hap zgjedhësin), me skedar „▶ Lexo faturën". Pranon **JPG · PNG · WEBP · GIF · BMP · PDF** deri në 14 MB; HEIC/TIFF/RAW refuzohen me mesazh («eksportoje si JPG ose PNG») — jo me vlera të rreme. `Ctrl+V` për imazh të kopjuar; kamera (`capture="environment"`) te rreshti dytësor |
| Progresi | shiriti `#ocrbar` + përqindja + etapa: të dhënat janë **hapat realë** — faqet e PDF-së (`lexohet faqja 4 / 5`) dhe `logger`-i i tesseract (ngarkimi i motorit, gjuhës eng+sqi, dy variantet e njohjes); shiriti s'kthehet mbrapsht (clamping) dhe `ocrReset()` e kthen në 0 |
| «Ç'u lexua» | paneli i djathtë fillon me 11 rreshta (pala · NIPT · nr · data · 3 shumat · artikuj · IBAN · NSLF · NIVF) ku ç'do vlerë ka **rreshtin burimor**: `↳ rreshti 18 · «Numri i faturës 287/2026»`. Për shumat zgjidhet rreshti me etiketën (`Shuma totale me TVSH…`), jo rreshti i artikullit që rastësisht ka të njëjtin numër; fusha pa vlerë shkruan „s'u lexua" |
| PDF | `pdf.js` lokal: nëse ka shtresë teksti, lexohet direkt (**~0.4 s**, pa OCR); nëse është foto brenda PDF-së, rasterizohet faqja + tesseract |
| Foto | `tesseract.js` lokal me `eng+sqi` — **~6 s** për 150 dpi (1 241×1 754) |
| Gjetja e fushave | vetëm nga teksti: emri/NIPT-i sipas seksionit (Furnitori mban, Klienti mohohet — NIPT-i yni `K94431401T` ndalon faturën vetë), nr + data brenda ±2 rreshtave, shumat nga rreshta me etiketat zyrtare DPT + parashkrimi |
| Artikujt | rreshta `sasi × çmim = vlerë`; kur PDF-ja i bashkon kolonat në një rresht, qeliza ndahet nga **dy hapësira** (kufiri i kolonës) dhe pritet vetëm nëse shumëzimi përputhet — një rresht `3 × 50 ≠ 90` refuzohet; artikulli i njëjtë nuk dyfishohet kur faqja përsëritet në PDF |
| Fusha me dyshim | `fields_low`; `nslf/nivf/iban` janë «të buta» (nuk e bllokojnë regjistrimin automatik), të tjerat e dërgojnë dokumentin te përjashtimet |
| ∑ | `pa TVSH + TVSH = me TVSH` (±1 L); nëse përputhjet vijnë nga nëntotalë të ndryshëm, mbledhja rindërtohet nga artikujt dhe ∑ riprovohet |
| FIC/IIC | 32-hex nga «Prodhimi i skedarit»; nëse mungon, gjenerohet nga **PDF-ja e parakryer** (`fiskBlocksEfature` i app-it) si draft, me shënim të ndezur |
| Regjistrimi | nëse totali = 0 butoni **refuzon** (`Totali s'u lexua (0) — plotësoje ose ruaje si skanim i papërpunuar`); hipoteza shkon te radha e përjashtimeve (`status:'review'`, `extraction.decided_by:'pending'`) + `audit`, s'postohet kurrë vetë |
| Autopiloti | `S.autonomy ≥ 2` (nivelet zgjidhen te pamja 17 «Automatizime», §3d) **+** besueshmëri ≥ **0.97** **+** ∑ ✓ **+** asnjë fushë me dyshim jashtë `{nslf,nivf,iban}` **+** asnjë përplasje me regjistrin → `status:'posted'`, `decided_by:'autopilot L2'`; ndryshe `review` + `decided_by:'pending'` |
| Cloud | `✨ Saktësi maksimale (cloud)` → Edge Function `ocr-extract` (`supabase/functions/ocr-extract` + `_shared/vision.ts`); kur s'ka konfigurim ose dështon, **zbret automatikisht te lokalja** |

Rregulli i artë: **ç'fushë që s'lexohet me bindje mbetet bosh** (`fields_low`) dhe e kuqja
në formular e thotë; asnjë numër nuk shpiket. Prova: foto 150 dpi që e ka totalin e turbullt
→ `wo/vat/tot = 0`, 3 fusha me dyshim, regjistrimi ndalohet.

Rrjeti: skanimi **nuk kërkon asnjë URL të jashtme** — referencat janë 7 literalë
`./assets/ocr/…` (pa concateno), dhe tri pikë e mbajnë këtë me forcë:
`§18 motorët janë lokalë: ./assets/ocr · 7 skedarë · pa URL të jashtme në faqe`,
`§18 mostra u fshi: asnjë SAMPLES / pickSample / tekst për t'u ngjitur`,
`§18 formatet: foto/PDF lejohen, HEIC/TIFF dhe teksti i ngjitur jo`.

Prova fund-më-fund (Chromium, `python3 .build/scan-e2e.py`, e matura tani):

```
PDF (5 faqe)  → pdf→text · 371 ms · 4 415 shkronja · 84 rreshta · name/nipt/num/date/wo/vat/tot/nslf/nivf ✓
                ∑ ✓ · conf 0.90 · low [iban] · 1 artikull (10 × 141,60 = 1 416,00) · 0 fusha të kuqe
                «Ç'u lexua» 11/11 me burim · progres 3 kampionë 0→52 % monoton ✓ · regjistrimi HYRI (added 1)
Foto 150 dpi  → image→ocr · 5 824 ms · 1 505 shkronja · conf 0.45 · low [total,total_wo_vat,totals_arith]
                «Ç'u lexua» 9/11 me burim · 5 pa vlerë (Pa TVSH · TVSH · Total · Artikuj · IBAN)
                f_wo/f_tot të kuq · «Rregullo & regjistro» → REFUZOHET me mesazh · added 0
                progres 45 kampionë 0→100 % me etapa reale (ngarkohet gjuha · lexohet teksti 1/2 · 2/2)
pori i butonit: 2 hyrje file · 1 buton i madh · 0 textarea · 0 mostra · 14 kërkesa lokale · 0 të JASHTME · 0 gabime
```

---

## 3i · Raundi 2 — vetë-regjistrim, rikthim, kohë-real, zë (të matura 28-11-2026)

Asnjë hap nuk bëhet më në panelin e Supabase për të punuar me sistemin:

| Ç'do të thotë | si punon tani | prova |
|---|---|---|
| **Përdoruesit regjistrohen vetë** | dera me 6 pamje: hyrje · krijo llogari (`POST /auth/v1/signup`) · krijo organizatë (`enroll_org`) · bashkohu me kod ftese (`accept_invite`) · fjalëkalim i haruar · të dhënat e demonstrimit | `python3 .build/enroll-e2e.py` → **31/31 ✓** live |
| **Rikthim pa ndërhyrë njeri** | kod njëpërdorimësh në `auth_email_outbox`, lexohet nga `demo_inbox` (s'ka SMTP) dhe harxhohet me `outbox_consume`; dy tentime të kodit të harxhuar → refuzim | 7 pohime në të njëjtën prover |
| **Sinkronizim në kohë reale** | `sbEcho` pas ç'do shkrimi (500 ms debounce) + `sbRtEvent`/`sbRtPeer` mbi kanalet private të Supabase Realtime; tab-i tjetër e sheh rreshtin brenda një dysheke, pa u rifreskuar | 4 pohime + 14 pohimet e vjetra `realtime-tenant.mjs` |
| **Nina fol me ty, ti flet me Ninën** | pulsanti i parë „Fol" — VAD në AudioWorklet (5 kuadër për fillim, **3 s heshtje për fund**, pa interim pezull), ndërprerja gjatë të folurit me **VAD 3 kuadër ose ≥2 fjalë** (jehona e altoparlantit injorohet), **X → `ninaVoiceStop()`** që shuan gojën, ndalon ç'do dëgjues dhe pastron radhën fytyrën, ekzekutim **vetëm mbi kërkesë të plotë** (`ntkWhole`: fragmenti echoohet, s'vepron), `POST /functions/v1/nina-talk`, dhe teksti si rrugë rezervë kur mikrofoni refuzohet (`state: text-only`) | `node tests/proto-test.mjs` → 6 rreshtat `R2 ZË` + `.build/patch/voicestates.py` (11/11 në Chromium) |
| **Konfliktet s'mbullohen** | `put_document` mban `updated_at` të bazës: redaktim mbi version të vjetër → `{ok:false, conflict:true, remote:…}` dhe faqja rishfaq versionin e largët | 2 pohime live |

Rregulla e re e skemës (0015): **anëtaresia `owner` nuk mban kufizim aktiviteti/magazini** —
trigger në `memberships`. Pa këtë, dokumentet e krijuara nga faqja ishin të padukshme edhe për
pronarin (dhe `ON CONFLICT` dështonte me `42501`). Matjet e plotë, dy gabimet reale që i zbuloi
prova live dhe receta e rivendosjes: `supabase/DEPLOY-LOG.md` ## 60.

### 3i′ · Porta e zërit `nina-talk` — nën JWT, pa model gjuhe (e matura 28-11-2026 · **v6 live**)

Kontrata: `{ ok, say, action:{intent,route,needs,auto}, meta:{via,rows,fallback} }` — klienti
bën veprimin, funksioni s'shkruan asgjë (lexon nën RLS me JWT-në e përdoruesit).

- **Derë e mbyllur për publikun.** Pa `Bearer` të formatit JWT → `401 {"error":"Mungon Bearer
  (JWT i përdoruesit)"}`; `GET` → `405`; trup bosh → `400`; bisedë mbi 2 400 karkë → `413`.
  Para këtij raundi e njëjta portë jepte `200` edhe pa sesion (matur, jo dyshim).
- **Katalog me 19 ndjesa pa model gjuhe.** `normQ` (të shkruara pa diakritikë, siç i kthen
  njohja e zërit) + `hitsQ` + `anti` (që «harrova fjalëkalimin» të mos hajë me «ftesë»). Ç'do
  `route` e katalogut është përballur me `VIEWS` (17 pamje) — asnjë rrugë e vdekur.
- **Rrëfim lokal kur mungon modeli.** `assistant-sql` pa `LLM_API_KEY` kthen rreshta por jo
  fjali, prandaj `narrate()` i rrëfen vetë: `KEY_SQ` (çelës → shqip), ≤3 fusha × 2 rreshta,
  numra me ndarës mijëshe hapësirë dhe presje dhjetore, emri i entitetit para datës. `meta.via` tregon burimin
  real: `lokal:<pyetja>` · `lokal+rrëfim:<pyetja>` · `katalog` · `lokal:gabim` · `<model>`.
- **Propozim, jo urdhër (ndjek Diellën).** Kur përgjigja ka të dhëna, funksioni bashkërendon
  `action.route` me `auto:false`; faqja e mban si `st.go` dhe lëviz vetëm pasi përdoruesi thotë
  «shko» — «jo» e heq propozimin pa prekur pamjen. Gabimi i bazës s'propozon lëvizje.

Provat (të gjitha të matura, asnjë pretendim): `.build/nina-probe.py` → **21 pohime · 21 ✓ · 0 ✗**
kundër funksionit të gjallë (hyrje demo → JWT, 405/401/400/413, `x-nina-exec:1` → `rows=6`,
cilësia e rrëfimit për 3 pyetje, 7 pyetje katalogu, propozimi i pamjes pas rrëfimit:
`action={intent:report.vat, route:vat, auto:false}`); `.build/live-probe.py --login` → **15/15 mbi
faqen e botuar** (widget i mbyllur → `text-only` kur Chromium refuzon mikrofonin → pyetja e
shkruar përgjigjet me `via=lokal+rrëfim:TVSH mujore` → katalogu propozon `ocr` → «jo» → «shko» e
hap → dera ka «Bashkohu me ftesë» me fushën `AP-XXXX-XXXX`), 0 gabime faqeje;
`node tests/proto-test.mjs` → **633 pika · 633 ✓** (i fundit e ekzekuton artefaktin e deployuar
me instancë të rreme: 4 raste + «të gjitha thirrjet shkojnë te instanca»).

### 3i″ · Raundi 3 — një sipërfaqe, me root-sh në shqip, me zë të vërtetë (të matura 29-11-2026)

Ankesa e përdoruesit: «duket amator», «ka 2 asistentë», «nuk e kupton shqipen», «nuk është
bashkëbisedim i gjallë». Katër to u trajtuan një nga një, me matje:

- **Një sipërfaqe.** Flluska në cep është hyrja; karta e pamjes «Asistenti AI» e mount-on
  **të njëjtin** dok zëri (`ntkInline` → `#ntkHost`) dhe të njëjtën fijë (`S.chat[chatKey()]`).
  Butoni i mikrofomit (`micAsk`) nuk nis më një dritare tjetër: e fut diktimin në të njëjtën
  bisedë. `ninaPaint()` e rifreskon kartën me guard-in `window.__ntkRepaint` (pa të:
  `render()` → `ninaPaint()` → `render()` = bllokim i faqes, i matur në sandbox).
- **Kuptim i vërtetë shqipje (pa model gjuhe).** Katalogu 19-intent kthehet në përputhje
  rrënjësh: `normQ` (hiq diacritikët) + `stemQ` + `matchSeq`. Rregulli: barazi e sakte ose
  **përputhje filli në të dyja drejtimet** (`ark`~`arken`, `punonje`~`punonjes`, `sa`~`sasi`);
  kyçet me disa fjalë kërkojnë varg të njëpasnjëshëm. Pse: me nënvargje të lira «gjendja e
  stokut» merrte intentin e ftessave (`ftes` ⊂ `gjend` — shkronjat f-t-e-s gjenden të gjitha
  brenda), kurse «hap arkën» nuk njihej sepse kërkohej vetëm fjala e fundit.
  `via` tani mban emrin e planit (`lokal+rrëfim:report.vat`, `…:report.debt`); kur pyetja s'ka
  intent, teksti i papërpunuar dërgohet te `assistant-sql` dhe në përgjigje renditen aftësitë
  reale (`local.plans`) — një listë e vetme planet (`planRows()` → 18 plan) ushqen edhe
  `localPlan()` edhe `planCapabilities()`, që porta të mos mbajë dy lista pyetjesh.
- **Zë i gjallë, me rrënjë në server.** Funksioni i ri `nina-voice` (Edge, nën JWT):
  `POST {op:'asr', audio:<base64>, mime, lang}` → `{ok, text, ms, model}`;
  `POST {op:'tts', text, voice, format, speed}` → `audio/mpeg`; 12 MB maksimumi, pa
  `bytesToB64` të vdekur, pa sekrete në artefakt. Kur çelësat mungojnë kthen **503 me emrat e
  saktë** (`LLM_API_KEY`/`LLM_API_URL`, `STT_*`, `TTS_*`) + tekstin rezervë, dhe faqja e shkruan atë në `ntkSt().voice` (`off|gati|pa-çelës|gabim-<status>`) — gjendja e zërit lexohet, nuk
  shpiket. Chromium pa `sq-AL` (0 rezultate, e matur) kalon te ASR-ja e serverit
  (`asrWhy='browser:pa-shqip'`); TTS zgjedh zërin me `ttsPick(ttsVoices())`.
- **Përgjigje asnjëherë e bllokuar.** `ninaAsk()` e ndërton fillimisht përgjigjen nga
  `answerEx()` (e menjëhershme, me zë kur `voiceCfg().on`), pastaj e pasuron me portën e vërtetë;
  shënnja `m.upgradeAt` e pengon shkrimin në mesazh të çfarëdoshëm nëse fija ka lëvizur.

Ikona pa font të veçantë: butonat kanë emra («🎤 Dikto», «⌕ Gjej», «▶ Lexo») që të mos mbeten
katrorë kur mungon fonti emoji — dhe pullat e pyetjeve u hoqën nga karta (rregulli
«NINA pa SUGJERIME» vlen edhe për pamjen e plotë).

## 4. Kontrolli (para çdo shtytjeje)

```bash
node tests/proto-test.mjs                     # 633 pika (§12 + §13 + §14 + §16 + figura e Ninës + raundi 2: dera/sync/zë/skema)
node .build/pdf-geo-check.mjs                 # gjeometria e PDF-ve të modeleve: 6/6 pastër
python3 .build/mknina.py --check                # figura e Ninës: 1:1 me .build/nina-avatar.png
python3 .build/install-fiskmodels.py --check   # moduli §12 1:1 me .build/fiskmodels.js
python3 .build/install-nina.py --check         # moduli §13 (Nina) 1:1 me .build/nina.js
python3 .build/install-copy.py --check         # §14: 0 gjurmë zhvilluesi në faqe · fraqet e reja ×1
python3 .build/install-ocr.py --check           # §16: skanim real 1:1 me .build/ocr.js · 0 mostra · 7/7 motorë lokalë
node .build/mkocrsample.mjs                      # rigjeneron mostrën e PDF-së me MOTORIN e app-it → .build/proof/ocr-sample.pdf
python3 .build/scan-e2e.py                       # prova fund-më-fund në Chromium: PDF + foto, mat fushat ∑ regjistrimin dhe rrjetin
python3 .build/reinstall-seam.py               # ripërsërit .build/sbseam.js (derë + rikthim) → index.html
python3 .build/splice-tests.py                 # rigjenero testet nga .build/tests{7,9,10,11,14,15,16,17,18}.mjs
DEMO_PW='…' node .build/realtime-tenant.mjs  # 14 pohime kohë-real (kanale + izolim tenantësh)
DEMO_PW=$(cat /tmp/demopw) node .build/scope-live.mjs  # 32 pohime: ndërrues + ndarja e rreshtave + shkrim real në cloud
DEMO_PW=$(cat /tmp/demopw) node .build/cash-live.mjs   # 16 pohime live: `cash_days` (RLS/role) + NIVF numerik nëpër REST
DEMO_PW=$(cat /tmp/demopw) node .build/cashday-live.mjs # 12 pohime: veprim i app-it → `cash_days` → `sbLoad` (end-to-end, pa mockime)
python3 supabase/tools/check_migrations.py    # 221 pohime · 0 gabime · 2 paralajmërime placeholder
python3 .build/pages-export.py                     # deploy-out/ (23 skedarë — +assets/fn/nina-voice.js) · --check
python3 .build/bundle-fn.py nina-talk assistant-sql nina-voice   # rigrumo (.build/functions)
python3 .build/bundle-fn.py --tsc  nina-talk assistant-sql nina-voice   # tipe: pastër
python3 .build/bundle-fn.py --emit  nina-talk assistant-sql nina-voice   # assets/fn/*.js (ri-emit KËRKON rigrumbullim paraprak) për krahasim
python3 .build/enroll-e2e.py --keep               # raundi 2 live: signup → enroll_org → ftesë → put_document (31 pohime, pa asnjë hyrje në panel)
node .build/pgparse.mjs                       # gramatika reale e Postgres për 177 deklarata
node .build/parse-selftest.mjs && node .build/check-plans.mjs   # degjenerojnë në PARALAJMËRIM pa libpg-query
./supabase/tools/typecheck.sh                 # Edge Functions (Deno)
node .build/mkseed.mjs --check                # seed ↔ skema
python3 .build/reinstall-seam.py              # ripërsërit .build/sbseam.js → index.html
python3 .build/pages-sim.py                   # ç'do të botojë Pages (22 skedarë · 10 676 939 kark · 0 rrjedhje)
```

Ndryshimet logjike bëhen te `.build/sbseam.js` (burimi i shtresës), jo te `index.html`;
migrimet gjenerohen nga `.build/supabase-extra.py` + `.build/mkappschema.py`.

### 4.1 · Sekreatet e ofruesve të zërit: nga i gjesh, si i vendos

Versioni «hap pas hapi», për njeriun që e bën një herë në jetën e tij: [`SEKRETET.md`](SEKRETET.md).

Asnjëra prej këtyre vlerave s'mundet të «gjendet» në projekt — janë çelësa që **krijohen
nga ti** te ofruesi; emrat e modeleve janë konstante publike. Kod i vetmi që i lexon është
`Deno.env.get` në `supabase/functions/_shared/config.ts` (s'ka vlerë të hardkoduar:
`node tests/proto-test.mjs` e provon), prandaj pa to `nina-voice` kthen 503 me hint — me
të drejtë.

| Çelësi | Vlera / nga vjen |
| --- | --- |
| `LLM_API_KEY` | **Groq** → `console.groq.com/keys` → *Create API key* (pa kartë bankare) |
| `LLM_API_URL` | `https://api.groq.com/openai/v1` (porta OpenAI-compatible e Groq-it) |
| `LLM_MODEL` | modeli i bisedes **nga lista e çelësit tuaj** (shih matjen më poshtë). Më 2026-11-26 një çelës falas Groq kishte 11 modele dhe `llama-3.3-70b-versatile` i kthente **404**; që punon: `qwen/qwen3.8-27b` (shqip të rrjedhshme + `response_format:json_object` OK). E përdorin `nina-talk` + `assistant-sql` + `ocr-extract` |
| `STT_MODEL` | `whisper-large-v3` (i njëjti kyç Groq; `STT_API_KEY`/`STT_API_URL` janë alternative nëse NDASH kyçin e dëgjimit) |
| `TTS_PROVIDER` | `gemini` — detyron qepjen e Google-it (përndryshe zbulohej nga emri i modelit) |
| `TTS_API_KEY` | **Google AI Studio** → `aistudio.google.com/apikey` → *Create API key* |
| `TTS_MODEL` | `gemini-3.8-flash-tts` · ⚠ `gemini-2.5-flash-preview-tts` **u shkëput më 2026-11-17** dhe `gemini-3.8-flash-lite-tts` s'e ka shqipen (tabla e gjuhëve: «Tosk Albanian» vetëm te Flash) |
| `TTS_VOICE` | një nga 30 zërat e paracaktuar: `Kore`, `Charon`, `Puck`, `Aoede`, `Zephyr`, … |
| `TTS_API_URL` | `https://generativelanguage.googleapis.com/v1beta` — **e nevojshme te ndërtimi i deployuar para ## 71** (ai e ndërtojë `/v1beta/…` mbi adresën e dëgjimit → 404); pas ## 71 bëhet opsionale, sepse merret `GEMINI_BASE` kur `TTS_API_URL` lihet bosh |
| `TTS_STYLE` | opsionale — udhëzimi i tonit te `speech_metadata` (3.x e lexon tekstin si transkript të fjalëpërfjellë) |
| `TTS_RAW` | opsionale — `wav` nëse dëshiron që ofruesi ta paketojë vetë WAV-in (përndryshe kthehet PCM `audio/l16` 24 kHz dhe koka WAV i vendoset këtu) |

**Emrat e modeleve mos i kopfo — matini me çelësin tuaj.** Lista ndryshon midis llogarive (dhe me shtresën pagese), prandaj pyet direkt ofruesin:

```bash
# çfarë dëgjimi/teksti ka ky çelës Groq (11 për rastin tonë, pa llama-3.3)
curl -s https://api.groq.com/openai/v1/models -H "Authorization: Bearer $GROQ" \
  | python3 -c "import sys,json;print(*[m['id'] for m in json.load(sys.stdin)['data']],sep='\n')"
# çfarë TTS ka ky çelës Google (65 model, 5 me «tts»)
curl -s 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200' \
  -H "x-goog-api-key: $GOOGLE" \
  | python3 -c "import sys,json;print(*[m['name'] for m in json.load(sys.stdin)['models'] if 'tts' in m['name']],sep='\n')"
```

Thirrjet e matura (2026-11-26): `POST /v1beta/interactions` me `gemini-3.8-flash-tts` +
`Kore` → **200**, PCM 24 kHz që paketohet WAV; i njëjti WAV te `whisper-large-v3` →
**200** me tekstin e dërguar («kasaja … 100 000 lekë» u dëgjua si «kaseta … 100.000 lek»).
Qepja `nina-talk` për të njëjtin çelës: `via=model+sql`, `model=qwen/qwen3.8-27b`.

Vendosjen e bën një nga tri rrugët (të njëjtat vlera):

```bash
# 1) CLI, nga dosje ku ka `supabase/config.toml` (login + link një herë)
supabase login && supabase link --project-ref uqwcccvhihwzegntoikj
supabase secrets set LLM_API_KEY=gsk_xxx LLM_API_URL=https://api.groq.com/openai/v1 \
  LLM_MODEL=qwen/qwen3.8-27b STT_MODEL=whisper-large-v3 \
  TTS_PROVIDER=gemini TTS_API_KEY=xxx TTS_MODEL=gemini-3.8-flash-tts TTS_VOICE=Kore \
  TTS_API_URL=https://generativelanguage.googleapis.com/v1beta
```

2. **Paneli**: Project Settings → *Edge Functions* → *Secrets* → *Add new secret* (emri +
   vlera), një nga një; pas shpëtimit funksioni rindizet vetë (s'ka nevojë për deploy).
3. **Klienti API**: `POST /v1/projects/{ref}/secrets` me body `[{name, value}]` — kjo është
   rruga që përdor `create_secrets` i connector-it kur vlerat të jepen në bisedë.

Kontrolli pas vendosjes (pritet 200 + `audio/wav` për TTS, 200 + tekst për ASR):

```bash
python3 .build/patch/vcheck.py                     # 405 · 401 · 503+hint (para sekreteve)
python3 .build/patch/sqlbind.py                    # 11 pyetje → plan i saktë te assistant-sql
```

Kyçet janë të njëjtët që kërkon edhe `ocr-extract`/`sync-cis` për leximin e faturave
(`LLM_API_KEY` + `LLM_API_URL` + `LLM_MODEL`) — një Groq key u mjafton të tria derës,
përveç numërimit të fotove që kërkon një model vizioni.

## 5. Ç'është ende e hapur (i njëjti listë si `supabase/README.md`)

1. **Spike J0** — token-at easyPos Cloud (pa to, `sync-cis`/`ocr-extract` nuk kanë burim). Kontakt: WhatsApp `+355 69 708 8899`, `support@easypos.al`.
   Studio i bërë (2026-11-27): SPA live e easyPos (`app.easypos.al`) është shkarkuar dhe
   nxjerrë në [`EASYPOS-MODELET.md`](EASYPOS-MODELET.md) — 13 bazat e shërbimeve
   (`app.easypos.al/backoffice-api/v2` · `api.easypos.al/<shërbim>/v1`, **jo**
   `cloud.easypos.al`), modeli i dokumentit (`{ document }` me `articles[]`, `meta`,
   `status/voided` që s'shkruhen nga klienti), formati i tabelave
   (`buildTableRequest`/`filterModel`, 16 entitete `t_*`, kapak 50 000 rreshta),
   emrat SPI të librave (`SPB_*`/`INV_*`), printimi (pdfmake + QR + NIVF/NSLF/EIC) dhe
   19 rregullat e automatizmit që tregu i paraqet. Payload-et reale të shkrimit
   (vlerat e `pendingType`/`confirmType`) mbeten të paspecifikuara: hyrja me
   kredencialet e dhënë u refuzua nga `auth-service` (400 `InvalidCredentials`).
2. **Edge Functions: 5/5 aktive, të pinjuar te SHA e deges** (## 64) — `ocr-extract`, `sync-cis`, `assistant-sql` (v11), `nina-talk` (v10), `nina-voice` (v2); trupi live == `assets/fn/<slug>.js` (hash të 5-të të njëjtë CDN↔lokal),
   të gjallë në `https://uqwcccvhihwzegntoikj.supabase.co/functions/v1/<slug>` (të matur 2026-11-28:
   `GET ocr-extract` → `405 {"error":"Vetëm POST (ngarkesë dokumenti)"}` · `POST` me `path` të
   gabuar → `400 path i papranuar…` (85 ms) · `POST sync-cis` pa Bearer → `401 Mungon Bearer` ·
   `POST sync-cis` me `Bearer $CRON_SECRET` + `{"dryRun":true}` → `200` me
   `{"companies":0,"errors":["Demo AutoPilot sh.p.k.: pa token easyPos…","Demo Retail sh.p.k.: …"],"ms":1242}`).
   Formati i trupit të deploy-it dhe kufizimi i runtime-it janë në `supabase/DEPLOY-LOG.md` ## 58:
   Edge runtime-i i Supabase-it i zgjidh importet `https://` në fazën e kompilimit **pa rrjet**,
   prandaj `@supabase/supabase-js` u hoq dhe u zëvendësua me `_shared/rest.ts` (PostgREST/GoTrue
   mbi `fetch`); trupi që deployohet është një ngarkues 14-rreshtor që merr
   `assets/fn/<slug>.js` (artefakt i gjeneruar, i pinjuar te SHA) me `import('data:…')`.
   Ripërsëritim: `python3 .build/bundle-fn.py && python3 .build/bundle-fn.py --emit`, pastaj
   `python3 .build/deploy-fn.py <SHA>` → trupi i njehjehët te `update_edge_function`.
   **Rruga e dytë, pa token (e provuar në ## 63):** connector-i Supabase e ka `body` si fushë →
   `update_edge_function {project_ref, function_slug, name, body, verify_jwt}` me përmbajtjen e
   `assets/fn/<slug>.js`. E përdorur kur s'ka token: menjëherë, por trupi nuk del byte-për-byte
   nga depoja (arta e vertetë: `deploy-fn.py` me SHA). Nëse të dyja bëhen, `deploy-fn.py` fiton.
   `EASYPOS_BASE` s'është më i detyrueshëm (pa të, `sync-cis` raporton „pa token easyPos" për
   kompani; `EASYPOS_TOKENS` + `Spike J0` mbeten hap për burimin CIS).
3. **`seed.sql` është ngarkuar** (2026-11-28, i gjithi, pa dalë nga baza: `pg_net.http_get` mbi
   `raw.githubusercontent.com/…/<SHA>/supabase/seed.sql` + `DO $$ … execute s $$`, me zëvendësimin e
   10 UUID-ve të seed-it me UUID-t reale të GoTrue). Numërimi pas ngarkesës: `companies` 2 ·
   `documents` 253 · `document_items` 281 · `stock_movements` 370 · `goods_receipts` 70 ·
   `goods_receipt_lines` 120 · `production_orders` 63 · `production_inputs` 215 · `stock_batches` 26 ·
   `campaigns` 35 · `counterparties` 27 · `articles` 54 · `audit_log` 49 · `memberships` 13 ·
   `user_profiles` 10 · `activities` 5 · `warehouses` 5 · `mv_activity_pnl_monthly` 15 · `cash_days` 0
   (seed s'e mbush). Receta, guardat dhe dështimet (`500` te INSERT manual në `auth.users`,
   `400 22P02` te `doc_status:"draft"`) janë në `supabase/DEPLOY-LOG.md` ## 59.
4. Te 0009, `cron.schedule('sync-cis', …)` ka `<PROJECT_REF>` (përdoruesi duhet ta zëvendësojë); `refresh-mv-pnl` është aktiv çdo 15 min.
5. `vision.ts` (UI e Android-a) thërret të njëjtat Edge Functions → bllokohet nga 1.
6. **Email-et e Auth**: `smtp_host = null` (deri të vendoset SMTP, dërgesat shkojnë vetëm te
   pronari i projektit; prandaj ç'do regjistrim i ri kërkon `mailer_autoconfirm:true` përkohësisht —
   me `false` dhe pa SMTP, përdoruesi s'konfirmohet dot) dhe 7 shabllonet janë në anglisht. Tekstet e përkthyera, gati për t'u
   ngjitur, janë në [`supabase/AUTH-EMAILS-SQ.md`](supabase/AUTH-EMAILS-SQ.md) — ndryshim vetëm
   në panelin Auth → Email Templates, pa prekur faqen.
7. **Skaneri (§16): funksioni është i deployuar, por pa model vizioni s'ka ç'të bëjë**.
   `ocr-extract` përgjigjet (matjet te 2); hapi tjetër janë sekretet `LLM_API_URL` / `LLM_API_KEY`
   / `LLM_MODEL` (Deri atëherë thirrja me Bearer të vlefshëm kthen `400 OCR i pa konfiguruar:
   mungojnë sekretet LLM_API_URL / LLM_API_KEY / LLM_MODEL`, dhe butoni
   `✨ Saktësi maksimale (cloud)` zbret te lokalja — matet me
   `§18 cloud: ocr-extract hartohet sipas OcrFields … dështimi zbrit te lokalja`).
8. **§16 është online** (`index.html` i publikuar verifikohet bait-për-bait me lokalin; matja e
   fundit: sha256 `768040c8c48ecb22…` · 653396 bait · `tests/proto-test.mjs` **616 ✓ · 0 ✗** · `pages-sim` 21/21 skedarë identikë me Pages).
   Nga ky raund hollësitë teknike të skanerit (`#ocrlog`, «Teksti i lexuar») flihen nën
   «⚙ Hollësi teknike» — kartelë e mbyllur, e mbrojtur edhe me `details.ocr-tech:not([open]) >
   :not(summary){display:none !important}` (Chromium headless nuk e detyron mbylljen e `<details>`),
   me test statik + matje në shfletues (`scan-e2e.py`: `log i fshehur = True` · `hapet dhe logu del`).
   Verifikimi pas shtytjes (i bërë 2026-11-28 me `main = 8ed19d4`): `curl -s
   https://genilufra-droid.github.io/eardhmja/index.html | sha256sum` → `768040c8c48ecb22…`
   dhe **21/21 skedarë** të `deploy-out` identikë me faqen (krahasim sha256 skedar për skedar,
   përfshirë `assets/fn/*.js` që lexon Edge runtime-i).
   **Tokeni GitHub që u përdor këtu duhet revokuar**
   (github.com/settings/tokens) — u ngjit dy herë në bisedë; asistenti nuk e ruan dot
   (PËRDORIMI I VËRTETË: vetëm `git push` për faqen — connector-i i Supabase i merr trupat pa token, §4/## 63; ## 64 tregon rastin kur tokeni është i llogarisë gabim: 403 me `push:false`, dhe si matet)
   (`/tmp/ghtok` u `shred`-ua, pa `credential.helper`), por historia e depos duhet kontrolluar
   nga ju pas revokimit.
9. **Rrugëtimi i hyrjes është mbyllur me matje** (2026-11-28): 10 persona `@autopilot.al` u
   regjistruan me `POST /auth/v1/signup` (fjalëkalimi nga `.build/.secrets/demo_pw`, 0600, s'është
   në depo); `POST /auth/v1/token?grant_type=password` → JWT 966 kark · `role=authenticated` · `exp 3600`;
   `.build/live-probe.py --login … --pwfile …` mbi faqen e gjallë: `me = arjan.lala@autopilot.al`,
   `scope.source = "bazë"` me `{companies:2, activities:5, warehouses:5, memberships:13}`,
   `S.remote.rows = documents 253 · goods_receipts 70 · articles 54 · stock_movements 370 ·
   stock_batches 26 · campaigns 35 · audit_log 48 · cash_days 0`, 14 kërkesa (`auth` 2 · `rest` 12),
   0 gabime (provat `.build/proof/59-live-*.png`). RLS u mat në të dyja anët: pa anëtesi →
   `documents` 0 · `companies` 0, `POST /rest/v1/documents` → `403 42501`, kurse si anëtar → `201`.
   **Mbetet e hapur**: 6 demo-t e vjetër (`menaxhere@…` …) s'kanë fjalëkalim të njohur, prandaj
   `.build/role-matrix.mjs` s'xhirohet dot (zgjidhja: `update auth.users set encrypted_password =
   extensions.crypt($DEMO_PW, extensions.gen_salt('bf',10))` për to).
10. **IBAN pa vend në Cilësimet**: modeli i faturës i thotë përdoruesit „plotësojeni IBAN-in te
   Cilësimet" (`index.html:1965`), por `vSettings` nuk ka asnjë fushë IBAN (0 goditje në 20 000
   karkët e seksionit) — mbushet vetëm me `S.iban[cid]` në kod. Skaneri e kërkon atë në dokument
   (prandaj te fatura e provës `fields_low = [iban]`). Hapi: fushë llogari bankare te Cilësimet
   + shkrim në cloud (`sbPatch`).
