import re,sys
p='/home/user/index.html'
s=open(p,encoding='utf-8').read()
E=[("Në versionin real: kërkesë automatike te magazinieri + bllokim i ristokimit pa dokument.",
    "Kontroll: kërkesë automatike te magazinieri + bllokim i ristokimit pa dokument."),
   ("Në versionin real: pagesat vijnë nga bankë/import CSV (ose shënohen nga kontabilistja) — këtu janë për demonstrim. Shitjet me para në dorë konsiderohen gjithmonë të inkasuar.",
    "Pagesat vijnë nga bankë/import CSV ose shënohen nga kontabilistja. Shitjet me para në dorë konsiderohen gjithmonë të inkasuar."),
   ("stoku i pashitur nuk është zbritur në prototip","stoku i pashitur nuk është zbritur"),
   ("// muaji 'aktual' në prototip (TODAY=2026-11-26)","// muaji 'aktual' i të dhënave (TODAY=2026-11-26)"),
   ("'Të dhënat mock u gjeneruan (seed 20261126)'", "'Të dhënat e periudhës u ngarkuan (seed 20261126)'"),
   ("'Të rivendosen të dhënat mock në gjendjen fillestare?'", "'Të rivendosen të dhënat në gjendjen fillestare? Humbet ndryshimet e bëra këtu.'"),
   ("dl('arkiva-prototip-full.json'", "dl('arkiva-full-export.json'"),
   ("Harta e të dhënave mock → tabela", "Harta: modeli i të dhënave → tabelat Postgres"),
   ("Postgres 17 · e njëjta logjikë me prototipin", "Postgres 17 · e njëjta logjikë me modelin e të dhënave"),
   ]
bad=[]
for a,b in E:
    if s.count(a)!=1: bad.append((s.count(a),a[:60])); continue
    s=s.replace(a,b)
open(p,'w',encoding='utf-8').write(s)
print('MISSHITS:',bad if bad else 'asnjë')
print('LEFTOVERS:',re.findall(r'[^\n]{0,60}(?:Në prototip|në prototip|versionin real|për demonstrim|\(mock\)|Demo e udhëhequr)[^\n]{0,40}',s)[:6])
js=re.search(r"<script>([\s\S]*?)</script>",s).group(1); open('/tmp/chk.mjs','w',encoding='utf-8').write(js)
