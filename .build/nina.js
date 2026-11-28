/* ═══════════════ §13 NINA · asistentja në cepin e poshtëm (sjellje si Nina e Nitro) ═══════════════
   Paneli noton mbi ç'do pamje: koka me avatar + status „online‟, biseda me flluska, tregues
   „Nina po shkruan…‟, rresht butonash VEPRIMESH (që ekzekutohen në app, jo udhëzime me numra),
   fusha e shkrimit me diktim nga mikrofoni, dhe kopja/riprovimi i përgjigjes.
   Të dhënat vijne nga e njëjta shtresë semantike (answerEx/lateAnswer) dhe zëri nga §11 —
   pa rrjet, pa CDN, pa çelësa. Gjendja e panelit nuk ruhet në localStorage (pavarësia e
   konfigurimit): rifreskimi i faqes e hap panelin mbyllur, biseda në S.chat mbetet.          */

const NINA = { name: 'Nina', open: false, busy: false, greeted: false, delay: 380, timer: null, key: null };
const NINA_CSS = `
#ninaLayer{position:fixed;right:18px;bottom:18px;z-index:70;font:inherit}
.nina-fab{display:flex;align-items:center;gap:9px;border:1px solid rgba(255,255,255,.5);cursor:pointer;
  padding:7px 14px 7px 7px;border-radius:999px;color:#fff;background:linear-gradient(135deg,var(--accent),var(--accent2));
  box-shadow:0 14px 34px rgba(15,118,110,.34);font-weight:700;font-size:13.5px}
.nina-fab:hover{transform:translateY(-1px)}
.nina-av{width:30px;height:30px;border-radius:50%;background:#fff;color:var(--accent);display:grid;place-items:center;
  font-weight:800;font-size:15px;position:relative;flex:none}
.nina-av::after{content:'';position:absolute;right:-1px;bottom:-1px;width:9px;height:9px;border-radius:50%;background:#22c55e;border:2px solid #fff}
.nina-panel{position:fixed;right:18px;bottom:18px;z-index:71;width:392px;max-width:calc(100vw - 28px);
  max-height:min(78vh,660px);display:none;flex-direction:column;overflow:hidden;background:#fff;
  border:1px solid var(--line);border-radius:16px;box-shadow:0 26px 70px rgba(16,24,40,.26);animation:ninaIn .16s ease-out}
#ninaLayer.open .nina-panel{display:flex}
#ninaLayer.open .nina-fab{display:none}
@keyframes ninaIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.nina-head{display:flex;align-items:center;gap:10px;padding:11px 12px;color:#fff;background:linear-gradient(135deg,#0d6d66,#14b8a6)}
.nina-head .nina-nm{font-weight:800;font-size:14px;letter-spacing:.1px}
.nina-head .nina-sub{font-size:11px;opacity:.9;margin-top:1px}
.nina-acts{margin-left:auto;display:flex;gap:6px}
.nina-acts button{border:1px solid rgba(255,255,255,.42);background:rgba(255,255,255,.14);color:#fff;border-radius:8px;
  font-size:12px;padding:4px 9px;cursor:pointer}
.nina-acts button:hover{background:rgba(255,255,255,.26)}
.nina-live{display:inline-flex;align-items:center;gap:5px}
.nina-live b{width:7px;height:7px;border-radius:50%;background:#bbf7d0;display:inline-block;box-shadow:0 0 0 3px rgba(187,247,208,.28)}
.nina-body{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:9px;background:#f8fafc}
.nina-row{display:flex;gap:7px;align-items:flex-end}
.nina-row.me{flex-direction:row-reverse}
.nina-bub{max-width:80%;padding:9px 11px;border-radius:13px;font-size:13px;line-height:1.5;background:#fff;border:1px solid var(--line);box-shadow:0 1px 2px rgba(16,24,40,.05)}
.nina-row.me .nina-bub{background:var(--accent);color:#fff;border-color:transparent}
.nina-bub table{font-size:11.5px;margin:6px 0}
.nina-bub th,.nina-bub td{padding:3px 6px}
.nina-bub details{margin-top:6px}
.nina-bub summary{cursor:pointer;font-size:11px;color:var(--muted)}
.nina-bub pre{max-height:170px;font-size:10.5px;overflow:auto;margin:6px 0 0}
.nina-mini{display:flex;gap:6px;margin-top:6px}
.nina-mini button{border:1px solid var(--line);background:#fff;color:var(--muted);border-radius:7px;font-size:11px;padding:2px 7px;cursor:pointer}
.nina-mini button:hover{border-color:var(--accent);color:var(--accent)}
.nina-av2{width:24px;height:24px;border-radius:50%;flex:none;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:12px;font-weight:800}
.nina-typing{display:inline-flex;gap:4px;align-items:center}
.nina-typing i{width:6px;height:6px;border-radius:50%;background:var(--accent2);display:inline-block;animation:ninaBlink 1.1s infinite}
.nina-typing i:nth-child(2){animation-delay:.18s}
.nina-typing i:nth-child(3){animation-delay:.36s}
@keyframes ninaBlink{0%,80%,100%{opacity:.28;transform:translateY(0)}40%{opacity:1;transform:translateY(-2px)}}
.nina-chips{display:flex;flex-wrap:wrap;gap:6px;padding:9px 12px 0}
.nina-chips button{border:1px solid var(--line);background:#fff;border-radius:999px;font-size:11.5px;padding:4px 10px;cursor:pointer;color:var(--ink)}
.nina-chips button:hover{border-color:var(--accent);color:var(--accent)}
.nina-bar{display:flex;gap:7px;padding:10px 12px;border-top:1px solid var(--line);background:#fff}
.nina-bar input{flex:1;min-width:0;border:1px solid var(--line);border-radius:9px;padding:9px 11px;font-size:13px;font-family:inherit;font-weight:400}
.nina-bar input:focus{outline:2px solid rgba(20,184,166,.28);border-color:var(--accent2)}
.nina-bar button{border:1px solid var(--line);background:#fff;border-radius:9px;padding:0 11px;font-size:13px;cursor:pointer}
.nina-bar button.go{background:var(--accent);border-color:transparent;color:#fff;font-weight:700}
.nina-foot{display:flex;align-items:center;gap:8px;padding:7px 12px 9px;font-size:10.5px;color:var(--muted);background:#fff;border-top:1px solid var(--line)}
.nina-foot .ok{color:var(--ok);font-weight:700}
.nina-quick{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:9px 12px;background:#fff;border-top:1px solid var(--line)}
.nina-quick button{display:flex;align-items:center;gap:6px;border:1px solid var(--line);background:#fff;border-radius:10px;padding:7px 9px;font-size:12px;cursor:pointer;text-align:left;color:var(--ink)}
.nina-quick button:hover{border-color:var(--accent);background:#f0fdfa}
.nina-quick span{font-size:14px}
@media (max-width:760px){#ninaLayer,.nina-panel{left:10px;right:10px;width:auto}#ninaLayer{bottom:10px}.nina-panel{max-height:84vh}.nina-quick{grid-template-columns:1fr 1fr}}
body.print-mode #ninaLayer,body.print-mode .nina-panel{display:none!important}
@media (prefers-reduced-motion:reduce){.nina-panel{animation:none}.nina-typing i{animation:none}}
`;
const NINA_ACTIONS = [
  { id: 'late', ic: '🧾', t: 'Fatura me vonesë', tip: 'hap faturën e parë që ka kaluar afatin e pagesës', run: () => { const d = ninaLate(); if (!d) { toast('Nina: asnjë faturë me pagesë të vonuar në këtë filtrim.'); return } openDocRef(d.id) } },
  { id: 'selfcare', ic: '🖨', t: 'Vetëfaturim DPT', tip: 'printo modelin zyrtar 1 (Self Care: dy QR, SHITËSI/BLERËSI, TOTALI ALL)', run: () => ninaPdf('selfcare') },
  { id: 'efature', ic: '📄', t: 'Faturë elektronike', tip: 'printo modelin zyrtar 2 (Platforma Qendrore, EN 16931)', run: () => ninaPdf('efature') },
  { id: 'excel', ic: '📊', t: 'Excel / CSV', tip: 'eksporto faturat e filtruara si CSV me BOM (hapet në Excel)', run: () => exportCSV() },
  { id: 'vat', ic: '🧮', t: 'Libri i TVSH-së', tip: 'eksporto librin e TVSH-së për muajin e filtruar', run: () => exportVATCSV() },
  { id: 'wa', ic: '📲', t: 'Dërgo WhatsApp', tip: 'hap WhatsApp me dokumentin fiskal të faturës në fokus', run: () => { const d = ninaFocus(); if (!d) { toast('Nina: nuk ka faturë në fokus.'); return } waSendDoc(d.id, null) } },
  { id: 'paid', ic: '✅', t: 'Shëno e paguar', tip: 'mbyll pagesën e faturës në fokus (me auditim)', run: () => { const d = ninaFocus(); if (!d) { toast('Nina: nuk ka faturë në fokus.'); return } markPaid(d.id) } },
  { id: 'tax', ic: '🏛', t: 'Deklarata mujore', tip: 'përmbledhja e TVSH-së dhe afati i deklarimit (deri më 10)', run: () => { go('vat'); ninaAskNow('Sa TVSH kam për të paguar këtë muaj?') } },
  { id: 'tenant', ic: '🏢', t: 'Ndrysho kompaninë', tip: 'kalo te kompania tjetër (ose te grupi) — ripërllogarret çdo numër', run: () => ninaNextCompany() },
  { id: 'activity', ic: '🎯', t: 'Ndrysho aktivitetin', tip: 'kalo te aktiviteti tjetër i kompanisë', run: () => ninaNextActivity() },
  { id: 'panel', ic: '⤢', t: 'Pamja e plotë', tip: 'hap pamjen e dedikuar të asistentit (me SQL-in e ekzekutuar)', run: () => go('assist') },
  { id: 'clear', ic: '🧹', t: 'Pastro bisedën', tip: 'fshihet fiksimi i bisedës; të dhënat e faturave nuk preken', run: () => { S.chat[ninaKey()] = []; NINA.greeted = false; save(); render() } }
];
const NINA_STARTERS = ['Sa fatura presin pagesë këtë muaj?', 'Cila është TVSH për t\'u paguar këtë muaj?', 'Krahaso Tetor me Nëntor 2026', 'Cilët janë 5 klientët kryesorë?'];

