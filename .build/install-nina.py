#!/usr/bin/env python3
"""Instalon §13 · NINA (asistentja në cepin e poshtëm, sjellje si Nina e Nitro) mbi `index.html`.

Bën katër gjëra, të gjitha me ankorim të matur (një përputhje ose ndalon):
  1) inline-on `.build/nina.js` midis shenjuesve /*<<NINA>>*/ … /*<<END NINA>>*/ (pas modulit §12);
  2) `render()` thërret `ninaSync()` → paneli rifreskohet pas ç'do ndryshimi filtri/pamjeje;
  3) hyrja „🤖 Asistenti AI‟ hiqet nga menuja anësore (`hidden:1`) — kodi i pamjes mbetet i
     përdorshëm (butoni „Pamje e plotë‍ i NINA-s dhe testet e §10/§7);
  4) menuja ndërtohet me `VIEWS.filter(v=>!v.hidden)`.

--check  krahason modulin e inline-uar me burimin + numëron shenjuesit (pa shkruar)
"""
import io
import os
import re
import sys

ROOT = '/home/user'
APP = os.path.join(ROOT, 'index.html')
MOD = os.path.join(ROOT, '.build', 'nina.js')
OPEN_M = '/*<<NINA>>*/'
CLOSE_M = '/*<<END NINA>>*/'
AFTER = '/*>>FISK_MODELS>>*/'      # vendi i vendosjes: menjëherë pas modulit §12

s = io.open(APP, encoding='utf-8').read()
mod = io.open(MOD, encoding='utf-8').read().strip()
orig_len = len(s)
ops = []


def sub(old, new, count=1, tag=''):
    global s
    if s.count(new) >= count:            # idempotent: kërkohet versioni i RI së pari
        ops.append('tashmë: ' + (tag or old[:22]))
        return
    n = s.count(old)
    if n != count:
        raise SystemExit('ANCHOR %-24s → %d përputhje (prishej %d)\n   %r' % (tag or old[:24], n, count, old[:120]))
    s = s.replace(old, new, count)
    ops.append(tag or old[:24].replace('\n', ' '))


# ── 1) moduli ──
if OPEN_M in s and CLOSE_M in s:
    a = s.index(OPEN_M) + len(OPEN_M)
    b = s.index(CLOSE_M)
    s = s[:a] + '\n' + mod + '\n' + s[b:]
    ops.append('moduli: u rifreskua')
else:
    if s.count(AFTER) != 1:
        raise SystemExit('ANKORI i vendosjes (%s) → %d' % (AFTER, s.count(AFTER)))
    i = s.index(AFTER) + len(AFTER)
    s = s[:i] + OPEN_M + '\n' + mod + '\n' + CLOSE_M + s[i:]
    ops.append('moduli: u vendos')

# ── 2) render() → rifreskon panelin ──
sub("if(m)m.scrollTop=m.scrollHeight}}",
    "if(m)m.scrollTop=m.scrollHeight;try{if(typeof ninaSync==='function')ninaSync()}catch(e){}}}",
    1, 'render():ninaSync')

# ── 3) menuja: fshihet hyrja e pamjes së vjetër (paneli e zëvendëson) ──
sub("  {id:'assist',label:'🤖 Asistenti AI'},",
    "  {id:'assist',label:'🤖 Asistenti AI',hidden:1},", 1, 'views:assist-hidden')
sub("document.getElementById('nav').innerHTML=VIEWS.map(v=>{",
    "document.getElementById('nav').innerHTML=VIEWS.filter(v=>!v.hidden).map(v=>{",
    1, 'nav:filter')

# ── 4) boot: paneli montohet edhe nëse app-i s'ri-renderohet (p.sh. gjendje bosh) ──
sub("""render();
if (typeof window !== 'undefined') { try { openDocHash() } catch (e) { }
  window.addEventListener('hashchange', () => { try { openDocHash() } catch (e) { } }); }""",
    """render();
if (typeof window !== 'undefined') { try { openDocHash() } catch (e) { }
  window.addEventListener('hashchange', () => { try { openDocHash() } catch (e) { } }); }
try { ninaMount() } catch (e) { }""", 1, 'boot:ninaMount')

SENTINELS = ['function ninaMount()', 'const NINA = { name: ', '.nina-typing', '.nina-fab',
             "ninaAct(\\'", 'Përshëndetje! Unë jam', "if(typeof ninaSync==='function')ninaSync()",
             "{id:'assist',label:'🤖 Asistenti AI',hidden:1},",
             "VIEWS.filter(v=>!v.hidden).map(v=>{", 'try { ninaMount() } catch (e) { }',
             'function ninaListen()', 'function ninaSpeak(text, lang)', 'const NINA_UI = {',
             "onclick=\"ninaLiveToggle()\"", "onclick=\"ninaLangToggle()\"", 'function ninaAfterReply(k)']
NEG = ['.nina-chips', 'NINA_STARTERS.map(', 'placeholder="Pyet ' + 'Nina… p.sh.']

if '--check' in sys.argv:
    s2 = io.open(APP, encoding='utf-8').read()
    bad = [x for x in SENTINELS if s2.count(x) < 1]
    if bad:
        raise SystemExit('--check: mungojnë shenjues: ' + ', '.join(repr(x[:34]) for x in bad))
    neg = [x for x in NEG if s2.count(x) > 0]
    if neg:
        raise SystemExit('--check: gjërë e ndaluar në faqe: ' + ', '.join(repr(x[:26]) for x in neg))
    m = re.search(re.escape(OPEN_M) + r'\n(.*?)\n' + re.escape(CLOSE_M), s2, re.S)
    if not m:
        raise SystemExit('--check: shenjuesit e modulit NINA mungojnë')
    if m.group(1).strip() != mod:
        raise SystemExit('--check: moduli i inline-uar (%d kark) ≠ .build/nina.js (%d kark) → xhiro instaluesin pa --check'
                         % (len(m.group(1).strip()), len(mod)))
    cnt = {x: s2.count(x) for x in SENTINELS}
    print('  instaluesi §13: --check OK · %d shenjues presentë · %d të ndaluara 0 · moduli 1:1 me burimin (%d kark)'
          % (len(SENTINELS), len(NEG), len(mod)))
    print('  numrat: ' + ' · '.join('%s=%d' % (k[:26].replace('\n', ' '), v) for k, v in list(cnt.items())[:6]))
    raise SystemExit(0)

io.open(APP, 'w', encoding='utf-8').write(s)
print('index.html: %d → %d kark (+%d)' % (orig_len, len(s), len(s) - orig_len))
for o in ops:
    print('  · ' + o)
