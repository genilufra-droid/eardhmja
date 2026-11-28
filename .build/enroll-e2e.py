#!/usr/bin/env python3
"""Prova e end-to-end e raundit 2: regjistrim → onboarding → ftesë → shkrim dokumenti.

Vrapet NË RREZET me endpointet publike (asnjë hyrje në dashboard, asnjë sekret shërbyesi):
  POST /auth/v1/signup       → krijon llogarinë (vetë-shërbim)
  POST /rest/v1/rpc/…        → enroll_org · accept_invite · put_document · outbox_*
  POST/GET /rest/v1/<table>  → ftesa (insert) + provat e RLS (të huajt s’lexojnë)

Çfarë mat: 16 pohime — ç'do njëra me kodin HTTP dhe me vlerën e kthyer. Dalja lexohet
nga njeriu që rishikon punën; asgjë nuk supozohet e suksesshme pa u parë përgjigja.

Përdorimi:  python3 .build/enroll-e2e.py [--keep]      (--keep: lë dokumentet e testit)
"""
import json
import os
import ssl
import sys
import time
import urllib.error
import urllib.request

ROOT = '/home/user'
CTX = ssl.create_default_context()


def cfg():
    with open(os.path.join(ROOT, 'autopilot.supabase.json'), encoding='utf-8') as f:
        j = json.load(f)
    return j['url'], j['anonKey']


def pw():
    p = os.path.join(ROOT, '.build', '.secrets', 'demo_pw')
    return open(p, encoding='utf-8').read().strip() if os.path.exists(p) else 'Autopilot-2026!'


def call(url, key, path, body=None, tok=None, method=None, raw=False):
    h = {'apikey': key, 'content-type': 'application/json', 'accept': 'application/json'}
    if tok:
        h['authorization'] = 'Bearer ' + tok
    if body is not None and method is None:
        method = 'POST'
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url + path, data=data, headers=h, method=method or 'GET')
    try:
        with urllib.request.urlopen(req, timeout=45, context=CTX) as r:
            t = r.read().decode('utf-8', 'replace')
            return r.status, (t if raw else (json.loads(t) if t.strip() else None))
    except urllib.error.HTTPError as e:
        t = e.read().decode('utf-8', 'replace')
        try:
            return e.code, json.loads(t)
        except Exception:
            return e.code, t


