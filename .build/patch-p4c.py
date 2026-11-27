# Rishkruan huket e §11 te .build/p4.py (zëri + nyjet te faturat).
# Kalimtaret përkthehen me një kalim të vetëm re.sub:
#   @1 → "    @2 → \"    @3 → '    @4 → \    @5 → ${    @6 → ${d.id}
import re
p = '/home/user/.build/p4.py'
s = open(p, encoding='utf-8').read()
if '# ── 17. §11 ZËRI' in s:
    a = s.index('# ── 17. §11 ZËRI'); b0 = s.index("if any('FIND(' in x")
    s = s[:a] + s[b0:]
    print('huket e vjetra të §11 u heqën')

# Kalimtaret shkruajnë GJITHMONË tekstin siç del në index.html (pa backslash),
# sepse rep_in() krahason me atë tekst.
# @1 = " (në indeksin e tekstit = " e thjeshtë)   @2 = \" në skedar
# @3 = '   @4 = \' (në indeks = \')   @5 = ${   @6 = ${d.id}   @7 = ✓
MAP = {'1': chr(34), '2': chr(92) + chr(34), '3': chr(39), '4': chr(92) + chr(39), '7': chr(10003),
       '5': chr(36) + chr(123), '6': chr(36) + '{d.id}'}
tr = lambda t: re.sub(r'@([1-7])', lambda m: MAP[m.group(1)], t)

H = []
H.append('''rep_in(@1const msgs=S.chat[key]||[];@1, @1const msgs=S.chat[key]||[];@1,
       @1const msgs=S.chat[key]||[];const vbar=voiceBar();const ckey=key;@1)''')
H.append('''rep_in(@1placeholder=@2Shkruaj pyetjen shqip@1,
       @1>@2input name=@2q@2 placeholder=@2Shkruaj pyetjen shqip@1,
       @1>@2button class=@2btn sm ghost@2 type=@2button@2 title=@2Dikto me zë (Web Speech Recognition · sq-AL)@2 onclick=@2micAsk(this.form)@2>🎤</button>@2input name=@2q@2 placeholder=@2Shkruaj pyetjen shqip@1)''')
H.append('''rep_in(@1Pyet</button>@5vbar, @1Pyet</button>@1, @1Pyet</button>@5vbar}@1)''')
H.append('''rep_in(@1${m.r}===@3u@3?esc(m.t):m.t}@1,
       @1${m.r}===@3u@3?esc(m.t):m.t}@1,
       @1${m.r}===@4u@4?esc(m.t):docLinks(m.t)}@5msgSpeak(m,mi)}@1)''')
H.append('''rep_in(@1msgs.map(m=>@1, @1msgs.map(m=>@1, @1msgs.map((m,mi)=>@1)''')
H.append('''rep_in(@1t:answer(q)@5, @1t:answer(q)@5, @1t:answerEx(q)@5)''')
H.append('''rep_in(@1if(S.chat[key].length>40)S.chat[key].splice(0,2);save();render();@1,
       @1save();render();@1, @1save();render();voiceAfter(ckey);@1)''')
H.append('''rep_in(@1<span class=@1sub@1>renditur sipas rrezikut</span></h3>@1,
       @1<span class=@1sub@1>renditur sipas rrezikut</span></h3>@1,
       @1<span class=@2sub@2>renditur sipas rrezikut</span></h3> @1 + @1<button class=@2btn sm ghost@2 title=@2Asistenti: listë me nyje për secilën faturë@2 onclick=@2ask(@3cilat fatura nuk janë paguar@3)@2>🧾 Nga asistenti</button> @1
       + @1<button class=@2btn sm ghost@2 title=@2Excel i të papaguarave për kontabilistin@2 onclick=@2xlsxLate()@2>⬇ Excel</button> @1
       + @1<button class=@2btn sm ghost@2 title=@2Përmbledhje PDF + WhatsApp + lexohet me zë@2 onclick=@2latePackSend(@3@3)@2>📄 Dërgo përmbledhjen</button> @1
       + @1<button class=@2btn sm ghost@2 title=@2Lexo gjendjen e aging-ut me zë@2 onclick=@2speak(agingSay(),@2raw:true@2)@2>🔊 Lexo</button>@1)''')
H.append('''rep_in(@1<@1button class=@1btn sm@1 onclick=@1event.stopPropagation();markPaid(@4@6@4)@1>@7 Paguar@1,
       @1<@1button class=@1btn sm@1 onclick=@1event.stopPropagation();markPaid(@4@6@4)@1>@7 Paguar@1,
       @1<@2button class=@2icob@2 title=@2Hap faturën dhe lexo përmbledhjen me zë@2 onclick=@2openDocRef(@4@6@4)@2>🧾@1 + @1<@2button class=@2btn sm@2 onclick=@2event.stopPropagation();markPaid(@4@6@4)@2>@7 Paguar@1)''')
H.append('''rep_in(@1<button class=@1icob@1 title=@1Kërko faturën fiskale nga easyPos@1,
       @1<button class=@1icob@1 title=@1Kërko faturën fiskale nga easyPos@1,
       @1<button class=@2icob@2 title=@2Hap faturën dhe lexo përmbledhjen me zë@2 onclick=@2openDocRef(@3@6@3)@2>🧾</button><button class=@2icob@2 title=@2Kërko faturën fiskale nga easyPos@1)''')

out = '\n'.join(tr(x) for x in H)
assert '@' not in out, 'kalimtar i pambaruar'
open('/home/user/.build/p4-hooks17.txt', 'w', encoding='utf-8').write(out)

# (verifikimi bëhet duke ekzekutuar p4.py: REP()/FIND() në log = anker i keq)

i = s.index("if any('FIND(' in x")
s = s[:i] + '# ── 17. §11 ZËRI + NYJET TE FATURAT ──────────────────────────────\n' + out + '\n\n' + s[i:]
open(p, 'w', encoding='utf-8').write(s)
print('p4.py: §11 = %d blloqe rep_in' % len(H))
