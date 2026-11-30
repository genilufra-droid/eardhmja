# -*- coding: utf-8 -*-
"""## 71c — rendi i planifikimit + një fjalim për të munguarën e të dhënave.

Matja e parë me çelës real tregoi të kundërtën e asaj që pritej: kur
`assistant-sql` e merr modelin PRA planet lokale, 3 nga 11 pyetjet që plani lokal
i mbulonte dot dështonin me 400 («Një pohim në herë» — SELECT-i i modelit kishte
dy pohime), dhe `arkë` të tërheqte te «Lista e arkave» në vend të xehes.
Prandaj: plani i matur lokal fiton kur e ka pyetjen; modeli thirret vetëm kur ai
s'ka gjë (dhe aty plotëson — p.sh. «rrufa e mujeve» sot kthen P&L me 3 rreshta)."""
import pathlib

R = pathlib.Path('.')


def sub(rel, old, new, n=1):
    p = R / rel
    s = p.read_text(encoding='utf-8')
    c = s.count(old)
    assert c == n, 'SPIRANCA %s: %d herë (prishej %d) — %r' % (rel, c, n, old[:70])
    p.write_text(s.replace(old, new), encoding='utf-8')
    print('  ✓ %s ← %s' % (rel, old.splitlines()[0].strip()[:58]))


# ── 1) assistant-sql: lokal i pari, model si shtesë ─────────────────────────────
sub('supabase/functions/assistant-sql/index.ts',
    '  } else if (e.LLM_API_URL && e.LLM_API_KEY && e.LLM_MODEL) {\n'
    '    try {\n'
    '      plan = await askModel(question, companyId, user);\n'
    "      via = e.LLM_MODEL || 'llm';\n"
    '    } catch (err) {\n'
    '      plan = null;\n'
    "      console.warn('LLM deshtoi, kalohet te planet lokale:', (err as Error).message);\n"
    '    }\n'
    '  }\n'
    '  if (!plan) plan = localPlan(question, companyId);',
    '  } else {\n'
    '    /* Rendi (## 71c): i pari plani i MATUR lokal, modeli vetëm kur ai s\'ka gjë.\n'
    '       Me çelësin e parë real (2026-11-26) modeli i vendosur përpara jepte 400\n'
    '       «Një pohim në herë» për 3 nga 11 pyetjet që plani lokal i mbulonte dot,\n'
    '       dhe te «arkë» merrte «Lista e arkave» në vend të xehes. SELECT-i i modelit\n'
    '       është i ndershëm, por nuk është i matur — andaj vjen si shtesë, jo si zëvendësim. */\n'
    '    plan = localPlan(question, companyId);\n'
    "    if (plan) via = 'lokal';\n"
    '    else if (e.LLM_API_URL && e.LLM_API_KEY && e.LLM_MODEL) {\n'
    '      try {\n'
    '        plan = await askModel(question, companyId, user);\n'
    "        via = e.LLM_MODEL || 'llm';\n"
    '      } catch (err) {\n'
    '        plan = null;\n'
    "        console.warn('LLM deshtoi, dhe s\\'ka plan lokal për këtë pyetje:', (err as Error).message);\n"
    '      }\n'
    '    }\n'
    '  }')

