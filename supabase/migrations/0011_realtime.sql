-- 0011 · Sinkronizim kohë-real (Supabase Realtime) me ndarje nga kompania
--
-- Dy pjesë, sepse mungesa e njërës e bën tjetrën të kotë:
--  1) tabelat duhet të jenë në publikimin `supabase_realtime` — pa to konnektori
--     nuk lexon WAL-in për to (simptoma: `MissingPartition`);
--  2) për kanalet `private: true`, Realtime autorizon hyrjen me një SELECT në
--     `realtime.messages` që ekzekutohet me JWT-në e klientit. Në këtë tavolinë
--     RLS është AKTIVE por kishte **0 politika** (e matur: `relrowsecurity = true`,
--     `owner = supabase_realtime_admin`, `count(pg_policies) = 0`), prandaj çdo
--     `phx_join` private kthehej `Unauthorized: You do not have permissions to
--     read from this Channel topic`. Këtu vendoset politika.
--
-- Konventa e kanalit: `autopilot:<uuid i kompanisë>`. Një përdorues që është anëtar
-- i asaj kompanie hyn; të tjerët (edhe `anon`, edhe i identifikuar pa anëtaresit)
-- refuzohen — pra kanali nuk është rrugë dalëse përtej RLS-së.

-- RLS mbi realtime.messages nuk ndizet këtu (schema e vet): tabela i përket rolit
-- `supabase_realtime_admin` dhe `postgres` merr `42501`. Është tashmë aktive — e matur:
-- `relrowsecurity = true` — prandaj politikat e mposhtme hyjnë në fuqi menjëherë.

-- ── 1) publikimi ────────────────────────────────────────────────────────────────
do $$
declare r record;
begin
  for r in (select c from unnest(array[
      'documents','document_items','goods_receipts','goods_receipt_lines','stock_movements',
      'counterparties','articles','campaigns','wa_messages','audit_log','memberships',
      'warehouses','user_profiles'
    ]) as c) loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', r.c);
    exception when duplicate_object then null;   -- tashmë në publikim
    end;
  end loop;
end $$;

-- RLS mbi realtime.messages nuk ndizet këtu (schema e vet): tabela i përket rolit
-- `supabase_realtime_admin` dhe `postgres` merr `42501`. Është tashmë aktive — e matur:
-- `relrowsecurity = true` — prandaj politikat hyjnë në fuqi menjëherë.

-- ── 2) politikat e kanalit ──────────────────────────────────────────────────────
-- `split_part` + kalimi në uuid mbrohen nga regex-i i ankoruar: një temë e
-- ç'formësuar s'kthej gabim brenda politikës (që do ta refuzonte, por me zhurmë).
drop policy if exists autopilot_channel_subscribe on realtime.messages;
create policy autopilot_channel_subscribe on realtime.messages for select to authenticated
  using (
    topic ~ '^autopilot:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_member_of(split_part(topic, ':', 2)::uuid)
  );

-- Presence ("kush tjetër është brenda") dhe broadcast-i i brendshëm kërkojnë INSERT;
-- pa të, `track()` dëgjohet si "ok" por humbet në heshtje.
drop policy if exists autopilot_channel_publish on realtime.messages;
create policy autopilot_channel_publish on realtime.messages for insert to authenticated
  with check (
    topic ~ '^autopilot:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_member_of(split_part(topic, ':', 2)::uuid)
  );

comment on policy autopilot_channel_subscribe on realtime.messages is
  'Hyra në kanalin private të kompanisë: temë autopilot:<company uuid> + anëtaresit aktive';
-- RLS mbi realtime.messages nuk ndizet këtu (schema e vet): tabela i përket rolit
-- `supabase_realtime_admin` dhe `postgres` merr `42501`. Është tashmë aktive — e matur:
-- `relrowsecurity = true` — prandaj politikat e mposhtme hyjnë në fuqi menjëherë.

comment on policy autopilot_channel_publish on realtime.messages is
  'Presence/broadcast i lejuar vetëm për anëtarët e kompanisë së temës';
