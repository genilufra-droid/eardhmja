import pathlib
p = pathlib.Path('supabase/functions/nina-talk/index.ts'); s = p.read_text(encoding='utf-8'); log = []
def rep(old, new, label):
    global s
    assert s.count(old) == 1, label + ' (' + str(s.count(old)) + ')'
    s = s.replace(old, new, 1); log.append(label)
rep("id: 'report.debt', a: ['mbetje', 'hulur', 'mangesa', 'detyrim', 'vonesa', 'pagu', 'paguar', 'pagat', 'detytim']",
    "id: 'report.debt', a: ['mbetje', 'hulur', 'mangesa', 'detyrim', 'me vones', 'kan vones', 'eshte vones', 'pagu', 'paguar', 'pagat', 'detytim']",
    'report.debt: «vonesa» → fraza «me vonesë» (që «të dhënat me vonesë» të mos hajë)')
rep("id: 'cash.close', a: ['mbyll ark', 'mbyll xeh', 'ark', 'xeha'], b: ['mbyll', 'numeron', 'sa kemi mbetur', 'diferenc'],",
    "id: 'cash.close', a: ['mbyll ark', 'mbyll xeh', 'ark', 'xeha'], b: ['mbyll', 'numeron', 'mbrame', 'sa ka mbet', 'diferenc', 'sa para'],",
    'cash.close: b +mbrame/sa para')
rep("id: 'cash.open', a: ['hap ark', 'ark', 'xeha', 'dita e ark', 'kasen'], b: ['hap', 'nis', 'cel'],",
    "id: 'cash.open', a: ['hap ark', 'hap xeh', 'hap kas', 'kasen hap'], b: ['hap', 'nis', 'cel'],",
    'cash.open: a vetëm fraza hapjeje (pa «ark» të vetmuar)')
p.write_text(s, encoding='utf-8'); print('✓ %s' % ', '.join(log))
q = pathlib.Path('supabase/functions/assistant-sql/index.ts'); t = q.read_text(encoding='utf-8')
o = "      k: ['kasa', 'ark', 'xeha', 'xeh', 'mbyllje ark', 'para ne dorezime', 'dita e ark'],"
n = "      k: ['kasa', 'ark', 'xeha', 'xeh', 'mbyllje ark', 'para ne dorezime', 'dita e ark', 'sa para ka', 'sa ka ne ark', 'xeha sot'],"
assert t.count(o) == 1, 'cash plan k'
q.write_text(t.replace(o, n, 1), encoding='utf-8'); print('✓ assistant-sql: plan kasa + forma pyetjeje')
