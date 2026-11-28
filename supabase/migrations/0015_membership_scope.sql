-- 0015 · scope-i i anëtaresisë — ndreqje pas PROVËS LIVE të raundit 2
-- Matja (2026-11-28): 25 pohime → 24 ✓ / 1 ✗. Insert i thjeshtë në `documents`
-- kalonte, por Ç'DO `on conflict` (edhe DO NOTHING) dështonte me
--   42501 · new row violates row-level security policy for table "documents"
-- sepkaq PostgreSQL zbaton politikat e LEXIMIT mbi rreshtin kur ka ON CONFLICT, dhe
-- `documents_read` kërkon anëtaresí pa scope OSE me të njëjtin activity_id.
-- `enroll_org` e lidhte pronarin me aktivitetin e vetëm që krijonte → ç'do dokument
-- pa atë activity_id (pra të gjithë ata të faqes) ishte i padukshëm edhe për pronarin.
--   1) trigger në memberships: asnjë anëtaresí 'owner' me activity_id/warehouse_id.
--   2) put_document: dokumenti pa scope trashëgon scope-in e anëtaresisë, që anëtarët
--      të kufizuar të lexojnë përsëri atë që shkruajnë.
-- Logjika tjetër (konflikti optimistik, rregullimi i aritmetikes, artikujt, audit_log)
-- dhe nënshkrimi i funksionit (security invoker) nuk ndryshojnë.

-- 1) «pronari pa scope» bëhet rregull i skemës, jo i një funksioni të vetëm
create or replace function public.tg_memberships_owner_unscope()
returns trigger language plpgsql as $t$
begin
  if new.role = 'owner' then
    new.activity_id := null; new.warehouse_id := null;
  end if;
  return new;
end $t$;
comment on function public.tg_memberships_owner_unscope() is 'Invariant: anëtaresia owner nuk mbart kufizim aktiviteti/magazini.';

drop trigger if exists memberships_owner_unscope on public.memberships;
create trigger memberships_owner_unscope before insert or update of activity_id, warehouse_id
  on public.memberships for each row execute function public.tg_memberships_owner_unscope();

-- 2) put_document me trashëgimi scope-i
create or replace function public.put_document(p_doc jsonb, p_if_updated_at timestamptz default null)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := nullif(coalesce(p_doc ->> 'id', ''), '')::uuid;
  v_comp uuid := nullif(coalesce(p_doc ->> 'company_id', ''), '')::uuid;
  v_party uuid;
  v_act uuid := nullif(p_doc ->> 'activity_id', '')::uuid;
  v_wh uuid := nullif(p_doc ->> 'warehouse_id', '')::uuid;
  v_act2 uuid; v_wh2 uuid;
  v_items jsonb := coalesce(p_doc -> 'items', '[]'::jsonb);
  v_row jsonb;
  v_now timestamptz := now();
  v_wo numeric := coalesce((p_doc ->> 'total_wo_vat')::numeric, 0);
  v_vat numeric := coalesce((p_doc ->> 'vat')::numeric, 0);
  v_tot numeric := coalesce((p_doc ->> 'total')::numeric, 0);
  v_fix boolean := false;
  r record;
  v_sum numeric := 0;
