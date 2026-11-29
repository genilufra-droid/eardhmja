import pathlib
p = pathlib.Path('supabase/functions/nina-talk/index.ts'); s = p.read_text(encoding='utf-8')
a = """      ok = (t === k) || (m === 1 && k.length >= 3 && t.length >= 3 && (t.startsWith(k) || (k.startsWith(t) && t.length >= 3 && k.length - t.length <= 4)))"""
b = """      ok = (t === k) || (m === 1 && k.length >= 3 && t.length >= 3 && (t.startsWith(k) || k.startsWith(t)))"""
assert s.count(a) == 1, 'rule'
s = s.replace(a, b, 1)
s = s.replace("""      // Rregulli: barazi e sakte, PERKOHSHMERIA e fillimit ('ark'~'arken', 'sa'~'sasi'),
      // ose permbajtje kur kyçi eshte me i gjate ('ndryshim' c'do te thote 'ndryshimet').
      // Vetem kjo eshte e mjaftueshme: 'ftes' c'puthet me 'gjend' si nenvarg (f-t-e-s
      // gjenden te gjitha ne 'gjend') — andaj dy fjalet duhet te fillojne njelloj.""",
"""      // Rregulli: barazi e sakte ose PERKOHSHMERIA E FILLIMIT ne c'do drejtim
      // ('ark'~'arken', 'punonje'~'punonjes', 'sa'~'sasi'). Pa permbajtje te lire:
      // 'ftes' do te puthillej me 'gjend' (f-t-e-s gjenden te gjitha brenda) — kjo
      // i dha 'gjendja e stokut' nje intent ftesash. Krejt filli duhet perputhur.""", 1)
p.write_text(s, encoding='utf-8')
print('✓ matchSeq: barazi + prefix dydrejtimësh (pa nënvargje)')
