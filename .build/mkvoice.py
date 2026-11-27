# Përbën .build/feat4.js = bazë + §11 (zëri + nyjet te faturat)
import re
B = '/home/user/.build/'
base = open(B + 'feat4.base.js', encoding='utf-8').read().rstrip('\n')
v = open(B + 'voice.js', encoding='utf-8').read().rstrip('\n')
assert '</scr' + 'ipt' not in v.lower(), 'voice.js përmban mbylljen e script'
assert "'" not in re.sub(r'\'', '', '')  # no-op
open(B + 'feat4.js', 'w', encoding='utf-8').write(base + '\n' + v + '\n')
print('feat4.js:', len((base + v).split('\n')), 'rreshta')
