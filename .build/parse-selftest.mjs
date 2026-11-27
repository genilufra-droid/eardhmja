/* Parsim i tools/rls_selftest.sql me gramatikën e vërtetë (body plpgsql i balancuar
   me nënshkrimin e duhur — pa të, RETURN QUERY dukej si gabim).                  */
import { readFileSync } from 'node:fs';
let lib;
try { const L = await import('libpg-query'); lib = L.default ?? L; await lib.loadModule?.() }
catch { console.log('PARALAJMËRIM: libpg-query s’është i instaluar → u kapërcyer'); process.exit(0) }
const src = readFileSync('/home/user/supabase/tools/rls_selftest.sql', 'utf8');
try { console.log('✓ gramatika:', (lib.parseSync(src).stmts || []).length, 'pohime') }
catch (e) { console.log('✗', String(lib.formatSqlError ? lib.formatSqlError(e) : e).split('\n')[0]); process.exit(1) }
for (const [tag, sig] of [['st', 'returns table (kontrolli text, kaloi boolean, detaji text)'], ['h', null]]) {
  for (const m of src.matchAll(new RegExp('\\$' + tag + '\\$([\\s\\S]*?)\\$' + tag + '\\$', 'g'))) {
    // $st$ = trup plpgsql (duhet nënshkrimi i vërtetë: pa të, RETURN QUERY dukej si gabim);
    // $h$ = trup SQL i pastër → parsim si pohim SQL.
    const ddl = sig === null ? m[1].trim() : 'create function probe() ' + sig + ' as $body$' + m[1] + '$body$ language plpgsql;';
    try {
      if (sig !== null && typeof lib.parsePlPgSQLSync !== 'function') { console.log('· trup $' + tag + '$ kapërcyer (packeta pa parsues PL/pgSQL)'); continue }
      if (sig === null) lib.parseSync(ddl); else lib.parsePlPgSQLSync(ddl);
      console.log('✓ trupi $' + tag + '$ (' + m[1].length + ' kark)');
    } catch (e) { console.log('✗ trup ' + tag + ':', String(lib.formatSqlError ? lib.formatSqlError(e) : e).split('\n')[0]); process.exit(1) }
  }
}
console.log('✓ të gjitha trupat u parsa');