function ninaKey() { return chatKey() }
function ninaThread() { S.chat = S.chat || {}; return S.chat[ninaKey()] || [] }
function ninaLate() {
  const ds = scopeDocs({});
  return ds.filter(d => d.kind === 'sale' && d.pay_deadline && d.pay_deadline < TODAY && !d.paid)
    .sort((a, b) => a.pay_deadline < b.pay_deadline ? -1 : 1)[0] || null;
}
function ninaFocus() {
  const late = ninaLate(); if (late) return late;
  const open = scopeDocs({}).filter(d => d.kind === 'sale' && !d.paid).sort((a, b) => a.date < b.date ? 1 : -1);
  return open[0] || null;
}
function ninaContext() {
  const f = ninaFocus();
  const scope = S.companyId === 'all' ? (typeof sbScopeLabel === 'function' ? sbScopeLabel() : 'Grupi (konsoliduar)') : co(S.companyId).name;
  return { scope: scope, n: scopeDocs({}).length, doc: f ? (f.inv_num || f.id) : null, who: f ? (f.party_name || f.supplier || '') : '' };
}
function ninaNextCompany() {
  const list = ['all'].concat(COMPANIES.map(c => c.id));
  const i = list.indexOf(S.companyId);
  setCompany(list[(i + 1) % list.length]);
  toast('Nina: kaloi te ' + (S.companyId === 'all' ? 'grupi (konsoliduar)' : co(S.companyId).name));
}
function ninaNextActivity() {
  const acts = ACTIVITIES.filter(a => S.companyId === 'all' || a.company_id === S.companyId);
  const list = ['all'].concat(acts.map(a => a.id));
  const i = list.indexOf(S.activityId);
  setActivity(list[(i + 1) % list.length]);
  toast('Nina: aktiviteti ' + (S.activityId === 'all' ? 'të gjitha' : act(S.activityId).name));
}
function ninaPdf(model) {
  const d = ninaFocus();
  if (!d) { toast('Nina: zgjidh një faturë (pamja Faturat) pastaj printoni.'); return }
  fiskPdf(d.id, model)
}

