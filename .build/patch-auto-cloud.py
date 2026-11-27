#!/usr/bin/env python3
"""AutoPilot → cloud: pas një veprimi automatik, ndryshimet e dokumenteve shkruhen në
Supabase (PATCH nën RLS), jo vetëm në localStorage. Hartimi rregull→tabelë bën pjesën
e shtresës; bërthama thjesht troket në hook-un `window.__sbAutoAfter` (pra mbetetet
inerte kur s'ka cloud)."""
import sys

SEAM = '/home/user/.build/sbseam.js'
APP = '/home/user/index.html'


def patch(path, subs, tag):
    s = open(path, encoding='utf-8').read()
    applied = []
    for name, old, new in subs:
        if new in s:
            applied.append(name + ' (tashmë)'); continue
        if s.count(old) != 1:
            print('✗ %s → %s: %d përputhje' % (tag, name, s.count(old))); sys.exit(2)
        s = s.replace(old, new, 1); applied.append(name)
    open(path, 'w', encoding='utf-8').write(s)
    print('✓ %s: %s' % (tag, ' · '.join(applied)))


SEAM_BLOCK = r"""/* ── 3e. AUTOPILOT → CLOUD: pas veprimit automatik, ndryshimi shkruhet në bazë ──────
   Shkrimet bëhen me PATCH (jo upsert) sepse payload-i është i pjesshëm — `upsert` i
   PostgREST kërkon plotësimin e kolonave NOT NULL edhe kur rreshti ekziston. RLS është
   e vetmja leje: nëse roli s’ka të drejtë update, gabimi shfaqet (nuk thithet).        */
async function sbPatch(table, id, patchRow) {
  if (!sbOn(table)) return { ok: false, reason: table + ' është lokal (s’është në listën ready)' };
  if (!id) return { ok: false, reason: 'pa id · s’mund të përditësohet' };
  const cl = await sbCli();
  const r = await cl.from(table).update(patchRow).eq('id', id).select('id');
  if (r && r.error) throw new Error(table + ': ' + (r.error.message || 'gabim PostgREST'));
  return { ok: true, table, id: String(id).slice(0, 8), rows: (r && r.data) ? r.data.length : 0 };
}
/** vetëm rregujt që kanë kolona përkatëse në skemë; të tjerët mbeten shënim lokal */
const SB_AUTO_MAP = {
  'post-hc': { table: 'documents', patch: d => ({ status: d.status || 'posted', reviewed_at: new Date().toISOString() }) },
  'ask-inv': { table: 'goods_receipts', patch: r => ({ note: String(r.note || '').slice(0, 300) }) },
  'diff-ok': { table: 'goods_receipts', patch: r => ({ match: 'ok', note: String(r.note || '').slice(0, 300) }) },
};
async function sbAutoAfter(ruleId, obj) {
  const m = SB_AUTO_MAP[ruleId];
  if (!m) return { ok: false, reason: 'rregulli ' + ruleId + ' s’ka kolonë përkatëse → shënim lokal' };
  if (!sbOn(m.table)) return { ok: false, reason: m.table + ' është lokal (s’është në listën ready)' };
  try {
    const r = await sbPatch(m.table, obj && obj.id, m.patch(obj));
    return r;
  } catch (e) {
    const why = String((e && e.message) || e).slice(0, 140);
    try { toast('AutoPilot · cloud: ' + why) } catch (err) { }
    return { ok: false, reason: why };
  }
}
window.__sbAutoAfter = (id, obj) => sbAutoAfter(id, obj);

"""

seam_subs = [
    ("blloku 3e", "/* ── konfigurim i host-it pa dorë dhe pa localStorage", SEAM_BLOCK + "/* ── konfigurim i host-it pa dorë dhe pa localStorage"),
    ("__sbRtApi.auto", "const __sbRtApi = { scope: () => SB_SCOPE,", "const __sbRtApi = { auto: sbAutoAfter, scope: () => SB_SCOPE,"),
    ("sbStatus.auto", "realtime: sbRtStatus(), scope: SB_SCOPE,", "realtime: sbRtStatus(), scope: SB_SCOPE, auto: Object.keys(SB_AUTO_MAP),"),
]

app_subs = [
    ("autoExec → hook cloud",
     "  const msg=r.run(it); audit('⚡ '+id+' · '+r.role+' · '+(r.label?r.label(it):'')+' → '+msg); save(); return {ok:true,msg};",
     "  const msg=r.run(it); audit('⚡ '+id+' · '+r.role+' · '+(r.label?r.label(it):'')+' → '+msg); save();\n"
     "  // nëse ka shtresë cloud, përditësimi shkruhet aty edhe (fire-and-forget, gabimi njoftohet nga shtresa)\n"
     "  try { if (typeof window!=='undefined' && typeof window.__sbAutoAfter==='function') { const p=window.__sbAutoAfter(id,it); if(p&&typeof p.catch==='function') p.catch(()=>{}) } } catch(e){}\n"
     "  return {ok:true,msg};"),
]

patch(SEAM, seam_subs, 'seam')
patch(APP, app_subs, 'faqe')
print('✓ %.build/patch-auto-cloud.py: gat')
