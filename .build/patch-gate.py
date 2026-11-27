#!/usr/bin/env python3
"""Ndajnë ndërtimin e markup-it të portës (sbGateHtml) nga montimi (sbGateShow),
që testi ta matë garancinë pa DOM. Idempotent."""
P = '/home/user/.build/sbseam.js'
s = open(P, encoding='utf-8').read()

GFOOT = "    '<p class=" + '"gfoot"' + ">Sesioni mban 1 orë (JWT) dhe rifreskohet nga shfletuesi. Asnjë të dhënë nuk ruhet në shfletues përveç konfigurimit të instancës.</p></form>';\n"
OLD_HEAD = ("function sbGateShow() {\n"
            "  if (typeof document === 'undefined' || !document.body) return false;\n"
            "  if (document.getElementById(SB_GATE_ID)) return true;\n"
            "  sbGateCss();\n"
            "  const d = document.createElement('div'); d.id = SB_GATE_ID;\n"
            "  d.innerHTML = '<form class=\"gbox\" novalidate><div class=\"gbrand\">' + sbMark(32) +")
NEW_HEAD = "function sbGateHtml() {\n  return '<form class=\"gbox\" novalidate><div class=\"gbrand\">' + sbMark(32) +"
NEW_TAIL = (GFOOT +
            "}\n"
            "function sbGateShow() {\n"
            "  if (typeof document === 'undefined' || !document.body) return false;\n"
            "  if (document.getElementById(SB_GATE_ID)) return true;\n"
            "  sbGateCss();\n"
            "  const d = document.createElement('div'); d.id = SB_GATE_ID;\n"
            "  d.innerHTML = sbGateHtml();\n")

if NEW_HEAD in s and GFOOT + "}\nfunction sbGateShow() {" in s:
    print('· tashmë e aplikuar'); raise SystemExit(0)

assert OLD_HEAD in s, 'ankori i hyrjes s’u gjet'
s = s.replace(OLD_HEAD, NEW_HEAD, 1)
assert GFOOT in s, 'ankori i mbylljes s’u gjet'
i = s.index(GFOOT) + len(GFOOT)
j = s.index('  document.body.appendChild(d);', i)
s = s[:i] + NEW_TAIL[len(GFOOT):] + '\n' + s[j:]

if 'gateHtml:' not in s:
    old_api = "const __sbRtApi = { badge: sbLiveBadge, mark: sbMark, gate: sbGateShow,"
    assert old_api in s, 'dera e __sbRtApi s’u gjet'
    s = s.replace(old_api, "const __sbRtApi = { badge: sbLiveBadge, mark: sbMark, gateHtml: sbGateHtml, gate: sbGateShow,", 1)

open(P, 'w', encoding='utf-8').write(s)
print('✓ sbGateHtml/Show të ndara · gateHtml te dera:', 'gateHtml:' in s, '· kark:', len(s))
