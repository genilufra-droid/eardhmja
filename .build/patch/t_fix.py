import pathlib, re
q = pathlib.Path('tests/proto-test.mjs'); t = q.read_text(encoding='utf-8')
pat = re.compile(r"  const n = \(s\.match\(/one\\\(/g\) \|\| \[\]\)\.length;\n  if \(n < 7\) throw new Error\('plane lokale: ' \+ n\);")
new = "  const n = (s.match(/why: '/g) || []).length;   /* një plan = një titull «pse» */\n  if (n < 7) throw new Error('plane lokale: ' + n);"
t2, cnt = pat.subn(new, t)
assert cnt == 1, cnt
q.write_text(t2, encoding='utf-8')
print('✓ kontrol 1: %z' % cnt if False else '✓ kontrol 1: %d zëvendësim' % cnt)
