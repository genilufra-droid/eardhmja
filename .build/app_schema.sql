-- 0001 · Shtresa bazë: enumerimet, tabelat, trigger-i i intercompany
-- Ekzekutohet si migrim në një projekt të RI Supabase (arkiva nuk preket).

-- Skema që pasqyron 1:1 modelin e të dhënave — ekzekutohet si migrim në një projekt të ri Supabase
create type doc_kind as enum ('sale','purchase','expense');

create type doc_source as enum ('cis','ocr','email','manual');

create type doc_status as enum ('posted','review','rejected');

create table companies (id uuid primary key default gen_random_uuid(), name text not null, nipt text unique not null, easypos_token_ref text);

create table activities (id uuid primary key default gen_random_uuid(), company_id uuid references companies on delete cascade, name text not null, nace text);

create table warehouses (id uuid primary key default gen_random_uuid(), company_id uuid references companies on delete cascade, name text not null);

create table memberships (user_id uuid references auth.users on delete cascade, company_id uuid references companies on delete cascade,
  -- rolet: owner · manager (menaxhere) · accountant (kontabil) · warehouse (magaziniere) · cashier (kasier) · marketing
  role text not null check (role in ('owner','manager','accountant','warehouse','cashier','marketing')), activity_id uuid references activities, warehouse_id uuid references warehouses,
  primary key (user_id, company_id));

create table counterparties (id uuid primary key default gen_random_uuid(), name text not null, nipt text, country text default 'AL', unique (nipt));

create table documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies, activity_id uuid references activities, warehouse_id uuid references warehouses,
  kind doc_kind not null, source doc_source not null, status doc_status not null default 'review',
  counterparty_id uuid references counterparties, inv_num text, issue_date date not null,
  total_wo_vat numeric(18,4) not null, vat numeric(18,4) not null default 0, total numeric(18,4) not null,
  currency_code text default 'ALL', ex_rate numeric(12,6) default 1,
  fic uuid, iic text, type_of_inv text, intercompany boolean not null default false, -- plotësohet nga trigger (0005) kundrejt companies.nipt
  confidence numeric(4,3) default 1, description text, storage_path text, sha256 text,
  is_paid boolean not null default false, paid_at date, pay_deadline date,
  created_at timestamptz default now(), reviewed_by uuid, reviewed_at timestamptz,
  unique (company_id, fic),
  check (abs(total_wo_vat + vat - total) < 1)
);

create table document_items (id bigserial primary key, document_id uuid references documents on delete cascade, name text, qty numeric(18,3), unit_price numeric(18,4), line_total numeric(18,4));

create table goods_receipts (id uuid primary key default gen_random_uuid(), company_id uuid references companies, warehouse_id uuid references warehouses, activity_id uuid references activities,
  counterparty_id uuid references counterparties, document_id uuid references documents, received_at date not null, received_by uuid, match text check (match in ('ok','diff','missing_invoice')) default 'missing_invoice', note text);

create table goods_receipt_lines (id bigserial primary key, receipt_id uuid references goods_receipts on delete cascade, name text, qty_received numeric(18,3), qty_invoiced numeric(18,3));

create table extraction_runs (id bigserial primary key, document_id uuid references documents, model text, prompt_version text, confidence numeric(4,3), fields_low text[], raw jsonb, created_at timestamptz default now());

create table audit_log (id bigserial primary key, at timestamptz default now(), actor uuid, company_id uuid, action text, payload jsonb);

create table sync_runs (id bigserial primary key, company_id uuid references companies, endpoint text, from_date date, to_date date, fetched int, inserted int, ran_at timestamptz default now());

-- Lëvizjet e stokut (ngarkohen nga goods_receipt_lines dhe document_items e shitjeve)
create table stock_movements (
  id bigserial primary key, company_id uuid not null references companies, warehouse_id uuid not null references warehouses,
  activity_id uuid references activities, article_id text, article_name text,
  move text not null check (move in ('in','out','adjust','count','transfer','return','scrap','stockout')), qty numeric(18,3) not null,
  unit_cost numeric(18,4), doc_id uuid references documents on delete set null, occurred_on date not null, created_at timestamptz default now());

