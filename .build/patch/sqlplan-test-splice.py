import pathlib

tp = pathlib.Path('/home/user/tests/proto-test.mjs')
s = tp.read_text(encoding='utf-8')
lines = pathlib.Path('/home/user/.build/patch/sqlplan-tests.txt').read_text(encoding='utf-8').rstrip('\n').split('\n')

assert lines[0].startswith('/*') and lines[4].strip() == '{', (lines[0][:20], lines[4][:20])
core = lines[5:-1]  # pa komentin dhe pa { … }
assert lines[-1].strip() == '}'
assert core[-1].strip().startswith('return '), core[-1][:40]

wrapped = ("/* Edge Function: lidhja pyetje → plan (pa model gjuhe: që «cilat fatura nuk janë\n"
           "   paguar» të mos bjerë te numërimi vetëm sepse të dy planet kanë fjalën «fatura»).\n"
           "   Riprodhim normSq/stemWord/SQ_SUFFIX/coverCount nga burimi, pastaj planin që zgjedh\n"
           "   funksioni — e njëjta metodë që testi i formatve të datës përdor për parseDate. */\n"
           "await t('Edge Function: lidhja pyetje → plan — ploti mbi pjesën (planRows)', () => (() => {\n"
           + "\n".join(('  ' + ln) if ln.strip() else '' for ln in core)
           + "\n})());\n")

anchor = "await t('Edge Function: asnjë sekret i hardkoduar, vetëm Deno.env',"
assert s.count(anchor) == 1, 'anchor'
assert 'lidhja pyetje → plan' not in s, 'tashmë i futur'
s = s.replace(anchor, wrapped + anchor, 1)
tp.write_text(s, encoding='utf-8')
print('✓ futur në tests/proto-test.mjs ·', len(core), 'rreshta trupi')
