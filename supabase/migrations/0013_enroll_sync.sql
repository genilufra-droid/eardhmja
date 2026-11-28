-- 0013 · Regjistrim i hapur (onboarding), ftesa për bashkim, dhe shkruarje në cloud
--
-- Tri gjëra që mbanin sistemin gjysmë-online, dhe që të tre janë hapa konkretë:
--
--  1) **Regjistrimi**: `companies`/`memberships` kanë vetëm SELECT për
--     `authenticated` (e matur në 0004/0006 — 0 politika INSERT), prandaj një
--     përdorues i ri s'mund t'i krijojë vetë organizatën. Zgjidhja është një funksion
--     i vetëm `security definer` që bën ç’do hap tjetër **nën RLS-në e vet**
--     (`put_document` etj. mbeten `security invoker`): verifikon që thirrësi nuk është
--     anëtar i asnjë organizate, normalizon NIPT-in, e refuzon nëse ekziston (që të
--     mos hyjë askush në librat e dikujt tjetër), dhe krijon kompani + aktivitet +
--     magazinë + anëtesi `owner` + profil, gjithçka në një transaksion.
--  2) **Bashkimi me ftesë**: `org_invites` + `accept_invite()`. Pa këtë, punonjësi i
--     dytë s'ka rrugë ligjore të hyjë në organizatën e njëjtë.
--  3) **Shkrimi nga faqja**: `updated_at` + trigger në tabelat që redaktohen në UI,
--     `ensure_counterparty()` (palët identifikohen me emër/NIPT, jo me UUID që shpiket
--     klienti) dhe `put_document()` që shkruan dokumentin **dhe** artikujt e tij në një
--     hap, me kontroll optimist konflikti (`p_if_updated_at`). `stock_movements` dhe
--     `audit_log` kanë `id bigint` (bigserial) → ato janë vetëm shtim (insert),
--     gjë që app-i e trajton me një hije për përmbajtje.
--
-- Idempotent: ç’do pohim mund të ripërsëritet.

-- ── 1) companies: gjendja e organizatës + auditi i krijimit ─────────────────────
alter table companies add column if not exists state text not null default 'active';
alter table companies add column if not exists created_by uuid;
alter table companies add column if not exists created_at timestamptz not null default now();
alter table companies add column if not exists phone text;
alter table companies add column if not exists municipality text;
alter table companies add column if not exists email text;
do $$ begin
  alter table companies add constraint companies_state_check check (state in ('pending', 'active', 'suspended'));
exception when duplicate_object then null; end $$;
comment on column companies.state is 'pending = NIPT i regjistruar por i unverifikuar te QKB; active = i gatshëm për fiskalizim; suspended = i ngrirë nga pronari';
comment on column companies.created_by is 'user_id që krijoi organizatën (vetëm nga enroll_org / accept_invite)';
create index if not exists companies_state_idx on companies (state, created_at desc);

-- ── 2) org_invites: ftesa për t'u bashkuar me një organizatë ekzistuese ──────────
create table if not exists org_invites (
  code text primary key,
  company_id uuid not null references companies (id) on delete cascade,
  role text not null default 'accountant',
  max_uses integer not null default 25,
  uses integer not null default 0,
  note text,
  created_by uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  constraint org_invites_role_check check (role in ('owner', 'manager', 'accountant', 'warehouse', 'cashier', 'marketing')),
  constraint org_invites_uses_check check (uses >= 0 and max_uses > 0)
);
comment on table org_invites is 'Kodi i ftesës qarkullon nga pronari te punonjësi; `accept_invite()` e konsumon një herë për përdorues.';
alter table org_invites enable row level security;
drop policy if exists org_invites_read on org_invites;
create policy org_invites_read on org_invites for select to authenticated
  using (public.is_member_of(company_id, public.writable_roles()));
drop policy if exists org_invites_write on org_invites;
create policy org_invites_write on org_invites for insert to authenticated
  with check (public.is_member_of(company_id, array['owner', 'manager']));
drop policy if exists org_invites_upd on org_invites;
create policy org_invites_upd on org_invites for update to authenticated
  using (public.is_member_of(company_id, array['owner', 'manager']))
  with check (public.is_member_of(company_id, array['owner', 'manager']));
