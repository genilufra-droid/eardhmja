# Fazia C: filtra të avancuar + gjitëse e përgjithshme
import re, sys

P = '/home/user/index.html'
L = open(P, encoding='utf-8').read().split('\n')
FEAT = open('/home/user/.build/feat.js', encoding='utf-8').read().rstrip('\n')
log = []

def txt(i):
    return L[i] or ''

def find(sub, need=1):
    idx = [i for i in range(len(L)) if sub in txt(i)]
    if len(idx) != need:
        log.append('FIND(%d) %s' % (len(idx), sub[:64])); return -1
    return idx[0]

def rep_in(sub, old, new, need=1, occ=1):
    hit = 0
    for i in range(len(L)):
        t = txt(i)
        if sub in t:
            if t.count(old) != occ:
                log.append('OCC(%d≠%d) %s' % (t.count(old), occ, sub[:44])); continue
            L[i] = t.replace(old, new); hit += 1
    if hit != need:
        log.append('REP(%d≠%d) %s' % (hit, need, sub[:56]))

def ins_after(sub, text):
    i = find(sub)
    if i >= 0:
        L[i] = txt(i) + '\n' + text

def ins_before(sub, text):
    i = find(sub)
    if i >= 0:
        L[i] = text + '\n' + txt(i)

# ── 1. CSS ──────────────────────────────────────────────────────────────────
CSS = """  /* --- filtra të avancuar & gjitëse --- */
  .adv{background:#f8fafc;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:10px 0 4px}
  .advrow{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin-bottom:8px}
  .advrow:last-child{margin-bottom:0}
  .advrow.sp2{justify-content:space-between;align-items:flex-end}
  .fl{display:flex;flex-direction:column;gap:3px;font-size:10px;font-weight:700;letter-spacing:.03em;color:var(--muted);text-transform:uppercase}
  .fl input,.fl select{padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12.5px;font-weight:400;text-transform:none;letter-spacing:0;background:#fff;color:var(--ink);min-width:128px}
  .fl input[type=number]{min-width:106px}
  .findtop{display:flex;flex-direction:column;gap:4px;position:sticky;top:-20px;background:#fff;padding:2px 0 10px;border-bottom:1px solid var(--line);margin-bottom:6px}
  #fq{width:100%;font-size:16px;padding:10px 12px;border:1px solid var(--accent);border-radius:9px;outline:none}
  .fres{max-height:56vh;overflow:auto}
  .fres .grp{font-size:10.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--muted);padding:12px 6px 4px}
  .fres .hit{display:flex;gap:10px;align-items:center;padding:7px 8px;border-radius:8px;cursor:pointer}
  .fres .hit:hover,.fres .hit.on{background:#f0fdfa}
  .fres .hit .ic{width:22px;text-align:center;flex:none}
  .fres .hit .t{flex:1;min-width:0}
  .fres .hit .kbd{opacity:.4;font-size:12px}
  .totrow td{background:#f8fafc;font-weight:600;border-top:2px solid var(--line)}
  th.srt{cursor:pointer;user-select:none;white-space:nowrap}
  th.srt:hover{color:var(--accent)}"""
ins_after('.pill{display:inline-flex', CSS)

# ── 2. blogu i funksioneve new ───────────────────────────────────────────────
ins_before('function defaultState(){', FEAT)

# ── 3. gjendja ───────────────────────────────────────────────────────────────
rep_in('function defaultState(){', "cons:true}}}",
       "cons:true},adv:{docs:ADV0(),rep:ADV0()},advOpen:{docs:false,rep:false}}}")

# ── 4. Dokumentet ────────────────────────────────────────────────────────────
ins_after("let inboxFilter={kind:'all',source:'all',q:''};",
"""let inboxSort={k:'date',d:-1};
function setInboxSort(k){if(inboxSort.k===k)inboxSort.d=-inboxSort.d;else inboxSort={k,d:-1};render()}
const sortIco=k=>inboxSort.k!==k?'<span class="mini muted">↕</span>':`<span class="mini">${inboxSort.d<0?'↓':'↑'}</span>`;
const inboxHay=d=>[d.counterparty.name,d.counterparty.nipt,d.inv_num,d.fic,d.description,d.date,kindLbl(d.kind),String(Math.round(d.total)),String(Math.round(d.total_wo_vat)),(wh(d.warehouse_id)||{name:''}).name,(act(d.activity_id)||{name:''}).name,d.operator,(d.items||[]).map(i=>i.name).join(' ')].filter(Boolean).join(' ¤ ').toLowerCase();
function inboxHayOk(d){const q=(inboxFilter.q||'').toLowerCase().trim();return !q||inboxHay(d).includes(q)}""")

