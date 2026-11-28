-- ═══════════════════════════════════════════════════════════════════════════
-- supabase/tools/rls_selftest.sql — prova e identitetit mbi Postgres REAL
--
-- Ç'do të thotë "kaloi": RLS + grant-et + pamjet + matview + Storage sillen siç
-- i kemi premtuar, me dy përdorues realë. Nuk duhet JWT i vërtetë: auth.uid() lexon
-- request.jwt.claims, që është pikërisht GUC-ja që PostgREST vendos nga JWT.
--
-- Ekzekutim:  psql "$DB_URL" -f supabase/tools/rls_selftest.sql
--            ose flijo gjithë përmbajtjen te Dashboard → SQL Editor → Run.
-- Pas lënien: ASGJË — të dhënat e testit fshihen në fund të funksionit.
-- Rezultati: 1 rresht për kontroll; kaloi=false tregon çfarë s'po ndodh.
--
-- Rekap: ndërrimi i rolit bëhet me `set local role` brenda një deklarate të vetme,
-- ndaj kthehet vetë në fund të transaksionit — nuk e lekuron sesionin e përbashkët.
-- ═══════════════════════════════════════════════════════════════════════════

-- grumbullues i rezultateve: funksion i pastër, pa tabela (përndryshe rolet e
-- kufizuara nuk mund të shkruanin në të)
create or replace function public._st_add(acc jsonb, k text, ok boolean, d text)
returns jsonb language sql stable as $h$
  select acc || jsonb_build_array(jsonb_build_object('k', k, 'ok', ok, 'd', d));
$h$;

create or replace function public.rls_selftest()
returns table (kontrolli text, kaloi boolean, detaji text)
language plpgsql
as $st$
declare
  u_own1 uuid := 'a1a1a1a1-0000-4000-8000-000000000001';  -- pronar i c1
  u_own2 uuid := 'a2a2a2a2-0000-4000-8000-000000000002';  -- pronar i c2
  u_wh   uuid := 'a3a3a3a3-0000-4000-8000-000000000003';  -- magazinier i c1/w1
  u_fri  uuid := 'a4a4a4a4-0000-4000-8000-000000000004';  -- pa asnjë anëtesi
  c1 uuid; c2 uuid; a1 uuid; w1 uuid; cp1 uuid; d1 uuid; d2 uuid; d3 uuid; gr uuid;
  fic1 uuid := 'f1c0f1c0-0000-4000-8000-000000000001';
  n int; ok boolean; msg text; res jsonb := '[]'::jsonb;
