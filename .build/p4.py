# Fazia D: eksport real (.xlsx / .PDF), printim, butona WhatsApp
import re, sys

P = '/home/user/index.html'
L = open(P, encoding='utf-8').read().split('\n')
F2 = open('/home/user/.build/feat2.js', encoding='utf-8').read().rstrip('\n')
F3 = open('/home/user/.build/feat3.js', encoding='utf-8').read().rstrip('\n')
F4 = open('/home/user/.build/feat4.js', encoding='utf-8').read().rstrip('\n')
log = []
import re as _r2

def txt(i):
    return L[i] or ''

def find(sub, need=1):
    idx = [i for i in range(len(L)) if sub in txt(i)]
    if len(idx) != need:
        log.append('FIND(%d) %s' % (len(idx), sub[:60])); return -1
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

def del_line(sub):
    i = find(sub)
    if i >= 0:
        L[i] = None

# ── 1. CSS për printim ──────────────────────────────────────────────────────
CSS = """  @media print{
    body{background:#fff}
    body.print-mode .app{display:block}
    body.print-mode aside,body.print-mode header.top,body.print-mode .toast,body.print-mode .noprint,
    body.print-mode .chips,body.print-mode .adv,body.print-mode .pill{display:none!important}
    body.print-mode main{margin:0;padding:0}
    body.print-mode .card{border:none;box-shadow:none;padding:0;margin:0 0 10px}
    body.print-mode .grid{display:block}
    body.print-mode table{font-size:9.5pt}
    body.print-mode th{background:#f1f5f9!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    body.print-modal .app{display:none!important}
    body.print-modal .modal{position:static;display:block;background:#fff;padding:0}
    body.print-modal .modal .box{max-width:none;max-height:none;overflow:visible;box-shadow:none;border:none;padding:0;border-radius:0}
    @page{margin:12mm}
  }
  td.act{white-space:nowrap;text-align:right}
  td.act .icob{display:inline-block;width:26px;height:24px;line-height:22px;text-align:center;border:1px solid var(--line);border-radius:6px;
    background:#fff;color:var(--ink);font-size:12.5px;text-decoration:none;cursor:pointer;margin-left:3px;vertical-align:middle}
  td.act .icob:hover{border-color:var(--accent);color:var(--accent)}
  body.print-mode td.act,body.print-mode th.act{display:none!important}
  .voicebar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:7px 12px;border-bottom:1px solid var(--line);background:rgba(13,148,136,.06)}
  .voicebar select{max-width:250px;font-size:12px;padding:4px 6px;border:1px solid var(--line);border-radius:7px;background:#fff;color:var(--ink)}
  .voicebar .mini{white-space:nowrap}
  .msgfoot{display:flex;gap:6px;align-items:center;margin-top:6px}
  .msgfoot .btn{padding:3px 7px;font-size:11px}
  a.doclink{color:#0b5f59;font-weight:700;text-decoration:underline;text-underline-offset:2px;cursor:pointer}
  a.doclink:hover{background:rgba(13,148,136,.14);border-radius:4px}
  body.print-modal .voicebar,body.print-modal .msgfoot{display:none!important}"""
ins_after('@media(max-width:760px){.app{grid-template-columns:1fr}aside{position:static;height:auto}}', CSS)

# ── 2. blogu i eksporteve ───────────────────────────────────────────────────
ins_before('function defaultState(){', F2 + '\n' + F3 + '\n' + F4)

# ── 3. gjendja ──────────────────────────────────────────────────────────────
rep_in('function defaultState(){', "advOpen:{docs:false,rep:false}}}",
       "advOpen:{docs:false,rep:false},contacts:{},waSent:{},iban:{}}}")

