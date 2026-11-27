#!/usr/bin/env python3
"""Shkruan migrimet e dorësuara për Supabase (0005..0009) — burimi i vetëm është ky skedar."""
import os, re
MIG = '/home/user/supabase/migrations'
F = {}

F['0005_auth_helpers.sql'] = """-- 0005 · Identiteti: ndihmësat që përdoren nga RLS, pamjet dhe Edge Function-et
--      Pse këtu: një VIEW ose MATERIALIZED VIEW e ekzekuton kërkesën si pronar i tij,
--      prandaj RLS i tabelave bazë NUK aplikohet vetë — filtrimi bëhet me këto funksione.

create or replace function public.is_service() returns boolean
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role';
$$;

-- anëtarësimi në kompani (për rolesh përkufizim: null = çfarëdo roli)
create or replace function public.is_member_of(p_company uuid, p_roles text[] default null)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_service() or exists (
    select 1 from memberships m
    where m.user_id = auth.uid() and m.company_id = p_company
      and (p_roles is null or m.role = any (p_roles)));
$$;

-- rolet që mund të shkruajnë dokumente (kontabiliteti dhe menaxhimi)
create or replace function public.writable_roles() returns text[]
language sql immutable as $$ select array['owner','manager','accountant'] $$;

-- Rolet e stokut: magazinieri shkruan prurjet/lëvizjet por jo dokumentet fiskale
create or replace function public.stock_writable() returns text[]
language sql immutable as $$ select array['owner','manager','accountant','warehouse'] $$;

-- Rolet e marketingut: fushatat + metrikat (shpenzimet mbeten te kontabeli)
create or replace function public.marketing_writable() returns text[]
language sql immutable as $$ select array['owner','manager','marketing'] $$;

create or replace function public.production_writable() returns text[]
language sql immutable as $$ select array['owner','manager','warehouse'] $$;

comment on function public.stock_writable() is ' magazinier i lejohet stok, jo dokumente ';
comment on function public.marketing_writable() is ' pa të, fushatat do blokonin për shkak të writable_roles() ';

-- cfarë kompanie i përket një objekt Storage (opsioni i emërtimit docs/<company>/<file>)
create or replace function public.storage_company_of(p_path text) returns uuid
language sql immutable as $$
  select nullif(split_part(p_path, '/', 2), '')::uuid
$$;
alter function public.storage_company_of(text) owner to postgres;

-- në regjistrim: profili + anëtarësia e parë (mbi bazën e metadata-s së admin-it)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into user_profiles (user_id, display_name, role)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
          coalesce(new.raw_user_meta_data ->> 'role', 'cashier'))
  on conflict (user_id) do update
    set display_name = excluded.display_name, role = excluded.role;
  if new.raw_user_meta_data ? 'company_nipt' then
    insert into memberships (user_id, company_id, role)
    select new.id, c.id, coalesce(new.raw_user_meta_data ->> 'role', 'cashier')
    from companies c where c.nipt = new.raw_user_meta_data ->> 'company_nipt'
    on conflict (user_id, company_id) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- rifreskim i identitetit të intercompany për rreshtat ekzistues (trigger e mbulon të ardhmen)
update documents d
   set intercompany = exists (select 1 from counterparties p join companies c on c.nipt = p.nipt where p.id = d.counterparty_id);

comment on function public.is_service() is 'true kur JWT vjen nga service_role (Edge Function, cron) — përshkon RLS';
comment on function public.is_member_of(uuid, text[]) is 'kontrollet e RLS dhe të pamjeve kalojnë nga kjo';
"""