-- intercompany: plotësohet nga trigger, jo nga klienti
create or replace function tg_documents_intercompany() returns trigger as $$
begin
  new.intercompany := exists (select 1 from counterparties p join companies c on c.nipt = p.nipt where p.id = new.counterparty_id);
  return new; end $$ language plpgsql;

create trigger documents_intercompany before insert or update of counterparty_id on documents
  for each row execute function tg_documents_intercompany();

-- Master i artikujve + batch/skadenca (baza e 20 raporteve të magazinës)
create table articles (id uuid primary key default gen_random_uuid(), company_id uuid references companies on delete cascade,
  name text not null, unit text not null default 'copë', category text, std_cost numeric(18,4), shelf_life_days int,
  barcode text, legacy_code text, reorder_qty numeric(18,3) default 8, active boolean not null default true, unique (company_id, barcode), unique (company_id, legacy_code));

create table stock_batches (id uuid primary key default gen_random_uuid(), company_id uuid not null references companies,
  warehouse_id uuid references warehouses, activity_id uuid references activities, article_id uuid references articles,
  batch_no text, qty numeric(18,3) not null check (qty >= 0), unit_cost numeric(18,4), received_on date not null,
  expiry date, supplier_id uuid references counterparties, document_id uuid references documents on delete set null);

-- Prodhimi: urdhri + përbërja (receta reale, jo vlerësim) → 16 raporte prodhimi
create table production_orders (id uuid primary key default gen_random_uuid(), company_id uuid not null references companies,
  activity_id uuid references activities, warehouse_id uuid references warehouses, line_name text not null, batch_no text,
  planned_qty numeric(18,3) not null check (planned_qty > 0), actual_qty numeric(18,3), output_article_id uuid references articles,
  yield_pct numeric(6,2), material_cost numeric(18,4), labor_hours numeric(8,2), labor_cost numeric(18,4),
  energy_kwh numeric(12,3), water_m3 numeric(12,3), machine_hours numeric(8,2), loss_kg numeric(18,3), loss_reason text,
  reject_qty numeric(18,3) not null default 0, rework_qty numeric(18,3) not null default 0, cost_total numeric(18,4),
  own_retail boolean not null default false, produced_on date not null, status text not null default 'planifikuar'
    check (status in ('planifikuar','në proces','përfunduar')), created_by uuid);

create table production_inputs (id bigserial primary key, order_id uuid references production_orders on delete cascade,
  article_id uuid references articles, bom_qty numeric(18,4), qty_consumed numeric(18,3), unit_cost numeric(18,4),
  cost numeric(18,4), check (qty_consumed >= 0));

-- Marketing: fushata + metrika (15 raporte) — spend-i lidhet me documents (kind='expense') nga fatura e agjensisë
create table campaigns (id uuid primary key default gen_random_uuid(), company_id uuid not null references companies,
  activity_id uuid references activities, name text not null, channel text not null, goal text, agency text, audience text, region text,
  start_date date not null, end_date date not null, spend numeric(18,4) not null default 0 check (spend >= 0),
  impressions int not null default 0, clicks int not null default 0, leads int not null default 0, sales_attr int not null default 0,
  revenue_attributed numeric(18,4) not null default 0, discount_cost numeric(18,4) not null default 0, coupons_used int not null default 0,
  new_customers int not null default 0, returning_customers int not null default 0, status text not null default 'planifikuar',
  check (end_date >= start_date));

-- Profilimi i përdoruesit: identiteti është te auth.users, rolet/2FA këtu (3 raportet e gjurmueshmërisë)
create table user_profiles (user_id uuid primary key references auth.users on delete cascade, display_name text, role text not null,
  two_factor boolean not null default false, last_login_at timestamptz, devices text, created_at timestamptz default now());

