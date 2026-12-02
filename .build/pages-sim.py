#!/usr/bin/env python3
"""Simulon ndërtimin e GitHub Pages (Jekyll, pa plugin) dhe printon ç'do të publikohet.

Pse ekziston: `_config.yml` është deklarata e vetme midis "repo e plotë" dhe "faqe".
Pa e provuar lokalishte, diferenca duket vetëm pasi të ketë shkuar një commit dhe, nëse
`exclude:` është i gabuar, ose faqja jepej 404 (p.sh. vendor/ i përjashtuar) ose skema SQL
del publike. Ky skedar e llogarit atë bashkësi nga të njëjtat rregulla që ndjek Jekyll:

  · heq çdo hyrje të listës `exclude:` (skedar ose direktori)
  · heq çdo skedar/direktori që fillon me `.` (parazgjedhje e Jekyll)
  · kopjon pjesën tjetër në `.pages-preview/`, që mund të shërbehet siç do të servirte Pages

Përdorimi:
  python3 .build/pages-sim.py            # ndërton + raporton
  python3 .build/pages-sim.py --serve    # pastaj: python3 -m http.server 8123 --directory .pages-preview
"""
import os
import re
import shutil
import sys

ROOT = '/home/user'
OUT = os.path.join(ROOT, '.pages-preview')


def read_excludes():
    p = os.path.join(ROOT, '_config.yml')
    if not os.path.exists(p):
        return set(), False
    txt = open(p, encoding='utf-8').read()
    # shënim: `(?:[ \t]+-.*\n)+` pa $/\\s* luajtje — modeli i parë dështonte te
    # rreshti "exclude:\n" (në komentin e kokës fjalën "exclude:" e ka gjithashtu).
    m = re.search(r'^exclude:[ \t]*\n((?:[ \t]+-.*\n)+)', txt, re.M)
    items = set()
    if m:
        for line in m.group(1).splitlines():
            v = line.strip().lstrip('-').strip().strip('"\'')
            if v:
                items.add(v)
    return items, ('.nojekyll' in os.listdir(ROOT))


