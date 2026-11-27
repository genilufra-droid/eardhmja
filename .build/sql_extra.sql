-- gjurma e dërgesave WhatsApp (kontestim: kush ç'ka dërguar, kur, në cilin numër)
create table wa_messages (id uuid primary key default gen_random_uuid(), company_id uuid not null references companies,
  activity_id uuid references activities, document_id uuid references documents, goods_receipt_id uuid references goods_receipts,
  kind text not null check (kind in ('invoice','reminder','receipt_request')), channel text not null default 'whatsapp',
  to_phone text not null, body text not null, attachment_url text, sent_by uuid references users, sent_at timestamptz not null default now(),
  delivered_at timestamptz, replied_at timestamptz, matched_document_id uuid references documents);
create index on wa_messages (company_id, sent_at desc);
create index on wa_messages (document_id) where document_id is not null;
alter table wa_messages enable row level security;
-- çfarë ka dalë nga sistemi (Excel/PDF/print/WhatsApp) → mohohet „s'jam në dijeni“
create table export_log (id bigserial primary key, company_id uuid references companies, activity_id uuid references activities,
  report_id text, kind text not null check (kind in ('xlsx','pdf','csv','print','whatsapp')), row_count integer not null default 0,
  bytes integer, filters jsonb not null default '{}'::jsonb, made_by uuid references users, made_at timestamptz not null default now());
create index on export_log (company_id, made_at desc);
alter table export_log enable row level security;
create policy wa_read on wa_messages for select using (exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = wa_messages.company_id));
create policy wa_insert on wa_messages for insert with check (exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = wa_messages.company_id));
create policy export_read on export_log for select using (exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = export_log.company_id));
create policy export_insert on export_log for insert with check (exists (select 1 from memberships m where m.user_id = auth.uid() and m.company_id = export_log.company_id));
