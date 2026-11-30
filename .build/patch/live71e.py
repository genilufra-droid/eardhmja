# -*- coding: utf-8 -*-
"""## 71e — dy regresa që solli ndezja e modelit te `nina-talk`.

1) **Propozimi i pamjes humbte.** Kodi që i flet klientit «do të shkosh te X?»
   (ofrim, jo urdhër) jetonte BRENDА hapit 3, që ekzekutohet vetëm kur `cfg` s'ka
   çelësa. Me model të ndezur hapi 3 kapërcehet → `action = null` për 6 pyetje
   katalogu (e matur te `.build/nina-probe.py`: auth.reset / auth.signup /
   sync.realtime / security.audit / cash.open / invite.new). Qepja i tërhiqet
   atij blloku dhe vihet pas hapave 3–4.5, pra vlen për të dyja rrjedhat.
2) **Numrat i kalpeshin bisedës.** Për pyetje matjeje modeli thoshte «Nuk ka
   tabelë për 'aktivitete' … stock_movements kind='sale'» — dhe 26 rreshta të
   vërtetë nuk dëgjoheshin. Shtohet hapi 4.5: kur pyetja kërkon numër, porta
   pyetet gjithnjë (plan i matur) dhe rrëfimi i saj fiton mbi fjalën e modelit.
   Bashkë: emrat e tabelave pastrohen nga fjalia e thënë me zë (SYS_TALK e
   ndalon, modeli e shkel — prandaj mbrojtja bëhet mekanike, jo me lutje)."""
import pathlib

T = pathlib.Path('supabase/functions/nina-talk/index.ts')
s = T.read_text(encoding='utf-8')


def sub(old, new):
    global s
    c = s.count(old)
    assert c == 1, 'SPIRANCA: %d herë — %r' % (c, old[:70])
    s = s.replace(old, new)
    print('  ✓ ' + old.splitlines()[0].strip()[:62])


# ── 1) qepja e ofrimit: jashtë hapit 3 ───────────────────────────────────────────
sub("      // Propozim, jo urdhër (si te Diella): kur pyetja u përgjigj me të dhëna, dera i\n"
    "      // përmet klientit të ofrojë pamjen përkatëse — lëvizja bëhet vetëm me «shko» me zë.\n"
    "      if (!action && say && intent && intent.route && via !== 'lokal:pa plan' && via !== 'lokal:gabim') {\n"
    "        action = { intent: intent.id, needs: '—', route: intent.route, auto: false };\n"
    "      }\n"
    "    }\n"
    "  }\n",
    "    }\n"
    "  }\n")

# ── 2) hapi 4.5 + ofrimi i përbashkët ───────────────────────────────────────────
sub("  if (!say) {\n    say = cfg",
    "  // 4.5) kur pyetja kërkon NUMRA, e dhëna i paraprihet bisedës: modeli herë thotë\n"
    "  //      «nuk ka tabelë …» (madje emëron tabelat) ndërsa porta ka plan të matur me\n"
    "  //      rreshta. E matur 2026-11-26 me çelës real: «fitimi sipas aktiviteteve» kishte\n"
    "  //      26 rreshta që klienti s'i dëgjoi. Kosto: ~1 thirrje brenda projektit (mature\n"
    "  //      250 ms) — dhe vetëm kur hapi 4 s'koi me SELECT-in e modelit.\n"
    "  if (cfg && !data && isMeasureAsk(last)) {\n"
    "    local = await localAnswer(url, key, last, companyId);\n"
    "    const rowsL = local && Array.isArray(local.rows) ? (local.rows as Json[]) : [];\n"
    "    const told = rowsL.length && !emptyAgg(rowsL)\n"
    "      ? narrate(rowsL, local ? (s(local, 'why', '') || 'përgjigja nga porta') : 'përgjigja nga porta') : '';\n"
    "    if (told) {\n"
    "      say = told;\n"
    "      via = 'model+portë:rrëfim';\n"
    "      data = { ok: true, rows: rowsL, count: num(local && local.count) };\n"
    "    } else if (local && typeof local.say === 'string' && local.say) {\n"
    "      say = s(local, 'say', '');\n"
    "      via = 'model+portë';\n"
    "    } else if (local && local.why && (num(local.count) === 0 || emptyAgg(rowsL))) {\n"
    "      say = zeroRowsSay(local);\n"
    "      via = 'model+portë:pa-tehena';\n"
    "    }\n"
    "  }\n"
    "\n"
    "  // Propozim, jo urdhër (si te Diella): kur pyetja u përgjigj me të dhëna ose me\n"
    "  // udhëzim, dera i përmet klientit të ofrojë pamjen përkatëse — lëvizja bëhet vetëm\n"
    "  // me «shko» me zë. Prej ## 71e JASHTË hapit 3: me model të ndezur rrjedha s'kalon\n"
    "  // aty, dhe pa këtë propozimi humbte (e matur: 6 pyetje katalogu → action=null).\n"
    "  if (!action && say && intent && intent.route && via !== 'lokal:pa plan' && via !== 'lokal:gabim') {\n"
    "    action = { intent: intent.id, needs: '—', route: intent.route, auto: false };\n"
    "  }\n"
    "\n"
    "  if (!say) {\n    say = cfg")

# ── 3) pa emra tabelash në të folur ─────────────────────────────────────────────
sub("function narrate(rows: Json[], subject = ''): string {",
    "/* SYS_TALK e ndalon emrin e tabelave, modeli e shkel (i matur: «… stock_movements\n"
    "   kind='sale')». Mbrojtja mekanike: emrat zëvendësohen me shqipen e tyre — s'është\n"
    "   fshehje e mungesës, por fjala e thënë me zë pa jargon. */\n"
    "const TABLE_SQ: Array<[RegExp, string]> = [\n"
    "  [/\\bstock_movements\\b/gi, 'lëvizjet e stokut'],\n"
    "  [/\\bcash_days\\b/gi, 'xehën e kasës'],\n"
    "  [/\\baudit_log\\b/gi, 'regjistrin e auditit'],\n"
    "  [/\\bcounterparties\\b/gi, 'palët'],\n"
    "  [/\\bstock_batches\\b/gi, 'lotët e stokut'],\n"
    "  [/\\bgoods_receipts\\b/gi, 'marrjet e mallit'],\n"
    "  [/\\bdocuments\\b/gi, 'dokumentet'],\n"
    "  [/\\barticles\\b/gi, 'artikujt'],\n"
    "  [/\\bcampaigns\\b/gi, 'fushatat'],\n"
    "  [/\\bsync_runs\\b/gi, 'sinkronizimet'],\n"
    "];\n"
    "function scrubTables(t: string): string {\n"
    "  let out = String(t || '');\n"
    "  for (const [re, sq] of TABLE_SQ) out = out.replace(re, sq);\n"
    "  return out;\n"
    "}\n"
    "\n"
    "function narrate(rows: Json[], subject = ''): string {")

sub("  say = String(say).replace(/\\s+/g, ' ').trim().slice(0, 900);",
    "  say = scrubTables(String(say).replace(/\\s+/g, ' ').trim().slice(0, 900));")

T.write_text(s, encoding='utf-8')
print('\n## 71e: 4 ndryshime në nina-talk (ofrim i përbashkët · hapi 4.5 · pa jargon).')
