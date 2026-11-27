# Fazia A: heq turniqin + gjithë tekstin “tutorial” (offline) nga index.html
import re, sys
SRC = '/home/user/.bak-index.html'
DST = '/home/user/index.html'
L = open(SRC, encoding='utf-8').read().split('\n')
log = []

def txt(i):
    return L[i] or ''

def find(sub, need=1, start=0):
    idx = [i for i in range(start, len(L)) if sub in txt(i)]
    if len(idx) != need:
        log.append('FIND-MISS(%d) %s' % (len(idx), sub[:60]))
        return -1
    return idx[0]

def drop_line(sub, need=1):
    """hiq rreshtat që përmbajnë `sub`"""
    kill = set(i for i in range(len(L)) if sub in txt(i))
    if len(kill) != need:
        log.append('DROP-MISS(%d) %s' % (len(kill), sub[:60]))
        return
    for i in kill:
        L[i] = None

def edit(sub, old, new, need=1):
    """zëvendësoj `old`→`new` vetëm në rreshtat që përmbajnë `sub`"""
    hit = 0
    for i in range(len(L)):
        if sub in txt(i) and old in txt(i):
            L[i] = L[i].replace(old, new)
            hit += 1
    if hit != need:
        log.append('EDIT-MISS(%d) %s | %s' % (hit, sub[:40], old[:40]))

# ---------------------------------------------------------------- 1. turniqi
# CSS
for i in range(len(L)):
    if L[i] and re.search(r'^\s*\.tours\b', L[i]):
        L[i] = None
drop_line('.tours{left:10px')
# butoni në topbar
drop_line('onclick="tourStart()"')
# bloku TOUR..renderTour: nga komenti deri te mbyllja e renderTour
i0 = find('demonstrim i udhëhequr')
i1 = find('document.body.appendChild(d);', 1, i0)
assert i0 > 0 and i1 > i0, 'tour block range'
for i in range(i0, i1 + 2):
    L[i] = None
# thirrja brenda render(): hiqet renderTour() por ruhet mbyllja e funksionit
edit('function render()', '}renderTour()}', '}}')
# çdo gjurmë tjetër
for i in range(len(L)):
    if 'tourIdx' in txt(i):
        L[i] = L[i].replace("tourIdx:tourIdx>=0?TOUR[tourIdx][1]:''", "").replace("tourIdx:tourIdx>=0?TOUR[tourIdx][1]:''", "")
        if 'tour' in txt(i).lower():
            log.append('TOUR-LEFTOVER L%d: %s' % (i + 1, L[i][:120]))

# ---------------------------------------------------------------- 2. titulli & etiketat
i = find('<title>')
L[i] = '  <title>AutoPilot Faturash · blerje, shitje, magazina, TVSH, prodhim</title>'
edit('<h1>', '<h1>AutoPilot Faturash</h1><p id="subline">Prototip i pavarur: pagesa online, OCR, analizë &amp; raporte · të dhëna mock, pa dëmtuar asnjë të dhënë reale</p>',
     '<h1>AutoPilot Faturash</h1>')
drop_line('getElementById(\'subline\')')
# badge “(mock)” te selektorët e kompanisë/aktivitetit
edit('id="topCo"', ' <span class="badge warn" id="simBadge"> (mock)</span>', '')
edit('id="topAct"', ' <span class="badge warn" id="simBadge"> (mock)</span>', '')
edit('Sim', ' <span class="badge warn" id="simBadge"> (mock)</span>', '')
edit('title="Prototipi — kliko për skemat Supabase"', 'title="Prototipi — kliko për skemat Supabase"', 'title="Skema e të dhënave & migrimi"')
# modalja “Si përdoret”: hiqet fraza “Ky është prototip i gjallë…”
i = find('Prototip i gjallë:</span>')
L[i] = None
# tekste brenda modaljes/notes që mbanin dorë
edit('Përputhja bëhet me (NIPT përballë', ' Në versionin real shtohet data & numri i referencës.', '')
edit('Nëse lista është bosh, do të thotë se', 'Nëse lista është bosh, do të thotë se çdo pranim ka faturë dhe asnjë artikull nuk është nën 8 njësi — gjendje ideale.',
     'Çdo pranim ka faturë dhe asnjë artikull nuk është nën 8 njësi.')
edit('Konsolidimi në prototip zbret', 'Konsolidimi në prototip zbret fitimin, TVSH-në dhe kasën për sa u shit brenda grupit — nëse dy anët nuk përputhen, raporti është i pasaktë.',
     'Konsolidimi zbriste fitimin, TVSH-në dhe kasën për sa u shit brenda grupit — nëse dy anët nuk përputhen, raporti është i pasaktë.')
