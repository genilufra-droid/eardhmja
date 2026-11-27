#!/usr/bin/env python3
"""Paritet me tregun (studio EASYPOS-MODELET.md §10) — patch idempotent në index.html.

Shton: (1) formatet DPT (IIC 32-hex / FIC numerik) si hyrje të vërteta në formularin manual,
(2) korrigjueset Notë Krediti / Notë Debiti me guard-in «fiskalizohet para korrigjimit»,
(3) arkën e ditës (deklarim + depozitime/tërheqje + xhiro + mbyllje) dhe bllokimin e
faturimit automatik kur s'është deklaruar, (4) gjendjen «pagesë e panjohur» që ndalon
riprovimin automatik, (5) rregullin fisk-queue (radha e ritransmetimit) + cash-declare,
(6) faturën përmbledhëse me `merged_into` (që librat/KPI të mos numërojnë dy herë).

Çdo nën-ndryshim: teksti i ri ekziston → kapërcehet; ankore mungon → gabim.
"""
import io

P = '/home/user/index.html'
s = io.open(P, encoding='utf-8').read()
before = len(s)
done, skipped = [], []


LIMIT = int(__import__('os').environ.get('ONLY', '9999'))
_nsub = [0]


def sub(name, old, new, count=1):
    global s
    _nsub[0] += 1
    if _nsub[0] > LIMIT:
        return
    if new in s:
        skipped.append(name)
        return
    if s.count(old) != count:
        raise SystemExit('[%s] ankore e keqe: %d përputhje (prishej %d)' % (name, s.count(old), count))
    s = s.replace(old, new, count)
    done.append(name)


# ── 1. formatet DPT ───────────────────────────────────────────────────────────────
UUID_FN = ("function uuid(r){const h='0123456789abcdef';let s='';for(let i=0;i<32;i++)"
           "{s+=h[Math.floor(r()*16)];if(i===7||i===11||i===15||i===19)s+='-'}return s}")
sub('helpers-fiskale', UUID_FN, UUID_FN + """

/* Formatet fiskale sipas DPT (studio i SPA-së live, 2026-11-27): NSLF/IIC = 32 shifra hex,
   NIVF/FIC = numerik (4–20 shifra). E njëjta kërkesë bëhet edhe në formularët e tregut:
   „Lejohen vetëm NSLF me 32 shifra hex ose NIVF numerik". Përdoret në docNorm, në hyrjen
   manuale dhe në panelin e dokumentit — si shënim, kurrë si fshirje: asnjë vlerë nuk humbet. */
const IIC_RE=/^[0-9a-fA-F]{32}$/;   // NSLF: 32 shifra hex (formë e detyrueshme në CIS)
const FIC_RE=/^([0-9]{4,20}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;   // NIVF numerik (DPT) ose UUID (forma e kolonës sonë)
function normIic(v){return String(v==null?'':v).replace(/[\\s-]/g,'').toUpperCase()}
function normFic(v){return String(v==null?'':v).replace(/\\s/g,'')}
function fiscalIssues(d){
  const out=[];
  if(d&&d.iic&&!IIC_RE.test(String(d.iic)))out.push('NSLF/IIC: lejohen vetëm 32 shifra hex');
  if(d&&d.fic&&!FIC_RE.test(String(d.fic)))out.push('NIVF/FIC: lejohet NIVF numerik ose UUID');
  return out;
}""")


# Shënim (studio §10.1): `fic` e seed-it mbetet në formën UUID sepse kolona e cloud-it është
# `documents.fic uuid`; zgjerimi në `text` do të kërkonte drop/recreate të `v_vat_month`
# me GRANT-et e tij — ndërrim jo-proporcional për një vlerë që në prodhim e jep CIS.
# Validimi pranon të dyja formatet (NIVF numerik ose UUID), kështu që hyrjet reale nuk refuzohen.


