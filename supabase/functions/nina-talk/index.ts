// nina-talk · porta e zërit dydrejtimësh të Ninës (talk-to-talk, si Diella e e-albania)
//
// Pse ekziston: `assistant-sql` mban pyetjet strukturore me plan lokal (5–6 tema).
// Biseda e lirë me zë kërkon diçka tjetër: transkript i korrektuar, dëshira e
// përdoruesit të klasifikuar (përgjigje / SQL / veprim), pyetje pa të dhëna → SQL i
// gjeneruar nga modeli i egzekutuar nga `assistant-sql` (pra nën RLS-në e përdoruesit,
// jo nga ky funksion), dhe përgjigje në shqip e shkurtër, e gatshme për TTS.
//
// Rregullat që s'përulen:
//  · Ky funksion NUK shkruan asgjë. Kur përdoruesi kërkon veprim, ai kthen
//    `{action:{intent, needs, route}}` — klienti e kryen veprimin nëpër rrugën e vet
//    me audit (`SB_AUTO_MAP`/`put_document`). Si Diella: lehtëson qasjen, nuk vendos.
//  · Pa `LLM_API_KEY` (gjendja e matur në 59d) funksioni s'bëhet gurë: përgjigjet
//    vijnë nga plani lokal i `assistant-sql` + katalogu i ndihmës, dhe `meta.fallback`
//    e thotë hapur që modeli s'është i konfiguruar.
//  · Leximi bëhet me JWT e thirrësit: `assistant-sql` e ka `apikey`/`authorization`
//    vetëm me atë token → ç'do SQL i gjeneruar nga modeli mbetet brenda RLS.
//  · Nuk ka `import` rrjeti (edge runtime → BOOT_ERROR, e matur në raundin 1):
//    vetëm `fetch` + `Deno.env`.
//
// Artefakti: `assets/fn/nina-talk.js`, i pinjur me SHA nga ngarkuesi i faqes.

type Json = Record<string, unknown>;

const MAX_MSGS = 40;
const MAX_CHARS = 2400;
const SQL_TIMEOUT_MS = 14000;
const LLM_TIMEOUT_MS = 22000;

// ── vegla minimale ──────────────────────────────────────────────────────────────
function s(p: Json, k: string, d: string): string {
  const v = p[k];
  return typeof v === 'string' ? v : typeof v === 'number' ? String(v) : d;
}
function arr(p: Json, k: string): Json[] {
  const v = p[k];
  return Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object') as Json[]) : [];
}
function env(k: string): string {
  try {
    return Deno.env.get(k) || '';
  } catch {
    return '';
  }
}
function num(x: unknown): number {
  const n = typeof x === 'number' ? x : parseFloat(String(x));
  return isFinite(n) ? n : 0;
}
/** 1234567.5 → "1 234 567,5" (hapësirë si ndarëse mijëshe, presje dhjetore) */
function fmt(n: number): string {
  const s0 = (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '');
  const [a, b] = s0.split('.');
  return a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (b ? ',' + b : '');
}
/** fjalimi → tekst i rregulluar: "ti vi sh e" → TVSH, "një mijë e dyqind" → numra */
function repairTranscript(t: string): string {
  return String(t || '')
    .replace(/\b(?:e|ë)\s*-?\s*albania\b/gi, 'e-albania')
    .replace(/\b(?:ti[ -]?vi[ -]?sh|tivish|tvsh[eë])\b/gi, 'TVSH')
    .replace(/\b(?:momfs|moms|momps)\b/gi, 'TVSH')
    .replace(/\bby\.?\s*r\b/gi, 'BYR')
    .replace(/\b(?:nipt|n.i.p.t)\b/gi, 'NIPT')
    .replace(/\b(?:eur|euro|ejro)\b/gi, 'euro')
    .replace(/([0-9]{1,3})\s*mij[eë]\s*([0-9]{3})/g, (_a, x, y) => String(Number(x) * 1000 + Number(y)))
    .replace(/\s+/g, ' ')
    .trim();
}

