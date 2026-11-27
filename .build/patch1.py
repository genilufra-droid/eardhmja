p='/home/user/index.html'; s=open(p,encoding='utf-8').read()
R=[]
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: R.append('MISS(%d) %s'%(c,a[:60])); return
    s=s.replace(a,b)

# 1) Tour: hiqet
rep("    .tours{left:10px;right:10px;bottom:10px}\n","")
rep("  .tours{position:fixed;left:262px;bottom:18px;background:#0f172a;color:#fff;border-radius:10px;padding:10px 12px;font-size:12.5px;z-index:30;max-width:420px;box-shadow:0 12px 30px rgba(15,23,42,.3)}\n  .tours b{color:#5eead4}\n  .tours button{all:unset;cursor:pointer;background:#1f2b40;border-radius:6px;padding:4px 10px;margin-left:6px;font-size:12px}\n","")
rep('        <button class="btn sm" onclick="tourStart()">\u25b6 Demo e udh\u00ebhequr</button>\n        ','')
rep("if(S.view==='assist'){const m=document.getElementById('msgs');if(m)m.scrollTop=m.scrollHeight}renderTour()}",
    "if(S.view==='assist'){const m=document.getElementById('msgs');if(m)m.scrollTop=m.scrollHeight}")
i=s.find("/* --- demonstrim i udh\u00ebhequr")
j=s.find("/* =========================================================\n   6. PAMJET")
if not (0<i<j): R.append('TOUR bounds %d %d'%(i,j))
else: s=s[:i]+s[j:]

# 2) Tituj & fraze
rep("<title>Autopilot Faturash \u2014 Prototip (mock data)</title>","<title>Autopilot Faturash \u2014 back office dokumentesh</title>")
rep("Autopilot Faturash<small>Prototip \u00b7 t\u00eb dh\u00ebna mock</small>","Autopilot Faturash<small>Back office dokumentesh</small>")
rep("<span class=\"muted\">Ruhet lokalisht (localStorage). Asgj\u00eb nuk shkon n\u00eb cloud.</span>","<span class=\"muted\">Ruhet lokalisht (localStorage).</span>")
rep("S.lastSync||'asnj\u00ebher\u00eb (prototip)'","S.lastSync||'asnj\u00ebher\u00eb'")
rep("if(!confirm('T\u00eb rivendosen t\u00eb dh\u00ebnat mock n\u00eb gjendjen fillestare?'))","if(!confirm('T\u00eb rivendosen t\u00eb dh\u00ebnat n\u00eb gjendjen fillestare (i nj\u00ebjti seed)?'))")
rep("what:'T\u00eb dh\u00ebnat mock u gjeneruan (seed 20261126)'","what:'Gjendja u nd\u00ebrtua nga seed-i 20261126'")
s=s.replace(" (mock)","")

# 3) Sh\u00ebnime n\u00eb pamje
rep("""    <p class="small muted">N\u00eb versionin real: kamera e telefonit (PWA), email i p\u00ebrcjell\u00eb ose WhatsApp. K\u00ebtu zgjidh nj\u00eb nga mostrat ose ngarko nj\u00eb foto (ekstraktimi simulohet).</p>\n""","")
rep("""N\u00eb versionin real: pagesat vijn\u00eb nga bank\u00eb/import CSV (ose sh\u00ebnohen nga kontabilistja) \u2014 k\u00ebtu jan\u00eb p\u00ebr demonstrim. Shitjet me para n\u00eb dor\u00eb konsiderohen gjithmon\u00eb t\u00eb inkasuar.</div>""",
    """Pagesat vijn\u00eb nga bank\u00eb/import CSV ose sh\u00ebnohen nga kontabilistja. Shitjet me para n\u00eb dor\u00eb konsiderohen t\u00eb inkasuar.</div>""")
