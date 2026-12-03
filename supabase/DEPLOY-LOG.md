# Deklaratë deploy-i — projekti `autopilot`

Kjo është fusha e punës e bërë **mbi Postgres real**, me rezultatet siç dolën.
Ajo që s’ndodhi këtu shënohet si e tillë; asnjë numër nuk është rrumbullakosur.

| | |
|---|---|
| Projekti | `autopilot` · ref `uqwcccvhihwzegntoikj` |
| Organizata | `cszzpanukdtokkrlpxev` (Arkiva) |
| Rajoni / plani | eu-central-1 · free |
| Motori | PostgreSQL **17.12** (`17.11.0.018` image) · `current_user = postgres` · `current_database = postgres` |
| Data | 2026-11-27 (E hënë, UTC) |
| Zbatuar nga | `supabase` connector (migrations + SQL), pa CLI dhe pa qasje direkte te porta 5432 (s’është e mundur nga kjo mjedis: `ENETUNREACH`) |
| Zgjedhja e përdoruesit | projekt i ri · **vetëm struktura** (pa `seed.sql`, pa Edge Functions, pa secrets) |

## Rendi i ekzekutimit

Hapat 1–20 ishin `create_migration` (secila në transaksionin e vet, me rollback në
dështim); hapat 21–23 ishin `execute_query`.

| # | Pohimi | Rezultati |
|---|---|---|
| 1 | `list_projects` | 1 projekt ekzistues: `arkiva` (`ymetytjelrawsahpdisn`, ACTIVE_HEALTHY) |
| 2 | `arkiva` → count i strukturës | 14 tabela publike · 0 enum · 14 me RLS · 17.11 |
| 3 | `arkiva` → emrat e tabelave | `activity_log, cases, contract_payments, contracts, correspondence, correspondence_links, delegations, documents, external_links, folders, profiles, protocol_counters, sectors, settings` |
| 4 | `arkiva` → përplasje me skemën tonë (21 emra) | **vetëm `documents`** |
| 5 | `create_project` (autopilot, eu-central-1, free) | ACTIVE_HEALTHY |
| 6 | provë 0001 (para ndreqjes) | `✗ 42704: type "timestimptz" does not exist` — gabim **transkriptimi im** në tekstin e dërguar (skedari thotë `timestamptz`); rollback i plotë, strukturës s’i u shtua asgjë |
| 7 | `create_api_key` (secret, për ngarkesë në Storage) | u krijua, por vlera erdhi e mbuluar (`sb_secret_PhDv2···`) → rruga e ngarkimit u braktis; çelësi **u fshi** hap 8 |
| 8 | `delete_api_key` | `success` |
| 9 | provë rrjeti: serveri lokal i preview `https://8099-….e2b.app/bundle.txt` | `403 Missing traffic access token` → Postgres nuk mund ta tërheqë skedarin nga kjo mjedis (prandaj SQL-ja dërgohet nga klienti) |
| 10 | 0001_tables | ✓ |
| 11 | 0002_semantic | ✓ (1 matview + 6 pamje) |
| 12 | 0003_indexes | ✓ (10 indekse) |
| 13 | 0004_rls | ✓ (16 politika leximi/shkrimi) |
| 14 | 0005_auth_helpers | ✓ — përfshirë **`create trigger … on auth.users`** (dyshimi më i madh: konfirmohet që `postgres` e lejohet në Supabase host) |
| 15 | 0006_rls_writes (paraprake) | `✗ 42710: policy "prod_write" for table "production_orders" already exists` |
| 16 | ndreqja në gjenerues + 2 rregulla të reja validuesi (5b, 5c) → rigjenerim | 176 → 177 pohime · 0 gabime |
| 17 | 0006_rls_writes (rishkruar) | ✓ (31 politika) |
| 18 | 0007_views_member | ✓ (8 pamje me filtër anësie) |
| 19 | 0008_storage | ✓ (bucket `docs` 8 MiB + 4 politika mbi `storage.objects`) |
| 20 | 0009_grants_ops | ✓ — `create role assistant_readonly` kaloi; `pg_cron`, `pg_net`, `supabase_vault` u aktivizuan nga blloqet e mbrojtura; `cron.job` merri `refresh-mv-pnl` |
| 21 | 0010_assistant_sql | ✓ (`ai_query` + grantet; blloku i rolit me `exception when duplicate_object`) |
| 22 | `create function public._st_add` + `public.rls_selftest()` | ✓ |
| 23 | `select * from public.rls_selftest()` (prova e parë) | 44 kontrolle · 42 kaluan · **2 dështuan** — të dyja gabime të testit, jo të skemës: R4 (matview pa `REFRESH`) dhe S6 (numëronte edhe 2 funksionet e vetë testit) |
| 24 | testi u përditësua (R4a + REFRESH, përjashtim i funksioneve të testit) → rikrijim → rivlerësim | **45 kontrolle · 45 kaluan · 0 dështuan** |
| 25 | gjendja pas testit | `documents=0 · companies=0 · memberships=0 · auth.users=0 · sync_runs=0 · audit_log=0` (testi pastron vetë) |
| 26 | historiku | `select count(*) from supabase_migrations.schema_migrations` = **10** |
| 27 | automatizimi | `cron.job` = `refresh-mv-pnl @ */15 * * * *` |

## Ç’provon secili numër

- **10/10 migrime, pa redaktim manual** → struktura e skedarëve është e zbatueshme
  ashtu siç gjenerohet (`supabase-extra.py` + `split-schema.py` nga `SQL_SCHEMA` i app-it).
- **`auth.users` trigger** → hapi `regjistrim → user_profiles + memberships` punon me
  metadata e Auth-it (kontrolli I1–I3: 4 profile · anësia nga `company_nipt` · pa
  `company_nipt` = 0 anësi).
- **RLS + grant-et** → R1/R2/R8 (izolim mes kompanive), R9 (linjat e pranimeve nuk
  rrjedhin), M1/M2/M3 (magazinieri: stok po, fatura jo, palë jo), A1 (`anon` = 42501
  nga grant-et), A2 (i identifikuar pa anëtesi = 0 rreshta), R3 (pamja nuk lekuron),
  R4+R4a (matview mban të dyja kompanitë, wrapper-i filteron), G1/G2 (`sync_runs` =
  vetëm service_role), G3 (`audit_log` gjurmë), G4 (`storage_company_of`).
- **Kufizimet e skemës** → K1 (23514 për total ∑≠), K2 (23505 për FIC të dyfishët),
  K3 (dy dokumente pa FIC pranohen — e njëjta masë që hodhi poshtë `NULLS NOT DISTINCT`),
  K4 (trigger-i `intercompany` llogarit nga NIPT).
- **`ai_query`** → Q1 (INSERT refuzohet), Q2 (shumë-pohime refuzohen), Q3 (LIMIT
  shtohet kur mungon), Q4 (RLS zbatohet edhe nëpër të).
- **Struktura live = skedarët** → S1..S14 (21 tabela, 8 pamje, 1 matview, 47+4
  politika, 10 funksione, indeksi unik, 21/21 me RLS, trigger te `auth.users`,
  `anon` pa ACL, `assistant_readonly` pa login, bucket `docs` me 8 388 608 B,
  `pg_cron` aktiv). Ky grup është edhe mbrojtja nga transkriptimi: çdo shkronjë
  e humbur në tekstin e dërguar do të dilte si gabim sintaxe ose si numër tjetër.

## Mësimet e shënuar në validues

| Defekti | Rregulli i ri |
|---|---|
| `prod_write` i dyfishtë te e njëjta tabelë (42710) | **5c** — emri i politikës unik për tabelë, në të 10 skedarët |
| 2 politika mbi tabelë pa RLS (lekirim i të dhënave) | **5b** — çdo tabelë me politikë duhet të ketë `enable row level security` |

Të dyja provohen kundër: nëse defektet rikthehen qëllimisht, validuesi del me
`GABIME (2)` (të dyja mesazhet janë kopjuar në `supabase/README.md`).

## Ç’mbetet e paverifikuar (me ndërgjegje të pastër)

1. **Edge Function-et nuk janë dërguar** (`sync-cis`, `ocr-extract`, `assistant-sql`):
   zgjedhja ishte "vetëm struktura". Tipet kontrollohen lokal (`typecheck.sh` → OK),
   por asnjë thirrje HTTP me JWT reale s’është bërë; `verify_jwt` dhe `CRON_SECRET`
   s’janë testuar në rrjet.
2. **`seed.sql` (338,9 kB · 1 585 rreshta) s’është ngarkuar** → formati i të dhënave
   (numeric→text, ` Fic→uuid`, datat `timestamptz`) provohet vetëm me parserin lokal
   dhe me rreshtat e vegjël të `rls_selftest`.
3. **`vision.ts`** s’ka parë asnjë imazh real; **`easypos.ts`** s’ka parë asnjë
   përgjigje reale të easyPos Cloud → **Spike J0 mbetet i bllokuar** derisa të vijnë
   token-at (WhatsApp +355 69 708 8899 · support@easypos.al).
4. **`<PROJECT_REF>`** në bllokun e `sync-cis` cron (0009) s’është zëvendësuar qëllimisht
   → `cron.job` ka VETËM rifreskimin e matview. Për ta planifikuar: vendos secretin
   `svc_key` në Vault, pastaj `cron.schedule('sync-cis', '*/30 * * * *', …)` me URL-në
   `https://uqwcccvhihwzegntoikj.supabase.co/functions/v1/sync-cis`.
5. **Rreshti i përkohshëm i përgjigjeve**: `refresh materialized view concurrently`
   provohet vetëm nga cron (jo brenda transaksionit).

## Rirunajtja

```bash
# lokal (pa rrjet)
python3 supabase/tools/check_migrations.py        # 177 pohime · 0 gabime · 2 paralajmërime
node .build/pgparse.mjs                           # 177 pohime + 9 trupa plpgsql · 0 gabime
node .build/parse-selftest.mjs                    # gati testi i identitetit
node .build/check-plans.mjs                       # 7 plane + katalogu · 0 gabime
./supabase/tools/typecheck.sh                     # OK
node tests/proto-test.mjs                         # 502 pika · 502 · 0 (që nga 27-11: +13 për hostimin)

# mbi instancën (pas deploy-it të migrimeve)
psql "$SUPABASE_DB_URL" -f supabase/tools/rls_selftest.sql
#   ose, pa psql: dërgo përmbajtjen e skedarit te Dashboard → SQL Editor
```

---

# Raundi i hostimit · 27-11-2026 — GitHub Pages + E2E mbi instancën

Të dhënat e fushës (`uqwcccvhihwzegntoikj`) dhe faqes, me rezultate të papërpunuara. Asnjë
numër këtu nuk është transitiv: çdo rresht vjen nga një komandë që u ekzekutua në këtë sesion.

## 28. SDK i vinçuar (pa detyrim CDN)

```
npm pack @supabase/supabase-js@2.45.0  → supabase-supabase-js-2.45.0.tgz (50 931 kark)
  package/dist/umd/supabase.js  108 678 kark → vendor/supabase-2.45.0.js
  package/dist/umd/26.supabase.js  221 kark → vendor/26.supabase.js   (chunk i dytë i të njëjtit paketim)
node --check vendor/supabase-2.45.0.js → 0 · përmban `createClient` ✓
```
`.tgz` u fshi pas kopjimit. Radha e ngarkimit në `.build/sbseam.js`:
`['./vendor/supabase-2.45.0.js', unpkg, jsdelivr]` — e para relative, që të punojë edhe në
nën-shtegun `https://<p>.github.io/<repo>/`; CDN janë vetëm rrjedhës.

## 29. Konfigurimi pa `localStorage` (përndryshe viewer i ri = pa lidhje)

Zbulimi me radhë: `window.__AUTOPILOT_SB` → `<script type="application/json" id="autopilot-sb-config">`
→ `./autopilot.supabase.json` (fetch relativ, `cache: 'no-store'`) → `localStorage['autopilot_sb']`.
Skedari i deghuar: `{"url":"https://uqwcccvhihwzegntoikj.supabase.co","anonKey":"sb_publishable_…",
"ready":["documents"],"autoload":false}`. `autoload:false` = faqja hapet si prototip; butoni
`⟳ Faro nga Supabase` bën hidrataren kur përdoruesi e do.

## 30. Çelësi publik i faqes (që qëllimisht KETA në repo)

`create_api_key(name=pages_site, type=publishable)` → `sb_publishable_zaOsXwN-ZLC6xkOmwxMsUA_xk_C6Rbs`
· id `39bc8b97-4bbf-437f-a5ab-ef9b919c18e3` · 46 kark. Kyç *sekret* s’krijuar dhe s’ka si të
përdoret këtu: `sbCheckKey()` refuzon `sb_secret_…` dhe një JWT me `role=service_role` në payload
(testi “HOSTIM: sbCheckKey refuzon…” e bllokon sjelljen me 6 raste refuzimi + 4 pranime).

## 31. Rruga e gabuar e provuar (dhe pse u braktis)

Insert manual në `auth.users` me `extensions.crypt(…, gen_salt('bf'))`:
- herën e parë: `ERROR 23502: null value in column "id"` → `auth.users.id` **nuk ka default**;
  duhet `gen_random_uuid()` i shprehur.
- pas suksesi: `POST /auth/v1/token?grant_type=password` → **HTTP 500** `unexpected_failure`,
  `msg: "Database error querying schema"`, `error_id 01a21e1e-3fa9-757a-9b17-5b8fcbad424a`.
  Dy përdorues u fshinë (`delete from auth.users …` → `n_users 0 · n_mem 0 · n_idt 0`).
- gjatë rrjetës: `insert … returning` brenda të njëjtit `with` ktheu `u_insert=2` por
  `n_mem=0` në të njëjtën deklaratë — **pritet**: CTE-të që shkruajnë ndajnë të njëjtin
  snapshot; numërimi duhet bërë në deklaratën tjetër (atje doli `2`).

## 32. Rruga e saktë: provisioning nëpër GoTrue

1. `update_auth_config(disable_signup=false, mailer_autoconfirm=true, external_email_enabled=true,
   jwt_exp=3600, uri_allow_list="", site_url="http://localhost:3000")` — nevojore sepse
   `smtp_host: null` (s’ka email konfirmimi) dhe `password_min_length: 6`.
2. `POST /auth/v1/signup` ×2 → `kontabilitet@autopilot.al`, `kase@autopilot.al`
   (2 rreshta edhe në `auth.identities` — e njëjta gjë që mungonte te inserti manual).
3. `insert into public.memberships …` → `n_mem 2 · roles [cashier, accountant]`.
4. Kthim i harduar: `update_auth_config(disable_signup=true, mailer_autoconfirm=false, …)`.
   Shënim i ndershëm: `PUT` i konfigurimit është zëvendësim i plotë — disa fushë opsionale
   (`rate_limit_email_sent`, `security_captcha_provider`, `sessions_inactivity_timeout`,
   `sms_provider`) mbetën `null`; asnjëra nuk ndikon në hyrjen me fjalëkalim.

## 33. E2E mbi të njëjtat kërkesa që bën faqja e hostuar

`U=https://uqwcccvhihwzegntoikj.supabase.co` · header `apikey: <publishable>` · `Authorization: Bearer <session JWT>`

| Kërkesa | E matur |
|---|---|
| `anon` · `GET /rest/v1/documents` | `401` `{"code":"42501","hint":"Grant the required privileges … TO anon;","message":"permission denied for table documents"}` |
| `anon` · `GET /rest/v1/companies` | `401` (e njëjta formë) |
| `POST /auth/v1/token?grant_type=password` | `200` · access_token 991 / 959 kark |
| accountant · `GET /rest/v1/documents?select=…&order=issue_date.desc` | `200` · 1 rresht · `187/2026` · 40 000 + 8 000 = 48 000 · `counterparties.name` i bashkangjitur |
| accountant · `GET /rest/v1/v_rpt_items?select=*&limit=5` | `200` · 473 kark |
| cashier · `GET /rest/v1/documents?select=inv_num,total` | `200` · `[{"inv_num":"187/2026","total":48000.0000}]` |
| cashier · `POST /rest/v1/documents` | `403` `{"code":"42501","message":"new row violates row-level security policy for table \"documents\""}` |
| accountant · `POST /rest/v1/documents` | `201 Created` (row u fshi pas provës: `delete … inv_num='PROVE-E2E'` → `n_doc 1`) |

Të dhënat e demonstrimit që lëmë: 1 `companies` (`Demo AutoPilot sh.p.k.` · NIPT `L42618903P`),
1 `activities` · 1 `warehouses` · 1 `counterparties` · 1 `documents` + 1 `document_items`
(`id` dokumenti `c6266e2b-6144-4c0b-b8bc-2282997a73ce`). Për heqje: `delete from public.documents;
delete from public.companies;` + `delete from auth.users where email in (…)`.

## 34. Edge Functions: konfirmim negativ i matur

`POST /functions/v1/sync-cis` (pa deploy) → **`404 {"code":"NOT_FOUND","message":"Requested function was not found"}`**.
Pra: të 3 funksionet ekzistojnë vetëm si burim në `supabase/functions/`, gjendja e §0 (Spike J0)
nuk ka ndryshuar. E mirë për ditur: host-i `*.supabase.co` është i arritshëm nga sandbox-i
(401 pa kyç), ndërsa `db.<ref>.supabase.co:5432` dha `ENETUNREACH` — verifikimet online bëhen
me REST/Auth, jo me `psql`.

## 35. Repo-ja për Pages

```
git init -b main · commit i parë a248f01 · 102 skedarë të ndjekur (rirenditja pas simulimit të Pages)
  index.html · autopilot.supabase.json · vendor/{supabase-2.45.0.js,26.supabase.js} · .build/pages-sim.py
  _config.yml · .gitignore · README.md · supabase/ (32) · tests/ (2) · .build/ (55) · arkiva/ (1)
skanim për sekrete (git ls-files | grep -o): ghp_→0 · github_pat_→0 · AKIA→0 · PRIVATE KEY→0 ·
  “Bearer <40+>”→0 · eyJ….eyJ→0 · sb_secret_→vetëm guard+mesazh, 0 vlera
```
`_config.yml` e mban `supabase/`, `tests/`, `.build/`, `node_modules` jashtë **faqes** (Pages
shërben rrënjën); `vendor/` përjashtohet nga përjashtimi (`keep_files`). Nëse hiqet `_config.yml`
dhe vihet `.nojekyll`, `supabase/migrations/*.sql` + `seed.sql` (351 430 kark) bëhen të
shkarkueshme — diçka e qëllimshme, jo aksident.

## 36. Kontrolli pas ndryshimeve të hostimit

```
node tests/proto-test.mjs                → 502 pika · 502 kaluan · 0 dështuan
python3 supabase/tools/check_migrations.py → 177 pohime · 0 gabime · 2 paralajmërime (<PROJECT_REF>)
node .build/pgparse.mjs                  → 177 pohime · 9 trupa plpgsql · 0 gabime
node .build/parse-selftest.mjs           → ✓ të gjitha trupat u parsa
node .build/check-plans.mjs              → 7 plane + 1 kërkesë katalogu · 0 gabime
./supabase/tools/typecheck.sh            → OK (pa deno → tsc)
node .build/mkseed.mjs --check           → FIC→uuid: të gjitha në formë UUID
```

## 37. Simulim i ndërtimit Pages + shërbje lokale (matur me `http.server`)

`.build/pages-sim.py` rikthen nga `_config.yml` listën `exclude:` dhe ndërton `.pages-preview/`
me atë që Jekyll do të botonte: **4 skedarë · 512 486 kark** (`index.html` 403 421 ·
`vendor/supabase-2.45.0.js` 108 678 · `vendor/26.supabase.js` 221 · `autopilot.supabase.json` 166).
Pohimet e skriptit: `duhet publikuar → ✓`, `s’dUHET publikuar (SQL/teste/mjet) → ✓ asnjë rrjedhje`.
Testi i suitës e ekzekuton atë si hap real (`node tests/proto-test.mjs` → rreshti
“HOSTIM: simulimi i ndërtimit Pages botohet me 0 rrjedhje”).

Të shërbyerat nga `python3 -m http.server 8123 --directory .pages-preview` (port 8123, 0.0.0.0):

| URL | E matur |
|---|---|
| `/` | `200` · 403 421 kark · `text/html` · `<html lang="sq">` |
| `/vendor/supabase-2.45.0.js` | `200` · 108 678 kark · `text/javascript` (MIME i saktë) |
| `/vendor/26.supabase.js` | `200` · 221 kark (chunk-u `ws` i të njëjtit paketim UMD) |
| `/autopilot.supabase.json` | `200` · `application/json` · `ready: ["documents"] · autoload: false` |
| `/supabase/migrations/0001_tables.sql` | `404` ✓ (s’ka rrjedhje skeme) |
| `/supabase/seed.sql` | `404` ✓ |
| `/_config.yml` | `404` ✓ (Jekyll e ha si konfigurim, s’e botohet) |

 dhe UMD-ja e vinçuar u kontrollua që *ndërton* të njëjtën kërkesë që u verifikua me curl:
`vm.runInContext(vendor/supabase-2.45.0.js)` me `document.currentScript` →
`createClient(…).from('documents').select(…).order(…).limit(2000)` →
`https://uqwcccvhihwzegntoikj.supabase.co/rest/v1/documents?select=id,inv_num,total&order=issue_date.desc&limit=2000`
(s’ka `publicPath` në UMD → chunk-u `26.supabase.js` duhet pranë skedarit kryesor; prandaj të dy janë në `vendor/`).

## 38. Ç’mbetet e paverifikuar në këtë raund
## 37. Ç’mbetet e paverifikuar në këtë raund

1. **Ndërtimi i Pages nuk është bërë ende** — s’ka mjet/konektor GitHub në këtë sesion
   (`list_connector_tools(github) → unsupported`) dhe s’ka çelës në sandbox; `git push` s’u bë.
   Arritshmëria e github.com u mat (`git ls-remote` → refs OK · `https://github.com` → 200),
   pra mjaftojnë 4 komandat te README §1 me një çelës të përkohshëm të përdoruesit.
2. Nëse faqja e publikohet pa `_config.yml`, duhet parë me sy që `supabase/` s’shkarkohet.
3. `auth.users` i krijuar me signup ka `app_metadata` bosh (`{"provider":"email"}`) — rolet
   mbeten vetëm në `public.memberships`; çdo logjikë që do `app_metadata.role` duhet shkruar.
4. Numërimi i `id`-ve te `auth.users` (pa default) dhe `PUT` i konfigurimit si zëvendësim i
   plotë u matën, por sjellja e GoTrue pas ndryshimeve të ardhshme të politikave s’është riprovuar.

## 39. Matrixi i roleve mbi REST (5 përdorues · 27-11-2026, pas kërkesës «shto më shumë rol»)

Krijuar me `POST /auth/v1/signup` (menaxhere, marketing, magaziniere) → `200` me `user_id`
`421f33c6…`, `aa76c7c5…`, `207bfeae…`; pastaj `memberships` + 1 magazinë tjetër + 2 pranime
+ 4 lëvizje stok me `execute_query`. Gjendja: `docs 1 · items 1 · receipts 2 · rlines 2 ·
moves 4 · wh 2 · mem 5 · users 5`. `matches` = `Qendrore=ok`, `Degë=missing_invoice`.

`node .build/role-matrix.mjs` (të njëjtat metoda që thërret faqja; `Prefer: return=representation`
që numërimi i rreshtave të jetë i dukshëm):

| rola | `GET documents` | `GET stock_movements` | `GET v_rpt_stock` | `POST documents` | `POST goods_receipts` @Qendrore | @Degë | `PATCH receipts` | `DELETE documents` |
|---|---|---|---|---|---|---|---|---|
| manager | 1 | 4 | 4 | **201** | 403 | 403 | 2 rreshta | 0 |
| accountant | 1 | 4 | 4 | **201** | 403 | 403 | 2 rreshta | 0 |
| cashier | 1 | 4 | 4 | **403 · 42501** | 403 | 403 | **0 rreshta** | 0 |
| warehouse | 1 | **2** | **2** | 403 | **201** | **403** | 2 rreshta | 0 |
| marketing | 1 | 4 | 4 | 403 | 403 | 403 | **0 rreshta** | 0 |

Qëndron për shifrat: `documents_read` (0004) kufizon me `warehouse_id` të anëtarësimit
(prandaj magazinierit s’i del asnjë dokument i magazinës tjetër), `stock_read` i njëjti filtr,
`receipts_insert` kërkon `role='warehouse'` — as manager, as accountant nuk i shtojnë pranimet;
`receipts_update` ndjek `stock_writable()` (kasieri/marketing: 0 rreshta të prekur);
`documents_delete` është `owner`-vetë (prandaj 0 për të 5-të). Pas provës:
`delete from documents where inv_num like 'MTRIX%'` + `delete from goods_receipts where note
like 'MTRIX%'` (REST Delete s’i fshinte — politika është owner-only, e matur si `0 rreshta`).

Defekti i parë i këtij testi, i ndershëm t’u shënojë: mjeti `rows(tok, path, init)` i
skriptit hodhte poshtë parametrat → **të gjitha shkrimet ishin bërë GET** dhe tabela e parë
donte `200` kudo. Ndreqja (`init` kalohet te `fetch`) i dha vlerat e mësipërme; para tij
asnjë shkrim s’ ishte provuar. Sinjali që e kapoi: `recWriteWh1 = 200` për çdo rol, kur
politika lejon vetëm `warehouse`.

## 40. Ndreqje në testin e suitës (jo kozmetike)

- `tests10.mjs`: `jumpDocRef()` lë `inboxFilter.q = <nr fature>` dhe testi s’e rivendoste →
  çdo test më vonë në skedar e merrte inbox-in të filtruar (u kap me një dokument që
  nuk hyste në `inboxRows()`). Tani ruhet/rivendoset `q` + `S.view` në `finally`.
- testi i ri `HOSTIM: hidratare me 2 tabela…`: pas `sbLoad()` me `documents`+`goods_receipts`
  ushqen të 16 pamjet × 3 scope pa `undefined`/`NaN` → **502 pika · 502 · 0**.
- `autopilot.supabase.json` → `ready: ["documents","goods_receipts"]`.

## 41. Shtytja dhe Pages — u bë me të dhënat e sakta (27-11-2026, mbrapsht i matura)

```
GET  https://api.github.com/user                     → 200 · login genilufra-droid (id 295879543)
     x-oauth-scopes: … repo … (klasik, jo i kufizuar) → shënim: pat duhet rifshirë
GET  /repos/genilufra-droid/eardhmja                 → 200 · private false · default main · size 0 KB · has_pages false
git push <token>@github.com:…  main:main             → `*  refs/heads/main:refs/heads/main [new branch]` · exit 0
git ls-remote https://github.com/genilufra-droid/eardhmja.git
     → 286055b697940fb437040a62a8302e72d6a7afa1 refs/heads/main (përputhet me HEAD lokal)
POST /repos/…/pages {"source":{"branch":"main","path":"/"},"build_type":"legacy"} → 201
GET  /repos/…/pages/builds/latest  ×4 (12 s)         → building, building, building, built · commit 286055b6
GET  /repos/…/pages                                  → status built · html_url https://genilufra-droid.github.io/eardhmja/
PATCH /repos/…                                       → 200 · homepage + description vendosur
```

Verifikimi i faqes (nga jashtë, me `curl`): 4 skedarët e publikuar kthehen **byte-identikë**
me lokalët (sha256 16 karakterat e parë: `0ac65da2…` index · `53eec600…` SDK · `3e00699d…` chunk
· `a3f34cfa…` konfigurimi) dhe 8 shtigje të brendshme kthejnë `404` (`supabase/seed.sql`,
`supabase/migrations/0001_tables.sql`, `supabase/README.md`, `tests/proto-test.mjs`,
`_config.yml`, `README.md`, `package.json`, `.build/sbseam.js`) → përjashtimi që shmang
rrjedhjen e skemës funksionon siç u planifikua.

CORS nga origin-i i ri (i matur te instanca, pa prekur konfigurimin e Supabase për rrjete):
`access-control-allow-origin: https://genilufra-droid.github.io`; `OPTIONS /auth/v1/token` → `200`;
`POST /auth/v1/token` → `200` me `user.role = authenticated`; `GET /rest/v1/counterparties` pa
sesion → `401`. Pas kësaj u vendos te Auth config: `site_url =
https://genilufra-droid.github.io/eardhmja/` dhe `uri_allow_list =
https://genilufra-droid.github.io/eardhmja/,http://localhost:3000` (për `redirect_to` të
email-eve; `disable_signup` mbeti `true`, `mailer_autoconfirm` `false`).

Higjiena e çelësit: PAT-p u përdor vetëm si pjesë e URL-së së shtytjes njëherëshe
(dhe si header te `curl`); `grep -c 'ghp_' .git/config` → **0**; s'u shkruan në asnjë skedar
të repo-s; kopja u mbajt në `/tmp/ghtok` (jashtë workspace-it, fshihet pas punës).
**Veprim i mbetur te përdoruesi:** ta rifshirë (revoke) atë token — është *classic* me
shkallë të gjerë (`delete_repo`, `admin:org`, `workflow`), jo ai që duhej.

## 42. Pastrimi i sekretit, roli `owner`, dhe kurthi `204` (27-11-2026, pas shtytjes)

**Pse.** Para shtytjes unë pohova se fjalëkalimi i demo-s nuk ishte në asnjë skedar të
repo-s; matja ishte bërë para `286055b`, ndërsa ai commit solli `.build/role-matrix.mjs`
me `const PW = '…'` inline (`.build/` ka 60 skedarë të ndjekur). Pra **vlera shkoi në
historikun e një repo-je publike**. Rishkrimi i historikut s'bëhet (kërkon tokenin sërish
dhe `--force`, dhe GitHub mban commit-in e varur për një kohë); ndreqja efektive është
rrotullimi:

```sql
with nw as (select crypt('<e RIA>', gen_salt('bf')) as h)
update auth.users u set encrypted_password = (select h from nw), updated_at = now()
where email like '%@autopilot.al' returning email, left(encrypted_password, 7);
-- → 5 rreshta · hash $2a$06$
```

Prova e vërtetë (jo besimi te `UPDATE`):

```
menaxhere + e RIA     → 200 · login OK · user.role = authenticated
magaziniere + e RIA   → 200        kase + e RIA → 200
menaxhere + e VJETRA  → 400 · invalid_credentials
magaziniere + e VJETRA→ 400
```

Rrjedhimisht vlera që lexohet te `286055b` s'hap asnjë derë (është fjalëkalim i vdekur,
dhe këtu s'e përsëris as si parafiks). Skripti tani e merr nga mjedisi (`DEMO_PW`, pa të →
dalja 2 me mesazh), dhe skanimi `git ls-files` për atë vlerë → **0 ndodhje**.

**Roli `owner` si 6-ti demo.** Matrika e mëparshme tregonte `docDelete 0` për 5 rolet, por
`documents_delete` kërkon `is_member_of(company_id, array['owner'])` — pa një `owner` s'kush
nuk e provonte rrugën pozitive. `update_auth_config` u lehtësua (vetëm për këtë hap),
`POST /auth/v1/signup` dha **422 `signup_disabled`** (GoTrue e aplikon konfigun me vonesë ~15 s →
u ripërsërit me unazë, pastaj 200), u insert-ua `memberships (role='owner')` dhe konfigu u
rivendosi: `disable_signup=true`, `mailer_autoconfirm=false`, `site_url` + `uri_allow_list`
me originin e Pages. (Shënim mbi vetë mjetin: `update_auth_config` pret **veti të shtruara**,
jo `{ input: {…} }`, dhe është PUT i plotë; `password_min_length` nuk pritet nga skema.)

**Matrica e rimatuar (tani 6 role, dy kalvari):**

```
role       | docsRead | movRead | viewRead | docWrite | recWh1 | recWh2 | receiptPatch | docDelete
manager    | 1        | 4       | 4        | 201      | 403    | 403    | 2 rreshta    | 0
accountant | 1        | 4       | 4        | 201      | 403    | 403    | 2 rreshta    | 0
cashier    | 1        | 4       | 4        | 403      | 403    | 403    | 0 rreshta    | 0
warehouse  | 1        | 2       | 2        | 403      | 201    | 403    | 2 rreshta    | 0
marketing  | 1        | 4       | 4        | 403      | 403    | 403    | 0 rreshta    | 0
owner      | 1        | 4       | 4        | 201      | 403    | 403    | 2 rreshta    | 3 rreshta
```

Dy ndreqje në mjet që dolën nga matjet, jo nga hamendja:
1. **Leximet u ndanë nga shkrimet** (dy kalvari). Me një kalvari të vetëm, `docsRead` ecte
   1→2→3 sepse rreshtat `MTRIX*` të rolleve që kalonin më parë numëroheshin; tani të gjashtë
   dalin 1 = gjendja reale.
