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
