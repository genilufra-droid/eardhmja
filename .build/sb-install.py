# Fut shtresën Supabase (sbseam.js) te index.html: block përpara vMigrate + ${sbCard()} brenda saj
# + thirrja sbWire() pas render-init. Idempotente: ribërja nuk dyfishon asgjë.
import re, sys
APP = '/home/user/index.html'
BLOCK = open('/home/user/.build/sbseam.js', encoding='utf-8').read().rstrip('\n')
src = open(APP, encoding='utf-8').read()
orig_len = len(src)

# (1) blloku i funksioneve, përpara vMigrate
anchor_fn = 'function vMigrate(){'
if 'function sbCfg()' in src:
    print('(1) ekziston → u kapërcye')
else:
    i = src.index(anchor_fn)
    src = src[:i] + BLOCK + '\n\n' + src[i:]
    print('(1) sbseam: +%d kark para vMigrate' % len(BLOCK))

# (2) kartela brenda vMigrate (përpara grid g2)
a2 = 'miratosh ti.</div>\n  <div class="grid g2">\n    <div class="card"><h3>Plani i migrimit'
if '${sbCard()}' in src:
    print('(2) ekziston → u kapërcye')
else:
    assert a2 in src, 'ankori i vMigrate'
    src = src.replace(a2, a2.replace('\n  <div class="grid g2">', '\n  ${sbCard()}\n  <div class="grid g2">'), 1)
    print('(2) ${sbCard()} u fut te vMigrate')

# (3) lidhja e butonave: thirret nga render-i (pas montimit të DOM)
a3 = None
m = re.search(r'\n(function render\(\)\{)(.*?)(\n\})', src, re.S)
assert m, 'render() u gjet'
body = m.group(2)
if 'sbWire()' in body:
    print('(3) ekziston → u kapërcye')
else:
    add = "\n  try{ if(S.view==='migrate') sbWire() }catch(e){}"
    src = src[:m.start(2)] + body + add + src[m.end(2):]
    print('(3) sbWire() në render (vetëm pamja migrate)')

# (4) API publike për testim/vegla jashtë— një objekt i vetëm, pa prekur të tjerat
a4 = 'window.AutoPilot'
if a4 in src:
    print('(4) ekziston → u kapërcye')
else:
    tail = ("\nwindow.AutoPilot = Object.assign(window.AutoPilot || {}, { supabase: { cfg: sbCfg, set: sbSet, on: sbOn, load: sbLoad,\n"
            "  write: sbWrite, call: sbCall, status: sbStatus, snippets: sbSnippets, mapDoc: sbMapDoc, mapReceipt: sbMapReceipt,\n"
            "  mapMove: sbMapMove, mapArticle: sbMapArticle, tables: SB_TABLES,\n"
            "  rt: __sbRtApi } });\n")
    i = src.index('function vMigrate(){')
    src = src[:i] + tail.lstrip('\n') + '\n' + src[i:]
    print('(4) window.AutoPilot.supabase u shtua')

open(APP, 'w', encoding='utf-8').write(src)
print('index.html: %d → %d kark' % (orig_len, len(src)))
