#!/usr/bin/env node
/**
 * pgparse.mjs — verifikim me GRAMATIKËN REALE të Postgres (libpg-query), pa server.
 *
 * Pse ekziston: validuesi Python (supabase/tools/check_migrations.py) gjet strukturën,
 * varësitë dhe kontratat; ky gjet çdo pohim që Postgres e refuzon me gabim sintaxe në
 * `supabase db push`. Kontrollohet edhe trupi i funksioneve PL/pgSQL (parsePlPgSQL),
 * Sepse gabimi brenda një funksioni zbulohet vetëm në ekzekutim.
 *
 * Kufizimi i ndershëm: kjo është gramatikë + parse-tree, JO ekzekutim. Semantika
 * (RLS, trigger-a, Storage, grants) verifikohet me testin funksional të README-s
 * mbi një instancë reale — në sandbox s'mund të nisësh Postgres (pa root, pa server).
 *
 *   node .build/pgparse.mjs                 → supabase/migrations/*.sql
 *   node .build/pgparse.mjs a.sql b.sql     → skedarë specifikë
 *   PAKETË: npm i libpg-query   (nëse mungon, del me paralajmërim dhe kod 0)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

let libpg = null;
try {
  libpg = await import('libpg-query');
  libpg = libpg.default ?? libpg;
} catch {
  console.log('PARALAJMËRIM: libpg-query nuk është i instaluar → `npm i libpg-query`. Kontrolli u kapërcye.');
  process.exit(0);
}
if (typeof libpg.loadModule === 'function') await libpg.loadModule(); // WASM (build-i i paketës)
const { parseSync, parsePlPgSQLSync, formatSqlError } = libpg;
// Kapaciteti, jo versioni: disa nënversione nuk e eksportojnë parsuesin e PL/pgSQL.
// Atëherë kontrolli thotë PARALAJMËRIM (dhe testet e kapërcejnë) — trupat maten nga
// Postgres real: migrimet u ekzekutuan në instancë pa gabime.
const PL_OK = typeof parsePlPgSQLSync === 'function';
if (!PL_OK) console.log('PARALAJMËRIM: paketa libpg-query e instaluar nuk e ka parsePlPgSQLSync → trupat PL/pgSQL s’maten këtu.');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'supabase', 'migrations');
const argFiles = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const list = (argFiles.length ? argFiles : readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort())
  .map((f) => (f.startsWith('/') ? f : join(DIR, f)));

const KIND = {
  CreateStmt: 'tabelë', ViewStmt: 'pamje', IndexStmt: 'indeks', AlterTableStmt: 'alter',
  InsertStmt: 'insert', GrantStmt: 'grant', CreateRoleStmt: 'rol', CreateExtensionStmt: 'extension',
  CreateTrigStmt: 'trigger', CreatePolicyStmt: 'policy', DropStmt: 'drop', VariableSetStmt: 'set',
  SelectStmt: 'select', DoStmt: 'do', ClosePortalStmt: '—',
};

/**
 * Trupet PL/pgSQL. parsePlPgSQL kërkon POHIMIN e plotë (nuk pranon trup të vetmuar —
 * ndaj këtu rindërtohet një `create function`/`do` me të njëjtin trup), përndryshe
 * çdo kontroll do jepte "syntax error at or near …" për kod të rregullt.
 */
function plpgsqlBodies(sql) {
  const out = [];
  const re = /\b(?:as|do)\s+(\$[a-zA-Z0-9_]*\$)([\s\S]*?)\1/gi;
  let m;
  while ((m = re.exec(sql))) {
    const t = m[2];
    if (!/^\s*(begin|declare)\b/i.test(t)) continue;
    const isDo = /do\s*$/i.test(sql.slice(0, m.index + 2).replace(/\$[a-zA-Z0-9_]*\$/, '')) ||
      /\bdo\s+\$/.test(sql.slice(Math.max(0, m.index - 4), m.index + 4));
    const prev = sql.lastIndexOf(';', Math.max(0, m.index - 1)) + 1;
    const head = sql.slice(prev, m.index);
    const ret = (/returns\s+(trigger|void|setof\s+[\w.\[\]]+|\s*table\s*\(|[\w.\[\]]+)/i.exec(head) || [])[1] || 'void';
    const stmt = isDo
      ? 'do ' + m[1] + t + m[1]
      : 'create or replace function public._probe() returns ' + ret + ' language plpgsql as ' + m[1] + t + m[1];
    out.push({ tag: m[1], body: stmt });
  }
  return out;
}

let bad = 0, stmts = 0, bodies = 0, relSet = new Set();
for (const f of list) {
  const sql = readFileSync(f, 'utf8');
  const short = f.split('/').pop();
  let tree;
  try {
    tree = parseSync(sql);
  } catch (e) {
    bad++;
    const msg = formatSqlError ? formatSqlError(e) : e.message;
    const ln = Number((/at line (\d+)/i.exec(String(msg)) || [])[1] || 0);
    console.log(`✗ ${short}: sintaxë: ${String(msg).split('\n')[0].slice(0, 160)}`);
    if (ln) console.log(`    rreshti ${ln}: ${(sql.split('\n')[ln - 1] || '').trim().slice(0, 110)}`);
    continue;
  }
  const st = (tree.stmts || []).filter((x) => x && x.stmt);
  stmts += st.length;
  const kinds = {};
  for (const x of st) {
    const k = Object.keys(x.stmt)[0];
    kinds[k] = (kinds[k] || 0) + 1;
    relSet.add(KIND[k] || k);
  }
  const summary = Object.entries(kinds).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${KIND[k] || k}:${v}`).join(' ');
  const details = [];

  for (const { tag, body } of (PL_OK ? plpgsqlBodies(sql) : [])) {
    try {
      const t = parsePlPgSQLSync(body);
      const fn = t?.plpgsql_funcs?.[0]?.PLpgSQL_function;
      const n = fn?.action?.PLpgSQL_stmt_block?.body?.length ?? 0;
      bodies++;
      if (!n) throw new Error('trupi u parsa por pa pohime (kontrollo $$ … $$)');
      const datums = (fn.datums || []).length;
      details.push(`${n} pohime trupi · ${datums} ndryshore`);
    } catch (e) {
      bad++;
      details.push('gabim');
      const msg = formatSqlError ? formatSqlError(e) : e.message;
      console.log(`  ✗ ${short}: trup ${tag} PL/pgSQL: ${String(msg).split('\n')[0].slice(0, 150)}`);
    }
  }
  console.log(`✓ ${short.padEnd(26)} ${String(st.length).padStart(3)} pohime · ${summary}`
    + (details.length ? `\n${' '.repeat(28)}plpgsql: ${details.join(' | ')}` : ''));
}
console.log(`\nPohime të parsa: ${stmts} · trupa PL/pgSQL: ${bodies} · gabime: ${bad}`);
console.log(`Lloje pohimesh: ${[...relSet].sort().join(', ')}`);
process.exit(bad ? 1 : 0);
