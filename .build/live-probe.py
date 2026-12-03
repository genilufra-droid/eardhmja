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

def _pwlibs_fix():
    """Rikthen simlinget e SONAME-hy që snapshot-i i hapësirës s'i mban
    (libatk-1.0.so.0 → libatk-1.0.so.0.25611.1): pa to, ngarkuesi i Chromium-it
    thotë «error while loading shared libraries» edhe kur libraria ekziston."""
    import re
    for base in ('/home/user/.pwlibs', '/tmp/pwlibs', os.path.expanduser('~/.cache/pwlibs')):
        n = 0
        for d in glob.glob(os.path.join(base, '**', 'lib*'), recursive=True):
            if not os.path.isdir(d):
                continue
            for f in (glob.glob(os.path.join(d, '*.so.*.*'))
                       + glob.glob(os.path.join(d, '*', '*.so.*.*'))):
                m = re.match(r'^(lib.*?)\.so\.(\d+)', os.path.basename(f))
                if not m:
                    continue
                link = os.path.join(os.path.dirname(f), m.group(1) + '.so.' + m.group(2))
                if not os.path.exists(link):
                    try:
                        os.symlink(os.path.basename(f), link)
                        n += 1
                    except OSError:
                        pass
        if n:
            print('· .pwlibs: %d simlinge SONAME u rikthyen' % n)