rep_in('docs=docs.filter(d=>(inboxFilter.kind',
       "&&(!inboxFilter.q||JSON.stringify(d).toLowerCase().includes(inboxFilter.q.toLowerCase())));",
       "&&inboxHayOk(d)&&advPass(d,advGet('docs')));")
NEWSORT = """docs.sort((a,b)=>{const k=inboxSort.k,sd=inboxSort.d;const val=x=>k==='total'?x.total:k==='wo'?x.total_wo_vat:k==='conf'?(x.confidence==null?1:x.confidence):k==='cp'?String(x.counterparty.name).toLowerCase():x.date;
    const A=val(a),B=val(b);return (A<B?-1:A>B?1:0)*sd||(a.id<b.id?-1:1)});"""
_i = find("&&inboxHayOk(d)&&advPass(d,advGet('docs')));")
if _i >= 0 and 'docs.sort((a,b)=>a.date<b.date?1:-1);' in txt(_i + 1):
    L[_i + 1] = txt(_i + 1).replace('docs.sort((a,b)=>a.date<b.date?1:-1);', NEWSORT, 1)
else:
    log.append('SORT-ANCHOR jo në rreshtin pasues')

rep_in('min-width:220px"></div>', 'min-width:220px"></div>',
       """min-width:220px">
      <button class="btn sm${S.advOpen && S.advOpen.docs ? '' : ' ghost'}" onclick="advToggle('docs')">⚙ Filtër të avancuar${advN('docs') ? ' · ' + advN('docs') + ' aktivë' : ''}</button>
      <button class="btn sm ghost" onclick="openFind()">🔍 Gjej çdo gjë</button></div>""")
ins_after('onclick="openFind()">🔍 Gjej çdo gjë</button></div>', "    ${S.advOpen && S.advOpen.docs ? advBar('docs') : ''}")

rep_in('<table><tr><th>Data</th><th>Lloji</th><th>Pala</th>',
       '<table><tr><th>Data</th><th>Lloji</th><th>Pala</th><th>Nr.</th><th>Aktiviteti / magazina</th><th>Burimi</th><th class="num">Pa TVSH</th><th class="num">TVSH</th><th class="num">Total</th><th>Besueshmëria</th><th>Statusi</th></tr>',
       """<table><tr><th class="srt" onclick="setInboxSort('date')">Data ${sortIco('date')}</th><th>Lloji</th><th class="srt" onclick="setInboxSort('cp')">Pala ${sortIco('cp')}</th><th>Nr.</th><th>Aktiviteti / magazina</th><th>Burimi</th><th class="num srt" onclick="setInboxSort('wo')">Pa TVSH ${sortIco('wo')}</th><th class="num">TVSH</th><th class="num srt" onclick="setInboxSort('total')">Total ${sortIco('total')}</th><th class="srt" onclick="setInboxSort('conf')">Besueshmëria ${sortIco('conf')}</th><th>Statusi</th></tr>""")

TOT = """    ${docs.length ? `<tr class="totrow"><td colspan="6">Totali i ${docs.length} dokumenteve (me filtrat)</td><td class="num">${fmt(docs.reduce((t,d)=>t+d.total_wo_vat,0))}</td><td class="num">${fmt(docs.reduce((t,d)=>t+d.vat,0))}</td><td class="num">${fmt(docs.reduce((t,d)=>t+d.total,0))}</td><td colspan="2" class="mini muted">${docs.filter(d=>d.status==='posted').length} të regjistruar · ${docs.filter(d=>d.status==='review').length} për shqyrtim</td></tr>` : ''}"""
ins_after('clickable ${d._new', TOT)

# ── 5. Raportet ──────────────────────────────────────────────────────────────
rep_in('<input id="rptQ"', '<input id="rptQ"',
       """<button class="btn sm${S.advOpen && S.advOpen.rep ? '' : ' ghost'}" onclick="advToggle('rep')">⚙ Avancuar${advN('rep') ? ' · ' + advN('rep') : ''}</button>
      <button class="btn sm ghost" onclick="openFind()">🔍 Gjej</button>
      <input id="rptQ\"""")
