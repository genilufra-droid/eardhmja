import pathlib
q = pathlib.Path('tests/proto-test.mjs'); lines = q.read_text(encoding='utf-8').split('\n')
hit = [i for i, l in enumerate(lines) if 'plane lokale: ' in l]
assert len(hit) == 1, hit
i = hit[0]
print('para:\n' + '\n'.join(repr(x) for x in lines[i-1:i+1]))
assert 's.match(' in lines[i-1], lines[i-1]
lines[i-1] = "  const n = (s.match(/why: '/g) || []).length;   /* një plan = një titull «pse» */"
q.write_text('\n'.join(lines), encoding='utf-8')
print('✓ kontrol 1 rishkruar në rreshtin %d' % i)
