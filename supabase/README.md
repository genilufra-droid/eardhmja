# AutoPilot Faturash — shtresa Supabase

Kjo direktori bën të mundur që prototipi një-faqësh (`../index.html`) të punojë me një
bazë reale Postgres, **pa e zëvendësuar menjëherë** dhe **pa dy motore logjike**:

* `migrations/` — skema (21 tabela · 8 pamje · 1 matview, të numëruara mbi instancën) e ndarë në shtresa me rend logjik;
* `seed.sql` — e njëjta të dhënë demo që prodhon `generate()` i prototipit (e gjeneruar, jo e kopjuar);
* `functions/` — 3 Edge Functions (Deno/TS) + `_shared` i përbashkët;
* `config.toml` — ç'do funksion me `verify_jwt = true`, seed i aktivizuar;
* `tools/` — validuesit që xhirohen nga sama e testeve (pa Postgres).

Lidhja me faqen bëhet me **hidratare**: leximi nga Postgres mbush `S.*`
(`documents`, `receipts`, `moves`, `articles`, `batches`, `camp`, `audit`), pastaj e
njëjta logjikë ekzistuese (114 raportet, TVSH, përputhjet, Bordi) i lexon ato.
Pa konfigurim faqja sillet 100 % offline; me konfigurim të dhënat vijnë nga baza
nën RLS. Zëvendësimi i `scopeDocs`/`sums` me query direkte do sillte dy burime
shumash që mund të mos bien dakord — kjo është arsyeja pse nuk u bë.

## 1. Përmbajtja

| Skedari | Ç’është | Pse |
|---|---|---|
| `migrations/0001_tables.sql` | 3 enum + 21 tabela + indekse bazë + trigger-i `intercompany` | forma e të dhënave |
| `migrations/0002_semantic.sql` | `mv_activity_pnl_monthly` + 6 pamje (raportet 1-114) | UI/raportet lexojnë këndej |
| `migrations/0003_indexes.sql` | 10 indekse për pyetjet e nxehta | performancë |
| `migrations/0004_rls.sql` | 20 tabela me RLS · 22 me politika (lexim + shkrim) | izolimi sipas kompanisë |
| `migrations/0005_auth_helpers.sql` | `is_service()`, `is_member_of()`, `writable_roles()`, `storage_company_of()`, `handle_new_user()` | baza e autorizimit |
| `migrations/0006_rls_writes.sql` | INSERT/UPDATE/DELETE për 11 tabela (31 politika) me nga `*_write`/`*_insert` | pa to UI-ja vetëm lexon |
| `migrations/0007_views_member.sql` | 8 pamje (6 raportet + `v_activity_pnl_monthly` mbi matview + `v_stock_legacy_orphans`), secila me `is_member_of` | pamja kalon RLS-në e tabelës |
| `migrations/0008_storage.sql` | bucket `docs` (8 MiB, jpg/png/webp/pdf) + 4 politika | fotot për OCR |
| `migrations/0009_grants_ops.sql` | granta, roli `assistant_readonly`, cron (rifreskim 15' + sync 30') | akses & automatizim |
| `migrations/0010_assistant_sql.sql` | `public.ai_query()` — SELECT i pastër, invoker, kufi rreshtash | dera e asistentit |
| `migrations/0011_realtime.sql` | publikimi `supabase_realtime` (13 tabela) + 2 politika për `realtime.messages` (kanalet private) | kohë-real me ndarje kompanie |
| `migrations/0012_market_fiscal.sql` | `documents.fic` → `text`; 8 kolona të reja (korrigjuese, `pay_state`, radha fiskale); tabela `cash_days` me RLS 4 politika + kohë-real; `cash_writable()` (kasieri e hap arkën); `v_vat_month` pa dyfishim të përmbledhjes + `n_iic_bad`/`n_pay_unknown` | pariteti me tregun (§10) |
| `functions/sync-cis/` | CIS → `documents`/`document_items` + `sync_runs` + `audit_log` | mbledhja |
| `functions/ocr-extract/` | Storage → sha256 → vision-LLM → validim → CIS lookup → autonomies | regjistrimi i skanuar |
| `functions/assistant-sql/` | pyetje shqip → SELECT (plan lokale pa LLM) → rreshta | raportet e pyetura |
| `functions/_shared/` | `config`, `auth`, `admin`, `normalize`, `easypos`, `cis-lookup`, `vision`, `types` | logjika e përbashkët |
| `tools/check_migrations.py` | 13 blloq kontrollesh statike (34 pohime gabimesh: struktura, varësi, kontrata roleje, emra politikash, RLS, 1:1 me app-in, seed FK) | verifikim pa server |
| `tools/typecheck.sh` | `deno check` ose `tsc -p functions/tsconfig.json` | verifikim tipeve |