# docNorm: normalizon IIC/FIC qe vjne nga parseri/CIS (OCR, skede, hyrje manuale) dhe i
# shenon te prishurit pa i fshire. Nenshkrimi mbetet 1-arg, keshtu te 10 vendthirrjet
# ekzistuese (OCR, import, korrigjuesja, permbledhesi) perfitojne pa u prekur.
sub('docNorm-fiskal',
"""function docNorm(d) {
  const h = [...String(d.id || d.fic || '')].reduce((t, c) => t + c.charCodeAt(0), 0);""",
"""function docNorm(d) {
  if(d.iic)d.iic=normIic(d.iic);else d.iic=null;
  if(d.fic)d.fic=normFic(d.fic);else d.fic=null;
  d.fiscal_bad=fiscalIssues(d);
  const h = [...String(d.id || d.fic || '')].reduce((t, c) => t + c.charCodeAt(0), 0);""")

# ── 2. formulari manual: NSLF/IIC + NIVF/FIC me validim ───────────────────────────
sub('manual-o',
    "const o={kind:'purchase',name:'',nipt:'',inv_num:'',date:TODAY,wo:'',vat:'',total:'',act:acts[0]?.id,wh:whs[0]?.id,paid:false,items:''};",
    "const o={kind:'purchase',name:'',nipt:'',inv_num:'',date:TODAY,wo:'',vat:'',total:'',act:acts[0]?.id,wh:whs[0]?.id,paid:false,items:'',iic:d?.iic||'',fic:d?.fic||''};")
sub('manual-fusha',
    """      <div class="field"><b>Numri</b><input id="m_num" value="${esc(o.inv_num)}"><span></span></div>""",
    """      <div class="field"><b>Numri</b><input id="m_num" value="${esc(o.inv_num)}"><span></span></div>
      <div class="field"><b>NSLF / IIC</b><input id="m_iic" value="${esc(o.iic||'')}" placeholder="32 shifra hex"><span class="mini muted" id="m_iic_h">vetëm kur dokumenti është fiskalizuar</span></div>
      <div class="field"><b>NIVF / FIC</b><input id="m_fic" value="${esc(o.fic||'')}" placeholder="numra"><span class="mini muted" id="m_fic_h">NIVF e kthen CIS, jo klienti</span></div>""")
sub('manual-validim',
    """  if(Math.abs(wo+vat-tot)>=1){if(!confirm(`Shuma nuk përputhet (${fmt(wo)} + ${fmt(vat)} ≠ ${fmt(tot)}). Të regjistroj megjithatë?`))return}""",
    """  if(Math.abs(wo+vat-tot)>=1){if(!confirm(`Shuma nuk përputhet (${fmt(wo)} + ${fmt(vat)} ≠ ${fmt(tot)}). Të regjistroj megjithatë?`))return}
  const iic=normIic(v('m_iic')),fic=normFic(v('m_fic'));
  if(iic&&!IIC_RE.test(iic)){const h=document.getElementById('m_iic_h');if(h)h.innerHTML='<span class=neg>32 shifra hex, pa viza</span>';toast('NSLF/IIC: lejohen vetëm 32 shifra hex.');return}
  if(fic&&!FIC_RE.test(fic)){const h=document.getElementById('m_fic_h');if(h)h.innerHTML='<span class=neg>numra ose UUID</span>';toast('NIVF/FIC: lejohet NIVF numerik (nga CIS) ose UUID.');return}""")
sub('manual-base',
    "total_wo_vat:wo,vat,total:tot,items,paid:!!g('m_paid').checked,pay_deadline:null,fic:null,confidence:1,status:'posted',created_at:nowStr(),note:'hyrje manuale'};",
    "total_wo_vat:wo,vat,total:tot,items,paid:!!g('m_paid').checked,pay_deadline:null,fic:fic||null,iic:iic||null,confidence:1,status:'posted',created_at:nowStr(),note:'hyrje manuale'};")

