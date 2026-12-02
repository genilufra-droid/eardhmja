#!/usr/bin/env python3
"""Trupi që deployohet për ç'do Edge Function: një wrapper i vogël që importon kodin
e depozitës në një commit të fiksuar (immutable).

Pse kështu: `create_edge_function` pranon vetëm një trup të vetëm, kurse kodi ynë është
`supabase/functions/<slug>/index.ts` + `../_shared/*.ts`. Duke e pinjuar te SHA, deploy-i
mbetet i ripërsëritshëm (s'ndryshon kur benej commit të tjerë) dhe burimi mbetet një
kopje e vetme — dy kopje të logjikës do ishin të dyja të gabueshme.

    python3 .build/deploy-fn.py <SHA> [slug …]   → printon trupat (JSON-ready)
    python3 .build/deploy-fn.py --check <SHA>     → konfirmon që wrapperët ekzistojnë
"""
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Pse jsdelivr dhe jo raw.githubusercontent: Edge runtime-i (Deno) pranon module vetëm me
# `content-type: application/javascript`; raw.everest e shërben ç'do skedar si `text/plain`
# → `BOOT_ERROR: Module not found`. jsdelivr në URL-në me SHA jep application/javascript
# + `cache-control: immutable`, pra trupi mbetet i pinjuar (s'lëviz kur benej commit të tjerë).
CDN = "https://cdn.jsdelivr.net/gh/genilufra-droid/eardhmja@%s/assets/fn/%s.js"
SLUGS = ["ocr-extract", "sync-cis", "assistant-sql", "nina-talk", "nina-voice", "nina-act"]


LOADER = """// AutoPilot · %(slug)s — ngarkues i artefaktit të gjeneruar (deployment 14 rreshtash).
//   burimi i kodit: supabase/functions/%(slug)s/index.ts + _shared/*.ts
//   rigjenero:  python3 .build/bundle-fn.py && python3 .build/bundle-fn.py --emit
//   deployo:    python3 .build/deploy-fn.py <SHA>
// Pse kështu: Edge runtime-i i Supabase-it i zgjidh importet `https://`/`jsr:`/`npm:` në
// fazën e kompilimit, që s'ka rrjet → ç'do modul i jashtëm = `BOOT_ERROR` (i matur 2026-11-28).
// `fetch`-i në runtime punon, prandaj kodi merret si tekst dhe futet me `data:` URL,
// e pinjuar te SHA e commit-it (artifactet janë pa varësi të jashtme — e kontrolluar nga
// `--emit`, që dështon nëse hyr ndonjë `import … 'https://'`).
const SRC = '%(url)s';
let boot = null;
try {
  const r = await fetch(SRC);
  if (!r.ok) throw new Error('artifact ' + r.status);
  const js = await r.text();
  await import('data:text/javascript;base64,' + btoa(unescape(encodeURIComponent(js))));
} catch (e) {
  boot = String((e && e.message) || e).slice(0, 300);
  Deno.serve(() => Response.json({ error: "Funkcioni s'u nis: " + boot, hint: 'rigjenero + ripërsërit deploy-fn.py' }, 503));
}
"""


def body(slug, sha):
    return LOADER % {"slug": slug, "url": CDN % (sha, slug)}


def main():
    if len(sys.argv) < 2:
        sys.exit("Përdorimi: deploy-fn.py <SHA|ref> [slug…] | --check <SHA>")
    check = sys.argv[1] == "--check"
    sha = (sys.argv[2] if check else sys.argv[1])
    if not sha or sha.startswith("-"):
        sys.exit("SHA (ose referenca) mungon")
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        sha = subprocess.run(["git", "-C", ROOT, "rev-parse", sha + "^{commit}"],
                             capture_output=True, text=True).stdout.strip()
        if not re.fullmatch(r"[0-9a-f]{40}", sha):
            sys.exit("SPËRMA: '%s' s'është ref e vlefshme git" % (sys.argv[2] if check else sys.argv[1]))
    slugs = [a for a in (sys.argv[3:] if check else sys.argv[2:]) if not a.startswith("-")] or SLUGS
    out = {}
    for slug in slugs:
        src = os.path.join(ROOT, "supabase", "functions", slug, "index.ts")
        if not os.path.exists(src):
            sys.exit("SPËRMA: s'ekziston " + src)
        out[slug] = body(slug, sha)
    if check:
        miss = [f for f in slugs if not os.path.exists(os.path.join(ROOT, "assets", "fn", f + ".js"))]
        if miss:
            sys.exit("SPËRMA: artefakte të munguara: assets/fn/" + ", ".join(miss) + " (--emit)")
        print("✓ %d wrapperë për %s · SHA %s · artefekte: %s" % (
            len(out), ", ".join(out), sha[:12], " ".join("%d bait" % os.path.getsize(
                os.path.join(ROOT, "assets", "fn", f + ".js")) for f in slugs)))
        return
    print(json.dumps({"sha": sha, "bodies": out}, ensure_ascii=False))


if __name__ == "__main__":
    main()
