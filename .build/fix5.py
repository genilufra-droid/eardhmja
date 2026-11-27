p = '/home/user/.build/feat.js'
s = open(p, encoding='utf-8').read()
E = []

# 1) përputhje me fjalë të ndara (multi-word), jo hanya me zinxhir të plotë
E.append(("""  const hit = (s, q) => !q || String(s).toLowerCase().includes(q);""",
          """  const hit = (s, q) => { if (!q) return true; const hay = String(s).toLowerCase(); return q.split(/\\s+/).filter(Boolean).every(w => hay.includes(w)) };"""))
E.append(("""    .filter(x => !q || x.hay.includes(q))""",
          """    .filter(x => hit(x.hay, q))"""))
E.append(("""      if (!(r.title + ' ' + (r.note || '')).toLowerCase().includes(q)) continue;""",
          """      if (!hit(r.title + ' ' + (r.note || ''), q)) continue;"""))

# 2) kartelida e artikullit: shenja e gjendjes negative + vlera e saktë
E.append(("""  <b>Gjendja</b><span>${tot} ${esc(a.unit)} · vlera ${fmt(st.reduce((t, r) => t + (r.value > 0 ? r.value : 0), 0))}</span>""",
          """  <b>Gjendja</b><span><span class="${tot < 0 ? 'neg' : ''}">${String(tot).replace('-', '−')} ${esc(a.unit)}</span> · vlera ${fmt(st.reduce((t, r) => t + (r.value > 0 ? r.value : 0), 0))}${tot < 0 ? ` <span class="mini neg">shitje pa hyrje të regjistruar</span>` : ''}</span>"""))
E.append(("""    st.map(r => [esc((wh(r.wh) || { name: r.wh }).name), r.qty + ' ' + esc(a.unit), fmt(r.value || 0), r.last || '—']))}""",
          """    st.map(r => [esc((wh(r.wh) || { name: r.wh }).name), String(r.qty).replace('-', '−') + ' ' + esc(a.unit), fmt(r.value || 0), r.last || '—']))}"""))

# 3) kartelida e partnerit: lloji i saktë + etiketë e hapur
E.append(("""  <b>E papaguar</b><span>${fmt(open)}${over ? ` · <span class="neg">${fmt(over)} pas afatit</span>` : ''}</span>""",
          """  <b>E hapura (pa pagesë)</b><span>${fmt(open)}${over ? ` · <span class="neg">${fmt(over)} pas afatit</span>` : ''}</span>"""))
E.append(("""  <b>Lloji</b><span>${docs.every(d => d.kind === 'sale') ? 'klient' : docs.every(d => d.kind !== 'sale') ? 'furnitor' : 'klient & furnitor (brenda/grupit)'}</span>""",
          """  <b>Lloji</b><span>${docs.every(d => d.kind === 'sale') ? 'klient' : docs.every(d => d.kind !== 'sale') ? 'furnitor' : 'klient & furnitor'}${docs.some(d => d.intercompany) ? ' · me fatura brenda grupit' : ''}</span>"""))

bad = []
for a, b in E:
    if a not in s:
        bad.append(a[:70])
    else:
        s = s.replace(a, b, 1)
open(p, 'w', encoding='utf-8').write(s)
print('MISS:', bad if bad else 'asnjë', '| ndryshime:', len(E) - len(bad))

# testet shtesë
pt = '/home/user/.build/tests6.mjs'
t = open(pt, encoding='utf-8').read()
add = """await t('GJITËSJA: kërkim me disa fjalë (dhe me hapësira të tepërta)', async () => {
  set('all', 'all'); M.advClear('docs');
  const a = M.findHits('Alba Food').filter(x => x.g === 'Dokumente');
  const b = M.findHits('alba   food sh').filter(x => x.g === 'Dokumente');
  if (!a.length) throw new Error('„Alba Food“ nuk gjeti dokumente (vetëm zinxhiri i plotë përputhej)');
  if (a.length !== b.length) throw new Error('hapësirat/renditja e fjalës ndryshojnë rezultatin');
  if (M.findHits('Alba Food jo ekzistente 42').length) throw new Error('fjalë e pamundur prapë gjeti diçka');
  const w = M.WAREHOUSES.find(x => /Durr/.test(x.name));
  if (!M.findHits('magazina ' + w.name.split(' ').pop()).some(x => x.g === 'Dimensione')) throw new Error('magazina nuk gjendet me dy fjalë');
  return `ok: „Alba Food“ → ${a.length} dokumente; dy fjalë për magazinën + refuzim për kërkesë të pamundur`;
});
"""
anchor = "await t('PA KROM:"
assert anchor in t
open(pt, 'w', encoding='utf-8').write(t.replace(anchor, add + anchor, 1))
print('testi multi-word shtuar')
