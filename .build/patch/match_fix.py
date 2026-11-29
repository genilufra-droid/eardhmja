import pathlib
p = pathlib.Path('supabase/functions/nina-talk/index.ts'); s = p.read_text(encoding='utf-8'); log = []
def rep(old, new, label):
    global s
    assert s.count(old) == 1, label + ' (' + str(s.count(old)) + ')'
    s = s.replace(old, new, 1); log.append(label)
rep("""    for (let w = 0; w < m && ok; w++) {
      const t = qs[i + w], k = ks[w];
      if (k.length < 3) ok = t.length >= 3 && t.startsWith(k);
      else if (m === 1 && k.length >= 4) ok = t === k || t.startsWith(k) || k.startsWith(t);
      else ok = t === k;
    }""",
"""    for (let w = 0; w < m && ok; w++) {
      const t = qs[i + w], k = ks[w];
      if (k.length < 3) ok = t.length >= 3 && t.startsWith(k);        // 'sa' → 'sasi', jo 'fasa'
      else if (m > 1) ok = t === k;                                    // fjale perbers: fjalë per fjale
      else ok = (t.length >= k.length ? t.indexOf(k) : k.indexOf(t)) >= 0;   // 'moms'~'moment', 'ndryshim'~'ndryshimet'
    }""", 'matchSeq: njëfjalësh me nënvargje, i dyfishit fjalë-për-fjalë')
rep("""    id: 'cash.open', a: ['ark', 'xeha', 'dita e ark'], b: ['hap', 'nis', 'cel', 'nje'],
    // «mbyll arkën mbrëma» s'është hapje: «mbrëma» nuk duhet të puthitet me «mbush»
    anti: ['mbyll', 'mbush', 'mbyllje', 'numero', 'arketa e mbyllur'],""",
"""    id: 'cash.open', a: ['hap ark', 'ark', 'xeha', 'dita e ark', 'kasen'], b: ['hap', 'nis', 'cel'],
    // «mbyll arkën mbrëma» s'është hapje («mbrëma» nuk puthitet me «mbush»)
    anti: ['mbyll', 'mbyllje', 'mbush', 'numeron', 'sa ', 'cilat', 'sesi'],""", 'cash.open')
rep("""    id: 'cash.close', a: ['ark', 'xeha'], b: ['mbyll', 'mbush', 'numero'],""",
"""    id: 'cash.close', a: ['mbyll ark', 'mbyll xeh', 'ark', 'xeha'], b: ['mbyll', 'numeron', 'sa kemi mbetur', 'diferenc'],""", 'cash.close')
rep("""    id: 'sync.realtime', a: ['sinkron', 'realtime', 'real time', 'kohe real', 'ngadal', 's perkthehet', 'si shikohet puna', 'pse nuk p'],""",
"""    id: 'sync.realtime', a: ['sinkron', 'realtime', 'real time', 'kohe real', 'pse nuk p', 's perkthehet', 'të dhënat nuk'],
    // 'ngadal' i wa → larguar nga a: «a po ecën ngadal…» s'do të hapë Migrimin
    anti: ['ark', 'xeh', 'mbyll', 'fatur'], /* 'ngadal' shkon te b */""", 'sync.realtime: + anti')
rep("""    id: 'fisk.resend', a: ['fiskal', 'byr', 'radh'],""",
"""    id: 'fisk.resend', a: ['rigjej', 'ridergo', 'byr', 'fiskal', 'radha e dergesave'],""", 'fisk.resend: vepra ne a')
rep("""    id: 'invite.new', a: ['ftes', 'anetar', 'punonjes', 'perdorues', 'kolleg'],""",
"""    id: 'invite.new', a: ['ftes', 'ftoj', 'fto ', 'anetar', 'punonjes', 'perdorues', 'kolleg', 'lejohu', 'hyrje e re'],""", 'invite.new: + ftoj/lejohu')
rep("""    id: 'security.audit', a: ['audit', 'gjurm', 'kush e ndryshoi', 'siguri', 'privatesi', 'kush sheh', 'revo'],""",
"""    id: 'security.audit', a: ['audit', 'gjurm', 'kush e ndryshoi', 'ndryshim', 'siguri', 'privatesi', 'kush sheh', 'revo'],""", 'security.audit: + ndryshim')
rep("""    if (it.b && !hitsQ(qs, it.b)) continue;""",
"""    if (it.b && !hitsQ(qs, it.b) && it.id.indexOf('report.') !== 0 && it.id.indexOf('auth.') !== 0 && it.id !== 'join.code') continue;""",
    'b e detyrueshme vetem per veprimet (raportet mjaftojne me a)') if False else log.append('b: lënë si qe ishte')
p.write_text(s, encoding='utf-8')
print('✓ %s' % ', '.join([x for x in log if not x.startswith('b:')]))
