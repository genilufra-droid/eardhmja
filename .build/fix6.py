import re

# 1) feat.js: _n = numri i filtrave aktivë, ripërllogaritet në advGet; setter-at e thërrasin
p = '/home/user/.build/feat.js'
s = open(p, encoding='utf-8').read()
E = [
    ("""function advGet(v) {
  if (!S.adv) S.adv = { docs: ADV0(), rep: ADV0() };
  if (!S.adv[v]) S.adv[v] = ADV0();
  if (!S.advOpen) S.advOpen = { docs: false, rep: false };
  return S.adv[v];
}
function advN(v) { const a = advGet(v); return ADVKEYS.filter(k => k !== 'min' && a[k] !== '' && a[k] !== 'all').length; }""",
     """function advGet(v) {
  if (!S.adv) S.adv = { docs: ADV0(), rep: ADV0() };
  if (!S.adv[v]) S.adv[v] = ADV0();
  if (!S.advOpen) S.advOpen = { docs: false, rep: false };
  const a = S.adv[v];
  a._n = ADVKEYS.filter(k => k !== 'min' && a[k] !== '' && a[k] !== 'all').length;   // 0 = pa filtrë shtesë → pa punë për motorin
  return a;
}
function advN(v) { return advGet(v)._n; }"""),
    ("""function advSet(v, k, val) { advGet(v)[k] = val; S.advOpen[v] = true; save(); render(); }""",
     """function advSet(v, k, val) { advGet(v)[k] = val; advGet(v); S.advOpen[v] = true; save(); render(); }"""),
    ("""function advClear(v) { S.adv = S.adv || { docs: ADV0(), rep: ADV0() }; S.adv[v] = ADV0(); save(); render(); }""",
     """function advClear(v) { S.adv = S.adv || { docs: ADV0(), rep: ADV0() }; S.adv[v] = ADV0(); advGet(v); save(); render(); }"""),
    ("""  S.adv = S.adv || { docs: ADV0(), rep: ADV0() }; S.adv[v] = b; S.advOpen[v] = true; save(); render();""",
     """  S.adv = S.adv || { docs: ADV0(), rep: ADV0() }; S.adv[v] = b; advGet(v); S.advOpen[v] = true; save(); render();"""),
]
bad = []
for a, b in E:
    if a not in s:
        bad.append(a[:60])
    else:
        s = s.replace(a, b, 1)
open(p, 'w', encoding='utf-8').write(s)
print('feat.js MISS:', bad if bad else 'asnjë')

# 2) p3.py: guard për _n tek rztRowsFor & rptSql
p3 = '/home/user/.build/p3.py'
t = open(p3, encoding='utf-8').read()
E2 = [
    ("if(S.adv&&S.adv.rep)rows=rows.filter(r=>advPass(r,S.adv.rep));",
     "{const A=S.adv&&S.adv.rep;if(A&&A._n)rows=rows.filter(r=>advPass(r,A));}"),
    ("...advSql('rep')];",
     "...(S.adv&&S.adv.rep&&S.adv.rep._n?advSql('rep'):[])];"),
]
b2 = []
for a, b in E2:
    if a not in t:
        b2.append(a[:50])
    else:
        t = t.replace(a, b, 1)
open(p3, 'w', encoding='utf-8').write(t)
print('p3.py MISS:', b2 if b2 else 'asnjë')
