# Vendos .build/p4-hooks17.txt në fund të hokave të .build/p4.py (para kontrollit të log)
p = '/home/user/.build/p4.py'
hooks = open('/home/user/.build/p4-hooks17.txt', encoding='utf-8').read().rstrip('\n')
s = open(p, encoding='utf-8').read()
if '# ── 17. §11 ZËRI' in s:
    a = s.index('# ── 17. §11 ZËRI'); b = s.index("if any('FIND(' in x")
    s = s[:a] + s[b:]
    print('huket e vjetra u heqën')
a = s.index("if any('FIND(' in x")
s = s[:a] + hooks + '\n\n' + s[a:]
open(p, 'w', encoding='utf-8').write(s)
print('p4.py: §11 u instalua (%d rreshta)' % len(hooks.split('\n')))
