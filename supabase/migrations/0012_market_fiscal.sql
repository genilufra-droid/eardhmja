-- 0012 · Paritet me tregun (studio i SPA-së live, EASYPOS-MODELET.md §10)
--
-- Aty ku aplikacioni i klientit („easyPos") mbajti të dhëna që skema jonë s'i mban
-- dot, struktura duhet të ndryshojë — jo app-i të përshtatet me sa ka. Katër gjërat
-- e reja: FIC-i numerik që kthen Sistemi i Fiskalizimit, fatura korrigjuese (NK/ND),
-- pagesa „e panjohur" që kërkon verifikim te terminali, dhe arka e ditës që u
-- nënshkruan para faturimit. Emrat e kolonave janë njësoj me fushat e app-it
-- (pay_state, fiscal_state, fiscal_attempts, fiscal_error, fiscal_at, corr_of,
-- corr_type, merged_into) — pariteti 1:1 verifikohet nga testi „cloud ↔ app" te
-- tests/proto-test.mjs (§10), jo nga komenti.
--
-- Ekzekuhet një herë (supabase db push). Është idempotent: çdo pohim ripërsëritet
-- pa gabim, kështu që një instancë ku gjysma ka marrë manualisht 0012 nuk bllokohet.

-- ── 1) documents.fic: `uuid` → `text` ───────────────────────────────────────────
-- DPT: NIVF/FIC është numër (pa viza) dhe dërgohet nga shërbimi, nuk shpiket nga
-- klienti. Me tipin `uuid`, çdo NIVF real (p.sh. 1600157463) hidhej me 22P02
-- „invalid input syntax for type uuid" — pra app-i s'mund të ruante asnjë faturë të
-- fiskalizuar nga një prodhues tjetër. `text` pranon si NIVF numerik ashtu edhe
-- UUID-në e vjetër të seed-it, pa humbur asnjë rresht ekzistues (ndërrim njëanshëm).
--
-- `v_vat_month` e referencon kolonën (n_without_fic) dhe `unique nulls not distinct
-- (company_id, fic)` mbi të, prandaj hiqet pamja dhe rikrijohet në fund (pika 4);
-- indexi unik e rindërton vetë Postgres gjatë ndërrimit të tipit. Nuk ka pamje tjetër
-- që varet nga v_vat_month (e matur: vetëm assistant-sql dhe rls_selftest e lexojnë).
drop view if exists v_vat_month;
alter table documents alter column fic type text using fic::text;

-- ── 2) kolonat e reja të `documents` ─────────────────────────────────────────────
-- Korrigjueset (NK/ND): dokumenti burim + lloji. `on delete set null` sepse fatura
-- që korrigjohet mund të anullohet më vonë; lidhja e anasjelltë e app-it
-- (corrected_with) qinet si fushë në dokumentin prind.
alter table documents add column if not exists corr_of   uuid references documents(id) on delete set null;
alter table documents add column if not exists corr_type text check (corr_type in ('nk','nd'));
-- Fatura përmbledhëse e arkës (DPT §3.6: shitjet me kash mbi 150 000 Lekë ose >1000
-- artikuj përmbledhen): dokumentet e përmbledhura shënojnë kryet, që libri i TVSH-së
-- dhe xhiroja t'i numërojnë një herë (pika 4 e sheh filtrin).
alter table documents add column if not exists merged_into uuid references documents(id) on delete set null;
-- Rezultati i pagesës nga terminali: tregu e ruan si gjendje, jo si boolean, sepse
-- „e panjohur" është rasti më i shpeshtë (bankomati nuk kthen konfirmim). `paid`
-- (is_paid) mbetet për logjikën e vjetër; pay_state e zgjeron me 'unknown'.
alter table documents add column if not exists pay_state text not null default 'ok'
  check (pay_state in ('ok','unknown'));
-- Radha e ritransmetimit fiskal: numërues i provave + arsyeja e fundit, që
-- përsëritja të bëhet me të njëjtën NSLF dhe të shihet pa u hedhur në log.
alter table documents add column if not exists fiscal_state text not null default 'none'
  check (fiscal_state in ('none','queued','sent','done','error'));
alter table documents add column if not exists fiscal_attempts int not null default 0;
alter table documents add column if not exists fiscal_error text;
alter table documents add column if not exists fiscal_at timestamptz;

-- `default 'ok'` / `default 'none'` mbi tabelë me rreshta: nga PG11 është
-- „fast default" (s'ri-shkruhet tabela), prandaj këtu nuk ka bllokim prodhimi.

comment on column documents.fic is
  'NIVF/FIC siç e kthen Sistemi i Fiskalizimit: numër pa viza, ose UUID historik';
comment on column documents.pay_state is
  'ok = pagesa u konfirmua · unknown = rezultati nuk dihet (kontrollo terminalin para çdo riprovimi)';
comment on column documents.merged_into is
  'dokumenti kryet i faturës përmbledhëse · hiqet nga libri i TVSH-së për të shmangur dyfishimin';
comment on column documents.fiscal_state is
  'radha e ritransmetimit: none → queued → sent → done | error (provat numërohen në fiscal_attempts)';

