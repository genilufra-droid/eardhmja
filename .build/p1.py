# Fazia 1: hiqet turniqi (demonstrimi i udhëhequr) — nga .bak-index.html në index.html
import re
p='/home/user/index.html'
s=open('.bak-index.html',encoding='utf-8').read()
R=[]
def rep(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: R.append('MISS(%d) %s'%(c,a[:70])); return
    s=s.replace(a,b)
def dele(n):
    global s
    L=s.split('\n')
    out=[];i=0
    while i<len(L):
        if L[i].strip().startswith(n):
            d=0
            while i<len(L):
                d+=L[i].count('{')-L[i].count('}')
                i+=1
                if d<=0: break
            continue
        i+=1
    s='\n'.join(out+L[i:]) if False else '\n'.join([l for l in L if l not in []])
def cut_fn(name):
    """hiq funksionin top-level `function name(...){ ... }` me balancë kllapash."""
    global s
    i=s.find('\nfunction '+name+'(')
    if i<0: R.append('MISSFN '+name); return
    j=s.find('{',i); d=0; k=j
    while k<len(s):
        if s[k]=='{': d+=1
        elif s[k]=='}':
            d-=1
            if d==0: break
        k+=1
    s=s[:i]+s[k+1:]
# CSS i turniqit
i=s.find('/* --- demonstrim i udhëhequr'); j=s.find('/* =========================================================\n   6. PAMJET')
if i<0 or j<0 or j<i: R.append('MISS CSS tour')
else: s=s[:i]+s[j:]
rep('    .tours{left:10px;right:10px;bottom:10px}\n','')
rep('  .tours .tour{position:relative}\n','')
rep('<button class="btn ghost sm" id="bTour" onclick="tourStart()">▶ Provo</button>','')
# render() therrret renderTour
rep("if(m)m.scrollTop=m.scrollHeight}renderTour()}",'if(m)m.scrollTop=m.scrollHeight}')
cut_fn('tourStart'); cut_fn('tourNext'); cut_fn('tourPrev'); cut_fn('tourGo'); cut_fn('tourStop'); cut_fn('renderTour')
# bloku i TOUR + tourIdx
i=s.find('/* --- 6.0 Pamja e përgjithshme')
rep('const TOUR=[','const _TOUR_REMOVED=[')  # fallback, nëse cut mbi vjelë nuk ka funksionuar
s=re.sub(r"const _TOUR_REMOVED=\[\n(?:.*?\n)*?\];\n","",s,count=1)
rep("let tourIdx=-1;\n","")
rep("tourIdx:tourIdx>=0?TOUR[tourIdx][1]:''","")
open(p,'w',encoding='utf-8').write(s)
js=re.search(r"<script>([\s\S]*?)</script>",s).group(1)
open('/tmp/chk.mjs','w',encoding='utf-8').write(js)
print('\n'.join(R) or 'REPL: te gjitha OK')
print('linja:',s.count('\n')+1)