drop policy if exists org_invites_del on org_invites;
create policy org_invites_del on org_invites for delete to authenticated
  using (public.is_member_of(company_id, array['owner', 'manager']));
grant select, insert, update, delete on org_invites to authenticated;

-- ── 3) enroll_log: dora e kufizimit (pa këtë, regjistrimi bëhet fabrikë kompanish) ─
create table if not exists enroll_log (
  id bigserial primary key,
  actor uuid,
  email text,
  kind text not null,
  ok boolean not null,
  why text,
  at timestamptz not null default now()
);
comment on table enroll_log is 'Vetëm funksionet security definer shkruajnë/këtujnë këtu; RLS aktive + 0 politika = asnjë lexim direkt.';
alter table enroll_log enable row level security;
create index if not exists enroll_log_actor_at_idx on enroll_log (actor, at desc);

-- ── 4) updated_at + trigger (konflikti matet, nuk supozohet) ─────────────────────
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

-- kolona `updated_at` shprehet rresht pas rreshti (jo brenda `execute format`): testi i kontratës
-- SQL↔JS e lexon skemën me parser statik, dhe një kolonë e fshehur në DO-block është kolonë fantazmë.
alter table companies add column if not exists updated_at timestamptz not null default now();
alter table documents add column if not exists updated_at timestamptz not null default now();
alter table campaigns add column if not exists updated_at timestamptz not null default now();
alter table cash_days add column if not exists updated_at timestamptz not null default now();
alter table articles add column if not exists updated_at timestamptz not null default now();
alter table counterparties add column if not exists updated_at timestamptz not null default now();
alter table goods_receipts add column if not exists updated_at timestamptz not null default now();

do $$
declare t text;
begin
  foreach t in array array['companies', 'documents', 'campaigns', 'cash_days', 'articles', 'counterparties', 'goods_receipts'] loop
    execute format('drop trigger if exists trg_%s_updated_at on public.%I', t, t);
    execute format('create trigger trg_%s_updated_at before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- ── 5) palët: identifikim me emër + NIPT, jo me UUID të shpikur nga klienti ───────
create unique index if not exists counterparties_name_nipt_uniq
  on counterparties (lower(name), coalesce(upper(nipt), ''));

create or replace function public.ensure_counterparty(p_name text, p_nipt text default null, p_country text default 'AL')
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_nipt text := upper(regexp_replace(coalesce(p_nipt, ''), '[^A-Za-z0-9]', '', 'g'));
  v_id uuid;
begin
  if v_name = '' then raise exception 'emri i palës mungon'; end if;
  select id into v_id from counterparties
    where lower(name) = lower(v_name) and coalesce(upper(nipt), '') = coalesce(v_nipt, '') limit 1;
  if v_id is not null then return v_id; end if;
  begin
    insert into counterparties (id, name, nipt, country)
      values (gen_random_uuid(), v_name, nullif(v_nipt, ''), coalesce(nullif(p_country, ''), 'AL'))
      returning id into v_id;
  exception when unique_violation then
    select id into v_id from counterparties
      where lower(name) = lower(v_name) and coalesce(upper(nipt), '') = coalesce(v_nipt, '') limit 1;
  end;
  return v_id;
end $$;
comment on function public.ensure_counterparty(text, text, text) is 'Gjen ose krijon palën sipas (emër, NIPT). RLS e counterparties nuk ka kufizime shkrimi (të dhën publike tregu), prandaj security invoker.';

-- ── 6) put_document: dokument + artikuj, atomic, me kontroll konflikti ────────────
create or replace function public.put_document(p_doc jsonb, p_if_updated_at timestamptz default null)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := nullif(coalesce(p_doc ->> 'id', ''), '')::uuid;
  v_comp uuid := nullif(coalesce(p_doc ->> 'company_id', ''), '')::uuid;
  v_party uuid;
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
    nullif(p_doc ->> 'activity_id', ''), nullif(p_doc ->> 'warehouse_id', ''),
    coalesce(nullif(p_doc ->> 'kind', ''), 'sale'), coalesce(nullif(p_doc ->> 'source', ''), 'manual'),
    coalesce(nullif(p_doc ->> 'status', ''), 'review'), v_party,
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
comment on function public.put_document(jsonb, timestamptz) is 'Shkrimi i vetëm i dokumentit nga faqja: dokument + artikuj + audit, nën RLS (security invoker). `p_if_updated_at` = kontroll optimist; kthen {ok:false, conflict:true, remote:…} kur dikush tjetër ka shkuar përpara.';