## 2. Burimi i skemës (mos i edito me dorë)

`0001`–`0004` janë **të gjeneruara** nga blloku `SQL_SCHEMA` i `index.html`, me
7 korrigjime të deklaruara në `.build/schema_fixes.py`. Rregulli:

```
ndrysho SQL_SCHEMA (ose shto një FIX të arsyetuar)  →
python3 .build/mkappschema.py --from-app            →  bllokun në .build/0001_init.sql
python3 .build/split-schema.py                      →  0001..0004  (71 pohime: enum, tabela, pamje, indekse, RLS-lexim)
python3 .build/supabase-extra.py                    →  0005..0010 (gjeneruesi me dorë)
python3 .build/mkappschema.py                       →  .build/app_schema.sql (për UI-në)
python3 supabase/tools/check_migrations.py          →  0 gabime (dhe 1:1 e verifikuar)
node .build/mkseed.mjs                              →  supabase/seed.sql
```

`check_migrations.py` dështon nëse `SQL_SCHEMA` dhe migrimet devijojnë përveç FIX-ve
të deklaruara — kjo mban një burim të vetëm dhe e bën ç'do ndryshim të parregullt të gjurmueshëm.

Shtatë korrigjimët (pa to `db push` dështon ose RLS-s’i mungon kuptimi):
1. `references users` → `references auth.users` (4 herë; `users` pa skemë = 42P01)
2. `intercompany` nga `generated always` → `boolean not null default false` (trigger-i nuk e shkruan dot një kolonë GENERATED)
3. `stock_movements.move` check: +`count,transfer,return,scrap,stockout` (prototipi prodhon 8 lloje)
4. `memberships.role` check: `owner,manager,accountant,warehouse,cashier,marketing` (check-i vjetër përmbante `activity_manager`, që asnjë përdorues e ka)
5. `articles.legacy_code text` + unique — lidh kodet e prototipit me master-in (`v_stock_legacy_orphans`)
6. `documents`: `unique nulls not distinct (company_id, fic)` → `unique (company_id, fic)`
7. `counterparties.nipt` dhe `articles.barcode`: të njëjtin zëvendësim

6-7 janë vendim nga matja mbi të dhënat reale: 35/253 dokumente s’kanë FIC dhe
11/27 artikuj s’kanë barkod — me `NULLS NOT DISTINCT` të dytët në çdo grup
refuzoheshin me 23505. Dedup-in e bën `sync-cis` (që kërkon FIC) + `v_open_exceptions`.

## 3. Deploy

```bash
supabase new autopilot            # projekti i RI; "arkiva" ekzistuese nuk preket
supabase link --project-ref <ref>
cp supabase/config.toml .         # (nëse dëshiron të njëjtat cilësime lokale)
supabase db push                  # 0001..0010
psql "$PG_URI" -f supabase/seed.sql   # vetëm për demo; për prodhim hyr nëpër sync-cis

supabase secrets set \
  EASYPOS_BASE=https://cloud.easypos.al \
  EASYPOS_TOKENS='K94431401T=<token c1>,M24404401R=<token c2>' \
  CRON_SECRET=<vendos një vlerë> \
  LLM_API_URL=… LLM_API_KEY=… LLM_MODEL=…
supabase functions deploy sync-cis ocr-extract assistant-sql
```

Hapat me dorë, të matur mbi instancën (26-11-2026):
* **extensions: s’ka nevojë** — 0009 i aktivizon vetë me `create extension if not exists`
  brenda blloqeve të mbrojtura; në `autopilot` dolën `pg_cron`, `pg_net`, `supabase_vault`
  (`select extname from pg_extension`) dhe `cron.job` regjistroi `refresh-mv-pnl`.
  Pa to, 0009 bën vetëm `raise notice` (nuk e ndal migrimin).
* **`<PROJECT_REF>`** te blloku `cron.schedule('sync-cis', …)` i `0009_grants_ops.sql`:
  ose zëvendësoje (dhe vendos secretin `svc_key` në Vault), ose lëre siç është — atëherë
  `sync-cis` thirret nga scheduler i jashtëm. Ky është edhe arsyeja e 2 paralajmërimeve
  të validuesit (`placeholder që duhet zëvendësuar: <PROJECT_REF>`).