F['0006_rls_writes.sql'] = """-- 0006 · RLS për pjesën tjetër + të drejtat e shkrimit (pa këto aplikacioni lexon por nuk shkruan)
--      Shënim: service_role (Edge Function + cron) i kalon këto; klientët e browser-it jo.

alter table companies enable row level security;
create policy companies_read on companies for select to authenticated
  using (public.is_member_of(id));
alter table activities enable row level security;
create policy activities_read on activities for select to authenticated
  using (public.is_member_of(company_id));
alter table warehouses enable row level security;
create policy warehouses_read on warehouses for select to authenticated
  using (public.is_member_of(company_id));
alter table memberships enable row level security;
create policy memberships_read on memberships for select to authenticated
  using (user_id = auth.uid() or public.is_member_of(company_id, public.writable_roles()));
create policy memberships_write on memberships for all to authenticated
  using (public.is_member_of(company_id, array['owner']))
  with check (public.is_member_of(company_id, array['owner']));

-- Master i palëve. VËREJTJE: counterparties nuk ka company_id (ndahet sipas NIPT mes
-- kompanive të grupit), prandaj leximi lejohet për çdo përdorues të identifikuar —
-- emrat/NIPT e furnitorëve janë publikë në NSLF. Për ndarje të rreptë midis klientëve
-- të differentë: shto company_id në tabelë dhe zëvendëso politikat e leximit.
alter table counterparties enable row level security;
create policy counterparties_read on counterparties for select to authenticated using (true);
create policy counterparties_write on counterparties for insert to authenticated with check (true);
-- riemërimi/bashkërendimi i një pale = vetëm pronari i një kompanie
create policy counterparties_update on counterparties for update to authenticated
  using (exists (select 1 from memberships m where m.user_id = auth.uid() and m.role = 'owner'));
create policy counterparties_delete on counterparties for delete to authenticated
  using (exists (select 1 from memberships m where m.user_id = auth.uid() and m.role = 'owner'));

-- dokumentet: regjistrim/konfirmim nga rolet e kontabilitetit; fshirje vetëm owner
create policy documents_insert on documents for insert to authenticated
  with check (public.is_member_of(company_id, public.writable_roles()));
create policy documents_update on documents for update to authenticated
  using (public.is_member_of(company_id, public.writable_roles()))
  with check (public.is_member_of(company_id, public.writable_roles()));
create policy documents_delete on documents for delete to authenticated
  using (public.is_member_of(company_id, array['owner']));
create policy items_write on document_items for all to authenticated
  using (exists (select 1 from documents d where d.id = document_items.document_id
                 and public.is_member_of(d.company_id, public.writable_roles())))
  with check (exists (select 1 from documents d where d.id = document_items.document_id
                 and public.is_member_of(d.company_id, public.writable_roles())));

-- magazinieri: konfirmon pranimet dhe shënon përputhjen; nuk i prek dokumentet
create policy receipts_update on goods_receipts for update to authenticated
  using (public.is_member_of(company_id, array['owner','manager','accountant','warehouse']))
  with check (public.is_member_of(company_id, array['owner','manager','accountant','warehouse']));
-- RLS duhet aktivizuar PËR KËTO DYA politika: pa të, politika është kod i vdekur
-- dhe tabela lexohet nga çdo përdorues i identifikuar (dedektuar nga Postgres real).
alter table goods_receipt_lines enable row level security;
create policy receipts_lines_read on goods_receipt_lines for select to authenticated
  using (exists (select 1 from goods_receipts g where g.id = goods_receipt_lines.receipt_id
                 and public.is_member_of(g.company_id)));
create policy receipts_lines_write on goods_receipt_lines for all to authenticated
  using (exists (select 1 from goods_receipts g where g.id = goods_receipt_lines.receipt_id
                 and public.is_member_of(g.company_id, array['owner','manager','accountant','warehouse'])))
  with check (exists (select 1 from goods_receipts g where g.id = goods_receipt_lines.receipt_id
                 and public.is_member_of(g.company_id, array['owner','manager','accountant','warehouse'])));
alter table stock_movements enable row level security;
create policy stock_write on stock_movements for insert to authenticated
  with check (public.is_member_of(company_id, public.writable_roles())
              or exists (select 1 from memberships m where m.user_id = auth.uid()
                         and m.company_id = stock_movements.company_id and m.role = 'warehouse'));
create policy stock_update on stock_movements for update to authenticated
  using (public.is_member_of(company_id, public.writable_roles()));

-- gjurmët: audit + extraction + sync
alter table audit_log enable row level security;
create policy audit_insert on audit_log for insert to authenticated with check (company_id is null or public.is_member_of(company_id));
create policy audit_read on audit_log for select to authenticated
  using (public.is_member_of(company_id, public.writable_roles()) or actor = auth.uid());
alter table extraction_runs enable row level security;
create policy extraction_read on extraction_runs for select to authenticated
  using (exists (select 1 from documents d where d.id = extraction_runs.document_id
                 and public.is_member_of(d.company_id, public.writable_roles())));
create policy extraction_write on extraction_runs for insert to authenticated with check (true);
alter table sync_runs enable row level security;
create policy sync_read on sync_runs for select to authenticated
  using (public.is_member_of(company_id, public.writable_roles()));
create policy sync_write on sync_runs for insert to authenticated with check (public.is_service());

-- artikuj / breza / kampanja: shkrim për rolet përkatëse
create policy articles_write on articles for all to authenticated
  using (public.is_member_of(company_id, public.writable_roles()))
  with check (public.is_member_of(company_id, public.writable_roles()));
create policy batches_write on stock_batches for insert to authenticated
  with check (public.is_member_of(company_id, array['owner','manager','accountant','warehouse']));
create policy batches_update on stock_batches for update to authenticated
  using (public.is_member_of(company_id, array['owner','manager','accountant','warehouse']));
-- emri i politikës është unik PËR TABELË, jo për komandë: 0004 e ka prod_write (update),
-- prandaj kjo quhet prod_insert (përndryshe 42710 në ekzekutim real).
create policy prod_insert on production_orders for insert to authenticated
  with check (public.is_member_of(company_id, array['owner','manager','warehouse']));
create policy prod_in_write on production_inputs for insert to authenticated
  with check (exists (select 1 from production_orders o where o.id = production_inputs.order_id
                      and public.is_member_of(o.company_id, array['owner','manager','warehouse'])));
create policy camp_write on campaigns for all to authenticated
  using (public.is_member_of(company_id, array['owner','manager','marketing']))
  with check (public.is_member_of(company_id, array['owner','manager','marketing']));
create policy profiles_update on user_profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
"""