_pwlibs_fix()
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
    R2 = []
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
        # ── raundi 2: porta e zërit + karta e organizatës, mbi faqen e GJITHË publikuar ──
        # Kontrata e ndjekur nga Diella: pyetja me të dhëna PËRGJIGJET pa lëvizur pamjen;
        # udhëzimi i katalogut PROPONON pamjen (st.go) dhe lëviz vetëm pasi konfirmohet me tekst.
        r2 = []

        def rec(n, c, det):
            r2.append((n, bool(c), str(det)[:160]))

        ST_JS = '''() => {
          const d = document.getElementById("ninaTalk"), st = window.__ninaTalk || {};
          return { present: !!d, state: d ? d.getAttribute("data-state") : null, st: st.state || null,
                   mic: st.mic || null, view: (typeof S !== "undefined" && S) ? S.view : null,
                   via: st.llm || null, go: st.go || null, turns: st.turns | 0,
                   last: st.last ? String(st.last.say || "").slice(0, 150) : null,
                   cmd: typeof st.cmd === "function", fn: (typeof SB_FN_TALK !== "undefined") ? SB_FN_TALK : null }
        }'''
        JOIN_JS = '''() => {
          try { window.__sbGateView = "join"; sbGateShow() } catch (e) { }
          const i = document.getElementById("sbgJCode"), g = document.getElementById("sbGate");
          const r = { mounted: !!g, input: !!i, kodi: i ? String(i.placeholder || "").slice(0, 30) : null,
                      butoni: (() => { const b = document.getElementById("sbgGo"); return b ? String(b.textContent || "").trim().slice(0, 24) : null })() };
          try { sbGateHide(false) } catch (e) { }
          return r
        }'''

        v0 = pg.evaluate(ST_JS)
        rec('widget-i i zërit ekziston në faqen live (i mbyllur)',
            v0.get('present') and v0.get('state') == 'off' and v0.get('fn') == 'nina-talk', v0)
        rec('udhëheqësi i komandës është funksion i lidhur me portën', v0.get('cmd'), v0.get('cmd'))
        try:
            pg.click('#ntkPush')
            pg.wait_for_timeout(1200)
        except Exception as e:  # noqa: BLE001
            errs.append('klikimi i «Fol»: ' + str(e)[:60])
        v1 = pg.evaluate(ST_JS)
        s1 = str(v1.get('st') or '')
        rec('Chromium pa leje mikrofoni → widget-i s’bllokohet (text-only / mic i refuzuar)',
            s1 in ('text-only', 'push', 'handsfree', 'ready') or s1.startswith('mic-'), v1)

        pg.evaluate("() => { try { go('review') } catch (e) { } }")
        pg.wait_for_timeout(700)
        base = pg.evaluate(ST_JS)
        pg.fill('#ntkIn', 'tvsh mujore')
        pg.press('#ntkIn', 'Enter')
        pg.wait_for_timeout(7000)
        v2 = pg.evaluate(ST_JS)
        say2 = v2.get('last') or ''
        # ## 71: me çelësat realë porta njofton `via=model+sql` (ose `model+portë:*`) —
        # emri 'lokal+rrëfim' ishte vetëm dega pa model. Parimi që matet s'ndryshoi:
        # fjalia (dhe numrat) vijnë nga Edge Function-i, jo nga `ninaAsk` e faqes.
        via2 = str(v2.get('via') or '')
        rec('pyetja e shkruar në widget merr përgjigje nga porta (faqe e publikuar)',
            ('TVSH' in say2 or 'tatim' in say2) and via2.startswith(('lokal', 'model', 'katalog')), v2)
        rec('rrëfimi vjen nga funksioni, jo nga ninaAsk lokalishte',
            via2.startswith(('lokal+rrëfim', 'lokal:', 'model', 'katalog'))
            and any(ch.isdigit() for ch in say2), {'via': via2, 'say': say2[:60]})
        rec('përgjigje me të dhëna NUK e lëviz pamjen pa pyetur',
            base.get('view') == v2.get('view'), {'para': base.get('view'), 'pas': v2.get('view'), 'go': v2.get('go')})
        rec('e njëjta përgjigje PROPONON pamjen përkatëse (st.go=vat)', v2.get('go') == 'vat', v2.get('go'))
        pg.evaluate('() => { try { ntkCmd("jo") } catch (e) { } }')
        pg.wait_for_timeout(500)

        pg.fill('#ntkIn', 'shto fature')
        pg.press('#ntkIn', 'Enter')
        pg.wait_for_timeout(4200)
        v3 = pg.evaluate(ST_JS)
        rec('udhëzimi i katalogut PROPONON pamjen (st.go=ocr) pa hyrë brenda',
            v3.get('go') == 'ocr' and v3.get('view') == v2.get('view'), v3)
        declined = pg.evaluate('''() => {
          const r = (typeof ntkCmd === "function") ? ntkCmd("jo") : null;
          const st = window.__ninaTalk || {};
          return { refuzim: r ? String(r.say || "").slice(0, 60) : null, go: st.go || null,
                   view: (typeof S !== "undefined" && S) ? S.view : null }
        }''')
        rec('«jo» e heq propozimin dhe e lë pamjen aty ku është',
            declined.get('go') is None and declined.get('view') == v3.get('view'), declined)
        pg.fill('#ntkIn', 'shto fature')
        pg.press('#ntkIn', 'Enter')
        pg.wait_for_timeout(4200)
        done = pg.evaluate('''() => {
          const r = (typeof ntkCmd === "function") ? ntkCmd("shko") : null;
          const st = window.__ninaTalk || {};
          return { pranim: r ? String(r.say || "").slice(0, 60) : null, go: st.go || null,
                   view: (typeof S !== "undefined" && S) ? S.view : null }
        }''')
        rec('«shko» e konfirmuar me tekst hap pamjen e propozuar',
            done.get('view') == 'ocr' and done.get('go') is None, done)

        pg.evaluate("() => { try { go('migrate') } catch (e) {} }")
        pg.wait_for_timeout(1200)
        v4 = pg.evaluate('''() => {
          const r = document.getElementById("ntkRole");
          const txt = String((document.getElementById("app") || document.body).innerText || "");
          return { role_select: !!r, roles: r ? (r.options || []).length : 0,
                   ftesa: txt.indexOf("Kod ftese") >= 0, Rifresko: txt.indexOf("Rifresko") >= 0,
                   paneli: txt.indexOf("Panele Supabase") >= 0 || txt.indexOf("shërbimit") >= 0 }
        }''')
        rec('kartela e organizatës ofron ftesë me kod (pa hap në panel)', v4.get('ftesa') and v4.get('role_select'), v4)
        rec('rolet e ftesës pasqyrojnë CHECK-un e databazës (≥5)', v4.get('roles', 0) >= 5, v4.get('roles'))
        rec('asnjë udhëzim për panelin Supabase në pamjen e organizatës', not v4.get('paneli'), v4.get('paneli'))
        gj = pg.evaluate(JOIN_JS)
        rec('derëja e publikuar ka «Bashkohu me ftesë» me fushë kodi AP-', 
            gj.get('mounted') and gj.get('input') and 'AP-' in str(gj.get('kodi')), gj)
        rec('pasi u hiq dera, mbetet gjendja e identifikuar', pg.evaluate(
            "() => { const g = document.getElementById('sbGate'); const s = (typeof sbStatus === 'function') ? sbStatus() : {}; return !g && !!(s.me && s.me.email) }"), None)
        after['raundi2'] = [{'pohim': n, 'ok': k, 'det': d} for n, k, d in r2]
        R2 = r2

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
if R2:
    print('── raundi 2 (mbi faqen e publikuar) ──')
    for n, k, d in R2:
        print('%s  %-58s %s' % ('✓' if k else '✗', n, str(d)[:110]))
    print('pohime R2: %d/%d' % (sum(1 for _, k, _ in R2 if k), len(R2)))
print('gabime faqeje:', len(errs), ('· ' + ' | '.join(errs[:4])) if errs else '')
print('prova:', SHOT)
