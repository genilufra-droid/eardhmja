# Shton te .build/p4.py hooke për §11 (zëri + nyjet te faturat).
# Shtresa e RAW përdor dekorime që përkthehen në kodin burim të p4.py:
#   {T} → "   (hap/mbyll string-un Python)      {d} → \"  (thonjëzë brenda HTML)
#   {A} → '                                      {b} → \   {B} → ${   {M} → ${m.r}
#   {Edoc}/{Emic}/… → emoji (nuk shmangaten kurrë me backslash)
p = '/home/user/.build/p4.py'
s = open(p, encoding='utf-8').read()
if '# ── 17. §11 ZËRI' in s:
    print('p4.py i patch-uar tashmë'); raise SystemExit(0)
HAS_CSS = '.voicebar{' in s

RAW = """
# ── 17. §11 ZËRI + NYJET TE FATURAT (asistenti që flet dhe tregon gjurmë) ──
# 17.1 brezi i zërit + çelësi i bisedës
rep_in(＼Tconst msgs=S.chat[key]||[];＼T, ＼Tconst msgs=S.chat[key]||[];＼T,
       ＼Tconst msgs=S.chat[key]||[];const vbar=voiceBar();const ckey=key;＼T)

# 17.2 forma e pyetjes: butoni i mikrofonit + brezi i zërit poshtë formës
rep_in(＼Tplaceholder=＼dShkruaj pyetjen shqip＼T,
       ＼T>＼dinput name=＼dq＼d placeholder=＼dShkruaj pyetjen shqip＼T,
       ＼T>＼dbutton class=＼dbtn sm ghost＼d type=＼dbutton＼d title=＼dDikto me zë (Web Speech Recognition · sq-AL)＼d onclick=＼dmicAsk(this.form)＼d>{Emic}</button><input name=＼dq＼d placeholder=＼dShkruaj pyetjen shqip＼T)
rep_in(＼Tautocomplete=＼doff＼d>＼dbutton class=＼dbtn primary＼d>Pyet</button></form></div>＼T,
       ＼T</button></form></div>＼T,
       ＼T</button></form>＼D2vbar}</div>＼T)

# 17.3 përgjigjet e asistentit: nyje te numrat + butonat ▶ / ⏹
rep_in(＼T<div class=＼dmsgs＼d id=＼dmsgs＼d>＼D2msgs.length＼T,
       ＼Tmsgs.map(m=>`<div class=＼dmsg ＼M>＼A{m.r===A＼Au＼A?esc(m.t):m.t}</div>`＼B2＼T,
       ＼Tmsgs.map((m,mi)=>`<div class=＼dmsg ＼M>＼A{m.r===A＼Au＼A?esc(m.t):docLinks(m.t)}＼D2msgSpeak(m,mi)}</div>`)＼B2＼T)

# 17.4 answerEx + zëri pas përgjigjes
rep_in(＼Tt:answer(q)＼D2, ＼Tt:answer(q)＼D2, ＼Tt:answerEx(q)＼D2)

# 17.5 arka/aging: lista tek asistenti, Excel, përmbledhje PDF, lexim me zë
rep_in(＼T<h3>Faturat e papaguara <span class=＼dsub＼d>renditur sipas rrezikut</span></h3>＼T,
       ＼T<h3>Faturat e papaguara <span class=＼dsub＼d>renditur sipas rrezikut</span></h3>＼T,
       ＼T<h3>Faturat e papaguara <span class=＼dsub＼d>renditur sipas rrezikut</span></h3> ＼T
       + ＼T<button class=＼dbtn sm ghost＼d title=＼dAsistenti: listë me nyje për secilën faturë＼d onclick=＼dask(A＼Acilat fatura nuk janë paguarA＼A)＼d>{Edoc} Nga asistenti</button> ＼T
       + ＼T<button class=＼dbtn sm ghost＼d title=＼dExcel i të papaguarave për kontabilistin＼d onclick=＼dxlsxLate()＼d>{Exls} Excel</button> ＼T
       + ＼T<button class=＼dbtn sm ghost＼d title=＼dPërmbledhje PDF + WhatsApp + lexohet me zë＼d onclick=＼dlatePackSend(A＼AA＼A)＼d>{Epdf} Dërgo përmbledhjen</button> ＼T
       + ＼T<button class=＼dbtn sm ghost＼d title=＼dLexo gjendjen e aging-ut me zë＼d onclick=＼dspeak(agingSay(),＼draw:true＼d)＼d>{Espk} Lexo</button>＼T)

# 17.6 rreshtat e të papaguarave: nyja {Edoc} hap + lexo para butonit ✓ Paguar
rep_in(＼Tonclick=＼dmarkPaid(A＼B2＼Tid＼B2＼T)＼d>＼K Paguar</button>＼T,
       ＼T>＼K Paguar</button>＼T,
       ＼T"＼dbutton class=＼dicob＼d title=＼dHap faturën dhe lexo përmbledhjen me zë＼d onclick=＼devent.stopPropagation();openDocRef(A＼TidA＼T)＼d>{Edoc}</button>＼K Paguar</button>＼T)

# 17.7 radha e dokumenteve: {Edoc} (hap + lexo) para butonit {Ewa}
rep_in(＼Tonclick=＼dwaSendDoc(＼B2＼Tid＼B2＼T,event)＼d>{Ewa}</button>＼T,
       ＼T<button class=＼dicob＼d title=＼dKërko faturën fiskale nga easyPos＼T,
       ＼T<button class=＼dicob＼d title=＼dHap faturën dhe lexo përmbledhjen me zë＼d onclick=＼dopenDocRef(A＼TidA＼T)＼d>{Edoc}</button><button class=＼dicob＼d title=＼dKërko faturën fiskale nga easyPos＼T)
"""

