#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Vija e pestë: përgjigja me një fjalë për pyetjen e Ninës prapë merret parasysh
(që dyeri i radhës së plotë të mos bllokojë dialogun «cilën ditë?» → «sot»)."""
import io, sys
P = 'index.html'
s = io.open(P, encoding='utf-8').read()
done = []


def rep(label, old, new):
    global s
    c = s.count(old)
    if c != 1:
        print('DUPSKO ▸ %s : %d' % (label, c))
        sys.exit(1)
    s = s.replace(old, new)
    done.append(label)


rep('ntkWhole.pyetje',
    """  const w = (s0.match(/[\\p{L}\\p{N}]+/gu) || []).filter(Boolean);
  if (w.length < 2) return false;""",
    """  const w = (s0.match(/[\\p{L}\\p{N}]+/gu) || []).filter(Boolean);
  if (w.length < 2) {
    /* një fjalë prapë vlen kur Ninës i është përgjigjur pyetjes SAJ (dialog
       «cilën ditë?» → «sot») — jo kur thjesht ka dalë një fjalë nga fjalimi */
    const last = (NTK.ctx && NTK.ctx.length) ? String(NTK.ctx[NTK.ctx.length - 1].content || '') : '';
    if (/[?]\\s*$/.test(last.trim()) && (Date.now() - (NTK.askedAt | 0)) < 30000) return true;
    return false;
  }""")

rep('ntkSay.askedAt',
    """  NTK.speaking = true; NTK.mode = 'speak'; NTK.gen++; NTK.sayNow = t;""",
    """  NTK.speaking = true; NTK.mode = 'speak'; NTK.gen++; NTK.sayNow = t; NTK.askedAt = Date.now();""")

rep('ntkTtsServer.askedAt',
    """  NTK.speaking = true; NTK.mode = 'speak'; NTK.sayNow = t; const g = ++NTK.gen;""",
    """  NTK.speaking = true; NTK.mode = 'speak'; NTK.sayNow = t; NTK.askedAt = Date.now(); const g = ++NTK.gen;""")

io.open(P, 'w', encoding='utf-8').write(s)
print('shkruar: %s' % ', '.join(done))