_i = find('<span class="pill mini muted">skopi:')
if _i >= 0:
    if L[_i + 1].strip() == '</div></div>':
        L[_i + 1] = "    </div>\n    ${S.advOpen && S.advOpen.rep ? advBar('rep') : ''}\n  </div>"
    else:
        log.append('CLOSE≠ ' + txt(_i + 1).strip()[:40])

# ── 5b. të dhënat: çdo dokument merr operator/orë (importet FX u shtuan pas ciklit kryesor) ──
SWEEP = "  for (const d of docs) docNorm(d);   // importet me valutë u shtuan pas ciklit kryesor → të njëjtat fusha, pa konsumuar seed-in"
_i = find('docs.sort((a,b)=>a.date<b.date?1:-1);')
if _i >= 0 and 'return {docs,receipts' in txt(_i + 1):
    L[_i] = SWEEP + '\n' + txt(_i)
else:
    log.append('FX-SWEEP: spiranca nuk u gjet (o rreshti pasues nuk është return)')
_j = find('if(d.paid===undefined){')
if _j >= 0:
    L[_j] = "    docNorm(d);\n" + txt(_j)
else:
    log.append('LOAD docNorm: spiranca nuk u gjet')

# dokumentet e reja nga OCR / CIS / hyrje manuale kalojnë nga i njëjti normalizues
rep_in('S.docs.unshift(d);audit(', 'S.docs.unshift(d);audit(', 'S.docs.unshift(docNorm(d));audit(')
rep_in('S.docs.unshift(d);added.push(d);', 'S.docs.unshift(d);added.push(d);', 'docNorm(d);S.docs.unshift(d);added.push(d);')
rep_in("else{S.docs.unshift(Object.assign({id:'d'+Date.now()},base))",
       "S.docs.unshift(Object.assign({id:'d'+Date.now()},base));",
       "S.docs.unshift(docNorm(Object.assign({id:'d'+Date.now()},base)));")


# ── 6. motorit i raporteve ───────────────────────────────────────────────────
rep_in("for(const k of (spec.f||[])){const fl=RF[k]",
       "for(const k of (spec.f||[])){const fl=RF[k];if(fl)rows=rows.filter(fl.f)}",
       "for(const k of (spec.f||[])){const fl=RF[k];if(fl)rows=rows.filter(fl.f)}\n  {const A=S.adv&&S.adv.rep;if(A&&A._n)rows=rows.filter(r=>advPass(r,A));}   // filtra të avancuar nga UI-ja")
rep_in('out.sort(sortFn);', 'out.sort(sortFn);',
       "out.sort(sortFn);\n  {const mn=advMin('rep');if(mn)out=out.filter(x=>Math.abs(x.v[0])>=mn);}")
rep_in('const flt=(spec.f||[]).map(k=>RF[k]?RF[k].s:null).filter(Boolean);',
       'const flt=(spec.f||[]).map(k=>RF[k]?RF[k].s:null).filter(Boolean);',
       "const flt=[...(spec.f||[]).map(k=>RF[k]?RF[k].s:null).filter(Boolean),...(S.adv&&S.adv.rep&&S.adv.rep._n?advSql('rep'):[])];")

# ── 7. topbar ────────────────────────────────────────────────────────────────
rep_in('onclick="syncCIS()" id="btnSync"', '<button class="btn primary" onclick="syncCIS()" id="btnSync">',
       """<button class="btn" onclick="openFind()" title="Çdo dokument, artikull, partner, magazinë ose raport">🔍 Gjej <span class="mini muted">⌘K</span></button>
        <button class="btn primary" onclick="syncCIS()" id="btnSync\">""")

# ── 8. shkruaj ──────────────────────────────────────────────────────────────
if any('FIND(' in x or 'REP(' in x or 'OCC(' in x or 'CLOSE' in x for x in log):
    print('\n'.join(log)); print('ABORT'); sys.exit(2)
out = '\n'.join([l for l in L if l is not None])
out = re.sub(r'\n{3,}', '\n\n', out)
open(P, 'w', encoding='utf-8').write(out)
js = re.search(r"<script>([\s\S]*?)</script>", out).group(1)
open('/tmp/chk.mjs', 'w', encoding='utf-8').write(js)
print('LOG:', log if log else 'asnjë')
print('rreshta:', out.count('\n') + 1, '| bajt:', len(out.encode()))
