/* =========================================================
   5.6 FILTRA TË AVANCUAR (të përbashkët për Dokumentet & Raportet)
   ========================================================= */
/* --- çdo dokument, nga çdo burim, ka operator/orë/qytet (për filtrat & raportet) --- */
const OPS0 = ['Arben D.', 'Elona K.', 'Gazmend P.', 'Suela M.', 'Fatjon R.'];
function docNorm(d) {
  const h = [...String(d.id || d.fic || '')].reduce((t, c) => t + c.charCodeAt(0), 0);
  if (!d.operator) d.operator = d.source === 'manual' ? 'ti (admin)' : OPS0[h % OPS0.length];
  if (!d.time) { d.time = String(8 + h % 9).padStart(2, '0') + ':' + String((h * 3) % 4 * 15).padStart(2, '0'); d.hour = +d.time.slice(0, 2) }
  if (d.city === undefined) d.city = '—';
  if (d.segment === undefined) d.segment = '—';
  if (d.expense_cat === undefined && d.kind === 'expense') d.expense_cat = 'Tjera';
  return d;
}

const ADV0 = () => ({ mo: 'all', from: '', to: '', amin: '', amax: '', vat: 'all', st: 'all', co: 'all', act: 'all', wh: 'all', op: 'all', conf: 'all', kw: '', min: '' });
const ADVKEYS = Object.keys(ADV0());
function advGet(v) {
  if (!S.adv) S.adv = { docs: ADV0(), rep: ADV0() };
  if (!S.adv[v]) S.adv[v] = ADV0();
  if (!S.advOpen) S.advOpen = { docs: false, rep: false };
  const a = S.adv[v];
  a._n = ADVKEYS.filter(k => k !== 'min' && a[k] !== '' && a[k] !== 'all').length;   // 0 = pa filtrë shtesë → pa punë për motorin
  return a;
}
function advN(v) { return advGet(v)._n; }
function advMin(v) { return +advGet(v).min || 0; }
const vatOf = r => r.vat_rate != null ? +r.vat_rate : (r.total_wo_vat ? Math.round((r.vat || 0) / r.total_wo_vat * 100) : 0);
const rowDate = r => r.date || r.occurred_on || r.received_on || r.start || '';
const rowAmt = r => r.amount != null ? +r.amount : (r.total_wo_vat != null ? +r.total_wo_vat : 0);
const advOp = r => String(r.operator || r.received_by || r.who || '—');
function advPass(r, a) {
  if (!a) return true;
  const d = rowDate(r);
  if (a.mo !== 'all' && (!d || d.slice(0, 7) !== a.mo)) return false;
  if (a.from && (!d || d < a.from)) return false;
  if (a.to && (!d || d > a.to)) return false;
  const v = rowAmt(r);
  if (a.amin && !(v >= +a.amin)) return false;
  if (a.amax && !(v <= +a.amax)) return false;
  if (a.vat !== 'all' && String(vatOf(r)) !== a.vat) return false;
  if (a.st !== 'all' && r.status !== a.st) return false;
  if (a.co !== 'all' && r.company_id && r.company_id !== a.co) return false;
  if (a.act !== 'all' && r.activity_id && r.activity_id !== a.act) return false;
  if (a.wh !== 'all' && r.warehouse_id && r.warehouse_id !== a.wh) return false;
  if (a.op !== 'all' && advOp(r) !== a.op) return false;
  if (a.conf === 'low' && !(+r.confidence < 0.9)) return false;
  if (a.conf === 'ok' && !(r.confidence == null || +r.confidence >= 0.97)) return false;
  if (a.kw && a.kw.trim()) {
    const s = a.kw.toLowerCase().trim();
    const hay = [r.supplier, r.customer, r.article_name, r.name, r.inv_num, r.fic, r.description, r.out, r.product, advOp(r), r.action, r.city, r.segment]
      .concat(r.counterparty ? [r.counterparty.name, r.counterparty.nipt] : [])
      .concat(r.items ? r.items.map(x => x.name) : []).filter(Boolean).join(' ¤ ').toLowerCase();
    if (!hay.includes(s)) return false;
  }
  return true;
}
function advSql(v) {
  const a = advGet(v), q = "'", o = [];
  const sq = s => q + String(s).replace(/'/g, "''") + q;
  if (a.mo !== 'all') o.push('date between ' + sq(a.mo + '-01') + ' and ' + sq(a.mo + '-31'));
  if (a.from) o.push('date >= ' + sq(a.from));
  if (a.to) o.push('date <= ' + sq(a.to));
  if (a.amin) o.push('total_wo_vat >= ' + (+a.amin));
  if (a.amax) o.push('total_wo_vat <= ' + (+a.amax));
  if (a.vat !== 'all') o.push('round(vat / nullif(total_wo_vat,0) * 100) = ' + (+a.vat));
  if (a.st !== 'all') o.push('status = ' + sq(a.st));
  if (a.co !== 'all') o.push('company_id = ' + sq(a.co));
  if (a.act !== 'all') o.push('activity_id = ' + sq(a.act));
  if (a.wh !== 'all') o.push('warehouse_id = ' + sq(a.wh));
  if (a.op !== 'all') o.push('operator = ' + sq(a.op));
  if (a.conf === 'low') o.push('confidence < 0.9');
  if (a.conf === 'ok') o.push('confidence >= 0.97');
  if (a.kw && a.kw.trim()) { const s = '%' + a.kw.trim().replace(/[%_']/g, '') + '%'; o.push("(counterparty_name ilike " + sq(s) + " or inv_num ilike " + sq(s) + " or fic ilike " + sq(s) + " or description ilike " + sq(s) + ')'); }
  return o;
}
function advLabel(k, a) {
  const V = { mo: 'muaj', from: 'nga', to: 'deri', amin: 'min', amax: 'max', vat: 'TVSH', st: 'status', co: 'kompani', act: 'aktivitet', wh: 'magazinë', op: 'operator', conf: 'besim', kw: 'fjalë' };
  return V[k] || k;
}
function advBar(v) {
  const a = advGet(v);
  const sel = (k, lbl, list, all) => `<label class="fl"><span>${lbl}</span><select onchange="advSet('${v}','${k}',this.value)">
    <option value="all"${a[k] === 'all' ? ' selected' : ''}>${all || 'Të gjitha'}</option>
    ${list.map(o => `<option value="${esc(String(o[0]))}"${String(a[k]) === String(o[0]) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select></label>`;
  const inp = (k, lbl, ph, type) => `<label class="fl"><span>${lbl}</span><input type="${type || 'text'}" value="${esc(a[k])}" placeholder="${ph}"
    onchange="advSet('${v}','${k}',this.value)" onkeydown="if(event.key==='Enter'){advSet('${v}','${k}',this.value)}"></label>`;
  const ops = [...new Set(S.docs.map(d => d.operator).filter(Boolean))].sort().map(o => [o, o]);
  const pre = (n, l) => `<button class="chip" onclick="advPreset('${v}','${n}')">${l}</button>`;
  const n = advN(v);
  return `<div class="adv">
    <div class="advrow">
      ${sel('mo', 'Muaji', MONTHS.map(m => [m, MONTH_NAME[m] || m]), 'Çdo muaj')}
      ${sel('st', 'Statusi', [['posted', 'Regjistruar'], ['review', 'Për shqyrtim'], ['rejected', 'Refuzuar']], 'Çdo status')}
      ${inp('from', 'Nga data', '2026-11-01', 'date')}
      ${inp('to', 'Deri më', '2026-11-26', 'date')}
      ${inp('amin', 'Vlera min (L)', '0', 'number')}
      ${inp('amax', 'Vlera max (L)', 'pa kufi', 'number')}
      ${sel('vat', 'Norma TVSH', [['20', '20%'], ['9', '9%'], ['0', 'pa TVSH / 0%']], 'Çdo normë')}
      ${sel('conf', 'Besimi i nxjerrjes', [['low', 'nën 90%'], ['ok', '≥97%']], 'Çdo nivel')}
    </div>
    <div class="advrow">
      ${sel('co', 'Kompania', COMPANIES.map(c => [c.id, c.name]), 'Të gjitha')}
      ${sel('act', 'Aktiviteti', ACTIVITIES.map(x => [x.id, x.name]), 'Të gjitha')}
      ${sel('wh', 'Magazina', WAREHOUSES.map(w => [w.id, w.name]), 'Të gjitha')}
      ${sel('op', 'Operatori / kasieri', ops, 'Të gjithë')}
      ${inp('kw', 'Fjalë kyçe (pala, nr., FIC, artikull)', 'Alba-Food, 4471, 860…')}
    </div>
    <div class="advrow sp2">
      <div class="chips">${pre('month', 'Ky muaj')}${pre('week', '7 ditët')}${pre('q', 'Të 3 muajt')}${pre('big', 'Mbi 100 mijë L')}${pre('lowconf', 'Dyshime (besim nën 90%)')}${n ? `<button class="chip ghost" onclick="advClear('${v}')">✕ Pastro filtrat (${n})</button>` : ''}</div>
      <label class="fl inline"><span>Shfaq vetëm rreshtat ku masa kryesore është ≥</span><input type="number" value="${esc(a.min)}" placeholder="p.sh. 100000" onchange="advSet('${v}','min',this.value)"></label>
    </div></div>`;
}
function advSet(v, k, val) { advGet(v)[k] = val; advGet(v); S.advOpen[v] = true; save(); render(); }
function advClear(v) { S.adv = S.adv || { docs: ADV0(), rep: ADV0() }; S.adv[v] = ADV0(); advGet(v); save(); render(); }
function advToggle(v) { S.advOpen = S.advOpen || { docs: false, rep: false }; S.advOpen[v] = !S.advOpen[v]; save(); render(); }
function advPreset(v, name) {
  const b = ADV0();
  if (name === 'month') b.mo = CUR_MONTH;
  else if (name === 'week') { b.from = addDays(TODAY, -6); b.to = TODAY; }
  else if (name === 'q') { b.from = MONTHS[0] + '-01'; b.to = TODAY; }
  else if (name === 'big') b.amin = '100000';
  else if (name === 'lowconf') { b.conf = 'low'; }
  S.adv = S.adv || { docs: ADV0(), rep: ADV0() }; S.adv[v] = b; advGet(v); S.advOpen[v] = true; save(); render();
}

/* =========================================================
   5.7 GJITËSJA E PËRGJITHSHME (⌘K / Ctrl+K)
   ========================================================= */
let FINDHITS = [];
function findHits(qRaw) {
  const q = (qRaw || '').trim().toLowerCase();
  const A = []; const CAP = { 'Pamje': 5, 'Dokumente': 8, 'Pranime malli': 4, 'Artikuj': 6, 'Partnerë': 6, 'Raporte': 8, 'Dimensione': 6 };
  const add = (g, icon, label, sub, fn) => { if ((A.filter(x => x.g === g).length | 0) < (CAP[g] || 6)) A.push({ g, icon, label, sub, fn }); };
  const hit = (s, q) => { if (!q) return true; const hay = String(s).toLowerCase(); return q.split(/\s+/).filter(Boolean).every(w => hay.includes(w)) };
  const rank = (s, q) => { s = String(s).toLowerCase(); return !q ? 0 : (s.startsWith(q) ? 0 : s.split(/[\s,.-]+/).some(w => w.startsWith(q)) ? 1 : 2); };
  for (const v of VIEWS) if (hit(v.label, q)) add('Pamje', v.label.trim().split(' ')[0], v.label.replace(/^\S+\s/, ''), 'hap pamjen', () => { closeModal(); go(v.id); });
  const docs = scopeDocs({}).concat(S.docs.filter(d => d.status === 'rejected'));
  const ds = docs.map(d => ({ d, hay: [d.counterparty.name, d.counterparty.nipt, d.inv_num, d.fic, d.description, d.date, kindLbl(d.kind), d.segment, d.city, d.expense_cat, d.operator, String(Math.round(d.total)), (d.items || []).map(i => i.name).join(' ')].filter(Boolean).join(' ¤ ').toLowerCase() }))
    .filter(x => hit(x.hay, q))
    .sort((a, b) => (rank(a.d.counterparty.name, q) - rank(b.d.counterparty.name, q)) || (a.d.date < b.d.date ? 1 : -1));
  for (const x of ds.slice(0, 60)) add('Dokumente', x.d.kind === 'sale' ? '🧾' : x.d.kind === 'purchase' ? '📥' : '💸', esc(x.d.counterparty.name),
    esc(`${x.d.date} · ${x.d.inv_num} · ${fmt(x.d.total)} · ${(act(x.d.activity_id) || { name: '—' }).name}`), () => { closeModal(); showDoc(x.d.id); });
  for (const r of scopeReceipts()) {
    const names = (r.lines || []).map(l => l.name).join(', ');
    if (!hit(r.supplier.name + ' ' + r.date + ' ' + names + ' ' + r.id, q)) continue;
    add('Pranime malli', '📦', esc(r.supplier.name), esc(`${r.id} · ${r.date} · ${r.match === 'ok' ? 'përputhet me faturën' : r.match === 'diff' ? 'sasi e ndryshme' : 'pa faturë'} · ${names.slice(0, 60)}`),
      () => { closeModal(); go('match'); if (r.document_id) showDoc(r.document_id); else toast('Pranimi ' + r.id + ' pret faturën — lista e përjashtimeve u hap.'); });
  }
  for (const a of (S.articles || [])) {
    if (!hit(a.name + ' ' + (a.barcode || '') + ' ' + (a.cat || ''), q)) continue;
    const st = stockRows().filter(r => r.name === a.name).reduce((t, r) => t + r.qty, 0);
    add('Artikuj', '🏷', esc(a.name), esc(`${a.cat} · gjendja ${st} ${a.unit} · kosto ${fmt(a.std)}`), () => { closeModal(); showArticle(a.id); });
  }
  const P = new Map();
  for (const d of scopeDocs({})) {
    const k = d.counterparty.name; const o = P.get(k) || { name: k, nipt: d.counterparty.nipt, n: 0, v: 0, open: 0, sale: d.kind === 'sale', last: '' };
    o.n++; o.v += d.total_wo_vat; if (!d.paid) o.open += d.total; if (d.date > o.last) o.last = d.date; P.set(k, o);
  }
  [...P.values()].sort((a, b) => b.v - a.v).forEach(o => {
    if (!hit(o.name + ' ' + (o.nipt || ''), q)) return;
    add('Partnerë', o.sale ? '🧾' : '🏭', esc(o.name), esc(`${o.n} dokumente · ${fmt(o.v)} · ${o.nipt ? 'NIPT ' + o.nipt : 'pa NIPT'}`), () => { closeModal(); showPartner(o.name); });
  });
  if (q.length >= 2) {
    for (const r of REPORTS) {
      if (!hit(r.title + ' ' + (r.note || ''), q)) continue;
      const cl = (CATS.find(c => c[0] === r.cat) || ['', '']);
      add('Raporte', '📈', esc(r.title), esc(`${cl[1].replace(/^\S+\s/, '')} · ${r.id.toUpperCase()}`), () => { closeModal(); setRepCat(r.cat); setRep(r.id); go('reports'); });
    }
  }
  for (const w of WAREHOUSES) if (hit(w.name, q)) add('Dimensione', '🏬', esc(w.name), 'magazinë e ' + (co(w.company_id) || { name: '' }).name, () => { closeModal(); advSet('docs', 'wh', w.id); go('inbox'); });
  for (const x of ACTIVITIES) if (hit(x.name, q)) add('Dimensione', '🏢', esc(x.name), 'aktivitet i regjistruar · NACE ' + (x.nace || '—'), () => { closeModal(); setActivity(x.id); go('dash'); });
  return A;
}
function findRender(q) {
  const host = document.getElementById('fres'); if (!host) return;
  FINDHITS = findHits(q);
  if (!FINDHITS.length) { host.innerHTML = `<div class="empty">Asnjë përputhje — kërkoni me emër palë, numër fature, FIC, artikull ose emër raporti.</div>`; return; }
  let g = '', out = '';
  FINDHITS.forEach((h, i) => {
    if (h.g !== g) { g = h.g; out += `<div class="grp">${g} · ${FINDHITS.filter(x => x.g === g).length}</div>`; }
    out += `<div class="hit${i === 0 ? ' on' : ''}" onclick="findGo(${i})"><span class="ic">${h.icon}</span><div class="t"><b>${h.label}</b><div class="mini muted">${h.sub}</div></div><span class="kbd">↵</span></div>`;
  });
  host.innerHTML = out;
}
function findGo(i) { const h = FINDHITS[i]; if (h && h.fn) h.fn(); }
function findKey(e) {
  const hs = [...document.querySelectorAll('#fres .hit')];
  if (e.key === 'Escape') { closeModal(); return; }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    let i = hs.findIndex(h => h.classList.contains('on'));
    i = Math.max(0, Math.min(hs.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)));
    hs.forEach(h => h.classList.remove('on')); if (hs[i]) { hs[i].classList.add('on'); hs[i].scrollIntoView({ block: 'nearest' }); }
    e.preventDefault(); return;
  }
  if (e.key === 'Enter') { const on = document.querySelector('#fres .hit.on'); (on || hs[0]) && (on || hs[0]).click(); }
}
function openFind(pref) {
  openModal(`<div class="findtop"><input id="fq" autocomplete="off" placeholder="Gjej: furnitor · numër fature · FIC · artikull · magazinë · raport…"
    oninput="findRender(this.value)" onkeydown="findKey(event)"><span class="mini muted">↑↓ lëviz · ↵ hap · Esc mbyll</span></div><div class="fres" id="fres"></div>`);
  setTimeout(() => { const i = document.getElementById('fq'); if (i) { i.value = pref || ''; findRender(i.value); i.focus(); } }, 0);
}
function showArticle(id) {
  const a = (S.articles || []).find(x => x.id === id); if (!a) { toast('Artikulli nuk është më në listë'); return; }
  const st = stockRows().filter(r => r.name === a.name);
  const tot = st.reduce((t, r) => t + r.qty, 0);
  const sales = [], buys = [];
  for (const d of scopeDocs({})) for (const it of (d.items || [])) if (it.name === a.name) (d.kind === 'sale' ? sales : d.kind === 'purchase' ? buys : sales).push({ d, it });
  const pr = sales.map(x => x.it.unit_price), pb = buys.map(x => x.it.unit_price);
  const bs = (S.batches || []).filter(b => b.article_name === a.name).sort((x, y) => x.expiry < y.expiry ? -1 : 1).slice(0, 6);
  const avg = pr.length ? pr.reduce((t, x) => t + x, 0) / pr.length : 0;
  const tbl = (head, rows) => `<h4>${head.h}</h4>${rows.length ? `<table><tr>${head.c.map(c => `<th${head.n ? ' class="num"' : ''}>${c}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((c, i) => `<td${i >= head.k ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</table>` : `<p class="small muted">${head.e}</p>`}`;
  openModal(`<div class="flex sp"><h2 style="margin:0">${esc(a.name)}</h2><span class="tag t-ok">${esc(a.cat)}</span></div>
  <div class="kv" style="margin-top:10px"><b>Njësia</b><span>${esc(a.unit)}</span><b>Barcode</b><span class="mono">${esc(a.barcode || '—')}</span>
  <b>Gjendja</b><span><span class="${tot < 0 ? 'neg' : ''}">${String(tot).replace('-', '−')} ${esc(a.unit)}</span> · vlera ${fmt(st.reduce((t, r) => t + (r.value > 0 ? r.value : 0), 0))}${tot < 0 ? ` <span class="mini neg">shitje pa hyrje të regjistruar</span>` : ''}</span>
  <b>Çmimi mesatar i shitjes</b><span>${avg ? fmt(avg) : '—'}${a.std ? ' · marzhi ' + Math.round((avg - a.std) / avg * 100) + '%' : ''}</span>
  <b>Lëvizje</b><span>${sales.length} shitje · ${buys.length} blerje</span><b>Rifreskim</b><span>${a.shelf || '—'} ditë</span></div>
  ${tbl({ h: 'Në magazinat', c: ['Magazina', 'Gjendja', 'Vlera', 'Lëvizja e fundit'], k: 1, e: 'Asnjë lëvizje për këtë artikull.', },
    st.map(r => [esc((wh(r.wh) || { name: r.wh }).name), String(r.qty).replace('-', '−') + ' ' + esc(a.unit), fmt(r.value || 0), r.last || '—']))}
  ${bs.length ? tbl({ h: 'Lote & skadenca', c: ['Loti', 'Pranimi', 'Sasia', 'Skadon', 'Gjendja'], k: 2 },
    bs.map(b => [`<span class="mono">${esc(b.id)}</span>`, b.received_on, b.qty, `${b.expiry} <span class="mini muted">${b.expiry < TODAY ? 'e skaduar për ' + daysAgo(b.expiry) + ' ditë' : 'për ' + (0 - daysAgo(b.expiry)) + ' ditë'}</span>`, fmt(b.qty * b.unit_cost)])) : ''}
  ${(sales.length || buys.length) ? tbl({ h: 'Dokumente të fundit', c: ['Data', 'Pala', 'Nr.', 'Sasia', 'Vlera'], k: 2 },
    (sales.length ? sales : buys).slice(0, 8).map(x => [x.d.date, esc(x.d.counterparty.name), `<span class="mono">${esc(x.d.inv_num)}</span>`, x.it.qty, fmt(x.it.line_total)])) : ''}
  <div class="flex" style="margin-top:14px;justify-content:flex-end">
    <button class="btn sm" onclick="closeModal();advClear('docs');advSet('docs','kw',${esc(JSON.stringify(a.name))});go('inbox')">📥 Dokumentet me këtë artikull</button>
    <button class="btn sm" onclick="closeModal();go('stock')">📦 Gjendja e stokut</button>
    <button class="btn primary" onclick="closeModal()">Mbyll</button></div>`);
}
function showPartner(name) {
  const docs = scopeDocs({}).filter(d => d.counterparty.name === name).sort((a, b) => a.date < b.date ? 1 : -1);
  if (!docs.length) { toast('Asnjë dokument për këtë partner në skopin aktual'); return; }
  const byM = {};
  let open = 0, over = 0;
  for (const d of docs) { const m = monthOf(d.date); const o = byM[m] = byM[m] || { n: 0, wo: 0, vat: 0 }; o.n++; o.wo += d.total_wo_vat; o.vat += d.vat; if (!d.paid) open += d.total; if (!d.paid && d.pay_deadline && d.pay_deadline < TODAY) over += d.total; }
  const arts = {};
  for (const d of docs) for (const it of (d.items || [])) { const o = arts[it.name] = arts[it.name] || { q: 0, v: 0 }; o.q += it.qty; o.v += it.line_total; }
  const top = Object.entries(arts).sort((a, b) => b[1].v - a[1].v).slice(0, 6);
  const nipt = docs[0].counterparty.nipt;
  open = Math.round(open), over = Math.round(over);
  openModal(`<div class="flex sp"><h2 style="margin:0">${esc(name)}</h2><span class="mono small muted">NIPT ${esc(nipt || '— pa NIPT → pa TVSH të zbritshme')}</span></div>
  <div class="kv" style="margin-top:10px"><b>Dokumente</b><span>${docs.length}</span><b>Vlera (pa TVSH)</b><span>${fmt(docs.reduce((t, d) => t + d.total_wo_vat, 0))}</span>
  <b>E hapura (pa pagesë)</b><span>${fmt(open)}${over ? ` · <span class="neg">${fmt(over)} pas afatit</span>` : ''}</span><b>Fatura e fundit</b><span>${docs[0].date} · ${esc(docs[0].inv_num)}</span>
  <b>Lloji</b><span>${docs.every(d => d.kind === 'sale') ? 'klient' : docs.every(d => d.kind !== 'sale') ? 'furnitor' : 'klient & furnitor'}${docs.some(d => d.intercompany) ? ' · me fatura brenda grupit' : ''}</span>
  <b>Besimi mesatar i nxjerrjes</b><span>${Math.round(docs.reduce((t, d) => t + (d.confidence == null ? 1 : d.confidence), 0) / docs.length * 100)}%</span></div>
  <h4>Muajve</h4><table><tr><th>Muaji</th><th class="num">Dokumente</th><th class="num">Pa TVSH</th><th class="num">TVSH</th></tr>
  ${MONTHS.filter(m => byM[m]).map(m => `<tr><td>${MONTH_NAME[m] || m}</td><td class="num">${byM[m].n}</td><td class="num">${fmt(byM[m].wo)}</td><td class="num">${fmt(byM[m].vat)}</td></tr>`).join('')}</table>
  ${top.length ? `<h4>Artikujt kryesorë</h4><table><tr><th>Artikulli</th><th class="num">Sasia</th><th class="num">Vlera</th></tr>
  ${top.map(([n, o]) => `<tr><td>${esc(n)}</td><td class="num">${o.q}</td><td class="num">${fmt(o.v)}</td></tr>`).join('')}</table>` : ''}
  <h4>10 dokumentet e fundit</h4><table><tr><th>Data</th><th>Lloji</th><th>Nr.</th><th class="num">Total</th><th>Statusi</th></tr>
  ${docs.slice(0, 10).map(d => `<tr class="clickable" onclick="closeModal();showDoc('${d.id}')"><td class="mono">${d.date}</td><td>${kindLbl(d.kind)}</td><td class="mono">${esc(d.inv_num)}</td><td class="num">${fmt(d.total)}</td><td>${stTag(d)}</td></tr>`).join('')}</table>
  <div class="flex" style="margin-top:14px;justify-content:flex-end">
    <button class="btn sm" onclick="closeModal();advClear('docs');advSet('docs','kw',${esc(JSON.stringify(name))});go('inbox')">📥 Filtroni dokumentet</button>
    <button class="btn sm" onclick="closeModal();go('suppliers')">🏭 Te furnitorët</button>
    <button class="btn primary" onclick="closeModal()">Mbyll</button></div>`);
}
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openFind(); }
});