F['0007_views_member.sql'] = """-- 0007 · Pamjet filtruhen sipas memberships (pamja e kalon RLS-në e tabelës bazë)
--      mv_* mbetet e pa-filtruar por mbyllur për klientët; lexohet vetëm nga wrapper-i.

-- MATERIALIZED VIEW nuk pranon fjalën kyç në GRANT/REVOKE (gramatika e Postgres e
-- trajton si tabelë): shkruaj emrin pa "materialized view", përndryshe 42601.
revoke all on mv_activity_pnl_monthly from public, anon, authenticated;
grant select on mv_activity_pnl_monthly to service_role;

create or replace view v_activity_pnl_monthly as
select m.* from mv_activity_pnl_monthly m
where public.is_service() or public.is_member_of(m.company_id);

-- Artikuj me kod trashëgimie që s'kanë master arti: cilësi e të dhënave (raporti 115).
-- Filtrohet nga anësia si çdo pamje tjetër: pa këtë, lexuesi i paautorizuar do ta
-- merrte listën e plotë nëpër pamje (pamja nuk trashëgon RLS-në e tabelës bazë).
create or replace view v_stock_legacy_orphans as
select m.company_id, c.name as company, m.occurred_on, m.move,
       m.article_id as legacy_code, m.article_name, m.qty,
       count(*) over (partition by m.article_id) as here
  from stock_movements m
  join companies c on c.id = m.company_id
 where (public.is_service() or public.is_member_of(m.company_id))
   and m.article_id is not null
   and not exists (select 1 from articles a
                    where a.company_id = m.company_id and a.legacy_code = m.article_id);
comment on view v_stock_legacy_orphans is
  'Lëvizje stoku nga importi i prototipit pa artikull të përputhur; plotëso articles.legacy_code';

create or replace view v_open_exceptions as
select 'missing_invoice'::text as kind, gr.company_id, gr.activity_id, gr.warehouse_id, gr.id as ref_id,
       gr.received_at as date, gr.counterparty_id, current_date - gr.received_at as days_open
from goods_receipts gr where gr.document_id is null
  and (public.is_service() or public.is_member_of(gr.company_id))
union all
select 'low_confidence', d.company_id, d.activity_id, d.warehouse_id, d.id, d.issue_date, d.counterparty_id, null
from documents d where d.status = 'review'
  and (public.is_service() or public.is_member_of(d.company_id));

create or replace view v_vat_month as
select d.company_id, date_trunc('month', d.issue_date)::date as month,
  sum(d.vat) filter (where d.kind='sale') as vat_out,
  sum(d.vat) filter (where d.kind<>'sale' and d.status='posted') as vat_in,
  count(*) filter (where d.kind='sale') as n_sales,
  count(*) filter (where d.kind<>'sale') as n_purchases,
  count(*) filter (where d.kind<>'sale' and d.fic is null) as n_without_fic
from documents d
where public.is_service() or public.is_member_of(d.company_id)
group by 1,2;

create or replace view v_supplier_aging as
select company_id, counterparty_id, min(pay_deadline) as oldest_due,
  current_date - min(pay_deadline) as days_overdue, sum(total) as open_amount
from documents d
where kind<>'sale' and not is_paid and pay_deadline is not null and status='posted'
  and (public.is_service() or public.is_member_of(company_id))
group by 1,2;

create or replace view v_price_anomalies as
select d.company_id, i.name as article, min(i.unit_price) as min_price, max(i.unit_price) as max_price,
  max(i.unit_price) - min(i.unit_price) as spread, count(distinct d.counterparty_id) as suppliers
from documents d join document_items i on i.document_id = d.id
where d.kind='purchase' and d.status='posted'
  and (public.is_service() or public.is_member_of(d.company_id))
group by 1,2 having count(distinct d.counterparty_id) > 1;

create or replace view v_rpt_items as
select d.company_id, d.activity_id, d.warehouse_id, d.kind, d.status, d.source, d.issue_date, d.counterparty_id,
  i.name as article, i.qty, i.unit_price, i.line_total, a.std_cost, a.category, a.unit,
  (i.line_total - i.qty * coalesce(a.std_cost, i.unit_price)) as margin,
  (i.qty * coalesce(a.std_cost, i.unit_price)) as cost
from documents d join document_items i on i.document_id = d.id
left join articles a on a.company_id = d.company_id and a.name = i.name
where public.is_service() or public.is_member_of(d.company_id);

create or replace view v_rpt_stock as
select m.company_id, m.warehouse_id, m.activity_id, m.article_id, m.article_name, m.move, m.occurred_on, m.qty, m.unit_cost,
  sum(case when m.move in ('in','count','adjust','transfer','return') then m.qty else -m.qty end)
    over (partition by m.warehouse_id, m.article_id order by m.occurred_on rows unbounded preceding) as running_qty
from stock_movements m
where public.is_service() or public.is_member_of(m.company_id)
  and (not exists (select 1 from memberships k where k.user_id = auth.uid() and k.warehouse_id is not null)
       or m.warehouse_id in (select k.warehouse_id from memberships k where k.user_id = auth.uid() and k.warehouse_id is not null));
"""

