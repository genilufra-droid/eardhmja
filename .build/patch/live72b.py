# -*- coding: utf-8 -*-
"""## 72b — prove e zërit: të rillogohet pa rifreskuar faqen.

`ntkVoicesProbe()` xhiron një herë në nisje (`NTK.voiceProbed = true`). Nëse hapi i
parit godet 401 (edhe para hyrjes, kur çelësi publik s'është JWT) ose 429 (kuota),
flluska mbeshtll dhe Nina mbetet `tts='browser'` për gjithë sesionin — edhe pasi
hyrja të ketë ndodhur. Tri ndryshime:
  1) pas `sbSignIn` të suksesshëm → ç'llogarit flluskën (ri-provim i vonshëm);
  2) pas `sbSignOut` → njëjta gjë, që të shohim sinqerisht «gabim-401» (pa hyrje);
  3) kur dritarja e kuotës (`ttsSkipUntil`) kalon, e ardhmja e folur e rifillon
     portën vetë — pa hapur thirrje kot gjatë dritares."""
import pathlib

P = pathlib.Path('index.html')
s = P.read_text(encoding='utf-8')


def sub(old, new):
    global s
    c = s.count(old)
    assert c == 1, 'SPIRANCA: %d herë — %r' % (c, old[:70])
    s = s.replace(old, new)
    print('  ✓ %s' % old.strip().splitlines()[0][:64])


sub("  try { sbGateHide(true) } catch (e) { }\n"
    "  try { await sbRtStart() } catch (e) { }\n"
    "  return { user: window.__sbMe, rows: (out && out.rows) || {} };",
    "  try { sbGateHide(true) } catch (e) { }\n"
    "  try { await sbRtStart() } catch (e) { }\n"
    "  /* ## 72b: hyrja ndryshon autorizimin → prova e zërit duhet bërë nga e para;\n"
    "     thirjet e ardhshme (ntkBegin/ntkListen) e ri-xhirojnë probe pa rrjet tani. */\n"
    "  try { if (typeof NTK !== 'undefined') { NTK.voiceProbed = false; NTK.serverAsr = null; NTK.tts = null; NTK.ttsSkipUntil = 0 } } catch (e) { }\n"
    "  return { user: window.__sbMe, rows: (out && out.rows) || {} };")

sub("  window.__sbClient = null; window.__sbMe = null;\n"
    "  try { sbRestoreScope() } catch (e) { }\n"
    "  return null;",
    "  window.__sbClient = null; window.__sbMe = null;\n"
    "  try { sbRestoreScope() } catch (e) { }\n"
    "  try { if (typeof NTK !== 'undefined') { NTK.voiceProbed = false; NTK.serverAsr = null; NTK.tts = null } } catch (e) { }\n"
    "  return null;")

sub("  if (NTK.tts === 'server' && typeof fetch === 'function' && Date.now() > (NTK.ttsSkipUntil | 0)) { ntkTtsServer(t); return { state: 'server', chars: t.length } }",
    "  if (NTK.ttsSkipUntil && NTK.tts !== 'server' && Date.now() > NTK.ttsSkipUntil) {\n"
    "    /* dritarja e kuotës u mbyll → e ardhmja rifillon portën (një provë, jo çdo fjalë) */\n"
    "    NTK.ttsSkipUntil = 0; NTK.voiceProbed = false;\n"
    "    try { ntkVoicesProbe() } catch (e) { }\n"
    "  }\n"
    "  if (NTK.tts === 'server' && typeof fetch === 'function' && Date.now() > (NTK.ttsSkipUntil | 0)) { ntkTtsServer(t); return { state: 'server', chars: t.length } }")

P.write_text(s, encoding='utf-8')
print('\n## 72b: 3 ndryshime në index.html.')