// ── katalogu i veprimeve/ndihmës (punon pa model gjuhe) ────────────────────────
// Ndeshja bëhet mbi tekst të normalizuar (pa diacritikë, shkronja të vogla, hapësira
// të bashkuara): të folura e Web Speech kthen shpesh «fjalakalim» ose «tvsh» — me
// nënvargje ASCII e gjen të dyja, pa model. `route` = id e pamjes në aplikacion
// (VIEWS), që klienti të mund të udhëhoqë me go(...).
type Intent = { id: string; a: string[]; b?: string[]; anti?: string[]; needs: string; route: string; help: string };
const INTENTS: Intent[] = [
  {
    id: 'cash.open', a: ['ark', 'xeha', 'dita e ark'], b: ['hap', 'nis', 'cel', 'nje'],
    needs: 'data + para në nisje', route: 'cash',
    help: 'Te Kasa: zgjidh ditën, shkruaj paratë në arkë në hapje dhe shtyp «Hap arkën». Xehën e mbledh vetë nga arkë-biletat e asaj dite.',
  },
  {
    id: 'cash.close', a: ['ark', 'xeha'], b: ['mbyll', 'mbush', 'numero'],
    needs: 'numërimi i mbrëmjes', route: 'cash',
    help: 'Te Kasa → «Mbyll ditën»: shkruaj sa numërove. Nëse ka diferencë, kërkohet arsye para mbylljes — shkarkimi shkon në audit.',
  },
  {
    id: 'stock.adjust', a: ['stok', 'magazin', 'artikull', 'sasi'], b: ['rregullo', 'korrigjo', 'shto', 'hiq', 'mungon', 'numero'],
    anti: ['sa ', 'cilat'], needs: 'artikulli + sasia reale', route: 'stock',
    help: 'Te Stoku → «Rregullim»: artikulli, sasia reale dhe arsyeja. Lëvizja shënohet me burim manual dhe u shfaq të gjithëve brenda sekondës.',
  },
  {
    id: 'doc.pay', a: ['pages', 'paguar', 'pagim'], b: ['sheno', 'regjistro', 'konfirmo', 'hyri'],
    needs: 'fatura', route: 'cash',
    help: 'Te Faturat (Dokumentet) zgjidh dokumentin → «Shëno e paguar». Afati dhe statusi rifreskojnë raportin e mbshtetjeve.',
  },
  {
    id: 'fisk.resend', a: ['fiskal', 'byr', 'radh'], b: ['rigjej', 'ridergo', 'dergo', 'riperserit', 'dergeso'],
    needs: 'dokumenti', route: 'inbox',
    help: 'Te fatura → «Ridërgo tek BYR». Shkon në radhën e sync-cis; gjendja dhe gabimi shfaqen te zinxhiri i auditi.',
  },
  {
    id: 'invite.new', a: ['ftes', 'anetar', 'punonjes', 'perdorues', 'kolleg'], b: ['shto', 'ftejo', 'fteso', 'jep', 'kod', 'roli', 'menaxhe', 'kontabilitet', 'arkite', 'hyrje', 'duhet'],
    anti: ['harrova', 'fjalakalim'], needs: 'rolli', route: 'settings',
    help: 'Te ⚙️ Autonomia & përdoruesit ka kartën «Ftesat»: zgjidh rolin, shtyp «Ftesë e re» dhe kopjo kodin AP-XXXX-XXXX. Kolegu e hedh atë kod te dera, në «Bashkohu me ftesë» — pa email dhe pa hyrje në panel.',
  },
  {
    id: 'join.code', a: ['bashkohu', 'merr pjese', 'kod ftes', 'kod i ftes'],
    needs: 'kodi i ftesës', route: '',
    help: 'Te dera e hyrjes zgjidh «Bashkohu me ftesë» dhe shkruaj kodin AP-XXXX-XXXX që të dha pronari. Anëtaresia lind menjëherë; të dhënat e kompanive të tjera s’të duken.',
  },
  {
    id: 'org.create', a: ['kompani', 'organizat', 'biznes', 'nipt'], b: ['krijo', 'regjistro', 'hap', 'themelo'],
    needs: 'emër + NIPT', route: 'migrate',
    help: 'Te dera e hyrjes ka «Regjistro kompani të re»: emri, NIPT (L12345678R ose 8 shifra) dhe aktiviteti. Ti del pronar; kompanitë e tjera s’i sheh dot.',
  },
  {
    id: 'auth.signup', a: ['krijo llogari', 'regjistro llogari', 'hap llogari', 'regjistrim', 'member'], b: ['llogari', 'mua', 'nga zero', 'fare', 'si'],
    needs: 'email + fjalëkalim', route: '',
    help: 'Te dera: «Krijo llogari» — email + fjalëkalim (të paktën 6 karaktere) + emri i shfaqjes. Regjistrimi bëhet direkt me Supabase Auth, pa shkruar njeri. Pas tij zgjidh «Regjistro kompani» ose «Bashkohu me ftesë».',
  },
  {
    id: 'auth.reset', a: ['harrova', 'harruar', 'fjalakalim', 'reset', 'fjalekalim'],
    needs: 'email + kod', route: '',
    help: 'Te dera: «Harrova fjalëkalimin» → shkruaj emailin → merr kodin 6-shifror → vendos fjalëkalimin e ri. Kodi vlen një herë dhe skadon; në këtë instancë (pa SMTP) kodet dalin te paneli «Email-e demo».',
  },
  {
    id: 'sync.realtime', a: ['sinkron', 'realtime', 'real time', 'kohe real', 'ngadal', 's perkthehet', 'si shikohet puna', 'pse nuk p'],
    needs: '—', route: 'migrate',
    help: 'Shkrimet bëhen me put_document (dokumenti + artikuj + audit) dhe çdo tab merr njoftim nga Supabase Realtime: ndryshimi i një kolegu shfaqet brenda ~1 sekondë, pa rifreskim. Konflikti ndalohet me versionin updated_at.',
  },
  {
    id: 'voice.use', a: ['me ze', 'me z', 'microfon', 'zes', 'flaka', 'fli me'],
    needs: '—', route: 'assist',
    help: 'Shtyp butonin e gjelbër „Fol" në cep (ose thuaj «përshëndetje Nina»). Ajo dëgjon deri sa të pushosh së foluri, dhe ti e ndërpren duke folur gjatë përgjigjes. Pa mikrofon (Firefox/desktop) mbetet dritarja me tekst.',
  },
  {
    id: 'scan.doc', a: ['skano', 'skanim', 'foto', 'pdf', 'ngarko', 'fature e re', 'shto fature'],
    b: ['fature', 'dokument', 'skano', 'foto', 'pdf', 'ngarko', 'ura'], needs: 'skedar ose foto', route: 'ocr',
    help: 'Te 📷 Skanim & hyrje: foto ose PDF → modeli lokal i OCR nxjerr fushat (nr., data, NIPT, TVSH, artikuj) → ti ripare → regjistrohet. Asnjë imazh nuk del nga pajisja për OCR.',
  },
  {
    id: 'security.audit', a: ['audit', 'gjurm', 'kush e ndryshoi', 'siguri', 'privatesi', 'kush sheh', 'revo'],
    needs: '—', route: 'settings',
    help: 'Ç’do shkrim shkon në audit_log (kush, kur, çfarë). RLS e kufizon leximin në kompanitë ku je anëtar; dokumentet e kompanive të tjera s’të duken as në pyetje. Ndryshimet e rolit bëhen nga pronari me ftesë të re.',
  },
  { id: 'report.vat', a: ['tvsh', 'moms', 'tatim mbi vler', 'libra'], needs: '—', route: 'vat', help: '' },
  { id: 'report.margin', a: ['fitim', 'marz', 'performanc', 'aktivitet'], needs: '—', route: 'reports', help: '' },
  { id: 'report.stock', a: ['stok', 'gjendje magazin', 'sasi'], needs: '—', route: 'stock', help: '' },
  { id: 'report.debt', a: ['mbetje', 'hulur', 'mangesa', 'detyrim', 'vonesa'], needs: '—', route: 'cash', help: '' },
  { id: 'report.campaign', a: ['fushat', 'marketing', 'kampanj'], needs: '—', route: 'reports', help: '' },
];
function normQ(t: string): string {
  return String(t || '')
    .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function hitsQ(n: string, ws: string[]): boolean {
  for (const w of ws) if (w && n.indexOf(w) >= 0) return true;
  return false;
}
function detectIntent(t: string): Intent | null {
  const n = normQ(t);
  if (!n) return null;
  for (const it of INTENTS) {
    if (!hitsQ(n, it.a)) continue;
    if (it.b && !hitsQ(n, it.b)) continue;
    if (it.anti && hitsQ(n, it.anti)) continue;
    return it;
  }
  return null;
}

// ── JWT → user id (si te assistant-sql, raundi 59c: GoTrue kthen {id,…}) ─────────
async function userFromJwt(raw: string, url: string, anon: string): Promise<string> {
  // ashtu si te _shared/auth.ts: pa Bearer të vlefshëm s'ka përgjigje — kjo portë
  // nuk shërben si chatbot publik. (Para këtij ndreqjeje: POST pa JWT → 200, i matur.)
  if (!url) throw new Error('SUPABASE_URL mungon');
  if (!raw || !/^(?:[A-Za-z0-9_-]+\.){2}[A-Za-z0-9_-]+$/.test(raw)) throw new Error('Mungon Bearer (JWT i përdoruesit)');
  const r = await fetch(url + '/auth/v1/user', {
    headers: { apikey: anon || raw, authorization: 'Bearer ' + raw },
  });
  if (!r.ok) throw new Error('auth ' + r.status + ': përdorues s’u gjet');
  const o = JSON.parse(await r.text()) as Json;
  const id = o.id || (o.data as Json | undefined)?.id;
  if (!id) throw new Error('auth: pa user id');
  return String(id);
}

async function runSql(url: string, key: string, sql: string, companyId: string): Promise<Json> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), SQL_TIMEOUT_MS);
  try {
    const r = await fetch(url + '/functions/v1/assistant-sql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: key, authorization: 'Bearer ' + key },
      body: JSON.stringify({ sql, company_id: companyId || undefined, limit: 25 }),
      signal: ctrl.signal,
    });
    const o = (await r.json().catch(() => ({}))) as Json;
    if (!r.ok) return { ok: false, error: String(o.error || o.message || r.status) };
    return { ok: true, rows: Array.isArray(o.rows) ? (o.rows as Json[]) : [], via: s(o, 'via', '') };
  } catch (e) {
    return { ok: false, error: 'SQL: ' + String((e as Error).message || e).slice(0, 90) };
  } finally {
    clearTimeout(t);
  }
}

