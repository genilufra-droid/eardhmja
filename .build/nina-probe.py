#!/usr/bin/env python3
"""Prova LIVE e portës së zërit `nina-talk` (Edge Function, e deployuar si ngarkues artefakti).

Vrapet vetëm me `apikey`-un publik + JWT përdoruesi. Ç'do pohim mbaron me kodin HTTP dhe
me një copë të trupit të kthyer — pa supozime.

    python3 .build/nina-probe.py
"""
import json
import os
import ssl
import sys
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FN = '/functions/v1/nina-talk'
CTX = ssl.create_default_context()


def cfg():
    with open(os.path.join(ROOT, 'autopilot.supabase.json'), encoding='utf-8') as f:
        j = json.load(f)
    return j['url'], j['anonKey']


def pw():
    p = os.path.join(ROOT, '.build', '.secrets', 'demo_pw')
    return open(p, encoding='utf-8').read().strip() if os.path.exists(p) else 'Autopilot-2026!'


def call(url, key, path, body=None, tok=None, method=None, hdr=None):
    h = {'apikey': key, 'accept': 'application/json'}
    if body is not None:
        h['content-type'] = 'application/json'
    if tok:
        h['authorization'] = 'Bearer ' + tok
    h.update(hdr or {})
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url + path, data=data, headers=h, method=method or ('POST' if data else 'GET'))
    try:
        with urllib.request.urlopen(req, timeout=60, context=CTX) as r:
            t = r.read().decode('utf-8', 'replace')
            return r.status, (json.loads(t) if t.strip().startswith(('{', '[')) else t)
    except urllib.error.HTTPError as e:
        t = e.read().decode('utf-8', 'replace')
        try:
            return e.code, json.loads(t)
        except Exception:
            return e.code, t


