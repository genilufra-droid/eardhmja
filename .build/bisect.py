import subprocess,sys,re
src=open('.build/patch1.py',encoding='utf-8').read()
bak=open('.bak-index.html',encoding='utf-8').read()
# ndaj kodin në grupe sipas komenteve '# N)'
parts=re.split(r"\n(?=# \d+\) )",src)
head=parts[0]
def run(body):
    code=head+"\n"+body+"\ns=open(p,'w',encoding='utf-8').write(s)\n"
    open('.build/_t.py','w',encoding='utf-8').write(code)
    subprocess.run([sys.executable,'.build/_t.py'],capture_output=True)
    s=open('.build/_t.py',encoding='utf-8').read()  # not needed
    html=open('/home/user/index.html',encoding='utf-8').read()
    js=re.search(r"<script>([\s\S]*?)</script>",html).group(1)
    open('/tmp/chk2.mjs','w',encoding='utf-8').write(js)
    r=subprocess.run(['node','--check','/tmp/chk2.mjs'],capture_output=True,text=True)
    return r.returncode, (r.stderr or '').split('\n')[0:3]
open('/home/user/index.html','w',encoding='utf-8').write(bak)
for grp in parts[1:]:
    rc,err=run(grp)
    name=grp.strip().split('\n')[0][:40]
    print(('OK   ' if rc==0 else 'BREAK'),name, err if rc else '')
