# Fazia A+B: turniqi + tekstet “tutorial/provë” hiqen nga .bak-index.html → index.html
import re, sys
L = open('/home/user/.bak-index.html', encoding='utf-8').read().split('\n')
log = []

def txt(i):
    return L[i] or ''

def find(sub, need=1, start=0):
    idx = [i for i in range(start, len(L)) if sub in txt(i)]
    if len(idx) != need:
        log.append('FIND-MISS(%d) %s' % (len(idx), sub[:60]))
        return -1
    return idx[0]

def kill(sub, need=1):
    """hiq rreshtin që përmban sub"""
    idx = find(sub, need)
    if idx >= 0:
        L[idx] = None

def edit(sub, old, new, need=1):
    hit = 0
    for i in range(len(L)):
        if sub in txt(i) and old in txt(i):
            L[i] = L[i].replace(old, new)
            hit += 1
    if hit != need:
        log.append('EDIT-MISS(%d) %s | %s' % (hit, sub[:36], old[:44]))

def gsub(old, new, expect=None):
    n = sum(txt(i).count(old) for i in range(len(L)))
    if expect is not None and n != expect:
        log.append('GSUB-MISS(%d≠%d) %s' % (n, expect, old[:50]))
        return
    if n == 0:
        log.append('GSUB-0 %s' % old[:50]); return
    for i in range(len(L)):
        if L[i] and old in L[i]:
            L[i] = L[i].replace(old, new)

# ── 1. turniqi ─────────────────────────────────────────────────────────────
for i in range(len(L)):
    if re.match(r'^\s*\.tours\b', txt(i)):
        L[i] = None
kill('onclick="tourStart()"')
i0 = find('demonstrim i udhëhequr'); i1 = find('document.body.appendChild(d);', 1, i0)
assert i0 > 0 and i1 > i0
for i in range(i0, i1 + 2):
    L[i] = None
edit('function render()', '}renderTour()}', '}}')
gsub("tourIdx:tourIdx>=0?TOUR[tourIdx][1]:''", "", 0) if False else None

# ── 2. tituj & etiketa ─────────────────────────────────────────────────────
L[find('<title>')] = '<title>Autopilot Faturash · blerje, shitje, magazina, TVSH, prodhim</title>'
edit('<div class="brand">', '<small>Prototip · të dhëna mock</small>', '<small>Blerje · shitje · magazina · TVSH</small>')
gsub("'asnjëherë (prototip)'", "'asnjëherë'", 1)
gsub(" (mock)'", "'", 6)

# ── 3. tekste udhëzuese ────────────────────────────────────────────────────
kill('Në versionin real: kamera e telefonit (PWA)')
edit('function pickSample(id,file)', 'në prototip përdoret mostra "${ocr.sample.label}"', 'dokumenti i përzgjedhur: "${ocr.sample.label}"')
edit('Fatura korrigjuese & anulimet', 'në prototip trajtohen', 'trajtohen', 1)
edit('CSV i librave (shitje + blerje)', 'në versionin real edhe Financa 5 / Alpha', 'edhe Financa 5 / Alpha')
edit('Përputhja bëhet me (NIPT përballë', ' Në versionin real shtohet data & numri i referencës.', '')
edit('Prek një artikull', ' (shkurtore për demonstrim)', '')
edit('Çfarë ndodh pas çdo prekjeje', ' <span class="sub">logjika e njëjtë me versionin real</span>', '')
edit('Në versionin real kjo faqe përdoret rrallë',
     'Në versionin real kjo faqe përdoret rrallë — vetëm për dokumente që as CIS, as OCR nuk i kap',
     'Kjo faqe për dokumente që as CIS, as OCR nuk i kap')
edit('Në versionin real LLM-ja do ta përkthente', 'Në versionin real LLM-ja do ta përkthente në SQL; në prototip provo fjalët:', 'Fjalët që kuptohen:')
# karta “Si funksionon (në versionin real)” te asistenti
i126 = find('class="ask" onsubmit')
L[i126] = L[i126].replace('</form></div>', '</form></div>\n  </div>`;')
i0 = find('<div class="card"><h3>Si funksionon (në versionin real)</h3>')
assert i0 > 0
for i in range(i0, i0 + 4):
    L[i] = None
# shënime brenda raporteve
edit('Vlera dhe shfrytëzimi i kapacitetit', "Kapaciteti i vlerësuar është vlerësim i prototipit (në cloud: nga metat e magazinës).",
     "Kapaciteti vjen nga meta e magazinës për secilën njësi ruajtjeje.")
edit('Nën pikën e rizakordimit', "Sot prototipi merr 8 njësi prag — në cloud: pritet në artikull.",
     "Pragu 8 njësi; në cloud pragu vendoset për artikull.")
edit('Asnjë rresht me këta filtra', 'Asnjë rresht me këta filtra — raportin e saktë e kërkon në të dhënat reale (nuk po të tregoj numra të sajuar).',
     'Asnjë rresht me këta filtra — ndrysho filtrat ose muajin.')
# kokëraportit: pa vetlavdërime
edit('raporte, ${CATS.length} kategori',
     ' <span class="sub">secili me grupim, masa dhe filtra të vetët — asnjë nuk ripërsërit tjetrin</span>', '')
kill('dalje unike në këtë kategori')
edit('hiq faturat brenda grupit (eliminime)', 'title="Në skopin \'Grupi\', hiq faturat brenda grupit (eliminime)"',
     'title="Hiq faturat brenda grupit (eliminime) kur skopi është Grupi"')
# migrimi / skema
edit('Skema minimale që pasqyron', '-- Skema minimale që pasqyron 1:1 këtë prototip (do të ekzekutohet si migrim në një projekt të ri Supabase)',
     '-- Skema që pasqyron 1:1 modelin e të dhënave — ekzekutohet si migrim në një projekt të ri Supabase')
edit('Plani i migrimit', '<span class="sub">prototip → cloud me të dhëna reale</span>', '<span class="sub">hapat për cloud me të dhëna reale</span>')
edit('<th>Në prototip</th>', '<th>Në prototip</th>', '<th>Në këtë model</th>')

# ── 4. shkrim & portë ─────────────────────────────────────────────────────
if any('MISS' in x for x in log):
    print('\n'.join(log)); print('ABORT'); sys.exit(2)
leftovers = [(i + 1, txt(i).strip()[:110]) for i in range(len(L))
             if re.search(r'Në prototip|në prototip|versionin real|dalje unike|Demo e udhëhequr|renderTour|tourStart|tourIdx|\(mock\)|për demonstrim', txt(i))]
print('\n'.join(log) if log else 'TE GJITHA OK')
print('LEFTOVER (%d):' % len(leftovers))
for n, s in leftovers:
    print('  L%d %s' % (n, s))

out=[l for l in L if l is not None]
s2=re.sub(r'\n{3,}','\n\n','\n'.join(out))
open('/home/user/index.html','w',encoding='utf-8').write(s2)
js=re.search(r"<script>([\s\S]*?)</script>",s2).group(1)
open('/tmp/chk.mjs','w',encoding='utf-8').write(js)
print('rreshta:',s2.count(chr(10))+1,'| bajt:',len(s2.encode()))