rep("""N\u00eb versionin real: k\u00ebrkes\u00eb automatike te magazinieri + bllokim i ristokimit pa dokument.""","""Rregulli: k\u00ebrkes\u00eb automatike te magazinieri dhe bllokim i ristokimit pa dokument.""")
rep("""Fatura korrigjuese & anulimet: n\u00eb prototip trajtohen si dokument i ri me FIC t\u00eb vet\u00eb (sipas rregullit t\u00eb DPT).""",
    """Fatura korrigjuese & anulimet: dokument i ri me FIC t\u00eb vet\u00eb (sipas rregullit t\u00eb DPT).""")
rep("""<span class="mini muted">n\u00eb versionin real edhe Financa 5 / Alpha</span>""","""<span class="mini muted">edhe Financa 5 / Alpha</span>""")
rep("""P\u00ebrputhja b\u00eehet me (NIPT p\u00ebrball\u00eb + vler\u00eb \u00b15% + muaj). N\u00eb versionin real shtohet data & numri i referenc\u00eas.""",
    """P\u00ebrputhja b\u00eehet me NIPT p\u00ebrball\u00eb + vler\u00eb \u00b15% + muaj.""")
rep("""Prek nj\u00eb artikull (shkurtore p\u00ebr demonstrim):""","""Prek nj\u00eb artikull:""")
rep("""<h3>\u00c7far\u00eb ndodh pas \u00e7do prekjeje <span class="sub">logjika e nj\u00ebjt\u00eb me versionin real</span></h3>""","""<h3>\u00c7far\u00eb ndodh pas \u00e7do prekjeje</h3>""")
rep("""  <p class="mini muted">N\u00eb versionin real kjo faqe p\u00ebrdoret rrall\u00eb \u2014 vet\u00ebm p\u00ebr dokumente q\u00eb as CIS, as OCR nuk i kap (p.sh. qira nga individ, detyrime doganore). \u00c7do fush\u00eb e ndryshuar shkruhet n\u00eb <span class="mono">audit_log</span>.</p>""",
    """  <p class="mini muted">Vet\u00ebm p\u00ebr dokumente q\u00eb as CIS as OCR nuk i kap (qira nga individ\u00eb, detyrime doganore). \u00c7do fush\u00eb e ndryshuar shkruhet n\u00eb <span class="mono">audit_log</span>.</p>""")
rep("""Konsolidimi n\u00eb prototip zbris""","""Konsolidimi zbris""")

# 4) Asistenti: karta "Si funksionon"
i=s.find('<div class="card"><h3>Si funksionon (n\u00eb versionin real)</h3>')
if i<0: R.append('kartat e asistentit mungon')
else:
    j=s.find("</div></div>`;\n}", i)
    s=s[:i]+"</div>`;\n}"+s[j+len("</div></div>`;\n}"):]
    s=s.replace('return `<div class="grid g21"><div class="card chat"><h3>${esc(who)}','return `<div class="grid"><div class="card chat"><h3>${esc(who)}')
rep("""(para pagave/amortizimit; stoku i pashitur nuk \u00ebsht\u00eb zbritur n\u00eb prototip)""","""(para pagave dhe amortizimit; stoku i pashitur nuk zbritet)""")
rep("""N\u00eb versionin real LLM-ja do ta p\u00ebrkthente n\u00eb SQL; n\u00eb prototip provo fjal\u00ebt: <i>fitim, shitje, blerje, shpenzime, tvsh, furnitor, pa fatur\u00eb, krahaso, marzh</i>.""",
    """Fjal\u00eb ky\u00e7e: <i>fitim, rezultat, shitje, blerje, shpenzime, TVSH, furnitor\u00eb, mall pa fatur\u00eb, stok, pagesa, \u00e7mime, krahaso, marzh, konsolidim</i>.""")