`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL` dhe
`SUPABASE_JWKS` i provisionon vetë platforma (në `autopilot` u numëruan 7 sekrete të
paracaktuara) — mos i ripërsërit në `secrets set`. Nga kodi (`_shared/config.ts`) **vetëm
`EASYPOS_BASE` është i detyrueshëm** (hedh `Mungon sekreti EASYPOS_BASE`); pa
`EASYPOS_TOKENS` / `CRON_SECRET` / `LLM_*` funksionet degëzojnë qartë (403 për cron pa
sekrete, `assistant-sql` vetëm me 7 planet lokale). `CIS_PAGE_SIZE` (200),
`OCR_MIN_CONFIDENCE` (0,97) dhe `OCR_MAX_PAGES` (3) kanë vlera të paracaktuara.
Tokenët ruhen **vetëm** si sekrete; `companies.easypos_token_ref` mban *emrin* e sekretit.
Pa token funksionet kthejnë tekst qartësisht dhe faqja vazhdon me simulimin lokal.

## 4. Lidhja me faqen

Konfigurimi zbulohet me radhë (parakuptohet pa pyetur, pa hyrje në `localStorage`):

1. `window.__AUTOPILOT_SB` — injeksion nga host-i (test/vegla);
2. `<script type="application/json" id="autopilot-sb-config">` brenda `index.html` — lexohet
   sinkron, prandaj hidratare ndodh që në gjendjen e parë (dhe punon edhe me `file://`);
3. `./autopilot.supabase.json` pranë `index.html` — `fetch` relativ me `cache: 'no-store'`,
   i njëjti skedar që mban faqja e hostuar;
4. `localStorage['autopilot_sb']` — ç’ruan kartela me `sbSet(...)`.

Forma (e njëjta për të katrat):

```json
{ "url": "https://<ref>.supabase.co", "anonKey": "sb_publishable_…",
  "ready": ["documents"], "autoload": false }
```

* `ready` = tabelat ku migrimet janë zbatuar PLOTËSISHT. Hiq një tabelë nga lista →
  ajo tabelë mbetet lokale. Kjo lejon migrim gradual (hapi 1: vetëm `documents`).
* `cash_days` (0012) u shtua te `ready` **pasi** u aplikua migrimi live (2026-11-27):
  radha e saktë është gjithmonë «migrimi → lista», sepse `sbLoad()` e thërret çdo tabelë
  nga lista dhe një tabelë që s'ekziston jep `42P01 relation "cash_days" does not exist`
  (e matura para aplikimit). Hiqja e një tabele nga lista = kthim mbrapsht pa prekur
  faqen: ajo tabelë mbetet lokale.
* `autoload: true` bën `sbLoad()` nëse ekziston sesion; `false` ( parazgjedhja jonë) e lë
  faqen prototip derisa dikush të shtypë butonin — pa sesion, RLS-ja jep 0 rreshta.
* UI: pamja **Migrimi** ka kartelën "Shtresa e të dhënave" me `⟳ Faro nga Supabase`,
  `⇅ Sync CIS (Edge Function)`, `✓ Test RLS me 2 përdorues`, rreshtin
  `email + fjalëkalimi → Hyr / Dil` (`auth.signInWithPassword`) dhe një fushë konfigurimi JSON.
* Kyçi verifikohet në hyrje: `sb_secret_…` ose një JWT me `role=service_role` refuzohen
  (`sbCheckKey`), sepse faqja e hostuar e ka burimin publik.
* API publike: `window.AutoPilot.supabase = { cfg, set, on, load, write, call, status, mapDoc, … }`.

## 5. Identiteti dhe RLS