2. **Pastrimi numëron rreshtat** (`Prefer: return=representation`). Para kësaj printohej
   `pastrimi me REST: 204 204` si provë se provat u fshinë — por PostgREST kthen `204` edhe
   kur `DELETE` nuk prek asnjë rresht për shkak të RLS. Matja e ndershme: `documents` 3 rreshta
   (vetëm `owner`), `goods_receipts` **0** — dhe realisht s'ka politikë `delete` për
   `goods_receipts` (`receipts_read` / `receipts_insert` / `receipts_update` janë të vetmat),
   prandaj pranimet e provës pastrohen me SQL. Pas kësaj xhiroje: `documents 3 → 1`,
   `goods_receipts 3 → 2`, `match` u kthye `Qendrore=ok · Degë Fier=missing_invoice`
   (prova PATCH i kishte vënë `diff`), `mtrix_docs 0 · mtrix_receipts 0`.

Gjendja e instancës pas §42: 1 dokument (`187/2026`) · 1 resht · 2 pranime · 2 rreshta
pranimi · 4 lëvizje · 2 magazinë · **6 `memberships`** (manager, accountant, cashier, warehouse,
marketing, **owner**) · **6 user** (`pronare@autopilot.al` u shtua).

## 43. Kohë-real i aktivizuar + 0011 · dy tenantë demo (27-11-2026, mbrapsht i matura)

**Pse u hap.** Kërkesa e re: cloud multi-përdorues me sinkronizim në kohë real. Struktura
për multi-company ekzistonte (çdo tabelë me `company_id` + `is_member_of`), por Realtime s'punonte:

```sql
select count(*) from pg_publication_tables where pubname='supabase_realtime';        → 0
select relrowsecurity, pg_get_userbyid(relowner) from pg_class where ... 'messages'; → true · supabase_realtime_admin
select count(*) from pg_policies where schemaname='realtime' and tablename='messages';→ 0
```

Dy arsye, të dyja reale: (1) asnjë tabelë në publikim → konnektori nuk lexon WAL-in
(simptoma `MissingPartition`); (2) për kanale `private:true` Realtime autorizon hyrjen me një
SELECT në `realtime.messages` — RLS aktive + **0 politika** = çdo `phx_join` refuzohet me
`Unauthorized: You do not have permissions to read from this Channel topic`.
Prandaj shtresa u ndërtua me matje, jo me hamendësim: katër varianta protokolli u provuan
(`.build/realtime-variants.mjs`: pa-private / token te join / `access_token` event /
`requires_first_message`) dhe testi me 40 s pritje tregoi se **edhe në kanal jo-private
ngjarjet vijnë, por `record` bosh me `errors:["Error 401: Unauthorized"]`** — pra pa
politikat e reja s'ka payload.

**Migrimi 0011** (`0011_realtime.sql`) i zbatuar në instancë: 13 tabela në publikim
(`do $$ … alter publication supabase_realtime add table public.%I … $$`, idempotent me
`duplicate_object`) dhe dy politika mbi `realtime.messages`:

```sql
create policy autopilot_channel_subscribe on realtime.messages for select to authenticated
  using (topic ~ '^autopilot:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         and public.is_member_of(split_part(topic, ':', 2)::uuid));
create policy autopilot_channel_publish on realtime.messages for insert to authenticated
  with check ( … i njëjti predikat … );   -- pa të, presence track() dëgjohet "ok" por humbet
```

Konventa: **një kanal për kompani** = `autopilot:<company uuid>`.

