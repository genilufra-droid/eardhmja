"""FIXES — korrigjimet e DEKLARUARA midis bllokut SQL_SCHEMA (index.html) dhe migrimeve.

Burim i vetëm për:
  · .build/split-schema.py             (i zbaton gjatë gjenerimit të migrimeve)
  · supabase/tools/check_migrations.py (i riteston: çdo devijim tjetër = gabim)

Rregulli: ndryshimet e skemës bëhen te SQL_SCHEMA (ose si FIX i arsyetuar KËTU),
jo me dorë te supabase/migrations/0001..0004 — përndryshe `--check` dështon qëllimisht.
"""

Q = "'"  # ndihmë lexueshmërie

FIXES = [
    # `users` nuk ekziston pa prefixë skeme → deploy dështon me 42P01
    ('references users', 'references auth.users', 2),

    # kolonë GENERATED nuk mund t\'i shkruajë trigger-i (428C9)
    ('intercompany boolean generated always as (false) stored, -- plotësohet nga trigger kundrejt companies.nipt',
     'intercompany boolean not null default false, -- plotësohet nga trigger (0005) kundrejt companies.nipt', 1),

    # seed-i i app-it prodhon 8 lloje lëvizjeje; check-i priste 3 → importi bllokohet
    ("move text not null check (move in (" + Q + "in" + Q + "," + Q + "out" + Q + "," + Q + "adjust" + Q + "))",
     "move text not null check (move in (" + Q + "in" + Q + "," + Q + "out" + Q + "," + Q + "adjust" + Q + ","
     + Q + "count" + Q + "," + Q + "transfer" + Q + "," + Q + "return" + Q + "," + Q + "scrap" + Q + ","
     + Q + "stockout" + Q + "))", 1),

    # rolet e app-it janë shqip; check-i përmbante 'activity_manager' të papërdorur
    # → asnjë sinjal RLS nuk do të përputhej me të vërtetën
    ("role text check (role in (" + Q + "owner" + Q + "," + Q + "accountant" + Q + "," + Q + "activity_manager" + Q
     + "," + Q + "warehouse" + Q + "))",
     "-- rolet: owner · manager (menaxhere) · accountant (kontabil) · warehouse (magaziniere) ·"
     " cashier (kasier) · marketing\n  role text not null check (role in (" + Q + "owner" + Q + ","
     + Q + "manager" + Q + "," + Q + "accountant" + Q + "," + Q + "warehouse" + Q + "," + Q + "cashier" + Q
     + "," + Q + "marketing" + Q + "))", 1),

    # articles.legacy_code: lidh kodet e prototipit (a1, a2…) me master-in e artikujve;
    #   përdoret nga v_stock_legacy_orphans (0007)
    ('barcode text, reorder_qty numeric(18,3) default 8, active boolean not null default true,'
     ' unique nulls not distinct (company_id, barcode));',
     'barcode text, legacy_code text, reorder_qty numeric(18,3) default 8, active boolean not null default true,'
     ' unique (company_id, barcode), unique (company_id, legacy_code));',
     1),

    # UNIQUE NULLS NOT DISTINCT bllokon rreshtat pa atë identifikues — matje mbi
    #   prototipin: 35/253 dokumente pa FIC (34 përplasje) dhe 11/27 artikuj pa barkod
    #   (10 përplasje) do refuzoheshin me 23505. Dedup-i bëhet nga app-i/sync-cis
    #   (që kërkon FIC për upsert), jo nga kufizimi i tabelës.
    ("  unique nulls not distinct (company_id, fic),", '  unique (company_id, fic),', 1),
    ("create table counterparties (id uuid primary key default gen_random_uuid(), name text not null, nipt text,"
     " country text default 'AL', unique nulls not distinct (nipt));",
     "create table counterparties (id uuid primary key default gen_random_uuid(), name text not null, nipt text,"
     " country text default 'AL', unique (nipt));", 1),
]


def apply_all(sql):
    """SQL_SCHEMA i aplikacionit → teksti që duhet të përmbajë migrimet 0001-0004."""
    out = sql
    for old, new, need in FIXES:
        got = out.count(old)
        if got != need:
            raise SystemExit('FIX i pritur %d herë, u gjet %d: %.70s' % (need, got, old))
        out = out.replace(old, new)
    return out