begin
  -- documents_check kërkon |pa_tvsh + tvsh - total| < 1: nëse një redaktim lokal e ka
  -- thyer aritmetikën, rregullohet totali (jo të dhënat), dhe konflikti njoftohet.
  if abs(v_wo + v_vat - v_tot) >= 1 then
    v_tot := round(v_wo + v_vat, 2); v_fix := true;
  end if;
  if v_uid is null then raise exception 'pa sesion · put_document kërkon JWT të përdoruesit'; end if;
  if v_comp is null then raise exception 'company_id mungon'; end if;
  if not public.is_member_of(v_comp, public.writable_roles()) then
    raise exception 'roli yt në këtë kompani s''lejon regjistrim dokumentesh (owner/menaxhere/kontabilitet)';
  end if;
  if nullif(coalesce(p_doc ->> 'inv_num', ''), '') is null then raise exception 'nr. i faturës mungon'; end if;
  if jsonb_typeof(v_items) <> 'array' then v_items := '[]'::jsonb; end if;
  -- vlera jashtë enum-it dhënon mesazh të qartë, jo «invalid input syntax»
  if not public.enum_ok('doc_kind', nullif(p_doc ->> 'kind', '')) then raise exception 'kind i panjohur: %', p_doc ->> 'kind'; end if;
  if not public.enum_ok('doc_source', nullif(p_doc ->> 'source', '')) then raise exception 'source i panjohur: %', p_doc ->> 'source'; end if;
  if not public.enum_ok('doc_status', nullif(p_doc ->> 'status', '')) then raise exception 'status i panjohur: %', p_doc ->> 'status'; end if;

  -- nëse anëtaresia ka scope (aktivitet/magazij), dokumenti merr të njëjtin scope:
  -- përndryshe politika e leximit e fsheh rreshtin sapo u shkrua (dhe upsert dështon).
  if v_act is null or v_wh is null then
    select coalesce(v_act, m.activity_id), coalesce(v_wh, m.warehouse_id) into v_act2, v_wh2
      from memberships m where m.user_id = v_uid and m.company_id = v_comp;
    if found then v_act := v_act2; v_wh := v_wh2; end if;
  end if;

  v_party := public.ensure_counterparty(p_doc ->> 'counterparty_name', p_doc ->> 'counterparty_nipt',
                                        coalesce(p_doc ->> 'country', 'AL'));
  if v_id is null then v_id := gen_random_uuid(); end if;

  -- konflikti: nëse_lexuesi ka parë një version tjetër, ndalohet shkrimi
  if p_if_updated_at is not null then
    select to_jsonb(d) into v_row from documents d where d.id = v_id;
    if v_row is not null and coalesce((v_row ->> 'updated_at')::timestamptz, v_now) > p_if_updated_at then
      return jsonb_build_object('ok', false, 'conflict', true, 'id', v_id, 'remote', v_row);
    end if;
  end if;

  insert into documents as d (
    id, company_id, activity_id, warehouse_id, kind, source, status, counterparty_id, inv_num,
    issue_date, total_wo_vat, vat, total, currency_code, ex_rate, fic, iic, type_of_inv,
    intercompany, confidence, description, is_paid, paid_at, pay_deadline, pay_state,
    fiscal_state, fiscal_attempts, fiscal_error, fiscal_at, corr_of, corr_type, merged_into,
    created_at, updated_at
  ) values (
    v_id, v_comp,
    v_act, v_wh,
    coalesce(nullif(p_doc ->> 'kind', ''), 'sale')::public.doc_kind, coalesce(nullif(p_doc ->> 'source', ''), 'manual')::public.doc_source,
    coalesce(nullif(p_doc ->> 'status', ''), 'review')::public.doc_status, v_party,
    trim(p_doc ->> 'inv_num'), coalesce(nullif(p_doc ->> 'date', ''), '')::date,
    v_wo, v_vat, v_tot, coalesce(nullif(p_doc ->> 'currency_code', ''), 'ALL'),
    coalesce((p_doc ->> 'ex_rate')::numeric, 1),
    nullif(p_doc ->> 'fic', ''),
    nullif(p_doc ->> 'iic', ''), nullif(p_doc ->> 'type_of_inv', ''),
    coalesce((p_doc ->> 'intercompany')::boolean, false),
    coalesce((p_doc ->> 'confidence')::numeric, 1), nullif(p_doc ->> 'note', ''),
    coalesce((p_doc ->> 'paid')::boolean, false), nullif(p_doc ->> 'paid_at', '')::date,
    nullif(p_doc ->> 'pay_deadline', '')::date, coalesce(nullif(p_doc ->> 'pay_state', ''), 'ok'),
    coalesce(nullif(p_doc ->> 'fiscal_state', ''), 'none'), coalesce((p_doc ->> 'fiscal_attempts')::int, 0),
    nullif(p_doc ->> 'fiscal_error', ''), nullif(p_doc ->> 'fiscal_at', '')::timestamptz,
    nullif(p_doc ->> 'corr_of', '')::uuid, nullif(p_doc ->> 'corr_type', ''), nullif(p_doc ->> 'merged_into', '')::uuid,
    now(), v_now
  )
  on conflict (id) do update set
    status = excluded.status, counterparty_id = excluded.counterparty_id, inv_num = excluded.inv_num,
    issue_date = excluded.issue_date, total_wo_vat = excluded.total_wo_vat, vat = excluded.vat,
    total = excluded.total, currency_code = excluded.currency_code, ex_rate = excluded.ex_rate,
    fic = coalesce(excluded.fic, d.fic), iic = coalesce(excluded.iic, d.iic),
    type_of_inv = coalesce(excluded.type_of_inv, d.type_of_inv),
    description = coalesce(excluded.description, d.description),
    is_paid = excluded.is_paid, paid_at = excluded.paid_at, pay_deadline = excluded.pay_deadline,
    pay_state = excluded.pay_state, fiscal_state = excluded.fiscal_state,
    fiscal_attempts = greatest(excluded.fiscal_attempts, d.fiscal_attempts),
    fiscal_error = excluded.fiscal_error, fiscal_at = excluded.fiscal_at,
    confidence = excluded.confidence, activity_id = excluded.activity_id,
    warehouse_id = excluded.warehouse_id, updated_at = now()
  returning to_jsonb(d) into v_row;

  if coalesce((p_doc ->> 'replace_items')::boolean, true) then
    delete from document_items where document_id = v_id;
    for r in select * from jsonb_array_elements(v_items) with ordinality as x (j, n) loop
      insert into document_items (document_id, name, qty, unit_price, line_total)
      values (v_id,
        left(coalesce(nullif(r.j ->> 'name', ''), 'pa emër'), 200),
        coalesce((r.j ->> 'qty')::numeric, 0),
        coalesce((r.j ->> 'unit_price')::numeric, 0),
        coalesce((r.j ->> 'line_total')::numeric, (r.j ->> 'total')::numeric, 0));
      v_sum := v_sum + coalesce((r.j ->> 'line_total')::numeric, (r.j ->> 'total')::numeric, 0);
    end loop;
  end if;

  insert into audit_log (actor, company_id, action, payload)
  values (v_uid, v_comp, 'doc.put', jsonb_build_object('id', v_id, 'nr', p_doc ->> 'inv_num',
            'items', jsonb_array_length(v_items), 'sum_items', round(v_sum, 2)));

  return jsonb_build_object('ok', true, 'conflict', false, 'id', v_id,
    'updated_at', v_row ->> 'updated_at', 'items', jsonb_array_length(v_items),
    'status', v_row ->> 'status', 'total', v_row ->> 'total',
    'sum_fixed', v_fix, 'note', case when v_fix then 'totali u rregullua në pa_tvsh + tvsh' else null end);
end $$;

revoke execute on function public.put_document(jsonb, timestamptz) from public;
grant execute on function public.put_document(jsonb, timestamptz) to authenticated, service_role;
