import pathlib
# --- 1) index.html: teksti i ruajtur për zë = i njëjti format (lekë) si te rruga e vjetër
p = pathlib.Path('index.html'); s = p.read_text(encoding='utf-8'); n0 = len(s)
def rep(txt, old, new, label, cnt=1):
    assert txt.count(old) == cnt, label + ' (' + str(txt.count(old)) + ')'
    return txt.replace(old, new, cnt), label
s, a = rep(s, "    const sayTxt = cmd ? ninaCmdSay(cmd).replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim() : sayFor(q);",
"    const sayTxt = (typeof moneyize === 'function')\n      ? moneyize(cmd ? ninaCmdSay(cmd) : sayFor(q))\n      : (cmd ? ninaCmdSay(cmd).replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim() : sayFor(q));", 'sayTxt')
s, b = rep(s, "S.chat[key].push({r:'u',t:q});S.chat[key].push({r:'a',t:answerEx(q),s:sayFor(q)});",
"S.chat[key].push({r:'u',t:q,l:NINA.lang});S.chat[key].push({r:'a',t:answerEx(q),s:(typeof moneyize==='function'?moneyize(sayFor(q)):sayFor(q))});", 'ask legacy', 0) if False else (s, 'ask legacy (nuk ka)')
p.write_text(s, encoding='utf-8')
print('✓ index.html: %s · %d → %d' % (a, n0, len(s)))
# --- 2) tests: planet lexohen nga planRows() (SQL me backtick të futura brenda)
q = pathlib.Path('tests/proto-test.mjs'); t = q.read_text(encoding='utf-8'); cnt = []
i = t.index("function planRows"); j = t.index("function planCapabilities")
o = "  const plans = [...s.matchAll(/`(select[\\s\\S]*?)`/g)].map(m => m[1].replace(/\\$\\{[^}]*\\}/g, ' and 1 = 1'));"
n = "  const pr = s.slice(s.indexOf('function planRows'), s.indexOf('function planCapabilities'));\n  const plans = [...pr.matchAll(/`(select[\\s\\S]*?)`,\\n\\s*why:/g)].map(m => m[1].replace(/\\$\\{[^}]*\\}/g, ' and 1 = 1'));"
if t.count(o) == 1:
    t = t.replace(o, n, 1); cnt.append('plane nga planRows (anonim)')
else:
    import re
    pat = re.compile(r"  const plans = \[\.\.\.(?:pr\.)?matchAll\([^\n]*\]\n?")
    t2, c2 = pat.subn("  const pr = s.slice(s.indexOf('function planRows'), s.indexOf('function planCapabilities'));\n  const plans = [...pr.matchAll(/`(select[\\s\\S]*?)`,\\n\\s*why:/g)].map(m => m[1].replace(/\\$\\{[^}]*\\}/g, ' and 1 = 1'));\n", t)
    if c2 == 1: t = t2; cnt.append('plane nga planRows (regex)')
    else: cnt.append('KONTROL 2: ' + str(c2))
c1 = t.count(r"const n = (s.match(/one\(\//g) || []).length;")
if c1:
    t = t.replace(r"const n = (s.match(/one\(\//g) || []).length;", "const n = (s.match(/why: '/g) || []).length;   /* një plan = një titull «pse» */", 1); cnt.append('kontrol 1')
else: cnt.append('kontrol 1: tashmë ' + str(t.count("why: '/g")))
q.write_text(t, encoding='utf-8')
print('✓ tests: %s' % ', '.join(cnt))