-- ── 7) regjistrimi: enroll_org / accept_invite / enroll_status ────────────────────
create or replace function public.enroll_org(
  p_company text, p_nipt text, p_activity text default null, p_display text default null,
  p_municipality text default null, p_phone text default null, p_email text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_prof jsonb;
  v_name text := trim(coalesce(p_company, ''));
  v_nipt text := upper(regexp_replace(coalesce(p_nipt, ''), '[^A-Za-z0-9]', '', 'g'));
  v_comp uuid; v_act uuid; v_wh uuid;
  v_now timestamptz := now();
begin
  if v_uid is null then
    raise exception 'regjistrimi kërkon sesion: hyr me email + fjalëkalim të ri (POST /auth/v1/signup)';
  end if;
  select to_jsonb(p) into v_prof from user_profiles p where p.user_id = v_uid;
  if exists (select 1 from memberships m where m.user_id = v_uid) then
    raise exception 'ky përdorues është tashmë anëtar i një organizate — përdor «Bashkohu me ftesë»';
  end if;
  if (select count(*) from enroll_log e where e.actor = v_uid and e.at > v_now - interval '1 day' and e.ok) >= 3 then
    insert into enroll_log (actor, email, kind, ok, why) values (v_uid, p_email, 'org', false, 'kufiri 3/24h');
    raise exception 'kufiri i regjistrimit: 3 organizata në 24 orë për përdorues';
  end if;
  if char_length(v_name) < 3 then raise exception 'emri i kompanisë: të paktën 3 shkronja'; end if;
  if char_length(v_name) > 120 then raise exception 'emri i kompanisë: maksimumi 120 shkronja'; end if;
  if v_nipt !~ '^L[0-9]{8}R$' and v_nipt !~ '^[0-9]{8}$' and v_nipt !~ '^[0-9]{10}$' then
    raise exception 'NIPT i pavlefshëm — forma e pranueshme: L12345678R, 12345678 ose 10 shifra';
  end if;
  if exists (select 1 from companies c where upper(regexp_replace(c.nipt, '[^A-Za-z0-9]', '', 'g')) = v_nipt) then
    raise exception 'ky NIPT ekziston tashmë në sistem — kërko ftesën nga pronari i asaj organizate';
  end if;

  insert into companies (id, name, nipt, state, created_by, created_at, phone, municipality, email)
    values (gen_random_uuid(), v_name, v_nipt, 'pending', v_uid, v_now,
            nullif(p_phone, ''), nullif(p_municipality, ''), lower(trim(coalesce(p_email, ''))))
    returning id into v_comp;
  insert into activities (company_id, name) values (v_comp, coalesce(nullif(p_activity, ''), 'Tregti me shumicë'))
    returning id into v_act;
  insert into warehouses (company_id, name) values (v_comp, 'Magazini qendror') returning id into v_wh;
  insert into memberships (user_id, company_id, role, activity_id, warehouse_id)
    values (v_uid, v_comp, 'owner', v_act, v_wh);
  insert into user_profiles (user_id, display_name, role, created_at, last_login_at)
    values (v_uid, coalesce(nullif(p_display, ''), split_part(coalesce(p_email, 'përdorues'), '@', 1)),
            'owner', v_now, v_now)
    on conflict (user_id) do update set display_name = excluded.display_name, role = 'owner';
  insert into audit_log (actor, company_id, action, payload)
    values (v_uid, v_comp, 'org.enroll', jsonb_build_object('company', v_name, 'nipt', v_nipt, 'state', 'pending'));
  insert into enroll_log (actor, email, kind, ok) values (v_uid, p_email, 'org', true);

  return jsonb_build_object('ok', true, 'company_id', v_comp, 'activity_id', v_act, 'warehouse_id', v_wh,
    'company', jsonb_build_object('name', v_name, 'nipt', v_nipt, 'state', 'pending'),
    'profile', coalesce(v_prof, '{}'::jsonb));
end $$;
comment on function public.enroll_org(text, text, text, text, text, text, text) is 'Onboarding: krijon organizatën + anësinë owner + profilin, një herë për përdorues, me kufizim 3/24h. Security definer sepse memberships/companies s''kanë INSERT policy që lejon krijim të vetë-shërbimit.';

create or replace function public.accept_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(replace(coalesce(p_code, ''), ' ', '')));
  v_inv record; v_comp uuid; v_role text;
