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
RAW = "https://raw.githubusercontent.com/genilufra-droid/eardhmja"
SLUGS = ["ocr-extract", "sync-cis", "assistant-sql"]


def body(slug, sha):
    return ("// AutoPilot · %s — trupi i plotë jeton në depo, i ndjekur në runtime.\n"
            "//   burimi: supabase/functions/%s/index.ts (+ _shared/*.ts) @ %s\n"
            "//   ripërsërit: python3 .build/deploy-fn.py <SHA>   ·   bundle i plotë (pa rrjet): python3 .build/bundle-fn.py\n"
            "import '%s/%s/supabase/functions/%s/index.ts';\n") % (slug, slug, sha[:12], RAW, sha, slug)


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
        print("✓ %d wrapperë për %s · SHA %s" % (len(out), ", ".join(out), sha[:12]))
        return
    print(json.dumps({"sha": sha, "bodies": out}, ensure_ascii=False))


if __name__ == "__main__":
    main()
