import pathlib
p = pathlib.Path('supabase/functions/nina-talk/index.ts'); s = p.read_text(encoding='utf-8')
a = "  { id: 'report.campaign', a: ['fushat', 'marketing', 'kampanj', 'fushat e marketingut', 'reklama'], needs: '—', route: 'reports', help: '' },"
n = """  {
    id: 'report.documents', a: ['sa fatura', 'sa dokumente', 'numri i faturave', 'numri i dokumenteve', 'ket muaj dokumente'],
    b: ['fatura', 'dokumente', 'regjistrime'], needs: '—', route: 'inbox',
    help: 'Të dhënat e periudhës: sa dokumente, sipas llojit (shitje, blerje, pranime) dhe vlera e tyre.',
  },
  {
    id: 'report.price', a: ['kushton', 'cmim', 'cmimet', 'per artikull', 'lista e cmimeve'],
    b: ['artikull', 'mall', 'produkt', 'far'], needs: 'artikulli', route: 'reports',
    help: 'Te 📈 Raporte → «Çmimet»: lista e shitjeve dhe blerjeve për artikull, me marzhin mesatar.',
  },
  {
    id: 'org.info', a: ['numrin e byr', 'byr tone', 'nipt tone', 'te dhenat e kompanise', 'kush jemi ne'],
    b: ['byr', 'nipt', 'numri'], needs: '—', route: 'settings',
    help: 'Te ⚙️ Konfigurimi → «Kompania»: emri, NIPT, Numri i Byroes (NRRC) dhe adresa — të njëjtat delin në çdo faturë.',
  },
  { id: 'report.campaign', a: ['fusha e marketingut', 'marketing', 'kampanj', 'reklama', 'fusha'], needs: '—', route: 'reports', help: '' },"""
assert s.count(a) == 1, 'campaign anchor'
s = s.replace(a, n, 1)
rep2 = ("    id: 'fisk.resend', a: ['rigjej', 'ridergo', 'byr', 'fiskal', 'radha e dergesave'],",
        "    id: 'fisk.resend', a: ['rigjej', 'ridergo', 'byr', 'fiskal', 'radha e dergesave'],\n    anti: ['numrin e byr', 'byr tone', 'nipt'],")
assert s.count(rep2[0]) == 1, 'fisk anchor'
s = s.replace(rep2[0], rep2[1], 1)
rep3 = ("    id: 'invite.new', a: ['ftes', 'ftoj', 'fto', 'ftej', 'anetar', 'punonjes', 'perdorues', 'kolleg', 'lejohu', 'kod ftes'], b: [",
        "    id: 'invite.new', a: ['ftes', 'ftoj', 'fto', 'ftej', 'anetar', 'punonjes', 'perdorues', 'kolleg', 'lejohu', 'kod ftes'], b: ['ftoj', 'ftej', 'shto', ")
assert s.count(rep3[0]) == 1, 'invite anchor'
s = s.replace(rep3[0], rep3[1], 1)
rep4 = "id: 'sync.realtime', a: ['sinkron', 'realtime', 'real time', 'kohe real', 'pse nuk p', 's perkthehet', 'të dhënat nuk'],"
assert s.count(rep4) == 1, 'sync anchor'
s = s.replace(rep4, "id: 'sync.realtime', a: ['sinkron', 'realtime', 'real time', 'kohe real', 'pse nuk p', 's perkthehet', 'te dhenat nuk', 'po hyne', 'vone hyne'],", 1)
p.write_text(s, encoding='utf-8')
print('✓ +3 intents (report.documents, report.price, org.info) · +fisk anti · invite b +ftoj · sync a +forma hyrjeje')
