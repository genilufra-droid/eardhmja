#!/usr/bin/env python3
"""Provë me dorë mbi `nina-act`: ç'thon porta për një draft `status:rejected`?
   python3 .build/patch/probe-reject.py [SHA-ne nuk e kërkon; përdor deploy-in aktual]"""
import json
import os
import time
import urllib.error
import urllib.request

ROOT = '/home/user'
CFG = json.load(open(os.path.join(ROOT, 'autopilot.supabase.json')))
URL, KEY = CFG['url'], CFG.get('anon_key') or CFG.get('anonKey')
PW = open(os.path.join(ROOT, '.build', '.secrets', 'demo_pw')).read().strip()
FN = URL + '/functions/v1/nina-act'


def call(url, body=None, tok='', method='POST'):
    h = {'apikey': KEY, 'content-type': 'application/json'}
    if tok:
        h['authorization'] = 'Bearer ' + tok
    req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(),
                                 headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            return r.status, json.loads(r.read().decode() or '{}')
    except urllib.error.HTTPError as e:
        raw = e.read().decode()[:400]
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, {'raw': raw}


st, t = call(URL + '/auth/v1/token?grant_type=password', {'email': 'arjan.lala@autopilot.al', 'password': PW})
tok = t['access_token']
st, co = call(URL + '/rest/v1/companies?select=id,name&limit=1', None, tok, 'GET')
cid = co[0]['id']
tag = 'PROBE-' + str(int(time.time()))[-6:]

st, p = call(FN, {'op': 'parse', 'company_id': cid, 'today': '2026-11-26',
                  'transcript': 'Regjistro faturën ' + tag + ' për Qendrën e Mobile, 1 000 lekë pa TVSH, datë 26 nëntor 2026.'}, tok)
d = dict(p['draft'])
d.update(status='rejected', corr_type='nk', note=tag + ' refuzuar')
print('parse →', json.dumps({k: d[k] for k in ('inv_num', 'date', 'total') if k in d}, ensure_ascii=False))
st, pr = call(FN, {'op': 'parse', 'company_id': cid, 'today': '2026-11-26', 'base': d,
                   'transcript': 'Refuso faturën ' + tag}, tok)
print('parse(refuzim) → status=%s · danger=%s · token=%s' % (
    json.dumps((pr.get('draft') or {}).get('status'), ensure_ascii=False), str(pr.get('danger'))[:70], str(pr.get('token'))[:12]))
dd = dict(pr.get('draft') or d)
B1 = {'op': 'execute', 'draft': dd, 'token': pr.get('token'), 'confirm': True, 'company_id': cid,
      'answer': 'po', 'doc_id': dd.get('id'), 'transcript': 'refuso ' + tag, 'via': 'lokal'}
st, j1 = call(FN, B1, tok)
print('execute(pa ack) → HTTP %d · %s' % (st, json.dumps(j1, ensure_ascii=False)[:300]))
B2 = dict(B1); B2['ack'] = True; B2['answer'] = 'po, një herë'
st, j2 = call(FN, B2, tok)
print('draft →', json.dumps(dd, ensure_ascii=False)[:240])
print('execute(me ack) → HTTP %d · %s' % (st, json.dumps(j2, ensure_ascii=False)[:300]))
