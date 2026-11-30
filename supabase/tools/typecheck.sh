#!/usr/bin/env bash
# Kontroll tipesh për Edge Function-et.
#   Para: deno check        (nëse Deno është i instaluar — kontrolli zyrtar)
#   Pastaj: tsc -p supabase/functions/tsconfig.json  (kontroll lokal, pa rrjet)
set -euo pipefail
cd "$(dirname "$0")/../.."
if command -v deno >/dev/null 2>&1; then
  deno check --allow-import supabase/functions/*/*.ts supabase/functions/_shared/*.ts
else
  echo "deno nuk është instaluar → përdoret tsc (mod pa-zgjidhjeje: importet http kapërcejnë)"
fi
if command -v tsc >/dev/null 2>&1; then
  tsc -p supabase/functions/tsconfig.json
elif [ -x node_modules/.bin/tsc ]; then
  node_modules/.bin/tsc -p supabase/functions/tsconfig.json
elif command -v npx >/dev/null 2>&1; then
  # `npx --yes typescript@5 tsc` dështon me "could not determine executable to run"
  # (paketit `typescript` s'ka bin me emrin `tsc` për npx) → kërkohet paketa, pastaj ekzekutohon bin-i
  npx --yes --package typescript@5 -- tsc -p supabase/functions/tsconfig.json
else
  echo "PARALAJMËRIM: asaj deno as tsc — kontrolli i tipeve u kapërcye"
  exit 0
fi
echo "OK: tipet e Edge Function-ave kontrollohen"
