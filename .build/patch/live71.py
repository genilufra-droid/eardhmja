# -*- coding: utf-8 -*-
"""## 71 — dy dëmtime që dalin VETËM me çelësa të vërtetë.

A) nina-voice: adresa e Gemini TTS ndërtohej mbi bazën e ASR-së →
   POST https://api.groq.com/openai/v1/v1beta/interactions → 404.
B) assistant-sql nuk njihte hyrjen {sql} → `nina-talk` (me model tani) merrte
   400 «Pyetja mungon» për çdo pyetje numrash. Shtohet dyera e dytë nën të
   njëjtin validate(); rrëzimi i planit të modelit kthehet te plani lokal.

Çdo ndryshim ka një spirancë të vetme; nëse teksti s'gjendet një herë s'ka
vetëm, skedari ndalohet (asnjë shkrim)."""
import pathlib

R = pathlib.Path('.')


def sub(rel, old, new, n=1):
    p = R / rel
    s = p.read_text(encoding='utf-8')
    c = s.count(old)
    assert c == n, 'SPIRANCA %s: %d herë (prishej %d) — %r' % (rel, c, n, old[:70])
    p.write_text(s.replace(old, new), encoding='utf-8')
    print('  ✓ %s ← %s' % (rel, old.splitlines()[0].strip()[:58]))


# ── A) nina-voice: shtëpia e Google ─────────────────────────────────────────────
sub('supabase/functions/nina-voice/index.ts',
    "    const url = (get('TTS_API_URL') || base).replace(/\\/+$/, '');\n"
    '    const kind = ttsKind(url, model);',
    "    const ttsUrl = (get('TTS_API_URL') || '').replace(/\\/+$/, '');\n"
    '    const url = ttsUrl || base;\n'
    '    const kind = ttsKind(url, model);')

sub('supabase/functions/nina-voice/index.ts',
    "        const vbeta = url ? (/\\/v1beta\\/?$/.test(url) ? url.replace(/\\/+$/, '') : url + '/v1beta') : GEMINI_BASE;",
    '        /* Shtëpia e Gemini: `TTS_API_URL` vetëm kur operatori e vendosi vetë; përndryshe\n'
    "           Google. Baza e ASR-së (sot Groq) s'është Google — me çelësat e parë realë\n"
    "           (2026-11-26) kjo këtu dha: «Unknown request URL: POST /openai/v1/v1beta/\n"
    "           interactions». Pra adresa merret nga Google kur e tregon ajo vetë, ose merret\n"
    "           GEMINI_BASE — kurrë te ofruesi i dëgjimit. */\n"
    "        const gh = ttsUrl || (/generativelanguage\\.googleapis\\.com/i.test(url) ? url : '');\n"
    "        const vbeta = gh ? (/\\/v1beta\\/?$/.test(gh) ? gh : gh + '/v1beta') : GEMINI_BASE;")

# ── B) assistant-sql: hyrja {sql} nën të njëjtin kontroll ──────────────────────
sub('supabase/functions/assistant-sql/index.ts',
    "  const question = String(body.question ?? new URL(r.url).searchParams.get('q') ?? '').slice(0, 500);\n"
    '  if (!question.trim()) return json({ error: \'Pyetja mungon (fusca "question")\' }, 400);',
    "  const question = String(body.question ?? new URL(r.url).searchParams.get('q') ?? '').slice(0, 500);\n"
    '  /* Dy hyrje, një portë: `question` (planifikojmë ne) ose `sql` (plan i gatshëm nga\n'
    '     `nina-talk`, kur modeli e ka shkruar vetë SELECT-in). Të dyja kalojnë nën të\n'
    '     njëjtin validate() dhe ekzekutohen me `ai_query` nën RLS — SELECT-i i modelit\n'
    "     s'është përjashtim nga kontrolli, është thjesht hyrje tjetër. */\n"
    "  const givenSql = typeof body.sql === 'string' ? body.sql.trim().slice(0, 4000) : '';\n"
    '  if (!question.trim() && !givenSql) return json({ error: \'Pyetja mungon (fusca "question")\' }, 400);')

sub('supabase/functions/assistant-sql/index.ts',
    '  let plan: SqlPlan | null = null;\n'
    "  let via = 'lokal';\n"
    '  if (e.LLM_API_URL && e.LLM_API_KEY && e.LLM_MODEL) {',
    '  let plan: SqlPlan | null = null;\n'
    "  let via = 'lokal';\n"
    '  if (givenSql) {\n'
    "    plan = { sql: givenSql, why: 'plan i modelit, i verifikuar nga porta', rejected: null };\n"
    "    via = 'model:sql-i-gati';\n"
    '  } else if (e.LLM_API_URL && e.LLM_API_KEY && e.LLM_MODEL) {')

# ── C) nina-talk: ta dërgojë pyetjen bashkë, dhe të mos bjerë kur refuzohet ─────
sub('supabase/functions/nina-talk/index.ts',
    'async function runSql(url: string, key: string, sql: string, companyId: string): Promise<Json> {',
    'async function runSql(url: string, key: string, sql: string, companyId: string, q: string): Promise<Json> {')

sub('supabase/functions/nina-talk/index.ts',
    '      body: JSON.stringify({ sql, company_id: companyId || undefined, limit: 25 }),',
    '      body: JSON.stringify({\n'
    '        sql, question: String(q || \'\').slice(0, 500) || undefined,\n'
    '        company_id: companyId || undefined, limit: 25,\n'
    '      }),')

sub('supabase/functions/nina-talk/index.ts',
    '    const r = await runSql(url, key, sql, companyId);',
    '    const r = await runSql(url, key, sql, companyId, last);')

sub('supabase/functions/nina-talk/index.ts',
    "    } else {\n"
    "      say = 'Pyetja s\\'u krye: ' + String(r.error).slice(0, 140);\n"
    '    }\n'
    '  }',
    "    } else {\n"
    '      /* SELECT-i i modelit u refuzua nga `validate()` ose dështoi te Postgres →\n'
    "         plani lokal provohas: rruga me çelësa s'duhet të jetë kurrë më e dobët se\n"
    '         rruga pa çelësa (që është e njëjta që funksiononte dje). */\n'
    '      local = await localAnswer(url, key, last, companyId);\n'
    "      const told = local ? s(local, 'say', '') : '';\n"
    "      if (told) { say = told; via = 'model:sql-i-refuzuar+lokal'; }\n"
    "      else say = 'Pyetja s\\'u krye: ' + String(r.error).slice(0, 140);\n"
    '    }\n'
    '  }')

# ── D) proto-test: rojet e re (adresa e saktë e Google) ─────────────────────────
sub('tests/proto-test.mjs',
    "  if (!i38) throw new Error('TTS 3.8: s’u thirr /v1beta/interactions — ' + calls.slice(nBefore).map((x) => x.url).join(','))",
    "  if (!i38) throw new Error('TTS 3.8: s’u thirr /v1beta/interactions — ' + calls.slice(nBefore).map((x) => x.url).join(','))\n"
    "  if (i38.url !== 'https://generativelanguage.googleapis.com/v1beta/interactions')\n"
    "    throw new Error('TTS 3.8: thirrja u nis te ofruesi i dëgjimit, jo te Google: ' + i38.url)")

print('\n## 71: 9 ndryshime (A2 · B2 · C3 · D1) — të gjitha me spirancë të vetme.')
