-- 0007 · Pamjet filtruhen sipas memberships (pamja e kalon RLS-në e tabelës bazë)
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