edit('Gjeneruar nga prototipi', "Gjeneruar nga prototipi", "Eksportuar")
edit('raporte janë 114 raporte', 'raporte janë 114 raporte të pavarura, jo një tabelë e rirregulluar', '114 raporte të pavarura')
edit('Gjeneruar nga të dhënat mock të prototipit', 'Gjeneruar nga të dhënat mock të prototipit', 'AutoPilot Faturash')
# kartat “Si funksionon” & “Rekap i prototipit” nga modalja
i = find('<h3>Rekap i prototipit</h3>')
if i > 0:
    j = i
    while j < len(L) and '</div>' not in L[j]:
        j += 1
    for k in range(i, j + 1):
        L[k] = None
    log.append('rekap hiqet L%d-%d' % (i + 1, j + 1))
edit('<h4>Çfarë <b>nuk</b> bën ky prototip</h4>', '<h4>Çfarë <b>nuk</b> bën ky prototip</h4>', '<h4>Kufijtë e të dhënave</h4>')
for sub, new in [
    ('Ky është një prototip i plotë', 'Ky model i të dhënave është i përkohshëm'),
    ('Asnjë të dhënë reale nuk preket', ''),
]:
    edit(sub, sub, new)

# ---------------------------------------------------------------- 3. shënime & fjalor demonstrimi
# 3a. rreshtat <div class="note">( … )</div> që janë udhëzime, jo sinjalizime
kill_note = re.compile(r'^\s*<div class="note">(?:\(mock\)|\(lokal\)|\(papritur\)|Lokal:|Këshillë:|Papritur:|SQL i saktë:|Në versionin real|Në prototip|\(SQL e saktë)')
n = 0
for i in range(len(L)):
    if L[i] and kill_note.match(L[i]):
        L[i] = None
        n += 1
log.append('note lines hiqet: %d' % n)
# 3b. fraza brenda rreshtave të tjerë
pairs = [
    ('Vlerat në Euro', 'Në prototip këto fatura kanë vetëm një rresht me vlerë totale (pagesa me kartë).', ''),
    ('Ky blerës konsiderohet', 'Në prototip, "partner" është çdo blerës i përsëritur me ≥2 fatura — në versionin real, kontakti nga libri i klientëve.', ''),
    ('Kjo listë bëhet', 'Kjo listë bëhet “zbatuar” me një Edge Function + Pages + email/kupon me skadencë.', ''),
    ('Qasja për një artikull në risk', 'Nëse lista është bosh, do të thotë se çdo pranim ka faturë — gjendje ideale.', ''),
    ('raporti është thjesht', 'Renditja & post-punësimet janë të përbashkëta, prandaj një raport është thjesht të njëjtën të dhënë e grupuar ndryshe.', ''),
    ('Asnjë raport nuk u gjend', 'Ndryshoni filtrat ose hiqni filter-in e tekstit.', ''),
]
for sub, old, new in pairs:
    edit(sub, old, new)
# 3c. kartat “Në versionin real” në Inbox / Match / Suppliers
for i in range(len(L)):
    if L[i] and ('Në versionin real API-ja' in L[i] or 'në versionin real thërret' in L[i] or 'Në versionin real' in L[i]):
        s = L[i]
        s = re.sub(r'<div class="note">Në versionin real[^<]*</div>', '', s)
        s = re.sub(r'Në versionin real API-ja \([^<]*', '', s)
        L[i] = s
        if 'Në versionin real' in s:
            log.append('VER-LEFTOVER L%d' % (i + 1))
# 3d. hewna “viewIntro” (shënime mbi çdo pamje)
i0 = find('const viewIntro={')
i1 = find('function vDash()', 1, i0)
for i in range(i0, i1):
    L[i] = None
assert any(l and l.startswith('function vDash(') for l in L) or log.append('vDash not found')
for i in range(len(L)):
    if L[i] and 'viewIntro' in L[i]:
        s = re.sub(r"\$\{viewIntro\(\)\}", "", L[i])
        s = re.sub(r'<div class="note">[^<]*\$\{viewIntro\(\)\}\]?[^<]*</div>', '', s)
        L[i] = s
# 3e. “Provo: …” & “Provo të shkruash” te asistenti + karta “Si funksionon (në versionin real)”
i = find('Provo: <i>„sa shpenzova')
assert i > 0, 'Provo line'
# rreshti mbyll también kartin dhe gridin: ruaj mbylljet
L[i] = L[i].replace('    <div class="small muted" style="margin-top:10px">Provo: <i>„sa shpenzova për karburant në nëntor"</i>, <i>„shitjet e tetorit"</i>, <i>„furnitori më i madh"</i>.</div></div></div>`;',
                    '  </div>`;')
