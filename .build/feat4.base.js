/* ---------- paketë për kontabilist & eksporte për aktivitet (Excel/PDF) ---------- */
function tabSheet(name, cols, rows, kinds, note) {
  const out = [{ c: [{ v: name, s: XF.title }] }, { c: [{ v: `${SCOPE_TXT()} · ${nowStr()}`, s: XF.sub }] }, { c: [] }, { hi: 1, c: cols.map(c => ({ v: c, s: XF.head })) }];
  for (const r of rows) {
    const cs = [];
    for (let i = 0; i < r.length; i++) {
      const v = r[i];
      if (v == null || v === '') cs.push({ v: '', s: XF.text });
      else if (typeof v === 'number' && isFinite(v)) cs.push({ v, s: (kinds && kinds[i] != null) ? kinds[i] : XF.int });
      else cs.push({ v: String(v), s: XF.text });
    }
    out.push({ c: cs });
  }
  if (note) { out.push({ c: [] }); out.push({ c: [{ v: note, s: XF.sub }] }) }
  const cw = cols.map((c, i) => {
    let w = String(c).length + 3;
    for (const r of rows) { const t = String(r[i] == null ? '' : r[i]); if (t.length + 2 > w) w = Math.min(t.length + 2, 42) }
    return Math.max(9, w);
  });
  return { name: sheetName(name), cols: cw, freeze: 4, rows: out };
}
function xlsxSheets(list, base) {
  const u8 = xlsxBuild(list);
  dlBin(fname(base) + '.xlsx', u8, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  toast(`${list.length} fletë në Excel (${(u8.length / 1024).toFixed(0)} KB) — qeliza numrike, gati për kontabilistin.`);
  return list.length;
}
const vatSheets = () => {
  const b = vatBook();
  const v1 = tabSheet('Libri TVSH muaj', ['Muaji', 'Fatura shitje', 'TVSH e dalshme', 'Fatura blerje', 'TVSH e zbritshme', 'Deltë (duhet paguar)', 'Pa FIC', 'Pranime pa faturë'],
    b.map(r => [r.m, r.nOut, r.vo, r.nIn, r.vi, r.net, r.risky, r.orphans]), [null, XF.int, XF.L, XF.int, XF.L, XF.L, XF.int, XF.int]);
  const docs = scopeDocs({ postedOnly: true });
  const v2 = tabSheet('Rreshta libri TVSH', ['Libri', 'Data', 'Palа', 'NIPT', 'Nr. fature', 'Pa TVSH', 'TVSH', 'Total', 'FIC'],
    docs.map(d => [d.kind === 'sale' ? 'shitje' : 'blerje', d.date, d.counterparty.name, d.counterparty.nipt || '', d.inv_num, d.total_wo_vat, d.vat, d.total, d.fic || '']),
    [null, null, null, null, null, XF.L, XF.L, XF.L, null]);
  return [v1, v2];
};
function xlsxVat() { const n = xlsxSheets(vatSheets(), `Libri TVSH ${SCOPE_TXT()}`); audit(`Eksport Excel: libri i TVSH-së (${n} fletë)`); save() }
function pdfVat() {
  const b = vatBook(); const docs = scopeDocs({ postedOnly: true });
  const tot = b.reduce((a, r) => a + r.net, 0);
  const u8 = pdfDoc({
    title: 'Libri i TVSH-së — ' + SCOPE_TXT(), sub: `${SCOPE_TXT()} · ${TODAY} · ${docs.length} dokumente të regjistruara`, footer: 'AutoPilot Faturash · libri i TVSH',
    blocks: [
      { t: 'title' },
      { t: 'text', s: `Përmbledhje: ${(b || []).length} muaj · TVSH e dalshme ${fmt(b.reduce((a, r) => a + r.vo, 0))} · e zbritshme ${fmt(b.reduce((a, r) => a + r.vi, 0))} · deltat për pagesë ${fmt(tot)}.`, size: 9.6 },
      { t: 'table', head: ['Muaji', 'Shitje', 'TVSH dalshme', 'Blerje', 'TVSH zbritshme', 'Deltë', 'Pa FIC', 'Pa faturë'], numFrom: 1, rows: b.map(r => [r.m, String(r.nOut), fmt(r.vo), String(r.nIn), fmt(r.vi), fmt(r.net), String(r.risky), String(r.orphans)]) },
      { t: 'text', s: `Rreshtat e librit (${docs.length}):`, size: 10, bold: 1 },
      { t: 'table', head: ['Libri', 'Data', 'Palа', 'Nr.', 'Pa TVSH', 'TVSH', 'Total', 'FIC'], numFrom: 4, rows: docs.map(d => [d.kind === 'sale' ? 'shitje' : 'blerje', d.date, d.counterparty.name, d.inv_num, fmt(d.total_wo_vat), fmt(d.vat), fmt(d.total), (d.fic || '').slice(0, 13)]) },
    ]
  });
  dlBin(fname(`Libri TVSH ${SCOPE_TXT()}`) + '.pdf', u8, 'application/pdf');
  toast(`PDF i librit TVSH (${docs.length} rreshta, ${(u8.length / 1024).toFixed(0)} KB)).`);
}
function xlsxTables() {
  const docs = inboxRows();
  const st = stockRows();
  const A = agingRows();
  const ag = A.rows.map(r => [r.l, r.list.length, r.list.reduce((t, d) => t + d.total, 0), r.list.reduce((t, d) => t + Math.max(0, daysAgo(d.pay_deadline)), 0)]).concat(
    [['Të pagues (blerje/shpenzime)', A.pay.length, A.payTot, 0], ['Për dërgim/pritje (jo në vonë)', A.notDue.length, A.notDueTot, 0], ['Të arkëtueshme nga klientët', A.rec.length, A.recTot, 0]]);
  const arts = [];
  for (const d of docs) for (const it of (d.items || [])) arts.push([d.date, d.kind === 'sale' ? 'shitje' : 'blerje', d.inv_num, it.name, it.qty, it.unit_price, it.line_total]);
  const list = [
    tabSheet('Dokumente', DOC_COLS, docRowsXlsx(docs), [null, null, null, null, null, null, null, null, null, XF.L, XF.L, XF.L, null, null, null, null, null],
      'Burimi: dokumentet e filtruara nga filtri i avancuar (i njëjti filtr me tabelën).'),
    tabSheet('Artikuj (rreshta fature)', ['Data', 'Lloji', 'Nr. fature', 'Artikulli', 'Sasia', 'Çmimi', 'Vlera'], arts, [null, null, null, null, XF.q, XF.L, XF.L]),
    tabSheet('Stoku sipas magazës', ['Magazina', 'Artikulli', 'Hyriene', 'Dalje', 'Sasia aktuale', 'Kosto mesatare', 'Vlera', 'Lëvizja e fundit', 'Burimi'],
      st.map(r => [(wh(r.wh) || { name: r.wh }).name, r.name, r.inn, r.out, r.qty, r.avg, r.value, r.last || '', r.srcs]), [null, null, XF.q, XF.q, XF.q, XF.L, XF.L, null, null],
      'Sasia negative = mungesë fizike ose dalje pa dokument; "pa faturë" = pranim që ende nuk ka faturë në CIS.'),
    tabSheet('Moshëzimi i pagesave', ['Grupi', 'Numri', 'Vlera', 'Ditë-vonesë mesatar'], ag, [null, XF.int, XF.L, XF.int]),
    vatSheets()[0],
  ];
  const n = xlsxSheets(list, `Kontabilist ${SCOPE_TXT()} ${TODAY}`);
  audit(`Eksport Excel për kontabilistin: ${n} fletë, ${docs.length} dokumente, ${arts.length} rreshta artikuj`); save();
  return n;
}
function pdfTables() {
  const docs = inboxRows();
  const u8 = pdfDoc({
    title: 'Dokumente & stok — ' + SCOPE_TXT(), sub: `${SCOPE_TXT()} · ${TODAY} · ${docs.length} dokumente`, footer: 'AutoPilot Faturash',
    blocks: [{ t: 'title' },
    { t: 'table', head: ['Data', 'Lloji', 'Pala', 'Nr.', 'Pa TVSH', 'TVSH', 'Total', 'Statusi'], numFrom: 4, rows: docs.map(x => [x.date, docKindLbl(x.kind), x.counterparty.name, x.inv_num, fmt(x.total_wo_vat), fmt(x.vat), fmt(x.total), x.status === 'posted' ? 'regjistruar' : x.status === 'review' ? 'per shqyrtim' : 'refuzuar']) },
    { t: 'text', s: 'Stoku sipas magazave (sasia · kosto · vlera):', size: 10, bold: 1 },
    { t: 'table', head: ['Magazina', 'Artikulli', 'Sasia', 'Kosto mes.', 'Vlera'], numFrom: 2, rows: stockRows().map(r => [(wh(r.wh) || { name: r.wh }).name, r.name, String(r.qty), fmt(r.avg), fmt(r.value)]) }]
  });
  dlBin(fname(`Dokumente & stok ${SCOPE_TXT()}`) + '.pdf', u8, 'application/pdf');
  toast(`PDF me ${docs.length} dokumente + gjendjen e stokut (${(u8.length / 1024).toFixed(0)} KB).`);
}
function waActivity(aid) {
  const list = scopeDocs({}).filter(d => d.kind === 'sale' && !d.paid && (aid === 'all' || d.activity_id === aid));
  if (!list.length) { toast('Asnjë faturë e hapura për këtë aktivitet — s’ka ç’dërgohet.'); return 0 }
  const a = aid === 'all' ? null : ACTIVITIES.find(x => x.id === aid);
  S.waSent = S.waSent || {};
  for (const d of list.slice(0, 12)) { S.waSent[d.id] = nowStr(); const url = waHref(d); if (typeof document !== 'undefined' && document.createElement) { const el = document.createElement('a'); el.href = url; el.target = '_blank'; el.rel = 'noopener'; el.click() } }
  audit(`WhatsApp për ${list.length} fatura të hapura${a ? ' (' + a.name + ')' : ''} — u hapën ${Math.min(list.length, 12)} mesazhe`); save();
  toast(`${list.length} fatura të hapura${a ? ' për ' + a.name : ''} — ${Math.min(list.length, 12)} mesazhe u hapën (secili me linkun e PDF-së).`);
  return list.length;
}
function vWaAct() {
  const rows = ACTIVITIES.map(a => {
    const docs = scopeDocs({}).filter(d => d.activity_id === a.id);
    const open = docs.filter(d => d.kind === 'sale' && !d.paid);
    const late = open.filter(d => d.pay_deadline && d.pay_deadline < TODAY);
    const val = open.reduce((t, d) => t + d.total, 0);
    return `<tr><td><b>${esc(a.name)}</b><div class="mini muted mono">${esc(a.nace || '')} · ${esc((co(a.company_id) || { name: '' }).name)}</div></td>
      <td class="num">${docs.length}</td><td class="num">${open.length}</td><td class="num">${late.length ? `<span class="tag t-bad">${late.length}</span>` : '0'}</td>
      <td class="num">${fmt(val)}</td>
      <td class="flex" style="gap:6px;justify-content:flex-end;flex-wrap:wrap">
        <button class="btn sm primary" onclick="actExport('${a.id}','xlsx')">⬇ Excel</button>
        <button class="btn sm" onclick="actExport('${a.id}','pdf')">⬇ PDF</button>
        <button class="btn sm ghost" onclick="printNow('view')">🖨</button>
        <button class="btn sm" onclick="waActivity('${a.id}')">📲 ${open.length} fatura</button></td></tr>`;
  }).join('');
  return `<table><tr><th>Aktiviteti</th><th class="num">Dokumente</th><th class="num">Të hapura</th><th class="num">E vonuara</th><th class="num">Vlera e hapur</th><th style="text-align:right">Eksporte & dërgesa</th></tr>${rows}
    <tr class="totrow"><td><b>Gjithsej</b></td><td class="num">${scopeDocs({}).length}</td><td class="num">${scopeDocs({}).filter(d => d.kind === 'sale' && !d.paid).length}</td><td class="num">—</td><td class="num"><b>${fmt(scopeDocs({}).filter(d => d.kind === 'sale' && !d.paid).reduce((t, d) => t + d.total, 0))}</b></td><td class="flex" style="gap:6px;justify-content:flex-end"><button class="btn sm primary" onclick="actExport('all','xlsx')">⬇ Excel i grupit</button><button class="btn sm" onclick="actExport('all','pdf')">⬇ PDF i grupit</button><button class="btn sm" onclick="waActivity('all')">📲 të gjitha</button></td></tr></table>`;
}
function actExport(aid, kind) {
  const a = aid === 'all' ? null : ACTIVITIES.find(x => x.id === aid);
  const docs = scopeDocs({}).filter(d => aid === 'all' || d.activity_id === aid);
  const base = `${a ? a.name : SCOPE_TXT()} ${TODAY}`;
  const cols = ['Data', 'Lloji', 'Pala', 'Nr.', 'Pa TVSH', 'TVSH', 'Total', 'Statusi'];
  const rows = docs.map(x => [x.date, docKindLbl(x.kind), x.counterparty.name, x.inv_num, x.total_wo_vat, x.vat, x.total, x.status === 'posted' ? 'regjistruar' : x.status === 'review' ? 'për shqyrtim' : 'refuzuar']);
  if (kind === 'xlsx') {
    const list = [tabSheet('Dokumente ' + (a ? a.name : ''), cols, rows, [null, null, null, null, XF.L, XF.L, XF.L, null]),
    tabSheet('Stoku', ['Magazina', 'Artikulli', 'Sasia', 'Kosto', 'Vlera'], stockRows().map(r => [(wh(r.wh) || { name: r.wh }).name, r.name, r.qty, r.avg, r.value]), [null, null, XF.q, XF.L, XF.L])];
    const n = xlsxSheets(list, 'Aktivitet ' + base); audit(`Eksport Excel per aktivitetin ${a ? a.name : 'grupi'} (${docs.length} dokumente)`); save(); return n;
  }
  const u8 = pdfDoc({ title: a ? a.name : 'Grupi — dokumente', sub: `${docs.length} dokumente · ${SCOPE_TXT()} · ${TODAY}`, footer: 'AutoPilot Faturash', blocks: [{ t: 'title' }, { t: 'table', head: cols, numFrom: 4, rows: rows.map(r => [r[0], r[1], r[2], r[3], fmt(r[4]), fmt(r[5]), fmt(r[6]), r[7]]) }] });
  dlBin(fname('Aktivitet ' + base) + '.pdf', u8, 'application/pdf');
  audit(`Eksport PDF per aktivitetin ${a ? a.name : 'grupi'} (${docs.length} dokumente)`); save();
  toast(`PDF me ${docs.length} dokumente (${(u8.length / 1024).toFixed(0)} KB).`);
  return docs.length;
}