def main():
    url, key = cfg()
    secret = pw()
    ts = int(time.time())
    nA, nB, nC = ('r2-a-%d@autopilot.al' % ts, 'r2-b-%d@autopilot.al' % ts, 'r2-c-%d@autopilot.al' % ts)
    nipt = 'L%d R' % (ts % 100000000)
    nipt = nipt.replace(' ', '')
    org = 'TESTO R2-%d SH.P.K.' % (ts % 10000)
    inv = 'TEST-R2-%d' % (ts % 10000)
    rows, tokA, tokB, cleanup_inv = [], None, None, None

    def rec(n, ok, det):
        rows.append((n, '✓' if ok else '✗', str(det)[:150]))
        print('%s  %-46s %s' % ('✓' if ok else '✗', n, str(det)[:150]))
        return ok

    # 1) dy përdorues të rinj, vetëm me signUp
    sA, jA = call(url, key, '/auth/v1/signup', {'email': nA, 'password': secret})
    tokA = (jA or {}).get('access_token') if isinstance(jA, dict) else None
    rec('signup përdoruesi A', sA == 200 and bool(tokA), 'HTTP %s · id %s · session=%s' % (sA, (jA or {}).get('id', '')[:8] if isinstance(jA, dict) else '—', bool(tokA)))
    sB, jB = call(url, key, '/auth/v1/signup', {'email': nB, 'password': secret})
    tokB = (jB or {}).get('access_token') if isinstance(jB, dict) else None
    rec('signup përdoruesi B', sB == 200 and bool(tokB), 'HTTP %s' % sB)
    if not tokA or not tokB:
        print('ndalohet: pa sesione'); return 1

    # 2) gjendja para onboarding-ut
    s, j = call(url, key, '/rest/v1/rpc/enroll_status', {}, tokA)
    rec('enroll_status para regjistrimit', s == 200 and j and not j.get('has_org'), 'has_org=%s · memberships=%s' % (j.get('has_org'), len(j.get('memberships') or [])))

    # 3) NIPT i pavlefshëm → refuzohet
    s, j = call(url, key, '/rest/v1/rpc/enroll_org', {'p_company': 'X', 'p_nipt': 'AB-12'}, tokA)
    msg = (j or {}).get('message', '') if isinstance(j, dict) else str(j)
    rec('NIPT i pavlefshëm refuzohet', s >= 400 and ('NIPT' in msg or 'kompanisë' in msg), 'HTTP %s · %s' % (s, msg[:70]))

    # 4) onboarding real
    s, j = call(url, key, '/rest/v1/rpc/enroll_org', {'p_company': org, 'p_nipt': nipt, 'p_activity': 'Tregti me shumicë', 'p_municipality': 'Durrës', 'p_email': nA, 'p_display': 'Testi R2'}, tokA)
    okA = s == 200 and isinstance(j, dict) and j.get('ok')
    cid = j.get('company_id') if okA else None
    rec('enroll_org krijon kompaninë', okA, 'HTTP %s · company_id=%s' % (s, str(cid)[:8]))
    if not okA:
        print(json.dumps(j)[:400]); return 1

    # 5) një organizatë për përdorues
    s, j = call(url, key, '/rest/v1/rpc/enroll_org', {'p_company': org + ' B', 'p_nipt': 'L11111111R'}, tokA)
    msg2 = (j or {}).get('message', '') if isinstance(j, dict) else str(j)
    rec('dytë kompani e të njëjtit user ndalohet', s >= 400 and 'anëtar' in msg2, 'HTTP %s · %s' % (s, msg2[:70]))

    # 6) gjendja pas regjistrimit
    s, j = call(url, key, '/rest/v1/rpc/enroll_status', {}, tokA)
    mem = (j or {}).get('memberships') or []
    rec('enroll_status pas regjistrimit', j and j.get('has_org') and mem and mem[0].get('role') == 'owner' and mem[0].get('state') == 'pending',
        '%s · role=%s · state=%s' % (len(mem), mem and mem[0].get('role'), mem and mem[0].get('state')))

    # 7) ftesa: insert nga pronari (nën RLS, pa kyç shërbyesi)
    al = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'
    def b32(n, w=4):
        out = ''
        for _ in range(w):
            n, r = divmod(n, len(al)); out = al[r] + out
        return out
    code = 'AP-' + b32(ts % 531441) + '-' + b32((ts // 531441) % 531441)
    s, j = call(url, key, '/rest/v1/org_invites', {'code': code, 'company_id': cid, 'role': 'accountant', 'note': 'prova r2', 'max_uses': 5}, tokA)
    rec('pronari krijon ftesë (insert)', s in (201, 200), 'HTTP %s · %s' % (s, code))
    # ftesa pa leje (përdorues B, jo-anëtar) → 403
    s2, j2 = call(url, key, '/rest/v1/org_invites', {'code': code + '2', 'company_id': cid, 'role': 'accountant'}, tokB)
    rec('jo-anëtari s’shkruan ftesë', s2 in (401, 403, 400) or (isinstance(j2, dict) and j2.get('code') in ('42501', '42501')), 'HTTP %s · %s' % (s2, str(j2)[:60]))

    # 8) B bashkohet me kod
    s, j = call(url, key, '/rest/v1/rpc/accept_invite', {'p_code': code}, tokB)
    okj = s == 200 and isinstance(j, dict) and j.get('ok') and j.get('role') == 'accountant'
    rec('accept_invite jep anëtaresinë', okj, 'HTTP %s · role=%s' % (s, isinstance(j, dict) and j.get('role')))
    # konsumohet një herë për përdorues: përsëritja → 'already'
    s, j = call(url, key, '/rest/v1/rpc/accept_invite', {'p_code': code}, tokB)
    rec('accept_invite është idempotent', s == 200 and isinstance(j, dict) and j.get('already'), 'already=%s' % (isinstance(j, dict) and j.get('already')))
    # Kodi rrit `uses`
    s, j = call(url, key, '/rest/v1/org_invites?select=code,role,uses,max_uses&code=eq.' + code, None, tokA)
    uses = (j or [{}])[0].get('uses') if isinstance(j, list) and j else None
    rec('uses u rrit te ftesa', uses == 1, 'uses=%s' % uses)

    # 9) put_document: krijim dokumenti + artikuj + audit
    doc = {'company_id': cid, 'inv_num': inv, 'date': time.strftime('%Y-%m-%d'), 'kind': 'sale', 'source': 'manual',
           'status': 'review', 'counterparty_name': 'Klient Prova R2', 'counterparty_nipt': 'L12345678R',
           'total_wo_vat': 1175.5, 'vat': 246.86, 'total': 1422.36, 'currency_code': 'ALL', 'type_of_inv': 'NONCASH',
           'note': 'krijuar nga prova e raundit 2', 'items': [{'name': 'Artikull A', 'qty': 2.5, 'unit_price': 470.2, 'line_total': 1175.5}]}
    s, j = call(url, key, '/rest/v1/rpc/put_document', {'p_doc': doc}, tokA)
    did = isinstance(j, dict) and j.get('id')
    rec('put_document krijon dokument', s == 200 and isinstance(j, dict) and j.get('ok') and did, 'HTTP %s · id=%s · items=%s · total=%s' % (s, str(did)[:8], isinstance(j, dict) and j.get('items'), isinstance(j, dict) and j.get('total')))
    if not did:
        print(json.dumps(j)[:400])
    else:
        s2, i2 = call(url, key, '/rest/v1/document_items?select=name,qty,line_total&document_id=eq.' + did, None, tokA)
        rec('artikujt u shkruan (document_items)', s2 == 200 and isinstance(i2, list) and len(i2) == 1 and abs(i2[0]['line_total'] - 1175.5) < 0.01, 'HTTP %s · %s rreshta' % (s2, len(i2) if isinstance(i2, list) else '—'))
        s3, a3 = call(url, key, "/rest/v1/audit_log?select=action,at&company_id=eq.%s&action=eq.doc.put&limit=1" % cid, None, tokA)
        rec('doc.put shkon në audit_log', s3 == 200 and isinstance(a3, list) and len(a3) == 1, 'HTTP %s · %s' % (s3, json.dumps(a3)[:70]))
        # konflikti: p_if_updated_at i vjetër
        s4, j4 = call(url, key, '/rest/v1/rpc/put_document', {'p_doc': dict(doc, id=did, note='redaktim i vonshëm'), 'p_if_updated_at': '2020-01-01T00:00:00+00:00'}, tokA)
        rec('konflikti ndalohet (optimistik)', s4 == 200 and isinstance(j4, dict) and j4.get('conflict') and not j4.get('ok'), 'ok=%s conflict=%s' % (isinstance(j4, dict) and j4.get('ok'), isinstance(j4, dict) and j4.get('conflict')))
        # aritmetika: total i gabuar → rregullohet
        s5, j5 = call(url, key, '/rest/v1/rpc/put_document', {'p_doc': dict(doc, id=did, total=999999.0)}, tokA)
        rec('aritmetika e TVSH-së detyrohet', s5 == 200 and isinstance(j5, dict) and j5.get('sum_fixed') and abs(float(j5.get('total') or 0) - 1422.36) < 0.01, 'HTTP %s · sum_fixed=%s · total=%s' % (s5, isinstance(j5, dict) and j5.get('sum_fixed'), isinstance(j5, dict) and j5.get('total')))
        # pastrimi shtyhet për në fund: kontrollet e izolimit RLS duhet të shohin
        # dokumentin ekzistues (përndryshe «s’lexon asnjë dokument» do ishte vakuum).
        cleanup_inv = None if '--keep' in sys.argv else inv

    # 10) RLS: B sheh vetëm kompanitë e veta
    s, j = call(url, key, '/rest/v1/companies?select=id,name', None, tokB)
    ids = [r['id'] for r in (j or [])] if isinstance(j, list) else []
    rec('B lexon vetëm kompaninë e ftesës', s == 200 and ids == [cid], 'HTTP %s · %s rreshta (%s)' % (s, len(ids), ','.join(i[:4] for i in ids)))
    s, j = call(url, key, '/rest/v1/documents?select=id,company_id&limit=500', None, tokB)
    seenB = j if isinstance(j, list) else []
    own = [r for r in seenB if r.get('company_id') == cid]
    alien = [r for r in seenB if r.get('company_id') != cid]
    s2, j2 = call(url, key, '/rest/v1/documents?select=id,company_id&limit=500', None, tokA)
    seenA = j2 if isinstance(j2, list) else []
    rec('B sheh vetëm dokumentet e kompanisë së vet (ku u bashkua)', not alien and len(own) >= 1, 'HTTP %s · %s e veta · %s të huaja' % (s, len(own), len(alien)))
    # jo-vakuum: e njëjta pyetje nga A (anëtar) duhet të sjellë më shumë se sa nga C (jo-anëtar)
    sC, jC = call(url, key, '/auth/v1/signup', {'email': nC, 'password': secret})
    tokC = (jC or {}).get('access_token') if isinstance(jC, dict) else None
    s3, j3 = call(url, key, '/rest/v1/documents?select=id&limit=500', None, tokC)
    seenC = j3 if isinstance(j3, list) else []
    rec('përdorues i ri pa ftesë s’lexon asnjë dokument', bool(tokC) and s3 == 200 and len(seenC) == 0 and len(seenA) >= 1,
        'C sheh %s · A sheh %s (e njëjta pyetje)' % (len(seenC), len(seenA)))
    s, j = call(url, key, '/rest/v1/enroll_log?select=*', None, tokB)
    rec('enroll_log s’lexohet nga përdoruesi', s in (401, 403) or (isinstance(j, list) and len(j) == 0), 'HTTP %s · %s' % (s, str(j)[:60]))

    # 11) outbox-i i demo-s (rruga e vet e testueshme e rikthimit pa SMTP)
    s, j = call(url, key, '/rest/v1/rpc/outbox_put', {'p_email': nA, 'p_kind': 'recovery', 'p_code': '123456', 'p_payload': {}}, tokA)
    m = (j or {}).get('message', '') if isinstance(j, dict) else str(j)
    rec('outbox_put pa regjistrim në demo_inbox refuzohet', s >= 400 and 'demonstrimit' in m, 'HTTP %s · %s' % (s, m[:60]))
    s, j = call(url, key, '/rest/v1/demo_inbox', {'email': nA, 'added_by': (jA or {}).get('id'), 'note': 'prova r2'}, tokA)
    rec('përdoruesi regjistron emailin e vet te demo_inbox', s in (200, 201), 'HTTP %s' % s)
    s, j = call(url, key, '/rest/v1/rpc/outbox_put', {'p_email': nA, 'p_kind': 'recovery', 'p_code': '481920', 'p_payload': {'via': 'prova'}}, tokA)
    rec('outbox_put pranon kodin', s == 200 and isinstance(j, dict) and j.get('ok'), 'HTTP %s · %s' % (s, str(j)[:60]))
    s, j = call(url, key, '/rest/v1/rpc/outbox_take', {'p_email': nA, 'p_kind': 'recovery'}, tokA)
    took = isinstance(j, dict) and j.get('ok') and j.get('code') == '481920'
    rec('outbox_take sjell kodin një herë', took, 'HTTP %s · code=%s' % (s, isinstance(j, dict) and j.get('code')))
    s, j = call(url, key, '/rest/v1/rpc/outbox_take', {'p_email': nA, 'p_kind': 'recovery'}, tokA)
    rec('outbox_take i dytë s’gjen kod (taken_at)', s == 200 and isinstance(j, dict) and not j.get('ok'), 'ok=%s why=%s' % (isinstance(j, dict) and j.get('ok'), isinstance(j, dict) and j.get('why')))
    s, j = call(url, key, '/rest/v1/rpc/outbox_put', {'p_email': nA, 'p_kind': 'recovery', 'p_code': '777111', 'p_payload': {}}, tokA)
    s, j = call(url, key, '/rest/v1/rpc/outbox_consume', {'p_email': nA, 'p_code': '777111'}, tokA)
    okc = s == 200 and isinstance(j, dict) and j.get('ok')
    rec('outbox_consume harxhon kodin', okc, 'HTTP %s · ok=%s' % (s, isinstance(j, dict) and j.get('ok')))
    s, j = call(url, key, '/rest/v1/rpc/outbox_consume', {'p_email': nA, 'p_code': '777111'}, tokA)
    rec('kodi i harxhuar s’pranohet sërish', s == 200 and isinstance(j, dict) and not j.get('ok'), 'ok=%s' % (isinstance(j, dict) and j.get('ok')))

    # 12) pa sesion → asnjë nga këto nuk punon
    s, j = call(url, key, '/rest/v1/rpc/enroll_org', {'p_company': 'Pa sesion SH.P.K.', 'p_nipt': 'L12345678R'}, None)
    rec('pa JWT → rruga e regjistrimit ndalohet', s in (400, 401, 403, 406) or (isinstance(j, dict) and 'auth.uid' in str(j) + str(j).lower()) or s >= 400, 'HTTP %s' % s)
    s, j = call(url, key, '/rest/v1/rpc/put_document', {'p_doc': doc}, None)
    rec('pa JWT → put_document ndalohet', s >= 400, 'HTTP %s' % s)

    if cleanup_inv:
        n0 = len(call(url, key, '/rest/v1/documents?inv_num=eq.' + cleanup_inv, None, tokA)[1] or [])
        call(url, key, '/rest/v1/documents?inv_num=eq.' + cleanup_inv, None, tokA, method='DELETE')
        n1 = len(call(url, key, '/rest/v1/documents?inv_num=eq.' + cleanup_inv, None, tokA)[1] or [])
        rec('pastrimi: dokumenti i testit fshihet nga vetë përdoruesi', n0 == 1 and n1 == 0, '%s → %s rreshta' % (n0, n1))

    bad = [r for r in rows if r[1] == '✗']
    print('\n' + '=' * 66)
    print('PROVA E RAUNDIT 2 · %d pohime · %d ✓ · %d ✗' % (len(rows), len(rows) - len(bad), len(bad)))
    print('përdorues: %s · %s · kompani %s · NIPT %s' % (nA, nB, str(cid)[:8], nipt))
    print('=' * 66)
    for n, _, d in bad:
        print('  ✗ %s → %s' % (n, d))
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