/* ---------- biseda ---------- */
function ninaAsk(q, now) {
  q = String(q == null ? '' : q).trim(); if (!q) return null;
  const k = ninaKey(); S.chat[k] = S.chat[k] || [];
  S.chat[k].push({ r: 'u', t: q });
  NINA.busy = true; NINA.key = k; ninaPaint();
  const done = () => {
    const a = { r: 'a', t: answerEx(q), s: sayFor(q) };
    S.chat[k].push(a); if (S.chat[k].length > 40) S.chat[k].splice(0, 2);
    NINA.busy = false; save(); ninaPaint(); voiceAfter(k);
  };
  if (now || typeof setTimeout !== 'function') done(); else NINA.timer = setTimeout(done, NINA.delay);
  return q;
}
function ninaAskNow(q) { return ninaAsk(q, true) }
function ninaSay(text) {
  const k = ninaKey(); S.chat[k] = S.chat[k] || [];
  S.chat[k].push({ r: 'a', t: text, s: '' }); NINA.greeted = true; save(); ninaPaint()
}
function ninaGreet() {
  const c = ninaContext();
  return 'Përshëndetje! Unë jam <b>' + esc(NINA.name) + '</b>. Lexoj <b>' + c.n + '</b> dokumente për <b>' + esc(c.scope) + '</b>'
    + (c.doc ? ', në fokus: fatura <b>' + esc(c.doc) + '</b>' + (c.who ? ' · ' + esc(c.who) : '') : '')
    + ' — të njëjtët numra që shikon në tabela (shtresa semantike SQL), pa i dërguar gjë në internet.'
    + '<div class="nina-mini">' + NINA_STARTERS.slice(0, 3).map((p, i) => '<button onclick="ninaAskNow(' + JSON.stringify(p) + ')">↳ ' + esc(p) + '</button>').join('') + '</div>';
}
function ninaToggle(v) {
  NINA.open = (v == null) ? !NINA.open : !!v;
  ninaMount();
  const b = document.getElementById('ninaInput'); if (NINA.open && b) { b.focus(); const bdy = document.getElementById('ninaBody'); if (bdy) bdy.scrollTop = bdy.scrollHeight }
  if (!NINA.open && NINA.timer) { clearTimeout(NINA.timer); NINA.timer = null; NINA.busy = false }
  return NINA.open;
}
function ninaStatus() {
  const c = ninaContext();
  return (NINA.busy ? 'po shkruan…' : 'online') + ' · ' + c.n + ' dokumente · pa rrjet'
}
/* ---------- pamja ---------- */
function ninaBub(m, mi) {
  const body = m.r === 'u' ? esc(m.t) : docLinks(m.t);
  const foot = m.r === 'a'
    ? '<div class="nina-mini"><button title="Lexo me zë" onclick="speakMsg(' + mi + ')">▶ lexo</button>'
      + '<button title="Ndalo" onclick="stopSpeak()">⏹</button>'
      + '<button title="Kopjo përgjigjen (pa HTML)" onclick="ninaCopy(' + mi + ')">⧉ kopjo</button>'
      + '<button title="Riprovo pyetjen" onclick="ninaRetry()">↻ ripro</button></div>'
    : '';
  return '<div class="nina-row ' + (m.r === 'u' ? 'me' : 'co') + '">'
    + (m.r === 'u' ? '' : '<div class="nina-av2">N</div>')
    + '<div class="nina-bub">' + body + foot + '</div></div>';
}
function ninaCopy(mi) {
  const m = ninaThread()[mi]; if (!m) return null;
  const plain = String(m.t).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const how = copyText(plain);
  toast(how === 'fail' ? 'Nina: kopjimi u refuzua nga shfletuesi — përzgjodh tekstin me dorë.' : 'Nina: përgjigja u kopjua (' + how + ').');
  return how;
}
function ninaRetry() {
  const th = ninaThread(); const last = [...th].reverse().find(m => m.r === 'u');
  if (!last) { toast('Nina: s\'ka pyetje për t\'u riprovuar.'); return }
  ninaAskNow(last.t)
}
function ninaInner() {
  const th = ninaThread(), c = ninaContext();
  const msgs = th.map((m, i) => ninaBub(m, i)).join('')
    + (NINA.busy ? '<div class="nina-row co"><div class="nina-av2">N</div><div class="nina-bub"><span class="nina-typing"><i></i><i></i><i></i></span> ' + esc(NINA.name) + ' po shkruan…</div></div>' : '');
  return '<div class="nina-panel" role="dialog" aria-label="' + esc(NINA.name) + ' — asistentja' + '">'
    + '<div class="nina-head"><div class="nina-av">N</div><div><div class="nina-nm">' + esc(NINA.name) + '</div>'
    + '<div class="nina-sub"><span class="nina-live"><b></b>' + esc(ninaStatus()) + '</span></div></div>'
    + '<div class="nina-acts"><button title="Dëgjo/thyhet zëri" onclick="ttsToggle()">' + (voiceCfg().on ? '🔊' : '🔇') + '</button>'
    + '<button title="Mbyll" onclick="ninaToggle(false)">✕</button></div></div>'
    + '<div class="nina-body" id="ninaBody">' + (msgs || '<div class="nina-row co"><div class="nina-av2">N</div><div class="nina-bub">' + ninaGreet() + '</div></div>') + '</div>'
    + '<div class="nina-chips">' + NINA_STARTERS.map(p => '<button onclick="ninaAskNow(' + JSON.stringify(p) + ')">' + esc(p) + '</button>').join('') + '</div>'
    + '<div class="nina-quick">' + NINA_ACTIONS.map(a => '<button title="' + esc(a.tip) + '" onclick="ninaAct(\'' + a.id + '\')"><span>' + a.ic + '</span>' + esc(a.t) + '</button>').join('') + '</div>'
    + '<form class="nina-bar" onsubmit="event.preventDefault();ninaAsk(this.q.value);this.q.value=\'\'">'
    + '<button type="button" title="Dikto me zë (sq-AL)" onclick="ninaMic()">🎤</button>'
    + '<input name="q" id="ninaInput" placeholder="Pyet ' + esc(NINA.name) + '… p.sh. „faturat e papaguara" " autocomplete="off">'
    + '<button class="go" type="submit">Dërgo</button></form>'
    + '<div class="nina-foot"><span class="ok">✓</span> ' + esc(c.scope) + (c.doc ? ' · fokusi: ' + esc(c.doc) : '') + ' · ' + th.length + ' mesazhe · të dhënat s\'dalen nga pajisja</div>'
    + '</div>'
    + '<button class="nina-fab" onclick="ninaToggle(true)" aria-label="Hap ' + esc(NINA.name) + '"><span class="nina-av">N</span>' + esc(NINA.name) + (th.length ? ' <span style="opacity:.8;font-weight:400">· ' + th.length + '</span>' : '') + '</button>';
}
function ninaHtml() { return '<div id="ninaLayer"' + (NINA.open ? ' class="open"' : '') + '>' + ninaInner() + '</div>' }
function ninaAct(id) {
  const a = NINA_ACTIONS.find(x => x.id === id);
  if (!a) { toast('Nina: veprim i panjohur.'); return 'mungon' }
  try { a.run(); return 'ok' } catch (e) { toast('Nina: ' + a.t + ' — ' + e.message); return 'gabim: ' + e.message }
}
function ninaMic() {
  const f = { q: document.getElementById('ninaInput') };
  try { return micAsk(f) } catch (e) { toast('Nina: mikrofoni s\'hapet (' + e.message + ').'); return null }
}
function ninaPaint() {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  const host = document.getElementById('ninaLayer'); if (!host) return ninaMount();
  host.className = NINA.open ? 'open' : '';
  host.innerHTML = ninaInner();
  const bdy = document.getElementById('ninaBody'); if (bdy) bdy.scrollTop = bdy.scrollHeight;
  return host
}
function ninaSync() { return ninaPaint() }
function ninaMount() {
  if (typeof document === 'undefined' || !document.getElementById) return null;
  if (!document.getElementById('ninaStyle')) {
    const st = document.createElement('style'); st.id = 'ninaStyle'; st.textContent = NINA_CSS;
    (document.head || document.body || document).appendChild(st);
  }
  let host = document.getElementById('ninaLayer');
  if (!host || !host.appendChild) {
    host = document.createElement('div'); host.id = 'ninaLayer';
    (document.body || document).appendChild(host);
  }
  host.className = NINA.open ? 'open' : '';
  host.innerHTML = ninaInner();
  const bdy = document.getElementById('ninaBody'); if (bdy) bdy.scrollTop = bdy.scrollHeight;
  return host
}
try { if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && NINA.open) { NINA.open = false; ninaMount() }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); ninaToggle(true) }
}) } catch (e) { }