# ── 3. blloku i funksioneve të reja (para vReview) ────────────────────────────────
NEW_FNS = r"""
/* ── Korrigjueset sipas modelit të tregut: Notë Krediti (ul detyrimin) / Notë Debiti (ngre).
      DPT + easyPos: „Fatura duhet të fiskalizohet përpara se të bëhet fatura korrigjuese!" ── */
function corrDoc(id,dir){
  const d=S.docs.find(x=>x.id===id);if(!d)return null;
  if(d.status!=='posted'){toast('Vetëm dokument i regjistruar mund të korrigjohet.');return null}
  if(d.corr_of){toast('Ky dokument është vetë një korrigjues.');return null}
  if(!d.fic&&!d.iic){toast('Fatura duhet të fiskalizohet përpara se të bëhet fatura korrigjuese!');audit('Korrigjim i refuzuar për '+d.inv_num+': pa NIVF/NSLF');return null}
  const neg=dir!=='nd',sgn=neg?-1:1;
  const c=docNorm({id:'d'+Date.now()+Math.floor(Math.random()*900),company_id:d.company_id,activity_id:d.activity_id,warehouse_id:d.warehouse_id,
    kind:d.kind,source:'manual',date:TODAY,counterparty:Object.assign({},d.counterparty),inv_num:(neg?'NK-':'ND-')+String(d.inv_num),
    total_wo_vat:r2(d.total_wo_vat*sgn),vat:r2((d.vat||0)*sgn),total:r2(d.total*sgn),
    items:(d.items||[]).map(i=>({name:i.name,qty:(i.qty||0)*sgn,unit_price:i.unit_price||0,line_total:r2((i.line_total||0)*sgn)})),
    corr_of:d.id,corr_type:neg?'nk':'nd',type_of_inv:d.type_of_inv||'NONCASH',currency:d.currency,
    paid:false,pay_deadline:null,confidence:1,status:'posted',created_at:nowStr(),
    description:'Korrigjues '+(neg?'(Notë Krediti)':'(Notë Debiti)')+' për '+d.inv_num+(d.iic?' · NSLF '+String(d.iic).slice(0,8)+'…':'')});
  S.docs.unshift(c);d.corrected_with=c.inv_num;d.corrected_at=TODAY;
  audit('Lëshoi korrigjuesin '+c.inv_num+' ('+(neg?'Notë Krediti':'Notë Debiti')+') për '+d.inv_num);save();closeModal();render();
  toast(c.inv_num+' u lëshua · '+d.inv_num+' u shënon i korrigjuar');
  return c;
}
/* Pagesa në terminal mund të mbetet pa përgjigje — te tregu: „Rezultati i pagesës është i
   panjohur. Kontrolloni terminalin ose bankën përpara çdo riprovimi." → gjendje e shprehur. */
function payUnknown(id){
  const d=S.docs.find(x=>x.id===id);if(!d)return;
  d.pay_state='unknown';d.paid=false;d.paid_at=null;
  audit('Pagesa e '+d.inv_num+' u shënuar si e panjohur (terminal/bankë)');save();closeModal();render();
  toast('Rezultati i pagesës është i panjohur — kontrollo terminalin ose bankën para riprovimit.');
}
function payKnown(id){
  const d=S.docs.find(x=>x.id===id);if(!d)return;
  d.pay_state='ok';audit('Kontrolli i terminalit u krye për '+d.inv_num);save();render();toast('Gjendja e pagesës u konfirmua.');
}
/* Radha „në pritje për fiskalizim": ripërsërit kërkesën pa ndryshuar faturën (DPT: 48 orë,
   e njëjta NSLF, me shënimin e ripërsëritjes). */
function retransmitFisk(id){
  const d=S.docs.find(x=>x.id===id);if(!d)return null;
  if(d.fic){toast('Ky dokument ka NIVF — s ka përse të ritransmetohet.');return null}
  if(!d.iic){toast('Pa NSLF (IIC) s ka ç të ritransmetohet — fatura me para në dorë fiskalizohet nga ARKA/POS.');return null}
  d.fisk_attempts=(d.fisk_attempts||0)+1;d.fisk_state='queued';d.fisk_queued_at=nowStr();
  audit('Ritransmetim i kërkuar për '+d.inv_num+' (provimi '+d.fisk_attempts+(fiskReady(d)?'':' · pa token: mbetet në radhë')+')');save();closeModal();render();
  toast(fiskReady(d)?'Kërkesa shkoi te shërbimi · provimi '+d.fisk_attempts:'U vu në radhën „në pritje për fiskalizim" · provimi '+d.fisk_attempts);
  return d;
}
/* Faturë përmbledhëse (DPT §3.6): grupon faturat me para në dorë të NJË muaji në një
   dokument, mban listën e NSLF-ve, dhe i nxjerr origjinalet nga librat (merged_into). */
function summarizeCash(month){
  const m=month||S.month||'2026-11';
  if(/^\d{4}-\d{2}$/.test(m)!==true){toast('Periudha duhet të jetë një muaj (VITE-MM).');return null}
  const last=new Date(+m.slice(0,4),+m.slice(5),0).getDate();
  const from=m+'-01',to=m+'-'+String(last).padStart(2,'0');
  const list=S.docs.filter(d=>d.kind==='sale'&&d.type_of_inv==='CASH'&&d.status==='posted'&&d.date>=from&&d.date<=to&&!d.merged_into&&!d.corr_of
    &&(S.companyId==='all'||d.company_id===S.companyId));
  if(list.length<2){toast('Duhen të paktën 2 fatura me para në dorë për '+m+'.');return null}
  const wo=r2(list.reduce((t,d)=>t+d.total_wo_vat,0)),vat=r2(list.reduce((t,d)=>t+(d.vat||0),0));
  const sum=docNorm({id:'d'+Date.now()+Math.floor(Math.random()*700),company_id:S.companyId==='all'?list[0].company_id:S.companyId,
    activity_id:list[0].activity_id,warehouse_id:list[0].warehouse_id,kind:'sale',source:'manual',date:TODAY,
    counterparty:{name:'Klientë me para në dorë ('+list.length+' fatura)',nipt:null},inv_num:'PMB-'+m.replace('-',''),
    total_wo_vat:wo,vat:vat,total:r2(wo+vat),
    items:list.map(d=>({name:(d.inv_num||d.id)+(d.iic?' · NSLF '+String(d.iic).slice(0,8)+'…':''),qty:1,unit_price:d.total,line_total:d.total})),
    summary:{month:m,from:from,to:to,count:list.length,iics:list.map(d=>d.iic).filter(Boolean),card_no:null},
    is_summary:true,paid:true,pay_deadline:null,type_of_inv:'CASH',confidence:1,status:'posted',created_at:nowStr(),
    description:'Faturë përmbledhëse e thjeshtuar (DPT §3.6): '+list.length+' fatura, periudhë '+from+'…'+to});
  list.forEach(d=>{d.merged_into=sum.id});
  S.docs.unshift(sum);
  audit('Faturë përmbledhëse '+sum.inv_num+': '+list.length+' fatura me para në dorë për '+m);save();render();
  toast(sum.inv_num+' u lëshua · '+list.length+' origjinale dolën nga librat (NSLF-lista te dokumenti)');
  return sum;
}
function sbCashSync(cid,day){try{if(typeof window!=='undefined'&&typeof window.__sbCashDay==='function'){const p=window.__sbCashDay(cid||S.companyId,day);if(p&&p.catch)p.catch(()=>{})}}catch(e){}}
/* Arka e ditës — modeli i tregut: „Deklaro arkën automatikisht në fillim të ditës me 0 lekë"
   dhe „Gjendja e arkës llogaritet si: Vlera fillestare + depozitime − tërheqje + xhiro". */
function cashDayKey(cid,day){return (cid||'—')+'|'+(day||TODAY)}
function cashDayOf(day,cid){return ((S.cashDays)||{})[cashDayKey(cid,day||TODAY)]||null}
function cashXeh(day,cid){return S.docs.filter(d=>d.kind==='sale'&&d.type_of_inv==='CASH'&&d.date===day&&(!cid||cid==='all'||d.company_id===cid)&&!d.merged_into).reduce((t,d)=>t+(+d.total||0),0)}
function cashDayOpenOk(day,cid){const c=cashDayOf(day,cid);return !!(c&&c.opened_at&&!c.closed_at)}
function cashDayExpect(day,cid){const c=cashDayOf(day,cid);if(!c)return null;return r2((c.float||0)+(c.dep||0)-(c.ter||0)+cashXeh(day,cid))}
function cashDayDeclare(day,float,cid){
  const d0=day||TODAY,k=cashDayKey(cid,d0);
  S.cashDays=S.cashDays||{};S.cashDays[k]={company_id:cid,float:+float||0,dep:0,ter:0,counted:null,expected:null,diff:null,opened_at:nowStr(),closed_at:null};
  audit('Arka e '+d0+' ('+co(cid).name+') u deklarua me '+fmt(+float||0));save();sbCashSync(cid,d0);render();toast('Arka e '+d0+' u deklarua.');
  return S.cashDays[k];
}
function cashDayMove(day,kind,amount,cid){
  const c=cashDayOf(day||TODAY,cid);if(!c){toast('Deklaro arkën e ditës.');return null}
  if(c.closed_at){toast('Arka është mbyllur — rihape për lëvizje.');return null}
  const v=Math.abs(+amount||0);if(!v){toast('Vendos shumën e lëvizjes.');return null}
  if(kind==='dep')c.dep=r2((c.dep||0)+v);else c.ter=r2((c.ter||0)+v);
  audit((kind==='dep'?'Depozitim ':'Tërheqje ')+fmt(v)+' · arka '+day+' · '+co(cid).name);save();sbCashSync(cid,day||TODAY);render();return c;
}
function cashDayClose(day,counted,cid){
  const d0=day||TODAY,c=cashDayOf(d0,cid);if(!c){toast('Deklaro arkën e '+d0+'.');return null}
  const exp=cashDayExpect(d0,cid);
  c.counted=+counted||0;c.expected=exp;c.diff=r2(c.counted-exp);c.closed_at=nowStr();
  audit('Mbyllja e arkës '+d0+' ('+co(cid).name+'): priteshin '+fmt(exp)+', u numëruan '+fmt(c.counted)+' → diferencë '+fmt(c.diff));save();sbCashSync(cid,d0);render();
  toast(Math.abs(c.diff)<0.5?'Arka u mbyll pa diferencë.':'Arka u mbyll me diferencë '+fmt(c.diff)+' — e regjistruar në audit.');
  return c;
}
function cashDayReopen(day,cid){const c=cashDayOf(day||TODAY,cid);if(!c)return null;c.closed_at=null;audit('Arka e '+(day||TODAY)+' u rihap për numërim');save();render();return c}
function autoFlag(k,on){S.auto=S.auto||{};S.auto[k]=!!on;audit('AutoPilot · '+k+' = '+(on?'on':'off'));save();render();toast(on?'Faturimi automatik bllokohet pa arkë të deklaruar':'Bllokimi u çaktivizua')}
function cashCard(){
  const day=TODAY,gate=!!(S.auto&&S.auto.blockNoCash),cs=S.companyId==='all'?COMPANIES:[co(S.companyId)];
  const stt=x=>!x?`<span class="tag t-warn">pa deklarim</span>`:(x.closed_at?`<span class="tag ${Math.abs(x.diff||0)<0.5?'t-ok':'t-bad'}">${Math.abs(x.diff||0)<0.5?'përputhet':'diferencë '+fmt(x.diff)}</span>`:`<span class="tag t-ok">e hapur</span>`);
  const rows=cs.map(c=>{const x=cashDayOf(day,c.id),xz=r2(cashXeh(day,c.id)),ex=x?cashDayExpect(day,c.id):null;
    const act=x?(x.closed_at?`<button class="btn sm ghost" onclick="cashDayReopen('${day}','${c.id}')">↺ Rihap</button>`
        :`<button class="btn sm primary" onclick="cashDayClose('${day}',+(document.getElementById('cd_c_${c.id}').value||0),'${c.id}')">🔒 Mbyll</button>`)
      :`<button class="btn sm primary" onclick="cashDayDeclare('${day}',+(document.getElementById('cd_f_${c.id}').value||0),'${c.id}')">Deklaro (0 L)</button>`;
    const mv=x?`<span class="mono">${fmt((x.dep||0)-(x.ter||0))}</span> <input id="cd_m_${c.id}" type="number" step="0.01" placeholder="L" style="width:64px;margin-left:4px;padding:4px;border:1px solid var(--line);border-radius:6px;font-size:11.5px"><button class="btn sm ghost" title="depozitim në arkë" onclick="cashDayMove('${day}','dep',+(document.getElementById('cd_m_${c.id}').value||0),'${c.id}')">+</button><button class="btn sm ghost" title="tërheqje në bankë" onclick="cashDayMove('${day}','ter',+(document.getElementById('cd_m_${c.id}').value||0),'${c.id}')">−</button>`
      :`<span class="muted">—</span>`;
    return `<tr><td><b>${esc(c.name)}</b></td>
      <td class="num"><input id="cd_f_${c.id}" type="number" step="0.01" value="${x?(x.float||0):0}" style="width:88px;padding:4px 6px;border:1px solid var(--line);border-radius:6px;font-size:12px;font-family:var(--mono,monospace)"></td>
      <td class="num">${mv}</td><td class="num">${fmt(xz)}</td>
      <td class="num">${ex==null?`<span class="muted">—</span>`:`<b>${fmt(ex)}</b>`}</td>
      <td class="num">${x?`<input id="cd_c_${c.id}" type="number" step="0.01" value="${x.counted==null?'':x.counted}" style="width:88px;padding:4px 6px;border:1px solid var(--line);border-radius:6px;font-size:12px;font-family:var(--mono,monospace)">`:''}</td>
      <td>${stt(x)}</td><td style="white-space:nowrap">${act}</td></tr>`}).join('');
  return `<div class="card" style="margin-top:14px"><h3>💰 Arka e ditës <span class="sub">gjendja = vlera fillestare + depozitime − tërheqje + xhiro · ${day}</span></h3>
    <table><tr><th>Kompania</th><th class="num">Fillim (L)</th><th class="num">Dep. − Tër.</th><th class="num">Xhiro</th><th class="num">Priteshin</th><th class="num">Numëruar</th><th>gjendja</th><th></th></tr>${rows}</table>
    <label class="check" style="margin-top:8px" title="Rregull i tregut: pa arkë të deklaruar, faturimi automatik ndalon"><input type="checkbox" ${gate?'checked':''} onchange="autoFlag('blockNoCash',this.checked)"> Blloko faturimin automatik kur arka e ditës s'është deklaruar</label>
    <div class="mini muted" style="margin-top:4px">Xhiro llogaritet nga faturat shitëse me para në dorë të ditës (të përmbledhurat përjashtohen që të mos numërohen dy herë). Pa token, mbyllja mbetet vetëm në regjistrin e brendshëm.</div>
  </div>`
}
"""
sub('funksione-te-reja', "\nfunction vReview(){", NEW_FNS + "\nfunction vReview(){")

