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
node tests/proto-test.mjs                         # 489 pika · 489 · 0

# mbi instancën (pas deploy-it të migrimeve)
psql "$SUPABASE_DB_URL" -f supabase/tools/rls_selftest.sql
#   ose, pa psql: dërgo përmbajtjen e skedarit te Dashboard → SQL Editor
```
