import pathlib
q = pathlib.Path('tests/proto-test.mjs'); lines = q.read_text(encoding='utf-8').split('\n')
hits = [i for i, l in enumerate(lines) if 'matchAll(/`(select' in l]
assert len(hits) == 1, hits
i = hits[0]
lines[i] = "  const pr = s.slice(s.indexOf('function planRows'), s.indexOf('function planCapabilities'));   /* planet: njëri burim */\n  const plans = [...pr.matchAll(/`(select[\\s\\S]*?)`/g)].map(m => m[1].replace(/\\$\\{[^}]*\\}/g, ' and 1 = 1'));"
q.write_text('\n'.join(lines), encoding='utf-8')
print('✓ ekstraktimi i planeve kufizohet te planRows() (rreshti %d)' % (i + 1))
