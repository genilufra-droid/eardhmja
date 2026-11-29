#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Vija e dytë e ritullit: hapja e dok-u pastron gjendjen e mbylljes (X) dhe
mbyllja e radhës nuk hedh poshtë pyetjen e radhës tjetër."""
import io, sys
P = 'index.html'
s = io.open(P, encoding='utf-8').read()
done = []


def rep(label, old, new):
    global s
    c = s.count(old)
    if c != 1:
        print('DUPSKO ▸ %s : %d përputhje' % (label, c))
        sys.exit(1)
    s = s.replace(old, new)
    done.append(label)


rep('ninaTalkStart.hapur',
    """  NTK.on = true; d.hidden = false; NTK.fin = ''; NTK.seg = '';""",
    """  NTK.on = true; NTK.talkOff = false; NTK.busy = false; d.hidden = false;
  NTK.fin = ''; NTK.seg = ''; NTK.itm = ''; NTK.loud = 0; NTK.silent = 0;""")

rep('ninaVoiceStop.provë',
    """  const r = ninaTalkStop();""",
    """  let r = null; try { r = ninaTalkStop() } catch (e) { r = { state: 'err' } }""")

io.open(P, 'w', encoding='utf-8').write(s)
print('shkruar: %s' % ', '.join(done))