begin
  -- ── pastrim i ekzekutimeve të mëparshme ──
  begin
    delete from stock_movements    where article_name = 'SELFTEST artikull';
    delete from goods_receipt_lines where name = 'SELFTEST artikull';
    delete from goods_receipts     where note = 'SELFTEST';
    delete from document_items     where name = 'SELFTEST artikull';
    delete from audit_log          where action = 'selftest';
    delete from sync_runs          where endpoint = 'selftest';
    delete from documents          where inv_num like 'SELFTEST%';
    delete from counterparties     where name = 'SELFTEST partner';
    delete from memberships        where user_id in (u_own1, u_own2, u_wh, u_fri);
    delete from user_profiles      where user_id in (u_own1, u_own2, u_wh, u_fri);
    delete from auth.users         where id in (u_own1, u_own2, u_wh, u_fri);
  exception when insufficient_privilege then
    res := public._st_add(res, 'S0 · të dhënat e testit u pastruan', false,
      'rolli aktual s’mund të fshijë nga auth.users');
  end;

  insert into companies (name, nipt) values ('SELFTEST SH.P.K. (c1)', 'K99999999T') returning id into c1;
  insert into companies (name, nipt, easypos_token_ref) values ('SELFTEST LLC (c2)', 'M99999999R', 'c2') returning id into c2;
  insert into activities (company_id, name, nace) values (c1, 'Bujqësi SELFTEST', '0111') returning id into a1;
  insert into warehouses (company_id, name) values (c1, 'Magazinë SELFTEST') returning id into w1;
  insert into counterparties (name, nipt) values ('SELFTEST partner', 'Z99999999P') returning id into cp1;

  -- ── 1. hapi i trigger-it: regjistrim → profile + anëtesi nga metadata ──
  insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data)
  values
    (u_own1, 'authenticated', 'authenticated', 'selftest-own1@example.com', '', now(),
     '{"provider":"email"}'::jsonb,
     json_build_object('display_name', 'Pronari 1', 'role', 'owner', 'company_nipt', 'K99999999T')),
    (u_own2, 'authenticated', 'authenticated', 'selftest-own2@example.com', '', now(),
     '{"provider":"email"}'::jsonb,
     json_build_object('display_name', 'Pronari 2', 'role', 'owner', 'company_nipt', 'M99999999R')),
    (u_wh,   'authenticated', 'authenticated', 'selftest-wh@example.com', '', now(),
     '{"provider":"email"}'::jsonb,
     json_build_object('display_name', 'Magazinieri', 'role', 'warehouse', 'company_nipt', 'K99999999T')),
    (u_fri,  'authenticated', 'authenticated', 'selftest-fri@example.com', '', now(),
     '{"provider":"email"}'::jsonb, '{"display_name":"I huaji"}'::jsonb);

  select count(*) into n from user_profiles where user_id in (u_own1, u_own2, u_wh, u_fri);
  res := public._st_add(res, 'I1 · handle_new_user(): 4 profile nga 4 përdorues', n = 4, 'profile: ' || n);
  select count(*) into n from memberships where user_id = u_own1 and company_id = c1 and role = 'owner';
  res := public._st_add(res, 'I2 · anësia vjen nga metadata (company_nipt → c1/owner)', n = 1, 'rreshta: ' || n);
  select count(*) into n from memberships where user_id = u_fri;
  res := public._st_add(res, 'I3 · pa company_nipt → pa anëtesi në asnjë klient', n = 0, 'anësi: ' || n);

  -- ── të dhënat biznes: një dokument për kompani + lëvizje + pranim me 2 rreshta ──
  insert into documents (company_id, activity_id, warehouse_id, kind, source, status,
                         counterparty_id, inv_num, issue_date, total_wo_vat, vat, total,
                         fic, is_paid, pay_deadline, confidence, description)
  values (c1, a1, w1, 'purchase', 'cis', 'posted', cp1, 'SELFTEST-1',
          '2026-10-05', 1000, 200, 1200, fic1, false, '2026-11-04', 1, 'CIS')
  returning id into d1;
  insert into documents (company_id, kind, source, status, counterparty_id, inv_num,
                         issue_date, total_wo_vat, vat, total, is_paid, pay_deadline)
  values (c2, 'sale', 'manual', 'posted', cp1, 'SELFTEST-2',
          '2026-10-06', 500, 100, 600, false, '2026-11-04')
  returning id into d2;
  insert into document_items (document_id, name, qty, unit_price, line_total)
  values (d1, 'SELFTEST artikull', 4, 250, 1000);
  insert into goods_receipts (company_id, warehouse_id, activity_id, counterparty_id,
                              document_id, received_at, match, note)
  values (c1, w1, a1, cp1, d1, '2026-10-05', 'ok', 'SELFTEST') returning id into gr;
  insert into goods_receipt_lines (receipt_id, name, qty_received, qty_invoiced)
  values (gr, 'SELFTEST artikull', 71, 70), (gr, 'SELFTEST artikull', 20, 20);
  insert into stock_movements (company_id, warehouse_id, activity_id, article_id, article_name,
                               move, qty, unit_cost, occurred_on)
  values (c1, w1, a1, 'SELFTEST-kod', 'SELFTEST artikull', 'in', 71, 185, '2026-10-05');
  update memberships set warehouse_id = w1 where user_id = u_wh and company_id = c1;

  -- RIFRESKIM: mv_activity_pnl_monthly u ndërtua në 0002 kur dokumentet ishin bosh.
  -- Konkluzim i vërtetë nga instanca: çdo ngarkesë e re kërkon REFRESH (0009 e bën
  -- çdo 15 min me pg_cron; pas seed-it duhet thirrur me dorë).
  -- REFRESH … CONCURRENTLY nuk lejohet brenda transaksionit (0A000) → forma e thjeshtë.
  refresh materialized view public.mv_activity_pnl_monthly;
  select count(*) into n from mv_activity_pnl_monthly;
  res := public._st_add(res, 'R4a · matview mban të dyja kompanitë (është i pa-filtruar me qëllim)', n = 2,
    'rreshta: ' || n || ' · prandaj ekziston wrapper-i me filtër anësie');

  -- ── 2. izolimi sipas kompanisë (pronari i c1) ──
  perform set_config('request.jwt.claims', json_build_object('sub', u_own1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from documents;
  res := public._st_add(res, 'R1 · pronari c1 sheh vetëm dokumentin e c1', n = 1, 'rreshta: ' || n);
  select count(*) into n from documents where company_id = c2;
  res := public._st_add(res, 'R2 · pronari c1 s’e sheh dot dokumentin e c2', n = 0, 'rrugë: ' || n);
  select count(*) into n from v_vat_month where company_id = c2;
  res := public._st_add(res, 'R3 · pamja nuk lekuron RLS (v_vat_month pa c2)', n = 0, 'rreshta c2 nëpër pamje: ' || n);
  select count(*) into n from v_activity_pnl_monthly;
  res := public._st_add(res, 'R4 · matview lexohet vetëm nëpër wrapper (c1 → 1 rresht)', n = 1, 'rreshta: ' || n);
  select count(*) into n from goods_receipt_lines;
  res := public._st_add(res, 'R5 · linjat e pranimeve shihen nga pronari (2 rreshta)', n = 2, 'rreshta: ' || n);
  select count(*) into n from stock_movements;
  res := public._st_add(res, 'R6 · pronari sheh lëvizjet pa kufizim magazine', n = 1, 'rreshta: ' || n);
  select public.is_service() into ok;
  res := public._st_add(res, 'R7 · is_service() = false për klientin normal', ok = false, 'is_service: ' || ok);
  reset role;

  -- ── 3. pronari i c2: anën tjetër ──
  perform set_config('request.jwt.claims', json_build_object('sub', u_own2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from documents where company_id = c1;
  res := public._st_add(res, 'R8 · pronari c2 s’e sheh dot dokumentin e c1', n = 0, 'rrugë: ' || n);
  select count(*) into n from goods_receipt_lines;
  res := public._st_add(res, 'R9 · linjat e pranimeve NUK rrjedhin mes kompanive', n = 0,
    'paraprakisht dilnin 2 (politishe pa «enable row level security»): ' || n);
  select count(*) into n from counterparties;
  res := public._st_add(res, 'R10 · masteri i palëve ndahet mes kompanive (lexohet kudo)', n = 1, 'palë: ' || n);
  reset role;

  -- ── 4. rolet: magazinieri lexon stokun, nuk regjistron fatura ──
  perform set_config('request.jwt.claims', json_build_object('sub', u_wh, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from stock_movements;
  res := public._st_add(res, 'M1 · magazinieri sheh lëvizjet e magazinës së vet', n = 1, 'rreshta: ' || n);
  ok := false; msg := '';
  begin
    insert into documents (company_id, kind, source, issue_date, total_wo_vat, vat, total, inv_num)
    values (c1, 'purchase', 'manual', '2026-11-01', 10, 2, 12, 'SELFTEST-WH');
    msg := 'u pranua — dokument pa kontroll rolin!';
    delete from documents where inv_num = 'SELFTEST-WH';
    reset role;
  exception when insufficient_privilege then
    ok := true; msg := '42501 nga WITH CHECK i documents_insert';
  end;
  res := public._st_add(res, 'M2 · magazinieri NUK regjistron fatura', ok, msg);
  update counterparties set country = 'AL' where id = cp1;
  get diagnostics n = row_count;
  res := public._st_add(res, 'M3 · jo-pronari: update në counterparties = 0 rreshta', n = 0, 'u ndryshuan: ' || n);
  reset role;

  -- ── 4b. arka e ditës (`cash_days`, 0012): kush e hap, kush s'pret, kush s'e fshin ──
  -- Rregulli që s'me dyshime: `writable_roles()` = owner|manager|accountant mjafton për
  -- dokumenta, JO për arkën — në treg ditën e hap kasieri (ose magazinieri kur arka është
  -- në magazinë). `cash_writable()` i shton këto dy role; pa të, M2 (magazinieri nuk
  -- regjistron fatura) do ta bllokonte edhe arkën. Kontrollet C1..C6 u matën live me
  -- prober të njëvlershëm (shih supabase/DEPLOY-LOG.md §48).
  perform set_config('request.jwt.claims', json_build_object('sub', u_wh, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into cash_days (company_id, day, opening, deposited, expected)
    values (c1, '2026-11-30', 0, 1500, 1500);
  select count(*) into n from cash_days where day = '2026-11-30';
  res := public._st_add(res, 'C1 · magazinieri e hap arkën (cash_writable, jo writable_roles)', n = 1, 'rreshta: ' || n);
  select count(*) into n from cash_days where day = '2026-11-30' and declared is null and state = 'open';
  res := public._st_add(res, 'C2 · ditë e hapur pa deklarim (gate i app-it lexohet kështu)', n = 1, 'gjendja: ' || n);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_own2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from cash_days where company_id = c1;
  res := public._st_add(res, 'C3 · pronari i c2 s’e sheh arkën e c1', n = 0, 'rrugë: ' || n);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', u_fri, 'role', 'authenticated')::text, true);
  set local role authenticated;
  ok := false; msg := '';
  begin
    insert into cash_days (company_id, day, opening) values (c1, '2026-11-29', 0);
    msg := 'u pranua — INSERT pa kontroll anëtie!';
    delete from cash_days where day = '2026-11-29';
    reset role;
  exception when insufficient_privilege then
    ok := true; msg := '42501 nga WITH CHECK i cash_days_insert';
  end;
  res := public._st_add(res, 'C4 · pa anëtesi: INSERT në cash_days refuzohet', ok, msg);
  reset role;

  -- `v_vat_month` i rrikrijuar (0012): dy matjet e reja duhet të ekzistojnë dhe të
  -- llogariten mbi dokumentat e testit, përndryshe cilësia fiskale mbetet dekor.
  perform set_config('request.jwt.claims', json_build_object('sub', u_own1, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from v_vat_month
   where company_id = c1 and n_iic_bad is not null and n_pay_unknown is not null;
  res := public._st_add(res, 'C5 · v_vat_month me n_iic_bad + n_pay_unknown (muaji: 1 rresht)', n = 1, 'rreshta: ' || n);
  select coalesce(sum(n_without_fic), -1) into n from v_vat_month where company_id = c1;
  res := public._st_add(res, 'C6 · blloku i blerjeve pa NIVF numërohet në bazë', n >= 1, 'n_without_fic: ' || n);
  reset role;

  -- ── 5. pa identitet / pa anëtesi ──
  ok := false; msg := '';
  begin
    set local role anon;
    select count(*) into n from documents;
    msg := 'anon lexoi ' || n || ' rreshta';
    reset role;
  exception when insufficient_privilege then
    ok := true; msg := '42501 (revoke all … from anon)';
  end;
  res := public._st_add(res, 'A1 · anon s’lexon asnjë tabelë biznesi', ok, msg);

  perform set_config('request.jwt.claims', json_build_object('sub', u_fri, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from documents;
  res := public._st_add(res, 'A2 · i identifikuar pa anëtesi → 0 rreshta', n = 0, 'rreshta: ' || n);
  reset role;

  -- ── 6. dera e asistentit (ai_query) ──
  ok := false; msg := '';
  begin
    perform public.ai_query('insert into documents (company_id, kind, source, issue_date, total_wo_vat, vat, total) values (''' || c1 || ''',''sale'',''manual'',''2026-11-01'',1,0,1)');
    msg := 'u ekzekutua';
  exception when raise_exception then
    ok := true; msg := left(sqlerrm, 60);
  end;
  res := public._st_add(res, 'Q1 · ai_query bllokon INSERT', ok, msg);
  ok := false; msg := '';
  begin
    perform public.ai_query('select 1; drop table documents');
    msg := 'u ekzekutua';
  exception when raise_exception then
    ok := true; msg := left(sqlerrm, 60);
  end;
  res := public._st_add(res, 'Q2 · ai_query bllokon shumë-pohime (pikëprerje)', ok, msg);
  select jsonb_array_length(public.ai_query('select 1 as a union all select 2 union all select 3', 2)) into n;
  res := public._st_add(res, 'Q3 · ai_query shton LIMIT kur mungon (p_limit=2)', n = 2, 'rreshta: ' || n);
  perform set_config('request.jwt.claims', json_build_object('sub', u_own2, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select jsonb_array_length(public.ai_query('select id from documents')) into n;
  res := public._st_add(res, 'Q4 · nëpër ai_query zbatohet RLS (c2 → 1 rresht)', n = 1, 'rreshta: ' || n);
  reset role;

  -- ── 7. kufizimet e skemës që vijnë nga të dhënat e prototipit ──
  ok := false; msg := '';
  begin
    insert into documents (company_id, kind, source, issue_date, total_wo_vat, vat, total, inv_num)
    values (c1, 'purchase', 'manual', '2026-11-01', 100, 20, 999, 'SELFTEST-BAD');
    msg := 'u pranua totali i pasaktë';
  exception when check_violation then
    ok := true; msg := '23514 (abs(∑ − total) < 1)';
  end;
  res := public._st_add(res, 'K1 · check-i i TVSH-as refuzon totalin e pasaktë', ok, msg);
  ok := false; msg := '';
  begin
    insert into documents (company_id, kind, source, issue_date, total_wo_vat, vat, total, fic, inv_num)
    values (c1, 'purchase', 'cis', '2026-11-01', 10, 2, 12, fic1, 'SELFTEST-DUP');
    msg := 'FIC i dyfishët u pranua';
  exception when unique_violation then
    ok := true; msg := '23505 unique (company_id, fic)';
  end;
  res := public._st_add(res, 'K2 · unique (company_id, fic) ndalon FIC e dyfishtë', ok, msg);
  insert into documents (company_id, kind, source, issue_date, total_wo_vat, vat, total, fic, inv_num)
  values (c1, 'purchase', 'email', '2026-11-02', 10, 2, 12, null, 'SELFTEST-N1'),
         (c1, 'purchase', 'email', '2026-11-03', 10, 2, 12, null, 'SELFTEST-N2');
  select count(*) into n from documents where inv_num like 'SELFTEST-N%';
  res := public._st_add(res, 'K3 · dy dokumente pa FIC pranohen (NULLS NOT DISTINCT do bllokonte)', n = 2,
    'pa FIC: ' || n || ' · te prototipi 35/253 dokumente janë pa FIC');

  insert into documents (company_id, kind, source, issue_date, total_wo_vat, vat, total, counterparty_id, inv_num)
  values (c1, 'purchase', 'manual', '2026-11-04', 10, 2, 12, cp1, 'SELFTEST-IC');
  update counterparties set nipt = 'M99999999R' where id = cp1;   -- palja = kompania tjetër
  update documents set counterparty_id = cp1 where inv_num = 'SELFTEST-IC';
  select intercompany into ok from documents where inv_num = 'SELFTEST-IC';
  res := public._st_add(res, 'K4 · trigger-i intercompany e llogarit nga NIPT i palës', coalesce(ok, false),
    'intercompany: ' || ok);

  -- ── 8. shërbësja dhe gjurma ──
  ok := false; msg := '';
  begin
    set local role authenticated;
    perform set_config('request.jwt.claims', json_build_object('sub', u_own1, 'role', 'authenticated')::text, true);
    insert into sync_runs (company_id, endpoint, fetched, inserted) values (c1, 'selftest', 1, 1);
    msg := 'klienti normal shkroi te sync_runs';
    delete from sync_runs where endpoint = 'selftest';
    reset role;
  exception when insufficient_privilege then
    ok := true; msg := '42501 (with check public.is_service())';
  end;
  res := public._st_add(res, 'G1 · sync_runs e shkruan vetëm service_role', ok, msg);
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  ok := public.is_service();
  insert into sync_runs (company_id, endpoint, fetched, inserted) values (c1, 'selftest', 1, 1);
  insert into audit_log (company_id, actor, action, payload) values (c1, u_own1, 'selftest', '{}'::jsonb);
  select count(*) into n from sync_runs where endpoint = 'selftest';
  res := public._st_add(res, 'G2 · claim service_role → is_service=true dhe shkrimi kalon', ok and n = 1,
    'is_service: ' || ok || ' · rreshta: ' || n);
  select count(*) into n from audit_log where action = 'selftest';
  res := public._st_add(res, 'G3 · audit_log pranohet (invariantja e gjurmës)', n = 1, 'rreshta: ' || n);
  select public.storage_company_of('docs/' || c1 || '/fotografi.jpg') = c1 into ok;
  res := public._st_add(res, 'G4 · storage_company_of lexon kompaninë nga path-i', ok, 'uuid: ' || c1);
  perform set_config('request.jwt.claims', '', true);

  -- ── 9. struktura: kap çdo transkriptim të dëmtuar të migrimeve ──
  select count(*) into n from pg_tables where schemaname = 'public';
  res := public._st_add(res, 'S1 · 21 tabela publike', n = 21, 'gjetur: ' || n);
  select count(*) into n from pg_views where schemaname = 'public';
  res := public._st_add(res, 'S2 · 8 pamje', n = 8, 'gjetur: ' || n);
  select count(*) into n from pg_matviews where schemaname = 'public';
  res := public._st_add(res, 'S3 · 1 materialized view', n = 1, 'gjetur: ' || n);
  select count(*) into n from pg_policies p
    join pg_class c on c.relname = p.tablename
    join pg_namespace z on z.oid = c.relnamespace
   where z.nspname = 'public';
  res := public._st_add(res, 'S4 · 47 politika në skemën publike', n = 47, 'gjetur: ' || n);
  select count(*) into n from pg_policies where schemaname = 'storage' and policyname like 'docs_%';
  res := public._st_add(res, 'S5 · 4 politika Storage (docs_*)', n = 4, 'gjetur: ' || n);
  select count(*) into n from pg_proc pr join pg_namespace z on z.oid = pr.pronamespace
   where z.nspname = 'public' and pr.prokind = 'f'
     and pr.proname not in ('rls_selftest', '_st_add');   -- këto i shton vetë testi
  res := public._st_add(res, 'S6 · 10 funksione publike', n = 10, 'gjetur: ' || n);
  select count(*) into n from pg_indexes where schemaname = 'public' and indexname = 'mv_pnl_month_key';
  res := public._st_add(res, 'S7 · indeksi unik i matview (REFRESH CONCURRENTLY)', n = 1, 'gjetur: ' || n);
  select count(*) into n from pg_class c join pg_namespace z on z.oid = c.relnamespace
   where z.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity;
  res := public._st_add(res, 'S8 · të 21 tabelat kanë RLS aktivizuar', n = 21, 'me RLS: ' || n);
  select count(*) into n from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace z on z.oid = c.relnamespace
   where z.nspname = 'auth' and t.tgname = 'on_auth_user_created';
  res := public._st_add(res, 'S9 · trigger mbi auth.users ekziston', n = 1, 'gjetur: ' || n);
  select count(*) into n from pg_class c, unnest(c.relacl) a
   where c.oid = 'public.documents'::regclass and a::text like 'anon=%';
  res := public._st_add(res, 'S10 · anon pa asnjë të drejtë te documents', n = 0, 'ACL për anon: ' || n);
  select coalesce(rolcanlogin, true) into ok from pg_roles where rolname = 'assistant_readonly';
  res := public._st_add(res, 'S11 · assistant_readonly pa login (vetëm set role)', ok = false, 'rolcanlogin: ' || ok);
  select count(*) into n from storage.buckets where id = 'docs';
  res := public._st_add(res, 'S12 · bucket-i docs ekziston', n = 1, 'gjetur: ' || n);
  select coalesce(file_size_limit, -1) into n from storage.buckets where id = 'docs';
  res := public._st_add(res, 'S13 · kufi 8 MiB te bucket-i docs', n = 8388608, 'kufi: ' || n);
  select count(*) into n from extension where name = 'pg_cron';
  res := public._st_add(res, 'S14 · pg_cron është aktiv (rifreskimi automatik)', n = 1, 'gjetur: ' || n);

  -- ── pastrimi: të mos lërë gjurmë në një bazë me të dhëna reale ──
  perform set_config('request.jwt.claims', '', true);
  delete from stock_movements    where article_name = 'SELFTEST artikull';
  delete from goods_receipt_lines where name = 'SELFTEST artikull';
  delete from goods_receipts     where note = 'SELFTEST';
  delete from document_items     where name = 'SELFTEST artikull';
  delete from audit_log          where action = 'selftest';
  delete from sync_runs          where endpoint = 'selftest';
  delete from documents          where inv_num like 'SELFTEST%';
  delete from cash_days          where day in ('2026-11-30','2026-11-29');
  delete from counterparties     where name = 'SELFTEST partner';
  delete from memberships        where user_id in (u_own1, u_own2, u_wh, u_fri);
  delete from user_profiles      where user_id in (u_own1, u_own2, u_wh, u_fri);
  delete from auth.users         where id in (u_own1, u_own2, u_wh, u_fri);
  delete from activities         where name = 'Bujqësi SELFTEST';
  delete from warehouses         where name = 'Magazinë SELFTEST';
  delete from companies          where nipt in ('K99999999T', 'M99999999R');

  return query
    select x ->> 'k', (x ->> 'ok')::boolean, x ->> 'd'
      from jsonb_array_elements(res) x;
end
$st$;

-- ── ekzekutimi (ky rresht është arsyeja që `psql -f` mjafton) ──
select * from public.rls_selftest();