def main():
    url, key = cfg()
    rows = []

    def rec(n, ok, det):
        rows.append((n, bool(ok), str(det)))
        print('%s  %-44s %s' % ('✓' if ok else '✗', n, str(det)[:132]))

    s, j = call(url, key, '/auth/v1/token?grant_type=password',
               {'email': 'arjan.lala@autopilot.al', 'password': pw()})
    tok = (j or {}).get('access_token') if isinstance(j, dict) else None
    rec('hyrje demo (pronari) → JWT', s == 200 and bool(tok), 'HTTP %s · %s kark token' % (s, len(tok or '')))
    if not tok:
        print('ndalohet: pa JWT'); return 1

    s, j = call(url, key, FN, None, None, method='GET')
    rec('GET pa autorzim → refuzohet', s in (401, 405), 'HTTP %s · %s' % (s, json.dumps(j)[:60] if isinstance(j, dict) else str(j)[:60]))
    s, j = call(url, key, FN, {'messages': [{'role': 'user', 'content': 'sa fatura kam sot'}]})
    rec('POST pa JWT → 401', s == 401, 'HTTP %s · %s' % (s, str(j)[:70]))
    s, j = call(url, key, FN, {'messages': []}, tok)
    rec('bosh → 400 me mesazh shqip', s == 400 and isinstance(j, dict) and 'bosh' in str(j.get('error', '')), 'HTTP %s · %s' % (s, str(j)[:70]))

    s, j = call(url, key, FN, {'messages': [{'role': 'user', 'content': 'sa fatura kam'}], 'company_id': ''}, tok)
    meta = (j or {}).get('meta') or {} if isinstance(j, dict) else {}
    okq = s == 200 and isinstance(j, dict) and j.get('ok') and j.get('say')
    rec('pyetje shifrash → 200 + përgjigje', okq, 'HTTP %s · via=%s · rows=%s · say=„%s"' % (
        s, meta.get('via'), meta.get('rows'), str((j or {}).get('say', ''))[:38] if isinstance(j, dict) else str(j)[:38]))
    rec('konfigurimi kthehet hapur (meta.via + fallback)', bool(meta.get('via')) and ('fallback' in meta),
        'via=%s · fallback=„%s"' % (meta.get('via'), str(meta.get('fallback') or '')[:70]))
    rec('emrat e çelësave të saktë në mesazh', ('LLM_API_URL' in str(meta.get('fallback') or '') and 'LLM_BASE_URL' not in str(meta.get('fallback') or '')) or bool(meta.get('model')),
        str(meta.get('fallback') or 'model i konfiguruar')[:80])

    s, j = call(url, key, FN, {'messages': [{'role': 'user', 'content': 'hap ditën e arkës'}]}, tok)
    a = (j or {}).get('action') if isinstance(j, dict) else None
    rec('urdhër zëri → plan veprimi (intent)', s == 200 and isinstance(a, dict) and a.get('intent') and a.get('route'),
        'HTTP %s · intent=%s · route=%s · needs=%s' % (s, isinstance(a, dict) and a.get('intent'), isinstance(a, dict) and a.get('route'), isinstance(a, dict) and a.get('needs')))

    s, j = call(url, key, FN, {'messages': [{'role': 'user', 'content': 'tvsh mujore'}]}, tok, hdr={'x-nina-exec': '1'})
    m2 = (j or {}).get('meta') or {} if isinstance(j, dict) else {}
    say2 = str((j or {}).get('say') or '') if isinstance(j, dict) else ''
    rec('x-nina-exec:1 → numrat nën RLS (meta.rows > 0)', s == 200 and isinstance(j, dict) and int(m2.get('rows') or 0) > 0,
        'HTTP %s · rows=%s · via=%s' % (s, m2.get('rows'), m2.get('via')))
    import re as _re
    rec('pa model: emrat+shumat rrëfehen (jo „Rreshta: N")', bool(_re.search(r'\d[\d ]{2,},?\d*|\d{3,}', say2)) and 'mbulohet pa' not in say2 and not say2.startswith('Rreshta:'),
        'say=„%s"' % say2[:120])

    big = [{'role': 'user', 'content': 'përshkruaj gjendjen ' + ('x' * 900)} for _ in range(4)]
    s, j = call(url, key, FN, {'messages': big}, tok)
    rec('bisedë 2 400+ kark → 413', s == 413 and isinstance(j, dict) and '2400' in str(j.get('error', '')), 'HTTP %s · %s' % (s, str(j)[:70]))

    s, j = call(url, key, FN, {'text': 'përshëndetje'}, tok)
    rec('fusha `text` (pa transkript) pritet', s == 200 and isinstance(j, dict) and (j.get('say') or j.get('answer')), 'HTTP %s · via=%s' % (s, isinstance(j, dict) and j.get('via')))

    for q, want in (('si shtoj ftesë për kontabilitetin', 'invite.new'), ('si e harrova fjalëkalimin', 'auth.reset'),
                    ('si bëhet regjistrimi i llogarisë', 'auth.signup'), ('si shikohet puna e arkës në kohë reale', 'sync.realtime'),
                    ('kush e ndryshoi faturën', 'security.audit'), ('hap arkën e sotme', 'cash.open')):
        s, j = call(url, key, FN, {'messages': [{'role': 'user', 'content': q}]}, tok)
        a = (j or {}).get('action') if isinstance(j, dict) else None
        okk = s == 200 and isinstance(a, dict) and a.get('intent') == want and (a.get('route') or a.get('needs'))
        rec('katalogu (me model ose pa) → ' + want, okk, 'HTTP %s · intent=%s · route=%s' % (s, isinstance(a, dict) and a.get('intent'), isinstance(a, dict) and a.get('route')))

    # cilësia e rrëfimit: emri i entitetit (jo data) dhe numra me format shqiptar
    for q, want in (('fitimi sipas aktiviteteve', 'Transport'), ('gjendja e stokut', 'Far')):
        s, j = call(url, key, FN, {'messages': [{'role': 'user', 'content': q}]}, tok)
        say3 = str((j or {}).get('say') or '') if isinstance(j, dict) else ''
        numra = bool(_re.search(r'\d{1,3}( \d{3})+(,\d+)?|\d+,\d{2}', say3))
        rec('rrëfim i lexueshëm → ' + q, s == 200 and want in say3 and numra,
            'say=„%s"' % say3[:126])

    # propozimi i pamjes (si te Diella): përgjigja me të dhëna e OFRON pamjen, s'e detyron
    s, j = call(url, key, FN, {'messages': [{'role': 'user', 'content': 'tvsh mujore'}]}, tok)
    a6 = (j or {}).get('action') if isinstance(j, dict) else None
    v6 = str(((j or {}).get('meta') or {}).get('via') or '') if isinstance(j, dict) else ''
    # ## 71e: rrjedha ndryshon me modelin e ndezur (via 'model+sql' / 'model+portë:*'),
    # prandaj matet premtimi i vërtetë: pamja OFROHET (route, auto:false) + numra në fjali.
    say6 = str((j or {}).get('say') or '') if isinstance(j, dict) else ''
    rec('rrëfim + PROPOZIM pamjeje (route=vat · auto:false)',
        s == 200 and isinstance(a6, dict) and a6.get('route') == 'vat' and a6.get('auto') is False
        and bool(_re.search(r'\d', say6)),
        'HTTP %s · action=%s · via=%s · say=„%s"' % (s, a6, v6[:26], say6[:66]))

    bad = [r for r in rows if not r[1]]
    print('\n' + '=' * 64)
    print('NINA-TALK LIVE · %d pohime · %d ✓ · %d ✗' % (len(rows), len(rows) - len(bad), len(bad)))
    print('=' * 64)
    for n, _, d in bad:
        print('  ✗ %s → %s' % (n, d))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
