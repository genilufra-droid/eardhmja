# -*- coding: utf-8 -*-
"""Dyera e re e `assistant-sql` (## 71): pranon `sql` të gatshëm — por nën të
njëjtin rrip sigurie. Provën e bën te funksioni i DEPLOYUAR, me JWT-në e
përdoruesit të vërtetë (RLS zbatohet aty).

    python3 .build/patch/sqlgate71.py
"""
import json
import pathlib
import urllib.error
import urllib.request

cfg = json.load(open('autopilot.supabase.json', encoding='utf-8'))
URL, ANON = cfg['url'], cfg['anonKey']
login = urllib.request.Request(
    URL + '/auth/v1/token?grant_type=password',
    data=json.dumps({'email': 'arjan.lala@autopilot.al',
                     'password': pathlib.Path('.build/.secrets/demo_pw').read_text().strip()}).encode(),
    headers={'apikey': ANON, 'content-type': 'application/json'})
TOK = json.loads(urllib.request.urlopen(login, timeout=30).read().decode())['access_token']

CASES = [
    # (trupi, kodi i pritur, nënçika që pritet në trupin e përgjigjes, ç'do të thotë)
    ({'sql': 'SELECT 1 AS one'}, 200, 'model:sql-i-gati',
     'SELECT i gatshëm pranohet (dhe tregohet nga `via`)'),
    ({'sql': 'DELETE FROM documents'}, 400, 'Vetem SELECT',
     'shkrimi refuzohet — jo nga mirësjellja, nga `validate()`'),
    ({'sql': 'SELECT password FROM users'}, 400, 'Jashte listes',
     'tabelë jashtë listës → refuz (pg_shadow/users s\'hapen)'),
    ({'sql': 'SELECT 1; SELECT 2'}, 400, 'Nje pohim ne here',
     'dy pohime në një → refuz'),
    ({'sql': 'SELECT * FROM documents'}, 400, 'SELECT * pa LIMIT',
     'derdhje e të gjithë shtyllave pa LIMIT → refuz'),
    ({}, 400, 'Pyetja mungon',
     'pa `question` dhe pa `sql` → e njëjta 400 si dje (kontrata s\'u thyen)'),
    ({'question': 'sa e kemi kasajen sot?'}, 200, None,
     'dyera e vjetër (pyetje) punon si para ndryshimit'),
]

fails = []
for body, want, needle, label in CASES:
    req = urllib.request.Request(URL + '/functions/v1/assistant-sql',
                                 data=json.dumps(body).encode(),
                                 headers={'apikey': ANON, 'authorization': 'Bearer ' + TOK,
                                          'content-type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            code, txt = r.status, r.read().decode('utf8', 'replace')
    except urllib.error.HTTPError as e:
        code, txt = e.code, e.read().decode('utf8', 'replace')
    ok = code == want and (needle is None or needle in txt)
    print(('  ✓ ' if ok else '  ✗ ') + '%-46s → %s %s' % (label, code, '' if ok else ('PRITEJ %s «%s» · %s' % (want, needle, txt[:110]))))
    if not ok:
        fails.append(label)

print('\nDYERA E RE: ' + str(len(fails)) + ' dështim(e)' + ('' if not fails else ' → ' + '; '.join(fails)))
raise SystemExit(1 if fails else 0)
