#!/usr/bin/env python3
"""Mat faqen e GJALLË (GitHub Pages) me Chromium: a lexohet konfigurimi cloud, sa kërkesa
bëhen te Supabase para hyrjes, dhe ç'shkruan `#sbState`.

    python3 .build/live-probe.py [URL]

Duhet Playwright + Chromium (shih .build/scan-e2e.py për bootstrap-in e librave pa root).
"""
import glob
import json
import os
import sys

for base in ('/tmp/pwlibs', os.path.expanduser('~/.cache/pwlibs')):
    libs = glob.glob(os.path.join(base, '**', 'lib'), recursive=True) + glob.glob(os.path.join(base, 'usr', 'lib', '*'))
    if libs:
        os.environ['LD_LIBRARY_PATH'] = (os.environ.get('LD_LIBRARY_PATH', '') + ':' + ':'.join(libs)).strip(':')
        break

from playwright.sync_api import sync_playwright  # noqa: E402

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://genilufra-droid.github.io/eardhmja/index.html'

with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--no-sandbox'])
    pg = b.new_page(viewport={'width': 1360, 'height': 940})
    sb_reqs, errs, all_reqs = [], [], []
    pg.on('request', lambda r: all_reqs.append(r.url) if 'supabase.co' in r.url or 'jsdelivr' in r.url or 'esm.sh' in r.url else None)
    pg.on('requestfailed', lambda r: sb_reqs.append('DËSHTOI ' + r.url[:110]) if 'supabase.co' in r.url else None)
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto(URL, wait_until='domcontentloaded', timeout=45000)
    try:
        pg.wait_for_function("() => window.__sbBootInfo !== undefined || window.__sbClient", timeout=25000)
    except Exception as e:  # noqa: BLE001
        errs.append('pritja për __sbBootInfo: ' + str(e)[:80])
    pg.wait_for_timeout(2500)
    out = pg.evaluate("""() => {
      const t = (id) => { const el = document.getElementById(id); return el ? (el.textContent || '').trim().slice(0, 140) : null };
      const cfg = (typeof sbCfg === 'function') ? sbCfg() : null;
      const gate = document.getElementById('sbGate');
      return {
        boot: window.__sbBootInfo === undefined ? "pa __sbBootInfo" : window.__sbBootInfo,
        ready: cfg ? (cfg.ready || []).length : null,
        autoload: cfg ? cfg.autoload : null,
        source: cfg ? cfg.source || null : null,
        url_ok: cfg ? /supabase\\.co$/.test(cfg.url || '') : false,
        key_form: cfg ? (String(cfg.anonKey || '').slice(0, 15) + '…') : null,
        isWeb: (typeof sbIsWeb === 'function') ? sbIsWeb() : null,
        client: !!window.__sbClient,
        sbLive: t('sbLive'),
        sbLiveCls: (() => { const el = document.getElementById('sbLive'); return el ? String(el.className) : null })(),
        cfgTxt: t('sbCfgTxt'),
        gateVisible: !!gate && (gate.className || '').indexOf('hidden') < 0 && getComputedStyle(gate).display !== 'none',
        me: window.__sbMe ? Object.keys(window.__sbMe) : null,
      };
    }""")
    shots = {'supabase.co': sum(1 for u in all_reqs if 'supabase.co' in u),
             'jsdelivr': sum(1 for u in all_reqs if 'jsdelivr' in u),
             'esm.sh': sum(1 for u in all_reqs if 'esm.sh' in u)}
    pg.screenshot(path='.build/proof/58-live-page.png', full_page=False)
    b.close()

print('── faqja e gjallë: %s ──' % URL)
print(json.dumps(out, ensure_ascii=False, indent=2))
print('kërkesa: %s · gabime faqeje: %d %s' % (json.dumps(shots), len(errs), ('· ' + ' | '.join(errs[:3])) if errs else ''))
for r in sb_reqs[:6]:
    print('   ', r)