i0 = find('<div class="card"><h3>Si funksionon (në versionin real)</h3>')
i1 = find('Në prototip, "LLM-ja" është një motor rregullash')
assert i0 > 0 and i1 > i0, 'assist card range'
if i0 > 0 and i1 > i0:
    for i in range(i0, i1 + 1):
        L[i] = None
    log.append('kortina asistentit hiqet (%d rreshta)' % (i1 - i0 + 1))
edit('placeholder="Pyet', 'placeholder="Pyet në shqip, p.sh. „sa shpenzova për karburant në nëntor"', 'placeholder="Shkruaj pyetjen shqip…')
edit('Provo të shkruash', '<div class="mini muted">Provo të shkruash <b>„shitjet e tetorit"</b> ose <b>„sa fitova"</b> — secila përgjigje mbërret SQL-in që e prodhoi.</div>', '')
edit('Lexo të dhënat e aktivitetit, por', 'Lexo të dhënat e aktivitetit, por vetëm me SQL readonly. Nuk ka akses në shkrim.',
     'Lexon të dhënat e aktivitetit me SQL readonly. Pa akses shkrimi.')
edit('<h3>Asistenti i aktivitetit', ' <span class="sub">në versionin real: një agent i aktivitetit që shkruan dhe ekzekuton vetëm SQL readonly mbi shtresën semantike</span>',
     ' <span class="sub">SQL readonly mbi shtresën semantike · nuk llogarit vetë numra</span>')
# 3f. fjalori “mostër/provë” te OCR (mbetet mekanika, hiqet toni demonstrues)
ocr_pairs = [
    ('3 mostra reale:', 'Zgjidh një burim'),
    ('zbatimi real thotë', ''),
    ('(provë pa skanim:)', '(pa skanim:)'),
    ('demo: 4 minuta', 'mesatarja: 4 minuta'),
    ('Rreshta të rejë (provim)', 'Rreshta të rejë'),
    ('të gatshme për provën tjetër', 'të gatshme'),
    ('Manual: provim', 'Manual'),
]
for sub, new in ocr_pairs:
    for i in range(len(L)):
        if L[i] and sub in L[i]:
            L[i] = L[i].replace(sub, new)
edit('3 mostra reale', '3 mostra reale: kupon karburanti (pa NIPT, me fjalë), faturë e zbehtë automatike, faturë italiane në Euro. Zgjidh mostrën 1 — të tregohet se çfarë “sheh” modeli.',
     'Zgjidh një dokument nga arkivi për të nxjerrë të dhënat me OCR.')
edit('për provë pa skanim', 'zbutja “Fatura ka 3 rreshta…” për provë pa skanim: fjalë', 'fjalë')
edit('Rekap i mbledhur nga skanimi', 'Rekap i mbledhur nga skanimi (demo: 4 minuta)', 'Rekap i skanimit')
edit('nuk ka mostre në prototip', "nuk ka mostre në prototip", "jo nga ky dokument")
edit('Rikthyer mostrën', "Rikthyer mostrën ${", "Rikthyer dokumenti ${")
edit('Zgjidhni një mostrë', 'Zgjidhni një mostrë për ta parë me sy.', 'Zgjidhni një dokument.')
edit('Hartën e fushave', 'që t’i tregoni dezatorit fushat.', 'që dezatori t’i riparojë.')
# 3g. shënime “si funksionon” me hapa për përdoruesin
for sub in ['<div class="note">Si funksionon një pranim', 'Si funksionon një pranim']:
    i = find(sub) if sub in ' '.join([x for x in L if x]) else -1
for i in range(len(L)):
    if L[i] and 'Si funksionon një pranim' in L[i]:
        L[i] = None
for i in range(len(L)):
    if L[i] and 'hap “Kërko faturën”' in L[i]:
        L[i] = re.sub(r'<span class="mini muted">[^<]*hap “Kërko faturën”[^<]*</span>', '', L[i])

# ---------------------------------------------------------------- 4. shkruaj
if any('MISS' in x for x in log):
    print('\n'.join(log)); print('ABORT: nuk shkruhet'); sys.exit(2)
out = [l for l in L if l is not None]
s = '\n'.join(out)
s = re.sub(r'\n{3,}', '\n\n', s)
open(DST, 'w', encoding='utf-8').write(s)
js = re.search(r"<script>([\s\S]*?)</script>", s).group(1)
open('/tmp/chk.mjs', 'w', encoding='utf-8').write(js)
print('\n'.join(log) if log else 'TE GJITHA OK')
print('rreshta:', s.count('\n') + 1)