# 5) Raportet
rep("""'N\u00ebse lista \u00ebsht\u00eb bosh, do t\u00eb thot\u00eb se \u00e7do pranim ka fatur\u00eb dhe asnj\u00eb artikull nuk \u00ebsht\u00eb n\u00ebn 8 nj\u00ebsi \u2014 gjendje ideale.'""","""'List\u00eb bosh = \u00e7do pranim ka fatur\u00eb dhe asnj\u00eb artikull n\u00ebn prag.'""")
rep("""'Kapaciteti i vler\u00ebsuar \u00ebsht\u00eb vler\u00ebsim i prototipit (n\u00eb cloud: nga metat e magazin\u00ebs).'""","""'Kapaciteti vjen nga metat e magazin\u00ebs.'""")
rep("""'Sot prototipi merr 8 nj\u00ebsi prag \u2014 n\u00eb cloud: pritet n\u00eb artikull.'""","""'Pragu merret nga articles.reorder_qty.'""")
rep("""'Performanca & dyshimet (shih edhe reportin e administratorit).'""","""'Performanca e kasier\u00ebv\u00eb dhe mbinivjeljet e \u00e7mimeve.'""")
rep("""<h3>${REPORTS.length} raporte, ${CATS.length} kategori <span class="sub">secili me grupim, masa dhe filtra t\u00eb vet\u00ebt \u2014 asnj\u00eb nuk rip\u00ebrs\u00ebrit tjetrin</span></h3>""",
    """<h3>${REPORTS.length} raporte <span class="sub">${CATS.map(c=>c[1].replace(/^\\S+ /,'')+' '+c[2]).join(' \u00b7 ')}</span></h3>""")
rep("""<span class="pill">${u.dup?'\u26a0 '+u.dup+' raporte me dalje t\u00eb nj\u00ebjt\u00eb':'\u2713 ' + u.total + '/' + u.total + ' dalje unike n\u00eb k\u00ebt\u00eb kategori'}</span>\n      ""","")
rep("""<button class="btn sm ghost" onclick="toggleRepSql()">${S.rep.sql?'Fshih':'Shfaq'} SQL \u2014 q\u00eb ta verifikoj\u00eb kontabilistja</button>""",
    """<button class="btn sm ghost" onclick="toggleRepSql()">${S.rep.sql?'Fshih SQL':'Shfaq SQL'}</button>""")
rep("""Asnj\u00eb rresht me k\u00ebta filtra \u2014 raportin e sakt\u00eb e k\u00ebrkon n\u00eb t\u00eb dh\u00ebnat reale (nuk po t\u00eb tregoj numra t\u00eb sajuar).""","""Asnj\u00eb rresht p\u00ebr k\u00ebta filtra.""")

# 6) Migrimi & skema
rep("""<span class="sub">prototip \u2192 cloud me t\u00eb dh\u00ebna reale</span>""","""<span class="sub">lokal \u2192 Supabase</span>""")
rep("""<h3>Harta e t\u00eb dh\u00ebnave mock \u2192 tabela</h3>""","""<h3>Harta e t\u00eb dh\u00ebnave \u2192 tabela</h3>""")
rep("""<tr><th>N\u00eb prototip</th><th>N\u00eb Supabase</th>""","""<tr><th>N\u00eb aplikacion</th><th>N\u00eb Supabase</th>""")
rep("""<span class="sub">Postgres 17 \u00b7 e nj\u00ebjta logjik\u00eb me prototipin</span>""","""<span class="sub">Postgres 17</span>""")
rep("""-- Skema minimale q\u00eb pasqyron 1:1 k\u00ebt\u00eb prototip (do t\u00eb ekzekutohet si migrim n\u00eb nj\u00eb projekt t\u00eb ri Supabase)""",
    """-- Skema e aplikacionit \u2014 ekzekutohet si migrim n\u00eb Supabase""")
rep("""dl('arkiva-prototip-full.json',JSON.stringify({companies:COMPANIES,activities:ACTIVITIES,warehouses:WAREHOUSES,state:S,exported_at:nowStr(),version:'proto-v1'}""",
    """dl('autopilot-te-dhenat.json',JSON.stringify({companies:COMPANIES,activities:ACTIVITIES,warehouses:WAREHOUSES,state:S,exported_at:nowStr(),version:'1'}""")
rep("""<div class="notice blue" style="margin-bottom:14px">Konsolidim i thjesht\u00eb: mbledhim kompanit\u00eb""","""<div class="notice blue" style="margin-bottom:14px">Konsolidim: kompanit\u00eb""")
open(p,'w',encoding='utf-8').write(s)
print('\n'.join(R) if R else 'PA PROBLEME')
print('linja:',s.count(chr(10))+1)