| Shtresa | Ç'bën |
|---|---|
| Supabase Auth | identiteti (`auth.users`); `handle_new_user()` (0005) krijuan `user_profiles` |
| `memberships` | përdorues ↔ kompani (+ rol, + aktivitet/depo me kufizim) |
| `is_member_of(cid, roles[])` | `security definer`, `stable` — përdoret nga politikat DHE nga pamjet |
| `writable_roles()` / `stock_writable()` / `marketing_writable()` / `production_writable()` | rolet e shkrimit sipas fushës (magazinieri shkruan prurjet, jo faturat) |
| `is_service()` | vetëm `service_role` (Edge/cron); klienti normal gjithmonë `false` |
| RLS në 20 tabela | lexim sipas anësisë; shkrim sipas rolit; fshirje vetëm `owner` |
| 7 pamje | të gjitha filtruara me `is_member_of` (pamja e kalon RLS-në e tabelës!) |
| Storage `docs` | `public.storage_company_of(name)` — përdoruesi i c1 s’ngarkon te c2 |
| `mv_activity_pnl_monthly` | `revoke` nga `anon`/`authenticated`; lexohet vetëm nga `v_activity_pnl_monthly` |
| `ai_query()` | vetëm SELECT, pa pikëprerje, invoker, LIMIT i detyrueshëm; `authenticated` + `service_role` |

`counterparties` është **e përbashkët** mes kompanive (dedup sipas NIPT), prandaj nuk ka
`company_id`. Ndaj politikimet e saj në 0006 janë me tri nivele:
* lexim `using (true)` për `authenticated` — emrat/NIPT e furnitorëve janë publikë në NSLF;
* `insert` me `writable_roles()` (kush e regjistron faturën shton palën);
* `update`/`delete` vetëm për **pronar** të një kompanie (`role = 'owner'`) — riemërimi ose
  bashkërendimi i një pale prek të gjitha kompanive të grupit, dhe `v_stock_legacy_orphans`
  po ashtu filtrohet nga anësia që pamja të mos lekurojë RLS-në.

Nëse duhet ndarje e rreptë midis klientëve të differentë (multi-tenant si SaaS), shto
`company_id` në `counterparties` dhe zëvendëso `using (true)` me filtër anësie.

### Testi i identitetit: `tools/rls_selftest.sql` (tani i ekzekutuar)

Hapat manualë që ishin lista më parë janë kodifikuar në një skedar të vetëm dhe
janë bërë mbi instancën reale:

```bash
psql "$SUPABASE_DB_URL" -f supabase/tools/rls_selftest.sql   # 1 rresht për kontroll
```

Fut 4 përdorues në `auth.users` + 2 kompani + dokumente/pranime/lëvizje me
etiketë `SELFTEST`, i kontrollon të gjitha brenda **një deklarate** (ndërrimi i
rolit me `set local role` + `request.jwt.claims`, që është pikërisht rruga e
PostgREST me JWT reale), pastaj fshin çdo gjë — prandaj mund të përsëritet.
Grupet: `I*` hapi i trigger-it · `R*` izolimi mes kompanive · `M*` rolet ·
`A*` pa identitet/pa anëtesi · `Q*` `ai_query` · `K*` kufizimet e skemës që
ndonjë prototipi · `G*` shërbësja + gjurma · `S*` struktura live kundrejt skedarëve.

Rezultati mbi `autopilot` (Postgres 17.12): **45 kontrolle · 45 kaluan · 0 dështuan**.

Dy gjëra që i provon vetëm ky test, jo validuesi statik: `handle_new_user()`
(trigger mbi `auth.users`) punon me metadata-n e Auth-it, dhe `anon` refuzohet
me 42501 nga grant-et (`revoke all … from anon`), jo nga RLS.

**Pas çdo ngarkese të re:** `refresh materialized view public.mv_activity_pnl_monthly;`
— pa të, `v_activity_pnl_monthly` kthen 0 rreshta edhe kur `documents` është plot
(kjo e bëri R4 të dështonte në provën e parë). `REFRESH … CONCURRENTLY` kërkon
indeksin unik `mv_pnl_month_key` dhe nuk lejohet brenda transaksionit (0A000);
`pg_cron` e bën vetë çdo 15 min — në instancë `cron.job` tregon `refresh-mv-pnl`.

## 6. Verifikimi që ekziston KËTU (dhe ç’është bërë mbi instancën)

```bash
python3 supabase/tools/check_migrations.py --verbose   # 13 blloq · 34 pohime gabimesh
node .build/pgparse.mjs                                # 177 pohime me gramatikën reale
./supabase/tools/typecheck.sh                          # deno check ose tsc --noResolve
node .build/mkseed.mjs --check                         # numrat e seed-it = gjendja e app-it
```

