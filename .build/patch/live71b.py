# -*- coding: utf-8 -*-
"""## 71b — pas deploy-it të ## 71: `nina-talk` nuk mbaronte me «Pyetja s'u krye: 400».

Dy mungesa në rrugën e refuzimit:
 1) kodi i gabimit humbte arsyen — `assistant-sql` për refuzimet kthen `{rejected}`
    (pa `error`), prandaj klientit i vinte vetëm numri i statusit;
 2) zbritja te porta përdorte vetëm `local.say`, që te `assistant-sql` ekziston
    VETËM kur nuk ka plan — kur ka rreshta, `say` mungon dhe rrëfimi humbte.
Rregulli: arsia e refuzimit faturohet; kur porta kthen rreshta pa fjali,
rrëfimin e bën `narrate()` këtu (e njëjta qepje si hapi 3)."""
import pathlib

R = pathlib.Path('.')


def sub(rel, old, new, n=1):
    p = R / rel
    s = p.read_text(encoding='utf-8')
    c = s.count(old)
    assert c == n, 'SPIRANCA %s: %d herë (prishej %d) — %r' % (rel, c, n, old[:70])
    p.write_text(s.replace(old, new), encoding='utf-8')
    print('  ✓ %s ← %s' % (rel, old.splitlines()[0].strip()[:58]))


T = 'supabase/functions/nina-talk/index.ts'

sub(T,
    "    if (!r.ok) return { ok: false, error: String(o.error || o.message || r.status) };",
    "    if (!r.ok) return { ok: false, error: String(o.error || o.rejected || o.message || r.status) };")

sub(T,
    "      /* SELECT-i i modelit u refuzua nga `validate()` ose dështoi te Postgres →\n"
    "         plani lokal provohas: rruga me çelësa s'duhet të jetë kurrë më e dobët se\n"
    "         rruga pa çelësa (që është e njëjta që funksiononte dje). */\n"
    "      local = await localAnswer(url, key, last, companyId);\n"
    "      const told = local ? s(local, 'say', '') : '';\n"
    "      if (told) { say = told; via = 'model:sql-i-refuzuar+lokal'; }\n"
    "      else say = 'Pyetja s\\'u krye: ' + String(r.error).slice(0, 140);",
    "      /* SELECT-i i modelit u refuzua nga `validate()` ose dështoi te Postgres →\n"
    "         hiqet nga qafa: pyetja dërgohet te porta (`assistant-sql`), që planifikon me\n"
    "         rregullat e veta nën të njëjtin rrip. Rruga me çelësa s'duhet të jetë kurrë\n"
    "         më e dobët se rruga pa to (e njëjta që funksiononte dje). */\n"
    "      local = await localAnswer(url, key, last, companyId);\n"
    "      const told = local ? s(local, 'say', '') : '';\n"
    "      const rowsL = local && Array.isArray(local.rows) ? (local.rows as Json[]) : [];\n"
    "      if (told) { say = told; via = 'model:sql-i-refuzuar+porta'; }\n"
    "      else if (rowsL.length) {\n"
    "        /* `assistant-sql` i kthen rreshtat pa fjali (fjalën e bën porta vetëm kur s'ka\n"
    "           plan) → rrëfimi bëhet këtu, si te hapi 3, që numrat të mos mbeten pa zë. */\n"
    "        say = narrate(rowsL, local ? (s(local, 'why', '') || 'përgjigja nga porta') : 'përgjigja nga porta');\n"
    "        via = 'model:sql-i-refuzuar+rrëfim';\n"
    "      } else {\n"
    "        say = 'Plani i modelit u refuzua: ' + String(r.error).slice(0, 90) + '. Ma përsërit me fjalë të thjeshta.';\n"
    "        via = 'model:sql-i-refuzuar:pa-plan';\n"
    "      }")

print('\n## 71b: 2 ndryshime në nina-talk (arsye e refuzimit + zbritje te porta me rrëfim).')