# ── 4. guard i pagesës së panjohur + butonat e panelit ────────────────────────────
sub('markPaid-guard', "function markPaid(id){const d=S.docs.find(x=>x.id===id);d.paid=true;d.paid_at=TODAY;",
    "function markPaid(id){const d=S.docs.find(x=>x.id===id);if(d&&d.pay_state==='unknown'&&!confirm('Rezultati i pagesës është i panjohur. Kontrolloni terminalin ose bankën para riprovimit — të shënohet gjithsesi si e paguar?'))return;if(d)d.pay_state='ok';d.paid=true;d.paid_at=TODAY;")
sub('showDoc-fiskal',
    """      <b>FIC</b><span class="mono small">${d.fic||'<span class="muted">— nuk ka (jo e fiskalizuar / nuk u gjet)</span>'}</span>${d.iic?`<b>IIC</b><span class="mono small">${d.iic}</span>`:''}""",
    """      <b>FIC</b><span class="mono small">${d.fic||'<span class="muted">— nuk ka (jo e fiskalizuar / nuk u gjet)</span>'}</span>${d.iic?`<b>IIC</b><span class="mono small">${d.iic}</span>`:''}${(d.fiscal_bad||[]).length?` <span class="tag t-warn" title="formati sipas DPT">${esc(d.fiscal_bad.join(' · '))}</span>`:''}${!d.fic&&d.iic?` <button class="btn sm ghost" onclick="retransmitFisk('${d.id}')">↻ Ritransmito (${d.fisk_attempts||0} provime)</button>`:''}${d.corrected_with?`<b>Korrigjimi</b><span class="small">${esc(d.corrected_with)} · ${d.corrected_at}</span>`:''}${d.summary?`<b>Përmbledh</b><span class="small">${d.summary.count} fatura · ${d.summary.from}…${d.summary.to} · NSLF: ${(d.summary.iics||[]).length}</span>`:''}${d.merged_into?`<b>E përmbledhur në</b><span class="mono small">${esc(d.merged_into)}</span>`:''}""")
