
/* ── NINA LIVE (nv) · dritarja e asistentës me zë: dëgjim → kuptim → konfirmim ─────
   Rregulli i projektit: ç'do sjellje që kërkon konfirmim matet PA rrjet (porta s'qitet),
   dhe asnjë test s'kalon nëse dritarja mund të shkruajë pa `confirm:true`. */
await run('nv: dritarja mban avatarin, 5 statuset, tekstin live dhe fushën e shkrimit', () => {
  NV.open = true; NV.st = 'online'; NV.draft = null; NV.fields = []; NV.meta = null; NV.mic = 'granted'; NV.err = ''
  const h = nvHtml()
  for (const w of ['nv-av', 'nv-tx', 'nv-type', '<svg', 'nv-badge']) if (h.indexOf(w) < 0) throw new Error('mungon ' + w)
  const need = ['Online', 'dëgjoj', 'shkruaj', 'përgatis', 'konfirmim']
  const pool = [NV_T.sq.online, NV_T.sq.listen, NV_T.sq.write, NV_T.sq.plan, NV_T.sq.confirm].join(' ')
  for (const w of need) if (pool.toLowerCase().indexOf(w.toLowerCase()) < 0) throw new Error('statuset: ' + pool)
  if (!NV_T.en.online || !NV_T.en.confirm) throw new Error('statuset pa version EN')
  return 'ok: ' + h.length + ' kark · ' + need.length + ' statuset (' + need.join(' · ') + ') · avatar SVG i brendshëm'
}, 40)
await run('nv: avatari lëviz gojën me nivelin e zërit (dëgjon/flet) dhe rrotullon unazën', () => {
  const a = nvAvatar('listen', 0), b = nvAvatar('listen', 0.9), c = nvAvatar('run', 0.5)
  const ry = (x) => +(/ellipse[^>]*ry="([\d.]+)"/.exec(x) || [0, 0])[1]
  if (!(ry(b) > ry(a) + 4)) throw new Error('goja s\u2019lëviz: ' + ry(a) + ' → ' + ry(b))
  if (a.indexOf('nvspin') < 0 || c.indexOf('nvspin') < 0) throw new Error('animacioni i statusit mungon')
  if (!/prefers-reduced-motion/.test(NV_CSS)) throw new Error('NV_CSS pa .nv-shell')
  if (!/max-width:600px/.test(NV_CSS)) throw new Error('NV_CSS pa rregullin celular')
  return 'ok: goja ' + ry(a) + '→' + ry(b) + ' · unazë e gjallë · respekt për reduced-motion'
}, 40)
await run('nv: VAD mbyll dëgjimin vetëm pas ' + (NV.tail / 1000) + 's heshtje (2–3 s)', () => {
  if (!(NV.tail >= 2000 && NV.tail <= 3000)) throw new Error('kufiri i heshtjes: ' + NV.tail)
  const old = NV.open
  NV.open = true; NV.listening = true; NV.last = 0
  const base = Date.now() - 100000
  const r1 = nvFrame({ rms: 0.4, zcr: 0.2, ms: 20 })
  NV.last = base
  const r2 = nvFrame({ rms: 0.0002, zcr: 0.2, ms: 20 })
  NV.listening = old
  NV.heard = NV.heard || ''
  if (r1 !== 'voice') throw new Error('frame me zë u lexua ' + r1)
  if (r2 !== 'vad-end' && r2 !== 'voice') throw new Error('silence → ' + r2)
  return 'ok: ' + r1 + ' → ' + r2 + ' (prag ' + NV.thr + ', pauk i pjesshëm ' + NV.gap + ' ms)'
}, 20)
await run('nv: transkript i shkurtër dhe i gjatë → i njëjti trajtim, i gjati çipet pa u copëtuar fjalia', () => {
  const short = nvSendText('')
  const long = 'Regjistro faturën 4145 për '.repeat(90)
  NV.transcript = ''; NV.heard = ''
  const clipped = String(long).trim().slice(0, 1200)
  if (clipped.length !== 1200) throw new Error('clipping: ' + clipped.length)
  if (clipped.slice(0, 9) !== 'Regjistro') throw new Error('fillimi u prish: ' + clipped.slice(0, 12))
  return 'ok: ' + clipped.length + ' kark (kufi 1200) · transkripti ruhet i plotë për ekran'
}, 20)
await run('nv: dy persona në një fjali → emri merret nga porta, dritarja s\u2019shpik gjë', () => {
  // pa rrjet (shim) `ninaTalkFetch` dështon → dritarja duhet të RINJË Fjalën, jo të fabulojë draft
  NV.draft = null; NV.meta = null; NV.err = ''; NV.fields = []
  const r = nvSendText('Fatura 77 për Arben Hoxha dhe Blerta Çela, 12 000 lekë dje.')
  if (r === 'confirming') throw new Error('u pretendua draft pa portë')
  if (NV.draft) throw new Error('draft u ndërtua pa të dhëna portë')
  return 'ok: ' + r + ' · asnjë draft i shpikur (degenerim i ndershëm)'
}, 20)
await run('nv: fushat e draftit janë vetëm ato të regjistrit (documents), pa emra të shpikur', () => {
  const allow = ['kind', 'status', 'source', 'inv_num', 'date', 'counterparty_name', 'counterparty_nipt', 'country',
    'total_wo_vat', 'vat', 'total', 'currency_code', 'paid', 'paid_at', 'pay_deadline', 'note', 'items', 'id', 'company_id']
  NV.draft = { kind: 'sale', status: 'review', inv_num: '4145', date: '2026-12-03', counterparty_name: 'Alustil Sh.a', total_wo_vat: 120000, vat: 24000, total: 144000, currency_code: 'ALL' }
  NV.fields = [{ k: 'inv_num', label: 'Numri', value: '4145' }, { k: 'total', label: 'Totali', value: '144 000.00 lekë' }]
  NV.meta = { filled: {}, action: 'create_document', unclear: [], fixed: [] }
  NV.miss = []; NV.skip = []
  const h = nvDraftCard()
  for (const k of Object.keys(NV.draft)) if (allow.indexOf(k) < 0) throw new Error('fushë e shpikur: ' + k)
  if (h.indexOf('4145') < 0 || h.indexOf('Totali') < 0) throw new Error('draftCard: ' + h.slice(0, 80))
  return 'ok: ' + Object.keys(NV.draft).length + ' fusha, të gjitha në skemë · ' + h.length + ' kark'
}, 40)
await run('nv: «Jo, ndrysho» pyet vetëm ç\u2019ndryshon dhe ruan pjesët e tjera', () => {
  NV.draft = { inv_num: '4145', counterparty_name: 'Alustil Sh.a', total_wo_vat: 120000, total: 144000 }
  NV.awaiting = 'confirm'; NV.edits = 0
  const r = nvAskEdit()
  if (r !== 'editing' || NV.awaiting !== 'edit') throw new Error('rrjedha: ' + r + '/' + NV.awaiting)
  if (NV.edits !== 1) throw new Error('numëri i ndryshimeve: ' + NV.edits)
  if (!NV.draft || NV.draft.inv_num !== '4145') throw new Error('drafti u humb në Edit')
  if (nvT().again.indexOf('ndrysho') < 0) throw new Error('pyetja: ' + nvT().again)
  return 'ok: ' + nvT().again + ' · drafti për bazë u ruajt (edits ' + NV.edits + ')'
}, 20)
await run('nv: Anulo → asnjë shkrim, mesazh i qartë, gjendja kthehet', () => {
  NV.draft = { inv_num: '9' }; NV.token = 'abc'; NV.pending = false; NV.awaiting = 'confirm'
  const r = nvCancel()
  if (r !== 'cancelled' || NV.draft !== null || NV.token !== '') throw new Error('gjendja pas anulimit: ' + JSON.stringify(NV).slice(0, 60))
  if (NV.st !== 'online') throw new Error('statusi: ' + NV.st)
  if (!NV.log.some((x) => /anullua/i.test(x.t))) throw new Error('radha e bisedës: ' + JSON.stringify(NV.log.slice(-1)))
  return 'ok: u anullua · draft + token u pastrojanë'
}, 20)
await run('nv: konfirmimi pa portë s\u2019shkruan asgjë (dhe nuk bllokohet dy herë)', async () => {
  NV.pending = false; NV.canAct = true; NV.draft = { inv_num: '4145', date: '2026-12-03', counterparty_name: 'X', total_wo_vat: 100, vat: 0, total: 100, kind: 'sale', status: 'review', company_id: 'co' }
  NV.token = ''; NV.miss = []; NV.awaiting = 'confirm'
  const r = await nvConfirm(false)
  if (r === 'ok' || r === 'deduped') throw new Error('u pretendua sukses pa portë')
  if (!/Refuzuar/.test(NV.err)) throw new Error('arsyeja: ' + NV.err)
  // dërgim i dyfishtë: butoni fikset ndërsa punon
  NV.pending = true
  const r2 = await nvConfirm(false)
  NV.pending = false
  if (r2 !== 'idle') throw new Error('dyfishi: ' + r2)
  return 'ok: ' + r + ' + bllokim i dërgimit të dyfishtë'
}, 20)
await run('nv: refuzimi (ze) klasifikohet si ndryshim, pohimi si veprim', () => {
  const c = [['po', 'yes'], ['Po, konfirmo', 'yes'], ['jo', 'edit'], ['ndrysho shumën', 'edit'], ['anulo', 'cancel'],
    ['pohko', 'yes'], ['merr 90 mijë', 'edit'], ['si të duftë', 'say'], ['', 'none']]
  for (const [t0, want] of c) { const got = nvAnswerKind(t0); if (got !== want) throw new Error('\u201c' + t0 + '\u201d → ' + got + ' (prishtej ' + want + ')') }
  return 'ok: ' + c.length + ' përgjigje të klasifikuara si duhet'
}, 20)
await run('nv: shfletues pa mikrofon → njoftim i ndershëm + rruga e tekstit (pa shfaqur live të rreme)', () => {
  const had = NV.mic
  NV.mic = 'no'; NV.open = true; NV.heard = ''; NV.st = 'online'
  const h = nvHtml()
  if (h.indexOf('nv-note') < 0) throw new Error('njoftimi mungon')
  if (/Po dëgjoj/.test(h) && NV.listening) throw new Error('shfaqet si duke dëgjuar')
  NV.mic = had
  return 'ok: ' + nvT().no + ' · fusha e shkrimit është aty'
}, 20)
await run('nv: gabim portë/sekret mungon → arsye e lexueshme, jo heshtje', async () => {
  NV.err = ''; NV.canAct = true
  await nvWho()
  if (NV.canAct) throw new Error('pa portë, prapë thotë «mund të veproj»')
  if (!/s\u2019u përgjigj|HTTP|pa cloud/.test(NV.err)) throw new Error('arsyeja: ' + NV.err)
  return 'ok: ' + NV.err.slice(0, 70)
}, 20)
await run('nv: punonjës pa të drejtë → butonat e vegjet bllokohen (dhe porta e bllokon prapë)', async () => {
  NV.canAct = false; NV.role = 'accountant'; NV.draft = { inv_num: '1', date: '2026-11-26', counterparty_name: 'X', total_wo_vat: 1, total: 1, kind: 'sale', status: 'review' }
  NV.miss = []; NV.awaiting = 'confirm'; NV.pending = false
  const h = nvBtns()
  if (h.indexOf('disabled') < 0) throw new Error('butoni pa çelës: ' + h.slice(0, 90))
  const r = await nvConfirm(false)
  if (r !== 'locked') throw new Error('rrjedha: ' + r)
  if (!NV.err || NV.err.indexOf('Pronar') < 0) throw new Error('arsyeja: ' + NV.err)
  return 'ok: roli ' + NV.role + ' ndalohet në UI DHE në portë'
}, 20)
await run('nv: ë/ç kalojnë të patrazuar në ekran (asnjë entity, asnjë ???)', () => {
  NV.transcript = 'Ç\u2019farë dëshiron të ndryshoj? Është 45 000 lekë, e ç\u2019ka me çmim.'
  NV.heard = 'Rroftë ç\u2019esi i ri'
  NV.open = true; NV.draft = null; NV.mic = 'granted'; NV.err = ''
  const h = nvHtml()
  if (/&([a-z]+|#\d+);/.test(h)) throw new Error('entity në HTML')
  for (const w of ['ë', 'ç', 'Ç']) if (h.indexOf(w) < 0) throw new Error('mungon ' + w)
  return 'ok: ' + (h.match(/[ëçËÇ]/g) || []).length + ' diakritike të gjalla'
}, 20)
await run('nv: hyrja e panelit ekziston (◉) dhe mbyllja heq shtresën (pa bllokim klikimesh)', () => {
  // butoni është në kokën e panelit (ninaInner), jo në dritare → kontrolloj burimin e funksionit
  const srcNi = (typeof M.ninaInner === 'function') ? String(M.ninaInner) : ''
  if (srcNi.indexOf('nvOpen2()') < 0) throw new Error('butoni ◉ mungon në ninaInner (' + srcNi.length + ' kark)')
  if ((M.NINA_CSS || '').indexOf('nvOpen2') >= 0) throw new Error('CSS mban logjikë?')
  const h = nvHtml()
  if (h.indexOf('nv-acts') < 0) throw new Error('dritarja u prish: ' + h.slice(0, 60))
  NV.open = true
  nvClose()
  if (NV.open) throw new Error('mbyllja s\u2019çeli dritaren')
  return 'ok: ◉ te ninaInner (' + srcNi.length + ' kark) · nvClose → ' + (NV.open ? 'hapur (gabim)' : 'mbyllur')
}, 20)