F['0008_storage.sql'] = """-- 0008 · Storage: fotot/skanimet që ushqejnë OCR (emërtim docs/<company_uuid>/<sha256>.jpg)
create extension if not exists pgcrypto with schema extensions;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('docs', 'docs', false, 8388608,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit,
                               allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists docs_read on storage.objects;
create policy docs_read on storage.objects for select to authenticated
  using (bucket_id = 'docs' and public.is_member_of(public.storage_company_of(name)));
drop policy if exists docs_write on storage.objects;
create policy docs_write on storage.objects for insert to authenticated
  with check (bucket_id = 'docs' and public.is_member_of(public.storage_company_of(name)));
drop policy if exists docs_update on storage.objects;
create policy docs_update on storage.objects for update to authenticated
  using (bucket_id = 'docs' and public.is_member_of(public.storage_company_of(name), public.writable_roles()));
drop policy if exists docs_delete on storage.objects;
create policy docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'docs' and public.is_member_of(public.storage_company_of(name), array['owner']));
"""

F['0009_grants_ops.sql'] = """-- 0009 · Granta + automatizime (eksplicite: s'mbështetemi te cilësimet e projektit)

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema storage to authenticated;

-- Klientët e identifikuar: të drejat tabelore u jepen, kufizimin real e bën RLS.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- `anon` (pa identitet) s'lexon asnjë të dhënë biznesi — as nga tabelat, as nga pamjet
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public revoke all on tables from anon;
-- shërbësja (Edge Functions + cron) ka gjithçka; kalon RLS-në vetëm me public.is_service()
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- index UNIQUE: pa të, REFRESH ... CONCURRENTLY dështon me 0A000
create unique index if not exists mv_pnl_month_key on mv_activity_pnl_monthly (company_id, activity_id, month);

-- Roli i lexues për mjetet jashtë Supabase (BI, gjurmë raportesh). PA fjalëkalim:
-- nuk mund të kyçet njeri me të; jepja qasje vetëm me `set role` ose ALTER ROLE ... LOGIN PASSWORD.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'assistant_readonly') then
    create role assistant_readonly;
  end if;
end $$;
grant usage on schema public to assistant_readonly;
-- listohen ÇDO pamje publike (8), jo 7: që nga krijimi i v_stock_legacy_orphans
-- roli i lexues do të humbte raportin 115 pa ndonjë gabim që të paralajmëron.
grant select on v_activity_pnl_monthly, v_stock_legacy_orphans, v_open_exceptions,
                v_vat_month, v_supplier_aging, v_price_anomalies, v_rpt_items,
                v_rpt_stock to assistant_readonly;
revoke all on all tables in schema public from assistant_readonly;
comment on role assistant_readonly is 'SELECT vetëm në 8 pamjet publike; tabelat dhe matview i janë revoked';

-- Automatizimet: asnjëra s'e ndalon migrimin nëse extension-i s'është aktivizuar
do $$ begin
  create extension if not exists pg_cron with schema extensions;
exception when others then
  raise notice 'pg_cron nuk eshte aktiv → Dashboard → Database → Extensions → pg_cron (%)', sqlerrm;
end $$;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('refresh-mv-pnl', '*/15 * * * *',
      $q$refresh materialized view concurrently public.mv_activity_pnl_monthly$q$);
  end if;
end $$;

do $$ begin
  create extension if not exists pg_net with schema extensions;
  create extension if not exists supabase_vault with schema vault;
exception when others then
  raise notice 'pg_net ose vault nuk eshte aktiv → sync-cis thirre me dorë (ose nga scheduler i jashtëm): %', sqlerrm;
end $$;

-- sync CIS çdo 30 min → Edge Function (zëvendëso <PROJECT_REF>; çelësi shërbyes vjen nga vault)
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule('sync-cis', '*/30 * * * *', $q$
      select net.http_post(
        url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/sync-cis',
        headers := jsonb_build_object('authorization',
          'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'svc_key' limit 1)),
        body    := '{"scope":"last_7d"}'::jsonb
      );
    $q$);
  end if;
end $$;

comment on function public.is_service() is 'përdoret nga cron/edge; klienti normal është gjithmonë false';
"""