EMO = {'mic': '\U0001F3A4', 'doc': '\U0001F9FE', 'pdf': '\U0001F4C4',
       'spk': '\U0001F50A', 'wa': '\U0001F4F2', 'xls': '\u2B07'}
rep = {'＼T': chr(34), '＼d': chr(92) + chr(34), '＼A': chr(39), '＼B2': chr(92),
       '＼D2': chr(36) + chr(123), '＼M': chr(36) + '{m.r}', '＼K': chr(0x2713)}
for k, v in EMO.items():
    rep['{E%s}' % k] = v

out = RAW
for k, v in sorted(rep.items(), key=lambda kv: -len(kv[0])):
    out = out.replace(k, v)
import re as _re
bad = sorted(set(_re.findall(r'\{[A-Za-z][A-Za-z0-9_]*\}', out)) - {'{vbar}', '{d.id}'})
assert not bad, 'shenjim i pambaruar: ' + ','.join(bad)
assert chr(0xFF3C) not in out, 'sentinelat e pambaruar'

i0 = -1
VOICE_CSS = '''  .voicebar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:7px 12px;border-bottom:1px solid var(--line);background:rgba(13,148,136,.06)}
  .voicebar select{max-width:250px;font-size:12px;padding:4px 6px;border:1px solid var(--line);border-radius:7px;background:#fff;color:var(--ink)}
  .voicebar .mini{white-space:nowrap}
  .msgfoot{display:flex;gap:6px;align-items:center;margin-top:6px}
  .msgfoot .btn{padding:3px 7px;font-size:11px}
  a.doclink{color:#0b5f59;font-weight:700;text-decoration:underline;text-underline-offset:2px;cursor:pointer}
  a.doclink:hover{background:rgba(13,148,136,.14);border-radius:4px}
  body.print-modal .voicebar,body.print-modal .msgfoot{display:none!important}'''
anchor = 'body.print-mode td.act,body.print-mode th.act{display:none!important}'
if not HAS_CSS:
    assert s.count(anchor) == 1
    s = s.replace(anchor + '"""', anchor + '\n' + VOICE_CSS + '"""', 1)

open('/home/user/.build/p4-hooks17.txt', 'w', encoding='utf-8').write(out)
i = s.index("if any('FIND(' in x")
s = s[:i] + out.lstrip('\n') + '\n' + s[i:]
open(p, 'w', encoding='utf-8').write(s)
print('p4.py: + CSS + §11 (7 blloqe)')
