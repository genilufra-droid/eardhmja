"""§11 (zëri + nyjet te faturat) → .build/p4.py.

Rregulli i fituar me provë: ankorët shkruhen pa ' dhe pa backslash (formati
"…\"…" i kodit ekzistues të p4.py); zëvendësimet që përmbajnë ' shkruhen me
formatin ekzistues \\' (në index.html del ' thjesht)."""
p = '/home/user/.build/p4.py'
Q = chr(34); B = chr(92); S = chr(39); D = chr(36) + chr(123)
CK = chr(10003); RCP = chr(129566); MICRO = chr(127908); XL = chr(11015); PDFI = chr(128196); SPK = chr(128280)


def pat(t):
    assert S not in t and B not in t, 'pat(): pa ' + S + ' dhe pa backslash'
    return Q + t.replace(Q, B + Q) + Q


def val(t):
    assert S not in t and B not in t, 'val(): përdor val1()'
    return Q + t.replace(Q, B + Q) + Q


def val1(t):
    return S + t.replace(S, B + S) + S


def btn(cls, title, onclick, label):
    return '<button class="' + cls + '" title="' + title + '" onclick="' + onclick + '">' + label + '</button>'


def call1(fn, arg):
    # në index.html thërresat brenda onclick="…" janë thjesht me ' (pa backslash)
    return fn + '(' + S + arg + S + ')'


MIC = btn('btn sm ghost', 'Dikto me zë (sq-AL · Web Speech Recognition)', 'micAsk(this.form)', MICRO)
ASKB = btn('btn sm ghost', 'Asistenti: listë me nyje për secilën faturë', call1('ask', 'cilat fatura nuk janë paguar'), RCP + ' Nga asistenti')
XLSB = btn('btn sm ghost', 'Excel i të papaguarave për kontabilistin', 'xlsxLate()', XL + ' Excel')
PACKB = btn('btn sm ghost', 'Përmbledhje PDF + WhatsApp + lexohet me zë', 'latePackSend()', PDFI + ' Dërgo përmbledhjen')
SAYB = btn('btn sm ghost', 'Lexo gjendjen e aging-ut me zë', 'speak(agingSay(),"raw:true")', SPK + ' Lexo')
EYE = btn('icob', 'Hap faturën dhe lexo përmbledhjen me zë', call1('openDocRef', D + 'd.id'), RCP)
H3 = '<span class="sub">renditur sipas rrezikut</span></h3>'
ROWOPEN = 'stopPropagation();' + 'markPaid' + '('

H = []
H.append('rep_in(' + pat('const msgs=S.chat[key]||[];') + ', ' + pat('const msgs=S.chat[key]||[];') + ', ' + val('const msgs=S.chat[key]||[];const vbar=voiceBar();const ckey=key;') + ')')
H.append('rep_in(' + pat('<input name="q" placeholder="Shkruaj pyetjen shqip') + ', ' + pat('<input name="q" placeholder="Shkruaj pyetjen shqip') + ', ' + val(MIC + '<input name="q" placeholder="Shkruaj pyetjen shqip') + ')')
H.append('rep_in(' + pat('</form></div>') + ', ' + pat('</form></div>') + ', ' + val('</form>' + D + 'vbar}</div>') + ')')
H.append('rep_in(' + pat('?esc(m.t):m.t}</div>') + ', ' + pat('?esc(m.t):m.t}</div>') + ', ' + val('?esc(m.t):docLinks(m.t)}' + D + 'msgSpeak(m,mi)}</div>') + ')')
H.append('rep_in(' + pat('msgs.map(m=>') + ', ' + pat('msgs.map(m=>') + ', ' + val('msgs.map((m,mi)=>') + ')')
H.append('rep_in(' + pat('t:answer(q)}') + ', ' + pat('t:answer(q)}') + ', ' + val('t:answerEx(q)}') + ')')
H.append('rep_in(' + pat('splice(0,2);save();render();') + ', ' + pat('splice(0,2);save();render();') + ', ' + val('splice(0,2);save();render();voiceAfter(ckey);') + ')')
H.append('rep_in(' + pat(H3) + ', ' + pat(H3) + ',\n       ' + val(H3 + ' ') + ' + ' + val1(ASKB + ' ') + ' + ' + val(XLSB + ' ') + ' + ' + val(PACKB + ' ') + ' + ' + val1(SAYB) + ')')
H.append('rep_in(' + pat(ROWOPEN) + ', ' + pat(ROWOPEN) + ', ' + val1(EYE + '<button class="btn sm" onclick="' + ROWOPEN) + ')')
out = '\n'.join(H) + '\n'

s = open(p, encoding='utf-8').read()
if '# ── 17. §11 ZËRI' in s:
    a = s.index('# ── 17. §11 ZËRI'); b0 = s.index("if any('FIND(' in x")
    s = s[:a] + s[b0:]
# radha e dokumenteve: 🧾 futet te _cell i hapit 15 (e njëjta formë kodimi)
# radha e dokumenteve: 🧾 futet te _cell i hapit 15 (rresht me rresht, pa shmangie)
LN15 = "             " + chr(39) + "</td>" + chr(39) + ")"
EYE_LN = "             " + chr(39) + EYE + chr(39) + " + " + chr(39) + "</td>" + chr(39) + ")"
lines = s.split("\n")
n = 0
for k, l in enumerate(lines):
    if l == LN15 or ("openDocRef(" in l and "</td>" in l and "icob" in l):
        lines[k] = EYE_LN + "  # §11 🧾"
        n += 1
assert n == 1, ("LN15", n, repr(LN15))
s = "\n".join(lines)

open(p, 'w', encoding='utf-8').write(s)
open('/home/user/.build/p4-hooks17.txt', 'w', encoding='utf-8').write(out)
print('§11 u gjenerua: %d blloqe + 🧾 te _cell' % len(H))