sub('showDoc-korrigjues',
    """    <button class="btn sm" onclick="openManual('${d.id}')">✎ Redakto</button>""",
    """    <button class="btn sm" onclick="openManual('${d.id}')">✎ Redakto</button>
    ${d.status==='posted'&&!d.corr_of?`<button class="btn sm" title="DPT: fatura duhet të jetë fiskalizuar para korrigjimit" onclick="corrDoc('${d.id}','nk')">↩ Notë Krediti</button><button class="btn sm" onclick="corrDoc('${d.id}','nd')">↪ Notë Debiti</button>`:''}
    ${d.kind==='sale'&&!d.paid?`<button class="btn sm ghost" title="terminali s ktheu përgjigje" onclick="payUnknown('${d.id}')">? Pagesë e panjohur</button>`:''}
    ${d.pay_state==='unknown'?`<button class="btn sm ghost" onclick="payKnown('${d.id}')">✓ Konfirmo nga terminali</button>`:''}""")

# ── 5. AUTO_RULES: nevojat e reja + dy rreguj të rinj ─────────────────────────────
sub('post-hc-needCash', "  {id:'post-hc',role:'Ekonomist',auto:true,go:'review',",
    "  {id:'post-hc',role:'Ekonomist',auto:true,go:'review',needCash:true,")