# ── 4. runReport: nxjerr vlerat e paformatuara (për qeliza numrike në Excel) ──
rep_in('total:out.length?out.reduce((a,r)=>a+r.v[0],0):0',
       'total:out.length?out.reduce((a,r)=>a+r.v[0],0):0',
       "raw:out.map(r=>({c:r.cells,v:r.v,x:r.x||[]})),total:out.length?out.reduce((a,r)=>a+r.v[0],0):0")

# ── 5. nav + RENDERERS ─────────────────────────────────────────────────────
ins_after("{id:'suppliers',label:'🏭 Furnitorët & rreziqet'},", "  {id:'wa',label:'📲 WhatsApp & dërgesat'},")
rep_in('suppliers:vSuppliers,group:vGroup', 'suppliers:vSuppliers,group:vGroup', 'suppliers:vSuppliers,wa:vWa,group:vGroup')

# ── 6. butonat te Raportet ──────────────────────────────────────────────────
rep_in("onclick=\"exportRep('${spec.id}')\"",
       """<button class="btn sm" onclick="exportRep('${spec.id}')">⬇ CSV i këtij raporti</button>""",
       """<button class="btn sm primary" onclick="xlsxRep('${spec.id}')">⬇ Excel (.xlsx)</button>
        <button class="btn sm" onclick="pdfRep('${spec.id}')">⬇ PDF</button>
        <button class="btn sm ghost" onclick="exportRep('${spec.id}')">⬇ CSV</button>""")
rep_in("onclick=\"exportRepCat('${spec.cat}')\"",
       """</button>""",
       """</button>
        <button class="btn sm primary" onclick="xlsxRepCat('${spec.cat}')">⬇ Excel me ${REPORTS.filter(r=>r.cat===spec.cat).length} fletë</button>""")
rep_in("tabela del e pastër",
       """<button class="btn sm ghost" onclick="toast('Printo me Ctrl/⌘+P — tabela del e pastër')">🖨 Printo</button>""",
       """<button class="btn sm ghost" onclick="printNow('view')">🖨 Printo / Ruaj PDF</button>""")
rep_in('onclick="exportRepAll()"',
       """⬇ Eksporto të ${REPORTS.length} raportet</button>""",
       """⬇ CSV të ${REPORTS.length} raportet</button>
      <button class="btn sm primary" onclick="xlsxRepAll()">⬇ Excel me ${REPORTS.length} fletë</button>""")

# ── 7. Dokumentet: të njëjtat rreshta për pamje + eksporte ──────────────────
rep_in('let docs=scopeDocs({}).concat(S.docs.filter(d=>d.status===',
       "let docs=scopeDocs({}).concat(S.docs.filter(d=>d.status==='rejected'&&(S.companyId==='all'||d.company_id===S.companyId)));",
       'const docs=inboxRows();')
del_line("docs=docs.filter(d=>(inboxFilter.kind==='all'")
del_line('docs.sort((a,b)=>{const k=inboxSort.k,sd=inboxSort.d;')
i = find('const A=val(a),B=val(b);')
if i >= 0:
    L[i] = None
rep_in('onclick="openFind()">🔍 Gjej çdo gjë</button></div>',
       """onclick="openFind()">🔍 Gjej çdo gjë</button></div>""",
       """onclick="openFind()">🔍 Gjej çdo gjë</button>
      <button class="btn sm primary" onclick="xlsxDocs()">⬇ Excel i tabelës</button>
      <button class="btn sm" onclick="pdfDocsT()">⬇ PDF i tabelës</button></div>""")

# ── 8. dokumenti: WhatsApp + PDF + printim ──────────────────────────────────
ins_after("""<button class="btn danger" onclick="decide('${d.id}','rejected')">Refuzo</button>""",
"""    <a class="btn sm primary" target="_blank" rel="noopener" href="${waHref(d)}" onclick="waMark('${d.id}','${waEsc(d.counterparty.name)}')">📲 Dërgo në WhatsApp</button>${(S.waSent||{})[d.id]?`<span class="mini muted">hapur ${S.waSent[d.id]}</span>`:''}
    <button class="btn sm" onclick="pdfInvoice('${d.id}')">📄 Fatura si PDF</button>
    <button class="btn sm ghost" onclick="printNow('modal')">🖨 Printo</button>""")
