#!/usr/bin/env python3
"""Mat faqen e GJALLË (GitHub Pages) me Chromium: konfigurimi cloud, gjendja e seam-it
(`sbStatus()`), dhe — me `--login` — rrugëtimi i plotë hyrje → JWT → lexim live me RLS.

    python3 .build/live-probe.py                        # vetëm ngarkesa (pa sesion)
    python3 .build/live-probe.py --login arjan.lala@autopilot.al --pwfile .build/.secrets/demo_pw
    python3 .build/live-probe.py --url http://127.0.0.1:8099/index.html …   # lokalja

Duhet Playwright + Chromium (bootstrap pa root: shih docstring-in e .build/scan-e2e.py).
Asnjë fjalëkalim nuk printohet; lexohet nga skedari (0600, i përjashtuar nga depoja).
"""
import glob
import json
import os
import sys
import time

for _base in ('/home/user/.pwlibs', '/tmp/pwlibs', os.path.expanduser('~/.cache/pwlibs')):
    _libs = glob.glob(os.path.join(_base, '**', 'lib'), recursive=True) + glob.glob(os.path.join(_base, 'usr', 'lib', '*'))
    _libs = [l for l in _libs if os.path.isdir(l)]
    if _libs:
        os.environ['LD_LIBRARY_PATH'] = (os.environ.get('LD_LIBRARY_PATH', '') + ':' + ':'.join(sorted(_libs))).strip(':')
        break

from playwright.sync_api import sync_playwright  # noqa: E402

DEFAULT_URL = 'https://genilufra-droid.github.io/eardhmja/index.html'


def args():
    a, i, out = sys.argv[1:], 0, {}
    while i < len(a):
        if a[i] in ('--login', '--pwfile', '--url', '--shot'):
            out[a[i][2:]] = a[i + 1]
            i += 2
        else:
            i += 1
    return out


A = args()
URL = A.get('url', DEFAULT_URL)
SHOT = A.get('shot', '.build/proof/59-live-nosession.png')

STATUS_JS = """() => {
  const s = (typeof sbStatus === 'function') ? sbStatus() : null;
  const hide = (x) => (x && typeof x === 'object' && Object.keys(x).some(k => /key|token|jwt/i.test(k))) ? '‹mbuluar›' : x;
  if (!s) return null;
  return {
    configured: s.configured, sdk: s.sdk, client: s.client, web: s.web,
    source: s.source, sdkFrom: s.sdkFrom, ready: (s.ready || []).length,
    local: (s.local || []).length, scope: s.scope,
    hydrated: s.hydrated ? Object.fromEntries(Object.entries(s.hydrated).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])) : null,
    at: s.at, me: s.me ? { email: s.me.email || s.me.e || null, role: s.me.role || null } : null,
    boot: s.boot || null,
    realtime: s.realtime ? { channels: s.realtime.channels || 0, peers: (s.realtime.peers || []).length } : null,
    liveBadge: (typeof sbLiveBadge === 'function') ? sbLiveBadge() : null,
  };
}"""

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1420, 'height': 980})
    seen, errs = [], []
    pg.on('request', lambda r: seen.append(r.url))
    pg.on('pageerror', lambda e: errs.append(str(e)[:170]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=45000)
    try:
        pg.wait_for_function("() => window.__sbBootInfo !== undefined || (typeof sbStatus === 'function' && sbStatus().client)", timeout=25000)
    except Exception as e:  # noqa: BLE001
        errs.append('pritja e boot: ' + str(e)[:90])
    pg.wait_for_timeout(1500)
    before = pg.evaluate(STATUS_JS)

    after = None
    if A.get('login'):
        pw_value = open(A['pwfile'], encoding='utf-8').read().strip() if A.get('pwfile') else None
        if not pw_value:
            sys.exit('SPËRMA: --login kërkon --pwfile <skedar>')
        pg.fill('#sbgEmail', A['login'])
        pg.fill('#sbgPass', pw_value)
        pw_value = None
        pg.evaluate("() => { const f = document.querySelector('#sbGate form'); if (f) f.requestSubmit(); else document.getElementById('sbgGo').click(); }")
        t0 = time.time()
        ok = False
        while time.time() - t0 < 25:
            me = pg.evaluate("() => window.__sbMe || null")
            if me:
                ok = True
                break
            errtxt = pg.evaluate("() => { const el = document.getElementById('sbgErr'); return el ? (el.textContent || '').trim() : '' }")
            if errtxt:
                errs.append('gate: ' + errtxt[:140])
                break
            pg.wait_for_timeout(400)
        # hydratarea: S.* mbushet pas JWT-së; presim scope-në «bazë» + rreshtat e parë
        try:
            pg.wait_for_function(
                "() => { const s = (typeof sbStatus === 'function') ? sbStatus() : null;"
                " return s && s.scope && s.scope.source === 'bazë' && s.hydrated; }", timeout=20000)
        except Exception as e:  # noqa: BLE001
            errs.append('pritja e hydratares: ' + str(e)[:80])
        pg.wait_for_timeout(1200)
        for view in ('dash', 'vat', 'stock', 'review'):
            try:
                pg.evaluate("v => { try { go(v) } catch (e) {} }", view)
            except Exception:  # noqa: BLE001
                pass
        pg.wait_for_timeout(1500)
        rows = pg.evaluate("() => Array.from(document.querySelectorAll('table')).slice(0, 6).map(t => t.querySelectorAll('tbody tr').length)")
        gate = pg.evaluate("() => { const g = document.getElementById('sbGate'); return !!g && getComputedStyle(g).display !== 'none' }")
        after = dict(pg.evaluate(STATUS_JS) or {})
        after.update({'login_ok': ok, 'gate_visible': gate, 'tabelat_rreshta': rows})

    pg.screenshot(path=SHOT)
    b.close()

buckets = {}
for u in seen:
    if 'supabase.co' not in u:
        continue
    p = u.split('supabase.co')[1].split('/')[1] if 'supabase.co/' in u else '?'
    buckets[p] = buckets.get(p, 0) + 1
print('── %s ──' % URL)
print('pari  :', json.dumps(before, ensure_ascii=False))
if after is not None:
    print('pas   :', json.dumps(after, ensure_ascii=False))
print('kërkesa te supabase.co:', json.dumps(buckets, ensure_ascii=False), '· gjithsej:', len([u for u in seen if 'supabase.co' in u]))
print('gabime faqeje:', len(errs), ('· ' + ' | '.join(errs[:4])) if errs else '')
print('prova:', SHOT)
