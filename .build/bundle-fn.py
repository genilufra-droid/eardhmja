#!/usr/bin/env python3
"""Bllokon Edge Function-et në një skedar të vetëm (siç i prun `create_edge_function`).

Supabase-deploy me vetëm trupin e funksionit s'i sheh模块 `../_shared/*.ts`, prandaj këtu
varësit vendosen në një file: importet lokale futen njëra-pas-tjetrës (DFS, pa përsëritje),
`export`-ët hiqen (gjithçka bëhet top-level në të njëjtin modul), kurse importet `https://`
(jetimoret `@supabase/supabase-js`) mbeten — Supabase i shkarkon vetë në runtime.

    python3 .build/bundle-fn.py                 → .build/functions/<slug>.ts për ç'do funksion
    python3 .build/bundle-fn.py --check          → krahaso me skedarët ekzistues (del ndryshimi)
    python3 .build/bundle-fn.py ocr-extract      → vetëm një
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FUN = os.path.join(ROOT, 'supabase', 'functions')
OUT = os.path.join(ROOT, '.build', 'functions')
IMP = re.compile(r"""^import\s+(?:type\s+)?\{?([^;}]*?)\}?\s*from\s*['"]([^'"]+)['"];?\s*$""", re.M)

HEADER = ("// ⚠ FILE I GJENERUAR — mos e edito: burimi është supabase/functions/{slug}/index.ts\n"
          "//   + supabase/functions/_shared/*.ts   ·   riprodho: python3 .build/bundle-fn.py\n")


def strip_exports(src, keep_imports=None):
    """Heq `export`-ët (të gjithë deklarimet bëhen top-level të të njëjtit modul).
    Importet relative fshihen (varësia është futur tashmë në bundle); ato `https://`
    ruhen — Supabase i shkarkon në runtime. `keep_imports` parandalon dyfishimin."""
    out = []
    for line in src.split('\n'):
        m = re.match(r'^\s*import\s', line)
        if m:
            spec = re.search(r"from\s*['\"]([^'\"]+)['\"]", line)
            if spec and not spec.group(1).startswith('.') and keep_imports is not None:
                key = line.strip()
                if key in keep_imports:
                    continue
                keep_imports.add(key)
                out.append(line.rstrip())
            continue
        if re.match(r'^\s*export\s+type\s*\{', line) or re.match(r'^\s*export\s*\{[^}]*\}\s*from\s*[\'"]', line):
            continue         # (ri)eksporte emrash: brenda një moduli të vetëm janë të kota
        m = re.match(r'^(\s*)export\s+(async\s+)?(function|const|let|class|interface|type|enum)\s', line)
        if m:
            line = m.group(1) + (m.group(2) or '') + m.group(3) + ' ' + line[m.end():]
        elif re.match(r'^\s*export\s+(type\s*)?\{[^}]*\}\s*(from\s*[\'"][^\'"]*[\'"])?;?\s*$', line):
            line = ''          # (ri)eksporte emrash: brenda një moduli të vetëm janë të kotë
        elif re.match(r'^\s*export\s+type\s+\{', line):
            line = ''
        else:
            line = re.sub(r'^(\s*)export\s*\{[^}]*\};?\s*$', '', line)
        out.append(line)
    return '\n'.join(out).strip('\n')


def collect(path, seen, order):
    real = os.path.normpath(path)
    if real in seen:
        return
    seen.add(real)
    src = open(real, encoding='utf-8').read()
    for m in IMP.finditer(src):
        spec = m.group(2)
        if not spec.startswith('.'):
            continue
        collect(os.path.join(os.path.dirname(real), spec), seen, order)
    order.append((real, src))


def remote_imports(files):
    found = []
    for _, src in files:
        for m in IMP.finditer(src):
            spec = m.group(2)
            if spec.startswith('http') and spec not in found:
                found.append(spec)
                if 'type' not in m.group(0).split('{')[0]:
                    pass
    return found


def body_urls(files):
    """Rreshtat e plotë `import … from 'https://…'` (dhe `import type` hiqen: tsc s'na duhet)."""
    lines, seen = [], set()
    for _, src in files:
        for m in IMP.finditer(src):
            spec = m.group(2)
            if spec.startswith('http') and spec not in seen and not m.group(0).lstrip().startswith('import type'):
                seen.add(spec)
                lines.append("import { %s } from '%s';" % (m.group(1).strip().rstrip(',').strip(), spec))
    return lines


def bundle(slug):
    entry = os.path.join(FUN, slug, 'index.ts')
    if not os.path.exists(entry):
        sys.exit("SPËRMA: s'ekziston " + entry)
    seen, order = set(), []
    collect(entry, seen, order)
    keep = set()
    files = [(p, strip_exports(s, keep)) for p, s in order]
    parts = [HEADER, "// varësi: " + ", ".join(os.path.relpath(p, FUN) for p, _ in files)]
    for p, s in files:
        parts.append("// ——— %s ———\n%s" % (os.path.relpath(p, FUN), s))
    out = '\n\n'.join(parts).rstrip() + '\n'
    for p, _ in files:
        for m in IMP.finditer(open(p, encoding='utf-8').read()):
            if m.group(2).startswith('.'):
                if re.search(r"from\s*['\"]\.\.?/", out):
                    sys.exit("SPËRMA: import lokal mbeti i pambledhur në %s (%s)" % (slug, m.group(2)))
    return out, len(files)


SHIMS = ('// shim-e vetëm për kontrollin e tipeve (Supabase i shkarkon importet https në runtime)\n'
         'declare const createClient: (url: string, key: string, opts?: any) => any;\n'
         'declare interface SupabaseClient { from(t: string): any; auth: any; storage: any; rpc(t: string, p?: any): any }\n')

TSC = ["node_modules/.bin/tsc", "tsc"]
FLAGS = ["--noEmit", "--strict", "--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler",
         "--skipLibCheck", "--noResolve", "--lib", "es2022,dom"]


def check_types(slugs):
    """Ç'do bundle komplikohet veç (në Supabase është modul i vetëm; bashkë do përplasen
    emrat globalë `env`, `json`, …). Kontrolli: tsc i projektit + deno.d.ts ambient."""
    exe = next((os.path.join(ROOT, c) for c in TSC if os.path.exists(os.path.join(ROOT, c))), None) or 'tsc'
    dts = os.path.join(FUN, '_shared', 'deno.d.ts')
    bad = 0
    for slug in slugs:
        f = os.path.join(OUT, slug + '.ts')
        if not os.path.exists(f):
            print("✗ s'është gjeneruar " + f)
            bad += 1
            continue
        tmp = os.path.join(OUT, '.check')
        os.makedirs(tmp, exist_ok=True)
        src = [ln for ln in open(f, encoding='utf-8').read().split('\n') if not re.match(r'^\s*import\s.*https://', ln)]
        cf = os.path.join(tmp, slug + '.ts')
        open(cf, 'w', encoding='utf-8').write('\n'.join(src))
        open(os.path.join(tmp, 'shims-fn.d.ts'), 'w', encoding='utf-8').write(SHIMS)
        r = os.spawnv(os.P_WAIT, exe if os.path.isabs(exe) else exe,
                      [exe] + FLAGS + [dts, os.path.join(tmp, 'shims-fn.d.ts'), cf])
        print(("✓ " if r == 0 else "✗ ") + "%s: tsc %s" % (slug, 'pastër' if r == 0 else 'deshton'))
        bad += 0 if r == 0 else 1
    return bad


OUTJS = os.path.join(ROOT, 'assets', 'fn')


def dup_names(js):
    """Në modul, dy `function`/`const` me të njëjtin emër = SyntaxError (dedatimi i
       funksionit të vetë `env()` të `_shared/config.ts` na dha 500 boot). Kjo rojë e
       kap paraprakisht ç'do përplasje emrash midis burimit dhe modulave të bashkuar."""
    import collections
    nm = re.findall(r'^(?:async )?function ([A-Za-z_$][\w$]*)', js, re.M)
    nm += re.findall(r'^(?:const|let|class) ([A-Za-z_$][\w$]*)', js, re.M)
    return sorted(k for k, v in collections.Counter(nm).items() if v > 1)


def emit_js(slugs):
    """Bundle → JS i pastër në `assets/fn/` (Supabase e importon nga jsdelivr me SHA).

    Pse artifact dhe jo burim: Edge runtime-i pranon module me `content-type: application/javascript`,
    kurse `raw.githubusercontent.com` e shërben `.ts`-nin si `text/plain` → `Module not found`.
    Me `tsc` hiqen tipet, dhe jsdelivr për `assets/fn/*.js` jep `application/javascript` +
    `cache-control: immutable` në URL-në me SHA — pra deploy-i mbetet i pinjuar.
    """
    exe = next((os.path.join(ROOT, c) for c in TSC if os.path.exists(os.path.join(ROOT, c))), None)
    if not exe:
        sys.exit("SPËRMA: mungon tsc (npm i --no-save typescript@5)")
    os.makedirs(OUTJS, exist_ok=True)
    dts = os.path.join(FUN, '_shared', 'deno.d.ts')
    flags = ["--target", "es2022", "--module", "esnext", "--moduleResolution", "bundler",
             "--skipLibCheck", "--noResolve", "--lib", "es2022,dom", "--types", "none",
             "--outDir", OUTJS, "--rootDir", OUT]
    for slug in slugs:
        b = os.path.join(OUT, slug + '.ts')
        if not os.path.exists(b):
            sys.exit("SPËRMA: rigjenero fillimisht → python3 .build/bundle-fn.py " + slug)
        os.spawnv(os.P_WAIT, exe, [exe] + flags + [dts, b])
        dst = os.path.join(OUTJS, slug + '.js')
        if not os.path.exists(dst):
            sys.exit("SPËRMA: tsc s'prodhoi " + dst)
        js = open(dst, encoding='utf-8').read()
        head = "// ⚠ FILE I GJENERUAR · mos e edito. Burimi: supabase/functions/%s/index.ts + _shared/*.ts\n"                "//   riprodho: python3 .build/bundle-fn.py && python3 .build/bundle-fn.py --emit\n" % slug
        d = dup_names(js)
        if d:
            sys.exit("SPËRMA: emra të përsëritur në nivelin kryesor të %s.js: %s (në modul = SyntaxError → 500 boot). Ridëgjoji." % (slug, ', '.join(d)))
        open(dst, 'w', encoding='utf-8').write(head + js)
        bad = [w for w in ('interface ', ' implements ', ' as unknown ') if w in js]
        ext = re.findall(r"^(?:import|export)\s[^\n]*?from\s*['\"]https?://[^\n]*$", js, re.M)
        ext += re.findall(r"^import\s*\(?\s*['\"]https?://[^\n]*$", js, re.M)
        if ext:
            os.remove(dst)
            sys.exit("SPËRMA: %s ka %d import(e) të jashtme (%s) — Edge runtime-i i Supabase-it i"
                     " zgjidh në kompilim (pa rrjet) → BOOT_ERROR. Vendos një klient me `fetch`"
                     " (shih _shared/rest.ts) ose deployo me `supabase functions deploy`."
                     % (slug, len(ext), ext[0].strip()[:70]))
        print("→ %s · %d bait · tipet e mbetura: %s · importet e jashtme: 0"
              % (dst, os.path.getsize(dst), ', '.join(bad) or 'asnjë'))


def main():
    if '--emit' in sys.argv:
        slugs = [a for a in sys.argv[1:] if not a.startswith('--')]
        slugs = slugs or sorted(os.path.splitext(f)[0] for f in os.listdir(OUT) if f.endswith('.ts'))
        emit_js(slugs)
        return
    if '--tsc' in sys.argv:
        slugs = [a for a in sys.argv[1:] if not a.startswith('--')]
        slugs = slugs or sorted(os.path.splitext(f)[0] for f in os.listdir(OUT) if f.endswith('.ts'))
        sys.exit(1 if check_types(slugs) else 0)
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    slugs = args or sorted(d for d in os.listdir(FUN) if os.path.isdir(os.path.join(FUN, d)) and d != '_shared')
    os.makedirs(OUT, exist_ok=True)
    check = '--check' in sys.argv
    bad = 0
    for slug in slugs:
        out, n = bundle(slug)
        dst = os.path.join(OUT, slug + '.ts')
        old = open(dst, encoding='utf-8').read() if os.path.exists(dst) else None
        if check:
            if old != out:
                print("✗ %s: burimet ndryshojnë nga .build/functions/%s.ts (rigjenero)" % (slug, slug + '.ts'))
                bad += 1
            else:
                print("✓ %s: 1:1 me burimin (%d bait)" % (slug, len(out)))
            continue
        open(dst, 'w', encoding='utf-8').write(out)
        print("→ %s: %d module të bashkuara · %d bait · %d rreshta" % (dst, n, len(out), out.count('\n') + 1))
    if check and bad:
        sys.exit(2)


if __name__ == '__main__':
    main()
