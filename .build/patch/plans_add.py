import pathlib
q = pathlib.Path('supabase/functions/assistant-sql/index.ts'); t = q.read_text(encoding='utf-8')
anchor = """    {
      k: ['fiskal', 'fic', 'pafiskalizuar', 'byr', 'radhe', 'dergim', 'pa fike'],"""
assert t.count(anchor) == 1, 'anchor plan'
new = """    {
      k: ['sa fatura', 'sa dokumente', 'numri i faturave', 'fatura ket muaj', 'sasia e dokumenteve', 'arkiva'],
      sql: `select d.kind, d.status, count(*) as numri, round(coalesce(sum(d.total), 0), 2) as vlera,
                   min(d.issue_date) as me_e_vjeter, max(d.issue_date) as me_e_re
              from documents d
             where 1 = 1${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             group by 1, 2 order by numri desc limit ${L}`,
      why: 'Sasia e dokumenteve sipas llojit dhe statusit (me data kufi)',
    },
    {
      k: ['kasa', 'ark', 'xeha', 'xeh', 'mbyllje ark', 'para ne dorezime', 'dita e ark'],
      sql: `select day_date, status, round(opening_cash, 2) as ne_hapje, round(expected_cash, 2) as e_pritura,
                   round(counted_cash, 2) as numeruar, round(coalesce(diff, 0), 2) as diferenca
              from cash_days where 1 = 1${scope(companyId, '')}${filt(m, 'day_date')}
             order by day_date desc limit ${L}`,
      why: 'Kasa sipas ditëve: hapja, pritja, numërimi dhe diferenca',
    },
""" + anchor
t = t.replace(anchor, new, 1)
q.write_text(t, encoding='utf-8')
print('✓ assistant-sql: +2 plane (dokumente sipas llojit · kasa sipas ditëve)')
p = pathlib.Path('supabase/functions/nina-talk/index.ts'); s = p.read_text(encoding='utf-8'); log = []
def rep(old, new, label):
    global s
    assert s.count(old) == 1, label + ' (' + str(s.count(old)) + ')'
    s = s.replace(old, new, 1); log.append(label)
rep("id: 'invite.new', a: ['ftes', 'ftoj', 'fto', 'anetar', 'punonjes', 'perdorues', 'kolleg', 'lejohu', 'kod ftes']",
    "id: 'invite.new', a: ['ftes', 'ftoj', 'fto', 'ftej', 'anetar', 'punonjes', 'perdorues', 'kolleg', 'lejohu', 'kod ftes']", 'invite.new + ftej')
rep("id: 'org.create', a: ['kompani', 'organizat', 'biznes', 'nipt']",
    "id: 'org.create', a: ['kompani', 'organizat', 'biznes', 'nipt', 'numrin e byr', 'te dhenat e kompanise']", 'org.create + BYR')
rep("id: 'report.debt', a: ['mbetje', 'hulur', 'mangesa', 'detyrim', 'vonesa', 'pagu', 'paguar', 'pagat', 'detytim']",
    "id: 'report.debt', a: ['mbetje', 'hulur', 'mangesa', 'detyrim', 'vonesa', 'pagu', 'paguar', 'pagat', 'detytim']", 'report.debt (pa ndryshim)') if False else log.append('report.debt: si qe ishte')
rep("  { id: 'report.campaign', a: ['fushat', 'marketing', 'kampanj']",
    "  { id: 'report.campaign', a: ['fushat', 'marketing', 'kampanj', 'fushat e marketingut', 'reklama']", 'report.campaign + reklama')
p.write_text(s, encoding='utf-8'); print('✓ nina-talk: %s' % ', '.join(log))