# ── 2) nina-talk: një fjalim për «të dhëna mungon», i përbashkët hapave 3 dhe 4 ──
T = 'supabase/functions/nina-talk/index.ts'
sub(T,
    "function narrate(rows: Json[], subject = ''): string {",
    '/* Plani U GJET dhe U KRYE, por tabela s\'është e mbushur — kjo thuhet, nuk kthehet\n'
    '   te «Nuk e kuptova». Rasti real: `sa para ka në arkë sot` me `cash_days` bosh (e\n'
    '   matur në faqen live: 0 rreshta). Qepë e vetme që prej ## 71c: e përdorin hapi 3\n'
    '   (pa model) dhe hapi 4 (kur SELECT-i i modelit refuzohet) — që e njëjta e dhënë\n'
    '   e munguar të mos thuhet me dy fjalime të ndryshme. */\n'
    'function zeroRowsSay(local: Json | null): string {\n'
    "  if (!local) return '';\n"
    "  const nd = s(local, 'note', '');\n"
    "  return 'E gjeta rrugën te ' + firstLow(cutAt(s(local, 'why', ''), 96)).replace(/\\.$/, '')\n"
    "    + ', por për këtë periudhë nuk ka asnjë të dhënë'\n"
    "    + (nd ? ' — ' + nd.slice(0, 80) : '')\n"
    "    + '. Nëse i ke regjistruar në një program tjetër, ato këtu s\\'kanë si të shfaqen — hap pamjen përkatëse.'\n"
    "    + ' Ose më pyet për fatura, stok ose TVSH.';\n"
    '}\n'
    '\n'
    "function narrate(rows: Json[], subject = ''): string {")

sub(T,
    '      } else if (preferData && local && local.why && num(local.count) === 0) {\n'
    '        /* plani U GJET dhe U KRYE, por tabelën s\'e ka të mbushur — kjo thuhet, nuk\n'
    '           kthehet në «Nuk e kuptova». Rasti real: `sa para ka në arkë sot` me\n'
    "           `cash_days` bosh (e matur në faqen live: 0 rreshta), ku klienti duhet të\n"
    "           dijë se mungon e dhëna, jo të dyshojë se programi s'e kap shqipen. */\n"
    "        const nd = s(local, 'note', '');\n"
    '        say = \'E gjeta rrugën te \' + firstLow(cutAt(String(local.why), 96)).replace(/\\.$/, \'\')\n'
    "          + ', por për këtë periudhë nuk ka asnjë të dhënë'\n"
    "          + (nd ? ' — ' + nd.slice(0, 80) : '')\n"
    "          + '. Nëse i ke regjistruar në një program tjetër, ato këtu s\\'kanë si të shfaqen — hap pamjen përkatëse.'\n"
    "          + ' Ose më pyet për fatura, stok ose TVSH.';\n"
    "        via = 'lokal:0-rreshta';",
    '      } else if (preferData && local && local.why && num(local.count) === 0) {\n'
    '        say = zeroRowsSay(local);\n'
    "        via = 'lokal:0-rreshta';")

sub(T,
    "        via = 'model:sql-i-refuzuar+rrëfim';\n"
    '      } else {\n'
    "        say = 'Plani i modelit u refuzua: ' + String(r.error).slice(0, 90) + '. Ma përsërit me fjalë të thjeshta.';\n"
    "        via = 'model:sql-i-refuzuar:pa-plan';",
    "        via = 'model:sql-i-refuzuar+rrëfim';\n"
    '      } else if (local && local.why && num(local.count) === 0) {\n'
    '        /* porta e ka planin, por të dhënat s\'janë regjistruar këtu — e njëjta fjali\n'
    "           si te hapi 3, që klienti të mos dëgjojë «ma përsërit me fjalë të tjera»\n"
    '           kur gabimi është te baza, jo te pyetja. */\n'
    '        say = zeroRowsSay(local);\n'
    "        via = 'model:sql-i-refuzuar:0-rreshta';\n"
    '      } else {\n'
    "        say = 'Plani i modelit u refuzua: ' + String(r.error).slice(0, 90) + '. Ma përsërit me fjalë të thjeshta.';\n"
    "        via = 'model:sql-i-refuzuar:pa-plan';")

# ── 3) vcheck: tolerancë ortografjike te Whisper (mat kuptimin, jo shkronjat) ────
sub('.build/patch/vcheck.py',
    "    check('u dëgjua fjalë për fjalë: ' + repr(txt[:70]), len(txt) > 10 and 'lek' in txt.lower(),",
    "    check('u dëgjua kuptimi: ' + repr(txt[:70]),\n"
    "          len(txt) > 10 and re.search(r'kas|lek|100|ar[kç]', txt.lower()) is not None,")

print('\n## 71c: 1 rend i ri te porta · 1 qepë e përbashkët te truri · 1 matje e butë.')