Të gjena dhe të ndrequra gjatë ndërtimit (secila do e thyente deploy-in):
`GRANT/REVOKE … ON MATERIALIZED VIEW` (jo gramatikë Postgres — emri pa fjalëkyç),
`raise notice '… s’aktiv …'` (thonjëzë që hapte string-un), kolonat e rreme
(`sync_runs.rows`, `audit_log.user_id`, `v_open_exceptions.amount`), literalë UUID
pa thonjëza në seed, `INSERT pa SELECT paraprak` në vend të SELECT-paraprak në `sync-cis`,
dhe tri kufizimet `NULLS NOT DISTINCT` (§2).

### Deploy i bërë (26-11-2026)

Projekti `autopilot` (`uqwcccvhihwzegntoikj`, eu-central-1, **Postgres 17.12**):
**12/12 migrimet (0001–0012) janë të aplikuara** pa asnjë redaktim manual (i fundi: 0012 · pariteti me tregun) dhe historiku
`supabase_migrations.schema_migrations` (`select count(*) …` = 10). Struktura live
përputhet me skedarët: 21 tabela · 8 pamje · 1 matview · 47 politika publike ·
4 politika Storage · 10 funksione · **21/21 tabela me RLS** · indeksi unik
`mv_pnl_month_key` · bucket `docs` me kufi 8 MiB · `pg_cron` aktiv me punën
`refresh-mv-pnl @ */15 * * * *`. `select * from public.rls_selftest()` →
**45 kontrolle · 45 kaluan · 0 dështuan**, dhe testi la 0 rreshta pas vetes.

### Dy defekte që s’i kapi asnjë kontroll lokal — i zbuloi vetëm ekzekutimi

1. **`42710 · policy "prod_write" for table "production_orders" already exists`.**
   0004 krijon `prod_write` për `update`; 0006 krijonte `prod_write` për `insert`.
   Emri i politikës është unik **për tabelë**, jo për komandë — ndryshe nga
   indekset, ku emrat e përsëritur janë rutinë. Rregulli 5c i validuesit tani
   kontrollon çdo çift (tabelë, emër) nëpër të 11 skedarët.
2. **`goods_receipt_lines` kishte 2 politika pa `enable row level security`.** RLS
   aktivizohet për tabelë, jo për politikë: pa të, politikat ishin kod i vdekur
   dhe linjat e pranimeve të c1 lexoheshin nga klienti c2. Rregulli 5b kërkon tani
   që çdo tabelë me politikë të ketë `enable`; R9 i testit e mat në instancë
   (para ndreqjes kthente 2 rreshta, tani 0).

Të dyja u ndreqën në gjeneruesin `supabase-extra.py` dhe migrimet u rigjeneruan.

**Ç’verifikohet këtu:** gramatika e të 177 pohimeve (parseri real i Postgres), struktura
dhe varësia mes shtresave, kontrata e kolonave/roleve midis skemës, app-it dhe seed-it,
1:1 midis `SQL_SCHEMA` dhe migrimeve, tipet TS të Edge Function-evet.

**Shtresa e klientit** (skeda `Shtresa e të dhënave` te Migrimi) mbulohet nga suita e
prototipit: `node tests/proto-test.mjs` → 487 pika, prej të cilave 40 për shtresën
(inertia pa konfigurim, refuzimi i konfigurimit të pavlefshëm, hartimi rresht→`S.*`,
gatimi i `ready` për shkrimet, forma e thirrjes te Edge Function, dhe çdo kolonë e
`select`-eve të shtresës ekziston në skemë).

**Ç’s’verifikohet këtu:** asnjë thirrje HTTP te Edge Function-et me JWT të
vërtetë (funksionet nuk janë dërguar ende), asnjë imazh real nëpër `vision.ts`,
asnjë dokument nga easyPos Cloud (token-at mungojnë → Spike J0 i bllokuar),
dhe asnjë ngarkesë e `seed.sql` mbi instancën (zgjedhja: vetëm struktura).
(sandbox pa root, pa server, pa rrjet për `apt`). Pra: konfirmohet gramatika,
struktura, varësia mes skedarëve, kontrata e kolonave/roleve dhe tipet TS —
**jo** sjellja runtime e RLS/trigger/Storage. Hapi i parë kur ta hash
`db push` në projekt: sekenca e 6 testeve të §5.

## 7. Rendi i miratimit (i njëjti që ka brenda vetes faqja, pamja Migrimi)

0. **Spike J0** — për 1 kompani-muaj: sa fatura furnitorësh ka CIS kundrejt sa ka
   regjistruar kontabilistja. Diferenca = vlera e provuar para ç'do zhvillimi tjetër.
