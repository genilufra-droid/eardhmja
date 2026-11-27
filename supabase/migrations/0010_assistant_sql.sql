-- 0010 · Shtresa e asistentit: një derë e vetme për SQL, vetëm SELECT, si INVOKER
--      (RLS e pamjeve zbatohet; asistentit nuk i jepen tabela të zhveshura)

create or replace function public.ai_query(p_sql text, p_limit integer default 500)
returns jsonb language plpgsql stable as $$
declare
  v text := lower(trim(coalesce(p_sql, '')));
  n integer := greatest(1, least(coalesce(p_limit, 500), 2000));
  r jsonb;
begin
  if v = '' then
    raise exception 'Pyetja bosh';
  end if;
  if v ~ '^(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|do|set|reset|vacuum|refresh|comment)' then
    raise exception 'Vetëm SELECT lejohet';
  end if;
  if position(';' in v) > 0 then
    raise exception 'Një pohim në herë';
  end if;
  if v ~ '\m(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|vacuum|pg_read_file|pg_ls_dir|lo_import|lo_get|dblink|pg_sleep|setseed)\M' then
    raise exception 'Fjalë kyç e ndaluar në pyetje';
  end if;
  if v not like '% limit %' then
    v := v || ' limit ' || n;
  end if;
  execute 'select jsonb_agg(row_to_json(t)) from (' || v || ') t' into r;
  return coalesce(r, '[]'::jsonb);
end $$;

comment on function public.ai_query(text, integer) is
  'Dera e leximit për asistentin: SELECT i pastër, RLS aplikohet, kufi rreshtash';

revoke all on function public.ai_query(text, integer) from public, anon;
grant execute on function public.ai_query(text, integer) to authenticated, service_role;

-- kufizim shtesë: roli i lexues në Postgres (për mjetet jashtë Supabase)
do $$ begin
  create role assistant_readonly login valid until 'infinity';
exception when duplicate_object then null;
end $$;
