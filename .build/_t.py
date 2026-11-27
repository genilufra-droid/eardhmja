p='/home/user/index.html'; s=open(p,encoding='utf-8').read()
R=[]
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: R.append('MISS(%d) %s'%(c,a[:60])); return
    s=s.replace(a,b)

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

s=open(p,'w',encoding='utf-8').write(s)
