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
