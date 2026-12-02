#!/usr/bin/env python3
"""Kirurgji teksti për zonën e parser-it të `nina-act` (të dyja burimet njëkohësisht).

Pse ekziston ky skedar: dy raundët e parë u bënë me ankor `}\n` dhe hëngrën
`kindOf`/`statusOf`; të dytët numëronin kllapat por nisinin te `{` e TIPIT TË KTHIMIT
(`function f(): { a: T } {`), dhe lini gjysmën e vjetër bashkangjitur si `} { … }`
→ artefakti s'lexohej si modul. Tani kufiri mbyllet nga rreshti tjetër
`^function ` (stili ynë: një funksion nivel-0 për rresht), dhe ç'do bllok
lexohet nga `.build/patch/blocks/*.ts`, pra teksti nuk kodohet brenda Python-it.

  python3 .build/patch/surgery.py          → aplikon
  python3 .build/patch/surgery.py --check  → vetëm kontrolli i strukturës
"""
import pathlib
import re
import sys

FILES = ['.build/patch/act-parser.ts', 'supabase/functions/nina-act/index.ts']
HERE = pathlib.Path(__file__).resolve().parent

# emri i funksionit → (blloku me tekstin e ri, a hiqet komenti i vjetër i tij)
BLOCKS = {
    'function vatOf(': ('blocks/vat.ts', '/** TVSH'),
    'function partyOf(': ('blocks/party.ts', '/** Pala'),
}
MUST = ['function partyOf(', 'function vatOf(', 'function rateOf(', 'function kindOf(',
        'function statusOf(', 'function itemsOf(', 'function parseLocal(', 'function numOf(',
        'function cleanName(', 'function invNumOf(', 'function moneyForVat(']
MUST_IDX = MUST + ['function foldKeep(', 'function sanitize(']


def fn_range(L, sig):
    a = next((n for n, x in enumerate(L) if x.startswith(sig)), None)
    if a is None:
        raise SystemExit('SPËRMA: nuk gjendet ' + sig)
    b = a + 1
    while b < len(L) and not (L[b].startswith('function ') or L[b].startswith('async function ')):
        b += 1
    return a, b


def drop_old_comment(L, a, marker):
    """Nëse komenti mbaron menjëherë para `a`, hiqet bashkë me funksionin."""
    n = a - 1
    while n >= 0 and (L[n].startswith(' *') or L[n].strip() == ''):
        n -= 1
    if n >= 0 and L[n].lstrip().startswith('/**') and marker in L[n]:
        return n
    return None


def selftest(t):
    bad = []
    L = t.split('\n')
    for sig in ['function numOf(', 'function partyOf(', 'function vatOf(', 'function rateOf(',
                'function moneyForVat(', 'function parseLocal(', 'function statusOf(', 'function kindOf(']:
        if not any(x.startswith(sig) for x in L):
            continue
        a, b = fn_range(L, sig)
        body = '\n'.join(L[a:b])
        if body.count('{') != body.count('}'):
            bad.append('balancë %s: %+d' % (sig, body.count('{') - body.count('}')))
        if not body.rstrip().endswith(('}', ';')):
            bad.append('pa fund të rregullt: ' + sig)
    if re.search(r'\n\}\s*\{\s*\n', t):
        bad.append('trup i shkëputur `} {`')
    if re.search(r'\*/[ \t]*\n[ \t]*/\*\*[ \t]*\n[ \t]*/\*\*', t):
        bad.append('komente të dyfishtë njëra pas tjetrës')
    return bad


def main():
    check = '--check' in sys.argv
    rc = 0
    for f in FILES:
        p = pathlib.Path(f)
        t0 = t = p.read_text(encoding='utf-8')
        for sig, (blk, marker) in BLOCKS.items():
            txt = (HERE / blk).read_text(encoding='utf-8').rstrip('\n')
            if txt in t:
                print('  • %s: blloku tashmë në vend' % sig)
                continue
            if sig == 'function vatOf(' and 'function rateOf(' in t and 'moneyForVat(' in t:
                print('  • vatOf: tashmë me rateOf/moneyForVat')
                continue
            if sig == 'function partyOf(' and txt in t:
                print('  • partyOf: blloku tashmë në vend (identik)')
                continue
            if check:
                continue
            L = t.split('\n')
            a, b = fn_range(L, sig)
            n = drop_old_comment(L, a, marker) if marker else None
            if n is not None:
                a = n
            t = '\n'.join(L[:a] + txt.split('\n') + L[b:])
            print('  ✓ %s → %d rreshta të rinj (zëvendësoi %d)' % (sig, len(txt.split('\n')), b - a))
        if not check and f.endswith('index.ts') and 'NINA_ACT_LLM' not in t:
            a = 'if (envGet("LLM_API_KEY")) {'
            if t.count(a) == 1:
                t = t.replace(a, 'if (envGet("LLM_API_KEY") && envGet("NINA_ACT_LLM") !== "off") {   /* =off → vetëm rregullat */')
                print('  ✓ çelësi NINA_ACT_LLM')
        if not check and t != t0:
            p.write_text(t, encoding='utf-8')
        bad = selftest(t)
        miss = [m for m in (MUST_IDX if f.endswith('index.ts') else MUST) if m not in t]
        dup = [m for m in ('function partyOf(', 'function vatOf(', 'function kindOf(', 'function statusOf(',
                           'function rateOf(') if t.count(m) != 1]
        print('%s · %d → %d bait · mungon: %s · dyfish: %s · strukturë: %s'
              % (f, len(t0), len(t), miss or 'asnjë', dup or 'asnjë', bad or 'në rregull'))
        if miss or dup or bad:
            rc = 1
    return rc


if __name__ == '__main__':
    sys.exit(main())