F['0010_assistant_sql.sql'] = """-- 0010 · Shtresa e asistentit: një derë e vetme për SQL, vetëm SELECT, si INVOKER
--      (RLS e pamjeve zbatohet; asistentit nuk i jepen tabela të zhveshura)

create or replace function public.ai_query(p_sql text, p_limit integer default 500)
returns jsonb language plpgsql stable as $$
declare
  v text := lower(trim(coalesce(p_sql, '')));
  n integer := greatest(1, least(coalesce(p_limit, 500), 2000));
  r jsonb;
begin
  if v = '' then
    raise exception 'Pyetja bosh';
  end if;
  if v ~ '^(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|do|set|reset|vacuum|refresh|comment)' then
    raise exception 'Vetëm SELECT lejohet';
  end if;
  if position(';' in v) > 0 then
    raise exception 'Një pohim në herë';
  end if;
  if v ~ '\\m(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|vacuum|pg_read_file|pg_ls_dir|lo_import|lo_get|dblink|pg_sleep|setseed)\\M' then
    raise exception 'Fjalë kyç e ndaluar në pyetje';
  end if;
  if v not like '% limit %' then
    v := v || ' limit ' || n;
  end if;
  execute 'select jsonb_agg(row_to_json(t)) from (' || v || ') t' into r;
  return coalesce(r, '[]'::jsonb);
end $$;

comment on function public.ai_query(text, integer) is
  'Dera e leximit për asistentin: SELECT i pastër, RLS aplikohet, kufi rreshtash';

revoke all on function public.ai_query(text, integer) from public, anon;
grant execute on function public.ai_query(text, integer) to authenticated, service_role;

-- kufizim shtesë: roli i lexues në Postgres (për mjetet jashtë Supabase)
do $$ begin
  create role assistant_readonly login valid until 'infinity';
exception when duplicate_object then null;
end $$;
"""

