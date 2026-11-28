#!/usr/bin/env python3
"""Ngrit faqen e publikuar në `deploy-out/` — i njëjti bashkësi që do të jepte GitHub Pages.

Pse ekziston: Pages i përjashton skedarët me `_config.yml` (Jekyll), kurse Vercel NUK
ekzekuton Jekyll. Pa një hap ndërtimi, ç'do të binte në `deploy-out/` të gjithë repo-ja —
përfshirë `supabase/migrations/*.sql`, `seed.sql`, testet dhe gjeneruesit. Prandaj
eksportueshi thërset `pages-sim.py` (e njëjta logjikë ekskludimi + filtri i rrjedhjeve)
dhe kopjon vetëm rezultatin e tij. Nuk ka listë të dytë për t'uajtë; devijimi midis
dy hostimeve është i pamundur me strukturë.

Përdorimi:
  python3 .build/pages-export.py            # → deploy-out/ (raporton numrin dhe kark-at)
  python3 .build/pages-export.py --check    # krahason me .pages-preview pa shkruar
"""
import os
import shutil
import subprocess
import sys

ROOT = '/home/user'
SIM = os.path.join(ROOT, '.build', 'pages-sim.py')
PREVIEW = os.path.join(ROOT, '.pages-preview')
OUT = os.path.join(ROOT, 'deploy-out')


def tree(d):
    out = {}
    for base, dirs, files in os.walk(d):
        dirs[:] = [x for x in dirs if x not in ('.git', 'node_modules')]
        for f in files:
            p = os.path.join(base, f)
            out[os.path.relpath(p, d).replace(os.sep, '/')] = os.path.getsize(p)
    return out


def main():
    check_only = '--check' in sys.argv
    r = subprocess.run([sys.executable, SIM], capture_output=True, text=True, cwd=ROOT)
    if r.returncode != 0:
        sys.stderr.write(r.stdout + r.stderr)
        raise SystemExit('pages-sim dështoi (kod %d) → eksporti ndal' % r.returncode)
    if not os.path.isdir(PREVIEW):
        raise SystemExit('.pages-preview mungon pas pages-sim')
    src, dst = tree(PREVIEW), (tree(OUT) if os.path.isdir(OUT) else {})
    if not src:
        raise SystemExit('.pages-preview bosh → asnjë skedar për të eksportuar')
    if check_only:
        print('krahasim: .pages-preview %d skedarë · deploy-out %d skedarë' % (len(src), len(dst)))
        for k in sorted(set(src) | set(dst)):
          if src.get(k) != dst.get(k):
            print('  DIFF %-46s %s vs %s' % (k, src.get(k), dst.get(k)))
        raise SystemExit(0 if src == dst else 1)
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)
    for k in sorted(src):
        s = os.path.join(PREVIEW, k)
        d = os.path.join(OUT, k)
        os.makedirs(os.path.dirname(d), exist_ok=True)
        shutil.copy2(s, d)
    tot = sum(src[k] for k in src)
    print('deploy-out: %d skedarë · %d kark' % (len(src), tot))
    for k in sorted(src):
        print('  %-46s %8d' % (k, src[k]))
    # brezi i dytë i mbrojtjes: asnjë skedar SQL/test/sekret s'duhet të jetë në dalje
    bad = [k for k in src if any(x in k for x in ('supabase/', '/migrations/', 'seed.sql', 'tests/', '.build/',
                                                   'EASYPOS-MODELET', 'DEPLOY-LOG', 'README'))]
    if bad:
        raise SystemExit('RRJEDHJE në deploy-out: ' + ', '.join(bad))
    keys = [k for k in src if k.endswith(('.sql', '.mjs', '.py', '.md'))]
    if keys:
        raise SystemExit('skedarë burimi në dalje: ' + ', '.join(keys))
    cfg = os.path.join(OUT, 'autopilot.supabase.json')
    if os.path.exists(cfg):
        import json
        j = json.load(open(cfg, encoding='utf-8'))
        if 'anonKey' not in j or 'url' not in j:
            raise SystemExit('autopilot.supabase.json pa url/anonKey')
        if any(x in open(cfg, encoding='utf-8').read() for x in ('service_role', 'eyJ', 'sb_secret')):
            raise SystemExit('sekret në konfigurimin e publikuar!')
        print('  konfigurimi: %d tabela ready (%s) · autoload=%s'
              % (len(j.get('ready') or []), ','.join(j.get('ready') or []), j.get('autoload')))
    print('✓ asnjë rrjedhje: vetëm faqja + ./vendor + asetet + konfigurimi publik')


if __name__ == '__main__':
    main()