def main():
    excludes, nojekyll = read_excludes()
    if os.path.isdir(OUT):
        shutil.rmtree(OUT)
    os.makedirs(OUT)

    copied, skipped_excl, skipped_dot = [], [], []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        rel_dir = os.path.relpath(dirpath, ROOT)
        dirnames[:] = [d for d in dirnames if not d.startswith('.')]
        if rel_dir == '.':
            dirnames[:] = [d for d in dirnames if d not in excludes]
            skipped_dot = [d for d in os.listdir(ROOT) if d.startswith('.') and d not in ('.', '..')
                           and d != '.pages-preview']
            skipped_excl = [d for d in os.listdir(ROOT) if d in excludes]
        for fn in filenames:
            rel = fn if rel_dir == '.' else os.path.join(rel_dir, fn)
            top = rel.split(os.sep)[0]
            # `_config.yml` është konfigurim i Jekyll — nuk botohet si faqe
            if fn.startswith('.') or fn == '_config.yml' or (rel_dir == '.' and fn in excludes) or top in excludes:
                continue
            dst = os.path.join(OUT, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(os.path.join(ROOT, rel), dst)
            copied.append(rel)

    n_jekyll = ['<_config.yml → Jekyll e përpunon (s’ka .nojekyll)>' if not nojekyll
                else '<.nojekyll → Jekyll kapërcehet plotësisht>']
    total = sum(os.path.getsize(os.path.join(OUT, r)) for r in copied)
    print('── faqja e publikuar (simulim) · %d skedarë · %s kark ──' % (len(copied), format(total, 'd')))
    for r in sorted(copied):
        print('   %10s  %s' % (format(os.path.getsize(os.path.join(OUT, r)), 'd'), r))
    print('── përjashtuar nga faqja (mbeten në repo) ──')
    for d in sorted(set(skipped_excl)):
        full = os.path.join(ROOT, d)
        if os.path.isdir(full):
            fs = [os.path.join(dp, f) for dp, _, fl in os.walk(full) for f in fl]
            print('   %-18s %4d skedarë · %s kark' % (d + '/', len(fs), format(sum(os.path.getsize(x) for x in fs), 'd')))
        else:
            print('   %-18s %4d skedarë · %s kark' % (d, 1, format(os.path.getsize(full), 'd')))
    print('   dot-skedarë/direktorna:', ' '.join(sorted(skipped_dot)) or '—')
    print('   ', n_jekyll[0])

    need = ['index.html', 'vendor/supabase-2.45.0.js', 'vendor/26.supabase.js', 'autopilot.supabase.json',
            'assets/brand/autopilot-lockup-dark.png', 'assets/brand/autopilot-lockup-light.png',
            'assets/brand/autopilot-mark.png', 'assets/brand/autopilot-mark-light.png', 'assets/brand/favicon-32.png', 'assets/brand/favicon-180.png'] + \
           ['assets/ocr/' + f for f in ('tesseract.min.js', 'tesseract.worker.min.js', 'tesseract-core-simd-lstm.wasm.js',
                                        'eng.traineddata.gz', 'sqi.traineddata.gz', 'pdf.min.js', 'pdf.worker.min.js', 'PROVENANCE.txt')] + \
           ['assets/fn/' + s + '.js' for s in ('ocr-extract', 'sync-cis', 'assistant-sql', 'nina-talk', 'nina-voice', 'nina-act')]
    # §16: motorët e skanimit duhet të publikohen — pa ta pamja punon vetëm me «Saktësi maksimale»
    # Edge Function-et: `assets/fn/*.js` publikohet qëllimisht — është artefakti që importon
    # Edge runtime-i (i pinjuar me SHA); nuk mban sekrete (lexon `Deno.env`), dhe burimi i
    # lexueshëm mbetet `supabase/functions/` (i përjashtuar nga faqja).
    bad = [f for f in need if not os.path.exists(os.path.join(OUT, f))]
    _fnd = os.path.join(OUT, 'assets', 'fn')
    _fn = sorted(f for f in os.listdir(_fnd) if not f.startswith('.')) if os.path.isdir(_fnd) else []
    _fnWant = sorted(os.path.basename(f) for f in need if f.startswith('assets/fn/'))   # një burim i vetëm listash
    if _fn != _fnWant:
        bad.append('assets/fn përmban %s (prishej %s)' % (', '.join(_fn) or 'asnjë', ', '.join(_fnWant)))
    leaks = [r for r in copied if r.startswith('supabase/') or r.endswith('.sql') or r.endswith('-MODELET.md')
             or r.startswith('tests/') or r.startswith('.build')
             or r.startswith('brand/') or 'Unselected' in r or r.endswith('manifest.json')]
    # çdo referencë ./assets/ e faqes duhet të ekzistoje midis të publikuarve (Pages nuk ka rewrite)
    idx = open(os.path.join(OUT, 'index.html'), encoding='utf-8').read()
    refs = sorted(set(re.findall(r'"\./assets/[A-Za-z0-9_./-]+"', idx)))
    missing = [r.strip('"')[2:] for r in refs if not os.path.exists(os.path.join(OUT, r.strip('"')[2:]))]
    badpng = []
    for r in copied:
        if r.endswith('.png'):
            with open(os.path.join(OUT, r), 'rb') as fh:
                if fh.read(8) != b'\x89PNG\r\n\x1a\n':
                    badpng.append(r)
    print('── pohimet ──')
    print('   duhet publikuar: %s → %s' % (', '.join(need), '✓' if not bad else '✗ mungon ' + ', '.join(bad)))
    print('   s’dUHET publikuar (SQL/teste/mjet/burim markë): %s' % ('✓ asnjë rrjedhje' if not leaks else '✗ ' + ', '.join(leaks[:6])))
    print('   referencat ./assets te faqes: %d → %s' % (len(refs), '✓ të gjitha ekzistojnë' if not missing else '✗ mungon ' + ', '.join(missing)))
    print('   PNG të vlefshme: %s' % ('✓ %s' % len([r for r in copied if r.endswith('.png')]) if not badpng else '✗ ' + ', '.join(badpng)))
    if bad or leaks or missing or badpng:
        sys.exit(1)
    if '--serve' in sys.argv:
        print('\nserve:  python3 -m http.server 8123 --bind 0.0.0.0 --directory %s' % OUT)


if __name__ == '__main__':
    main()