create index if not exists documents_fiscal_queue on documents (company_id, fiscal_state, issue_date desc);
create index if not exists documents_corr_of on documents (corr_of) where corr_of is not null;
create index if not exists documents_merged_into on documents (merged_into) where merged_into is not null;

-- ── 3) arka e ditës (regjistri i hapjes/deklarimit/mbylljes) ─────────────────────
-- Te tregu arkën e hapin me 0 Lekë në fillim të ditës dhe e mbyllin me përmbledhje
-- ditore; këto 7 të dhëna + 10 kontrolle janë baza e kodit 10-karakteresh të
-- regjistrimit. Një rresht për kompani-për-ditë (jo për magazinë): modeli i app-it
-- mban arkën në nivel kompanie; ndarja për magazinë është e hapur (§10.9).
create table if not exists cash_days (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references companies on delete cascade,
  day date not null,
  opening numeric(18,4) not null default 0,
  deposited numeric(18,4) not null default 0,
  withdrawn numeric(18,4) not null default 0,
  expected numeric(18,4) not null default 0,
  declared numeric(18,4),
  diff numeric(18,4),
  state text not null default 'open' check (state in ('open','closed')),
  opened_by uuid references auth.users on delete set null,
  opened_at timestamptz default now(),
  closed_by uuid references auth.users on delete set null,
  closed_at timestamptz,
  note text,
  unique (company_id, day)
);
create index if not exists cash_days_day on cash_days (company_id, day desc);

comment on table cash_days is
  'Arka e ditës: hapje (opening=0), deklarim, lëvizje (deposited/withdrawn), mbyllje me përmbledhje ditore';
comment on column cash_days.expected is
  'para të pritura = opening + deposited − withdrawn + xhiroja e ditës (e llogaritur nga documents)';
comment on column cash_days.declared is
  'numërimi i kasierit; NULL = nuk është deklaruar → bllokon faturimin automatik';

-- RLS: anëtarët lexojnë; shkruajnë rolet që e operojnë arkën. `writable_roles()`
-- është ['owner','manager','accountant'] — mjafton për dokumenta, JO për arkën: në
-- treg ditën e hap e mbyll kasieri (dhe magazinieri kur arka është në magazinë),
-- prandaj këtu shtohet `cash_writable()`. Pa këtë, `kase` do të merrte 42501 në
-- `cash_days_insert` dhe fatura e parë e ditës do të bllokohej nga gate-i vetë.
-- Emrat e politikave janë unikë për tabelë dhe nuk përkojnë me asnjë nga 0004-0006.
create or replace function public.cash_writable() returns text[]
language sql immutable as $$ select array['owner','manager','accountant','cashier','warehouse'] $$;

comment on function public.cash_writable() is ' arkën e ditës e hap/deklaro/mbyll kasieri ose magazinieri, jo vetëm kontabiliteti ';
alter table cash_days enable row level security;
drop policy if exists cash_days_read on cash_days;
create policy cash_days_read on cash_days for select to authenticated
  using (public.is_member_of(company_id));
drop policy if exists cash_days_insert on cash_days;
create policy cash_days_insert on cash_days for insert to authenticated
  with check (public.is_member_of(company_id, public.cash_writable()));
drop policy if exists cash_days_update on cash_days;
create policy cash_days_update on cash_days for update to authenticated
  using (public.is_member_of(company_id, public.cash_writable()))
  with check (public.is_member_of(company_id, public.cash_writable()));
drop policy if exists cash_days_delete on cash_days;
create policy cash_days_delete on cash_days for delete to authenticated
  using (public.is_member_of(company_id, array['owner']));

grant select, insert, update on cash_days to authenticated;

-- Kohë-real: kasieri A sheq hapjen e arkës që bëri kasieri B pa rifreskim.
do $$ begin
  execute 'alter publication supabase_realtime add table cash_days';
exception when duplicate_object then null;
end $$;

-- ── 4) libri i TVSH-së: pa dyfishim dhe me cilësinë e të dhënave fiskale ─────────
-- Dy ndryshime ndaj versionit të 0007-ës, me të njëjtën formulë ndarjeje (RLS):
--  · `merged_into is null` — shitja e përmbledhur në faturën krye numërohet një herë;
--  · n_iic_bad / n_pay_unknown — dy kontrollat që tregu i bën para dërgesës, tani
--    maten në bazë (e njëjta rregull si IIC_RE në app: 32 shifra hex).
create or replace view v_vat_month as
select d.company_id, date_trunc('month', d.issue_date)::date as month,
  sum(d.vat) filter (where d.kind='sale') as vat_out,
  sum(d.vat) filter (where d.kind<>'sale' and d.status='posted') as vat_in,
  count(*) filter (where d.kind='sale') as n_sales,
  count(*) filter (where d.kind<>'sale') as n_purchases,
  count(*) filter (where d.kind<>'sale' and d.fic is null) as n_without_fic,
  count(*) filter (where d.iic is not null and d.iic !~ '^[0-9a-fA-F]{32}$') as n_iic_bad,
  count(*) filter (where d.pay_state = 'unknown') as n_pay_unknown
from documents d
where d.merged_into is null
  and (public.is_service() or public.is_member_of(d.company_id))
group by 1,2;

-- Që roli i lexues (BI) të mos humbasë kolonat e reja kur ripërsëritet 0009-ja.
grant select on v_vat_month to assistant_readonly;