// pyetjet që plani lokal i assistant-sql i përgjigje pa model
const LOCAL_Q: { re: RegExp; q: string }[] = [
  { re: /\b(tvsh|moms)\b.*\b(muj|jaris|vitr|tre|gjasht|kil|shtator|tet|rregull)/i, q: 'TVSH mujore' },
  { re: /\b(tvsh|d[eë]rgim|byr|radh|e pambajtur|e pafiskaliz)/i, q: 'TVSH mujore' },
  { re: /\b(stok|gjendje|magazin|artikull)/i, q: 'gjendja e stokut' },
  { re: /\b(fitim|marz|aktivitet|mujore|performanc)/i, q: 'fitimi sipas aktiviteteve' },
  { re: /\b(porosi|munges|mungon|ul[eë]t)/i, q: 'porositë dhe mungesat' },
  { re: /\b(anomali|cmim|konflikt)/i, q: 'anomali cmimesh' },
  { re: /\b(fatura\s+e\s+pashlyer|mbetur|pages\s+mang)/i, q: 'faturat e papaguara' },
  { re: /\b(puna|punonj[eë]s|urdh[eë]res|prodh)/i, q: 'porositë dhe mungesat' },
  { re: /\b(fushat[eë]|marketing|kanal|leads|spend)/i, q: 'fushatat' },
];
function localQuestion(t: string): string {
  for (const it of LOCAL_Q) if (it.re.test(t)) return it.q;
  return '';
}

