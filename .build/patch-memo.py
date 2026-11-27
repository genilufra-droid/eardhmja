#!/usr/bin/env python3
"""Rrëzime të kapura nga testi multi-kompani në `memo()` (përmbledhja e javës):
   1) `acts[0].a.name` binte nëse një tenant nuk ka aktivitete në strukturën e bazës;
   2) data ishte e fiksuar ('E hënë, 30 nëntor 2026') pavarësisht TODAY.
Llogaritje: të dyja ndodhin në të njëjtin `return` të memo(), që thirret nga vDash + vReports."""
import sys

APP = '/home/user/index.html'
s = open(APP, encoding='utf-8').read()

OLD_ACTS = "  const acts=ACTIVITIES.filter(a=>cons||a.company_id===S.companyId).map(a=>({a,s:sums(S.docs.filter(d=>d.activity_id===a.id&&monthOf(d.date)==='2026-11'),cons)})).sort((x,y)=>x.s.margin-y.s.margin);\n"
NEW_ACTS = (OLD_ACTS +
            "  // tenant pa aktivitete (ose strukturë e re që s’i ka të plotësuara) → rresht shpjegues, jo pamje e bardhë\n"
            "  const weakLine=acts.length?`<li>Aktiviteti më i dobët: <b>${esc(acts[0].a.name)}</b> me marzh ${pct(acts[0].s.profit,acts[0].s.sales)}; më i forti: <b>${esc(acts[acts.length-1].a.name)}</b> (${pct(acts[acts.length-1].s.profit,acts[acts.length-1].s.sales)}).</li>`"
            ":`<li>Aktiviteti më i dobët: <b>—</b> · ${esc(S.companyId==='all'?'grupi':co(S.companyId).name)} nuk ka aktivitete në strukturë (tabela <span class=\"mono\">activities</span>).</li>`;\n"
            "  const hdr=(d=>['e diel','e hënë','e martë','e mërkurë','e enjte','e premte','e shtunë'][d.getDay()]+', '+d.getDate()+' '+['janar','shkurt','mars','prill','maj','qershor','korrik','gusht','shtator','tetor','nëntor','dhjetor'][d.getMonth()]+' '+d.getFullYear())(new Date(TODAY+'T00:00:00'));\n")

OLD_HDR = "<b>E hënë, 30 nëntor 2026 · ${cons?"
NEW_HDR = "<b>${hdr} · ${cons?"

OLD_LI = "  <li>Aktiviteti më i dobët: <b>${esc(acts[0].a.name)}</b> me marzh ${pct(acts[0].s.profit,acts[0].s.sales)}; më i forti: <b>${esc(acts[acts.length-1].a.name)}</b> (${pct(acts[acts.length-1].s.profit,acts[acts.length-1].s.sales)}).</li>\n"
NEW_LI = "  ${weakLine}\n"

for name, old, new in (('acts[0] → weakLine', OLD_ACTS, NEW_ACTS), ('data e fiksuar → hdr', OLD_HDR, NEW_HDR), ('rreshti i dobët → ${weakLine}', OLD_LI, NEW_LI)):
    if new in s and old not in s:
        print('✓ %s (tashmë)' % name); continue
    if s.count(old) != 1:
        print('✗ %s: %d përputhje' % (name, s.count(old))); sys.exit(2)
    s = s.replace(old, new, 1)
    print('✓ %s' % name)

open(APP, 'w', encoding='utf-8').write(s)
print('✓ index.html: %d kark · %d rreshta' % (len(s), s.count('\n') + 1))