sub('late-pay-filter', "f:c=>c.docs.filter(d=>d.kind==='sale'&&d.pay_deadline&&d.pay_deadline<TODAY&&!d.paid&&!d.reminded_at),",
    "f:c=>c.docs.filter(d=>d.kind==='sale'&&d.pay_deadline&&d.pay_deadline<TODAY&&!d.paid&&!d.reminded_at&&d.pay_state!=='unknown'),")
sub('legal-case-filter', "f:c=>c.docs.filter(d=>d.kind==='sale'&&d.pay_deadline&&daysAgo(d.pay_deadline)>=30&&!d.paid&&!d.legal_at),",
    "f:c=>c.docs.filter(d=>d.kind==='sale'&&d.pay_deadline&&daysAgo(d.pay_deadline)>=30&&!d.paid&&!d.legal_at&&d.pay_state!=='unknown'),")
sub('rule-fisk-queue', """   open:x=>`go('vat')`,run:null},
];""", """   open:x=>`go('vat')`,run:null},
  {id:'fisk-queue',role:'Ekonomist',auto:false,go:'vat',
   t:'Faturat në pritje për fiskalizim (pa NIVF)',
   why:'DPT: fatura e lëshuar pa NIVF ritransmetohet brenda 48 orësh me të njëjtën NSLF, me shënimin e ripërsëritjes. Dokumenti nuk ndryshohet — vetëm kërkesa përsëritet.',
   f:c=>c.docs.filter(d=>d.status==='posted'&&!d.fic&&d.iic&&d.kind!=='expense'&&d.fisk_state!=='done'),
   label:d=>d.inv_num+' · '+d.counterparty.name, meta:d=>d.date+' · provime '+(d.fisk_attempts||0),
   open:d=>`showDoc('${d.id}')`,
   run:d=>{d.fisk_attempts=(d.fisk_attempts||0)+1;d.fisk_state='queued';d.fisk_queued_at=nowStr();return 'u ritransmetua kërkesa (provimi '+d.fisk_attempts+')'}},
  {id:'cash-declare',role:'Ekonomist',auto:false,go:'cash',
   t:'Deklaro arkën e ditës para faturimit automatik',
   why:'Te tregu, pa deklarim të arkës në fillim të ditës faturimi automatik ndalon. Klikimi e hap ditën me 0 Lekë për kompaninë që ka xhiro atë ditë.',
   f:c=>{const seen=new Set(),out=[];for(const d of c.docs){if(d.kind!=='sale'||d.type_of_inv!=='CASH'||d.merged_into)continue;const k=d.company_id+'@'+d.date;if(seen.has(k))continue;seen.add(k);if(cashDayOpenOk(d.date,d.company_id))continue;out.push({day:d.date,company_id:d.company_id,xeh:r2(cashXeh(d.date,d.company_id))})}return out.sort((a,b)=>a.day<b.day?1:-1)},
   label:x=>'Arka e '+x.day+' · '+co(x.company_id).name, meta:x=>'xhiro '+fmt(x.xeh)+' · pa deklarim',
   open:x=>`go('cash')`,
   run:x=>{cashDayDeclare(x.day,0,x.company_id);return 'arka e '+x.day+' u deklarua me 0 Lekë'}},
];""")
sub('autoExec-gate', "  const it=r.f(autoCtx())[idx]; if(!it) return {ok:false,why:'artikulli u trajtua tashmë (radha u shkurtua)'};",
    "  const it=r.f(autoCtx())[idx]; if(!it) return {ok:false,why:'artikulli u trajtua tashmë (radha u shkurtua)'};\n"
    "  if (r.needCash && S.auto && S.auto.blockNoCash && !cashDayOpenOk(TODAY, it.company_id === undefined ? S.companyId : it.company_id)) return {ok:false,why:'arka e ' + TODAY + ' nuk është deklaruar për këtë kompani — faturimi automatik është i bllokuar (çaktivizohet te Detyrimet & pagesat)'};")