begin
  if v_uid is null then raise exception 'pa sesion'; end if;
  if v_code = '' then raise exception 'kodi i ftesës mungon'; end if;
  select * into v_inv from org_invites where code = v_code for update;
  if not found then raise exception 'kod i panjohur ftese'; end if;
  if v_inv.expires_at is not null and v_inv.expires_at < now() then raise exception 'ftesa ka skaduar'; end if;
  if v_inv.uses >= v_inv.max_uses then raise exception 'fteka e ka arritur numrin e përdorimeve'; end if;
  if exists (select 1 from memberships m where m.user_id = v_uid and m.company_id = v_inv.company_id) then
    return jsonb_build_object('ok', true, 'already', true, 'company_id', v_inv.company_id);
  end if;
  v_comp := v_inv.company_id; v_role := v_inv.role;
  insert into memberships (user_id, company_id, role) values (v_uid, v_comp, v_role);
  update org_invites set uses = uses + 1 where code = v_code;
  insert into user_profiles (user_id, role, created_at) values (v_uid, v_role, now())
    on conflict (user_id) do update set role = excluded.role;
  insert into audit_log (actor, company_id, action, payload)
    values (v_uid, v_comp, 'org.join', jsonb_build_object('code', v_code, 'role', v_role));
  return jsonb_build_object('ok', true, 'company_id', v_comp, 'role', v_role);
end $$;

create or replace function public.enroll_status() returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'uid', auth.uid(),
    'memberships', coalesce((select jsonb_agg(jsonb_build_object('company_id', m.company_id, 'role', m.role,
                                 'company', c.name, 'state', c.state))
        from memberships m join companies c on c.id = m.company_id where m.user_id = auth.uid()), '[]'::jsonb),
    'has_org', exists (select 1 from memberships m where m.user_id = auth.uid())
  );
$$;

-- ── 8) inbox-i i demonstrimit (vetëm kur operatori e ndez me një sekret) ──────────
-- Pa SMTP, `POST /auth/v1/recover` nuk dërgon asgjë → rruga e rikthimit s'mund
-- testohet. `auth-recover` (Edge) e vendos kodin këtu kur `DEMO_EMAIL_PREVIEW=1`;
-- por vetëm për email-at që pronari i ka regjistruar në `demo_inbox` — kështu
-- paraprakja nuk u hap çelësa llogarive reale të panjohura.
create or replace function public.my_email() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(email, '') from auth.users where id = auth.uid();
$$;
comment on function public.my_email() is 'Email-i i thirrësit (përdoret nga politika RLS që nuk mund të prekin auth.users drejtpërdrejt).';

create table if not exists demo_inbox (
  email text primary key,
  added_by uuid,
  added_at timestamptz not null default now(),
  note text
);
alter table demo_inbox enable row level security;
drop policy if exists demo_inbox_read on demo_inbox;
create policy demo_inbox_read on demo_inbox for select to authenticated using (true);
drop policy if exists demo_inbox_add on demo_inbox;
create policy demo_inbox_add on demo_inbox for insert to authenticated
  with check (lower(email) = lower(public.my_email()));
grant select, insert on demo_inbox to authenticated;

