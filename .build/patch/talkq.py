#!/usr/bin/env python3
"""Pyetja -> nina-talk DIREKT (me JWT te faqes live), dhe printohet `say`/`via`/`ms`.
Ndahan mesazhin e faqes nga përgjigja e portës kur pyetja vonon me shumë se 14 s.

  python3 .build/patch/talkq.py
"""
from __future__ import annotations
import os, sys, time, json, pathlib
libs = [p for p in ['/home/user/.pwlibs/usr/lib/x86_64-linux-gnu'] if os.path.isdir(p)]
if libs:
    os.environ['LD_LIBRARY_PATH'] = (os.environ.get('LD_LIBRARY_PATH', '') + ':' + ':'.join(libs)).strip(':')
from playwright.sync_api import sync_playwright

URL = 'https://genilufra-droid.github.io/eardhmja/?tq=' + str(time.time())[:13]
PW_FILE = '.build/.secrets/demo_pw'
QS = ['sa para ka në arkë sot', 'xeha sot', 'sa kushton farë domate', 'sa unë']
JS = """async ([pw, qs]) => {
  const out = [];
  const base = 'https://uqwcccvhihwzegntoikj.supabase.co';
  const cfg = (typeof sbCfg === 'function') ? sbCfg() : null;
  if (!cfg || !cfg.url) return { err: 'pa sbCfg pas hyrjes' };
  let tok = cfg.anonKey;
  try {
    const cl = await sbCli();
    const ss = cl && cl.auth && cl.auth.getSession ? (await cl.auth.getSession()).data.session : null;
    if (ss && ss.access_token) tok = ss.access_token;
  } catch (e) { out.push({ warn: 'sesion: ' + String(e).slice(0, 60) }) }
  for (const q of qs) {
    const t0 = performance.now();
    const r = await fetch(base + '/functions/v1/nina-talk', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok },
      body: JSON.stringify({ lang: 'sq', today: '2026-11-29', messages: [{ role: 'user', content: q }] }),
    });
    const ms = Math.round(performance.now() - t0);
    let o = null; try { o = await r.json() } catch (e) { o = { err: String(e).slice(0, 80) } }
    out.push({ q, status: r.status, ms, say: String((o && o.say) || '').slice(0, 200),
               via: o && o.meta && o.meta.via, action: o && o.action && o.action.route });
  }
  return out;
}"""

pw = pathlib.Path(PW_FILE).read_text(encoding='utf-8').strip()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 900, 'height': 700})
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
    pg.wait_for_timeout(1200)
    res = pg.evaluate(JS, [pw, QS])
    if isinstance(res, dict):
        print(json.dumps(res), file=sys.stderr); b.close(); sys.exit(1)
    for x in res:
        print(f"\n[{x['status']}] {x['ms']} ms · via={x['via']} · action={x['action']}\n  «{x['q']}» → {x['say']}")
    b.close()
