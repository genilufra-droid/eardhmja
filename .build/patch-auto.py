#!/usr/bin/env python3
"""Qendra e automatizimeve (pamja 17): motor rregullash që kryen punën e ekonomistit,
juristit dhe magazinierit mbi të dhënat aktuale, me pragun e autonomisë L2 dhe gjurmë
në audit. Shton `AUTO_RULES` + `autoItems/autoExec/autoRunAll/autoCount` + `vAuto()`,
e regjistron te VIEWS/RENDERERS. Idempotent."""
import sys

APP = '/home/user/index.html'
s = open(APP, encoding='utf-8').read()
n0 = len(s)

ENGINE = r"""/* =========================================================
   5d. QENDRA E AUTOMATIZIMEVE — rregulla që bëjnë punën e ekonomistit, juristit,
       magazinierit. Çdo rregull është i mbyllur në vete: (a) filtër mbi gjendjen
       aktuale (pra lista ndryshon vetë kur të dhënat ndryshojnë), (b) shkalla
       (auto = kryhet pa njeri kur autonomia ≥ L2; propozim = një klikim;
       njoftim = pa veprim), (c) veprimi + gjurma në audit. Asnjë rregull nuk
       shpik të dhëna: lexon dokumentet/pranimet/stokun që sistem i ka tashmë.
   ========================================================= */
const AUTO_HC=0.97;                                            // prag i vetëbesimit (L2) — e njëjta logjikë te 'Përjashtimet'
const autoSc=d=>(S.companyId==='all'||d.company_id===S.companyId)&&(S.activityId==='all'||d.activity_id===S.activityId);
function autoCtx(){
  const docs=S.docs.filter(autoSc), rcs=scopeReceipts(), stk=stockRows();
  return {docs,rcs,stk,b:(S.batches||[]).filter(x=>autoSc(x)),
    noReceipt:d=>!S.receipts.some(r=>r.document_id===d.id)};
}
const AUTO_RULES=[
  {id:'post-hc',role:'Ekonomist',auto:true,go:'review',
   t:'Regjistrom faturat që OCR i ka lexuar pa gabim',
   why:'Status "për shqyrtim" + besueshmëri ≥'+Math.round(AUTO_HC*100)+'% + FIC i pranuar nga CIS + rreshtat që përputhen me totalin. Nuk ka asnjë vend ku hyn dora e njeriut.',
   f:c=>c.docs.filter(d=>d.status==='review'&&(d.confidence==null||d.confidence>=AUTO_HC)&&d.fic&&Math.abs((d.items||[]).reduce((t,i)=>t+(i.line_total||0),0)-(d.total_wo_vat||0))<0.5),
   label:d=>d.inv_num+' · '+d.counterparty.name, meta:d=>fmt(d.total)+' · '+(d.date),
   open:d=>`showDoc('${d.id}')`,
   run:d=>{d.status='posted';d.reviewed_at=nowStr();return 'u regjistrua në librin e blerjeve'}},
  {id:'link-gr',role:'Magazinier',auto:true,go:'match',
   t:'Lidh pranimin e mallit me faturën që mungon',
   why:'Blerje e regjistruar me rreshta, por pa asnjë pranim malli të lidhur — magazinieri sot e kopjon manualisht në telefon.',
   f:c=>c.docs.filter(d=>d.kind==='purchase'&&d.status==='posted'&&c.noReceipt(d)&&d.items&&d.items.length),
   label:d=>d.inv_num+' · '+d.counterparty.name, meta:d=>d.items.length+' rreshta · '+(d.date),
   open:d=>`showDoc('${d.id}')`,
   run:d=>{S.receipts.unshift({id:'gr'+Date.now()+Math.floor(Math.random()*1000),company_id:d.company_id,warehouse_id:d.warehouse_id,activity_id:d.activity_id,date:TODAY,supplier:d.counterparty,document_id:d.id,lines:d.items.map(i=>({name:i.name,qty_received:i.qty,qty_invoiced:i.qty})),match:'ok',received_by:'AutoPilot (L2)'});return 'pranim u gjenerua dhe u përputh 1:1'}},
  {id:'ask-inv',role:'Magazinier',auto:true,go:'match',
   t:'Kërko faturën te furnitori për pranimet e mbetura pa faturë',
   why:'Malli është në stok, fatura jo — pas 3 ditësh kjo bëhet problem TVSH-je. Letra është gati; sistema e dërgon dhe e shënon.',
   f:c=>c.rcs.filter(r=>r.match==='missing_invoice'&&daysAgo(r.date)>=3&&!r.asked_at),
   label:r=>r.supplier.name+' · '+(r.lines||[]).length+' rreshta', meta:r=>r.id+' · '+daysAgo(r.date)+' ditë',
   open:r=>`go('match')`,
   run:r=>{r.asked_at=TODAY;r.note='Kërkesë fature e dërguar automatikisht';return 'kërkesa u dërgua te '+r.supplier.name}},
  {id:'diff-ok',role:'Magazinier',auto:false,go:'match',
   t:'Prano diferencat e vogla sasie (≤5%)',
   why:'Diferencë midis faturës dhe protokollit brenda tolerancës — sot hapet formulari për secilën. Kërkon konfirmim njeriu (propozim).',
   f:c=>c.rcs.filter(r=>r.match==='diff'&&(r.lines||[]).length&&r.lines.every(l=>{const q=Math.max(l.qty_invoiced||0,1);return Math.abs((l.qty_received||0)-(l.qty_invoiced||0))/q<=0.05})),
   label:r=>r.supplier.name+' · '+(r.lines||[]).map(l=>l.name).slice(0,2).join(', '), meta:r=>r.id,
   open:r=>`go('match')`,
   run:r=>{r.match='ok';r.note='Diferenca ≤5% u pranua nga AutoPilot';return 'diferenca u mbyll si korrigjim stoku'}},
  {id:'late-pay',role:'Ekonomist',auto:false,go:'cash',
   t:'Përgatit paketën e modalesh për detyrimet e vonuara',
   why:'Fatura shitjeje e papaguar pas afatit. Sistemi i grupon sipas palës dhe përgatit letrën + mesazhin WhatsApp.',
   f:c=>c.docs.filter(d=>d.kind==='sale'&&d.pay_deadline&&d.pay_deadline<TODAY&&!d.paid&&!d.reminded_at),
   label:d=>d.counterparty.name+' · '+fmt(d.total), meta:d=>'afati '+d.pay_deadline+' · '+daysAgo(d.pay_deadline)+' ditë vonë',
   open:d=>`showDoc('${d.id}')`,
   run:d=>{d.reminded_at=TODAY;return 'modale e përgatitur (WhatsApp + email)'}},
  {id:'legal-case',role:'Jurist',auto:false,go:'cash',
   t:'Hap dosjen e ndjekjes për detyrimet mbi 30 ditë',
   why:'Vonesë mbi 30 ditë = bazë për procedura. Veprimi vendos shënimin ligjor te dokumenti dhe e lë dosjen në audit.',
   f:c=>c.docs.filter(d=>d.kind==='sale'&&d.pay_deadline&&daysAgo(d.pay_deadline)>=30&&!d.paid&&!d.legal_at),
   label:d=>d.counterparty.name+' · '+fmt(d.total), meta:d=>'për '+(d.legal_at?'—':daysAgo(d.pay_deadline)+' ditë'),
   open:d=>`showDoc('${d.id}')`,
   run:d=>{d.legal_at=TODAY;return 'u regjistrua në dosjen e ndjekjes ligjore'}},
  {id:'legal-nipt',role:'Jurist',auto:false,noRun:true,go:'suppliers',
   t:'Fatura joparash pa NIPT të blerësit (rrezik TVSH)',
   why:'Pa NIPT, fatura nuk mban në kontest — duhet rregulluar me furnitorin para mbylljes së muajit. Pa veprim automatik: kërkon dokument.',
   f:c=>c.docs.filter(d=>d.counterparty&&!d.counterparty.nipt&&d.total_wo_vat>=20000&&d.status!=='rejected'),
   label:d=>d.counterparty.name+' · '+d.inv_num, meta:d=>fmt(d.total)+' · '+d.date,
   open:d=>`showDoc('${d.id}')`,run:null},
  {id:'legal-exp',role:'Jurist',auto:false,noRun:true,go:'stock',
   t:'Lotë që skadojnë brenda 21 ditëve (detyrim i tërheqjes)',
   why:'Rregullativa e sigurisë ushqimore: skadimi duhet menaxhuar para se të ndodhë, jo pas kontrolit.',
   f:c=>c.b.filter(x=>x.expiry&&x.expiry>=TODAY&&daysAgo(x.expiry)>=-21),
   label:x=>x.article_name+(x.batch_no?' · lot '+x.batch_no:'')+(x.qty!=null?' · '+x.qty+' njësi':''), meta:x=>skado(x),open:x=>`go('stock')`,run:null},
  {id:'stock-neg',role:'Magazinier',auto:false,noRun:true,go:'stock',
   t:'Stok negativ ose pa çmim (integriteti i llogaritjeve)',
   why:'Tregon dokumente të regjistruara pa pranim përkatës — shkak kryesor i raporteve të pasakta.',
   f:c=>c.stk.filter(r=>r.qty<0||(r.qty>0&&!r.avg)),
   label:r=>r.name+' · '+wh(r.wh).name, meta:r=>'sasia '+r.qty,open:r=>`go('stock')`,run:null},
  {id:'vat-close',role:'Ekonomist',auto:false,noRun:true,go:'vat',
   t:'Mbyllja e muajit: libri i TVSH-së është gati',
   why:'Kur s’ka më dokumente "për shqyrtim" për muajin, deklarata mund të eksportohet dhe të dërgohet deri më 20 të muajit pasues.',
   f:c=>{const open=c.docs.filter(d=>d.status==='review').length;const vb=vatBook();return open===0&&vb&&vb.length&&c.docs.some(d=>monthOf(d.date)==='2026-11')?[{month:'2026-11',rows:vb.length}]:[]},
   label:x=>'Muaji '+x.month+' · '+x.rows+' rreshta libri', meta:()=>'pa dokumente të hapura',
   open:x=>`go('vat')`,run:null},
];
const skado=x=>{const d=Math.round((Date.parse(x.expiry)-Date.parse(TODAY))/86400000);return d<=0?'skadoi '+(-d)+' ditë':'në '+d+' ditë'};
function autoItems(){return AUTO_RULES.map(r=>{const items=r.f(autoCtx());return items.length?{rule:r,items}:null}).filter(Boolean)}
function autoCan(r){return !!r.run&&S.autonomy>=(r.auto?2:1)}
function autoCount(){let n=0;for(const g of autoItems())for(const it of g.items)if(autoCan(g.rule))n++;return n}
function autoOpen(){let n=0;for(const g of autoItems())for(const it of g.items)if(g.rule.run)n++;return n}
function autoDoneToday(){return (S.audit||[]).filter(a=>a.what&&/^⚡/.test(a.what)&&String(a.t).slice(0,10)===TODAY).length}
function autoExec(id,idx){
  const r=AUTO_RULES.find(x=>x.id===id); if(!r) return {ok:false,why:'rregull nuk ekziston'};
  if(!r.run) return {ok:false,why:'ky rregull është vetëm njoftim — s’ka veprim që sistemi të marrë përsipër'};
  const need=r.auto?2:1;   // propozimet kërkojnë L1 (një klikim), auto-regjistrimet L2
  if(S.autonomy<need) return {ok:false,why:'autonomia L'+S.autonomy+' e ndalon (duhet L'+need+'); ngrite te Cilësimet'};
  const it=r.f(autoCtx())[idx]; if(!it) return {ok:false,why:'artikulli u trajtua tashmë (radha u shkurtua)'};
  const msg=r.run(it); audit('⚡ '+id+' · '+r.role+' · '+(r.label?r.label(it):'')+' → '+msg); save(); return {ok:true,msg};
}
function autoRunAll(){
  let n=0,skip=0;
  for(const r of AUTO_RULES){
    if(!r.auto||!r.run||!autoCan(r)) continue;   // 'Ekzekuto gjithçka të sigurt' = vetëm rregujt auto; propozimet kërkojnë klikim
    for(let k=0;k<400;k++){ const left=r.f(autoCtx()); if(!left.length) break; const res=autoExec(r.id,0); if(!res.ok){skip++;break} n++ }
  }
  save(); render();
  toast(n?'⚡ AutoPilot kryen '+n+' veprime'+(skip?' · '+skip+' u ndalën':''):'Asnjë veprim automatik për këtë skop ('+(S.autonomy>=2?'inert':'autonomia L'+S.autonomy)+')');
  return {ran:n,skipped:skip};
}
function autoTap(id,i){const r=autoExec(id,i);toast(r.ok?'⚡ '+id+' · '+r.msg:'AutoPilot: '+r.why);render()}
function vAuto(){
  const groups=autoItems(), tot=groups.reduce((t,g)=>t+g.items.length,0);
  const roles=[...new Set(AUTO_RULES.map(r=>r.role))];
  const lb=['L0 · vetëm mbledh','L1 · propozon','L2 · auto-regjistron ≥97%','L3 · autonom + memo'];
  return `<div class="notice" style="margin-bottom:12px">Kjo pamje është puna që <b>nuk</b> bëhet me dorë. Nivel aktual: <b>${lb[S.autonomy]}</b>${S.autonomy<2?' · <button class="btn sm ghost" onclick="S.autonomy=2;save();render()">↑ Ngrit në L2</button>':''} · rregullat "propozim" kërkojnë një klikim, "njoftim" s’marrin asnjë vendim. Çdo veprim shënohet në audit (në cloud: <span class="mono">audit_log</span>).</div>
  <div class="grid g4" style="margin-bottom:12px">
    <div class="card kpi"><div class="lbl">Rreshta të hapur pune</div><div class="val">${tot}</div><div class="d">${groups.length} rregulla me punë · ${roles.length} role</div></div>
    <div class="card kpi"><div class="lbl">Kryhen pa njeri</div><div class="val">${autoCount()}</div><div class="d">${S.autonomy>=2?'autonomia e lejon':'bllokuar nga autonomia L'+S.autonomy}</div></div>
    <div class="card kpi"><div class="lbl">Kërkojnë një klikim</div><div class="val">${autoOpen()-autoCount()}</div><div class="d">propozime të verifikueshme</div></div>
    <div class="card kpi"><div class="lbl">U kryen sot</div><div class="val">${autoDoneToday()}</div><div class="d">nga fillimi i ditës</div></div>
  </div>
  ${tot?`<div class="row" style="gap:8px;margin-bottom:12px"><button class="btn primary" onclick="autoRunAll()">⚡ Ekzekuto gjithçka të sigurt (${autoCount()})</button><button class="btn ghost" onclick="render()">⟳ Rishiko</button></div>`:''}
  ${roles.map(role=>{const gs=groups.filter(g=>g.rule.role===role);if(!gs.length)return '';return `<div class="card" style="margin-bottom:12px"><h3>${role} <span class="sub">${gs.reduce((t,g)=>t+g.items.length,0)} rreshta pune</span></h3>
    ${gs.map(g=>{const r=g.rule;return `<table style="margin-top:8px"><tr><th colspan="5" style="text-align:left">${r.auto?'<span class="tag t-cis">auto</span>':r.noRun?'<span class="tag t-manual">njoftim</span>':'<span class="tag t-warn">propozim</span>'} <b>${r.t}</b> <span class="mini muted">(${g.items.length})</span><div class="mini muted" style="font-weight:400;margin-top:2px">${r.why}</div></th></tr>
      ${g.items.slice(0,8).map((it,i)=>`<tr><td class="small">${esc(r.label?r.label(it):'—')}</td><td class="small muted">${esc(r.meta?r.meta(it):'')}</td><td class="mini muted">${i===0&&r.run&&!autoCan(r)?'bllokuar nga autonomia':r.run?(autoCan(r)&&r.auto?'gati për ekzekutim':'në pritje të klikimit'):'pa veprim'}</td><td class="num"><button class="btn sm ghost" onclick="${r.open?r.open(it):`go('${r.go||'dash'}')`}">Hap</button>${r.run?` <button class="btn sm ${r.auto&&autoCan(r)?'primary':''}" onclick="autoTap('${r.id}',${i})">${r.auto?'⚡ Krye':'✓ Approvo'}</button>`:''}</td><td></td></tr>`).join('')}
      ${g.items.length>8?`<tr><td colspan="5" class="mini muted">+ ${g.items.length-8} të tjerë të njëjtit rregull</td></tr>`:''}</table>`}).join('')}
  </div>`}).join('')}
  ${tot?'':`<div class="card"><div class="empty">🎉 Asnjë rregull s’ka punë për këtë skop. Kjo do të thotë ose gjithçka është e mbyllur, ose skopa (kompania/aktiviteti) s’ka dokumente.</div></div>`}
  <div class="card" style="margin-top:12px"><h3>Ç’ka bërë sistemi <span class="sub">nga regjistri i auditit</span></h3>
    ${(S.audit||[]).filter(a=>a.what&&/^⚡/.test(a.what)).slice(0,6).map(a=>`<div class="small" style="padding:4px 0;border-top:1px solid var(--line)"><span class="mono mini muted">${esc(a.t)}</span> · ${esc(a.what)}</div>`).join('')||'<div class="empty mini">Asnjë veprim automatik ende.</div>'}</div>`;
}

"""

subs = [
    ("motori + pamja vAuto", "/* ===================== SHTRESA E SUPABASE", ENGINE + "/* ===================== SHTRESA E SUPABASE"),
    ("VIEWS", "  {id:'ocr',label:'📷 Skanim OCR'},",
     "  {id:'auto',label:'⚡ Automatizimet',badge:()=>autoCount()},\n  {id:'ocr',label:'📷 Skanim OCR'},"),
    ("RENDERERS", "const RENDERERS={dash:vDash,inbox:vInbox,review:vReview,",
     "const RENDERERS={dash:vDash,inbox:vInbox,review:vReview,auto:vAuto,"),
]

for name, old, new in subs:
    if new in s and old not in s:
        print('✓ %s (tashmë)' % name); continue
    if s.count(old) != 1:
        print('✗ %s: %d përputhje' % (name, s.count(old))); sys.exit(2)
    s = s.replace(old, new, 1); print('✓ %s' % name)

open(APP, 'w', encoding='utf-8').write(s)
print('✓ index.html: %d → %d kark · %d rreshta' % (n0, len(s), s.count('\n') + 1))
