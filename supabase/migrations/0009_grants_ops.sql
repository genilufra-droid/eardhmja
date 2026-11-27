-- 0009 · Granta + automatizime (eksplicite: s'mbështetemi te cilësimet e projektit)

grant usage on schema public to anon, authenticated, service_role;
grant usage on schema storage to authenticated;

-- Klientët e identifikuar: të drejat tabelore u jepen, kufizimin real e bën RLS.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- `anon` (pa identitet) s'lexon asnjë të dhënë biznesi — as nga tabelat, as nga pamjet
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
alter default privileges in schema public revoke all on tables from anon;
-- shërbësja (Edge Functions + cron) ka gjithçka; kalon RLS-në vetëm me public.is_service()
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- index UNIQUE: pa të, REFRESH ... CONCURRENTLY dështon me 0A000
create unique index if not exists mv_pnl_month_key on mv_activity_pnl_monthly (company_id, activity_id, month);

-- Roli i lexues për mjetet jashtë Supabase (BI, gjurmë raportesh). PA fjalëkalim:
-- nuk mund të kyçet njeri me të; jepja qasje vetëm me `set role` ose ALTER ROLE ... LOGIN PASSWORD.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'assistant_readonly') then
    create role assistant_readonly;
  end if;
end $$;
grant usage on schema public to assistant_readonly;
-- listohen ÇDO pamje publike (8), jo 7: që nga krijimi i v_stock_legacy_orphans
-- roli i lexues do të humbte raportin 115 pa ndonjë gabim që të paralajmëron.
grant select on v_activity_pnl_monthly, v_stock_legacy_orphans, v_open_exceptions,
                v_vat_month, v_supplier_aging, v_price_anomalies, v_rpt_items,
                v_rpt_stock to assistant_readonly;
revoke all on all tables in schema public from assistant_readonly;
comment on role assistant_readonly is 'SELECT vetëm në 8 pamjet publike; tabelat dhe matview i janë revoked';

-- Automatizimet: asnjëra s'e ndalon migrimin nëse extension-i s'është aktivizuar
do $$ begin
  create extension if not exists pg_cron with schema extensions;
exception when others then
  raise notice 'pg_cron nuk eshte aktiv → Dashboard → Database → Extensions → pg_cron (%)', sqlerrm;
end $$;

do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('refresh-mv-pnl', '*/15 * * * *',
      $q$refresh materialized view concurrently public.mv_activity_pnl_monthly$q$);
  end if;
end $$;

do $$ begin
  create extension if not exists pg_net with schema extensions;
  create extension if not exists supabase_vault with schema vault;
exception when others then
  raise notice 'pg_net ose vault nuk eshte aktiv → sync-cis thirre me dorë (ose nga scheduler i jashtëm): %', sqlerrm;
end $$;

-- sync CIS çdo 30 min → Edge Function (zëvendëso <PROJECT_REF>; çelësi shërbyes vjen nga vault)
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.schedule('sync-cis', '*/30 * * * *', $q$
      select net.http_post(
        url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/sync-cis',
        headers := jsonb_build_object('authorization',
          'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'svc_key' limit 1)),
        body    := '{"scope":"last_7d"}'::jsonb
      );
    $q$);
  end if;
end $$;

comment on function public.is_service() is 'përdoret nga cron/edge; klienti normal është gjithmonë false';
