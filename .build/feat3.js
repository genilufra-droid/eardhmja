/* ---------- burim i vetëm i të dhënave për pamjen, Excel-in dhe PDF-in e Dokumenteve ---------- */
function inboxRows() {
  let docs = scopeDocs({}).concat(S.docs.filter(d => d.status === 'rejected' && (S.companyId === 'all' || d.company_id === S.companyId)));
  docs = docs.filter(d => (inboxFilter.kind === 'all' || d.kind === inboxFilter.kind) && (inboxFilter.source === 'all' || d.source === inboxFilter.source) && inboxHayOk(d) && advPass(d, advGet('docs')));
  const k = inboxSort.k, sd = inboxSort.d;
  const val = x => k === 'total' ? x.total : k === 'wo' ? x.total_wo_vat : k === 'conf' ? (x.confidence == null ? 1 : x.confidence) : k === 'cp' ? String(x.counterparty.name).toLowerCase() : x.date;
  docs.sort((a, b) => { const A = val(a), B = val(b); return (A < B ? -1 : A > B ? 1 : 0) * sd || (a.id < b.id ? -1 : 1) });
  return docs;
}
const DOC_COLS = ['Data', 'Lloji', 'Pala', 'NIPT', 'Nr. fature', 'FIC', 'Aktiviteti', 'Magazina', 'Burimi', 'Pa TVSH', 'TVSH', 'Total', 'Besimi', 'Statusi', 'Paguar', 'Afat pagese', 'Operatori'];
const docKindLbl = k => k === 'sale' ? 'Shitje' : k === 'purchase' ? 'Blerje' : 'Shpenzim';
function docRowsXlsx(d) {
  return d.map(x => [x.date, docKindLbl(x.kind), x.counterparty.name, x.counterparty.nipt || '', x.inv_num, x.fic || '', (act(x.activity_id) || { name: '—' }).name, (wh(x.warehouse_id) || { name: '—' }).name, x.source, x.total_wo_vat, x.vat, x.total, x.confidence == null ? '' : Math.round(x.confidence * 100) + '%', x.status === 'posted' ? 'Regjistruar' : x.status === 'review' ? 'Për shqyrtim' : 'Refuzuar', x.paid ? 'po' : 'jo', x.pay_deadline || '', x.operator || '']);
}
function xlsxDocs() {
  const d = inboxRows();
  const n = xlsxRows('Dokumente ' + TODAY, DOC_COLS, docRowsXlsx(d), [null, null, null, null, null, null, null, null, null, XF.L, XF.L, XF.L, null, null, null, null, null]);
  toast(`${n} dokumente në Excel — me ${d.reduce((t, x) => t + (x.items || []).length, 0)} rreshta artikuj të numëruar nga e njëjta listë.`);
}
function pdfDocsT() {
  const d = inboxRows();
  const rows = d.map(x => [x.date, docKindLbl(x.kind), x.counterparty.name, x.inv_num, fmt(x.total_wo_vat), fmt(x.vat), fmt(x.total), x.status === 'posted' ? 'regjistruar' : x.status === 'review' ? 'per shqyrtim' : 'refuzuar']);
  const b = pdfDocs(`Dokumente ${TODAY} — lista e filtruar (${d.length})`, ['Data', 'Lloji', 'Pala', 'Nr.', 'Pa TVSH', 'TVSH', 'Total', 'Statusi'], rows, 4);
  toast(`PDF me ${d.length} rreshta (${(b / 1024).toFixed(0)} KB) — printoni ose ruani.`);
}
/* ---------- kontaktet & radha e dërgesave ---------- */
let WA_NAMES = [];
function waSeed() {
  S.contacts = S.contacts || {}; S.waSent = S.waSent || {}; S.iban = S.iban || {};
  const names = new Set(); for (const d of S.docs) names.add(d.counterparty.name);
  for (const n of names) if (!S.contacts[n]) { const h = [...n].reduce((t, c) => t + c.charCodeAt(0), 0); S.contacts[n] = { phone: '3556' + (8 + h % 2) + String(100 + h % 900) + String(1000 + (h * 37) % 9000), note: '' } }
  return Object.keys(S.contacts).length;
}
function waSetPhoneI(i, v) { const n = WA_NAMES[i]; if (!n) return; waSetPhone(n, v) }
function waIban(cid, v) { S.iban = S.iban || {}; S.iban[cid] = v.replace(/\s+/g, ' ').trim(); audit(`IBAN-i i ${(co(cid) || { name: cid }).name} u përditësua`); save(); toast('IBAN-i u ruajt (futet në mesazhe & në PDF).') }
function waTel(name) { const p = waPhone(name); return p ? waFmt(p) : '' }
function waLink(doc, label) {
  const sent = (S.waSent || {})[doc.id];
  return `<button class="btn sm primary" title="Merr faturën fiskale nga easyPos (Self Care) dhe jepe për WhatsApp — skedari nuk vizatohet këtu kur easyPos e ka dokumentin" onclick="waSendDoc('${doc.id}',event)">📲 ${label || 'WhatsApp'}</button><a class="btn sm ghost" target="_blank" rel="noopener" title="Pa dokument, vetëm mesazhi" href="${waHref(doc)}" onclick="waMark('${doc.id}','${waEsc(doc.counterparty.name)}')">✉️ Vetëm tekst</a>${sent ? `<span class="mini muted">hapur ${sent}</span>` : ''}`;
}
const waEsc = s => String(s).replace(/[^\w ¤.-]/g, '').replace(/'/g, '').slice(0, 40);
function vWa() {
  waSeed();
  const q = waQueue();
  const sent = S.waSent || {};
  const openVal = q.open.reduce((t, d) => t + d.total, 0);
  const lateVal = q.late.reduce((t, d) => t + d.total, 0);
  WA_NAMES = [...new Set(q.open.map(d => d.counterparty.name).concat(q.orph.map(r => r.supplier.name)))];
  const tel = name => { const i = WA_NAMES.indexOf(name); const c = S.contacts[name] || { phone: '' }; return `<input value="${esc(waFmt(c.phone))}" placeholder="+355…" onchange="waSetPhoneI(${i},this.value)" style="width:104px;padding:4px 6px;border:1px solid var(--line);border-radius:6px;font-size:12px">` };
  const st = d => d.paid ? '<span class="tag t-ok">e paguar</span>' : d.pay_deadline < TODAY ? '<span class="tag t-bad">VONË ' + daysAgo(d.pay_deadline) + ' ditë</span>' : '<span class="tag t-warn">në afat ' + d.pay_deadline + '</span>';
  return `<div class="grid g4">
    <div class="card kpi"><div class="lbl">Fatura shitjeje të hapura</div><div class="val">${q.open.length}</div><div class="d">${fmt(openVal)} për t'u arkëtuar</div></div>
    <div class="card kpi"><div class="lbl">E vonuara (pas afatit)</div><div class="val">${q.late.length}</div><div class="d">${fmt(lateVal)} · kujtese → WhatsApp</div></div>
    <div class="card kpi"><div class="lbl">Pranime pa faturë</div><div class="val">${q.orph.length}</div><div class="d">kërkesë te furnitori me një prekje</div></div>
    <div class="card kpi"><div class="lbl">Të dërguara nga kjo pajisje</div><div class="val">${Object.keys(sent).length}</div><div class="d">gjurmë në audit_log</div></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Llogaria e bankës (vjen në mesazh &amp; në PDF) <span class="sub">editable</span></h3>
    <div class="flex" style="gap:14px;flex-wrap:wrap">${COMPANIES.map(c => `<label class="fl"><span>${esc(c.name)}</span><input value="${esc(S.iban[c.id] || '')}" placeholder="AL00 0000 0000 0000 0000 0000 000" onchange="waIban('${c.id}',this.value)" style="min-width:280px;padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12.5px;font-family:var(--mono,monospace)"></label>`).join('')}</div>
    <div class="mini muted" style="margin-top:6px">Numrat e kontaktit ruhen këtu (editable) dhe përdoren nga linku <span class="mono">wa.me</span>; pa numër, WhatsApp kërkon vetë kontaktin.</div></div>
  <div class="card" style="margin-top:14px"><h3>Kanali fiskal (easyPos Self Care) <span class="sub">skedari që shkon në WhatsApp vjen nga easyPos, nuk vizatohet këtu</span></h3>
    <div class="flex" style="gap:14px;flex-wrap:wrap">
      <label class="fl"><span>Base URL i Cloud API</span><input value="${esc(fiskCfg().base)}" placeholder="https://cloud.easypos.al" onchange="fiskSet('base',this.value)" style="min-width:220px;padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12.5px;font-family:var(--mono,monospace)"></label>
      <label class="fl"><span>Token (Authorization: Bearer)</span><input value="${esc(fiskCfg().token)}" placeholder="pa token = dokumenti gjenerohet këtu" onchange="fiskSet('token',this.value)" style="min-width:190px;padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12.5px;font-family:var(--mono,monospace)"></label>
      <label class="fl"><span>Formati i dokumentit</span><select onchange="fiskSet('pdfType',this.value)" style="padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12.5px">${FISK_TYPES.map(t=>`<option value="${t[0]}" ${fiskCfg().pdfType===t[0]?'selected':''}>${esc(t[1])}</option>`).join('')}</select></label>
    </div>
    <div class="mini muted" style="margin-top:8px">Kërkesa: <span class="mono">POST {base}/fiscalisation-service/v1/invoice/pdf</span> me trupin <span class="mono">{ iic, pdfType, lang }</span> → dokumenti base64 siç e lëshon easyPos. Pa token, pa rrjet ose pa IIC, fatura A4 gjenerohet këtu me elementët e detyrueshëm të DPT-së (NIVF/NSLF, normat e TVSH-së, QR verifikimi) — formati vjen nga standardi, jo nga shija.</div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Kujtesa për pagesa — klientë</h3>
    <table><tr><th>Data</th><th>Klienti</th><th>Numri</th><th>Nr.</th><th class="num">Total</th><th>Afati</th><th>Veprimi</th></tr>
    ${q.open.length ? q.open.slice(0, 40).map(d => `<tr><td class="mono">${d.date}</td><td><b>${esc(d.counterparty.name)}</b><div class="mini muted mono">${esc(d.counterparty.nipt || 'pa NIPT')}</div></td><td>${tel(d.counterparty.name)}</td><td class="mono">${esc(d.inv_num)}</td><td class="num"><b>${fmt(d.total)}</b></td><td>${st(d)}</td><td>${waLink(d)}<button class="btn sm ghost" onclick="pdfInvoice('${d.id}')">📄 PDF</button></td></tr>`).join('')
      : '<tr><td colspan="7" class="empty">Asnjë faturë e hapur — të gjitha shitjet janë arkëtuar.</td></tr>'}
    </table></div>
  <div class="card" style="margin-top:14px"><h3>Kërkesa për fatura që mungojnë — furnitorë</h3>
    <table><tr><th>Pranimi</th><th>Furnitori</th><th>Numri</th><th>Artikuj</th><th>Veprimi</th></tr>
    ${q.orph.length ? q.orph.map(r => { const i = WA_NAMES.indexOf(r.supplier.name); return `<tr><td class="mono">${r.id} · ${r.date}</td><td><b>${esc(r.supplier.name)}</b></td><td><input value="${esc(waFmt((S.contacts[r.supplier.name] || {}).phone))}" placeholder="+355…" onchange="waSetPhoneI(${i},this.value)" style="width:104px;padding:4px 6px;border:1px solid var(--line);border-radius:6px;font-size:12px"></td><td class="small">${(r.lines || []).map(l => `${esc(l.name)} × ${rq(l)} ${(l.unit || 'copë')}`).join('<br>')}</td><td><a class="btn sm primary" target="_blank" rel="noopener" href="${waReceiptHref(r)}" onclick="waMark('${r.id}','${waEsc(r.supplier.name)}')">📲 Kërko faturën</a><button class="btn sm ghost" onclick="go('match')">🔗 Te match</button></td></tr>` }).join('')
      : '<tr><td colspan="5" class="empty">Çdo pranim ka faturën përballë.</td></tr>'}
    </table>
    <div class="mini muted" style="margin-top:8px">Mesazhi përmban pranimin, artikujt dhe të dhënat e kompanisë — fatura që mbërrit pastaj futet vetë nga CIS.</div></div>`;
}
function waStatementHref(name) {
  const docs = scopeDocs({}).filter(d => d.counterparty.name === name && !d.paid);
  const cid = S.companyId === 'all' ? (docs[0] ? docs[0].company_id : 'c1') : S.companyId;
  const c = co(cid) || { name: '—', nipt: '' };
  const tot = docs.reduce((t, d) => t + d.total, 0);
  const L = [`Përshëndetje, ${name}!`, `Përmbledhje e faturave të paarkëtuara (${docs.length}):`];
  docs.slice(0, 8).forEach(d => L.push(`· ${d.inv_num} · ${d.date} · ${fmt(d.total)}${d.pay_deadline ? ' · afati ' + d.pay_deadline + (d.pay_deadline < TODAY ? ' (VONË)' : '') : ''}`));
  if (docs.length > 8) L.push(`· +${docs.length - 8} të tjera`);
  L.push(`Totali: ${fmt(tot)}`);
  const iban = (S.iban || {})[cid]; if (iban) L.push(`Pagesa në ${iban}`);
  L.push(`${c.name}${c.nipt ? ' · NIPT ' + c.nipt : ''}`);
  return `https://wa.me/${waPhone(name) || ''}?text=${encodeURIComponent(L.filter(x => x !== '').join('\n'))}`;
}