rep_in('📲 Dërgo në WhatsApp</button>', '📲 Dërgo në WhatsApp</button>', '📲 Dërgo në WhatsApp</a>')

# ── 9. vMatch: buton WhatsApp për çdo pranim pa faturë ──────────────────────
rep_in("""onclick="remind('${r.id}')">✉ Kërko faturën</button>""",
       """<button class="btn sm" onclick="remind('${r.id}')">✉ Kërko faturën</button>""",
       """<button class="btn sm" onclick="remind('${r.id}')">✉ Kërko faturën</button> <a class="btn sm primary" target="_blank" rel="noopener" href="${waReceiptHref(r)}" onclick="waMark('${r.id}','${waEsc(r.supplier.name)}')">📲 WhatsApp</a>""")

# ── 10. kartelida e partnerit: kujtesa me WhatsApp ───────────────────────────
rep_in("🏭 Te furnitorët</button>", """<button class="btn sm" onclick="closeModal();go('suppliers')">🏭 Te furnitorët</button>""",
       """<a class="btn sm primary" target="_blank" rel="noopener" href="${waStatementHref(name)}">📲 Dërgo kujtesën</a>
    <button class="btn sm" onclick="closeModal();go('suppliers')">🏭 Te furnitorët</button>""")

# ── 11. libri i TVSH: Excel + PDF ───────────────────────────────────────────
rep_in('⬇ CSV i librave (shitje + blerje)</button>',
       """⬇ CSV i librave (shitje + blerje)</button>""",
       """⬇ CSV i librave (shitje + blerje)</button> <button class="btn sm primary" onclick="xlsxVat()">⬇ Excel i librave TVSH</button>
        <button class="btn sm" onclick="pdfVat()">⬇ PDF i librave TVSH</button> <button class="btn sm ghost" onclick="printNow('view')">🖨 Printo</button>""")

# ── 12. rreshti i eksporteve: paketë për kontabilistin ───────────────────────
rep_in('onclick="exportCSV()"',
       """<button class="btn sm" onclick="exportCSV()">⬇ CSV dokumentet (për kontabilistin)</button>""",
       """<button class="btn sm primary" onclick="xlsxTables()">⬇ Excel për kontabilistin (5 fletë)</button>
      <button class="btn sm" onclick="pdfTables()">⬇ PDF dokumente &amp; stok</button>
      <button class="btn sm" onclick="exportCSV()">⬇ CSV dokumentet</button>""")

# ── 13. kartela e eksporteve sipas aktivitetit te asistenti + mbyll grid-in ──
_ai = find('placeholder="Shkruaj pyetjen shqip')
if _ai >= 0:
    if '  </div>`;' not in txt(_ai + 1):
        log.append('FORM(%d) %s' % (_ai + 2, txt(_ai + 1)[:40]))
    else:
        L[_ai + 1] = '  </div>\n    <div class="card"><h3>Eksporte &amp; dërgesa sipas aktivitetit <span class="sub">Excel · PDF · printim · WhatsApp — gjithçka mbi filtrat e aktivitetit</span></h3>${vWaAct()}</div></div>`;'

# ── 14. pranimet nga telefoni: fusha e sasisë统一 (qty_received) ──────────────
rep_in('lines:mob.lines.map(l=>({...l,qty_invoiced:',
       "lines:mob.lines.map(l=>({...l,qty_invoiced:cand?l.qty:0}))",
       "lines:mob.lines.map(l=>({...l,qty_received:l.qty_received!=null?l.qty_received:l.qty,qty_invoiced:cand?l.qty:0}))")

