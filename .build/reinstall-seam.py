#!/usr/bin/env python3
"""Ri-instalon shtresën e Supabase në index.html nga .build/sbseam.js (pasi ndryshohet burimi).

Heq bllokun ekzistues (shenja e fillimit → `function vMigrate(){`, që përmban seam-in +
bishtin `window.AutoPilot = Object.assign(...)`), pastaj thërret .build/sb-install.py që e
fut përsëri. Hapat (2)-(4) të instaluesit janë idempotentë: kartela dhe sbWire() mbeten aty.
"""
import subprocess
import sys

APP = '/home/user/index.html'
s = open(APP, encoding='utf-8').read()
START = '/* ===================== SHTRESA E SUPABASE'
end_anchor = 'function vMigrate(){'
i = s.find(START)
if i >= 0:
    j = s.index(end_anchor, i)
    old = s[i:j]
    assert 'function sbCfg()' in old, 'blloku i hequr s’ka seam → diçka rrjedh'
    s2 = s[:i] + s[j:]
    open(APP, 'w', encoding='utf-8').write(s2)
    print('★ u hoq seam-i vjetër: %d kark · %d rreshta' % (len(old), old.count('\n') + 1))
else:
    print('★ s’ka seam në index.html (instalim i parë)')
r = subprocess.run([sys.executable, '/home/user/.build/sb-install.py'], capture_output=True, text=True)
print(r.stdout.strip() or r.stderr.strip())
sys.exit(r.returncode)