async function localAnswer(url: string, key: string, q: string, companyId: string): Promise<Json> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), SQL_TIMEOUT_MS);
  try {
    const r = await fetch(url + '/functions/v1/assistant-sql', {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: key, authorization: 'Bearer ' + key },
      body: JSON.stringify({ question: q, company_id: companyId || undefined }),
      signal: ctrl.signal,
    });
    const o = (await r.json().catch(() => ({}))) as Json;
    if (!r.ok) return { error: String(o.error || r.status) };
    const rows = Array.isArray(o.rows) ? (o.rows as Json[]) : [];
    return { say: o.answer ? String(o.answer) : '', rows, count: num(o.count), via: s(o, 'via', 'lokal'), note: s(o, 'note', '') };
  } catch (e) {
    return { error: 'assistant-sql: ' + String((e as Error).message || e).slice(0, 90) };
  } finally {
    clearTimeout(t);
  }
}

/** rrëfimi i rreshtave, që TTS t'i lexojë numrat si shqip */
const KEY_SQ: Record<string, string> = {
  per_tatim: 'për tatim', vat_out: 'TVSH dalëse', vat_in: 'TVSH hyrëse', n_sales: 'fatura shitjeje',
  n_purchases: 'fatura blerjeje', n_without_fic: 'pa FIC', rezultati: 'rezultati', sales: 'shitje',
  expenses: 'shpenzime', purchases: 'blerje', vlera: 'vlera', sasia: 'sasia', qty: 'sasia',
  price: 'çmim', unit_price: 'çmim', qmim: 'çmim', total: 'totali', line_total: 'totali i rreshtit',
  spend: 'shpenzim', leads: 'udhërrëfyes', budget: 'buxhet', sales_value: 'shitje', month: 'muaji',
  move: 'lëvizja', kind: 'lloji', channel: 'kanali', name: 'emri', article_name: 'artikulli',
  activity_name: 'aktiviteti', partner_name: 'palë', counterparty_name: 'palë', status: 'gjendja',
  count: 'numër', n: 'numër', diff: 'diferencë', vat: 'TVSH',
};
const LABEL_RE = /muaj|month|aktivitet|activity|emra?|name|pal[aë]|partner|artikull|article|kanal|channel|kompani|company|dokument|inv_num|nr/i;
const VAL_RE = /vler|total|fitim|rezultat|tvsh|tatim|sasi|qty|qmim|price|spend|shitje|sales|pagesa|expense|budget|leads|count|diff|n_|^n$/i;
/** rrëfim për TTS: emërtojmë fushat me shqipen e tyre, pa e lënë përgjigjen në „Rreshta: N” */
function narrate(rows: Json[]): string {
  if (!rows.length) return '';
  const first = rows[0];
  const ks = Object.keys(first);
  // emri i entitetit (artikull/aktivitet/palë) vlen më shumë se data për vesh:
  // «Transport mallrash → shitje 318 891» udhëxon, «2026-11-01 → …» jo
  const label = ks.find((k) => /aktivitet|activity|artikull|article|pal[aë]|partner|kompani|company|kanal|channel|emra?|name|nr$|inv_num/i.test(k))
    || ks.find((k) => LABEL_RE.test(k));
  const numv = ks.filter((k) => k !== label && typeof first[k] === 'number');
  const vals = (numv.length ? numv : ks.filter((k) => k !== label && first[k] !== null && first[k] !== undefined))
    .filter((k) => !label || k !== label)
    .slice(0, 3);
  const said = (x: Json, k: string): string => {
    const v = x[k];
    const nm = KEY_SQ[k] || k.replace(/_/g, ' ');
    if (typeof v === 'number') return nm + ' ' + fmt(v);
    if (v === null || v === undefined) return '';
    if (typeof v === 'boolean') return nm + ' ' + (v ? 'po' : 'jo');
    return nm + ' ' + String(v);
  };
  if (label || vals.length) {
    const max = rows.length === 1 ? 1 : 2;
    const lines = rows.slice(0, max).map((x) => {
      const parts = vals.map((k) => said(x, k)).filter(Boolean);
      const head = label ? String(x[label]) : '';
      return (head ? head + ' → ' : '') + parts.join(' · ');
    }).filter((t) => t.length > 3);
    if (lines.length) {
      const more = rows.length > max ? ' (të tjerët në ekran)' : '';
      return lines.join(' | ') + more;
    }
  }
  const key = VAL_RE.test(ks[0] || '') ? ks[0] : ks.find((k) => VAL_RE.test(k));
  if (key) return rows.slice(0, 3).map((x) => fmt(num(x[key]))).join(' · ') + ' (gjithsej ' + rows.length + ' rreshta)';
  return rows.length === 1 ? 'Një rresht: ' + ks.slice(0, 4).map((k) => String(first[k])).join(', ')
    : 'Rreshta: ' + rows.length + '.';
}