# ── 6. librat: origjinalet e përmbledhura nuk numërohen dy herë ───────────────────
sub('scopeDocs-merged', "d.status!=='rejected'&&(!opts.month||monthOf(d.date)===opts.month)",
    "d.status!=='rejected'&&!d.merged_into&&(!opts.month||monthOf(d.date)===opts.month)")

# ── 7. gjendja: arka + cilësimet e automatizmit; versioni i modelit ───────────────
sub('defaultState', "contacts:{},waSent:{},iban:{}}}", "contacts:{},waSent:{},iban:{},cashDays:{},auto:{blockNoCash:false}}}",
    count=s.count("contacts:{},waSent:{},iban:{}}}"))
sub('model-version', "const LS_KEY='autopilot_proto_v1', MODEL_VERSION=2;", "const LS_KEY='autopilot_proto_v1', MODEL_VERSION=3;")

# ── 8. karta e arkës në pamjen e detyrimeve ──────────────────────────────────────
sub('vCash-karta', """  <div class="card" style="margin-top:14px"><h3>Varfëria e moshës (aging)""",
    """  ${cashCard()}
  <div class="card" style="margin-top:14px"><h3>Varfëria e moshës (aging)""")


# ── 9. emrat e fushave fiskale = emrat e kolonave (supabase/migrations/0012) ──────
#   Fiscal_* lexohen njelloj ne app dhe ne baze (pa pershtim te seam-it). fisk_* ishte
#   vetem tek kodi i shtuar ketu (ne kopjen para-patch: 0 perputhje), prandaj
#   zetesvesimi global esht i sigurt dhe mbart edhe testet e §10.
for _a, _b in [('fisk_queued_at', 'fiscal_at'), ('fisk_attempts', 'fiscal_attempts'), ('fisk_state', 'fiscal_state')]:
    _n = s.count(_a)
    if _n == 0:
        raise SystemExit('rename %s: 0 perputhje' % _a)
    s = s.replace(_a, _b)
    print('   %-16s -> %-18s (%d)' % (_a, _b, _n))

io.open(P, 'w', encoding='utf-8').write(s)
print('index.html: %d → %d kark' % (before, len(s)))
print('u aplikuan (%d): %s' % (len(done), ', '.join(done)))
if skipped:
    print('tashmë të aplikuar (%d): %s' % (len(skipped), ', '.join(skipped)))
