#!/usr/bin/env python3
"""Cilin pergjigje jep APLIKACIONI (jo skripti) ne faqen e publikuar: hyre meformen
e vetë faqes (#sbgGate) dhe pyet rays me ninaAsk(). Perdor per treguar devijimin
e tekstit «amator» — p.sh. «sa kushton fare domate» qe merr proze katalogu.

  python3 .build/patch/askq.py
"""
from __future__ import annotations
import json, os, pathlib, sys, time
libs = [p for p in ['/home/user/.pwlibs/usr/lib/x86_64-linux-gnu'] if os.path.isdir(p)]
if libs:
    os.environ['LD_LIBRARY_PATH'] = (os.environ.get('LD_LIBRARY_PATH', '') + ':' + ':'.join(libs)).strip(':')
from playwright.sync_api import sync_playwright

URL = 'https://genilufra-droid.github.io/eardhmja/?askq=' + str(time.time())[:13]
QS = ['sa kushton farë domate', 'cmimet e artikujve', 'gjendja e stokut',
      'cilat fatura nuk janë paguar', 'sa para ka në arkë sot', 'sa unë', 'kush je']
N = "() => document.querySelectorAll('#msgs .msg.a').length"
# rritja e numrit te flluskave NUK tregon perfundimin: porta e persërin te njejten
# flluske (m.t/m.s/m.via). Kesaj presim `m.via` — deri 22 s — dhe matem kohen.
VIA = """() => { const th = (M_ninaThread ? M_ninaThread() : []); const m = th[th.length-1] || {};
  return { via: m.via || '', t: String(m.t || '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,300) }; }"""
LAST = """(n) => { const a=[...document.querySelectorAll('#msgs .msg.a')];
  const x = a[n] || a[a.length-1];
  return x ? x.textContent.replace(/\\s+/g,' ').trim().slice(0,260) : '—'; }"""

pw = pathlib.Path('.build/.secrets/demo_pw').read_text().strip()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    errs: list[str] = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=25000)
    pg.wait_for_timeout(1800)
    pg.fill('#sbgEmail', 'arjan.lala@autopilot.al'); pg.fill('#sbgPass', pw); pw = None
    pg.evaluate("() => { const f = document.querySelector('#sbGate form'); if (f) f.requestSubmit(); }")
    t0 = time.time()
    while time.time() - t0 < 30:
        if pg.evaluate("() => { const e=document.getElementById('sbGate'); return !e || e.hidden || getComputedStyle(e).display==='none' }"):
            break
        pg.wait_for_timeout(600)
    print('hyrje: %s (%.1fs)' % (pg.evaluate("() => !!window.__sbMe"), time.time() - t0))
    pg.evaluate("() => { S.view='assist'; render() }")
    pg.wait_for_timeout(1200)
    for q in QS:
        pg.evaluate("(t) => { try { ninaAsk(t, true) } catch (e) { return String(e) } }", q)
        t1 = time.time()
        d = None
        while time.time() - t1 < 22:
            pg.wait_for_timeout(500)
            d = pg.evaluate("() => { const th = ninaThread(); const m = th[th.length-1] || {};"
                            " return { via: m.via || '', t: String(m.t || '').replace(/<[^>]*>/g,' ').replace(/\\s+/g,' ').trim().slice(0,230), s: String(m.s || '').slice(0,120) }; }")
            if d['via']:
                break
        print('\n«%s»  [%.1f s · via=%s]\n   %s' % (q, time.time() - t1, d and d['via'] or '-', d and d['t'] or '—'))
    print('gjendja zërit:', json.dumps(pg.evaluate("()=>{const s=window.__ninaTalk||{};return {state:s.state,voice:s.voice,tts:s.tts,asr:s.asr}}"), ensure_ascii=False))
    print('gabime faqeje:', len(errs), errs[:2])
    pg.screenshot(path='.build/proof/64-answers.png')
    b.close()