-- gjurma e dërgesave WhatsApp (kontestim: kush ç'ka dërguar, kur, në cilin numër)
create table wa_messages (id uuid primary key default gen_random_uuid(), company_id uuid not null references companies,
  activity_id uuid references activities, document_id uuid references documents, goods_receipt_id uuid references goods_receipts,
  kind text not null check (kind in ('invoice','reminder','receipt_request')), channel text not null default 'whatsapp',
  to_phone text not null, body text not null, attachment_url text, sent_by uuid references auth.users, sent_at timestamptz not null default now(),
  delivered_at timestamptz, replied_at timestamptz, matched_document_id uuid references documents);

-- çfarë ka dalë nga sistemi (Excel/PDF/print/WhatsApp) → mohohet „s'jam në dijeni“
create table export_log (id bigserial primary key, company_id uuid references companies, activity_id uuid references activities,
  report_id text, kind text not null check (kind in ('xlsx','pdf','csv','print','whatsapp')), row_count integer not null default 0,
  bytes integer, filters jsonb not null default '{}'::jsonb, made_by uuid references auth.users, made_at timestamptz not null default now());

-- 0002 · Shtresa semantike: 114 raportet + asistenti lexojnë NGA KËTO, jo nga tabelat e zhveshura.

-- Shtresa semantike për asistentin
create materialized view mv_activity_pnl_monthly as
select d.company_id, d.activity_id, a.name as activity_name, date_trunc('month', d.issue_date)::date as month,
  sum(d.total_wo_vat) filter (where d.kind='sale')     as sales,
  sum(d.total_wo_vat) filter (where d.kind='purchase') as purchases,
  sum(d.total_wo_vat) filter (where d.kind='expense')  as expenses,
  sum(d.vat) filter (where d.kind='sale') as vat_out, sum(d.vat) filter (where d.kind<>'sale') as vat_in,
  bool_or(d.intercompany) as has_intercompany
from documents d left join activities a on a.id = d.activity_id
where d.status = 'posted' group by 1,2,3,4;

-- Pamjet që i përdor UI-ja dhe asistenti (të gjitha vetëm SELECT)
create view v_open_exceptions as
select 'missing_invoice'::text as kind, gr.company_id, gr.activity_id, gr.warehouse_id, gr.id as ref_id,
       gr.received_at as date, gr.counterparty_id, current_date - gr.received_at as days_open
from goods_receipts gr where gr.document_id is null
union all
select 'low_confidence', d.company_id, d.activity_id, d.warehouse_id, d.id, d.issue_date, d.counterparty_id, null
from documents d where d.status = 'review';

create view v_vat_month as
select d.company_id, date_trunc('month', d.issue_date)::date as month,
  sum(d.vat) filter (where d.kind='sale') as vat_out,
  sum(d.vat) filter (where d.kind<>'sale' and d.status='posted') as vat_in,
  count(*) filter (where d.kind='sale') as n_sales,
  count(*) filter (where d.kind<>'sale') as n_purchases,
  count(*) filter (where d.kind<>'sale' and d.fic is null) as n_without_fic
from documents d group by 1,2;

create view v_supplier_aging as
select company_id, counterparty_id, min(pay_deadline) as oldest_due,
  current_date - min(pay_deadline) as days_overdue, sum(total) as open_amount
from documents where kind<>'sale' and not is_paid and pay_deadline is not null and status='posted'
group by 1,2;

create view v_price_anomalies as
select d.company_id, i.name as article, min(i.unit_price) as min_price, max(i.unit_price) as max_price,
  max(i.unit_price) - min(i.unit_price) as spread, count(distinct d.counterparty_id) as suppliers
from documents d join document_items i on i.document_id = d.id
where d.kind='purchase' and d.status='posted' group by 1,2 having count(distinct d.counterparty_id) > 1;

-- Shtresa semantike: të 114 raportet lexojnë nga këto view (LLM-ja gjithashtu), jo nga tabelat e zhveshura
create view v_rpt_items as
select d.company_id, d.activity_id, d.warehouse_id, d.kind, d.status, d.source, d.issue_date, d.counterparty_id,
  i.name as article, i.qty, i.unit_price, i.line_total, a.std_cost, a.category, a.unit,
  (i.line_total - i.qty * coalesce(a.std_cost, i.unit_price)) as margin,
  (i.qty * coalesce(a.std_cost, i.unit_price)) as cost
from documents d join document_items i on i.document_id = d.id
left join articles a on a.company_id = d.company_id and a.name = i.name;

create view v_rpt_stock as
select m.company_id, m.warehouse_id, m.activity_id, m.article_id, m.article_name, m.move, m.occurred_on, m.qty, m.unit_cost,
  sum(case when m.move in ('in','count','adjust','transfer','return') then m.qty else -m.qty end)
    over (partition by m.warehouse_id, m.article_id order by m.occurred_on rows unbounded preceding) as running_qty
from stock_movements m;

-- 0003 · Indeksit për shtegjet reale të raporteve (grupim + filtrat)

create index on stock_movements (warehouse_id, article_id, occurred_on);

create index on articles (company_id, category);

create index on articles (barcode) where barcode is not null;

create index on stock_batches (warehouse_id, expiry);

create index on production_orders (company_id, produced_on);

create index on production_orders (output_article_id);

create index on campaigns (company_id, start_date);

create index on wa_messages (company_id, sent_at desc);

create index on wa_messages (document_id) where document_id is not null;

create index on export_log (company_id, made_at desc);

-- 0004 · RLS: secili përdorues sheh vetëm kompanitë ku ka membership (dhe magazinën/Aktivitetin e vet)

-- Sinkronizimi (edge function → easyPos Cloud API → upsert):
--   insert into documents (...) select ... on conflict (company_id, fic) do nothing;
--   → cron që rinis nuk dyfishon kurrë; vlerat nga CIS vijnë si string → duhet ::numeric.
-- RLS: çdo përdorues sheh vetëm kompanitë ku ka membership (dhe aktivitetin/magazinën e vet nëse roli e kufizon)
alter table documents enable row level security;

alter table articles enable row level security;

create policy articles_read on articles for select using (
  exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = articles.company_id));