// ── modeli (vetëm kur operatori e ka konfiguruar) ───────────────────────────────
function llmCfg(): { url: string; key: string; model: string } | null {
  const key = env('LLM_API_KEY');
  const url = env('LLM_API_URL');
  if (!key || !url) return null;
  return { url, key, model: env('LLM_MODEL') || 'gpt-4o-mini' };
}

async function llmChat(sys: string, msgs: Json[], cfg: { url: string; key: string; model: string }, wantJson: boolean, maxTok: number): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), LLM_TIMEOUT_MS);
  try {
    const r = await fetch(cfg.url.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cfg.key },
      body: JSON.stringify({
        model: cfg.model,
        messages: [{ role: 'system', content: sys }, ...msgs],
        temperature: wantJson ? 0 : 0.3,
        max_tokens: maxTok,
        ...(wantJson ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: ctrl.signal,
    });
    const txt = await r.text();
    let o: Json = {};
    try {
      o = JSON.parse(txt) as Json;
    } catch {
      return 'ERR ' + r.status + ': ' + txt.slice(0, 140);
    }
    if (!r.ok) return 'ERR ' + r.status + ': ' + s(o, 'error', txt.slice(0, 140));
    const ch = (Array.isArray(o.choices) ? (o.choices as Json[])[0] : undefined) as Json | undefined;
    return String(((ch?.message as Json | undefined)?.content ?? ch?.text ?? '') as string);
  } catch (e) {
    return 'ERR ' + String((e as Error).message || e).slice(0, 90);
  } finally {
    clearTimeout(t);
  }
}

