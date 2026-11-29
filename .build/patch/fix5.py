import pathlib
q = pathlib.Path('tests/proto-test.mjs'); lines = q.read_text(encoding='utf-8').split('\n')
i = [k for k, l in enumerate(lines) if 'const plans = [...' in l]
assert len(i) == 1, i
i = i[0]
assert 'planRows' in lines[i - 1], lines[i - 1]
lines[i - 1] = "  const pr = s.slice(s.indexOf('function planRows'), s.indexOf('function planCapabilities')).replace(/\\$\\{companyId \\? `[^`]*` : ''\\}/g, ' and 1 = 1');   /* njëri burim, pa backtick të futura */"
lines[i] = "  const plans = [...pr.matchAll(/`(select[\\s\\S]*?)`/g)].map(m => m[1].replace(/\\$\\{[^}]*\\}/g, ' and 1 = 1'));"
q.write_text('\n'.join(lines), encoding='utf-8')
print('✓ plane të pastra nga planRows() (rreshtat %d-%d)' % (i, i + 1))