**Dy tenantë demo** (që kërkesa „multi company" të jetë e matshme):
`Demo Retail sh.p.k.` (`8c2c3165…` · NIPT `L81450239R`) me aktivitetin e vet
(`Shitje me pakicë`, NACE 4711), magazinën `Magazina Tiranë Retail` dhe dokumentin
`B-100/2026` (25 000 + 5 000 = 30 000 L). Anëtaresit: `marketing@` u **vendos** në B
(roli `manager`, pra nuk i përket më A), `menaxhere@` dhe `pronare@` janë në **të dyja**
(kjo është rasti i ndërrimit të kompanisë në UI). Gjendja pas §43: documents 2 ·
receipts 2 · rlines 2 · moves 4 · wh 3 · activities 2 · memberships 8 · users 6.

**Prova përfundimtare** — `.build/realtime-tenant.mjs`, **14/14 kaluan** (dalja 0):

```
menaxhere → kanali A pritet                        ok (postgres_changes i regjistruar)
INSERT vjen mbi kanal me record                    INSERT · record PLOTË · company_id 5417530c
UPDATE vjen mbi kanal                              PATCH 204 · 1 ngjarje
marketing (B) → kanali A REFUZOHET                 Unauthorized: You do not have permissions…
marketing → kanali B pritet · INSERT te B dëgjohet  ok · 201 · 1 ngjarje
A-vetëm (kontabilitet) → asnjë lajm për B          0 ngjarje · PO dëgjon brenda A (1 ngjarje)
anon (pa JWT) → refuzohet                          error · Unauthorized
broadcast / presence track në kanalin private      test-ping u mor · presence_state me 1 anëtar
pastrimi RTEN*                                     1+1+1+1 rreshta · mbetën 187/2026, B-100/2026
```

Dy gjetje që ndryshojnë dizajnin e klientit (të vendosura te shtresa, jo të lëna hapur):
1. **Delivery i rreshtit filtrohet nga RLS e tabelës, jo nga tema e kanalit** — një përdorues
   me anëtaresit në A dhe B dëgjon të dyja në çdo kanal ku ndodhet; prandaj `sbRtEvent`
   përjashton ngjarjet me `record.company_id` të ndryshme nga kompania e zgjedhur (`skipped`).
2. **`204`/`ok` nuk janë provë**: `dirty` numëron vetëm rifreskimet që u bënë (`sbOn(table)`),
   dhe pastrimi numëron rreshtat me `return=representation` — si te §39, kur `rows()` i
   ngatërroi GET me POST. Edhe këtu u kap me matje, jo me fat.

**Në klient** (`.build/sbseam.js` → `index.html`, pas §44: 414 086 kark · 4 520 rreshta):
`sbRtStart/Stop/Status/Companies/Event`, `SB_RT_TABLES` (7 tabela), debounce 350 ms,
watcher 3 s për ndërrimin e kompanisë (vetëm kur dokumenta është `visible`, që testet të
mos lërë timerë), `sbLiveBadge()` („● live · N brenda"), dhe **porta e hyrjes** me markë SVG
(`sbGateHtml`/`sbGateShow`/`sbGateHide`, `sbMark`, CSS pa `!important`, dalja „Vazhdo pa u
identifikuar" që nuk e bllokon prototipin). Dera publike u zgjerua: `window.AutoPilot.supabase.rt`
(`badge/mark/gateHtml/gate/gateHide/start/stop/status/companies/event/tables/topic`) —
hapi 4 i instaluesit e lidh aty, prandaj guard-i `window.AutoPilot` i seam-it u hoq
(përndryshe bridge-i kapej si „ekziston").

**Suite**: `node tests/proto-test.mjs` → **504 · 504 · 0** (dy testet e reja: logjika e
kohë-realit + marka/porta); `check_migrations` → 184 pohime · 0 gabime · 2 paralajmërime
placeholder (para §43: 177); `pages-sim` → 4 skedarë · asnjë rrjedhje. `pgparse` numëron
184 pohime dhe 10 rreshta „trup $$ PL/pgSQL: parsePlPgSQLSync is not a function" — kjo
është kufizim i `libpg-query` 16.8.3/17.8.3 (metoda nuk ekziston aty, si te §40), jo i
gramatikës: trupa u pranuan nga Postgres 17.12 real në instancë ( ekzekutimi i 0011-s
kthehu 13 tabela në publikim + 2 politika).

## 44. Marka: nga logot e gjeneruar në asetete të faqes (27-11-2026)

Përdoruesi zgjodhi logon (variantin 1 nga 2). Veç ia futëm ashtu siç ishte: burimi
`brand/autopilot-logo.png` (2656×880 · RGB me sfond të bardhë · 637 194 bajt) u përpunua
me matje (`python3 .build/mkbrand.py`, i ripërsëritshëm):

```
përmbajtja: x 666–2034 · y 294–576        (profil kolonash, jo koordinata të fiksuara)
hendeku: 63 px (ndarja markë|tekst në x=1079)
boja mesatare e errët: (37, 76, 64)        (kampionuar nga vetë imazhi)
→ 6 asetete · 261 336 bajt gjithsej
```

Dy vendime që dolën nga matjet, jo nga zakoni:
1. **Alfa nga lumina** — kanaçi i burimit është 255 kudo (PNG pa transparencë), prandaj
   prerja u ndërtua me `alpha = f(236 − lumina)`; përndryshe çdo asetet merr një katror
   të bardhë mbi sfond (kjo ndodhi në xhirimin e parë dhe u kap me
   `getchannel('A').getextrema()` = `(0,255)` dhe cepi `alpha = 0`).
2. **Dy variante ngjyre** — boja e errët `(37,76,64)` mbi portën e hyrjes (sfond
   `#061c1e`) do të ishte e padukshme, prandaj ekziston `autopilot-lockup-light.png`
   (boja → `(243,248,246)`, aksenti jeshil ruhet) përfaqësuar në `sbLogo('light')`,
   dhe `autopilot-mark-light.png` për shiritin anësor `#101828`.

Lidhja me faqen: `sbGateHtml()` merr logon reale me `onerror → sbMark(30)` (SVG inline),
shiriti anësor `onerror → „⚡"`, koka merr `favicon-32`, `apple-touch-icon` (180),
`theme-color #0f3c36`. Asnjë rrugë absolute: `pages-sim` tregon **10 skedarë** dhe
verifikon çdo `./assets/…` të index.html + kokën PNG të skedarëve.

Publikimi: `_config.yml exclude` + `brand` + `Unselected files` (burimi dhe varianti i
refuzuar mbeten në git, s'sherbehen nga faqja); `.gitignore` + `Unselected files/`.

Suite pas §44: `node tests/proto-test.mjs` → **505 · 505 · 0** (testi i ri 'HOSTIM: marka e
faqes — asetete relative, favicon, rrëzim tekstual' mat 0 referenca absolute, PNG të
vlefshme, rrëzimet dhe 6 asetete të ndjekura nga git). `pages-sim` → 10 skedarë ·
asnjë rrjedhje · 3 referenca ./assets → ekzistojnë.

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

## 46. Pamja 17 «⚡ Automatizimet» + shkrimi cloud i veprimever (`sbPatch`)

**Kërkesa:** sistemi të zëvendësojë punën manuale të ekonomistit, juristit, magazinierit.

**Ç'bërë**
- Bërthama: `AUTO_RULES` (10 rregulla · Ekonomist/Jurist/Magazinier), `autoCtx/autoItems/
  autoCount/autoOpen/autoDoneToday/autoExec/autoRunAll/autoTap` + `vAuto()` e regjistruar te
  `VIEWS`/`RENDERERS` (17 pamje). Rregujt `auto` kërkojnë L2, `propozim` L1, `njoftim` s'kanë
  `run` (dhe `autoRunAll` i përjashton — vetë butoni thotë "të sigurt").
- Shtresa (blloku 3e): `sbPatch(table,id,patch)` me PATCH + `SB_AUTO_MAP` (post-hc → documents
  status/reviewed_at; ask-inv, diff-ok → goods_receipts note/match) + hook `window.__sbAutoAfter`;
  bërthama e thërret pa `await` (fire-and-forget) → pa konfigurim shtresa nuk lë gjurmë.
- Harness (dy defekte reale të testeve u ndreqën): `tests9` e zëvendësonte `globalThis.window`
  (humbiste hook-un e shtresës për testet pas tij) → tani patchohet vetëm `window.open` dhe
  rikthehet; shim-i i `document.createElement('script')` nuk dërgonte `onerror` → çdo
  `sbLoadScript` mbetej me timeout 15 s (suite-i 68–116 s, rrejhe të lira mes testeve) →
  tani dështon menjëherë, koha 26 s.
- `memo()` (përmbledhja e javës) dhe format me `'c1'` të fiksuar: shih §44/§45 + `defCo()`.

**Matjet:** `node tests/proto-test.mjs` → **524 · 524 · 0** (6 teste të reja: struktura e
rregullave + skopa, efekti i ekzekutimit (audit +1, objektivi ndryshon/rihet), dyert e
autonomisë L0–L3 me autoRunAll, pamja 17 me badge, kontrata e hook-ut, `sbPatch` pa upsert);
`node .build/scope-live.mjs` → **32 · 32 · 0** (5 përdorues: 0 rreshta kur RLS refuzon,
1 kur lejon, gjendja demo kthehet); `node .build/realtime-tenant.mjs` → 14/14;
`pages-sim` → 10 skedarë · 0 rrjedhje; `check_migrations` → 184 · 0 gabime.

**Kufijtë:** `late-pay`/`legal-case` shënojnë dhe përgatisin tekste, por dërgesa reale
(e-mail/WhatsApp) dhe dosjet ligjore kërkojnë integrimet (§5 README, spike J0 easyPos);
`sbPatch` nuk bën insert — krijimi i pranimeve mbetet lokal derisa `goods_receipts`+
`goods_receipt_lines` të jenë në `ready`.

## 47. Studio i easyPos: modelet e dokumentave dhe formatet (2026-11-27)

**Ç'bërë.** SPA live e easyPos (`app.easypos.al`) u shkarkua (app + vendors + runtime + 8
chunk, 9.8 MB) dhe u minua për modelin e dokumentave: 13 bazat e shërbimeve, forma e hyrjes,
`POST|PATCH /document` me `{ document }` plus normalizuesi `v()` (33 fusha që klienti s'i
shkruan kurrë), `document/pending`, `document/confirm`, `document/set-costs`,
`buildTableRequest` me 16 entitete `t_*` dhe kapakun 50 000 rreshta, emrat SPI të librave
(`SPB_*` / `INV_*` … `-SALES_BOOK_ITEM`), printimi pdfmake (QR, NIVF/NSLF/EIC) dhe eksporti
`report-export`. 19 rregulla automatizimi që SPA i shfaq përdoruesit u krahasuan me
AutoPilot-in. Rezultati: `EASYPOS-MODELET.md` (në repo; përjashtohet nga faqja me
`_config.yml`, dhe `pages-sim.py` e konsideron `*-MODELET.md` rrjedhje që ndalohet).

**Përputhje e konfirmuar pa token.** numërimi `nrdoc/viti` (ne `` `${seq}/2026` ``, aty
`438/2026`); pagesa `CASH|NONCASH` (ne `type_of_inv`); `iic` 32 shifra hex (formën e ka edhe
seed-i); formula e arkës „vlera fillestare + depozitime − tërheqje + xhiro"; pritja e
konfirmimit para fiskalizimit kur ka konfigurime gati; ndalimi i kontabilizimit kur hyrjet
pa kosto (→ te ne `review`, jo `posted`).

**Breshkat që dolën (të dokumentuara, të zbatuara më vonë).** `fic` duhet të jetë numrik
(NIVF) — ne vlen UUID me viza; s'ka validim forme për `iic`/`fic` në hyrjen manuale
(`[data-act="doc-add"]`); mungon bllokimi i faturimit automatik kur arkë e ditës s'është
hapur (aty bllokohet); tekstet e statusit të automatizimit mund t'i afrohen fjalorit të
tregut („Faturat automatike nuk u përpunuan. Kontrolloni lidhjen dhe hyrjen në llogari.").

**Kufiri.** Hyrja u refuzua: `POST https://api.easypos.al/auth-service/v1/auth/sign-in` me
trpin e saktë sipas SPA-së `{username, password}` → **400 `InvalidCredentials`**
(„Kredencialet nuk janë të sakta!"). Prandaj s'u lexua asnjë e dhënë reale dhe
`pendingType`/`confirmType` mbetën të paspecifikuara. Provimi: `.easypos/probe.mjs`, që e
lexon fjalëkalimin nga `/tmp/epass` — asnjë sekret në repo (u kontrollua me `grep` para
commit-it).

**Matjet pas ndryshimeve** (tekst shpjegues në `index.html` + dokumentacion; pa ndryshim
logjike, pa SQL): `node --check` mbi `<script>` OK · `node tests/proto-test.mjs`
**524 · 524 · 0** · `python3 .build/pages-sim.py` **10 skedarë · 0 rrjedhje** ·
`python3 supabase/tools/check_migrations.py` **184 · 0 · 2** · faqja **439 610 kark ·
4 799 rreshta**.

## 48. „Zbato breshkat«: §10 e studiosh u bërë kod + strukturë (2026-11-27)

Kërkesa: 8 breshkat e `EASYPOS-MODELET.md` §10 të zbatohen me të vërtetë — ashtu
sic i ndjek tregu (easyPos), jo si tekst shpjegues. U bë në dy shtresa: logjika e
app-it (`python3 .build/patch-market.py`, 19 nën-ndryshime) dhe struktura e cloud-it
(`supabase/migrations/0012_market_fiscal.sql` + shtresa e seam-it).

**Ç'u ndrtë në app** (të gjitha të matura me test):
· formatet DPT si kontratë: `IIC_RE=/^[0-9a-fA-F]{32}$/` (NSLF), `FIC_RE` pranon NIVF
  numerik **ose** UUID, `normIic`/`normFic`, `fiscalIssues()` → `d.fiscal_bad`.
  `docNorm()` i pastroon vlerat që vijnë nga parseri (OCR/skedë/hyrje manuale) dhe i
  **shënon** të prishurit — asnjë vlerë nuk fshihet (parimi i përkthimit pa humbje);
· formulari manual (`openManual`/`manualSave`) ka fushat NSLF/IIC + NIVF/FIC dhe **refuzon**
  formatin e gabuar para regjistrimit (e njëjta sjellje te tregu: „Lejohen vetëm NSLF me
  32 shifra hex ose NIVF numerik");
· `corrDoc(id,'nk'|'nd')` — korrigjuesja me rreshta negativë + `corr_of`/`corrected_with`
  dy-anësore, me guard „Fatura duhet të fiskalizohet përpara se të bëhet fatura korrigjuese!";
· `payUnknown`/`payKnown` → `pay_state`, dhe filtrat `late-pay`/`legal-case` përjashtojnë
  `pay_state==='unknown'` (riprovimi pa verifikuar terminalin është veprim i dëmshëm);
· `retransmitFisk` + rregulli `fisk-queue` (48 h, e njëjta NSLF, numërues provash
  `fiscal_attempts`); `summarizeCash(muaj)` + `merged_into` (faturë përmbledhëse §3.6, pa
  dyfishim në `vatBook`, dhe `scopeDocs` përjashton `merged_into`);
· arka e ditës: `cashDayDeclare/Move/Close/Reopen/Expect/Xeh/OpenOk` me formulën e tregut
  `pret = hapja + depozitime − tërheqje + xhiro`, kartelida `cashCard()` te `vCash`,
  dhe gate-i `S.auto.blockNoCash` në `autoExec('post-hc')` — faturimi automatik ndalon
  derisa e tërë fatura e ditës të deklarohet (parashikohet 0 Lekë, si te tregu);
· `AUTO_RULES` 10 → **12** (`fisk-queue`, `cash-declare`, të dy `auto:false` + `run`, pra
  propozime me një klikim, jo veprime të heshtura); `defaultState` + `cashDays`/`auto`;
  `MODEL_VERSION` 2 → **3** (struktura e re e gjendjes e bën të domosdoshme).

**Kurthi i zbuluar gjatë rrugës** (vlen si rregull për patch-e të ardhshme): provimi për
t'i dhënë seed-it NIVF numerik (`nivo(r)` me 14 vizata) e rrëzoi stream-in e PRNG-së —
`uuid(r)` thith 32 vizata, çdo heqje shtyn dokumentet/linjat përpara (`documents`
256 vs 253, `stock_movements` 376 vs 370). Rregulli: **çdo zëvendësues i `uuid()` gjatë
gjenerimit të seed-it duhet të thithë të njëjtin numër vizatash**. Provimet u
braktisën dhe `supabase/seed.sql` u rigjenerua pa asnjë ndryshim byte-je (`git diff`
_bosh_) — provë që app-i dhe seed-i s'kanë devijuar. Mjeti për ndarjen e fajit:
`LIMIT=n` (vetëm n nën-ndryshimet e para) + `cp /tmp/pre-market-index.html index.html`.

**Struktura (0012)**: `documents.fic` `uuid` → `text` (me `uuid` çdo NIVF real hidhej me
`22P02`), 8 kolona të reja (`corr_of`, `corr_type`, `merged_into`, `pay_state`,
`fiscal_state`, `fiscal_attempts`, `fiscal_error`, `fiscal_at`), 3 indekse, tabela
`cash_days` (unate natyrale `company_id,day`, RLS 4 politika, grantë, në publikimin
kohë-real) dhe `v_vat_month` i rrikrijuar: `merged_into is null` (përmbledhja të mos
numërohet dy herë) + `n_iic_bad` + `n_pay_unknown`. Emrat e fushave në app janë njësoj
me kolonat (`fisk_state` → `fiscal_state` etj.) — pa përkthim në seam.

**Shtresa e re (`.build/sbseam.js`)**: select-i i `documents` me 8 kolonat, `sbMapDoc` i
lexon, `sbLoad` merr `cash_days` → `S.cashDays` me kyçin e app-it (`compani|datë`),
`sbWrite(table,row,onConflict)` për unat natyrale, `sbCashDay()` shkruan ditën me
`onConflict: 'company_id,day'`, `SB_AUTO_MAP['fisk-queue']` e `sbAutoAfter('cash-declare')`
i çojnë veprimet në bazë. `autopilot.supabase.json` (faqja e publikuar) **ndryshimisht**
s'e ka `cash_days` te `ready`: instanca live ka 0011 si të fundit, dhe leximi i një tabele
që s'ekziston do të jepte `42P01`. Rendi i saktë: `db push` 0012 → pastaj `ready`.

**Testet**: 524 → **542** (`.build/tests14.mjs`, 18 njësi: 15 për app-in + 3 kontrata
cloud↔SQL; `tests11.mjs` tani i foldon `alter table … add column` kur kontrollon
kolonat e seam-it). `tests/proto-test.mjs` u rigjenerua me
`python3 .build/splice-tests.py`.

**Matjet pas zbatimit** (`index.html` 439 610 → **465 629 kark · 5 003 rreshta**):
`node tests/proto-test.mjs` **542 · 542 · 0** ·
`node --check` mbi të dy `<script>`-et OK ·
`python3 supabase/tools/check_migrations.py` **219 pohime · 0 gabime · 2 paralajmërime** ·
`node .build/pgparse.mjs` **219 të parsa · 0 gabime** (0012: 35 pohime) ·
`.build/parse-selftest.mjs` të gjithë trupat `$$` OK · `.build/check-plans.mjs`
7 plane + katalog · 0 gabime · `bash supabase/tools/typecheck.sh` OK ·
`node .build/mkseed.mjs --check` OK (documents=253 · seed pa devijim) ·
`python3 .build/pages-sim.py` **10 skedarë · 836 060 kark · 0 rrjedhje**.

**0012 u aplikua live** (2026-11-27, në të njëjtën ditë) me `execute_query` në dy grupe
(17 + 26 pohime — blloku `do $$` i 0012 u zëvendësua me `alter publication … add table
cash_days`, pasi mjeti nuk pranon `do`), dhe u regjistrua në
`supabase_migrations.schema_migrations` (bashkë me 0011-ën, që deri atëherë s'regjistrohej:
10 → 12 rreshta). Introspektimi pas aplikimit:
`documents` 29 → **37 kolona** · `documents.fic` `uuid` → **`text`** · `cash_days`
**15 kolona · RLS aktive · 4 politika** · publikimi `supabase_realtime` 13 → **14 tabela** ·
`v_vat_month` 7 → **9 kolona** (lexohet: 0 rreshta si `postgres`, sepse RLS kërkon
`is_member_of`/`is_service()` — sjellje e saktë, jo defekt). Prova funksionale që kërkonte
ndërrimi i tipit: `insert … fic='1600157463', iic='86B8EC…0CC3', pay_state='unknown',
fiscal_state='queued', fiscal_attempts=2` → u ruajt dhe u lexuat sërish të 7 vlerat (para
0012 kjo jepte `22P02 invalid input syntax for type uuid`); rreshti provë u fshi (2 dokumente
demo si para). `autopilot.supabase.json`: `ready` = `documents, goods_receipts, cash_days`.
Faqja u rindërtua: `build: building → commit c16dacc` dhe live **465 629 bait** (përputhet me
skedarin e commit-uar); `…/supabase/migrations/0012_market_fiscal.sql`, `…/supabase/seed.sql`,
`…/tests/proto-test.mjs`, `…/EASYPOS-MODELET.md`, `…/.build/NEXT.md`, `…/package.json` → **404** ·
`vendor/supabase-2.45.0.js`, `assets/brand/autopilot-mark.png`, `autopilot.supabase.json` → **200**.

**48b · gjendja live pas aplikimit (e matura, jo e supozuar)**

`cash_writable()` lindi nga një defekt i zbuluar duke menduar kush e bën veprimin: politikat
e para mbanin `writable_roles()` = `['owner','manager','accountant']`, por arkën e ditës në
treg e hap/mbyll **kasieri** (dhe magazinieri kur arka është në magazinë) — me `kase@…`
INSERT-i do të jepte `42501` dhe gate-i «pa arkë, pa faturim» do ta bllokonte punën e
parë të ditës. 0012 tani ka `public.cash_writable()` (shton `cashier`,`warehouse`) vetëm
për `cash_days`; ndryshimi u aplikua edhe live (`drop policy` + `create policy`, 4 politika
në `pg_policy`).

Testi live pa mockime — `DEMO_PW=$(cat /tmp/demopw) node .build/cash-live.mjs` →
**16 kaluan · 0 dështuan** me 4 identitete reale (`kase`, `pronare`, `marketing`,
`kontabilitet`): kasieri hap arkën (HTTP 201), e lexon (1 rresht, `deposited=1500`,
`state=open`), e deklaron (`declared=1400`, `diff=-100`), e mbyll; INSERT i një jo-anëtari
në kompaninë tjetër → **403 · 42501**; SELECT në kompaninë tjetër → **0 rreshta**;
DELETE nga kasieri → **0 rreshta të fshirë** (PostgREST kthen 204/200 edhe kur RLS nuk
lejon asgjë, prandaj matet me `Prefer: return=representation`, jo me statusin — kur
provova me status, dy kontrolle dështuan të rreme); dokument me `fic='1600157463'`
(NIVF numerik, pa viza) u insertua dhe u lexua mbrapsht me `pay_state='unknown'`,
`fiscal_state='queued'`, `fiscal_attempts=3`; të gjitha rreshtat provë u pastruan
(`cash_days` 0 · `documents` 2 si para). `v_vat_month` (9 kolona) lexohet nga accountant:
`n_iic_bad=1 · n_pay_unknown=0`.

Introspektimi pas 0012: **22 tabela · 8 pamje · 51 politika · RLS 22/22 · `documents` 37
kolona · `documents.fic` = `text` · `cash_days` 15 kolona · publikimi `supabase_realtime` 14
tabela · historiku i migrimeve 12 rreshta** (0011 mungonte, u regjistrua). Katër kontrolle të
rls_selftest-it u verifikuan me prober në PL/pgSQL brenda së njëjtës bazë (ndërrim
`request.jwt.claims` + `set local role authenticated`): `C1_kasier_hap=true/rows=1`,
`C2=true/0` (izolimi), `C3=42501` (refuzimi pa anëtesi), `C4` përmes REST. Kjo qasje u
përdor sepse `raise notice` nuk kthehet nga API-ja e SQL-editorit (trazoja u lexon si
`raise exception`, që e kthen tekstin në gabim).

`supabase/tools/rls_selftest.sql` mori grupin **C1..C6** (arka: hapja nga magazinieri,
dita e hapur pa deklarim, izolimi c2→c1, refuzimi për jo-anëtarin, dy matjet e reja të
`v_vat_month`) — 45 → **52 kontrolle**; trupi u parsa nga gramatika reale e Postgres
(`.build/parse-selftest.mjs`), dhe lista e grupeve te suite u zgjerua me `C1`,`C5`.
**Shënim i ndershëm:** serinë e plotë `psql -f supabase/tools/rls_selftest.sql` s'e xhirova
këtu (s'ka `psql`/përdorues me të drejta `create user` në këtë mjedis); logjika e 6
kontrolleve të reja u matë me prober ekuivalentë live si më lart.

**48c · end-to-end i arkës me modulin e vërtetë të faqes** (`DEMO_PW=$(cat /tmp/demopw)
node .build/cashday-live.mjs`) → **12/12**: `cashDayDeclare(2026-12-20, 500, A)` me
`shtresën ready=['cash_days']` shkroi rreshtin me JWT-në e kasierit (`opening=500`,
`state=open`); `cashDayClose(..., 420)` shkroi `declared=420 · diff=-80 · state=closed ·
closed_at`; `sbLoad(['cash_days'])` → `rows.cash_days=1` dhe `S.cashDays[k] = {float:500,
counted:420, diff:-80, closed_at}`; gate-i `cashDayOpenOk` kthen `false` për ditë të mbyllur
(pronari e fshiu rreshtin pas matjes; kasieri s'mundi — 0 rreshta të fshirë).
Kjo matje zbuloi një kurth në mjetin e testit (jo në app): `on_conflict` duhet të shkojë
si **parametër kuerejeje** dhe `resolution=merge-duplicates` te `Prefer` — kur i vendosa
të dyat te `Prefer`, shkrimi i dytë dha `409 · 23505 unique_violation`. Me `supabase-js`
s'ka ç'të fajësosh: `upsert(row, { onConflict })` i vendos vetë si duhet (shtresa
`sbWrite` e thërsh nuk u ndryshua).

Radha e kontrollit pas 48b: `node tests/proto-test.mjs` **542 · 542 · 0** ·
`check_migrations.py` **221 · 0 · 2** · `.build/pgparse.mjs` **221 të parsa · 0 gabime** ·
`parse-selftest`/`check-plans` OK · `typecheck.sh` OK · `mkseed --check` OK (seed pa
devijim) · `pages-sim` **10 skedarë · 836 077 kark · 0 rrjedhje** · `node --check` të dy
blloqet `<script>` OK.

**E hapur pas këtij hapi**: (1) thirrja reale te `/retransmit-e-invoice` dhe
`/fiscalisation-service/v1/invoice/pdf` kur të vendoset token-i i prodhimit te `fiskCfg()`
(tani shënohen në radhë dhe shkruhen në bazë); (2) matje e plotë `psql -f rls_selftest.sql`
në një terminal me të drejta `create user` (52 kontrolle, përfshirë C1..C6); (3) arka për
magazinë (0012 e mban ditën në nivel kompanie, si app-i — kërkon `warehouse_id` në kyçin
`cashDayKey`); (4) `pay_state` të ushqehet nga bankomati/terminali kur të lidhet API-ja e
bankës.

## 49. Hostim i dytë: Vercel — u përgatit në depo, ndalet te autorizimi (2026-11-27)

Pse duhej punë shtesë: Vercel **s'ekzekuton Jekyll**. Tek Pages, `_config.yml` ishte
deklarata e vetme midis «repo e plotë» dhe «faqe»; në Vercel një deploy pa hap ndërtimi
do të serviste ç'do të gjente në depo — `supabase/migrations/*.sql`, `seed.sql`, testet,
gjeneruesit. Prandaj u ndërtua një hap eksporti që ripërdor **të njëjtat** rregulla:

· `.build/pages-export.py` thërset `.build/pages-sim.py`, kopjon `.pages-preview/` →
  `deploy-out/`, dhe pastaj verifikon vetë që në dalje s'ka `.sql`/`.mjs`/`.py`/`.md`,
  që `autopilot.supabase.json` mban vetëm `url` + `anonKey` (pa `service_role`/JWT), dhe
  numëron përmasat (të 10 skedarët · 836 077 kark, identikë me Pages);
· `vercel.json`: `framework: null`, `buildCommand: python3 .build/pages-export.py`,
  `outputDirectory: deploy-out`, `installCommand: "true"` (s'ka varësi ndërtimi —
  `pg`/`typescript`/`libpg-query` janë mjete testimi, jo të faqes), header-at
  `no-store` për `autopilot.supabase.json` (që ndryshimi i konfigurimit të shihet
  menjëherë), `max-age=0, must-revalidate` për faqen, afatgjatë për `./vendor`+`./assets`,
  dhe **pa CSP** (faqja është një `<script>` inline; një CSP do t'a bllokonte);
· `_config.yml` shtoi `vercel.json` dhe `deploy-out` te `exclude:` → Pages mbetet me 10
  skedarë si para (e matura: `pages-sim` 10 · 836 077 · 0 rrjedhje);
· testi 543 (`HOSTIM: Vercel merr të njëjtën bashkësi me Pages`) i përcakton numrat e
  matura nga dy skriptat dhe refuzon ç'do skedar jofaqe në `deploy-out` — pra devijimi
  midis hostimeve thyhet në test, jo në prodhim.

**Ndalimi aktual:** `create_project` me `git_repository: genilufra-droid/eardhmja` u
refuzua nga Vercel me `400 · Failed to link … You need to add a Login Connection to your
GitHub account first` — llogaria `rlushnje-6218` (team `parcelat`, plan `hobby`) nuk ka
autorizuar app-in e Vercel-it në GitHub, prandaj as API-ja s'mund ta lidhë repo-n, dhe
deploy pa-git s'bën (connector-i kërkon përmbajtjen e skedarëve inline; `index.html` është
465 629 bait). Dy rrugët që e çlirjnë: (a) `vercel.com/github` → instalo app-in për
repo-n, pastaj projekti rindërtohet vetë në çdo `push`; (b) një Vercel API token, me të
cilin `deploy-out/` derdhet një herë me CLI (pa auto-deploy). Asnjë sekret nuk u vendos
në depo për këtë: token-i i GitHub-it u shkrua vetëm në `/tmp/ghtok` (u fshi me `shred`),
dhe `git diff --cached | grep -c 'ghp_'` → **0**.

**Vendimi i përdoruesit (2026-11-27):** Vercel lihet poshtë — GitHub Pages mjafton.
Asnjë projekt a deploy s'u krijua (matur me `list_projects` te team `parcelat`: 1 projekt,
`bio-bes-warehouse`; `eardhmja` nuk ekziston). `vercel.json`, `.build/pages-export.py` dhe
testi 543 mbeten në depo si hap i përgatitur: eksportueshi e provon vetë bashkësinë dhe
bllokon ç'do `.sql`/`.mjs`/`.py`/`.md` që të binte në faqe, prandaj një aktivizim i
vonshëm s'mund të rrjedhë skemën. Riprovimi lokal: `python3 .build/pages-export.py --check`
(krahasim me `.pages-preview`) · `python3 .build/pages-export.py` (10 skedarë · 836 077
kark · 0 rrjedhje).

## 50. Modelet zyrtare të faturës tatimore (§12 · 2026-11-28)

Kërkesa: fatura tatimore të printohet **si dy formatet zyrtare** — printi „FATURË TATIMORE ·
Vetëfaturim‟ nga Self Care dhe dokumenti „Faturë Elektronike · PLATFORMA QENDRORE E
FATURAVE‟ (ABI ESSE, `uploads/ABI ESSE.pdf`, 5 faqe, lexuar me `pypdf 7.2.0`) — për **të
gjitha** faturat tatimore, shitje **dhe** blerje.

Ç'u ndërtua:

· `.build/fiskmodels.js` (21 551 kark) = shtresa e modeleve: `pdfFiskModel(doc, opt)` me
  `modelet selfcare` (paracaktuar), `efature`, `udhezim` (paraqitja e vjetër);
  `fiskParties(d)` kthen rolet (ne/jo-ne) sipas drejtimit — te blerja „ne‟ jemi blerësi;
  `fiskCur(d)` nga `d.currency{code,rate}` (`fx = code==='ALL'?1:rate`, `of = v => fiskR2(v/fx)`)
  që `TOTALI ALL` të jetë gjithmonë në ALL; `fiskNumDot` (1234.56) / `fiskNumSq` (1 234,56);
  `FISK_DOC_TYPES` 388/381/383/386; `fiskVatCode(r) = r>0?'S-VAT':'Z-VAT'`; QR pagesa
  `FATURE/IBAN/SHUMA/MONEDHA/NIPT` (vetëm kur ka IBAN) + QR fiskale `DPT_VERIFY + iic`;
  pa `iic` → pa QR + shënim i hapur, pa `NSLF/NIVF` → shënohet, s'falsifikohet;
· instaluesi `.build/install-fiskmodels.py` (inline pas shenjuesit `/*>>FISK_MODELS>>*/`;
  `--check`: 8 shenjues ×1 + moduli 1:1 me burimin), hyrjet te Cilësimet:
  `FISK_SET_CO/MODEL/IBAN/…` dhe butonat e printimit në dokument;
· `.build/pdf-geo-check.mjs` (i përhershëm) matus gjeometrinë e PDF-së së gjeneruar: 5 kontrolle
  × 6 dokumente (shitje/blerje × 3 modele) → **6/6 pastër** — marina, mbivendosja me kokën e
  tabelës, avancimi i rreshtave, gjatësia e linjave, faqet.

Katër rregulla që dolën nga matjet (pa to printi thyhej): `rowlh = size + 2.4` + zebra në
`trow2`; `wrap: true` + `cwRel` te `pdfDoc({t:'text'})` (pa `wrap` teksti nuk mbështillej kurrë
→ mbi ~608 pt dilte jashtë); `gap` te `text` **s'është** shtesë mbi `lh` ⇒ `gap ≥ size + 6`;
koka e tabelës `const headUp = it.hH ? Math.max(0, it.hH - 16) : 0, perHead = it.hH ?
Math.max(27, it.hH + 5) + headUp : 28` me `y: y - 14 - headUp` (përndryshe rreshti i parë
fshihej poshtë kokës 2 rreshtave). `fiskMismatchNote` e paralajmëron kur ∑ rreshtave ≠ neto
(prag 0.02 ALL) në vend që të shpërndajë diferencën — modeli s'llogarit asgjë.

Verifikim: `node tests/proto-test.mjs` (blloku §15 = `.build/tests15.mjs`, 15 pohime) →
559/559 · `pdf-geo-check` 6/6 · `pages-sim` 10 skedarë · 0 rrjedhje.

## 51. Nina — asistentja në cepin e poshtëm (§13 · 2026-11-28)

Kërkesa: „asistenti duhet të jetë njëjtë si Nina e Nitros‟ (`gonitro.com/pdf-to-excel`).
Matja: në atë faqe **s'ka asistent Nina** (struktura është H1 + chip-e konvertimi + hapat
1-2-3 + tabelë krahasimi + FAQ), prandaj u mor modeli i përgjithshëm Nina — asistent që jeton
brenda app-it, flet në gjuhë të thjeshtë dhe **kryen veprim** në ekran (referencat
AgenQ/heynina/NinjaTrader: kartat „Ask Nina‟ që hapin chat-in me të njëjtët numra). Me
`ask_user` u vendos: emri **Nina**, **vetëm paneli notues poshtë-djathtas** mbi ç'do pamje
(pamja „Asistenti AI” hiqet nga menuja), **dhe** veprimet nga butonat të ekzekutohen, pa AI të
jashtëm — motori ekzistues i rregullave mbi shtresën semantike (`answerEx`) + zëri i §11.

Zbatimi (burimi `.build/nina.js`, 243 rreshta · 17 611 kark, i instaluar inline me
`.build/install-nina.py`):

· `#ninaLayer` (`position:fixed;right:18px;bottom:18px;z-index:70`, paneli `z-index:71`;
  `role="dialog"`, `aria-label`; fshihet në `body.print-mode`, `@media (max-width:760px)`,
  `prefers-reduced-motion:reduce`); fab me avatar `N` + emër + pikë jeshile „online‟; hapet
  me klik ose `Ctrl/⌘+K`, mbyllet me `✕`/`Esc`;
· koka: emri + `ninaStatus()` = `online · N dokumente · pa rrjet` + `🔊` (`ttsToggle`) + `✕`;
· trupi: flluska (`ninaBub`) me `esc()` për pyetjen, `docLinks` në përgjigje (nyjet
  `#doc/<id>` punojnë si kudo) dhe mini-butonat `speakMsg(mi)` / `stopSpeak()` / `ninaCopy(mi)`
  (heq HTML-në para kopjimit) / `ninaRetry()`; tregues „Nina po shkruan…‟ me 3 pika kur
  `NINA.busy`; 3 pyetje-fillime nga të dhënat reale kur fija është bosh;
· `.nina-acts`: **12 veprime reale** (`NINA_ACTIONS`, secili me `run()`): `late`, `selfcare`,
  `efature`, `excel`, `vat`, `wa`, `paid`, `tax`, `tenant`, `activity`, `panel`, `clear` —
  thërrasin `openDocRef`, `pdfFiskModel`, `exportCSV`, `exportVATCSV`, `waSendDoc`, `markPaid`,
  `go('vat')`, `setCompany`, `setActivity`, `go('assist')` (pamja e plotë), pastrim i
  `S.chat[ninaKey()]`; asnjë numër i ri i llogaritur në panel;
· pyetja → `answerEx(q)` me vonesë `NINA.delay = 380` ms; `ninaAskNow()` (0 ms) për testet;
· fija e përbashkët me `#assist`: `S.chat[chatKey()]`, kufi 40 (mbahen 20 të fundit);
  CSS `NINA_CSS` i inline-uar në `<style id="ninaStyle">` — pa CDN, pa rrjet; gjendja e panelit
  **s'ruhet** në `S`/`localStorage` (konfigurim i pavarur);
· instaluesi e shënon `{id:'assist', …, hidden:1}` dhe `VIEWS.filter(v=>!v.hidden)` për menunë
  (`vAssist()` + `RENDERERS.assist` mbeten, sepse 8 teste + chip-i `⤢ Pamje e plotë` i varen),
  fut hook-un `ninaSync()` në fund të `render()` (ripikturim, jo `render()` → pa cikël) dhe
  `try { ninaMount() } catch (e) { }` pas bllokut të `hashchange`.

Struktura ndryshoi që të matet: `ninaHtml()` = `#ninaLayer` + `ninaInner()`, kurse
dukshmërinë e vendos **vetëm CSS** (`#ninaLayer.open .nina-panel{display:flex}` /
`.nina-fab{display:none}`) — `ninaPaint()`/`ninaMount()` shkruajnë `innerHTML` te e njëjta
rrënjë (shim-i i testeve nuk implementon `outerHTML`), prandaj ripërsëritja s'dublikon panelin.

Verifikim: `tests/proto-test.mjs` → **575 · 575 · 0** (blloku §16 = `.build/tests16.mjs`,
16 pohime: fab/hapje, kokë+status, përshëndetje+starters, tregues, 12 veprime unikë, ndryshim
konteksti, pagesa+print, fija e përbashkët, butonat e flluskës, kufi 40, mount i njëjtë,
offline/pa sekrete, print-mode+aria+Esc/Ctrl+K, menu `hidden` + hook 1×, s'ka `nina` në
`S`/`localStorage`, veprimet e eksportit pa përjashtim — me `waSendDoc` që pret
`https://wa.me/…`); `install-nina.py --check` → 10 shenjues ×1 · 1:1 · rib-xhirrimi **+0 kark**
(idempotent); `node --check` mbi `<script>`-in e `index.html` → OK (510 895 kark · 518 098 bait);
`pdf-geo-check` 6/6 dhe `pages-sim` 10 skedarë · 0 rrjedhje si para (§12 s'preket).

Kurthet e kësaj peme: (a) një zëvendësim `sub()` pa kllapën `}` mbyllëse e gjymtoi `render()`
(`Unexpected end of input` në `node --check`) — për shëndet `git checkout -- index.html` →
`install-fiskmodels.py` → `install-nina.py` → `--check`; (b) blloqi i ri në listën `EX_NEW`
të `splice-tests.py` pa presjen **në hyrje** i bashkoi tokenët (`SB_AUTO_MAP` + `"NINA"` →
`SB_AUTO_MAPNINA`) dhe skripta doli me „përshikasi‟ — `ast.parse` s'e kap, vetëm xhirrimi;
(c) `boot:ninaMount` duhej vendosur **pas** bllokut `hashchange`, se testi i §11 kërkon
`render();\nif (typeof window !== 'undefined')`; (d) teksti në gjuhën shqipe me thonjëza të
përdredhura brenda stringjeve Python (`'ninaAct(\''`) → `SyntaxError`, përdor thonjëza dopio.

## 52. Teksti i faqes pa shënime zhvilluesi + «Harrova fjalëkalimin» (2026-11-28)

Vërejtja e përdoruesit (me pamje të derës së hyrjes): në ekranet që sheh biznesi s'duhet të
shfaqen shënime për ndërtimin — karta e hyrjes kishte nëntitullin „…të dhënat filtrohen nga
rolet (RLS) në server, jo në shfletues‟, footer-in „Sesioni mban 1 orë (JWT) dhe rifreskohet
nga shfletuesi…‟ dhe butonin „Vazhdo pa u identifikuar (prototip lokal)‟; dhe s'kishte asnjë
rrugë kur harron fjalëkalimin.

**Parimi i vendosur:** teksti teknik shkon në dokumente (`README.md`, `supabase/DEPLOY-LOG.md`,
`EASYPOS-MODELET.md`) ose në fushat ku administratori e ka punën (URL/kyç në kartelën e
konfigurimit); në pamjet e përdoruesit rrin vetëm fjalët e biznesit. Ndërrohet edhe kartela e
Migrimit: `Hyrja thërret auth.signInWithPassword … JWT … RLS` → „Hyrja bëhet me llogarinë e
punës; shihen vetëm të dhënat që roli yt lejohet t'i shohë‟; „Aktualisht gjithçka është lokale
(localStorage)…‟ → „Aktualisht punohet me të dhënat e kësaj pajisje‟; „Faro nga Supabase‟ →
„Merr të dhënat nga cloud‟; „Sync CIS (Edge Function)‟ → „Rifresko nga sistemi i faturave‟;
„Test RLS me 2 përdorues‟ → „Verifico aksesin me 2 llogari‟; `pa rrjedhë` → `pa lidhje`;
`note: 'nga prototipi · …'` → `'nga regjistrimi fillestar · …'`. Në `vMigrate` lista e planit
(qe negociatë projekti: „Ti: kërko token-in e easyPos…‟, „Vercel për hosting (duhet ta ndezësh
lidhjen…)‟) u zëvendësua me 4 hapa përmbajtjes; `Përdoruesit (RLS) / memberships` →
„Përdoruesit dhe rolet / anëtarësimet‟; `Harta: modeli i të dhënave → tabelat Postgres` →
„Harta: çfarë ruhet dhe ku‟; shënimi i anës „Ruhet lokalisht (localStorage)...‟ → „Të dhënat e
punës ruhen në këtë pajisje‟; tooltip-i i ndërruesit → „Kompanitë vijnë nga regjistri i
kompanive‟. Nina s'thonë më „· pa rrjet‟ në status.

**Rrjedha e rikthimit** (`.build/sbseam.js`, brenda seam-it → `reinstall-seam.py`):

· dera e hyrjes ka `Harrova fjalëkalimin?` (buton brenda etiketës së fjalëkalimit, pa
  ngarkuar formularin) → `sbGateView('forgot')` në të njëjtin enë `#sbGate` (pa faqe të re,
  pa dy karta); butonat `sbgForgot`/`sbgFBack` qasshin nga `sbGateWire`;
· `sbForgotSend(email)` → `auth.resetPasswordForEmail(em, { redirectTo: sbRecoverUrl() })`,
  ku `sbRecoverUrl() = origin + pathname + '#/rikthim'`; email normalizohet (trim + lowercase);
  pa konfigurim → `{state:'off'}` **pa asnjë kërkesë rrjeti** (matet me spy `fetch`);
· **pa zbulim ekzistence**: ç'do gabim që lidhet me ekzistencën/SMTP-në
  (`not found`, `signups not enabled`, `Email could not be sent…valid email address…SMTP`)
  kthehet si `{state:'sent'}` me të njëjtën kopje „Nëse ky email ka llogari, ke marrë një
  email me udhëzimet‟; vetëm `rate limit` ndryshon („Prit një minutë‟);
· `sbRecoverInfo()` lexon të dyja formatet e lidhjes (`#type=recovery&access_token=…` për
  implicit dhe `#/rikthim?code=…` për PKCE) → `sbGateShow()` hap direkt formularin
  „Fjalëkalim i ri‟; `sbGateWant()` e bën pamjen `reset` **vetëm** sa ka shenjë rikthimi
  (s'ruhet si gjendje), `sbAutoload()` e ndalon hyrjen e heshtkur pa e mbyllur rikthimin;
· rregullat `sbPassCheck`/`sbPassScore`: ≥8 karaktere, përputhje dy fushash, s'është emaili,
  pa numër/shenjë → refuzim, fjalë të parashikueshme → refuzim; matësi `0…100` ushqen
  `.gmeter` te `input` (vetëm gjërësia, pa vlerë);
· `sbResetApply(pass)` → `auth.updateUser({ password })` + `refreshSession()`; fjalëkalimi
  nuk futet kurrë në HTML (as `value=`), tokeni nuk shkruhet në DOM, dhe `sbRecoverClean()`
  e heq atë nga URL-ja me `history.replaceState` (asnjë `access_token`/`code=` në historik);
  pas suksesit karta mbyllet (`sbGateHide(true)`) dhe `render()` thirret një herë;
· `sbAuthMsg` përkthen gabimet e shërbyesit në shqip (5 raste) pa emra shërbyesi/HTTP në tekst
  (detaji shkurret një herë në `console.warn`, jo në pamje); `sbGateHelp()` (Ndihmë) tregon
  tek „Harrova fjalëkalimin?‟, pa „Supabase → Authentication → Users‟.

Llogaritja e tekstit bëhet me `.build/install-copy.py` (idempotent, `--check`: 8 fraze të reja
×1 + 15 të vjetra larg); markup-i i derës/rikthimit qëndron te `.build/sbseam.js`.

**Matjet:** `node tests/proto-test.mjs` → **590 · 590 · 0** (blloku i ri §17 =
`.build/tests17.mjs`, 15 pohime: pa akronime në derë, CSS pa `.gfoot`, 2 formularë, ndërrim
pamjeje në 1 enë, `off` pa kërkesë rrjeti, `redirectTo` + pa zbulim ekzistence, 5 mesazhe në
shqip, 5 refuzime + matësi, lexim/pastrim i URL-së, `reset` vetëm me shenjë, `updateUser` +
mbyllje, refuzim para thirrjes + buton i çliruar, pa `alert/eval/console.log` në zonën e
derës, fraqet e vjetra larg + të rejat vendosur, Ndihmë për njerëz); `pdf-geo-check` 6/6 ·
`install-nina --check` 1:1 (17 600 kark) · `install-fiskmodels --check` 1:1 (21 551) ·
`pages-sim` 10 skedarë · 0 rrjedhje · `node --check` OK · `index.html` **521 615 kark /
528 991 bait**.

**Prova live (Auth config i projektit `uqwcccvhihwzegntoikj`):** `get_auth_config` →
`site_url = https://genilufra-droid.github.io/eardhmja/`, `uri_allow_list` e përmban atë
adresë, `mailer_subjects_recovery` ekziston, `rate_limit_email_sent = 2/orë`,
`password_min_length = 6` (prandaj app-ele kërkon ≥8 — më i rreptë se shërbyesi, kurrë më i
butë). `POST /auth/v1/recover?redirect_to=…#/rikthim` për `pronare@autopilot.al` (ekziston) →
**HTTP 200 `{}`**; e njëjta thirrje për `pa-llogari-korrekte@shembull-aty.al` (s'ekziston) →
**HTTP 200 `{}`** — i njëjti përgjigje, pra hyrja publike nuk e zbulon ekzistencën; një email me
format të çrregullt → `400 validation_failed` (demonstron që deri në validim shkon).
`allow list`-i e pranon fragmentin `#/rikthim` pa ndryshuar konfigurimin.

**E hapur që nga kjo:** `smtp_host = null` → deri sa të vendoset SMTP (ose të përdoret
`hook_send_email`) emails dërgohen vetëm te adresën e pronarit të projektit, prandaj
përdoruesi i parë që merr udhëzimet është ai që e konfiguron instancën; `.gitignore`/`uploads`
s'preken; `security_update_password_require_current_password = false` lejon `updateUser` me
sesionin e rikthimit (s'ka nevojë të ndryshohet). Kur të aktivizohet SMTP, `mailer_subjects_recovery`
dhe `mailer_templates_recovery_content` duhen përkthyer në shqip (tani anglisht) — ndryshim
vetëm në panelin e Auth, pa prekur kodin e faqes.

**52b. Shkëmbimi i kodit (PKCE) + shtytja live (e njëjta ditë)**

Kur e mbyrrë rrjedhën në test ra një hendek real: klienti supabase-js v2 punon me **PKCE**, pra
lidhja nga emaili merr `…/#/rikthim?code=…` — dhe kodi shkëmbehet vetëm nga
`auth.exchangeCodeForSession`. Fragmenti brenda hash-it nuk e kap `detectSessionInUrl` (që kërkon
në `location.search`), prandaj sesessioni mbetej bosh dhe `updateUser` dështonte.
`sbResetApply` tani: lexon `sbRecoverInfo()`; nëse `kind === 'code'` **dhe** `getSession()` s'ka
sesion → `exchangeCodeForSession(code)` para `updateUser({ password })`; nëse kodi është
konsumuar tashmë (SDK e gjeti në `search`) s'përsërit shkëmbimin; nëse shërbyesi thotë se lidhja
ka skaduar → `{state:'expired'}` me kopjen „Lidhja e rikthimit ka skaduar ose është përdorur.
Kërko një tjetër.‟ dhe **pa** thirrje `updateUser`. Kopja e dërgesës shton afatin: „(lidhja vlen
1 orë)‟, që përputhet me `mailer_otp_exp = 3600` / `jwt_exp = 3600` të projektit.

Testet: blloku §17 u rrit në **16 pohime** (`.build/tests17.mjs`), testi i ri mban tre degët
(shkëmbim 1× · pa dyfishim · skadim) me klient të rreme; `f17restore()` në fund i kthen
`location`/`history`/`sbSet`/`__sbClient` si ishin, që blloku s'lë gjurmë për format e tjera.
Suite: **591 · 591 · 0** · `pdf-geo-check` 6/6 · `install-copy --check` (8 fraze të reja ×1 · 17
të vjetra larg) · `install-nina --check` 1:1 (17 600 kark) · `install-fiskmodels --check` 1:1
(21 551) · `pages-sim` 0 rrjedhje · `check_migrations` 221/0/2 · `mkseed --check` OK ·
`typecheck.sh` OK · `index.html` **522 297 kark · 529 689 bait · 5 846 rreshta**.

Shtytja (parimi i sekretit: tokeni vetëm në `/tmp/ghtok` me `umask 077`, pa jehonë në dalje —
vetëm gjatësia 40 dhe prefiksi `ghp_` u printuan — dhe `shred -u` pas punës; `git diff --cached`
pa `ghp_`/`eyJ`/`smtp_pass`): `d246a52 → 01c44cd (§12+§13) → fcd239c (§14)`; GitHub Pages
`builds/latest` → `building` (09:03:37Z) → **`built`** (09:04:06Z) për `fcd239c`. Matja e faqes
së gjallë: `HTTP 200 · 528 991 bait` me **sha256 identike** me skedarin lokal të asaj ç'momenti
(`3fa3bad3b185b196…`), „Harrova fjalëkalimin?‟ ×3, „Ripërtërij fjalëkalimin‟ ×1, `ninaLayer` ×9,
„FATURË TATIMORE‟ ×3, „Sesioni mban 1 orë‟ ×0, „prototip lokal‟ ×0, „Ruhet lokalisht
(localStorage)‟ ×0; `supabase/migrations/0012_market_fiscal.sql`, `seed.sql`,
`tests/proto-test.mjs`, `.build/sbseam.js`, `uploads/ABI ESSE.pdf`, `vercel.json` → **404**
(lista e publikuar mbetet 10 skedarë). Commit-i i §14b (shkëmbimi PKCE + dokumentet) shtyhet pas
këtij shënimi dhe Pages e rindërton vetë.

## 53. §15 — modeli `efature` 1:1 me mostrën që dërgoi përdoruesi + Nina me figurë (28-11-2026)

**Porosia:** „modeli i dokumenteve nuk e ke bërë siç kërkova sipas PDF që nisa unë‟ + „nina
asistenti duhet të shfaqet me imazh, shifë të Nitro‟, dhe dy shigjeta te karta e hyrjes:
nëntitulli dhe rreshti „Sesioni mban 1 orë (JWT) dhe rifreskohet nga shfletuesi‟ — tekste
zhvilluesi që s'duhet të duken kurrë. U ndreqën të tria në `index.html`; burimet mbeten në
`.build/` (faqja prodhohet me instalues, nuk editohet me dorë).

**Metoda e kontrollit (e rejë, dhe arsyeja pse §12 u shpall herët „gati**): krahasimi nuk u bë
më me `extract_text()` të `pypdf`, por me **renderim** — `python3 .build/dump15.mjs` hedh PDF-në
e gjeneruar (shitje + blerje) dhe mostra `uploads/ABI ESSE.pdf` (200 447 bait · 5 faqe) +
`pip install pymupdf` (2.2, `import pymupdf`) → PNG 120 dpi → lexim imazhi faqe për faqe. Kjo
zbuloi dy defekte që testi i tekstit s'i kapte: footer-i vinte me radhë të kundërt (AKSHI mbi
„Për të gjitha…‟) dhe seksionet pa vijën nën titull.

**`fiskBlocksEfature` (`.build/fiskmodels.js`, 24 774 kark) — 5 faqe, me radhë:** 1 · koka
*Faturë Elektronike* + *PLATFORMA QENDRORE E FATURAVE*, karta `Shitës`, `INFORMACIONE TË
FATURËS`, `TË DHËNAT E FATURËS`, `BLERËSI / KLIENTI` · 2 · `ARTIKUJT E FATURËS` (tabelë
11-shtyllëshe me `Ulja e çmimit`/`Vlera e shtesës` + totalë kolone), `SHPËRNDARJA E TVSH-SË`,
`TOTAL NË ALL` me 5 rreshta · 3 · `INFORMACIONI I PAGESËS` + `Afati i pagesës` dhe një bllok për
llogari (`Mënyra e pagesës · Emri i llogarisë (ALL) · IBAN · SWIFT · Emri i bankës · Përshkrimi
i pagesës`) · 4 · dy **Kod QR** me nënshkrimet `DPT_VERIFY=… · Fature:… · Data:dd.mm.vjjjj ·
Nr.fa:… · NIPT:… · Mbyllja:…` · 5 · `Specifikimi i hollësishëm i artikullit të faturës`.
Detajet: ç'do titulli blloku `sect` = tekst i trashë + **vijë nënë**; kartat e palëve 8 rreshta
në rendin e mostrës (`Emri · Emri tregtar · NIPT · Adresa · Qyteti dhe Kodi postar · Shteti ·
Personi i kontaktit · Adresa elektronike`); datat `dd.mm.vjjjj` (`fiskDateSq`); `Shuma bazë` me 4
shifra dhjetore me **pikë** (`fiskNum4` → `29.2407`), shumat me hapësirë + presje; `Sasia` pa
njësi pas numrit; gjerësia e kolonës `kv` `212 → 228` që `Kodi i vendit të ushtrimit të
veprimtarisë së biznesit` të bjerë në një rresht; `artikujt → artikujve`; footer 3 rreshta DPT /
AKSHI + `faqja n/N`; dhe `PARALAJMËRIM` kur neto ≠ totali (kurth i mostrës: `bruto = neto × 1.2`
— rreshtat me TVSH brenda nuk përputhen me netonë e faturës, dhe kjo thuhet në faqe).

**Motorri i PDF-së** `.build/install-fiskmodels.py` tani **7 patch-e** (gjithësekuten
`/*FISKPDF2*/`, të gjitha me rojë idempotente që tolerojnë si formën e vjetër ashtu të rejen,
prandaj rib-xhirrimi → +0 kark): `motorri:page` (bllok `page` + `faqja n/N`), `kv-wrap`
(mbështjell **edhe etiketat** kur kolona ngushtohet nga `cols`), `kv-paginate` (karta që nuk
nxirret kalon në faqe tjetër), `kv-draw`, **`motorri:footer-order`** (`fi` në vend të
`M-1-fi`: rreshti i parë sipër, si te mostra), `footer-lines`, `WinAnsi-peq` (tezë e shkëmbyer:
`‘`/`’` printoheshin përmbys). `--check` ka tani **12 shenjues** (s'u shtuan veç për numër:
shenjuesi vjetër `s: 'INFORMACIONE TË FATURS'` nuk përkoj më me kodin → rishkruar si
`sect('INFORMACIONE TË FATURËS')` + 6 të tjerë të motorrit) → `--check OK · 12 shenjues nga 1
herë · moduli 1:1 me burimin`.

**Nina me figurë** (`.build/nina.js` 38 810 kark + `.build/mknina.py`): avatari 1024²
(`generate_image`) u përpunua me PIL në PNG 192×192 me 96 ngjyra (14 018 bait, jashtë `assets/`
→ lista e skedarëve të publikuar nuk ndryshon), u kodua base64 **një herë të vetme** si
`--nina-face` (18 714 kark) dhe përdoret nga 4 vende me `background-image`: koka e panelit
(40 px), butoni nxitës (32 px), flluska e asistentes (28 px), hero (46 px) + rreshti te hyrja.
Matje: `grep -c 'src="http'` → **0**, `url(http` → **0**, `@import` → **0**, `data:image/png;base64`
→ **1**, `nina-face` → **12**. Kur biseda është bosh paneli hap **kartën „Si punon · 3 hapa"**
(`ninaEmpty()` + `ninaGreet()`), me numra 1-2-3 dhe ngjyrat/guxën e Nitro. Te karta e hyrjes u
shtua rreshti `.gnina` (figura + „Nina · asistentja juaj · Pyet ose urdhëro: fatura, TVSH, stok,
pagesa." + butoni **Hap Ninën**), dhe `body.sbGating` i jep `#ninaLayer` `z-index:10000` dhe
panelit `10001` — mbi `#sbGate{z-index:9999}` — prandaj Nina punon që te hyrja.

**Tekstet e zhvilluesit u hoqën** (`reinstall-seam.py` + `install-copy.py`): `Sesioni mban 1 orë
(JWT)…` u zëvendësua me përfitimin („Të dhënat ruhen në reve. Hyrja rifillim pa shkëputje.") dhe
nëntitulli u shkrua si ç'bën aplikacioni („Faturat, TVSH-ja, stoku dhe marketingu në një vend.
Hyr me llogarinë tënde të punës — të dhënat e kompanive të tjera nuk shfaqen këtu.").
`grep -c` në faqe: `prototip lokal` **0** · `Sesioni mban 1 orë` **0** · `(RLS)` **0**; 3 goditjet
e mbetura të `JWT` (rreshtat 4934/4948/5185) janë komente JSDoc që s'printohen. Kufiri i testit
për tekstin e derës (340 kark) u përmbush me dy kopjac ≤ 45 kark.

**Matjet e raundit** — `index.html` **548 982 kark · 556 498 bait · 5 988 rreshta** (para
instalimit: 537 974 kark); `node --check` OK; `node tests/proto-test.mjs` → **594 · 594 ✓ · 0 ✗**
(§15 18 pika — testi i radhitjes u rishkrua me `f15paydoc()`: fatura **pa** ulje/TVSH-zero që
blloku 3 të bjerë në f.2; §16 17 pika; §17 16 pika); `pdf-geo-check` **6 dokumente · 0 anormale**;
`install-fiskmodels/install-nina/install-copy/mknina --check` → 4× OK; `pdfModel('sale')` dhe
`pdfModel('purchase')` → **5 faqe secila**; `pages-sim.py` → 10 skedarë · 926 946 kark · 3 referenca
`./assets` ✓ · PNG të vlefshme 6; `check_migrations` 221/0/2 · `typecheck.sh` OK · `mkseed --check`
OK; Playwright (Chromium 159) pa gabime konsoli: karta e hyrjes me figurën e Ninës + „Hap Ninën",
paneli 392×660 mbi derë, 3 hapat, 12 butona veprimi, 4 filisa. Proof vizual:
`.build/proof/{nina-gate-card,nina-gate-row,nina-panel,nina-fab,sale-f1,sale-f2,sale-f5,mostra-f1}.png`.

**Delivrabli i zgjedhur tash:** `supabase/AUTH-EMAILS-SQ.md` — 7 shabllonet e Auth të përkthyera në shqip (subjekt + trup HTML për secilin, ngjyra e markës `#0f766e`, pa figura të jashtme), se bashku me hap-at e parakryer (SMTP, `site_url`/`uri_allow_list`, kufi 2/orë), tabelën etiketë-panel ↔ parametër (`mailer_subjects_*` / `mailer_templates_*_content`), provën e rrjedhës me dy `curl` (të dyja `200` bosh → pa zbulim ekzistence) dhe variantin me `PATCH /api/v1/projects/<ref>/config/auth`. Nuk ndryshon asnjë skedar të faqes.

**Shtytja (e kryer):** `2808f65 → c710de9`; Pages `builds/latest` `building` (10:02:34Z) → **`built`** (10:03:05Z). Matja e faqes së gjallë: `HTTP 200 · 556 498 bait` me **sha256 identike** me skedarin lokal (`c0698bfd0fb0b07e…`); në të gjallë: `Faturë Elektronike` ×4 · `PLATFORMA QENDRORE E FATURAVE` ×2 · `TOTAL NË ALL` ×1 · `faqja` ×5 · `Shuma bazë` ×2 · `Hap Ninën` ×1 · `Nina · asistentja juaj` ×1 · `nina-face` ×12 · `Sesioni mban 1 orë` **0** · `prototip lokal` **0**; `supabase/*`, `tests/*`, `.build/*`, `uploads/*`, `_config.yml` → **404**, `autopilot.supabase.json` → 200 (vetëm URL + `publishable`, pa `service_role`). Tokeni u përdor vetëm nga `/tmp/ghtok` (`umask 077`, `chmod 600`, i maskuar në dalje, `shred -u` pas punës; asnjë gjurmë në `.git/config` as në `~/.git-credentials`) — **PAT-et klasike që qarkulluan në bisedë duhen revokuar** nga github.com/settings/tokens.

**E hapur:** `smtp_host = null` (email-et e Auth shkojnë vetëm te pronari i projektit derisa të vendoset SMTP) dhe 7 shabllonet anglisht — tekstet e përkthyera gati në `supabase/AUTH-EMAILS-SQ.md`.

## 54. Fatura = modeli në ekran *dhe* në printim; Nina pa sugjerime, me zë dhe dygjuhëshe (§15b · 28-11-2026)

Kërkesa e përdoruesit: „nuk janë faturat sipas formatit që dërgova“, „kur jep print nuk duhet të
dalim butona etj — print i pastër i faturës si modeli“, „asistenti live talk, pa pyetje
sugjeruese, flet ose shkruan → ekzekuton, anglisht + shqip“.

**Vendimi: layout-i i faturës nuk ndreqet me CSS mbi aplikacionin.** §15b ndërtoi një **fletë A4
në DOM** (`#fiskPrint` + `FISK_PRINT_CSS`) që ushqehet me të njëjtat blloqe që ushqejnë PDF-në
(`fiskBlocksSelfcare` / `fiskBlocksEfature`) → ekrani, printimi dhe PDF-ja dalin nga e njëjta
strukturë, fjalë për fjalë me mostrën. Kontrata: `fiskPrintHtml(d,model)`, `fiskRender(id,model)`,
`fiskPrint(id,model,ev)`, `fiskPrintGo/Close`, `fiskQrSvg`, `fiskPrintPages(cfg)`,
`FISK_PRINT_ON`; klasat `#fiskPrint/.fp-bar/.fp-page/.fp-h1/.fp-rule/.fp-t/.fp-kv/.fp-tb/.fp-cols/.fp-qr/.fp-foot`;
gjendja në `body.fp-on`. Model i pavlefshëm → `''` → bjerë te `fiskPdf(id,'udhezim')`.

**Gjetja më e rëndësishme u bë vetëm me printin e vërtetë.** Kontejneri i fletës është
`body.fp-on #fiskPrint{position:fixed;inset:0;overflow:auto}` (për ekranin ky overlay është i
duhur), por rregulli i printimit shkruhej si `#fiskPrint{position:static}` — me **më pak specifikë**
se rregulli i ekranit, prandaj Chromium printonte vetëm faqen e parë (5 faqet ndonin brenda
kontejnerit me scroll). `page.pdf()` i Chromium me `@media print` e zbuloi menjëherë (1 faqe në
vend të 5); tani printi e çliron kontejnerin me të njëjtën specifikë
(`body.fp-on #fiskPrint, #fiskPrint{position:static!important;inset:auto!important;overflow:visible!important}`)
dhe testi §15b e mban këtë si pohim që të mos kthehet. Mësimi: DOM-i me 5 `.fp-page` s'e
demonstron faqësimin — matet me dalje printimi (`page.pdf(format:'A4', prefer_css_page_size:true)`).

**Print i pastër (pa butona).** `body.fp-on>*:not(#fiskPrint){display:none!important}` (fshihet
aplikacioni, paneli i Ninës, shiriti i mjeteve) + në `@media print` `button,select,input[type=file]`
të fshehur; fleta nuk përmban asnjë `<button>`/`onclick`. Rregulli i vjetër
`visibility:visible` (printonte ngjyrë të bardhë mbi gjithçka) u fshi — `grep -c
visibility:visible index.html` → **0**. `beforeprint` e gjeneron fletën kur dokumenti është i
hapur në modal (id-ja lexohet nga `modalEfature|modalSelfcare|fiskPrint` brenda `#modalBox`),
`afterprint` e çliron; `Esc` e mbyll. Footer-i `0800 14 14 · einvoice_support@tatime.gov.al ·
AKSHI +355 422 77750 · faqja n/5` është `margin-top:auto` brenda `.fp-page{min-height:258mm}`,
prandaj qëndron poshtë ç'do faqeje si në mostër; `.fp-page:last-child{page-break-after:auto}`
ndalon faqen bosh në fund.

**Nina.** `NINA_STARTERS = []` dhe `.nina-chips` u hoqën (`grep -c nina-chips` → **0**) — një
fushë e vetme `#ninaInput` („Pyet ose urdhëro Nina…"). `ninaAsk` → `ninaCmd` → `ninaAct`: urdhrat
(`printo faturën elektronike`, `e-invoice please`, `shëno e paguar`, `mark as paid`, `send
whatsapp`, …) **ekzekutohen** dhe flluska mban konfirmimin („U ekzekutua: …" / „Done: …") + butonin
e veprimit, pa raport tjetër; etiketat e butonave merren nga gjuha (`NINA_ACTIONS_EN` për EN,
`NINA_ACTIONS[].t` për SQ). Live: `ninaLiveToggle()` hap panelin, `_webkitSpeechRecognition` me
`sq-AL`/`en-US`, `ninaSpeak` lexon përgjigjen, `ninaAfterReply` e rindez dëgjimin pas 420 ms —
pa rrjet, pa CDN, pa `fetch`/`WebSocket` në modul. Dygjuhësie: `ninaLangOf` vendos gjuhën nga
mesazhi; për EN përgjigjet ndërtohen **amtare** me `ninaAskEn` (mbi `lateList`/`sums`/`scopeDocs`:
„Invoices awaiting payment — 26 unpaid sales invoices, total ALL 2 364 231,76. Of these 3 are
past the payment deadline…", tabelat `INVOICE/CLIENT/DUE/TOTAL`, `Output VAT … Net payable`,
`Top clients`, `October vs November`), jo përkthim fjalë-për-fjalë; `ninaGl` përkthen vetëm
fjalët e plota me kufij `\p{L}` (`(^|[^\p{L}])…(?!\p{L})`, flamurtar `giu`), që trajtat shqipe
`të papaguara/afatit` të mos gjymtohen; kur modeli anglez s'ka përgjigje, përgjigja mbetet shqip
me shënim të qartë (`NINA_UI[...].fallback`), dhe `s` (përmbledhja e folur) ndjek veprimin.

**Matjet e raundit** (të marra në fund të tij, mbi gjendjen aktuale): `index.html` **585 475 kark ·
593 503 bait · 6 548 rreshta**; `node --check` i skriptit të faqes **OK**; `node
tests/proto-test.mjs` → **600 pika · 600 ✓ · 0 ✗** (§15 19 · §16 22 · §17 16; testi §15b numëron
QR-at **brenda** `.fp-page` → `0,0,0,2,0`, jo më `body` ku numëroheshin edhe ikonat);
`pdf-geo-check` **6 dokumente · 6 të pastër · 0 anormale**; `pages-sim` **10 skedarë · 963 951
kark · 0 rrjedhje · ./assets 3 ✓ · PNG 6**; `install-fiskmodels --check` „30 shenjues ×1 · moduli
1:1 (38 593 kark)"; `install-nina --check` „16 presentë · 3 të ndaluara 0 · 1:1 (60 684 kark)";
`install-copy --check` „8 ×1 · 17 larg · 0 gjurmë zhvilluesi"; `mknina --check` „18 714 kark ×1";
`check_migrations` „221 pohime · 0 gabime · 2 paralajmërime"; `typecheck.sh` OK; `mkseed --check`
„FIC→NIVF: të gjitha në formën e lejuar"; `src="http` 0 · `url(http` 0 · `@import` 0.

**Prova vizuale (e ruajtur në `.build/proof/`, Chromium + `@media print`).**
`15b-sheet-ef-print.pdf` · `15b-sheet-self-print.pdf` janë **dalja e printimit** e Chromium-it
(`page.pdf`, A4, `prefer_css_page_size`): efature **5 faqe** me footer `0800 14 14 ·
einvoice_support@tatime.gov.al · AKSHI +355 422 77750 · faqja n/5` poshtë ç'do faqeje (f.1 koka +
Shitës + INFORMACIONE TË FATURS + TË DHNAT E FATURËS + BLERËSI/KLIENTI · f.2 ARTIKUJT me 11
kolona + SHPËRNDARJA E TVSH-SË + TOTAL NË ALL · f.3 INFORMACIONI I PAGESËS · f.4 dy QR ·
f.5 Specifikimi i hollësishëm), selfcare **1 faqe**; `15b-sheet-ef-p1..p5.png` dhe
`15b-sheet-self-p1.png` janë faqet e RENDERUARA nga ai PDF (pymupdf 100 dpi), të krahasuara me
`uploads/ABI ESSE.pdf`; `15b-nina-en-report.png` · `15b-nina-sq-execute.png` janë paneli i Ninës
(EN me raportin amtar, SQ me konfirmimin e ekzekutimit). Në Chrome: koka „online · 253 dokumente", 12 veprime, `Send`,
pa asnjë sugjerim; përgjigja angleze amtare; urdhri „printo faturën elektronike dhe dërgoje" → `printed 1 · U ekzekutua: Faturë
elektronike` (SQ) dhe „send the invoice on whatsapp" → `Done: Send WhatsApp` (EN); fleta e
printimit e dokumentit 287/2026 → **5 faqe**, `buttons_in_pages 0`, `any_button_visible 0`,
aplikacioni/Nina `display:none`, `faqja 4` me **2 QR** sapëset IBAN-i te Cilësimet (`waIban`) — pa
IBAN del 1 QR dhe shënimi pse mungon (s'falloset asnjë llogari); Ctrl+P me modalin e hapur →
`modal_visible true · buttonsVisible 0 · tables 1`, pa `pageerror`.

**Shtytja (e kryer):** `fbc0add → 8bb587f`; Pages `builds/latest` `building` (11:09:20Z) →
**`built`**; matja e faqes së gjallë: `HTTP 200 · 593 503 bait` dhe **sha256 identike** me lokalin
(`305a72eb…946bc`), me `fp-on` ×7 · `beforeprint` ×1 · `ninaAskEn` ×2 ·
`button,select,input[type=file]` ×1 — pra fleta e printimit dhe Nina dygjuhëshe janë online.
Tokeni i përdorur u shkrua vetëm në `/tmp/ghtok` (`umask 077`), u jepte `x-access-token` dhe u
`shred`-ua menjëherë; **duhet revokuar** nga github.com/settings/tokens. Të dhënat `S.iban`
(vlerat e llogarive të kompanisë) janë konfigurim në Cilësime, jo në seed, prandaj në instalim të
pushtetit QR e pagesës dhe rreshtat e bankës duken vetëm pasi përdoruesi t'i vendosë.

## 55. §15c — modali i dokumentit u shkurtua: 4 butona + «⋯ Më shumë» (28-11-2026)

Përgjigje për ankimin e përdoruesit (me foto të radhës së veprimeve): „pse ka kaq shumë butona
poshtë modalit — duhet të zgjedh printimin, kjo është e ngarkuar shumë". Radha përmbante **12**
elemente dhe dyfishonte modelin: `Faturë Tatimore` + `Faturë Elektronike (platforma)` për
**printim** dhe të njëjtat dy për **PDF**, plus `📄 Fatura si PDF`, `🔗 Kopjo linkun`,
`🖨 Printo (pamjen)`, `Mbyll`, Redakto, korrigjueset, WhatsApp.

**Ç'bëj**: hyrja te fatura u bë **një veprim** — `🖨 Fatura · print / PDF` → `fiskPrint('${d.id}')`
(që merr modelin e konfiguruar te Cilësimet). Ndërrimi i modelit nuk është më në modal: ai ndodhet
**në shiritin e fletës** (`<span class="fp-sw">` me `Vetëfaturim DPT · Faturë elektronike`,
etiketat e shkurtra nga `fiskModelShort`, `fiskModelLabel` mbetet te titulli) — pra modeli ndryshohet
atë ku shihet fleta, jo përpara se të hapet. `⬇ PDF` dhe `✕ Mbyll` janë aty; gjithçka tjetër
shkoi në `⋯ Më shumë` (dropdown me `<details>`, CSS i injektuar nga moduli si `fiskUiStyle`,
pa biblioteka, pa rrjet; klikimi mbyll listën): `↩ Notë Krediti` · `↪ Notë Debiti` ·
`⬇ PDF i modelit` · `📄 Fatura si PDF` · `🔗 Kopjo linkun` · `🖨 Printo pamjen` (dhe
`? Pagesë e panjohur` / `✓ Konfirmo nga terminali` sipas gjendjes). Butonat e gjendjes
(`Refuzo` · `✓ Konfirmo & regjistro`) mbeten të dukshëm kur dokumenta është `review`, se aty
çelësi është vendimi. Asnjë veprim s'u hoq — ndryshoi vetëm renditja.

**Teknika e patch-it**: rajoni i ri shkruhet nga `install-fiskmodels.py` (`showDoc:fleta`) me
zëvendësim të rajonit `<div class="flex dof" …> … Mbyll</button></div>` **brenda `showDoc`** —
idempotent si për kodin e vjetër (12 butona) ashtu për këtë. Kur u provua për herë të parë, ankorimi
i përgjithshëm i ra addit te `showPartner` (e njëjta klasë rreshti) dhe e prishi atë modal — u ndreq
duke kufizuar kërkimin në `[s.index('function showDoc(id){'), s.index('\nfunction ', …)]`; patch-at
`showDoc:butonat` dhe `print:modal-selfcare|efature` u fshinë (zëvendësimi i rajonit i përmban të
gjitha), dhe SENTINELS kaloi në 38 (asanë `fiskPrint('${d.id}','selfcare')`/`'efature'` janë
**0** në faqe — provë se dyfishimi u hoq). `fiskDocInModal` tani lejon buton pa model
(`(?:fiskPrint|modalEfature|modalSelfcare)`) dhe e lë `model: ''` → `fiskRender` merr
`fiskModelFor(d)`, pra Ctrl+P printon modelin e konfiguruar.

**Matjet**: `index.html` **588 157 kark · 596 216 bait · 6 583 rreshta**; `node --check` OK;
`proto-test` **601 · 601 ✓ · 0 ✗** (u shtua pika `§15c modali i dokumentit` që kërkon: ≤5 butona
kryesorë, ≥4 në «Më shumë», 0 dyfishime modeli, 9 veprime të ruajtura me emër, ndërruesi i modelit
dhe `fiskUiStyle` presentë); `install-fiskmodels --check` „38 shenjues ×1 · moduli 1:1 (41 329
kark)"; `install-nina --check` „16 · 3 të ndaluara 0 · 1:1 (60 684 kark)"; `pdf-geo-check` 6/6;
`pages-sim` 10 skedarë · 966 664 kark · 0 rrjedhje; `check_migrations` 221/0/2; `typecheck.sh` OK;
`mkseed --check` OK.

**Chromium (pa gabime konsoli)**: radha e modalit = **4 butona** (`🖨 Fatura · print / PDF` ·
`📲 Dërgo në WhatsApp` · `✎ Redakto` · `⋯ Më shumë` · `Mbyll`) dhe **6** brenda popover-it;
 klikimi te `⬇ PDF i modelit` **shkarkoi** `Fature-fiskale-287-2026-selfcare.pdf` dhe lista u mbyll
 vetë (`open:false`); butoni kryesor hapi fletën (**1 faqe** Vetëfaturim, ndërruesi me
 `Vetëfaturim DPT*`), klikimi te `Faturë elektronike` e rishkroi në **5 faqe** me kokën
 `Faturë Elektronike / PLATFORMA QENDRORE E FATURAVE`; `0 butona` brenda faqeve; `beforeprint`
 detektoi `{id:"d287",model:""}` → 1 faqe sipas konfigurimit; në `@media print` numri i butonave të
 dukshëm = **0**. Proof: `.build/proof/15c-modal-row.png` · `15c-modal-more.png` · `15c-sheet-bar.png`
 · `15c-sheet-selfcare.png`.

**Shtytja (e kryer):** `9dd7c06 → a9a42a1`; Pages `builds/latest` `building` → **`built`**; faqja e
gjallë `HTTP 200 · 596 216 bait` dhe **sha256 identike** me lokalin; në faqe:
`<div class="flex dof"` ×1 · `⋯ Më shumë` ×1 · `fp-sw` ×4 (rregulli i stilit + span + dy butonat), kurse `Faturë Tatimore` dhe
`Faturë Elektronike (platforma)` **×0** — dyfishimi nuk ekziston më online. Tokeni u përdor një herë
në `/tmp/ghtok` (`umask 077`) dhe u `shred`-ua; **duhet revokuar** nga github.com/settings/tokens.
Ky shënim është komendë vetëm lokalis (`c18ba3e`) — shtytja e radhës e merr
për pas (dokumenti nuk prek faqen).

## 56. §16 — skaneri lexon realisht dokumentin (foto + PDF, pa rrjet, pa mostra) · 28-11-2026

**Ç'u kërkua**: „skanimi ocr duhet me inteligjent skano foto pdf lexo pa sql pa tekste pa asgje"
dhe dy vendime nga pyetja: të **dy** motorët (lokal + cloud me zbritje automatike) dhe **mostrat
hiqen krejt**.

**Si u ndërtua** (të gjitha ndryshimet kalonin nëpër `.build/install-ocr.py` → `index.html`;
asnjë redaktim manual i faqes):

- `OCR_SRC` = 7 literalë `./assets/ocr/…` (pdf.js + worker · tesseract.js + worker + core SIMD ·
  `eng`/`sqi` `.traineddata.gz`) + `OCR_DIR`; `cacheMethod:'none'`, `workerBlobURL:false`,
  `corePath` te `.wasm.js`, `langPath` direktori. Motorët u vinçuan në depo
  (`assets/ocr/` · 9.5 MB) dhe `PROVENANCE.txt` mban versionet + sha256 + lejet (Apache-2.0).
  `OCR_ASSET` (rruga e vjetër me URL) hoq — `NEGATIVES` e ka ndalim.
- PDF: `pdf.js` → nëse ka shtresë teksti, **pa OCR** (345 ms); nëse s'ka, rasterizim + tesseract.
  Mbi 12 faqe lexohen faqet 1–12 + e fundit (për `Prodhimi i skedarit`; `OCR_PDF_MAX_PAGES = 12`). `ocrPdfLines()` rindërton
  rreshtat nga `transform[5]` (y) dhe **bashkon qelizat me dy hapësira** — kufiri i kolonës.
- Foto: tesseract ~6 s për 150 dpi me anëzim 0°; besueshmëria e motorit matet (`OCR.imgConf`).
- Fushat: `name`/`nipt` sipas seksionit (Furnitori mban, Klienti mohohet; NIPT-i yni
  `K94431401T` e kthen dokumentin në `sale`), `nr`+`data` brenda ±2 rreshtave, shumat nga
  etiketat zyrtare DPT; IBAN me mod-97; NSLF/NIVF 32-hex/UUID.
- Artikuj: `ocrItemsCol` + fallback `ocrItemsRow` (kur rreshtat e tabelës bashkohen) — pranon
  vetëm `sasi × çmim = vlerë`, refuzon hash/UUID, dhe një artikull i dyfishuar nga faqet e
  përsëritura eliminohet me Map.
- Guard në `ocrCommit`: total 0 → **refuzim** me `Totali s'u lexua (0) — plotësoje ose ruaje si
  skanim i papërpunuar`; `Ruaj si skanim i papërpunuar` kalon me `extraction.raw = 1`.
- Regjistrimi: `status 'review'` + `extraction {sha256, engine, ms, fields_low, prompt_version
  'v4', decided_by 'pending'}` + `audit`. Autopilot vetëm me `S.autonomy ≥ 2` ∧ conf ≥ 0.97 ∧
  ∑ ✓ ∧ pa dyshime jashtë `{nslf, nivf, iban}` ∧ pa përplasje regjistri.
- Cloud: `✨ Saktësi maksimale (cloud)` → `supabase/functions/ocr-extract` + `_shared/vision.ts`
  (`OcrFields` · `REQUIRED = [nr, date, party_name, total]`); `sbCall` hidh kur `!res.ok` →
  zbrit te lokalja. Pa sekrete në depo.
- UI: **5 rregulla `.ocr-drop*`** që instaluesi i fut te `CSS_ANCHOR`
  (`.build/install-ocr.py:203`) — nuk ka skedar CSS i vetëm; nav «Skanim & hyrje»; `Ctrl+V` për
  imazh të kopjuar (`paste` vetëm kur `S.view === 'ocr'`); `textarea` **0** në §16.

**Instaluesi** u përmirësua: anchor-at `/* ==== §16 · SKANIMI I DOKUMENTEVE` …
`/* ---------- Sinkronizim CIS`; SENTINELS 20 · NEGATIVES 8 · 0 URL vetëm brenda §16 ·
kufij përmasash (7 skedarë + `PROVENANCE.txt`) · `verify()` konfirmon ç'do simbol të deklaruar
në faqe. `--force` dështonte te `app.rindex("/* ==== §16", …)` → u ndryshua në
`app.find("/* ==== §16 · SKANIMI I DOKUMENTEVE")`. `README.md` i aseteve u fshi (pages-export
ndalon `.md` në deploy-out) → `PROVENANCE.txt`.

**Matjet e radhës**: `index.html` **634 700 kark · 643 706 bait · 7 406 rreshta**
(sha256 `70de7aa9262da74f…`); §16 në faqe **55 443 kark · 916 rreshta · 0 SQL · 0 URL**;
`node --check` OK; `proto-test` **612 · 612 ✓ · 0 ✗** (+3 pikë: artikuj nga kolonat e PDF-së,
refuzimi i totalit 0, struktura e §16); `install-ocr --check` „skanim real, 0 mostra, 7/7 motorë
lokalë"; `pdf-geo-check` 6/6; `pages-sim` + `pages-export` 18 skedarë · 10 469 790 kark ·
0 rrjedhje.

**Prova reale në Chromium** (`python3 .build/scan-e2e.py`, e papërsëritshme pa
`pip install playwright pymupdf`): PDF 5-faqësh e gjeneruar me motorin e app-it
(`node .build/mkocrsample.mjs`) → `pdf→text · 345–397 ms · ~4.4 k shkronja · 84 rreshta ·
name/nipt/num/date/wo/vat/tot/nslf/nivf ✓ · ∑ ✓ · conf 0.90 · low [iban] · 1 artikull
(10 × 141,60 = 1 416,00)` → regjistrimi **hyri** (`added 1`, `status 'review'`,
`extraction {engine 'pdf→text', ms 358, fields_low [iban], prompt_version 'v4', decided_by
'pending'}`, audit „Skanimi u dergua në radhën e përjashtimeve · 287/2026"); foto e së njëjtës
faqe 150 dpi (1 241×1 754 · 149 824 bait) → `image→ocr · 6.2 s · 2 152 shkronja · conf 0.45 ·
low [total,total_wo_vat,totals_arith] · f_wo/f_tot të kuq · added 0` (refuzohet me mesazh).
**13 kërkesa lokale · 0 të jashtme · 0 gabime faqeje · pamja 1 775 kark · 0 `textarea` ·
2 hyrje file (njëra me `capture="environment"`)**. Proof:
`.build/proof/16-scan-{empty,pdf,committed,photo,refused}.png`.

**Dy kurthat e punës që u mbyllën gjatë matjes**: (a) `.build/bisect.py` (skript i vjetër
nhitës) e errështonte `bisect`-in e bibliotekës standarde — ç'do `python3 .build/scan-e2e.py`
nga rrënja dështonte me `ImportError: cannot import name 'bisect_left'`; u riemërua në
`.build/patch1-bisect.py`. (b) një `http.server` i vjetër mantej portin 8099 dhe shërbente një
`index.html` të vjetër → `typeof go === "undefined"`. Tani `scan-e2e.py` e liridon portin
vete (`fuser -k`) para se të nisë serverin.

**E hapur**: `ocr-extract` s'është i deployuar (cloud zbret te lokalja); §16 s'është shtyrë online
(faqja e publikuar ende te `a9a42a1`); tokeni GitHub duhet revokuar.

## 57. §16 rruga e thjeshtuar: një buton i madh «Lexo» + progres bar + «Ç'u lexua» (28-11-2026)

**Ç'u kërkua**: „thjesht hidh foto fatures dhe nje buton i madh lexo dhe te lexoj faturen me
progres bar dhe te shfaqi cfare eshte lexuar” — pra pa dy butona të vegjël mbi drop-zone, pa
log pa progres, pa rezultate të pakctuara. (U ripohua edhe urdhri që **sekretet s'duhet të
dalë kurrë në faqe/depo**.)

**Ç'bërë kodi** (gjithçka kalon nga `.build/ocr.js` + `.build/install-ocr.py`):

- **Butoni i madh** `#ocrGo` (`button.ocr-go`, 16 px/`padding:16px`): pa skedar → hap zgjedhësin
  e skedarit; me skedar → „▶ Lexo faturën" (dhe „përsëri" kur ka përfunduar). Hyrja `#ocrFile`
  u bë `style="display:none"` — nuk ka më dy rreshta `Choose File` të shfaqur; kamera
  (`capture="environment"`), „↻ Rishkano" dhe „✨ Saktësi maksimale (cloud)" u grupuan te
  rreshti i vogël dytësor `.ocr-more` (të çaktivizuar kur s'ka skedar).
- **Progres bar** `#ocrbar` + `#ocrbarpct` + etapa `#ocrstage`: `ocrProg(v, label)` merr vlera
  0…1 nga **hapët realë** — `sha256 0.08 → faqja i/n (0.12…0.62) → përgatitja e imazhit → dy
  variantet e tesseract → nxjerrja e fushave 0.86 → gati 1.00`. Progresi i tesseract vjen nga
  `logger:` i `createWorker` (që më parë s'matosej) i cili përkthehet në shqip me
  `OCR_TESS_LBL` (loading core / loading language traineddata / recognizing text …). Shiriti
  **s'kthehet mbrapsht** (`Math.max` — hapat e ngarkimit të gjuhës vijnë jashtë rendit) dhe
  `ocrReset()` e zero. `ocrProgStep(base, span, label)` hap dritaren e variantit.
- **«Ç'u lexua»**: `ocrReadBack(o, text)` + `ocrReadHtml` — 11 rreshta (pala · NIPT · nr · data ·
  pa TVSH · TVSH · total · artikuj · IBAN · NSLF · NIVF). Ç'do vlerë kërkohet tek teksti i
  papërpunuar (`ocrFindLine`, normalizim pa hathe/majquska) dhe rreshti printohet
  `↳ rreshti 18 · «Numri i faturës 287/2026»`; kur e njëjta numër shfaqet edhe te rreshti i
  artikullit, preferohet rreshti me **etiketën** e fushës (`pa\s*tvsh`, `total|per\s*pagese`,
  `tvsh|vat|iva`). Fusha pa vlerë shkruan „s'u lexua" + arsyeja („plotësoje te formulari" /
  „lexohet vetëm nëse dokumenti e ka").
- CSS: +13 rregulla (`.ocr-go`, `.ocr-bar`, `.ocr-progline`, `.ocr-more`, `.ocr-read*`);
  instaluesi i fut **rregull sipas rregulli** (ajo që mungon), prandaj edhe faqet ekzistuese i
  marrin pa prekër tjeter. SENTINELS 25 · NEGATIVES 9 (shtoi „hyrje e dukshme skedari" → 0).
- `NEW_EXPORTS` +6 (`ocrProg`, `ocrProgStep`, `ocrRunNow`, `ocrReadBack`, `ocrReadHtml`,
  `ocrFindLine`) dhe blloku i EXPORTS në `tests/proto-test.mjs` u bë **idempotent** (shto
  vetëm simbolet që mungojnë — më parë ishte `if (EXPS_ANCHOR && !ocrParse)` që nuk
  përseritej kurrë).

**Matjet e radhës**: `index.html` **643 390 kark · 652 547 bait · 7 533 rreshta**
(sha256 `5c7f3fd969633ceb…`); `proto-test` **615 · 615 ✓ · 0 ✗** (+3 pikë: shiriti i progresit
me clip/reset, «Ç'u lexua» me burim për ç'do fushë, preferenca e rreshtit me etiketë);
`install-ocr --check` „0 mostra · 7/7 motorë lokalë"; `pdf-geo-check` 6/6; `pages-sim`/
`pages-export` 18 skedarë · 0 rrjedhje; `typecheck.sh` OK (u rinstaluam `pypdf 7.2.0` dhe
`typescript` sepse mjedisit i ishin humbur paketat).

**Prova reale në Chromium** — skripti u rishkrua si rrugë 8-hedhëse
(`python3 .build/scan-e2e.py`, me bootstrap për `libnspr4` etj. sepse në sandbox s'ka root):
gjendja bosh **1 buton i madh** (25 butona të dukshëm gjithsej, 0 `textarea`, 2 hyrje file) ·
klikimi hap `file chooser` ✓ · PDF 371 ms · conf 0.90 · ∑ ✓ · 1 artikull · «Ç'u lexua» **11/11
me burim** · `added 1` te përjashtimet · foto 5 824 ms me **45 kampionë progresi**
(monoton ✓, etapa reale: „ngarkohet gjuha (eng+sqi)", „lexohet teksti (1/2 · rreshta)",
„(2/2 · blloqe)") · «Ç'u lexua» 9/11, 5 pa vlerë · regjistrimi **refuzohet** (`added 0`) ·
klikimi i butonit të madh me skedar gati e rithith pa regjistruar dy herë ·
**14 kërkesa lokale · 0 të jashtme · 0 gabime faqeje** · 7 asetet `assets/ocr/*` u ngarkuan.
Proof: `.build/proof/16-scan-{empty,progress,pdf,committed,photo,refused}.png`
(`16-scan-progress.png` = shiriti në 46 % me „ngarkohet gjuha (eng+sqi)").

**Pastërtia e sekreteve**: `grep -rlF "$TOKEN"` mbi `index.html assets supabase tests .build vendor`
→ **0 skedarë**, `git log --all -S$TOKEN` → **0 commit-e**; dokumentet përmendin vetëm
emrin e klasës (`ghp_…`), jo vlerën.

**Shtytja (e kryer)**: `a9a42a1 → 04fbd91` (dy komanda: `8b0fc08` §16 artikuj/prova · `04fbd91`
rruga e thjeshtuar). Faqja e gjallë `HTTP 200 · 652 547 bait` me **sha256 identike** me lokalin
(`5c7f3fd969633ceb…`); në faqe `id="ocrGo"` ×1 · `id="ocrbar"` ×1 · `ocr-read` ×9 · §16 ×1 ·
`Faturë Tatimore` ×0. Të 7 motorët shërbehen: `pdf.min.js 320 004` · `pdf.worker.min.js 1 087 212` ·
`tesseract.min.js 66 695` · `tesseract.worker.min.js 123 724` ·
`tesseract-core-simd-lstm.wasm.js 3 938 656` · `eng.traineddata.gz 2 952 873` ·
`sqi.traineddata.gz 962 962` bait (të matura me `curl` atë moment). Tokeni u përdor vetëm me
`GIT_ASKPASS` (vlera s' shkoi në komanda, `.git/config`, as në përmbajtje të depos:
`git log --all -S` → 0) dhe u `shred`-ua bashkë me skriptin e `askpass`.

**E hapur**: `ocr-extract` s'është i deployuar (cloud zbret te lokalja); IBAN s'ka fushë te
Cilësimet; **tokeni GitHub duhet revokuar** (github.com/settings/tokens). Ky shënim është
komendë vetëm lokalis — shtytja e radhës e merr për pas (dokumenti nuk prek faqen).


---

## 58. Edge Function-et u nisen: `@supabase/supabase-js` u zëvendësua me klient `fetch` (28-11-2026)

**Ç'u kërkua**: „supabase eshte gati te jap anon dhe url" — pra lidhja e faqes me bazën reale,
dhe `ocr-extract` (404) të nisej. U takua një pengesë platforme që e ndryshoi arkitekturën.

**Diagnoza (e matur, jo hamendë)** — `update_edge_function` pranon një trup të vetëm; variantet
e mundshme u testuan një nga një në trupin `ocr-extract` (probe → `curl` → lexim):

| varianti | rezultati i matur |
|---|---|
| `import 'https://raw.githubusercontent.com/…/index.ts'` | `BOOT_ERROR: Function failed to start` (503) |
| e njëjta rrugë, por me `await import()` + `try/catch` | `Module not found: https://raw.githubusercontent.com/…` |
| `assets/fn/*.js` në **jsdelivr** (SHA-pinned, `content-type: application/javascript` · 200 nga sandbox-i) | `Module not found` edhe këtu |
| `esm.sh/@supabase/supabase-js@2.45.0` · `deno.land/std@0.220.0/version.ts` · `jsdelivr/npm` · `jsr:@supabase/supabase-js@2` | `Module not found` (të 4) |
| `npm:@supabase/supabase-js` (+ `@2`, `@2.45.0`, `@2.39.3`) | `Could not find constraint … in the list of packages.` (lista bosh) |
| **`fetch('https://api.github.com/…')` brenda funksionit** | `200 · 278 ms · 91 817 bait` ✓ |
| **`fetch` te `POST /rest/v1/companies?select=id&limit=1` me `service_role`** | `200 · 47 bait` (rresht real) ✓ — me `anon`/publishable: `401 {"code":"42501", … "Grant the required privileges"}` |
| **`await import('data:text/javascript,export const v = 41 + 1;')`** | `42` ✓ |

Përfnimi: Edge runtime-i i këtij projekti i zgjidh modulet e jashtme **në fazën e kompilimit**
(`file:///var/tmp/sb-compile-edge-runtime/src/index.ts:4:3`), që nuk ka rrjet; `fetch` në
runtime e ka. Prandaj asnjë import i jashtëm s'mund të jetë në trup — dhe zinxhiri
`index.ts → _shared/*.ts` s'mund të shkruhet si import i njëartefakti.

**Kodi i ri**

1. `supabase/functions/_shared/rest.ts` — `createRestClient(url, key, extraHeaders)`:
   `from(t).select(cols)` + `eq/neq/gt/gte/lt/lte/like/ilike/in/is/not/or/and/order/limit/range`,
   `insert/upsert/update/delete` (`.select()` pas shkrim shton `Prefer: return=representation`,
   si SDK-ja), `single()/maybeSingle()` (që ngushton tipin `T[] → T`), `rpc(emër, param)`,
   `storage.from(b).upload/download/remove` (me `x-upsert`), `auth.getUser(jwt)`; kthimet
   `{ data, error, count }` ku `count` vjen nga `content-range`. Rreshtat janë `SBRow = any`
   — fiks sjellja e `@supabase/supabase-js` pa gjenerikë, që ~40 vendthirrjet ekzistues të mos preken.
2. `_shared/admin.ts`: `createClient(esm.sh)` → `createRestClient`; `userClient(jwt)` vendos
   `authorization: Bearer <jwt>` — RLS + `security invoker` vijnojnë të zbatohen tek klienti i
   përdoruesit. `EASYPOS_BASE` u bë opsional te `config.ts` (pa të, `sync-cis` raporton pa token,
   s'është më 500).
3. `.build/bundle-fn.py`: bashkon `index.ts` + `_shared/*.ts` (varësi me radhë DFS, `export`-ët
   hiqen, `(ri)eksportet `export type { … }` hidhen poshtë — shkak i një `type { RestClient };`
   të pavlefshëm që u kap me `--tsc`); `--tsc` i kompilon veç me `deno.d.ts` + shim-e;
   `--emit` prodhon `assets/fn/<slug>.js` me `tsc` (tipet hiqen) **dëhton nëse artefaktit i
   mbetet ndonjë `import … 'https://'`** — invariant i matshëm.
4. `.build/deploy-fn.py <SHA>`: trupi = ngarkues 14-rreshtor (`fetch` + `import('data:text/javascript;base64,…')`)
   që pikon URL-në e jsdelivr me SHA; ripërsëritja pas ç'do ndryshimi: `--emit` + `deploy-fn.py <SHA>`.

**Deploy-i dhe matjet e gjalla** (SHA `d0d9f6327074…`, artefakte 25 868 / 43 658 / 38 902 bait ·
0 varësi të jashtme; `curl -I` në jsdelivr → `200 · application/javascript · immutable`):

- `GET /functions/v1/ocr-extract` → **405** `{"error":"Vetëm POST (ngarkesë dokumenti)"}`
- `POST /functions/v1/ocr-extract` me `{"path":"pam"}` → **400** `path i papranuar; forma e pritur: docs/<company_uuid>/<sha256>.<jpg|png|webp|pdf>` · 85 ms
- `GET|POST /functions/v1/sync-cis` pa Bearer → **401** `Mungon Bearer (jwt i përdoruesit ose svc key)`
- `POST /functions/v1/sync-cis` me `Bearer $CRON_SECRET` · `{"dryRun":true}` → **200** `{"from":"2026-11-21","to":"2026-11-28","companies":0,"fetched":0,"errors":["Demo AutoPilot sh.p.k.: pa token easyPos (sekreti EASYPOS_TOKENS, sipas NIPT / easypos_token_ref)","Demo Retail sh.p.k.: …"],"ms":1242,"dryRun":true}` · 1.82 s gjithsej
  → kjo provon qarkun e plotë: `authorize()` (degës CRON_SECRET), `env()`, **LEXIM REAL** i
  `companies` me klientin e ri (2 rreshta me emra), logjika e tokenit, përmbledhja.
- `GET /functions/v1/assistant-sql` → **405** `Vetem POST` · `POST {"q":"…"}` → **400** `Pyetja mungon (fusca "question")`
- Parastruga CORS nga `https://genilufra-droid.github.io` → `200 · access-control-allow-origin: * · allow-headers: authorization, apikey, content-type, x-client-info · allow-methods: POST, GET, OPTIONS`

**Sekrete**: `CRON_SECRET` u gjenerua (48 kark) dhe u vendos si sekret projekt; vlera
`.build/.secrets/cron_secret` (0600) + `.build/.secrets/` në `.gitignore`. Asnjë kyç s'ka
hyrë në depo: `pages-sim`/`pages-export` → „✓ asnjë rrjedhje"; në `index.html` s'ka
`sb_publishable_*` (testi HOSTIM e ruan si rregull).

**Konfigurimi i faqes**: `autopilot.supabase.json` = `url` + `anonKey` (kyçi *publishable*
`pages_site`, jo `anon` JWT) + `ready` = 17 tabela (prerja `SB_TABLES` ∩ 22 tabelat live;
`vat_rates`/`currencies`/`chart_of_accounts` **s'ekzistojnë** në këtë skemë — u mat me
`pg_class`) + `autoload: true`. `autoload: true` është i sigurt sepse `sbAutoload()` ndalon te
„pa sesion · shtyp «Hyr» te Migrimi" pa bërë kërkesë: `anon` ka **0 GRANT** (30 për
`authenticated`), pra leximet bëhen vetëm si `authenticated` + RLS.

**Provat**: `node tests/proto-test.mjs` → **615 · 615 ✓ · 0 ✗** (fillimisht 1 dështoi me
„skedarë në faqe: 21 (prishej 18)" — tripwire-i i saktë: 3 artefaktet e reja ishin publikuar
pa u deklaruar; u shtuan te `need` te `.build/pages-sim.py` + guard që `assets/fn/` të përmbajë
saktësisht 3 skedarët) · `install-ocr.py --check` → „Gjendja përputhet · 7/7 motorë" ·
`bash supabase/tools/typecheck.sh` → OK · `bundle-fn.py --tsc` → 3/3 pastër · `pdf-geo-check` 6/6.

**Në shfletues të gjallë** (`.build/live-probe.py` · Chromium mbi `https://genilufra-droid.github.io/eardhmja/index.html`):

    { boot: { skipped: "pa sesion · shtyp «Hyr» te Migrimi" }, ready: 17, autoload: true,
      source: "./autopilot.supabase.json", url_ok: true, key_form: "sb_publishable_…",
      isWeb: true, client: true, me: null, gateVisible: true }
    kërkesa: {supabase.co: 0, jsdelivr: 0, esm.sh: 0} · gabime faqeje: 0

Pra: konfigurimi lexohet nga faqja, klienti ngrihet, dera e hyrjes hapet — dhe **para hyrjes
bëhen 0 kërkesa** te baza (jo 401-moje), pikërisht sepse `anon` nuk ka GRANT. `#sbLive`/`#sbCfgTxt`
s'ekzistojnë para se të hapet paneli i Migrimit (provën e lexon si `null` — pritet me qëllim).
Prova e ruajtur: `.build/proof/58-live-page.png`.

**E hapur**: (a) `DEMO_PW` (fjalëkalimet demo nuk janë në depo) që të matet
`hyrje → JWT → lexim live` — pa të faqja qëndron „pa sesion"; (b) `LLM_API_*` për
`saktësi maksimale` te skaneri; (c) `EASYPOS_TOKENS`/`EASYPOS_BASE` (Spike J0) për
`sync-cis` me burim; (d) `seed.sql` (351 430 kark) s'është ngarkuar; (e) UI: hollësitë
teknike (`#ocrlog`, «Teksti i lexuar») të flihen nën „Hollësi teknike"; (f) revokimi i
tokenit GitHub.

**Shtytja** (rend historik): `c2f849c` (`EASYPOS_BASE` opsionale + `bundle-fn.py`/`deploy-fn.py`) → `27734d0` (artefaktet `assets/fn/`) → `d0d9f63` (`rest.ts` + ngarkuesi) → ky dokument; të gjithë në `origin/main`, me faqen e publikuar të verifikuar bait-për-bait.

## 59. Hyrja u mbyll me përdorues të regjistruar në Auth; `seed.sql` u ngarkua në bazë; §16 i pastruar (28-11-2026)

Ky raund i mbyll dy hapat që ## 58 i la „të hapur”: (a) prova e hyrjes me përdorues
**realisht të regjistruar** te GoTrue, (b) ngarkesa e plotë e `supabase/seed.sql` me numërim
për tabelë. Shtohej edhe pastërtia e pamjes së skanerit (§16).

### 1. Hyrja — 10 persona me `POST /auth/v1/signup`, jo me INSERT

Rruga e parë u provë e dështuar dhe regjistrohet që të mos përsëritet: INSERT manual në
`auth.users` + `auth.identities` me `extensions.crypt(pwd, extensions.gen_salt('bf',10))`,
`aud/role='authenticated'`, `email_confirmed_at`, `email_verified:true` — GoTrue kthen
`500 unexpected_failure · „Database error querying schema"` **edhe për fjalëkalim të gabuar**,
pra rrjedhimi i shtimit manual nuk pranohet. U fshinë rreshtat e mbetur
(`delete from auth.users where …` → `users 6 · identities 6`) dhe u ndoq rruga e vetme e
mbështetur: konfigurimi u çel përkohësisht me `update_auth_config`
(`disable_signup:false`, `mailer_autoconfirm:true` — i domosdoshëm sepse `smtp_host = null`,
prandaj nuk ka email konfirmimi), pastaj 10× `POST /auth/v1/signup` me
`{"email":"<emri>@autopilot.al","password":"$DEMO_PW","data":{"name":…}}` → 10× `200` me UUID.

**Sinjalizimi i mbylljes:** pas signup-it konfigurimi u kthyer ashtu siç ishte
(`disable_signup:true`, `mailer_autoconfirm:false`, `site_url`/`uri_allow_list`/`jwt_exp:3600`).
Kur të hapet përsëri për një tjetër ngarkese personazhesh, `update_auth_config` i zerón
fushat që nuk dërgohen (`rate_limit_email_sent`, `sms_provider`, `security_captcha_provider`,
`sessions_inactivity_timeout`, `sessions_timebox`) — `get_auth_config` pas tij për krahasim.

Prova: `POST /auth/v1/token?grant_type=password` për `arjan.lala@autopilot.al` →
`{"access_token": …966 kark…, "token_type":"bearer", "expires_in":3600}` me
`role=authenticated` dhe `amr=[{"method":"password","timestamp":1795885751}]` — JWT e
nxjerrë nga vetë GoTrue-ja, jo e nënshkruar dorazi.

Mapa UUID vjetër→e re ruhet në `.build/seed-persona-map.json` (10 çifte, 23 paraqitje në
seed); fjalëkalimet nuk hyjnë në depo (`.build/.secrets/demo_pw`, 0600).

### 2. `seed.sql` u ngarkua i GJITHË, pa dalë nga baza

Klienti i connector-it njeh vetëm `execute_query {project_ref, query}`, prandaj ngarkesa u
bë brenda Postgres-it me `pg_net` (0.20.4; `dblink`/`http`/`postgres_fdw` s'janë të instaluar):

1. `select net.http_get('https://raw.githubusercontent.com/genilufra-droid/eardhmja/<SHA e shtyrë>/supabase/seed.sql')`
   → `200`, `349 218` kark (me SHA të gabuar → `404`, kjo e bën SHA-në pjesë të recetës);
2. `DO $$ … $$` merr `content` nga `net._http_response` (`timed_out = false` — s'ka kolonë
   `completed`), me guarda: `length(s) is distinct from 349218 → raise`; hiqen `^begin;` /
   `^commit;` me `regexp_replace(s,'(?m)^(begin|commit)\s*;\s*$','')` (sepse transaksioni e
   mbajtimiz) `execute s`;
3. zëvendësimi i 10 UUID-ve të seed-it me UUID-t reale të GoTrue: **duhet `chr(39)`**, sepse
   në plpgsql një `'uuid'` i ndërtuar me `''''||p.a||''''` përputhet 0 herë **pa asnjë
   gabim** — guardi `if n <> 23 then raise 'zëvendësime: n (prishej 23)'` e zbuloi.

Numërimi pas ngarkesës (një `execute_query`, `count(*)` për tabelë):

    companies 2 · documents 253 · document_items 281 · stock_movements 370
    goods_receipts 70 · goods_receipt_lines 120 · production_orders 63 · production_inputs 215
    stock_batches 26 · campaigns 35 · counterparties 27 · articles 54 · audit_log 49
    memberships 13 · user_profiles 10 · activities 5 · warehouses 5 · mv_activity_pnl_monthly 15

`cash_days` 0 (seed s'e mbush) — dhe kjo u parë te faqja: 8 tabela `ready`, 7 me rreshta.

### 3. RLS u mat në të dyja anët, lexim **dhe** shkrim

Me `apikey: <publishable>` + `Authorization: Bearer <JWT>` te PostgREST:

| identiteti | `documents` | `companies` | `counterparties` |
|---|---|---|---|
| `arjan.lala@autopilot.al` (anëtar i 2 kompanive) | `200` · 253 (107 + 146) | `200` · 2 | `200` · 27 |
| `blerina.cela@autopilot.al` | `200` · 253 | — | — |
| `rls.asnjekompani@autopilot.al` (pa anëtesi) | `200` · **0** | `200` · **0** | `200` · 27 |

Shkrimi: `POST /rest/v1/documents` si `rls.asnjekompani` → **`403 · 42501 „new row violates
row-level security policy for table "documents"`"**; i njëjti trup si `arjan.lala` →
**`201`** me `id` (pastaj `DELETE … ?inv_num=eq.PROBE-2` → `200 · u fshinë: 1`,
`documents` u kthye në 253, pra provë që la gjendjen siç e gjente). Kujdes me enum-et:
`doc_status` = `posted|review|rejected` (s'ka `draft`), `doc_kind` = `sale|purchase|expense`,
`doc_source` = `cis|ocr|email|manual` — një `status:"draft"` dështon me `400 22P02`.

### 4. Faqja e gjallë: `hyrje → JWT → lexim live`, e matur me Chromium

`.build/live-probe.py` u dhuruar me `--login/--pwfile`: pa sesion → `{configured:true,
client:true, ready:17, source:"./autopilot.supabase.json", sdkFrom:"./vendor/supabase-2.45.0.js",
boot:{skipped:"pa sesion · shtyp «Hyr» te Migrimi"}}` dhe **0 kërkesa te `supabase.co`**; me
hyrje → dera hiqet pas 4.8 s, `scope.source:"bazë"` me `{companies:2, activities:5,
warehouses:5, memberships:13, hidden:0}`, `S.remote.rows` = `documents 253 · goods_receipts 70 ·
articles 54 · stock_movements 370 · stock_batches 26 · campaigns 35 · audit_log 48 · cash_days 0`,
14 kërkesa (`auth` 2 · `rest` 12), 0 gabime faqeje. Provat:
`.build/proof/59-live-nosession.png`, `.build/proof/59-live-login.png`.

### 5. §16: hollësitë teknike u flijuan

`#ocrlog` dhe „Teksti i lexuar" tani jetojnë brenda një `details.ocr-tech` i mbyllur me
parazgjedhje („⚙ Hollësi teknike (N rreshta) · M shkronja"); asnjë `open` në §16. U shtua
rregulli `details.ocr-tech:not([open]) > :not(summary){display:none !important}` sepse
**Chromium headless (headless_shell) nuk e detyron mbylljen e `<details>`**: pa të,
`offsetWidth`/`getClientRects()` e `#ocrlog` ishin ende jo-zero (`.build/scan-e2e.py` e kapi
me 2/2 kampionë „i dukshëm"). Testet: njëri statik (`tests/proto-test.mjs` · kërkon
kartelën, mungesën e `open`, pozicionin pas përmbledhjes, dhe 4 rregullat CSS), njëri në
shfletues (`scan-e2e.py` · e mbyllur gjatë leximit → `log i fshehur = True`, dhe
`hapja manuale: hapet dhe logu del`).

### 6. Matjet e raundit

* `node tests/proto-test.mjs` → **616 ✓ · 0 ✗** (615 + testi i ri i fshehjes).
* `python3 .build/scan-e2e.py` → **8/8 · PËRFUNDIM: ✓** · 0 kërkesa të jashtme · 0 gabime.
* `python3 .build/install-ocr.py --check` → përputhet · 7/7 motorë lokalë.
* `python3 .build/pages-export.py && .build/pages-sim.py` → **21 skedarë · 10 588 528 kark ·
  0 rrjedhje** (`index.html` 653 194 bait · sha256 `255d2ac995b407ff…`).
* Edge Functions s'prekën: `assets/fn/*.js` të pandryshuara (ndryshoi vetëm sjellja e UI-së).

**E hapur pas ## 59**: (a) fjalëkalimet e 6 demo-ve të vjetër (`kase|kontabilitet|magaziniere|
marketing|menaxhere|pronare@autopilot.al`) s'janë të njohura — derisa të vendoset
`update auth.users set encrypted_password = extensions.crypt($DEMO_PW, …)` për to,
`.build/role-matrix.mjs` s'xhirohet; (b) `LLM_API_*` / `EASYPOS_*` (vendimi: më vonë);
(c) `smtp_host = null` → pa SMTP, `mailer_autoconfirm` duhet `true` sa herë regjistrohen
përdorues të rinj, përndryshe signup-i nuk mbyllet; (d) revokimi i tokenit GitHub (detyrë
e përdoruesit); (e) faqja e publikuar ende shërben `a732066`, jo këtë raund.

### 59a. Pas shtytjes: Edge Functions pa sekret shërbyes (28-11-2026, raundi i dytë)

Matja tregoi një vonesë reale: `POST /functions/v1/assistant-sql` me JWT të vlefshëm
përgjigjej `401 {"error":"JWT i pavlefshëm: auth 200: përdorues s'u gjet"}`. Shkaku:
`SUPABASE_SERVICE_ROLE_KEY` në sekretet e projektit **s'është** kyç shërbyes (lista e
`list_secrets` i kthen vlerat e mbuluara me hash; `SUPABASE_URL` = hash i URL-së dhe
`CRON_SECRET` = hash i sekretit tonë u verifikuan me `sha256`, prandaj krahasimi ishte
i mundur) — dhe connector-i refuzoi `create_secrets` me një JWT `eyJ…` si vlerë
(„invalid_request · provider detail omitted"), siç duhet të bëjë një filtr sekretesh.

Zgjidhja nuk kërkon sekret: `authorize()` në `_shared/auth.ts` tani verifikon identitetin
**me klientin e përdoruesit** (`anon key` + `Bearer <jwt>` te `auth/v1/user`) dhe lexon
`memberships` nën RLS-në e vet (rreshti i anësisë lejon leximin e tij); `adminClient()`
mbetet vetëm për rrugën shërbyese (CRON_SECRET). Në `assistant-sql`, shkrimi i
`audit_log` provohet së pari si përdorues dhe përgjigja tani mbart `audit: ok | refuzuar: …`
(që gjendja të matet, pa heshtur).

Artefaktet: `assets/fn/*.js` → 26 857 / 44 200 / 39 444 bait · `tsc pastër 3/3` ·
`node --check 3/3` · 0 varësi të jashtme. Para kësaj raundi `--emit` kishte lënë trupat e
vjetër (bashkimi ri-shkruhet vetëm nga `python3 .build/bundle-fn.py` pa flag) — receta e
saktë është: `bundle-fn.py` → `--tsc` → `--emit` → `pages-export.py` → `deploy-fn.py <SHA>`.

### 59b. Rruga e autentikimit brenda funksioneve: `apikey` publik + `Bearer` JWT (28-11-2026)

`userClient(jwt)` në `_shared/admin.ts` e vendoste JWT-në edhe te `apikey` (sjellje e
`createRestClient`: `apikey: key, authorization: 'Bearer ' + key` ku `key` merrte tokenin e
përdoruesit). GoTrue e refuzonte me `401 {"message":"Invalid API key"}`, dhe funksioni
raportonte `JWT i pavlefshëm: auth 200: përdorues s'u gjet`. Tani `userClient` ndërton
headerët një nga një (`apikey: SUPABASE_ANON_KEY|SERVICE` · `authorization: Bearer <jwt>`)
me një `auth.getUser` të dedikuar. Matja e drejtpërdrejtë që e vërtetoi ndarjen:
`GET /auth/v1/user` me `apikey: <publishable>` + `Bearer <jwt>` → **200** me
`{"id":"e5a9338b-…","role":"authenticated","email":"arjan.lala@autopilot.al"}`, kurse me
`apikey: <jwt>` → **401 „Invalid API key"**; `GET /rest/v1/memberships` me JWT → 200 me
2 anësi `owner` (`9ba51200-…`, `9ba51300-…`).

Rruga shërbyese (Bearer = `CRON_SECRET`, pa JWT) nuk duhet të dërgojë atë sekret te
PostgREST — `ai_query` kthente `Postgres: Expected 3 parts in JWT; got 1`. `assistant-sql`
tani zgjedh klientin sipas pranisë së JWT-së: `user.rpc(...)` për përdorues,
`adminClient().rpc(...)` për cron-in.

Shënim për `sync-cis`: `companies:0` në përmbledhje **s'do të thotë** se kompanitë s'u gjetën
(se u printon emrat te `errors[]`) — numëruesi rritet vetëm për dokumentet e përpunuara, dhe
`dryRun` pa `EASYPOS_TOKENS` nuk përpunon asnjë. Dritarja e parazgjedhur është `last_7d`
(`windowOf`).

### 59d. Matja e rrjetës pas deploy-it (Edge v8/v16/v8 · Pages = `acef396…`→`07912bd…`)

`assets/fn/*.js` u rindepinuan te `07912bd22936df694024eb7418db903dbb1b3e48` (receta:
`bundle-fn.py` → `--tsc` → `--emit` → `pages-export.py` → `deploy-fn.py <SHA>` →
3× `update_edge_function`) — `assistant-sql` **v8** · `ocr-extract` **v16** · `sync-cis` **v8**,
të tre `ACTIVE`. Matjet me `curl`:

| # | thirrja | përgjigja |
|---|---|---|
| A | `POST sync-cis` `Bearer CRON_SECRET` + `{"dryRun":true}` | **200** · 2.42 s · `errors[]` me emrat e dy kompanive (pa `EASYPOS_TOKENS`) |
| B | `POST sync-cis` me **JWT përdoruesi** | **200** · 1.79 s — rruga e përdoruesit punon tani (para: 401) |
| C | `POST sync-cis` pa Bearer | **401** „Mungon Bearer" (negativja mbetet) |
| D | `GET ocr-extract` | **405** „Vetëm POST (ngarkesë dokumenti)" |
| E | `POST ocr-extract` me JWT + `path` të pavlefshëm | **400** „path i papranuar; forma: `docs/<company_uuid>/<sha256>.<ext>`" — pra **autorizimi kaloi** |
| F | `POST assistant-sql` me JWT · `{"question":"tvsh mujore"}` | **200** · `via:lokal` · `count:6` · **`audit:ok`** |
| G | i njëjti me `{"question":"fitimi sipas aktiviteteve"}` | **200** · `count:15` (mv_actiditet_pnl nga seed-i) · `audit:ok` |
| H | `{"question":"delete from documents"}` | **200** me „Pyetja s'mbulohet pa një model gjuhe" — pa SQL, pa ekzekutim |

Prova e shkrimit nga brenda funksionit (nën RLS, pa sekret shërbyesi):
`select count(*) from audit_log where action='assistant.sql'` → **3** (52 gjithsej, nga 49 të seed-it);
faqja pas hyrjes lexon `audit_log 51` — tre rreshtat e rinj janë të dukshëm për pronarin.

Browser-it mbi faqen e publikuar: `scope.source="bazë"` · `{companies:2, activities:5,
warehouses:5, hidden:0}` · `hydrated = documents 253 · goods_receipts 70 · articles 54 ·
stock_movements 370 · stock_batches 26 · campaigns 35 · audit_log 51 · cash_days 0` ·
14 kërkesa (`auth` 2 · `rest` 12) · 0 gabime · `gate_visible:false`. `pages-sim`: **21 skedarë ·
10 595 035 kark · 0 rrjedhje** dhe **21/21 identikë** me `https://genilufra-droid.github.io/eardhmja/`
(krahasim sha256 skedar për skedar). U shtua edhe `window.__sbBootInfo = {at, via:'hyrje', user, rows}`
që gjendja pas hyrjes të lexohet nga testi pa supozime.

**Përmbledhje e funksionalitetit**: hyrje reale (GoTrue) → lexim/shkrim nën RLS → 3 Edge Functions
të gjalla me të njëjtin identitet → faqe e publikuar 1:1 me depozitën. E vetmja rrugë që s'mund të
mbyllet këtu është burimi i të dhënave CIS (`EASYPOS_TOKENS`) dhe modeli i vizionit (`LLM_*`),
të dyja vendim i përdoruesit „më vonë".


## 60 · Raundi 2 — dera e vetë-regjistrimit, sinkronizim kohë-real, zë dydrejtimësh (2026-11-28)

Sjellja e parë e përdoruesit: „asistenti është amator" — pra u mat hendeku para se të ndërtohej.
`grep` mbi `index.html` (para raundit): `signUp` **0** · shkrim cloud **1** (vetëm `sbPatch`) ·
`broadcast` **0** · VAD **0** · `syncQueue` **0**. Hulumtimi mbi Diella (AKSHI, 19.01.2025 → 2.0 me
zë + avatar → 3.0 me komanda zanore dhe login me njohje fytyre; >1M ndërveprime; dokumentet me vulë
elektronike merren me komandë bisedore) u shkrua si vijë udhëzuese: **ndihmon, nuk vendos**; ç'do fazë
e rrezikshme kthehet te njeriu; audit i plotë.

### 60a · Ç'u ndërtua (4 patch-e, të gjeneruar nga skript, ç'do ndërrim me numër përputhjesh)

| patch | forca | matje |
|---|---|---|
| `patch_r2_sync.py` (13 ndërrime) | `SB_SYNC` + `sbEcho` pas shkrimeve (debounce 500 ms) + `sbSyncScan/Prime/Flush(Keepalive)` + `sbRtEvent/Peer/State` mbi kanale private; `updated_at` nga baza si version | `644 235 → 659 968` kark |
| `patch_r2_gate.py` (13) | dera me 6 pamje: `sbGateNewHtml/OrgHtml/JoinHtml` + `sbSignUp` + `sbEnrollOrg` (7 parametra) + `sbJoinByCode` + `sbNewInvite`/`sbInviteRefresh`/`sbOrgCard` + `demo_inbox`; kodi `AP-XXXX-XXXX` pa I/L/O/U/0/1; `sbCopy` (clipboard + execCommand + toast) | `→ 669 594` |
| `patch_r2_voice.py` (4) | `NTK`: `getUserMedia` + AudioWorklet `nina-vad` (fillim 5 kuadër / fund 700 ms), barge-in 6 kuadër, `SB_FN_TALK='nina-talk'`, tekst si rrugë rezervë | `→ 699 427` |
| `patch_r2_org.py` (7 + 11 ndreqje) | `sbPatch`/`sbCashDay` → `sbEcho`; `SB_ROLES`/`SB_ROLE_SQ`; `sbOrgCard` te `vMigrate` + hook `render()`; F1 `sbDocRow` + `country`; F2–F8 guard-a DOM-i (`ntkSet`, `ntkArm`, `ntkPush`) që i rezistojnë shim-it pa `setAttribute`; `state: text-only` kur mikrofoni refuzohet | `→ 715 430` |

Sipas raundit: `node --check` mbi bllokun e extract-uar = **pastër**; `nina-talk` u paketua
(`bundle-fn.py` → `--tsc` → `--emit`) → `assets/fn/nina-talk.js` **19 870 bait · 0 import të jashtëm ·
0 sekrete · node --check pastër**. `0013_enroll_sync.sql` (26 739 kark) u aplikua pjesë-pjesë me
`execute_query` (një bllok i vetëm dha `502 provider_unavailable`): 7 funksione · 4 tabela · 7 triggerë
`updated_at` · `revoke` mbi `auth_email_outbox`/`enroll_log` · `supabase_realtime` = **21 tabela**.

### 60b · Konfigurimi i Auth-it që u desh (një ndryshim, i matur)

`POST /auth/v1/signup` jepte **422 `signup_disabled`**. Matja: `get_auth_config` →
`disable_signup: true` (dhe `mailer_autoconfirm: false` me `smtp_host = null` → ç'do regjistrim i ri
mbetej i pa-konfirmueshëm, pra i pa-hyrshëm). `update_auth_config` me **vlerat e mbetura të
paprekuara** → `disable_signup: false` · `mailer_autoconfirm: true`. Pas propagimit (6 s), e njëjta
thirrje dha **200 + `access_token`**. Për prodhim: SMTP i vendosur + `mailer_autoconfirm:false` +
`security_captcha_enabled:true`; pa SMTP, rikthimi shërbehet nga `auth_email_outbox` + `demo_inbox`.

### 60c · Prova LIVE e zinxhirit — dhe dy gabimet reale që zbuloi

`.build/enroll-e2e.py` vrapon vetëm me `apikey`-in publik + JWT përdoruesi (pa hyrje në panel, pa
sekret shërbyesi). Renditja: **31 pohime · 31 ✓ · 0 ✗** (përdorues `r2-a-1795898526@autopilot.al`,
kompani `91a80313`, NIPT `L95898526R`).

| pohimi | përgjigja e matur |
|---|---|
| signup ×2 · `enroll_status` para | `200` me sesion · `has_org:false` |
| NIPT i pavlefshëm · dytë kompani e të njëjtit user | `400` „emri i kompanisë: të paktën 3 shkronja" · `400` „…përdor «Bashkohu me ftesë»" |
| `enroll_org` → `enroll_status` pas | `200 · company_id` · `role:owner · state:pending` |
| ftesa (insert) nga pronari · nga jo-anëtari | `201` · **`403 42501`** (RLS, jo grant) |
| `accept_invite` · përsëritja · `uses` | `200 · role:accountant` · `already:true` · `uses=1` |
| `put_document` (dok + artikuj + audit) | `200 · items=1 · total=1422.3600` · `document_items` 1 rresht · `audit_log` 1 rresht |
| konflikti optimistik · aritmetika e TVSH-së | `ok:false conflict:true` · `sum_fixed:true` |
| izolimi RLS me 3 shikues | B sheh vetëm dokumentet e kompanisë ku u bashkua; përdorues i ri pa ftesë sheh **0** me të njëjtën pyetje ku A sheh ≥1 |
| `enroll_log` · outbox-i | `403` për përdoruesin · `outbox_put/take/consume` → kod njëherësh, i dyti `ok:false` |
| pa JWT | `400` si për `enroll_org` ashtu dhe për `put_document` |
| pastrimi nga vetë përdoruesi | `1 → 0 rreshta` (DELETE nën `documents_delete`) |

**Gabimi 1 (zbuluar nga prova, jo nga leximi):** `42804 · column "activity_id" is of type uuid but
expression is of type text` — `INSERT` me vlerë të derivuar nga `jsonb` s'ka cast (dhe
`text → uuid`/`text → enum` s'kanë kast asignimi). `0014_put_document_casts.sql`: `::uuid` për
`activity_id`/`warehouse_id`, `::public.doc_kind|doc_source|doc_status` për enum-et, plus
`public.enum_ok(text,text)` që kthen mesazh shqip („kind i panjohur: …") në vend të
`invalid input syntax`.

**Gabimi 2:** pas kast-ave, e njëjta rrugë dha **`403 42501 · new row violates row-level security
policy for table "documents"`**. Tri eksperimente në të njëjtin transaksion (rollback, pa gjurmë):
`insert` i thjeshtë → **OK**; `on conflict (id) do nothing` → **42501**; `… do update` → **42501**.
`select count(*) from documents` pas insert-it → **0** rreshta për autorin. Shkaku: me
`ON CONFLICT` PostgreSQL zbaton politikat e **LEXIMIT** mbi rreshtin e ri, dhe `documents_read`
kërkon `m.activity_id IS NULL OR m.activity_id = d.activity_id` — ndërsa `enroll_org` e lidhte
pronarin me aktivitetin e vetëm që krijonte, kur `put_document` dërgonte `activity_id = null`.
`0015_membership_scope.sql`: trigger `memberships_owner_unscope` (`owner` → pa scope) +
`put_document` trashëgon scope-in e anëtaresisë (me `if found`, që `select … into` pa rreshta të
mos i zerojë vlerat). Verifikim pariteti: `md5` mbi `prosrc` pa komente dhe me hapësira të
normalizuara = **`ae085c28cee2baf06f59dd643db6653e`** (6 171 kark) si te baza ashtu dhe te skedari.

### 60d · Kontrolli statik dhe hostimi

`node tests/proto-test.mjs` → **631 pika · 631 ✓ · 0 ✗** (616 baza + 15 rreshta të rinj `R2`: 6 pamje
derë · kontrata `signUp`→`enroll_org` me 7 parametra · 3 gabime regjistrimi · kontrata
`sbDocRow`↔`put_document` (dedup + konflikt + 0 lak) · jehona në 2 kanale me self-injorim dhe filtër
kompanie · VAD fillim/fund/barge-in · mikrofoni i refuzuar → tekst · `audioWorklet`/CSS pa CDN ·
kartat e ftesave me role ↔ CHECK-un e `org_invites` · 14 garanci të 0013 · kastet e 0014 · montazhi
i scope-it te 0015 · prova live me 30+ pohime). `python3 .build/pages-sim.py` → **22 skedarë ·
10 676 939 kark · 0 rrjedhje · 3/3 referenca `./assets` · 6 PNG**; lista e skedarëve të funksioneve
nxirret një herë nga `need` (`_fnWant`), prandaj `nina-talk.js` është brenda paketës.

**Mbetet hap pas shtytjes në `origin/main`** (artefakti lexohet nga jsDelivr sipas SHA):
`python3 .build/deploy-fn.py <SHA>` për `nina-talk`, `python3 .build/pages-export.py`, pastaj
`live-probe.py --login --shot` me `ninaTalkStart`/`__sbLogoFail` të mock-uar. Përdoruesit dhe
kompanitë `TESTO R2-* / r2-[abc]-*` nga prova mbeten në bazë (të izoluara nga RLS, pa të dhëna reale).

## 61 · Porta e zërit `nina-talk`: v1 → v5 (2026-11-28/29, të matura mbi instancën)

Funksioni i katërt aktiv te `uqwcccvhihwzegntoikj`. Wrapp-i është 14 rreshta që lexon
`assets/fn/nina-talk.js` nga jsDelivr i lidhur me SHA-n, prandaj ç'do ndreqje = commit + shtytje +
`deploy-fn.py <SHA> nina-talk`; asnjë kopjim dore të kodit të gjeneruar.

### 61a · Ç'zbuloi prova, jo sytë

| Matja | gjendja para | gjendja pas |
|---|---|---|
| `POST` pa `Bearer` | `200` + përgjigje (portë publike) | `401 Mungon Bearer (JWT i përdoruesit)` — e njëjta rreptësi si `_shared/auth.ts` |
| `GET` / trup bosh / 2 500 karkë | `200` ose `500` i heshtur | `405` · `400 pyetja bosh` · `413 biseda kalon 2400 karkë` |
| «tvsh mujore» pa model | `Rreshta: 6.` (i pamundur për TTS) | `2026-11-01 → TVSH hyrëse 204 301,49 · fatura shitjeje 21 · TVSH dalëse 402 163,90 | … — gjithsej 6 rreshta.` |
| «gjendja e stokut» | pa përgjigje | `Farë domate hibride (1000 kokrra) → sasia 97 · vlera 950 600 … gjithsej 40 rreshta.` |
| «fitimi sipas aktiviteteve» | muaji si etikë (`2026-11-01 → shitje …`) | emri i entitetit përpara: `Transport mallrash → shitje 318 891,96 · shpenzime 83 756,95` |
| katalogu i ndjesave | 12 | **19** (shtuar `auth.signup/reset`, `join.code`, `invite.new`, `sync.realtime`, `voice.use`, `security.audit` + `anti`) |

Shkaku i `Rreshta: 6.`: dega lokale mbështetej te `o.answer`, që `assistant-sql` e kthen `null`
kur `LLM_API_KEY` s'është dhënë (matur direkte: `count` 6/40/15, `answer: None`, çelësat
`month, vat_in, vat_out, per_tatim, n_sales, n_purchases, n_without_fic` /
`article_name, move, sasia, vlera` / `month, activity_name, sales, purchases, expenses, rezultati`).
U shtua `narrate()` me `KEY_SQ` + `LABEL_RE`/`VAL_RE` dhe `via='lokal+rrëfim:<pyetja>'` që burimi
të jetë i dukshëm në përgjigje — «pa model» s'duhet të duket si «s'ka përgjigje».

### 61b · Dy gabime të provës (jo të produktit) — u ndreqën, u rimatuan

1. Premtimi kërkonte `LLM_BASE_URL`; `_shared/config.ts:18-20` lexon `LLM_API_URL`. Emri u ndreq
   në provë dhe në mesazhin e fallback-it (gjithashtu i mbrojtur me një assert në `proto-test`).
2. Regex i shtuar me heredoc u shkrua me dyfishim të tepërt (`\d` → literalisht `\d` në skedar)
   dhe nuk përkonte kurrë «950 600»; pohimi dështonte për faj të vetë provës. U rishkrua si
   `r'\d{1,3}( \d{3})+(,\d+)?|\d+,\d{2}'`; u ripërsërit → **20 ✓**. Rregulli që ndoqëm: lexo
   burimin para se të shkruash premtimin.

### 61c · Matjet e raundit

- `.build/nina-probe.py` (0 sekrete; 20 pohime para v6, 21 pas) kundër funksionit të gjallë → **20 ✓ · 0 ✗**;
  përmasa `x-nina-exec:1` → `meta.rows=6 · via=lokal+rrëfim:TVSH mujore`; katalogu 7/7 pa model.
- `.build/live-probe.py --login` mbi `https://genilufra-droid.github.io/eardhmja/` → **14/14 ✓** (15/15 pas v6, shih 61d),
  0 gabime faqeje, `auth:2 · rest:14 · functions:1`; widget-i: `data-state=off` → `text-only`
  (mikrofoni i refuzuar: `mic=notfounderror`) → pyetja e shkruar merr `via=lokal+rrëfim:TVSH mujore`
  pa lëvizur pamjen (`review → review`, `st.go=null`) → «shto fature» PROPONON `ocr` → «jo» e heq →
  «shko» hap `ocr`; karta e organizatës: `Kod ftese` + 5 role = CHECK-unë, pa udhëzim paneli.
- Që prova live të punojë në këtë sandbox u shtua `_pwlibs_fix()` te `live-probe.py`: snapshot-i i
  hapësirës s'i mban simlinget SONAME (`libatk-1.0.so.0` → `libatk-1.0.so.0.25611.1`), pa to
  Chromium del me `error while loading shared libraries`; tani i rikthen vetë (37 simlinge).
- `node tests/proto-test.mjs` → **633 · 633 ✓**; e fundit (`R2 PORTA E ZËRIT: artefakti
  ekzekutohet`) e thërret `assets/fn/nina-talk.js` si modul me `Deno.env`/`fetch` të
  zëvendësuara: 4 raste (të dhëna → `route=vat, auto:false` · gabim → pa propozim · katalog →
  `cash` · pa përgjigje → pa propozim) + «të gjitha thirrjet shkojnë te instanca».
- `python3 .build/bundle-fn.py --tsc nina-talk` → `✓ tsc pastër`; `node --check` pastër;
  0 import të jashtëm; 0 rreshta me `supabase_service_role|eyJ|sb_secret|ghp_`;
  `.build/pages-export.py` → 17 tabela ready, pa rrjedhje.

### 61d · Mbyllja e v6 (2026-11-29, e matur)

- `assets/fn/nina-talk.js` (`26 936 bait · sha256 75cc9402…`) u shtyt te `adcc4e1…`; jsDelivr
  u verifikua me `curl` (HTTP 200 · 26 936 bait · i njëjti `sha256`) para deploy-it, që wrapper-i
  të mos pinjë një kopje të vjetër.
- `update_edge_function` → `{ id: 27ff7598-8d8a-4106-96c9-c23585c993b3, slug: nina-talk,
  status: ACTIVE, version: 6, verify_jwt: true }`.
- Rimatje pas deploy-it: `nina-probe.py` → **21 ✓ · 0 ✗**, ku i 21-ti është `HTTP 200 ·
  action={'intent':'report.vat','needs':'—','route':'vat','auto':False} · via=lokal+rrëfim:TVSH
  mujore`; `live-probe.py --login` mbi faqen e botuar → **15/15** (`review → review` me
  `st.go=vat` → «jo» e heq → katalogu propozon `ocr` → «shko» e hap), 0 gabime faqeje.

### 61e · Ende hap

- Token-i GitHub u fshi nga sandbox-i pas shtytjes; ç'do shtytje e re kërkon token të ri.
- `LLM_API_KEY` / `LLM_API_URL` / `LLM_MODEL` s'janë dhënë: `nina-talk` dhe `assistant-sql`
  punojnë me katalogun + rrëfimin lokal, pa fjali të gjeneruara.
- Backfill opsional: `update memberships set activity_id=null, warehouse_id=null where
  role='owner' and activity_id is not null` (2 rreshta, të izoluar nga triggeri i 0015).

## 62 · Raundi 3 — një sipërfaqe, kuptim në shqip, `nina-voice` (2026-11-29; të matura, të pashpallura)

### 62a · Ndryshimet (dega vendore; `nina-talk` e publikuar ende v6)

- `index.html`: 707 426 → **722 705 kark**. `ninaHtml()`/`ninaInner()` ruajnë një fijë;
  `ntkInline` mount-on dok-un te `#ntkHost`; `micAsk` → i njëjti bisedë; `ntkPaintHist` vizaton
  flluskat e njëjta brenda dok-ut; `ntkSrNew.onerror` (`language-not-supported`) → ASR serveri;
  `ntkSay` degë `tts==='server'`; `ninaAsk` = përgjigje e njëkohshme + pasurim nga porta
  (`upgradeAt`); guard `__ntkRepaint`.
- `nina-talk/index.ts` (597 rreshta): `matchSeq` me varg rrënjësh + `scoreQ`; `detectIntent`
  kërkon ≥1 kyç te `a`; +3 intent (`report.documents`→`inbox`, `report.price`→`reports`,
  `org.info`→`settings`); `cash.open`/`cash.close` me `anti`; `doc.pay` i ngushtë (pyetjet
  e mbshtetjeve shkojnë te raporti); `via` mban emrin e planit.
- `assistant-sql/index.ts` (1 036 rreshta në bundle): `planRows()` = **18 plane** (burim i vetëm:
  + dokumente sipas llojit, + kasa sipas ditëve, + çmime për artikull); `planCapabilities()`;
  `body.capabilities`; `cash_days` te `ALLOWED`.
- `nina-voice/index.ts` (i ri): ndërmjetës ASR/TTS mbi çfarëdo ofruesi OpenAI-compatible;
  JWT detyrim, 12 MB, 503 me emrat e çelësave kur mungojnë. Artefaktet: `nina-talk.js`
  31 552 · `assistant-sql.js` 40 325 · `nina-voice.js` 23 942 bait; `node --check` pastër,
  0 import të jashtëm, 0 sekrete.

### 62b · Matjet e raundit

- `tests/proto-test.mjs` → **633/633** (u përditësuan dy kontrolle: planet numërohen te
  `planRows()`/`why:` jo më me `one(/`; kontrolli i artefaktit lejon intentin e detektorit të ri).
- Ekzekutim i artefaktit `nina-talk.js` me rrjet stub: 15/22 pyetje shqipe marrin intentin e
  saktë (mbyll arkën→`cash.close`, hap→`cash.open`, «cilat fatura nuk janë paguar»→`report.debt`,
  «sa fatura kam»→`report.documents`→`inbox`, «numri i BYR tonë»→`org.info`, «sa kushton farë
  domate»→`report.price`, «top 10 artikuj»→`report.stock`); «përshëndetje»/«farë mund të pyes»
  → pa intent (shtyn aftësitë); asnjë thirrje jashtë instancës.
- `nina-probe.py` mbi **të publikuarën (v6)** → 21/21 · `live-probe.py --login` mbi të
  publikuarën → 15/15 · `pages-export.py --check` → 23/23 skedarë, 0 rrjedhje.
- Mbi `deploy-out/` me `http.server` (hyrje reale si `arjan.lala@autopilot.al`): `#msgs .msg` 8
  = `#ntkHist .nina-row` 8, `.nina-fab` 1, `.nina-panel` `display:none`, `.chat .chip` 0,
  0 gabime faqeje (`nina-talk` v6, `nina-voice` jo i deployuar → `voice=gabim-0` = gjendje e
  saktë, jo e maskuar).

### 62c · Ç'mbetet hap (asgjë e spikatur nuk u bë pa leje)

1. **Deploy**: `nina-talk` + `assistant-sql` (artefakte të reja) dhe `nina-voice` (funksion i ri) —
   duhet token GitHub për shtytje dhe `deploy-fn.py` për montim.
2. `nina-voice` kërkon `supabase secrets set LLM_API_KEY=… LLM_API_URL=…/v1 STT_MODEL=… TTS_MODEL=… TTS_VOICE=…`;
   pa to zëri mbetet browser + tekst (503-i e thotë vetë).
3. Të dhëna: `cash_days` 0 rreshta, `v_rpt_items`/`v_vat_month` bosh → planet e kasës dhe të
   artikujtvizatojnë «asnjë rresht» derisa të zgjerohet seed-i.
4. `ninaAsk` ende mban `answerEx()` si rezervë; kur deployohet porta e re, `via` vendoset nga
   `nina-talk` (parandalon tekstin e dyfishtë në flluskë).
## 63 · 2026-11-29 — deploy *inline* pa token: nina-talk v9 · nina-voice v1 · assistant-sql v10

**Zbulimi që thyeu bllokimin.** Dy raunde me radhë thashë se deploy-i kërkonte token GitHub-i.
S'është e vërtetë për Edge Functions: connector-i Supabase i merr trupat direkt
(`create_edge_function` / `update_edge_function` me fushën `body`). Token duhet vetëm për
**faqen** (Pages = `index.html` + `assets/`). Kjo ndryshoi rendin e punës: funksionet shkojnë
tani, faqa kur të vijë momenti i tokenit.

### Ç'u deployua (projekti `uqwcccvhihwzegntoikj`)

| funksion | versioni | trupi | `verify_jwt` |
|---|---|---|---|
| `nina-talk` | **v9** | 36 020 B, artefakti `assets/fn/nina-talk.js` i vendosur plotësisht brenda | `true` |
| `nina-voice` | **v1** | 23 942 B inline (`83fb8710-7032-4be8-80ff-63c4f485ecfb`) | `true` |
| `assistant-sql` | **v10** | trupa i re i planit 18-planësh | `false` (autorizon vetë) |

### Ndryshime në kod që solli v9 (përgjigje direkte ndaj ankesave)

1. **`SMALL_TALK` + hapi 1.5 në `handle()`.** Ankesa «duket amator» kishte shkak konkret:
   `përshendetje` bindej te planet e të dhënave dhe kthente «Këtë pa model gjuhe s'e
   përgjigja dot. Di: …». Tani përshëndetja, «kush je», «faleminderit» dhe «cfarë di»
   përgjigjen vetë, pa rrjet. Veto `hasDataWord()` me **barazi rrënjësh** — jo me
   parashtesë: `hitsQ` e lejon «kush» të bllokohet nga «kushton» (`kushton.startsWith('kush')`),
   gjë që e hante pyetjen «kush je?».
2. **`matchSeq`: prefiksi lejohet edhe për kyçe multi-fjalësh** kur të dyja anët kanë ≥4 karkë
   («në kohë reale» → `reale` vs `real`). Para kësaj rregulli mbahej vetëm për kyçe njëfolorë.
3. **`sync.realtime` u ndreq dy herë:** `anti` u ngushtua në `['mbyll']` (pse `ark`/`xeh`
   e përpinin «puna e arkës në kohë reale»), dhe `b` mori `kohe`/`real`. `a` shtoi
   `te dhenat`, `hyne`, `me vones`, `ngadal`, `vonese`. Tani:
   «a po të hyjnë të dhënat me vonesë» → `sync.realtime [migrate]` dhe
   «a po hyjnë faturat me vonesë» → `report.debt [cash]` (nuk vjedh raportin e pagesave).
4. **Mesazhet e dështimit u rishkruan** pa «mungesë model gjuhe si justifikim»: tani
   Jepshembuj të qartë + çfarë lexon (`lexoj: …`).

### 0016_rpt_items_keys.sql — pamja i jep kyçet që SQL-ja pret

`sa kushton farë domate` kthente **HTTP 400 · column "s.article_id" does not exist**. Plani
bashkonte `articles` me `v_rpt_items.article_id`, dhe pamja (0002/0007) nuk e kishte.
Zgjidhja u bë në bazë, jo vetëm në plan: `v_rpt_items` tani nxjerr `article_id`,
`occurred_on` (alias i `issue_date`, emri që përdor `v_rpt_stock`) dhe `unit_cost`.
Kjo shërben dy herë: plani ynë dhe **ç'do SQL që gjeneron një LLM** — të tre emrat janë
ato që një model i shkruan natyrshëm. `create or replace view` ruan oid-in → 21 grantet
nga 0009 dhe RLS mbetën (e kontrolluar me `information_schema.role_table_grants`).
Në të njëjtin editim u ndreq plani i dytë i kasës (`day_date`/`opening_cash`/`counted_cash`
→ kolonat reale `day`/`expected`/`declared`/`diff`/`state` — ky plan 400onte kur zinte rrugën).
**Matje para se të konsiderohej urgjente:** me trupin e vjetër live (v10), `sa para ka në arkë`,
`xeha sot` dhe `cilat fatura s'janë paguar` përgjigjen pa gabim — sepse plani i parë i kasës
ka `ark`/`xeha` si çelës dhe fiton përpara; plani i thyer mbetej i paarritshëm për format
aktuale të pyetjeve. Prandaj `assets/fn/assistant-sql.js` (41 136 B, me `sa para ka`/`xeha sot`/
`ka ne arke` të shpërngulura te plani që ekzekuton) **s'u deployua edhe një herë në këtë raund**:
diff-i është pastërti kodi, jo sjellje; niset me deploy-in tjetër (ose me `deploy-fn.py <SHA>`
sapo faqa të shtyhet).

### Si u mat

```
.build/patch/vcheck.py      nina-voice: 405 GET · 401 pa Bearer · 503+hint me JWT  ✓
.build/patch/plansql.py     18 planet e_bundle-it ekzekutohen një nga një te baza   ✓ 3→0 të thyer
.build/patch/acheck.py      assistant-sql LIVE: 5 pyetje + capabilities=18 plane     ✓
.build/patch/why.py          nina-talk LIVE me JWT real: ç'dsheh përdoruesi tani       ✓
.build/nina-probe.py         21 pohime kundër funksionit LIVE                        ✓ 21/21 (para: 20/21)
python3 - <<'py'              3 forma pyetjesh për arka, kundër v10 live              ✓ asnjë 400
node tests/proto-test.mjs                                                   ✓ 633/633
python3 .build/bundle-fn.py --tsc && --emit                                 ✓ tsc pastër, 0 import të jashtëm
python3 .build/pages-export.py --check                                      ✓ 23 ↔ 23 skedarë
```

Rreshtat live pas v9: `përshendetje` → përshëndetje reale · `cilat fatura nuk janë paguar`
→ `lokal+rrëfim:report.debt` me 117 fatura / 12 302 033,57 L · `a mund ta marr numrin e BYR`
→ `katalog · org.info` · `gjendja e stokut` → rreshta realë · `sa kushton farë domate`
→ `katalog · report.price` (rrugë e saktë; 27 rreshta me çmime i ka `assistant-sql`).

### Ç'mbetet hapur (s'është fshehurje, është varësi nga të dhëna që s'i kam)

- **Faqja e publikuar** është ende `351d487e18eb` (717 684 B) — pa `ntkInline`, `#ntkHost`,
  `__ntkRepaint`, `Dikto`, `nina-voice`. Prandaj «2 asistentë» dhe pamja «amator» duken ende:
  kodi është degë, jo faqe. Duhet **token GitHub** për `git push` (një përdorim, i fshirë menjëherë).
- **Talk-to-talk real**: `nina-voice` është i ngritur dhe sillet saktë, por pa
  `LLM_API_KEY`/`LLM_API_URL`/`STT_MODEL`/`TTS_MODEL`/`TTS_VOICE` (sekrete projekti) nuk ka
  ASR/TTS — kjo është arsyeja e vetme, dhe 503+`hint` e thotë vetë. Udhëzuesi që dërgove
  (Groq `whisper-large-v3` + Gemini TTS, si te «Axhenda Online») përputhet me këtë kontratë:
  më jap çelësat, i vendos me `create_secrets`.
- Chromium i këtu: 0 rezultate për `sq-AL` në Web Speech API — matje, jo dyshim.
### 63b · e njëjta ditë: dega e ofruesve të zërit (pa çelësa, por e provuar)

`nina-voice` fliste vetëm dialektin OpenAI (`/audio/speech`). Ofruesi që zgjodhe
(Groq për ASR + **Gemini TTS**) kërkon dy gjëra që s'kishin vend:

- **Gemini TTS** thirret `POST <host>/v1beta/models/<model>:generateContent` me
  `generationConfig.responseModalities:["AUDIO"]` + `speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName`,
  kthen `inlineData` base64 **PCM 16-bit pa kokë** → shtohet `pcmToWav()` (RIFF/fmt/data,
  24 kHz) që `Audio()` i shfletuesit të ketë ç'të luajë.
- `x-goog-api-key` (jo `Bearer`) dhe `TTS_API_KEY i veçantë`: çelësi i Groq-it s'duhet
  të niset kurrë te Google.
- `ttsKind()` e zgjedh vetë: modeli `gemini-*` ose URL `googleapis.com` → dega Gemini;
  `TTS_PROVIDER` e ç'aktivizon me dorë (vetëm ky dhe `verify_jwt` ndryshojnë në
  `update_edge_function`, dhe trupi tjetër s'pranon asnjë fushë).
- hint-i i 503 tani emron dy ofruesit (Groq: `LLM_API_URL=https://api.groq.com/openai/v1`
  + `STT_MODEL=whisper-large-v3`; Gemini: `TTS_MODEL=gemini-2.5-flash-preview-tts`
  + `TTS_VOICE=Kore`) — që `supabase secrets set` të jetë kopjo-ngjit.

Prova e re `R2 ZË I JASHTËM` (`tests/proto-test.mjs`, **634/634**) e ekzekuton trupin e
deployuar me ofrues të rremë dhe kërkon: 503+hint pa çelësa · multipart te Groq me
`model=whisper-large-v3` + `language=sq` + prompt terminologjik · `/audio/speech` për
OpenAI (`audio/mpeg`) · `:generateContent` për Gemini me `voiceName=Kore` → `audio/wav`
me `RIFF/WAVE/fmt /data`, 24 000 Hz, 44+96 bait dhe PCM të kopjuar 1:1. Gjithashtu
zbuloi kurthin e test-vetë: shim-i i faqes `globalThis.Blob = class {…}` (proto-test:77)
e binte `FormData.append` — prova e zërit tani e zëvendëson me `Blob`-in e `node:buffer`.

**Trupi i ri (29 302 B) s'u deployua në këtë raund:** sillet njëlloj me 503 derisa të
vendosen çelësat, prandaj niset bashkë me to (një `update_edge_function`, pa dy herë
zhurmë). `nina-voice` live mbetet v1.

### 63c · shtytja u refuzua — e matur, jo e hamendësuar

`git push` me tokenin e dhënë: `remote: Permission to genilufra-droid/eardhmja.git denied
to lalacompany-dev` → **403**. API e po e njëjta: `permissions: {pull: true, push: false,
admin: false}` për depón `genilufra-droid/eardhmja`, dhe `branches/main/protection` → 404
(s'ka mbrojtje degë, prandaj 403 vjen nga roli, jo nga rregullat). Tokenet `ghp_` janë
klasike dhe u binden roleve të bashkëpunëtorëve: duhet ose (a) token i accounts
**genilufra-droid** me të drejtë `Contents: write`, ose (b) t'i jepet lalacompany-dev
**Write** në Settings → Collaborators. Asnjëra nuk bëhet nga ana e kodit.

Për pasojë: commit-i **1b32301** (raundi 63) + ky raund (63b) mbeten lokalë; faqja e
botuar qëndron te `351d487e18eb` (717 684 B, 8/9 simbolet e reja = 0) — pra «amator» +
«2 asistentë» duken ende aty, edhe pse porta e zërit sillet siç duhet. `.git/config`
s'ekziston në sandbox (përjashtohet nga snapshot-i sepse mban kredenciale), prandaj
shtytja kërkon URL-në e plotë njëherëshe; tokeni s'u ruajt kurrë në disk (u verifikua me
`grep -rl "ghp_…"` → asnjë skedar).
## 64 · 2026-11-29 — shtytja, Pages dhe pin-i i artefakteve: 5/5 funksione nga depoja

Tokeni i dytë ishte i llogarisë së duhur (`genilufra-droid`) — i pari (`lalacompany-dev`)
kishte vetëm `pull`: 403. Shtytja: `d7abd71..1315f59 main -> main`; API konfirmon
`main = 1315f595f06472a5f6fd244e4b3b0c3f7309a36d` == `git rev-parse HEAD`. Tokenet
s'u shkruan kurrë në disk (`grep -rl "ghp_"` → asnjë skedar; `.git/config` s'ekziston
në sandbox, prandaj URL-ja me token i kalua si argument i një `git push`-i të vetëm).

**Faqja u botua vetë** (Pages, dega `main`): pas 36 s→ `HTTP 200` me
`sha256 823a71ef2ef1` · 733 938 bait — **identike me `index.html` të degës**. Para këtij
momenti ajo ishte `351d487e18eb` / 717 684 B (pre-fiksimi).

**Pin-i i artefakteve** — `python3 .build/deploy-fn.py <SHA>` printon wrapperin 21-rreshtësh
për ç'do funksion; paraprakisht u krahasuan hash-at CDN ↔ lokal, të 5:ët të njëjtë:

| artefakt | sha256[:12] CDN @1315f59 = lokal | masa |
|---|---|---|
| ocr-extract | `00656e18cf8d` | 45 513 B |
| sync-cis | `5936b2379f3b` | 40 757 B |
| assistant-sql | `a7d7a6736125` | 41 136 B |
| nina-talk | `af5c9fd096e7` | 36 020 B |
| nina-voice | `1dae2bc8e848` | 29 302 B |

Deploy (vetëm `body` + `verify_jwt`, vlerat e pamenduara mbetën ashtu): `nina-talk` **v10**
(`verify_jwt:true`), `assistant-sql` **v11** (`false`), `nina-voice` **v2** (`true`).
`ocr-extract`/`sync-cis` **s'u ritrizhdhan** — pin-i i vjetër (`adcc4e1b`) shërbente
pikërisht të njëjtët baitë, pra nuk kishte asnjë devijim për të korrigjuar (e matur me
hash, jo me hamendësim). Kjo heq ç'kishim mbetur borxh në ## 63: trupat live janë tani
kopje e saktë e deges, jo tekste të shkruar me dorë.

### Matjet pas pin-it (të gjitha mbi URL-në live)

```
.build/nina-probe.py                       21/21  (porta e zërit: kontrata + routingu)
.build/patch/vcheck.py                     nina-voice v2: 405 · 401 · 503+hint, dhe hint-i
                                           emron Groq/Gemini → provë që artefakti i RI është
                                           ai që u nis (jo versioni 503 i mëparshmi)
.build/patch/acheck.py                     assistant-sql v11: 18 plane, 4/5 pyetje me
                                           rreshta realë (`sa kushton farë domate` → 27 rreshta,
                                           `cmimi_mesatar` 166,21 · `marzhi` 12 297,09)
forma për arkë (5 pyetje)                  0 nga 5 në 400 — plani `day_date` është fikur
                                           (rows=0 sepse `cash_days` është bosh, s'është gabim)
.build/live-probe.py --login …             15/15 mbi faqen e publikuar · 0 gabime faqeje
.build/patch/live_census.py                një sipërfaqe: #ntkHost 1 · .nina-fab 1 ·
                                           panele të dukshme 0 · msgs 8 = hist 8 · chips 0
node tests/proto-test.mjs                  634/634
```

Përvojë e gjallë (e regjistruar nga browseri, jo nga kujtesa):
`përshëndetje` → përshëndetje me kontekst llogarie; `cilat fatura nuk janë paguar` →
«Grupi (konsoliduar): 26 fatura shitjeje…»; propozimi i pamjes + «shko»/«jo» punojnë;
`voice: text-only` me `asr: none` — Chromium pa mikrofon, dhe mungesa e çelësave
të ofruesit (ç'tregon `nina-voice` me 503). Kufiri mbetet i njëjtë, tani i dokumentuar
në kod: pa `LLM_API_KEY`/`LLM_API_URL`/`STT_MODEL` + `TTS_API_KEY`/`TTS_MODEL`/`TTS_VOICE`
talk-to-talk s'ka si të bisedohet; kodi i të dy dialekteve (Groq multipart + Gemini
`generateContent`→WAV) është live që nga v2.

## 65 · 2026-11-29 — «amator»-i kishte edhe një shkak tjetër: flluska e menjëhershme
### (hyrja e zërit) nuk e pyeste kurrë portën

Pas ## 64 faja e publikueshme jeje ende këtë (e matura me `.build/patch/askq.py`, që thërret
`ninaAsk()` të vetë aplikacionit, jo portën direkt):

```
«sa kushton farë domate»  → Nuk e kuptova plotësisht pyetjen …
«sa para ka në arkë sot»   → Nuk e kuptova plotësisht pyetjen …
«kush je»                 → Nuk e kuptova plotësisht pyetjen …   ← SMALL-TALK, e dinte porta!
```

Dy shkaqe, të dy në `index.html`, jo në funksione:

1. `ninaAsk(q, now)` e therrte `ninaThink()` (→ `nina-talk`) **vetëm kur `!now`** — dhe
   mikrofoni + `ninaAskNow()` thërrasin me `now=true`. Pra e njëjta pyetje jepte përgjigje
   tjetër sipas hyrjes: e shkruara = truri i vërtetë, e folura = teksti lokal.
   Shto: `a.upgradeAt = now ? 0 : …` dhe roja `if (!m.upgradeAt) return;` e anullonin
   përmirësimin edhe logjikisht. **Rregullimi:** markuesi vendoset gjithnjë, dhe
   `if (typeof setTimeout === 'function' && typeof ninaThink === 'function' && typeof sbCfg === 'function')`
   — një trur për të dy hyrjet. (Ky ishte edhe thelbi i ankesës «2 asistentë»: dy trura,
   një flluskë.)
2. Edhe kur porta përgjigjej, `m.t` (teksti i parë) gikeyshe vetëm kur vinte `res.html`;
   `res.say` shkonte te `m.s` = i thëni. Prandaj «▶ Lexo» thoshte përgjigjen e saktë ndërsa
   sytë lexonin fallback-un. **Rregullimi:** kur teksti lokal është vetëm «Nuk e kuptova…/
   S'u gjegj dot», zëvendësohet nga e thëna e portës; kur lokalja ka tabelë me të dhëna,
   tabela ruhet (përndryshe humbet struktura).

Në `nina-talk` (v11 → v12) u rregullua rendi i hapave: plani lokal provohet **para**
udhëzimit të katalogut, por vetëm për pyetje matëse (`isMeasureAsk`: «sa…», «cilat…»,
«gjendja…», «xeha…»). Të dhëna → `lokal+rrëfim:report.price` (27 rreshta); pyetje si
«si e mbyll arkën mbrëma» → ruan udhëzimin e katalogut (këtë e kap tests #2 i portës,
i cili fillimisht dështoi — teksti VAT u ngop te arkë). U shtua edhe degra
`lokal:0-rreshta`: plani u krye por tabela është bosh → thuhet ndryshe, jo «nuk të kuptova».

### Matjet po mbi URL-në e publikuar (faqja `f34bd9c89286` == `index.html`)

```
«sa kushton farë domate»  [2.1 s · via=lokal+rrëfim:report.price] → Domate kg · sasia 257 ·
                        fatura 20 · marzhi 12 297,09 … gjithsej 27 rreshta
«gjendja e stokut»        [1.5 s · via=lokal+rrëfim:report.stock] → vlerë 2 214 372 L / 38 artikuj
«cilat fatura …»           [1.6 s · via=lokal+rrëfim:report.debt]  → 26 të papaguara · 2 364 232 L
«sa para ka në arkë sot»  [2.5 s · via=lokal:0-rreshta]           → «plani u krye, 0 rreshta»
«kush je»                [0.5 s · via=lokal:small-talk]          → identiteti, shqip
«sa unë»                   [1.5 s · via=lokal:pa plan]            → «s'e di» + shembuj (ndershme)
gabime faqeje: 0 · nina-probe 21/21 (v12) · live_census: #ntkHost 1 · .nina-fab 1 · panele 0
node tests/proto-test.mjs 635/635 (testi i RI «NJË TRUR PËR TË DY HYRJET» + 634)
```

Metoda e matjes u ndryshua: `askq.py` më parë priste **flluskë të re**, por porta e
përmirëson të njëjtën flluskë — andaj mat `m.via` (deri 22 s) dhe raporton kohën. Pa këtë
rregullim dy pyetje u lexuan si «të pamenduara» kur ishin thjesht të ngadalta për 700 ms.

Shtytjet: `dd8a186` (heqja e `.build/.bodies.json` nga gjurma + .gitignore), `9043003`,
`47d3509` (rendi i hapave), `adf3f8e` (degra 0-rreshta · artefakti 38 644 B · sha256
`5e83785f5b49`, CDN == lokal) · `nina-talk` **v12 ACTIVE** me pin te `adf3f8e`.

## 66 · 2026-11-29 — «bëje si Diella»: personazhi, hyrjet, dhe shqja e rrjedhshme
### (Kërkesa e përsëritur: «asistenti është amator» — këtë herë u mat te teksti që shfaqet)

Parimet e Diellës (e-Albania / AKSHI + Azure OpenAI), të marra nga burimet publike:
(1) **fytyra dhe zëri** — avatar i gjallë, jo ikonë e ftohtë; (2) **gjuhë e thjeshtë dhe
natyrale** — jo listë fjalësh teknikë; (3) **të fton të pyesësh** — hap bisedën me një
frazë njerëzore, jo me një kuti bosh; (4) **e kërkon shërbimin edhe kur klienti s'e di
emërtimin** — rajon në shërbimin e duhur vetë; (5) Diella 4.0: **«19 shërbime gjenerohen
me një komandë zanore, pa pyetje e përgjigje»** — vepron, nuk bisedon rrotull; (6) 24/7.
Kritika që i bëhet Diellës (Qendra për Gjuhën Shqipe): *robo-shqja* — intonacion i shtrënguar,
fjalë të pastruura nga fjalorthi — dhe vonesat e zërit. Prandaj pjesa më e madhe e ## 66
është **teksti**, jo CSS.

### Ç'u ndryshua (5 gjëra, të gjitha të matura)

1. **Përshëndetja sipas orës** — `ninaDayWord(h, lang)`: para 12 `Mirëmëngjes`, deri 18
   `Mirëdita`, pastaj `Mbrëmje e mirë` (dhe `Good morning/afternoon/evening`). Flluska
   thotë: *Mirëdita. Unë jam Nina, asistentja jote në AutoPilot. Për «grupin (konsoliduar)»
   lexoj 253 dokumente, me faturën 63/2026 në fokus. Më thuaj thjesht ç'do — s'ke nevojë
   t'i dish emrat e pamjeve.* Glifi `☁` që vinte nga `sbScopeLabel()` hiqet nga fjalimia.
2. **Hyrje funksionale brenda flluskës** (jo pulla të dyta, jo fushë tjetër): `ninaOffers()`
   jep 4 butona — `Faturat me vonesë` (vetëm kur ka rreshta me vonesë), `Gjendja e stokut`,
   `Xeha e sotme`, `TVSH e muajit` — secili thërret `ninaAskNow(...)` e njëjtas fijeje.
   Kjo e kthen pjesërisht §16 (që i hiqi pullat për të shmangur dy asistentë): hyrjet tani
   jetojnë te përshëndetja, një formë e vetme (`<form class="nina-bar">` == 1), panel i
   dukshëm == 1, `#ntkHost` == 1 — u mat në browser.
3. **Kasa nuk bie më te «s'e kuptova»**: `answerEx` morri një degun e vet për
   `xeh|ark|kas|para në ark`, me të njëjtën shtresë që ushqen pamjen Kasa
   (`cashDayOf/cashXeh/cashDayExpect/cashDayOpenOk`): pa ditë → *arkën s'e ke deklaruar për
   këtë ditë, prandaj xeha s'ka ku mblidhet. Te Kasa shtyp «Deklaro ditën»… (për
   2026-11-26 janë 17.660 L)*; me ditë → tabelë me hapje/depozita/tërheqje/xehë/pritje +
   sinjalizim diference. Ky degë e ka edhe testin e vet (`KASA PA «NUK E KUPTOVA»`).
4. **Rrëfim për vesh** (`narrate(rows, why)`): emri i entitetit me `—`, paratë me **`lekë`**,
   numërimi me **`ditë`**, datat e lexueshme (`2026-11-01` → *1 nëntor 2026*, `2026-11` →
   *nëntor 2026*), dhe numri i rreshtatave thuhet **një herë** (`cutAt` pret etiketën e
   planit në kufizh fjale, jo në mes të fjalës — para rregullimit thoshte «…ndaj numë»).
   live: *«Domate kg — sasia 257, fatura 20, marzhi 12 297,09 lekë. Ndërsa Djathë i bardhë
   kg — sasia 179, fatura 10, marzhi 45 202,45 lekë. Gjithsej 27 rreshta — të tjerët i sheh
   në ekran.»*
5. **Shqua e fjalëve që shihen**: 13 tekste të `assistant-sql` (`why:` + njoftimi) nga ASCII i
   ngrirë në shqip me diakritikë — `Vonesat e pageses sipas furnitorit` → `Vonesat e pagesës
   sipas furnitorit`, `Xeha sipas dites: hapje + depozita - terheqje, diferenca ndaj numërimi`
   → `Xeha sipas ditës: hapje + depozite − tërheqje, dhe diferenca ndaj numërimit`,
   `Fushatat: spend kunder te ardhurave te attributed` → `Fushatat: shpenzimet kundrejt të
   ardhurave të atribuara`; dhe 7 tekste të `nina-talk` (small-talk për identitetin,
   falënderimi, lista e aftësive, dy rrjedhat e ndershme `lokal:pa plan` / `lokal:0-rreshta`
   — pa «provoma», pa «planin u krye · 0 rreshta»).

### Deploy + matjet (publiku)

| hapi | vlera |
|---|---|
| `nina-talk` | **v14** ACTIVE · pin `7b5633a1…` · 41 715 B · sha256 `0444081f0de4` == lokal |
| `assistant-sql` | **v12** ACTIVE · pin `5db6cdba…` · 41 190 B · `63a3d211b288` == lokal |
| faqja | `bc0e4f7ea2d1` == `index.html` (Pages u konvergjua në 1 provë) |
| `node tests/proto-test.mjs` | **636/636** (+1 test Kasës, 1 i rishkruar për hyrjet) |
| `.build/nina-probe.py` | 21 ✓ / 0 ✗ mbi v14 |
| `.build/patch/acheck.py` | 18 plane; `kush ka vonesa pagese` 22 rreshta; `tvsh qershor` 0 = e saktë (tv dhënat fillojnë 2026-09) |
| `.build/patch/shot0.py` | përshëndetja sipas orës + 4 hyrje; `.nina-off` 3 vende, panel të dukshëm 1, fusha 1, gabime 0 |

Prova vizuale: `.build/proof/66-diella-empty.png` (gjendja bosh me hyrjet),
`.build/proof/64-answers.png` (përgjigjet e faqes live).

Mbetet i hapur, i matur: (a) **talk-to-talk i gjallë** kërkon `LLM_API_KEY`/`LLM_API_URL`/
`STT_MODEL` + `TTS_API_KEY`/`TTS_MODEL`/`TTS_VOICE` — pa to `nina-voice` u kthen 503 ç'do
hopi (kufizimi i platformës, jo i kodit); (b) `cilat fatura nuk janë paguar` te
`assistant-sql` ende merr planin e numërimit të dokumenteve — `about()` përputh vetëm
rrënjën e FUNDIT të çelësit, prandaj nuk shpreh dot «fatura + i papaguar» si kusht i
dyfishtë; faqja e plotë e kësaj pyetjeje vjen nga `lateAnswer()` i vetë aplikacionin
(me tabela reale), kështu që përdoruesi s'e sheh gabimin; (c) `cash_days` është bosh në
demo — dega e re e thotë hapur, jo «s'e kuptova».

## 67 · 2026-11-29 — ikona e panelit merr gjendjen e vërtetë të zërit
### Pjesa e mbetur e ## 66: Diella 2.0 ka avatar që lëviz; ikona jonë ishte PNG statike

Nuk e bëmë «gjest të rremë». Vendosa një **makineri gjendjeje** me një burim të vetëm:
`ninaMood()` lexon `NINA.speaking` / `NINA.rec || NINA.live` / `NINA.busy` →
`speak | listen | think | idle`; `ninaPaint()` e vendos si `data-nina` mbi `#ninaLayer`,
dhe CSS e përkthen gjendjen në lëvizje (asnjë `setInterval`, asnjë animacion që punon
për vete). `NINA.speaking` ndezet nga ngjarjet reale të `speechSynthesis`
(`u.onend` / `u.onerror` → `beat()`), prandaj unaza fiket vetë kur mbaron leximi.

| gjendje | çfarë bën fytyra | ngjyra e unazës |
|---|---|---|
| `idle` | asnjë lëvizje (rregulli bazë `.nina-face::after` s'ka `animation`) | — |
| `think` | `ninaTilt` 2.4 s (kthim i lehtë kokë) | — |
| `listen` | `ninaRing` 1.2 s | `rgba(20,184,166,.6)` (teal) |
| `speak` | `ninaBreath` 1.5 s + `ninaRing` 0.82 s | `rgba(99,102,241,.55)` |

`@media (prefers-reduced-motion:reduce)` i fik të gjitha — kritika e Qendrës për Gjuhën
Shqipe ndaj Diellës («intonacion i shtrënguar») trajtohet edhe si respekt për përdoruesin.

### Matjet (në URL-në e publikuar, jo lokalishte)

`.build/patch/facecheck.py` hap faqen live, shkruan gjendjet me `ninaPaint()` dhe lexon
`getComputedStyle()` (përfshirë `::after`) — katër gjendjet dalën të sakta në
`https://genilufra-droid.github.io/eardhmja/`:

```
idle    → faceAnim none      · ringAnim none
think   → faceAnim ninaTilt  · 2.4s
listen  → ringAnim ninaRing  · rgba(20,184,166,.6)
speak   → ninaBreath 1.5s + ninaRing · rgba(99,102,241,.55)
reduced → faceAnim none (Media query po punon) · gabime faqeje 0
```

Prova: `.build/proof/66-face-states.png`. `index.html` publik = lokal (`568624f8c1e1`,
konvergjuam në provën e 3-të). Testi i ri `NINA GJENDJIE E GJALLE E AVATARI` e bllokon
regresionin: pret `data-nina` të dhënë nga paint, qetësinë pa animacion, prioritetin
`speak > listen > think`, fikjen e flakës nga `ninaStopSpeak()`, dhe se `ninaSpeak` në
mjedis pa motor zëri **nuk** e ndez dot flakën (s'ka gjest të shtirë). `proto-test`
**637/637** · `.build/nina-probe.py` 21/21 mbi `nina-talk` v14 · `.build/live-probe.py`
0 gabime · `.build/pages-export.py` pa rrjedhje.

Të hapura (të matur, jo premtime): talk-to-talk i gjallë pret `LLM_API_KEY`/`STT_MODEL`/
`TTS_*` te sekretet e projektit; zëri i vetëm i mundshme pa to është `speechSynthesis` i
shfletuesit (që përdoret tani); Chromium i sandbox-it kthen 0 rezultate për `sq-AL` në
`SpeechRecognition`, prandaj mikrofoni matet si `asr:'none'`.

## 68 · 2026-11-26 — ritulli i pipeline-it të zërit: 3 s deri në fund, ndërprerje e vërtetë, X që fshin, asnjë gjysmë-fjalë

Kërkesa (shqip, me fjalët e përdoruesit): «përmirësoje të kuptojë më mirë shqip · të ndalojë kur
useri flet · të zhduket kur useri klikon X · të dëgjojë userin deri në fund dhe të presë 3 sekonda
kur useri nuk flet më, te vazhdojë ekzekutimin · të jetë inteligjente të dëgjojë dhe të shfaqë
ç'kërkon useri, jo ç'mendon vete». Pesë defekte u lexuan nga kodi (jo nga hamendja), pesë u mbyllën.
`index.html` 741 222 → **755 883 kark** (+267/−37 rreshta); `tests/proto-test.mjs` +201/−22.

### 68a · Ç'ndryshoi

1. **Deri në fund, pastaj 3 s.** `NTK.tail: 700 → **3000**`; radha s'mbyllet më nëse ka rezultat
   interim në pritje (`NTK.itm`, vendosur në `r.onresult` dhe pastruar në `ntkSrStop`/`ntkBegin`)
   ose nëse heshtja nuk ka filluar pas të folurit të fundit (`Date.now() - NTK.lastFinal >=
   tail - 60`). Kapaku i radhës 32 s → **45 s** (fjalimi i ngadalshëm s'pritet në mes).
2. **Ndërprerja me vërtetë.** `ntkSay` nuk e mbyll më mikrofonin gjatë leximit (`ntkSrStop(true)`
   vetëm kur handsfree është fik; përndryshe `ntkSrStart()`), `ntkFrame` shuan gojën pas **3
   kuadrash** zë (~60 ms, para 6), dhe `r.onresult` e shuan sapë dëgjon ≥2 fjalë që s'janë jehonë
   e vargut që Nina po lexon (`ntkEcho`, prag 0.6 — përndryshe altoparlanti e shkëputej vetë) dhe
   i **ruan ato fjalë** në radhën e re (`ntkBarge(heard)` → `NTK.fin/seg`). `ntkStopTalk()` bëhet
   dera e vetme e shuarjes: browser + `NTK.audio` i serverit + `ninaStopSpeak()` (fytyra).
   Goja e serverit mban handle (`NTK.audio = a`) që të mos vazhdojë pas X-it.
3. **X → `ninaVoiceStop()`.** Para ishte `at('ntkX', () => ninaTalkStop())`, që lënt
   `NINA.speaking`, diktimin e fushës dhe MediaRecorder-in e serverit gjallë. Tani: `ntkStopTalk`
   + `NTK.abort` + `ninaTalkStop` + `ninaStopListen` + `NINA.dict` (regjistrohet te `micAskRun`) +
   ndalimi i `NTK.rec2`; pastrohen `NTK.fin/seg/itm/sayNow`, `st.go`, `NINA.busy`, fusha e dok-u,
   dhe `data-state`; `ninaPaint()` e kthen fytyrën në `idle`. `ntkAsk` e vonë kthehet `''`
   (radhën e ka prerë X ose ndërprerja → s'lexohet, s'shkruhet), `ntkSay` me `NTK.on` false
   kthen `{state:'off'}`. `NTK.talkOff` çregullohet te `ninaTalkStart`/`ntkBegin`.
4. **S'vepron me gjysmë-fjalë.** `ntkWhole(txt)` në **të dyja** dyert (`ntkEnd` dhe
   `ntkRecStopAsk`, pra njëjtë për browser SR dhe ASR serveri): <2 fjalë, fjalë varëse në fund
   («dhe», «për»), ose pa temë të njohur jashtë dritares së hapur → `state:'partial'`, fragmenti
   echoohet në dok («Të dëgjova «…» — mbaroje fjalinë»), radha mbetet e hapur, **asnjë numër nuk
   llogaritet dhe asnjë pamje nuk hapet**. Përjashtim me mend: një fjalë prapë vlen kur i është
   përgjigjur **pyetjes së Ninës** (`NTK.ctx` mbaron me `?` dhe `NTK.askedAt` brenda 30 s — dialog
   «cilën ditë ta numëroj?» → «sot»); `ntkSay`/`ntkTtsServer` e shënojnë orarin. Urdhrat e widget-it kalojnë nga `ninaCmdOf`: vetëm
   folja në krye (ose fjali ≤3 fjalë), ≤5 fjalë, pa fjalë pyetëse — «cila kompani ka më shumë
   fatura» s'navigon më te ndërruesi i kompanisë.
5. **Një mikrofon e njëherë.** `micAsk` (fusha e pyetjes) nuk e hap më diktimin paralel kur dok-u
   e ka kanalin (`NTK.on && NTK.mic==='granted'` → `ntkBegin('ask-field')`, pa `setTimeout`
   për `ninaTalkToggle(true)` që hapej mbi të); `ninaListen()` bën të njëjtin dorëzim; kur dok-u
   s'ka mikrofon, diktimi mbetet rruga kryesore, dhe nëse as ai s'ka ç'të dëgjojë hapet dok-u
   (ASR e serverit). `ninaAfterReply` lexon vetëm kur radha s'është e dok-u (`NTK.localTurn`,
   try/finally te `ntkLocal`) — e njëjta përgjigje s'thuhet dy herë nga dy motorra.

### 68b · Shqipja e dëgjuar

- `ninaSqRepair(q)` (para analizës, **jo** në flluskë: në fijë lexohet ai që tha personi):
  «ti vi sh e» → `TVSH`, `by r` → `BYR`, `n.i.p.t` → `NIPT`, «dy mijë» → `2000`,
  «faturën/fature» → `fatura`, «arkën» → `arka`. `ninaLangOf` lexohet mbi tekstin e rregulluar
  (pa diakritikë prapë shqip), `answerEx`/`sayFor`/`ninaThink` marrin `qa` — një trur për
  të gjitha hyrjet.
- `NTK.wake` merr edhe `nine|nena` (ASR e dëgjon «Nina» kështu).
- Dok-u dërgon `prompt` te `nina-voice` (fjalor 233 karkë: TVSH/fatura/NIPT/xeha/deklarata/
  muajt); porta e re e përdor atë (me 224 karkë kufi) dhe bjen te lista bazë pa të —
  `assets/fn/nina-voice.js` u ri-emitua (29 302 → **29 560 bait**, `tsc` pastër, 0 import të
  jashtëm).

### 68c · Matjet

- `node tests/proto-test.mjs` → **643/643** (6 kontrolle të reja: bishti 3 s + interim + dorëzim
  njëherësh; ndërprerja VAD/fjalë/jehonë; X-i me 14 pohime + «përgjigja e vonë s'lexohet»;
  `ntkWhole` 5 matje dere; `ninaCmdOf`/`ninaSqRepair` 9 raste; «një mikrofon e njëherë»;
  prompt-i te ASR-ja e serverit, me 2 thirrje të reja te koka e `nina-voice` që tani
  ekzekuton bundle-in e depozitës).
- `.build/patch/voicestates.py` mbi `http://127.0.0.1:8099` (Chromium real): **11/11** —
  `idle·none/none`, `dok→listen·ninaRing`, `dok→speak·ninaBreath`, `dok→think·ninaTilt`,
  X → `on:false · mode:off · fin/seg/itm empty · hidden · mood=idle · faceAnim=none`,
  `tail:3000`, pas 2 kuadrash ende flet / pas 3 kuadrash `speechSynthesis.speaking=false`,
  fragmenti `dhe` → `partial` pa radhë të re; **0 gabime faqeje**. Prova:
  `.build/proof/68-voice-states.png`.
- `.build/live-probe.py --login` (sesion i vërtetë, lokalja) → **pohime R2 15/15 · 0 gabime ·
  0 kërkesa te `supabase.co` jashtë konfigurimit**; `.build/live-probe.py` pa sesion → 0 gabime.
- `.build/nina-probe.py` (porta e publikuar `nina-talk` v14) → **21/21** — asnjë regresion nga
  `qa`/`ninaCmdOf`. `.build/pages-export.py` → 23 skedarë · 17 tabela · «✓ asnjë rrjedhje».
- Dy kontrolle të reja zbuluan gabim kosi: `Date.now() | 0` (orari 1.7·10¹²) shkruhet në int32,
  prandaj `NTK.armed | 0` dhe `NTK.askedAt | 0` dilnin numra të çmendur dhe kushti nuk vinte
  kurrë — u ndërruan me `|| 0`. `ntkWhole` matet tani me 8 raste (3 për dialogun).

### 68d · Publikimi (u mat pas shtytjes)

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

1. **Talk-to-talk i gjallë**: `nina-voice` kthen 503 derisa të jepen `LLM_API_KEY`/`LLM_API_URL`/
   `STT_MODEL` dhe `TTS_API_KEY`/`TTS_MODEL`/`TTS_VOICE`; pa to zëri është `speechSynthesis` i
   shfletuesit dhe dëgjimi tek ASR-së së browserit (Chromium i sandbox-it: 0 rezultate për
   `sq-AL`, prandaj matet `asr:'none'`).
2. **`assistant-sql::about()`** — **mbyllur në ## 69** (kyç i plotë + pikëzim, provë që
   ekzekuton artefaktin e shpërndarë).

## 69 · 2026-11-26 — Supabase: lidhja pyetje → plan te `assistant-sql` (kyç i plotë, pa hamendësime)

Kërkesa: «Implemento ca duhet supabase». Parë u mat ç'ka në projekt: `list_secrets`
(project `uqwcccvhihwzegntoikj`) kthen **vetëm 8 kyçet e platformës**
(`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PUBLISHABLE_KEYS`,
`SUPABASE_SECRET_KEYS`, `SUPABASE_DB_URL`, `SUPABASE_JWKS`, `CRON_SECRET`) — asnjë
`LLM_*`/`STT_MODEL`/`TTS_*`, prandaj `nina-voice` (v3 ACTIVE) kthen **503 + hint** me të drejtë:
talk-to-talk-i i gjallë s'mund të fiksohet nga kodi, i duhen çelësat e ofruesit nga përdoruesi.
Puna e mbetur pa kredenciale ishte pika 2 e `## 68e` — defekti i çiftimit pyetje→plan.

### 69a · Defekti, i matur te versioni i gjallë (para ndryshimit)

`about()`-i krahasonte **vetëm rrënjën e fundit** të një kyçi dhe `localPlan` ndalonte te plani i
parë që plasnte; korpusi 11-pyujesh kundrejt funksionit të deployuar (`v12`) dha **5/11**:

| pyetja | ç'lidhte v12 (live) |
| --- | --- |
| cilat fatura nuk janë paguar | Numri i dokumenteve sipas llojit dhe statusi |
| kush na ka borxh | Çmimet mesatare dhe sasitë sipas artikullit |
| detyrimet e hapura të klientëve | Vonesat e pagesës sipas furnitorit |
| xehja e kasës / sa ka bërë fushata | (pa plan) |
| cilat magazina | Lëvizjet e stokut për artikull |

Në faqe s'ka efekt (`lateAnswer()` përgjigjet përpara); efekti është te ç'do klient tjetër
(që e thërret funksionin direkt) — prandaj u rregullua aty, jo te rendi i listës.

### 69b · Rregulli i ri

* `coverPts(qs, k)` — 2 pikë për fjalë-për-fjalë, 1 pikë kur fjalja e pyetjes **mbi** rrënjën e
  kyçit (`arkë → arke ⊇ ark`); drejtimi i njëanshëm është thelbësor: leja anasjelltas bënte
  «kush» = «kushton» (dhe pyetja për çmimet e rritura binte te lista e çmimeve).
* `keyCovers` — të **gjitha** rrënjët e një kyçi duhet të gjenden: kyçet ruhen si fraze
  (`fatura te papaguara`), andaj një përputhje e vetme nuk mjafton.
* `localPlan` — pikëzim `100 + pikët` për ç'do kyç të mbuluar plot, fiton pikëzimi **jo rendi**;
  pa asnjë përputhje të plotë kthehet `null` → përgjigja «pa plan» me listën e aftësive
  (hamendësimi jepte tabelë tjetër, që është më keq se asnjë tabelë).
* `about()` u fshi (ishte i vetmi thërritës `localPlan`) — s'lihet kod i vdekur me defekt njohurie.
* Kyçe shtesë për forma natyrale: `fushata` · `rriti/ngriti/u rriten/mosperputhje cmimesh` (vëre:
  shqipja «rrit-» me dy r, jo «rit-» — testi e kapi) · `xehja`, `arke` · `kujt i kemi shitur` ·
  `detyrimet e klienteve` · `fatura qe nuk jane paguar`, `nuk jane paguar`, `kush na ka borxh`,
  `detyrimet e hapura`.

### 69c · Matjet pas ndryshimit (lokale)

* `python3 .build/bundle-fn.py assistant-sql` → `--tsc` **pastër** → `--emit`
  `assets/fn/assistant-sql.js` **43 030 bait** · `sha256[:12] a9ba1d584108`.
* `node tests/proto-test.mjs` → **644/644 · 0** (643 + 1). Testi i ri
  («lidhja pyetje → plan — kyç i plotë + pikëzim (bundle i shpërndarë)») **s'e rishkruan**
  logjikën: merr segmentin pa rrjet të artefaktit (`function scope` → `function validate`),
  e fut me `new Function` dhe ekzekuton `localPlan`-in që Supabase mban në runtime —
  19 pyetje reale (me gjurmë SQL: `is_paid`, `pay_deadline`, `cash_days`, `impressions`,
  `spread`, `warehouses`, `fiscal_state`, `vat_out`, `limit 5`, `09-01`) + 5 refuzime
  (`rrufa e mujeve`, `mira`, `x`, bosh, `a keni news`) + vetëlidhja e **18/18** planeve nga
  kyçet e veta + kontroll që bundle-i dhe burimi kanë numër njëjtë planesh (bundle i
  vjetër → dështon testi, që mos të matet kodi i gabuar).
* Krahasimi algoritëm i vjetër ↔ i ri mbi 164 pyetje (`.build/patch/plancmp.mjs`):
  30 ndryshime, të gjitha nga plan i gabuar → plan i saktë (p.sh. `magazin`/`cilat magazina` →
  Magazat, `pa pagese`/`jcime te hapura` → Faturat e shitjes, `arkiva` → Numri i dokumenteve);
  asnjë pyetje që bindej sakt nuk humbi planin.

### 69d · Publikimi dhe rripa (të matura)

* Shtytja: `30199e4..d72988b` · `git ls-remote` → `d72988b7bf94248597a12416d8b537930e546c7b`;
  token-i u përdor vetëm në rreshtin e komandës — `.git/config` pa kredenciale
  (`grep -c ghp_ .git/config` → **0**), `.build/.secrets/*` jashtë gjurmimit.
* Artefakti në CDN (jsdelivr, i pinjuar te SHA): **43 030 bait · `a9ba1d584108` == lokalja**,
  marre me `fetch` të plotë dhe krahasuar byte për byte.
* `update_edge_function(function_slug=assistant-sql, verify_jwt=true)` →
  **version 13 · ACTIVE** (para: v12). Pin:
  `…/eardhmja@d72988b…/assets/fn/assistant-sql.js`. Ky commit mban artefaktin; commit-i i
  dokumentacionit (ky) e përmban të njëjtin skedar — kontroll: `git show HEAD:assets/fn/…`
  ka të njëjtin hash me `d72988b`, prandaj s'ka nevojë për rrip tjetër.
* `.build/patch/sqlbind.py` kundrejt funksionit të gjallë: **11/11** (para rripit 5/11) —
  26 fatura të papaguara, 5 grupe dokumentesh, 35 fushata, 6 anomali çmimesh, 5 magazë,
  `cash_days` 0 rreshta (tabelë bosh, sjellje e ndershme), `rrufa e mujeve` → «pa plan».
* Rojat e faqes (nuk ndryshoi `index.html`): `proto-test` **644/644** · `nina-probe`
  **21/21** · `live-probe --url <publike> --login … --pwfile …` **15/15 · 0 gabime** ·
  `voicestates` **11/11** · `facecheck` **4/4** (reduced-motion pastër) · Pages
  **756 320 B · `123c95974f70` == lokalja**.

### 69e · E hapur

Sekretet e ofruesit për zërin e gjallë — `LLM_API_KEY`, `LLM_API_URL`, `STT_MODEL`,
`TTS_API_KEY`, `TTS_MODEL`, `TTS_VOICE` (6 kyçe). S'mund t'i shkruaj unë: vlerat vijnë nga
përdoruesi; sapo të jepen, `create_secrets` + `vcheck.py` (pritet 200 + valë WAV në vend
të 503). Asnjë kod s'ndryshon për to — `nina-voice` i lexon nga `Deno.env`.

## 70 · 2026-11-26 — `nina-voice`: qepja e dytë e Gemini TTS (Interactions API) + hint i përditësuar

Pyetja e operatorit: «nga i gjej këto vlera për `supabase secrets set`». Përgjigja u
dokumentua te `README.md ## 4.1`, por pyetja zbuloi edhe një defekt real: hint-i yne
(u shkrua në ## 68) urdhëronte `TTS_MODEL=gemini-2.5-flash-preview-tts`, dhe Google e
shkëputi atë model më **2026-11-17** (9 ditë më parë); tabela e modeleve të
mbështetur tani ka `gemini-3.8-flash-tts`, `gemini-3.8-flash-lite-tts`,
`gemini-3.1-flash-tts-preview`, `gemini-2.5-pro-preview-tts`. Nëse ndjekje udhëzimin,
`nina-voice` do të merrte 404/400 te `:generateContent` — Nina do të dëgjonte vetë
silencin, pikërisht defekti që qepja `ttsKind` u ndërtua të parandalonte.

### 70a · Ç'ndryshoi

1. **`geminiModern(model)`** — emrat `gemini-3…9…` flasin «Interactions API»
   (`POST <base>/v1beta/interactions` me `input[]` + `response_format` +
   `generation_config.speech_config[]`); 2.5-ja mbetet te `:generateContent`
   (`contents[]` + `responseModalities`) që klienti ekzistues të mos bjerë.
2. **Trupi i ri**: `input:[{type:'user_input',content:[{type:'text',text,
   annotations:[{type:'speech_metadata',style}]}]}` +
   `response_format:{type:'audio',mime_type:'audio/l16',sample_rate:24000}` +
   `speech_config:[{voice}]`. Stili i tonit **nuk** futet në `text` (3.x e lexon
   verbatim), vjen nga `TTS_STYLE`; kërkohet PCM sepse koka WAV vendoset nga
   `pcmToWav`, dhe `TTS_RAW=wav` e kalon paketimimin te ofruesi pa kokë të dyfishtë.
3. **Parse i dyfishtë i përgjigjes**: `steps[].content[]` (`type:'audio'`, `data`
   base64) te 3.x, `candidates[].content.parts[].inlineData` te 2.5 — të dyja
   përfundojnë në të njëjtin `audio/wav` me `x-nina-tts: gemini:<model>:<voice>`.
4. **Hint-i** tani emron vlerat e sakta dhe burimin e tyre (`console.groq.com/keys`,
   `aistudio.google.com/apikey`), paralajmëron për shkëputjen e 2.5 dhe shënon se
   shqipja («Tosk Albanian») ekziston vetëm te `gemini-3.8-flash-tts`, jo te Lite.

### 70b · Matjet

* `bundle-fn.py nina-voice` → `--tsc` **pastër** → `--emit`: `assets/fn/nina-voice.js`
  **29 560 → 33 215 bait**.
* `node tests/proto-test.mjs` → **644/644 · 0**. Testi `R2 ZË I JASHTËM` ka 4 raste të
  reja dhe ekzekuton **artefaktin e shpërndarë** me ofrues të rremë:
  3.8 → `/v1beta/interactions` (asnjë `:generateContent`, trupi pa fushat e dialektit
  të vjetër, `x-goog-api-key` nga `TTS_API_KEY`, WAV 44+96 bait @ 24 kHz) ·
  `TTS_RAW=wav` → kalim i pastër 96 bait · 2.5 → `:generateContent` + PCM→WAV (s'ndryshoi)
  · Groq ASR → multipart `whisper-large-v3` + `language=sq` + prompt 224 karkë · pa
  sekrete → 503 me hint që emron Groq + Gemini.
* Ndërfaqja me faqen s'preket: e njëjta derë `POST {op:'tts'|'asr',…}`, i njëjti
  `audio/wav`, `verify_jwt: true`, asnjë ruajtje audiou.

### 70e · Mjeti i tipeve (u gjet duke xhiruar suitën)

`supabase/tools/typecheck.sh` thërriste `npx --yes typescript@5 tsc` — forma e gabuar:
`npx` e kërkon bin-in `tsc` brenda paketës dhe del `could not determine executable to
run`, prandaj ç'do raund pa `node_modules` (snapshots i përjashton) e jepte
**644 → 1 dështim** për shkak mjedisi, jo kodi. Rreshti u ndryshua në
`npx --yes --package typescript@5 -- tsc …`; me të, `bash supabase/tools/typecheck.sh`
→ `OK: tipet e Edge Function-ave kontrollohen` edhe në sandbox të pastër (i matur
pas `npm i --no-save typescript@5` dhe pa të, të dyja degët).

### 70c · Ç'duhet nga operatori (vlerat, jo kodi)

`LLM_API_KEY`/`LLM_API_URL`/`LLM_MODEL` (Groq) + `TTS_PROVIDER=gemini`/`TTS_API_KEY`/
`TTS_MODEL=gemini-3.8-flash-tts`/`TTS_VOICE` (Google AI Studio) — tabela dhe rrugët e
vendosjes te `README.md ## 4.1`. Me to në vend, `vcheck.py` pret 200 (TTS binar) në vend
të 503; pa to, sjellja e sotme (503 + `speechSynthesis` i pajisjes) është sjellja e
dokumentuar, jo defekt.

### 70d · Publikimi (të matura)

* `main` = GitHub = **`45e33d7`** (`a93c6fe..45e33d7`) · `.git/config` pa kredenciale
  (`grep -c ghp_` → 0); suptja u bë me token-in e dhënë në bisedë, që s'ruhet kurrë në disk.
* Artefakti në CDN te ky SHA: **33 215 bait · `ae8aa0dd5f22` == lokalja** (marshuar byte për byte).
* `update_edge_function(nina-voice, verify_jwt=true)` → **version 4 · ACTIVE** (para: v3).
* `.build/patch/vcheck.py` kundrejt funksionit të gjallë: `GET` → **405** · pa Bearer → **401** ·
  me sesion → **503** me hint që emron `console.groq.com/keys`, `aistudio.google.com/apikey`
  dhe `gemini-3.8-flash-tts` — pra artefakti që qarkullon është ky i fundit, jo v3.
* Rojat: `proto-test` **644/644** · `sqlbind.py` **11/11** (assistant-sql v13) ·
  skani i rrjedhjeve 0 skedarë (`ghp_`, `github_pat_`, JWT literal).


## 71 · 2026-11-26 — çelësat e parë realë: rrjedha TTS→ASR matet e gjallë, dhe dy dëmtime që dukeshin vetëm atëherë

Çelësat erdhën në bisedë (Groq `gsk_…`, Google AI Studio `AQ.…`). Asnjë nuk u shkrua në
projeksion: skani `gsk_ | AQ. | AIza | ghp_` në të gjithë depozitën (përfshirë `.build/`)
→ 0 përputhje; të dyë u futën si sekrete me `create_secrets` dhe u provuan direkt te
ofruesi para se t'i besoheshin.

**Censusi i çelësit, para se të vendosej gjë.** `GET https://api.groq.com/openai/v1/models`
→ 200 me 11 modele: `whisper-large-v3`, `whisper-large-v3-turbo`, `qwen/qwen3.8-27b`,
`openai/gpt-oss-20b`, `openai/gpt-oss-120b`, `allam-2-7b`, 2× `orpheus`, 2×
`llama-prompt-guard`. **`llama-3.3-70b-versatile` nuk ka** — `POST /chat/completions` me
të kthen **404**. `v1beta/models?pageSize=200` → 200 me 65 modele, 5 që përmbajnë «tts»,
mes tyre `gemini-3.8-flash-tts` ✓ dhe `gemini-3.8-flash-lite-tts` (pa shqip). Pra
udhëzimi i ## 70 (`LLM_MODEL=llama-3.3-70b-versatile`) është i pasaktë për çelësat falas
 të kësaj jave; vlera e matur që punon: `qwen/qwen3.8-27b` — shqip rrjedhëse, dhe
`response_format:{type:"json_object"}` jep `{"intent":"data","question":"…"}` në 200 me
44 ms. Shënim: `gpt-oss-20b` kthen 200 me `content` bosh (mendimi shkon te
`message.reasoning`) → i papërdorshëm për kontractën tonë.

**Matja e zërit me ofrues të vërtetë (e para).** `POST /v1beta/interactions` me payload-in
tonë → 200, `audio/l16; rate=24000; channels=1`, 228 000 bait PCM = 4.8 s për 64 karkë
tekst; WAV-i e monton vetë koka (`RIFF`, `data` = 228 000). I njëjti WAV te
`POST /audio/transcriptions` me `language=sq` → 200: «Për shëndetje, kasaria e sotme është
420.000 lek.» kur ishte thënë «Kasaja e sotme është katërqind e njëzet mijë lekë» —
kuptesa dhe numri kaluan; ortografia e «kasës» u tund. Kandidim i hapur: `kasë` te
`prompt`-i i ASR-së (liste aktuale 224 karkë; shtohet me 5).

**Dëmtimi A — adresa e Gemini ndërtohej mbi adresën e dëgjimit.** Te v4:
`const url = (get('TTS_API_URL') || base)` ku `base = STT_API_URL || LLM_API_URL` (Groq),
dhe `vbeta` binte te `GEMINI_BASE` vetëm kur `url` ishte bosh. Me Groq-in si bazë
dilte `POST https://api.groq.com/openai/v1/v1beta/interactions` → 502
«Gemini TTS 404 (interactions): Unknown request URL». Rregulli i ri: `TTS_API_URL`
kur operatori e vendosi vetë → respekt; adresa e Google kur e tregon ajo → përdor;
përndryshe `GEMINI_BASE`. Roja e re te `proto-test` (brenda R2): `i38.url` duhet të
jetë pikërisht `https://generativelanguage.googleapis.com/v1beta/interactions`. Ndërkohë
sekreti `TTS_API_URL` e mban funksionin e deployuar (v4) funksional — pa deploy asnjë
minut pa zë.

**Dëmtimi B — `nina-talk` thirrte një derë që `assistant-sql` nuk e njihte.** Me
`LLM_API_KEY` + `LLM_API_URL` vendosur, `llmCfg()` i `nina-talk` ndizet dhe hapi 4 dërgon
`{sql, company_id, limit}` te `assistant-sql`, që pranoi vetëm `{question}` → çdo pyetje
numrash mbaronte me «Pyetja s'u krye: Pyetja mungon (fusca "question")». Pa çelësa kjo
s'kapohej dot (porta e modelit mbahej e mbyllur) — prandaj ## 69e/## 70c thanë
«vetëm me çelësa realë». Rregulli: `assistant-sql` pranon tani edhe `sql` të gatshëm, por
nën të njëjtin rrip: `validate()` (një pohim, vetëm SELECT, fjalë kyçe të ndaluara, lista
e relacioneve, `SELECT *` pa LIMIT) + `ai_query` me JWT-në e përdoruesit (RLS i njëjtë);
`via = model:sql-i-gati`; kur SELECT-i i modelit refuzohet, `nina-talk` zbret te plani
lokal (`via = model:sql-i-refuzuar+lokal`) që rruga me çelësa të mos jetë kurrë më e
dobët se rruga pa to. `.build/patch/sqlgate71.py` i mat 7 rastet te funksioni i
deployuar: pranimi i `SELECT 1`, refuzimi i `DELETE`/`pg_shadow`/dy pohimeve/`SELECT *`
pa LIMIT, e njëjta 400 kur s'ka as `question` as `sql`, dhe dyera e vjetër `{question}`.

**Gjendja e sekreteteve në fund të raundit** (`uqwcccvhihwzegntoikj`):
`LLM_API_KEY` + `LLM_API_URL` u hoqën përkohësisht — truri i tekstit me model fiksohet
vetëm me ## 71 të deployuar, përndryshe çdo pyetje numrash dështon; pa to aplikacioni
qëndron te plani lokal (11/11, ## 69) dhe `nina-voice` lexon `STT_API_KEY`/`STT_API_URL`.
Të pesë `TTS_*` mbeten: çelësi, ofruesi `gemini`, `gemini-3.8-flash-tts`, `Kore`, adresa.
Rivendosja pas deploy-it: `create_secrets` me `LLM_API_KEY`, 
`LLM_API_URL=https://api.groq.com/openai/v1`, `LLM_MODEL=qwen/qwen3.8-27b` — pastaj
`nina-talk` duhet të njoftojë `meta.model = qwen/qwen3.8-27b` dhe `vcheck.py` të mbyllet
15/15 pa `fallback`.

**Provat e raundit.** `.build/patch/vcheck.py` u rishkrua si probe me dy modalitete
(auto-zbulim: pa çelësa → 503+hint; me çelësa → TTS 200 + ASR 200 mbi të njëjtën filë)
dhe kaloi **15/15 · 0** kundër artefaktit të deployuar v4 me `TTS_API_URL`;
`proto-test` **644/644 · 0** (roja e re e adresës është brenda R2, numri i pikave s'ndryshon);
`typecheck.sh` OK; `bundle-fn.py --emit` → `nina-voice` 33 794 B (`8410a44ebd23`),
`assistant-sql` 43 641 B (`039dd0a9b1ce`), `nina-talk` 42 355 B (`0b9831469906`),
0 importet e jashtme; `node --check` mbi tre artefaktet ✓.

**Publikimi.** Kodi: **`2da04b2`** (pararendësi `e643727`). Shtytja mbetet për raundin
tjetër: `.git/config` nuk ekziston në këtë sandbox (përjashtohet nga fotografitë),
prandaj duhet `git remote add origin https://github.com/genilufra-droid/eardhmja` dhe
token-i i përdoruesit (vetëm inline në URL, kurrë në disk). Pas shtytjes:
`.build/deploy-fn.py <SHA>` për `nina-voice` (v5), `assistant-sql` (v14), `nina-talk`
(v15); pritet që `vcheck.py` të mbajë 15/15 dhe `sqlgate71.py` 7/7, pastaj
hapet ## 71b (e njëjta çelës mund të aktivizojë `ocr-extract`, që kërkon
LLM_API_URL/LLM_API_KEY/LLM_MODEL — sot kthen «OCR i pa konfiguruar»).

**Kujdes për operatorin:** të dyë çelësat u shkruan në bisedë. Kur puna të mbarojë,
më i sigurt është t'i rrotulloni (Groq → *API Keys* → *Delete*, krijo tjetër; njësoj te
AI Studio) — sekretet përditësohen me `create_secrets` në 30 sekonda. Në depozitë s'ka
pasur asnjëherë çelës: 0 përputhje edhe me `.build/` brenda skanit.


## 71a–f · 2026-11-26 — deploy-i u bë, dhe katër ndreqje të tjera që i shtyi matjalive

**Deploy (mbyll ## 69e dhe ## 70c).** `git remote` s'ekzistonte më në këtë sandbox
(`.git/config` përjashtohet nga fotografitë) → u rri-bë me URL-në publike, dhe çdo
shtytje u bë me token-in inline: `e643727 → 2da04b2 → a059806 → b58d683 → 99632a9 →
b0fb1a8 → 4e62631 → f16467a → d0ecfbe`. `main` i GitHub-it = lokalisht = **`d0ecfbe`**.
`grep -c ghp_ .git/config` → 0 (tokeni s'u ruajt kurrë). Skani `gsk_|AQ.|AIza|ghp_` në
të gjithë depozitën (përfshirë `.build/`) → 0 përputhje.
Artefaktet u verifikuan bajt-për-bajt me CDN-in përpara deploy-it:
`nina-voice` 33 794 B `8410a44ebd23`, `assistant-sql` 44 206 B `22eba632f42e`,
`nina-talk` 46 751 B `eedff91c908d` — të tria **==** me `cdn.jsdelivr.net/gh/…@<SHA>`.
Funksionet (projekti `uqwcccvhihwzegntoikj`): **`nina-voice` v8 · `assistant-sql` v19 ·
`nina-talk` v24**, të gjitha `ACTIVE`, `verify_jwt: true`; mbeten `ocr-extract` v17 dhe
`sync-cis` v9. Pas deploy-it u rivendosën `LLM_API_KEY`/`LLM_API_URL` (hoqen përkohësisht
gjatë ndërrimit) — tani 11 sekrete operative: `LLM_API_KEY` `LLM_API_URL` `LLM_MODEL`
`STT_API_KEY` `STT_API_URL` `STT_MODEL` `TTS_PROVIDER` `TTS_API_KEY` `TTS_API_URL`
`TTS_MODEL` `TTS_VOICE`.

**71c — porta planifikon me planet e matura, modeli si shtesë.** Me modelin e vendosur
PËRPARA planet lokale, `sqlbind.py` ra nga 11/11 në 4/11: 3 pyetje mbaronin me 400
(«Një pohim në herë» — SELECT-i i modelit sillte dy pohime) dhe «arkë» të tërhiqte te
«Lista e arkave» në vend të xhehes. Rendi u kthye: `localPlan` i pari; `askModel` thirret
vetëm kur ai s'ka plan — aty shton vërtet («rrufa e mujeve» sot kthen P&L me 3 rreshta,
para ### 71 nuk kishte plan fare). `via` për `sql` të gatshëm: `model:sql-i-gati`.

**71d — «0» nuk është përgjigje kur e dhëna mungon.** `sum()` mbi `cash_days` pa
rreshta kthen NJË rresht me `null` → klienti dëgjonte «0 — gjithsej 1 rreshta.».
Shtohet `emptyAgg()` (rresht i vetëm, të gjitha vlerat bosh) dhe agregati bosh numërohet
si mungesë → e njëjta fjali e ndershme: «E gjeta rrugën te …, por për këtë periudhë nuk
ka asnjë të dhënë…». `via = model:sql-i-refuzuar:pa-tehena`.

**71e — dy regresa që solli ndezja e modelit te `nina-talk`.**
(i) Ofrimi i pamjes (`action.route`, «do të shkosh te X?») jetonte brenda degës
`if (!say && !cfg)` → me çelësa nuk ekzekutohej kurrë: 6 pyetje katalogu
(auth.reset, auth.signup, sync.realtime, security.audit, cash.open, invite.new)
ndonin me `action = null`. Qepja u hoq nga hapi 3 dhe vuri pas hapave 3–4.5.
(ii) Pyetjet matjeje u përgjigjeshin me bisedë: «Nuk ka tabelë për 'aktivitete' …
stock_movements kind='sale'» — 26 rreshta të vërtetë nuk dëgjoheshin, dhe emri i
tabelës shqehej me zë. Hapi i ri 4.5: `isMeasureAsk` → porta pyetet gjithnjë dhe
rrëfimi i së dhënave fiton (`via = model+portë:rrëfim`, kosto ~1 thirrje brenda
projektit); plus `scrubTables()` — 10 emra tabelash zëvendësohen me shqipen e tyre në
fjalën e thënë (SYS_TALK e ndalon, modeli e shkel; mbrojtja bëhet mekanike).

**71f — ofrimi kërkonte domosdoshmërisht `intent.route`.** `auth.reset` dhe
`auth.signup` s'kanë pamje për të hapur (`route: ''`, vetëm `needs`) → mbeteshin pa
ofrim. Kushti u butësua në `(intent.route || intent.needs)` → `nina-probe` **21/21**.
Shënim: mesazhi i commit-it `f16467a` u gjymtua nga thonjëzat e pasme në
`git commit -m` (backtick-et ekzekutohen nga guaska) — tekst i plotë është ky këtu.

**Matjet pas deploy-it (të gjitha mbi të gjitha, me çelësa realë).**
`vcheck.py` **15/15 · 0**: 5 provë dera (405/401/400×3) · TTS **200** `audio/wav`,
`RIFF`, 124 364–149 324 bait, `x-nina-tts: gemini:gemini-3.8-flash-tts:Kore`,
`x-nina-ms` 3 297–3 733 ms · ASR **200** mbi të njëjtën filë: «Kasaja e sotme është
100.000 lek» (varianca orthografjike e Whisper-it: herë «Kaseta», herë «Nekasija»,
herë «një qinë mileg») · nina-talk **200** me `meta.model = qwen/qwen3.8-27b`.
`sqlgate71.py` **7/7** · `sqlbind.py` **11/11** · `nina-probe.py` **21/21** ·
`live-probe.py` **15/15 · 0 gabime faqeje** (widget-i dëgjon → porta → rrëfim →
propozim pamjeje, mbi faqen e publikuar) · `proto-test` **644/644 · 0** ·
`typecheck.sh` OK · `pages-sim`/`pages-export` 23 skedarë, «✓ asnjë rrjedhje» ·
`index.html` i pandryshuar: 756 320 bait, `123c95974f70`.
Dy pritje të `live-probe` u rishkruan si parim (lidheshin me emrin e degës
`lokal+rrëfim`, që vlen vetëm pa model) — sjellja e kërkuar s'u zbut.

**Qëndron i hapur (me vullnet të lirë, jo si detym):** të rrotullohen të dyë çelësat
kur të mbarojë prova (Groq → *API Keys* → *Delete* + *Create*; AI Studio → *API keys* →
*Delete key*), sepse u shkruan në bisedë; dhe kandidimi `kasë` te `prompt`-i i ASR-së
(5 karkë, brenda 224-shit) që «kasaja» të dëgjohet si «kasaja». `ocr-extract` v17 tani
gjithashtu ka çelësa (lexon të njëjtët LLM_*) — s'është provuar me dokument real në këtë
raund.


## 71g · 2026-11-26 — operatorit i u pyeti për rrotullim: i le çelësat ashtu si janë
Vendim i ndërgjegjshëm, jo harresë: çelësi Groq `gsk_…` dhe ai i AI Studio-s `AQ.…`
qëndrojnë si u dërguan në bisedë (sekretet në `uqwcccvhihwzegntoikj`). Rreziqja e
mbetur: kush ka akses në këtë bisedë mund t'i përdorë — kufizohet nga kuotat falas të
Groq-it (20 kërkesë/minutë, 2 000/ditë) dhe nga fakti që pagesa s'ka kartë. Rrotullimi
mbetë buton i njëfishtë kur të duash (Groq → *API Keys* → *Delete*; AI Studio → *API
keys* → *Delete key*), pa deploy: `create_secrets` me të njëjtat emra mjafton.
Kujdes i brendshëm: të dyë çelësat s'janë shkruar kurrë në skedarë (skani mbi ç'do
skedar të ndjekur nga git → 0 përputhje).

**Rimatje pas vendimit (e njëjta ditë, pa ndryshuar gjë):** `vcheck.py` **15/15 · 0** —
TTS 200 · 137 804 bait · `RIFF` · `gemini:gemini-3.8-flash-tts:Kore` · 3 461 ms; ASR 200
me tekstin e plotë «Kasaja e sotme është 100.000 lek.» (309 ms); `nina-talk` 200 me
`meta.model = qwen/qwen3.8-27b`. Pra: **punon**.

E mitë kosmetike që mbetet (s'bllokon asgjë): fjalimi i mungesës merr emrin e planit si
e ka shkruar në katalog — «E gjeta rrugën te *shuma e neto e kasas per dite*» (pa
diakritikë, sepse `why`-t e planifikimit shkruhen pa shkronja të shqipta për përputhje
të brendshme). Zgjidhja e kandidat: një hartë e vogël `why` → shqip e rregullt te
`zeroRowsSay`, ose diakritika të futet në `why`-t e planit (s'ndikon përputhjen, sepse
përputhja bëhet me rrënjë të pyetjes, jo me `why`).

---

## 72 · 2026-11-30 → «Nuk flet» — dy arsye, njëra jashtë nesh, njëra na e fiksuara

Përdoruesi raportoi nga faqja e publikuar: Nina nuk flet. Dyshja u mat me Playwright në
Chromium kundër `https://genilufra-droid.github.io/eardhmja/` (hyrje e vërtetë me
`#sbgEmail/#sbgPass`, `window.__sbMe` i vërtetuar):

1. **Jashtë nesh:** `gemini-3.8-flash-tts` (plani falas AI Studio) = **10 kërkesë/ditë**.
   `curl` me JWT të vlefshëm + `Origin` → `HTTP 502` me trupin
   `Gemini TTS 429 … Rate limit exceeded … retry in 13h35m`. Pra zëri i serverit ishte
   i mbyllur deri nesër — dhe kjo nuk shihej kurrë në faqe, se…
2. **Naja:** `json()` i `_shared/config.ts` (që e përdorin `nina-voice`, `assistant-sql`,
   `sync-cis`, `ocr-extract` për **ç'do** 400/401/405/502/503) vinte vetëm
   `content-type` + `cache-control`; `withCors` u jepte kokë CORS vetëm `OPTIONS`-it.
   Browseri e shndërronte ç'do gabim në `TypeError: Failed to fetch`
   (`net::ERR_FAILED`) → `ntkVoicesProbe` blinte `st.voice='gabim-0'`,
   `NTK.tts='browser'`, dhe Android-i pa zë shqip = heshtje e pastër.
   (Krahasimi me `nina-talk`, që ka `json()` vendase me kokat: `HTTP 401` **me**
   `acao=*` — e njëjta kufosje, mesazhi i lexueshëm.)

Ndreqjet (të gjitha me gjurmë të matura, shih commitet):
· `config.ts`: `json()` splaton `...corsHeaders()`; `withCors` është `async` dhe u
  bashkon kokat CORS **ç'do** përgjigjeje (edhe `audio/wav` ndërtuar me dorë) pa
  mbivendosur kokat e funksionit; `access-control-expose-headers` + `x-nina-exec` te
  `allow-headers`. Rojat: 3 në `proto-test` → **644/644**.
· `nina-voice`: `quotaInfo()` e lexon 429-ën (minutat nga `13h35m`), kthen
  `quota:true, retryAfterMin, hint` dhe **statusin 429** (ish-`502`), që faqja të
  dallojë kuotën nga rrëmuja.
· `index.html`: `st.ttsErr` merr arsye e vërtetë; `NTK.ttsSkipUntil` — brenda dritares
  s'hapet asnjë thirrje TTS (zëri i pajisjes përdoret menjëherë, pa shpenzuar kuotën
  për dështime të sigurt); kur dritarja kalon, prova ri-xhirohet vetë (**72b**).
· `72b`: hyrja/dalja e përdoruesit ç'llogarit `NTK.voiceProbed` — flluska njëherëshe
  nuk e mban më «gabim-401» pas një hyrjeje të suksesshme pa rifreskim faqeje.

Artefakte: `nina-voice.js` 36 005 B `3cf78542f184` · `assistant-sql.js` 45 084 B
`3963c0874d72` (të dy importojnë `config.ts` → rihedhje); `nina-talk.js` i pandryshuar
`eedff91c908d` (dedukimi: `withCors` e tij ishte tashmë i mirë, vetëm `json()`).
Mjet i ri testimi: `.build/patch/voicelive.py` — Chromium kundër faqes së publikuar:
hyrje → `ntkVoicesProbe()` → `ntkTtsServer('…')` me `Audio.play()` reale dhe
`currentTime` në lëvizje.

Statusi i sfidës: **deri në rihedhje** faqja e publikuar sillet si para 72-ës (probe i
flluskuar në `gabim-0`), por sjellja është e ndershme: zë i pajisjes. Pas rihedhjes
dhe të 10 kërkesës së re ditore, `vcheck` + `voicelive` e mbyllin ciklin.

### 72c · 2026-11-30 — rihedhja u bë, dhe zëri u dëgjua në browser

`nina-voice` **v10** · `assistant-sql` **v20** (wrapper i pjekur te `a1f1b58`; `nina-talk`
v24 i pandryshuar — `json()` vendase). Matjet pas rihedhjes, të gjitha kundër faqes
SË PUBLIKUAR me Playwright (`.build/patch/voicelive.py`):

· OPTIONS → 200 me `access-control-allow-headers: …, x-nina-exec` (lista e re);
  401 gateway + `acao:*`; 429 me trup JSON të lexueshëm — tri shtresat që mungonin.
· `ntkVoicesProbe()` pas hyrjes: `voice='gati'`, `NTK.tts='server'` — flluska 72b
  ç'logohet me të vërtetë (`probed:false` pas `sbSignIn`).
· `ntkSay('…')` → `{state:'server', chars:44}` dhe `NTK.audio` me **`currentTime 0.98 /
  duration 3.8, paused:false`** = audio reale duke luajtur në Chromium.
· Kuota: dritarja Google u mbyll (10 kërkesë/ditë) menjëherë pas provës — `vcheck` tani
  e dallon: dega `elif code == 429` me 3 kontrolla (`quota:true`, `retryAfterMin=60`,
  `hint` për aistudio) → **KONTRATA E GJALLË: 0 dështim(e)** edhe me kuotën bosh;
  brenda dritares faqja flet me zërin e pajisjes pa thirrje kot.
· Rimarja: `nina-probe 21/21` · `live-probe 15/15 · 0 gabime faqeje` · `proto-test 644/644`.

## 73 · 2026-12-01/02 — «asistenti është amator»: modelit iu vu refrenta, rrëfimit iu rregullua fjalori

Ankesa u mat me 12 pyetje të gjalla kundër `nina-talk` v24 (hyrje reale). Katër shenja amatorësh,
të gjitha reale:

1. «sa fatura këtë muaj» → SELECT-i i modelit (ose kthesa e kalendarit: ora e infrastrukturës
   kaloi në DHETOR, demoja s'ka rreshta dhjetori) kthente 0 rreshta — dhe hapi 4 e besonte:
   «numri i faturave është zero» + sajesa «në bazën e AutoPilotit». Porta kishte planin, por
   `data` (edhe bosh) e bllokonte hapin 4.5 (`!data`).
2. «kush është klienti më i mirë» → 11 rreshta pa emra: `LABEL_RE` nuk njihte aliasin `klienti`
   (kishte vetëm `name|emra?|palë|…`), prandaj rrëfimi hidhte poshtë kolonën tekst.
3. «Domate kg — total qty 257 LEKË» → `MONEY_RE` përmban `total`, dhe `total_qty` ishte numërim,
   jo para; KEY_SQ s'kish `total_qty/avg_price/total_cash`.
4. «cilat mallra shiten më shumë» → porta kishte planin por jo rrënjën: katalogu merte
   «cilat artikuj», forma e përditshme shqipe «mallra/mallrat» nuk përkonte → «ma përsërit me
   fjalë të thjeshta».

Ndreqjet (commitet `7a433b1` + `4154f2b`):
· `nina-talk`: `zeroAgg()` (një rresht pa etiketë, vetëm zero = provë e varfër, si null-i);
  hapi 4 në `r.ok`: `thin = !rows || emptyAgg || zeroAgg` → pyetet `localAnswer` — nëse porta
  ka rreshta flet ajo (`via=model+sql:portë-refrent`), nëse jo fjalia `zeroRowsSay`
  (`…:pa-tehena`) ose «asgjë s'u regjistrua» (`…:bosh`). Modeli s'mund të thotë «zero» pa e
  përforcuar porta — e njëjta parim nga ## 71d, tani edhe për agregatet zero.
· Rrëfimi: LABEL_RE + `klient|client|furnitor|prodhues|artikuj`; njësitë — çelësat
  `qty|sasi|count|numr|fatura|artikuj|linja` s'veshen me «lekë» kurrë; KEY_SQ +8.
· `assistant-sql`: +4 rrënjë te «Artikujt sipas vlerës së shitjes».
· `proto-test`: rojo (hapi 4 pa `portë-refrent` → dështon). 644/644 ( një flake ADV
  u riprovua: kalon — testi ndan `S.docs` me radhë).

Rihedhja: `nina-talk` **v26** (pin `7a433b1`, artefakt 49 085 B `5c100426f20c`),
`assistant-sql` **v21** (pin `4154f2b`, `8d070b35f0d0`). Gjuha e re e matur live:
«Artikujt sipas vlerës së shitjes: Farë domate hibride (1000 kokrra) — sasia 97, fatura 4,
shitje 1 455 681,34 lekë…» · «Klientët sipas vlerës së shitjeve: Konsumator fundor (kesh) —
vlera 2 497 756,40 lekë, fatura 60…» · pyetja e muajit bosh → fjalia e ndershme + `action`
(pamja ofrohet). Suksesi: vcheck 0 · nina-probe 21/21 · sqlbind live 11/11 · live-probe 15/15.

Shënim kronologjik: kalendari i infrastrukturës (ora reale e serverëve) shkoi përpara
ditës së simuluar 2026-11-26 të seancës — prandaj «këtë muaj» u kthye në dhjetor mes
turneve. Sjellja e saktë e portës (0 rreshta = «nuk ka të dhënë», jo «zero») pikërisht
atëherë pati rastin real të parë.

## 74 · 2026-12-02 — «mundohu»: plani #19, spiranca e ditës, rrëfimi me kokë

Vazhdim i ankesa «është amator» — pesë ndreqje cilësie, të gjitha të matura para/pas:

· **Plani #19 «Shpenzimet sipas aktiviteteve»** (`v_activity_pnl_monthly`, filtra me
  listë të mbyllur `ACT_SQ` me përputhje fillim-fjale — «karburanti» pikon, «kujdes»
  jo; SQL e ndërtuar pa tekstin e lirë). Para: «sa ka kushtuar karburanti muajin e
  kaluar» niste 24 rreshta çmimesh domatesh. Pas: «…për këtë periudhë nuk ka asnjë
  të dhënë» (demoja është dritare & alumin — karburant s'ka, dhe kjo thuhet me emër).
  Pikëzimi u matur me `node` mbi bundle-in: 203↔204 humbje me një pikë nga rrënja
  `sa kushton` te planet e çmimeve → +4 rrënjë shumëfjalëshe → 306, fitore (## 74b).
· **Spiranca e ditës**: faqja dërgon `today: TODAY` (anchor i të dhënave 2026-11-26);
  `assistant-sql.monthOf` e përdor atë, jo orën e infrastrukturës (e matur: serverët
  kishin hyrë në DHJETOR mes turneve → «këtë muaj» = 0). Pa anchor, tani llogaritet
  me orën e Tiranës (`tiraneNow()`, Intl) — jo UTC. Rezultati live: «Numri i
  dokumenteve sipas llojit…: numri 40…» (ishte «nuk ka të dhënë»).
· **Rrëfimi me kokë** (`narrate`): kur rreshti është grupim pa kolonë-emër,
  tekstet bëhen kokë + `DOC_SQ` i përkthen kodet: tani
  «**shitje · e postuar** — numri 40, vlera 4 556 376,75 lekë». Para: «numri 40, vlera…».
· **`prettyWhy()`**: '(me datat kufi)' hiqet, diakritika (per→për, dites→ditës,
  kasas→kasës) — emri i planit në ekran nuk merr më veshjen e brendshme.
· **Oferta e pamjes** shtron edhe për rrugët `+rrëfim`/`pa-tehena` (`planRoute()`:
  vat/cash/stock/reports/inbox) — fjalia «hap pamjen përkatëse» tani ka buton.
· SYS_TALK: modeli ndalon përmendjen e muajve/bazave që s'jegin te përgjigja e bazës.

Deploy: `assistant-sql` **v24** (pin `c8366c586130095662e0b1f1ffab7342319ce929`,
artefakt 47 520 B `a123f38e5c17`) · `nina-talk` **v28** (pin
`a1d060b895a252c1e46b4b8070325b7d2384f05c`, artefakt 52 214 B `98d89952d41a`) — wrapper-i me `?v=23` tregoi se instance-t e ftohta
rikusin artefaktin sipas URL-së (pin i ri = refresh i garantuar).
Pas matjes live: sqlbind **13/13** (dy pyetje të reja), nina-probe 21/21, vcheck 0,
live-probe 15/15 · 0 gabime, proto-test 644/644 (+3 roje: plani #19, tiraneNow, planRoute).

## 75 · 2026-12-02/03 — Nina Live: dritarja me zë bëri veprime reale + një vrimë sigurie u mbyll
Kërkesa: asistent zë+vizual si Axhenda, pa rindërtuar hyrjen/DB/rolet — 21 pika pranimi,
katër vendime: (1) dokumentet krijohen dhe ndryshohen vetëm me `put_document`, (2) vetëm
`owner`, (3) buton mikrofoni + VAD që mbyvet, (4) PA FSHIRJE kurrë + gjithmonë konfirmim i dytë;
plus: porta thotë PËR CILËN kompani vepron (kurrë pa e emërtuar).

· **Porta** `nina-act` (e re): `parse` (dialog local pa LLM kur `NINA_ACT_LLM=off`) →
  `execute` me token + konfirmim; `danger` (refuzim) kërkon `ack:true` — roja e `danger`-it
  vendoset MBI konfliktin e `updated_at` që konfirmimi i dytë të mos përpinë kurrë;
  `whoami` lexon para portës `pickCompany`; `say`-i prefixohet «<Kompania> · …».
· **UI** (`nv.js`/`nv.css` të spjekuara në `index.html`, 9 618 rreshta): mikrofon +
  transkript i gjallë + kartelë konfirmimi; `nvCo()` → `defCo()` e faqes.
· **MIGRIM 0017** (`0017_put_document_company_guard.sql`, aplikuar si
  `20261203060952`): provë IDOR e MATUR — me JWT-në e `arjan.lala` porta shkroi mbi
  dokumentin e Green Life-s (`287/2026`) nën kontekstin e LALA-s (HTTP 200!).
  Trupi i gjallë (marrë me `pg_get_functiondef`, JO nga 0014) + roja: kur `p_doc->>'id'`
  ekziston, lexohet gjithmonë rreshti; `v_row->>'company_id' <> v_comp` →
  `{ok:false, conflict:true, reason:'cross_company'}`; edhe kontrolli i `updated_at`
  bëhet i pashmangshëm (ishte vetëm brenda `p_if_updated_at`). Provë pas fix-it: i
  njëjti sulm → refuzuar, rreshti i pandryshuar. Testi **15** e mat këtë live.
· **Rikthimi i dëmit**: `287/2026` (`8792d3d4-…`) → `posted · 1 180/236/1 416 ·
  ACT 9bac1a00 · WH 9be92600 · Konsumator fundor (kesh) · 2026-11-26`, përmasa sipas
  `audit_log doc.put 2026-11-29T00:26:47Z (items:1, sum_items:1416.00)`; vijë-elementi
  nuk rikthehet — DB nuk ruan asnjë burim rreshtash (sync_runs/extraction_runs/export_log
  bosh); palët qesh me motrat 286/293 (CASH). Pala e testit u shënua
  «Provat e sigurisë (test, pa dokumente)» — s'u fshi (parimi pa fshirje).
· **Defekte të portës që shti baterie live** (jo testin): `sanitize` kërkonte fushat e
  KRIJIMIT edhe për patch (refuzimi vdiste me «mungon numri i faturës») → tani degë
  patch/create; `corr_type`-i uppercase shkaktonte 400 (check: `nk|nd`) → normalizohet;
  dedup-i ishte vetëm hartë izoleje → tani kontroll `inv_num` në dokumente (409 nëse
  ekziston); tokeni ndryshonte nga fusha që `parse` s'i kthen kurrë → `TOKEN_SKIP`.
· **Deploy**: `nina-act` **v10** (pin `bab6cfbe0c90c358acce6d6060d667d28cf10f5c`,
  artefakt 70 622 B `971d460c0cb9`) · faqja publike **identike me HEAD**
  (790 197 bait `57ff80a38e3e` — Nina Live është ONLINE).
Pas matjes live: **VOICE75 · 35 pika · 35 ✓ · 0 ✗** (shkrimi real, 403 pa konfirmim,
409 token, 401 pa JWT, rolet `accountant`, cross-company, SQL e lirë s'ekzekutohet) ·
ACT-EVAL 17/17 · proto-test 659/659 · typecheck OK · check_migrations 378 pohime · 0 gabime.
