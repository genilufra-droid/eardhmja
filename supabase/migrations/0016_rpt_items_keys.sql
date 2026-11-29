-- 0016_rpt_items_keys.sql — `v_rpt_items` të ketë kyçet që SQL-ja e asistentit (dhe
-- ç'do model gjuhe që e shkruan atë SQL) i supozon natyrshëm.
--
-- Pse: `assistant-sql` e planit «Çmimet mesatare sipas artikullit» shkruajti
--   `join articles a on a.id = s.article_id` · `avg(s.unit_cost)` · `filt(m,'s.occurred_on')`
-- dhe live-u ktheu `400 · column "s.article_id" does not exist` (e matur 2026-11-28 me
-- JWT-në reale të përdoruesit). Dy zgjidhje ishin të mundshme: të rishkruhej plani (bërë
-- në `supabase/functions/assistant-sql/index.ts`, por trupi i deployuar është version tjetër)
-- ose t'i jephej pamjes emrat që të gjithë presin. E dyta zgjidhet këtu sepse nuk
-- shmang vetëm planin tonë — ç'do SQL e gjeneruar nga një LLM për «artikuj + çmime»
-- do të përfundojë me këta tre emra, dhe secila gabim = 400 për përdoruesin.
--
-- Rregulli i ndjekur: ASNJË kolonë ekzistuese nuk rrembyllet, vetëm shtohen; join-i
-- me `articles` mbetet nga emri (nuk ka `document_items.article_id` në këtë skemë),
-- prandaj `article_id` mund të jetë NULL aty ku artikulli i faturës s'ka përputhje.
-- `create or replace view` ruan oid-in → të 3 grantet nga 0009 dhe politikat RLS të
-- pamjes mbeten si ishin (u verifikua me `information_schema.role_table_grants`).

create or replace view v_rpt_items as
select d.company_id, d.activity_id, d.warehouse_id, d.kind, d.status, d.source, d.issue_date, d.counterparty_id,
  i.name as article, i.qty, i.unit_price, i.line_total, a.std_cost, a.category, a.unit,
  (i.line_total - i.qty * coalesce(a.std_cost, i.unit_price)) as margin,
  (i.qty * coalesce(a.std_cost, i.unit_price)) as cost,
  -- ——— kyçet e shtatura (0016) ———
  a.id         as article_id,   -- referenca e artikullit, NULL nëse emri s'përputhet
  d.issue_date as occurred_on,  -- sama me `issue_date`, me emrin që përdor `v_rpt_stock`
  coalesce(a.std_cost, i.unit_price) as unit_cost   -- kosto për njësi, e njëjtë logjikë si `cost`
from documents d join document_items i on i.document_id = d.id
left join articles a on a.company_id = d.company_id and a.name = i.name
where public.is_service() or public.is_member_of(d.company_id);

comment on column v_rpt_items.article_id is
  'kyçi i artikullit (nga përputhja me articles.name); NULL = artikull i faturës pa kartelë';
comment on column v_rpt_items.occurred_on is
  'alias i issue_date — emri që përdor v_rpt_stock, që një SQL të mos dështojë nga ndryshimi i emrave';
comment on column v_rpt_items.unit_cost is
  'kosto mesatare për njësi = std_cost e artikullit, tërthazi çmimi i rreshtit';
