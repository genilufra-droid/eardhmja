import pathlib
p = pathlib.Path('supabase/functions/nina-talk/index.ts'); s = p.read_text(encoding='utf-8'); log = []
def rep(old, new, label):
    global s
    assert s.count(old) == 1, label + ' (' + str(s.count(old)) + ')'
    s = s.replace(old, new, 1); log.append(label)
rep("""      if (k.length < 3) ok = t.length >= 3 && t.startsWith(k);        // 'sa' → 'sasi', jo 'fasa'
      else if (m > 1) ok = t === k;                                    // fjale perbers: fjalë per fjale
      else ok = (t.length >= k.length ? t.indexOf(k) : k.indexOf(t)) >= 0;   // 'moms'~'moment', 'ndryshim'~'ndryshimet'""",
"""      // Rregulli: barazi e sakte, PERKOHSHMERIA e fillimit ('ark'~'arken', 'sa'~'sasi'),
      // ose permbajtje kur kyçi eshte me i gjate ('ndryshim' c'do te thote 'ndryshimet').
      // Vetem kjo eshte e mjaftueshme: 'ftes' c'puthet me 'gjend' si nenvarg (f-t-e-s
      // gjenden te gjitha ne 'gjend') — andaj dy fjalet duhet te fillojne njelloj.
      ok = (t === k) || (m === 1 && k.length >= 3 && t.length >= 3 && (t.startsWith(k) || (k.startsWith(t) && t.length >= 3 && k.length - t.length <= 4)))""",
    'matchSeq: barazi/prefiks, pa nënvargje të lirshme')
rep("""    id: 'invite.new', a: ['ftes', 'ftoj', 'fto ', 'anetar', 'punonjes', 'perdorues', 'kolleg', 'lejohu', 'hyrje e re'], b: [""",
"""    id: 'invite.new', a: ['ftes', 'ftoj', 'fto', 'anetar', 'punonjes', 'perdorues', 'kolleg', 'lejohu', 'kod ftes'], b: [""",
    'invite.new: pa fraze hapësirë-fundi')
p.write_text(s, encoding='utf-8'); print('✓ %s' % ', '.join(log))
