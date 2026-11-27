-- 0005 · Identiteti: ndihmësat që përdoren nga RLS, pamjet dhe Edge Function-et
--      Pse këtu: një VIEW ose MATERIALIZED VIEW e ekzekuton kërkesën si pronar i tij,
--      prandaj RLS i tabelave bazë NUK aplikohet vetë — filtrimi bëhet me këto funksione.

create or replace function public.is_service() returns boolean
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role';
$$;

-- anëtarësimi në kompani (për rolesh përkufizim: null = çfarëdo roli)
create or replace function public.is_member_of(p_company uuid, p_roles text[] default null)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_service() or exists (
    select 1 from memberships m
    where m.user_id = auth.uid() and m.company_id = p_company
      and (p_roles is null or m.role = any (p_roles)));
$$;

-- rolet që mund të shkruajnë dokumente (kontabiliteti dhe menaxhimi)
create or replace function public.writable_roles() returns text[]
language sql immutable as $$ select array['owner','manager','accountant'] $$;

-- Rolet e stokut: magazinieri shkruan prurjet/lëvizjet por jo dokumentet fiskale
create or replace function public.stock_writable() returns text[]
language sql immutable as $$ select array['owner','manager','accountant','warehouse'] $$;

-- Rolet e marketingut: fushatat + metrikat (shpenzimet mbeten te kontabeli)
create or replace function public.marketing_writable() returns text[]
language sql immutable as $$ select array['owner','manager','marketing'] $$;

create or replace function public.production_writable() returns text[]
language sql immutable as $$ select array['owner','manager','warehouse'] $$;

comment on function public.stock_writable() is ' magazinier i lejohet stok, jo dokumente ';
comment on function public.marketing_writable() is ' pa të, fushatat do blokonin për shkak të writable_roles() ';

-- cfarë kompanie i përket një objekt Storage (opsioni i emërtimit docs/<company>/<file>)
create or replace function public.storage_company_of(p_path text) returns uuid
language sql immutable as $$
  select nullif(split_part(p_path, '/', 2), '')::uuid
$$;
alter function public.storage_company_of(text) owner to postgres;

-- në regjistrim: profili + anëtarësia e parë (mbi bazën e metadata-s së admin-it)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into user_profiles (user_id, display_name, role)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
          coalesce(new.raw_user_meta_data ->> 'role', 'cashier'))
  on conflict (user_id) do update
    set display_name = excluded.display_name, role = excluded.role;
  if new.raw_user_meta_data ? 'company_nipt' then
    insert into memberships (user_id, company_id, role)
    select new.id, c.id, coalesce(new.raw_user_meta_data ->> 'role', 'cashier')
    from companies c where c.nipt = new.raw_user_meta_data ->> 'company_nipt'
    on conflict (user_id, company_id) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- rifreskim i identitetit të intercompany për rreshtat ekzistues (trigger e mbulon të ardhmen)
update documents d
   set intercompany = exists (select 1 from counterparties p join companies c on c.nipt = p.nipt where p.id = d.counterparty_id);

comment on function public.is_service() is 'true kur JWT vjen nga service_role (Edge Function, cron) — përshkon RLS';
comment on function public.is_member_of(uuid, text[]) is 'kontrollet e RLS dhe të pamjeve kalojnë nga kjo';
