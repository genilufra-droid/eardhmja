import re

# a) feat.js: normalizues i dokumenteve
p = '/home/user/.build/feat.js'
s = open(p, encoding='utf-8').read()
add = """/* --- çdo dokument, nga çdo burim, ka operator/orë/qytet (për filtrat & raportet) --- */
const OPS0 = ['Arben D.', 'Elona K.', 'Gazmend P.', 'Suela M.', 'Fatjon R.'];
function docNorm(d) {
  const h = [...String(d.id || d.fic || '')].reduce((t, c) => t + c.charCodeAt(0), 0);
  if (!d.operator) d.operator = d.source === 'manual' ? 'ti (admin)' : OPS0[h % OPS0.length];
  if (!d.time) { d.time = String(8 + h % 9).padStart(2, '0') + ':' + String((h * 3) % 4 * 15).padStart(2, '0'); d.hour = +d.time.slice(0, 2) }
  if (d.city === undefined) d.city = '—';
  if (d.segment === undefined) d.segment = '—';
  if (d.expense_cat === undefined && d.kind === 'expense') d.expense_cat = 'Tjera';
  return d;
}

"""
assert 'const ADV0 = () =>' in s and 'function docNorm' not in s
s = s.replace('const ADV0 = () =>', add + 'const ADV0 = () =>', 1)
open(p, 'w', encoding='utf-8').write(s)
print('a) feat.js: docNorm shtuar')

# b) p3.py: SWEEP → docNorm, load → docNorm + 3 vendkrijime
p3 = '/home/user/.build/p3.py'
t = open(p3, encoding='utf-8').read()
i0 = t.index('SWEEP = """')
i1 = t.index("_i = find('docs.sort")
t = t[:i0] + 'SWEEP = "  for (const d of docs) docNorm(d);   // importet me valutë u shtuan pas ciklit kryesor → të njëjtat fusha, pa konsumuar seed-in"\n' + t[i1:]
j0 = t.index("_j = find('if(d.paid===undefined){')")
j1 = t.index('# ── 6. motorit i raporteve')
mid = [
    "_j = find('if(d.paid===undefined){')",
    "if _j >= 0:",
    '    L[_j] = "    docNorm(d);\\n" + txt(_j)',
    "else:",
    "    log.append('LOAD docNorm: spiranca nuk u gjet')",
    "",
    "# dokumentet e reja nga OCR / CIS / hyrje manuale kalojnë nga i njëjti normalizues",
    "rep_in('S.docs.unshift(d);audit(', 'S.docs.unshift(d);audit(', 'S.docs.unshift(docNorm(d));audit(')",
    "rep_in('S.docs.unshift(d);added.push(d);', 'S.docs.unshift(d);added.push(d);', 'docNorm(d);S.docs.unshift(d);added.push(d);')",
    'rep_in("else{S.docs.unshift(Object.assign({id:\'d\'+Date.now()},base))",',
    '       "S.docs.unshift(Object.assign({id:\'d\'+Date.now()},base));",',
    '       "S.docs.unshift(docNorm(Object.assign({id:\'d\'+Date.now()},base)));")',
    "",
    "",
]
t = t[:j0] + '\n'.join(mid) + '\n' + t[j1:]
open(p3, 'w', encoding='utf-8').write(t)
print('b) p3.py: docNorm hook-e')

# c) testi: rasti i dytë i gjitëses
pt = '/home/user/tests/proto-test.mjs'
h = open(pt, encoding='utf-8').read()
h = h.replace("['pa faturë', 'Pamje']", "['Përjashtime', 'Pamje']")
open(pt, 'w', encoding='utf-8').write(h)
print('c) harness: rasti i ripunuar')