# ── Rolet sipas fushës: një `writable_roles()` i vetëm do jepte magazinierit të
# drejtë për fatura (gabim) OSE do ta bllokonte atë nga prurjet (më keq). ──
ROLE_BY_TABLE = {
    'goods_receipts': 'stock_writable', 'goods_receipt_lines': 'stock_writable',
    'stock_movements': 'stock_writable', 'stock_batches': 'stock_writable',
    'production_orders': 'stock_writable', 'production_inputs': 'stock_writable',
    'campaigns': 'marketing_writable',
}


def retarget_roles(sql):
    out = []
    for chunk in sql.split(';\n'):
        m = re.search(r'create policy[^;]*?on\s+(?:public\.)?([a-z_]+)\s+for', chunk, re.I)
        role = ROLE_BY_TABLE.get(m.group(1)) if m else None
        out.append(chunk.replace('public.writable_roles()', 'public.' + role + '()') if role else chunk)
    return ';\n'.join(out)


# Literalët e njëjtë me bashkësitë e rolve → thirrje funksioni (një burim i vetëm)
ARRAY_TO_HELPER = {
    "array['owner','manager','accountant']": 'writable_roles',
    "array['owner','manager','accountant','warehouse']": 'stock_writable',
    "array['owner','manager','marketing']": 'marketing_writable',
    "array['owner','manager','warehouse']": 'production_writable',
}


def use_helpers(sql):
    for lit, fn in ARRAY_TO_HELPER.items():
        sql = sql.replace('public.is_member_of(company_id, ' + lit + ')',
                          'public.is_member_of(company_id, public.' + fn + '())')
        sql = sql.replace('public.is_member_of(g.company_id, ' + lit + ')',
                          'public.is_member_of(g.company_id, public.' + fn + '())')
    return sql


F['0006_rls_writes.sql'] = use_helpers(retarget_roles(F['0006_rls_writes.sql']))

for k, v in F.items():
    open(os.path.join(MIG, k), 'w', encoding='utf-8').write(v)
    print('%-26s %5d kark' % (k, len(v)))