alter table stock_batches enable row level security;

create policy batches_read on stock_batches for select using (
  exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = stock_batches.company_id));

alter table production_orders enable row level security;

create policy prod_read on production_orders for select using (
  exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = production_orders.company_id));

create policy prod_write on production_orders for update using (
  exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = production_orders.company_id and m.role in ('owner','manager','accountant')));

alter table production_inputs enable row level security;

create policy prod_in_read on production_inputs for select using (
  exists (select 1 from production_orders o join memberships m on m.user_id = auth.uid() and m.company_id = o.company_id where o.id = production_inputs.order_id));

alter table campaigns enable row level security;

create policy camp_read on campaigns for select using (
  exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = campaigns.company_id));

alter table user_profiles enable row level security;

create policy profiles_read on user_profiles for select using (
  user_id = auth.uid() or exists (select 1 from memberships m where m.user_id = auth.uid() and m.role in ('owner','manager')));

alter table goods_receipts enable row level security;

create policy receipts_read on goods_receipts for select using (
  exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = goods_receipts.company_id));

alter table document_items enable row level security;

create policy items_read on document_items for select using (
  exists (select 1 from documents d join memberships m on m.user_id = auth.uid() and m.company_id = d.company_id
          where d.id = document_items.document_id));

alter table stock_movements enable row level security;

create policy stock_read on stock_movements for select using (
  exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = stock_movements.company_id
          and (m.warehouse_id is null or m.warehouse_id = stock_movements.warehouse_id)));

-- magazinieri shkruan vetëm pranimet në magazinën e vet
create policy receipts_insert on goods_receipts for insert with check (
  exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = goods_receipts.company_id
          and m.role = 'warehouse' and (m.warehouse_id is null or m.warehouse_id = goods_receipts.warehouse_id)));

create policy documents_read on documents for select using (
  exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = documents.company_id
          and (m.activity_id is null or m.activity_id = documents.activity_id)
          and (m.warehouse_id is null or m.warehouse_id = documents.warehouse_id)));

alter table wa_messages enable row level security;

alter table export_log enable row level security;

create policy wa_read on wa_messages for select using (exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = wa_messages.company_id));

create policy wa_insert on wa_messages for insert with check (exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = wa_messages.company_id));

create policy export_read on export_log for select using (exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = export_log.company_id));

create policy export_insert on export_log for insert with check (exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = export_log.company_id));