1. Vetëm lexim: `documents` + `counterparties` + `articles` (`ready` e ngushtë).
2. Hyrjet e magazinës (`goods_receipts`) me `ocr-extract` në `review` (autonomia L1).
3. Regjistrim automatik aty ku ∑ përputhet dhe FIC ekziston (L2).
4. Pagesa/rireshtimi nëpër të njëjtat funksione; audit i detyrueshëm (asnjë efekt
   tatimor pa `audit_log` + `extraction_run`).

Kufizimet e njohura (të ndershme): `stock_movements.article_id` është `text`
(kod trashëgimie, jo uuid) — lidhet me `articles.legacy_code` dhe matur nga
`v_stock_legacy_orphans`; për t'a ngritur: `alter table stock_movements
alter column article_id type uuid using (…)`. `assistant_readonly` (0009)
krijohet pa fjalëkalim dhe pa `login`.

## 7b. Realtime (0011) — kanali është çelës, jo tabelat

- Publikimi `supabase_realtime` mban 13 tabela (menaxhohet nga 0011, idempotent).
- Hyrja në kanal mbyllet/hapet nga dy politika mbi `realtime.messages`; tema duhet të jetë
  `autopilot:<company uuid>`. Klienti: `client.channel('autopilot:' + companyId, { config: { private: true } })`.
- `record`-i dërgohet vetëm për rreshtat që RLS u jep të njëjtit përdorues; filtri sipas
  kompanisë bëhet në klient (`sbRtEvent`) sepse një anëtar i shumë kompanive i she të gjitha.
- Testi i mbi instancën: `DEMO_PW='…' node .build/realtime-tenant.mjs` → 14/14 (Detajet: `DEPLOY-LOG.md` §43).

## 8. Hostimi: GitHub Pages — **online**

Faqja: <https://genilufra-droid.github.io/eardhmja/> (repo `genilufra-droid/eardhmja` · `main` ·
rrënja e repo-s · u verifikua `404` për `supabase/*`). Rezultatet e plota të matur janë te
`DEPLOY-LOG.md` §41 dhe te `../README.md` §1.

Faqja e plotë (`index.html`, 465 629 kark + 6 asetete markë; 10 skedarë · 836 060 kark gjithsej) shërbehet direkt nga rrënja e repo-s; skema,
migrimet, `seed.sql`, testet dhe gjeneruesit jetojnë në të njëjtën repo por **përjashtohen
nga faqja** me `_config.yml` (`exclude:`), që `…/supabase/migrations/0001_tables.sql` të mos
shkarkohet nga kushdo. Urdhërat e shtytjes dhe tabela e rezultateve E2E janë te
`../README.md` §1–§3; gjurmi i matur hap pas hapi është te `DEPLOY-LOG.md` §28–§37.

Pika që ndikojnë te kjo direktorë:

| Ç’duhet ditur | Implikimi |
|---|---|
| SDK vijon nga `../vendor/supabase-2.45.0.js` (UMD i vinçuar nga `npm pack`) | faqja punon pa CDN dhe pa internet të jashtëm; CDN-të janë vetëm rrjedhës |
| `../autopilot.supabase.json` përmban **vetëm** kyçin publishable | nuk ka asnjë sekret në repo; `sb_secret_…`/`service_role` refuzohen nga kodi |
| Hyrja bëhet me përdorues `auth.users` + rresht në `public.memberships` | pa hyrje: `anon` → `401 · 42501 permission denied` (në qëllim) |
| `POST /functions/v1/sync-cis` → `404 NOT_FOUND` (i matur 27-11) | Edge Function-at s’ janë deployuar ende → §0 Spike J0 |
| `git ls-remote https://github.com/…` kalon nga sandbox-i, por `db.<ref>:5432` → `ENETUNREACH` | verifikimet online bëhen me REST/Auth (`*.supabase.co`), jo me `psql` |


> **Rregullimi i historikut (2026-11-27):** tabela `supabase_migrations.schema_migrations`
> kishte 10 rreshta (0011 mungonte) → tani **12**, me `name` = emri i skedarit dhe
> `statements` = tregues i skedarit burim. Pa to, një `supabase db push` do t’i ribëntë
> 0011/0012 (pohimet janë `if not exists`, prandaj s’ka dëm, por regjistrimi duhet të
> pasqyrojë gjendjen reale).