# ── 15. kolona e veprimeve te tabela e dokumenteve (WhatsApp · PDF · print) ──
rep_in("Pa TVSH ${sortIco('wo')}", "<th>Statusi</th></tr>", '<th>Statusi</th><th class="act">Veprimi</th></tr>')
_i = find('huaj · ${d.pay_deadline}')
if _i >= 0:
    _t = txt(_i)
    _cell = ('<td class="act" onclick="event.stopPropagation()">'
             '<button class="icob" title="Kërko faturën fiskale nga easyPos (Self Care) dhe dërgoje në WhatsApp" '
             'onclick="waSendDoc(\'${d.id}\',event)">📲</button>'
             '<button class="icob" title="Hap faturën dhe lexo përmbledhjen me zë" onclick="openDocRef(\'${d.id}\')">🧾</button>' +
             '<button class="icob" title="Kopjo linkun e faturës (nyja #doc=ID)" onclick="copyDocLink(\'${d.id}\')">🔗</button>' +
             '<button class="icob" title="Fatura si PDF" onclick="pdfInvoice(\'${d.id}\')">\U0001F4C4</button>'
             '<button class="icob" title="Printo fatur\u00ebn" onclick="showDoc(\'${d.id}\');printNow(\'modal\')">\U0001F5A8</button>'
             '</td>')
    _pat = _r2.compile(r'</td></tr>(`\))')
    if len(_pat.findall(_t)) != 1:
        log.append('ACT(%d)' % len(_pat.findall(_t)))
    else:
        _t2 = _pat.sub(lambda m: '</td>' + _cell + '</tr>' + m.group(1), _t)
        _Q = chr(34); _B = chr(92)
        _cands = ['colspan=' + _Q + '11' + _Q, 'colspan=' + _B + _Q + '11' + _B + _Q]
        _hits = [c for c in _cands if c in _t2]
        if len(_hits) != 1:
            log.append('COLSPAN(%d)' % len(_hits))
        else:
            _t2 = _t2.replace(_hits[0], _hits[0].replace('11', '12'), 1)
            L[_i] = _t2
_i2 = find('Totali i ${docs.length} dokumenteve (me filtrat)')
if _i2 >= 0:
    _t = txt(_i2)
    _m = [x for x in _t.split('<td ') if x.startswith('colspan=') and 'mini muted' in x]
    if len(_m) != 1:
        log.append('TOTROW(%d)' % len(_m))
    else:
        L[_i2] = _t.replace(_m[0], _m[0].replace('"2"', '"3"'), 1)

# ── 16. skema cloud: gjurmë dërgesash WhatsApp + log eksportesh ──────────────
_extra = open('/home/user/.build/sql_extra.sql', encoding='utf-8').read().rstrip('\n')
_anchor = "and (m.warehouse_id is null or m.warehouse_id = documents.warehouse_id)));"
rep_in(_anchor, _anchor + "`;", _anchor + "\n" + _extra + "`;", 1)

# ── 17. §11 ZËRI + NYJET TE FATURAT (asistenti që flet + nyje te faturat) ──
# Rregulli: ankorët janë pa ' dhe pa backslash; zëvendësimet shtojnë vetëm tekste
# me ", të cilat shkruhen \" (si kodi ekzistues i p4.py).
rep_in("const msgs=S.chat[key]||[];", "const msgs=S.chat[key]||[];",
       "const msgs=S.chat[key]||[];const vbar=voiceBar();")
rep_in("<input name=\"q\" placeholder=\"Shkruaj pyetjen shqip", "<input name=\"q\" placeholder=\"Shkruaj pyetjen shqip",
       "<button class=\"btn sm ghost\" title=\"Dikto me zë (sq-AL)\" onclick=\"micAsk(this.form)\">🎤</button><input name=\"q\" placeholder=\"Shkruaj pyetjen shqip")
rep_in("</form></div>", "</form></div>", "</form>${vbar}</div>")
rep_in("?esc(m.t):m.t}</div>", "?esc(m.t):m.t}</div>",
       "?esc(m.t):docLinks(m.t)}${msgSpeak(m,mi)}</div>")
