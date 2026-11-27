-- 0006 · RLS për pjesën tjetër + të drejtat e shkrimit (pa këto aplikacioni lexon por nuk shkruan)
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
  using (public.is_member_of(company_id, public.stock_writable()))
  with check (public.is_member_of(company_id, public.stock_writable()));
-- RLS duhet aktivizuar PËR KËTO DYA politika: pa të, politika është kod i vdekur
-- dhe tabela lexohet nga çdo përdorues i identifikuar (dedektuar nga Postgres real).
alter table goods_receipt_lines enable row level security;
create policy receipts_lines_read on goods_receipt_lines for select to authenticated
  using (exists (select 1 from goods_receipts g where g.id = goods_receipt_lines.receipt_id
                 and public.is_member_of(g.company_id)));
create policy receipts_lines_write on goods_receipt_lines for all to authenticated
  using (exists (select 1 from goods_receipts g where g.id = goods_receipt_lines.receipt_id
                 and public.is_member_of(g.company_id, public.stock_writable())))
  with check (exists (select 1 from goods_receipts g where g.id = goods_receipt_lines.receipt_id
                 and public.is_member_of(g.company_id, public.stock_writable())));
alter table stock_movements enable row level security;
create policy stock_write on stock_movements for insert to authenticated
  with check (public.is_member_of(company_id, public.stock_writable())
              or exists (select 1 from memberships m where m.user_id = auth.uid()
                         and m.company_id = stock_movements.company_id and m.role = 'warehouse'));
create policy stock_update on stock_movements for update to authenticated
  using (public.is_member_of(company_id, public.stock_writable()));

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
  with check (public.is_member_of(company_id, public.stock_writable()));
create policy batches_update on stock_batches for update to authenticated
  using (public.is_member_of(company_id, public.stock_writable()));
-- emri i politikës është unik PËR TABELË, jo për komandë: 0004 e ka prod_write (update),
-- prandaj kjo quhet prod_insert (përndryshe 42710 në ekzekutim real).
create policy prod_insert on production_orders for insert to authenticated
  with check (public.is_member_of(company_id, public.production_writable()));
create policy prod_in_write on production_inputs for insert to authenticated
  with check (exists (select 1 from production_orders o where o.id = production_inputs.order_id
                      and public.is_member_of(o.company_id, array['owner','manager','warehouse'])));
create policy camp_write on campaigns for all to authenticated
  using (public.is_member_of(company_id, public.marketing_writable()))
  with check (public.is_member_of(company_id, public.marketing_writable()));
create policy profiles_update on user_profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
