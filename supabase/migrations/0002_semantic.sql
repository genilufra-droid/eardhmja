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