rep_in("msgs.map(m=>", "msgs.map(m=>", "msgs.map((m,mi)=>")
rep_in("t:answer(q)}", "t:answer(q)}", "t:answerEx(q),s:sayFor(q)}")
rep_in("splice(0,2);save();render();", "splice(0,2);save();render();",
       "splice(0,2);save();render();voiceAfter(chatKey());")
rep_in("<span class=\"sub\">renditur sipas rrezikut</span></h3>", "<span class=\"sub\">renditur sipas rrezikut</span></h3>",
       "<span class=\"sub\">renditur sipas rrezikut</span></h3> <button class=\"btn sm ghost\" title=\"Asistenti: listë me nyje për secilën faturë\" onclick=\"ask('cilat fatura nuk janë paguar')\">🧾 Nga asistenti</button> <button class=\"btn sm ghost\" title=\"Excel i të papaguarave për kontabilistin\" onclick=\"xlsxLate()\">⬇ Excel</button> <button class=\"btn sm ghost\" title=\"Përmbledhje PDF + WhatsApp + lexohet me zë\" onclick=\"latePackSend()\">📄 Dërgo përmbledhjen</button> <button class=\"btn sm ghost\" title=\"Lexo gjendjen e aging-ut me zë\" onclick=\"speak(agingSay(),{raw:true})\">🔊 Lexo</button>")
rep_in(">✓ Paguar</button>", "<button class=\"btn sm\" onclick=\"event.stopPropagation();markPaid('${d.id}')\">✓ Paguar</button>",
       "<button class=\"icob\" title=\"Hap faturën dhe lexo përmbledhjen me zë\" onclick=\"openDocRef('${d.id}')\">🧾</button><button class=\"btn sm\" onclick=\"event.stopPropagation();markPaid('${d.id}')\">✓ Paguar</button>")

# 17b. modalokapi i dokumentit: 🔗 Kopjo linkun, para butonit 🖨 Printo
_old = "<button class=\"btn sm ghost\" onclick=\"printNow('modal')\">"
_new = ("<button class=\"btn sm ghost\" title=\"Kopjo linkun e këtij dokumenti (hap faturën me nyjën #doc=ID)\" "
        "onclick=\"copyDocLink('${d.id}')\">\U0001F517 Kopjo linkun</button>") + _old
_n = sum(l.count(_old) for l in L if l)
if _n != 1:
    log.append('MODAL(%d)' % _n)
else:
    for _k in range(len(L)):
        if L[_k] and _old in L[_k]:
            L[_k] = L[_k].replace(_old, _new, 1)
            log.append('OK(modal link)')

# 17c. fillimi nga nyja e thellë: index.html#doc=ID hap faturën dhe e lexon
_ri = [k for k, l in enumerate(L) if (l or '').strip() == 'render();']
if len(_ri) != 1:
    log.append('FIND(render=%d)' % len(_ri))
else:
    L[_ri[0]] = ("render();\n"
                 "if (typeof window !== 'undefined') { try { openDocHash() } catch (e) { }\n"
                 "  window.addEventListener('hashchange', () => { try { openDocHash() } catch (e) { } }); }")
    log.append('OK(hash boot)')

if any('FIND(' in x or 'REP(' in x or 'OCC(' in x or 'FORM(' in x for x in log):
    print('\n'.join(log)); print('ABORT'); sys.exit(2)
out = '\n'.join([l for l in L if l is not None])
out = re.sub(r'\n{3,}', '\n\n', out)
open(P, 'w', encoding='utf-8').write(out)
js = re.search(r"<script>([\s\S]*?)</script>", out).group(1)
open('/tmp/chk.mjs', 'w', encoding='utf-8').write(js)
print('LOG:', log if log else 'asnjë')
print('rreshta:', out.count('\n') + 1, '| bajt:', len(out.encode()))