const SYS_TALK = (lang: string) =>
  'Ti je Nina, asistentja zanore e AutoPilot (ERP shqiptar: TVSH, stok, kasë, fushata, fiskalizim BYR). ' +
  'Përgjigju në ' + lang + '. 1 deri në 3 fjali, për gojë: pa lista, pa emra tabelash, numra të shkruar si 1 240 000 lekë. ' +
  'Mos shpik: nëse s\'ke numra, thuaj ç\'ke nevojë. Nuk jep këshillim juridik — përshkruaj hapin në sistem.';

const SYS_PLAN = (today: string) =>
  'Ti je planifikuesi i AutoPilot. Sot: ' + today + '. Ktheh VETM JSON: {"mode":"answer|sql|action","sql":"…","intent":"…","say":"…"}.\n' +
  'mode=sql — pyetje për shifra mbi këto tabela Postgres (RLS i kufizon automatikisht në kompanitë e përdoruesit): ' +
  'documents(id,company_id,counterparty_id,inv_num,issue_date date,total_wo_vat,vat,total,currency_code,status posted|review|rejected,fiscal_state none|queued|sent|done|error,is_paid bool,pay_deadline date,confidence numeric,fic,iic,created_by uuid,created_at timestamptz), ' +
  'counterparties(id,name,nipt), articles(id,code,name,unit,price_wo_vat,price_vat), ' +
  'stock_movements(id,company_id,article_id,qty numeric me shenjë,day date,kind sale|receipt|adjust|transfer), ' +
  'cash_days(company_id,day,opening,deposited,withdrawn,expected,declared,diff,state open|closed), ' +
  'campaigns(id,name,channel,start_date,end_date,budget,spend,leads,sales_value,status), audit_log(actor,company_id,action,payload jsonb,at). ' +
  'TVSH mujore: group by date_trunc(\'month\', issue_date) shuma total_wo_vat e vat. Gjendja e stokut: join articles me sum(qty) nga stock_movements.\n' +
  'mode=action — ndryshim i të dhënave; intents të lejuara: cash.open, cash.close, stock.adjust, doc.pay, fisk.resend, invite.new, org.create. say = një fjali + ç\'duhet.\n' +
  'mode=answer — ndihmë navigationi ose pyetje rreth sistemit.';