create table if not exists auth_email_outbox (
  id bigserial primary key,
  email text not null,
  kind text not null,
  code text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  taken_at timestamptz
);
alter table auth_email_outbox enable row level security;
create index if not exists auth_email_outbox_email_idx on auth_email_outbox (email, kind, created_at desc);
comment on table auth_email_outbox is 'Kodet e rikthimit për demo (vetëm për email-at në demo_inbox); nuk lexohet nga roli anon/authenticated — vetëm funksionet security definer.';


create or replace function public.outbox_put(p_email text, p_kind text, p_code text, p_payload jsonb, p_ttl_minutes integer default 10)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from demo_inbox d where lower(d.email) = lower(trim(coalesce(p_email, '')))) then
    raise exception 'email-i nuk është në listën e demonstrimit';
  end if;
  insert into auth_email_outbox (email, kind, code, payload, expires_at)
    values (lower(trim(p_email)), coalesce(nullif(p_kind, ''), 'recovery'), p_code,
            coalesce(p_payload, '{}'::jsonb), now() + make_interval(mins => greatest(1, least(60, coalesce(p_ttl_minutes, 10)))));
  delete from auth_email_outbox where email = lower(trim(p_email)) and kind = coalesce(nullif(p_kind, ''), 'recovery')
    and used_at is null and created_at < now() - interval '1 hour';
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.outbox_take(p_email text, p_kind text default 'recovery')
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not exists (select 1 from demo_inbox d where lower(d.email) = lower(trim(coalesce(p_email, '')))) then
    raise exception 'email-i nuk është në listën e demonstrimit';
  end if;
  select * into r from auth_email_outbox
    where email = lower(trim(p_email)) and kind = coalesce(nullif(p_kind, ''), 'recovery')
      and used_at is null and taken_at is null and expires_at > now()
    order by created_at desc limit 1 for update skip locked;
  if not found then return jsonb_build_object('ok', false, 'why', 'pa kod të vlefshëm'); end if;
  update auth_email_outbox set taken_at = now() where id = r.id;
  return jsonb_build_object('ok', true, 'code', r.code, 'payload', r.payload, 'expires_at', r.expires_at);
end $$;

create or replace function public.outbox_consume(p_email text, p_code text, p_kind text default 'recovery')
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record;
begin
  select * into r from auth_email_outbox
    where email = lower(trim(coalesce(p_email, ''))) and kind = coalesce(nullif(p_kind, ''), 'recovery')
      and used_at is null and expires_at > now() and code = trim(coalesce(p_code, ''))
    order by created_at desc limit 1 for update skip locked;
  if not found then return jsonb_build_object('ok', false, 'why', 'kod i pasaktë ose i skaduar'); end if;
  update auth_email_outbox set used_at = now() where id = r.id;
  return jsonb_build_object('ok', true, 'payload', r.payload);
end $$;

-- ── 9) grante: aq sa duhet, asnjë më shumë ───────────────────────────────────────
revoke all on function public.enroll_org(text, text, text, text, text, text, text) from public;
revoke all on function public.accept_invite(text) from public;
revoke all on function public.outbox_put(text, text, text, jsonb, integer) from public;
revoke all on function public.outbox_take(text, text) from public;
revoke all on function public.outbox_consume(text, text, text) from public;
grant execute on function public.enroll_org(text, text, text, text, text, text, text) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.enroll_status() to authenticated, anon;
grant execute on function public.ensure_counterparty(text, text, text) to authenticated;
grant execute on function public.put_document(jsonb, timestamptz) to authenticated;
grant execute on function public.outbox_put(text, text, text, jsonb, integer) to anon, authenticated;
grant execute on function public.outbox_take(text, text) to anon, authenticated;
grant execute on function public.outbox_consume(text, text, text) to anon, authenticated;
revoke all on table auth_email_outbox, enroll_log from public, anon, authenticated;

-- ── 10) Realtime: tabela që mungonin në publikim ─────────────────────────────────
do $$
declare r record;
begin
  for r in (select c from unnest(array['cash_days', 'org_invites', 'activities', 'production_orders',
                                       'goods_receipt_lines', 'document_items', 'stock_batches',
                                       'production_inputs', 'sync_runs', 'extraction_runs']) as c) loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', r.c);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