// ── router ──────────────────────────────────────────────────────────────────────
async function handle(req: Request): Promise<Response> {
  const H: Record<string, string> = { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8' };
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: { ...H, 'access-control-allow-headers': 'authorization,apikey,content-type,x-nina-exec', 'access-control-allow-methods': 'POST,OPTIONS', 'access-control-max-age': '600' },
    });
  }
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'vetëm POST' }), { status: 405, headers: H });

  const url = env('SUPABASE_URL');
  const anon = env('SUPABASE_ANON_KEY');
  if (!url) return new Response(JSON.stringify({ error: 'SUPABASE_URL mungon' }), { status: 500, headers: H });

  let p: Json = {};
  try {
    p = (await req.json()) as Json;
  } catch {
    return new Response(JSON.stringify({ error: 'trupi s\'është JSON' }), { status: 400, headers: H });
  }

  const raw = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  let uid = '';
  try {
    uid = await userFromJwt(raw, url, anon);
  } catch (e) {
    return new Response(JSON.stringify({ error: String((e as Error).message || e) }), { status: 401, headers: H });
  }
  const key = raw || anon; // leximi nën RLS-në e përdoruesit

  const lang = s(p, 'lang', 'sq');
  const msgs = arr(p, 'messages').slice(-MAX_MSGS);
  let last = '';
  for (let i = msgs.length - 1; i >= 0; i--) {
    if (msgs[i].role === 'user') {
      last = s(msgs[i], 'content', '');
      break;
    }
  }
  last = repairTranscript(last || s(p, 'text', '')).slice(0, 900);
  const chars = msgs.reduce((a, m) => a + s(m, 'content', '').length, 0);
  if (!last) return new Response(JSON.stringify({ error: 'pyetja bosh' }), { status: 400, headers: H });
  if (chars > MAX_CHARS) {
    return new Response(JSON.stringify({ error: 'biseda kalon ' + MAX_CHARS + ' karkë — mbyll dhe hap sesion tjetër' }), { status: 413, headers: H });
  }

  const companyId = s(p, 'company_id', '');
  const wantExec = (req.headers.get('x-nina-exec') || '') === '1';
  const cfg = llmCfg();
  const today = new Date().toISOString().slice(0, 10);
  const intent = detectIntent(last);

  let say = '';
  let sql = '';
  let data: Json | null = null;
  let local: Json | null = null;
  let action: Json | null = null;
  let via = 'lokal';

  // 1) kur ka model: plan i parë (mode/intent/sql/say)
  if (cfg) {
    const js = await llmChat(SYS_PLAN(today), [{ role: 'user', content: JSON.stringify({ q: last, company_id: companyId }) }], cfg, true, 420);
    if (!js.startsWith('ERR')) {
      try {
        const o = JSON.parse(js.replace(/^[\s\S]*?(\{[\s\S]*\})[\s\S]*$/, '$1')) as Json;
        const md = s(o, 'mode', 'answer');
        say = s(o, 'say', '');
        sql = md === 'sql' ? s(o, 'sql', '') : '';
        const it = s(o, 'intent', '') || (intent ? intent.id : '');
        if (md === 'action' || (intent && it && !say)) {
          const known = INTENTS.find((x) => x.id === it);
          action = { intent: it || 'i panjohur', needs: known ? known.needs : 'parametra', route: known ? known.route : '', auto: false };
          if (!say && known) say = known.help;
        }
        via = 'model';
      } catch {
        via = 'model:i pa plan';
      }
    } else {
      via = 'model:' + js.slice(0, 60);
    }
  }

  // 2) katalogu i ndihmës (edhe pa model) → udhëzim, jo veprim
  if (!say && intent && intent.help) {
    say = intent.help;
    action = { intent: intent.id, needs: intent.needs, route: intent.route, auto: false };
    via = 'katalog';
  }

  // 3) pa model: pyetjet që plani lokal i assistant-sql i mbulon
  if (!say && !cfg) {
    const q = localQuestion(last);
    if (q) {
      local = await localAnswer(url, key, q, companyId);
      const told = local && Array.isArray(local.rows) ? narrate(local.rows as Json[]) : '';
      if (local && typeof local.say === 'string' && local.say) {
        say = local.say;
        via = 'lokal:' + q;
      } else if (told) {
        // pa model gjuhe: `assistant-sql` kthen rreshtat por jo fjalinë — rrëfimin e bëjmë këtu
        const n = num(local && local.count);
        say = told + (n > 3 ? ' — gjithsej ' + n + ' rreshta.' : '');
        via = 'lokal+rrëfim:' + q;
      } else if (local && local.error) {
        say = 'Nuk arrita te baza: ' + String(local.error).slice(0, 90);
        via = 'lokal:gabim';
      } else {
        say = 'Kjo pyetje s\'mbulohet pa një model gjuhe. Provo: TVSH mujore, gjendja e stokut, fitimi sipas aktiviteteve, fushatat, anomali cmimesh.';
        via = 'lokal:pa plan';
      }
      // Propozim, jo urdhër (si te Diella): kur pyetja u përgjigj me të dhëna, dera i
      // përmet klientit të ofrojë pamjen përkatëse — lëvizja bëhet vetëm me «shko» me zë.
      if (!action && say && intent && intent.route && via !== 'lokal:pa plan' && via !== 'lokal:gabim') {
        action = { intent: intent.id, needs: '—', route: intent.route, auto: false };
      }
    }
  }

  // 4) SQL i gjeneruar nga modeli → assistant-sql (nën RLS) → rrëfim
  if (cfg && sql && /^\s*(with|select)\b/i.test(sql)) {
    const r = await runSql(url, key, sql, companyId);
    data = r;
    via = 'model+sql';
    if (r.ok) {
      const rows = (r.rows as Json[]) || [];
      const told = narrate(rows);
      const fr = await llmChat(SYS_TALK(lang), [{ role: 'user', content: 'Pyetja: ' + last + '\nPërgjigja e bazës: ' + (told || 'asnjë rresht') }], cfg, false, 200);
      say = !fr.startsWith('ERR') && fr.trim() ? fr.trim() : told || 'Baza s\'ktheu rreshta.';
    } else {
      say = 'Pyetja s\'u krye: ' + String(r.error).slice(0, 140);
    }
  }

  if (!say) {
    say = cfg
      ? 'S\'u gjegj dot — ma përsërit shkurt.'
      : 'Kjo pyetje s\'mbulohet pa një model gjuhe. Provo: TVSH mujore, gjendja e stokut, fitimi sipas aktiviteteve, fushatat.';
    via = via === 'lokal' ? 'lokal:pa përgjigje' : via;
  }
  say = String(say).replace(/\s+/g, ' ').trim().slice(0, 900);

  // kur klienti e kërkon dhe veprimi ka parametra të mjaftueshëm: udhëzimi përcillet,
  // por ekzekutimi bëhet nga faqja (me audit) — ky funksion s'shkruan.
  if (action && wantExec) action = { ...action, armed: true };

  return new Response(
    JSON.stringify({
      ok: true,
      say,
      lang,
      uid: uid ? uid.slice(0, 8) + '…' : null,
      intent: action ? (action as Json).intent : null,
      action,
      meta: {
        via,
        model: cfg ? cfg.model : null,
        fallback: cfg ? null : 'LLM_API_KEY/LLM_API_URL s\'janë të konfiguruar → përgjigjet nga plani lokal (kufizimi i matur në 59d)',
        rows: data && data.ok ? (data.rows as Json[]).length : local && typeof local.count === 'number' ? local.count : 0,
        chars,
        turns: msgs.length,
        today,
      },
    }),
    { headers: H },
  );
}

Deno.serve(handle);
