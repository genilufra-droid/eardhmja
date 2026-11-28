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

// ── katalogu i veprimeve/ndihmës (funksionon pa model) ──────────────────────────
type Intent = { id: string; say: RegExp; needs: string; route: string; help: string };
const INTENTS: Intent[] = [
  {
    id: 'invite.new',
    say: /\b(fte[js]?[a-e]?|kod\s+ftese|an[eë]tar|[eë]shto|shto)\b.*\b(punonj|perdorues|kolleg|an[eë]tar|fte)/i,
    needs: 'rolli',
    route: 'org',
    help: 'Te llogaria e kompanisë → «Anëtarët» → «Ftesë e re»: zgjidh rolin dhe kopjo kodin. Punonjësi e hedh kodin te dera, në «Bashkohu me ftesë» — pa email, pa minuta.',
  },
  {
    id: 'org.create',
    say: /\b(krijo|regjistro|hap)\b.*\b(kompani|organizat|biznes)/i,
    needs: 'emër + NIPT',
    route: 'org',
    help: 'Te dera e hyrjes ka «Regjistro kompani të re»: emri, NIPT (L12345678R ose 8 shifra) dhe aktiviteti. Ti del pronar; të dhënat e tua nuk shihen nga kompanitë e tjera.',
  },
  {
    id: 'cash.open',
    say: /\b(hap|hapje)\b.*\b(ark|dit)/i,
    needs: 'data + para në nisje',
    route: 'cash',
    help: 'Te Kasa: zgjidh ditën, shkruaj paratë në arkë në hapje dhe shtyp «Hap arkën». Xehën e mbledh vetë nga arkë-biletat e asaj dite.',
  },
  {
    id: 'cash.close',
    say: /\b(mbyll|mbyllje)\b.*\b(ark|dit)/i,
    needs: 'numërimi i mbrëmjes',
    route: 'cash',
    help: 'Te Kasa → «Mbyll ditën»: shkruaj sa numërove. Nëse ka diferencë, kërkohet arsye para mbylljes — shkarkimi shkon në audit.',
  },
  {
    id: 'fisk.resend',
    say: /\b(rigjell|rid[eë]rgo|d[eë]rgo|rip[eë]s)\b.*\b(fiskal|byr|radh)/i,
    needs: 'dokumenti',
    route: 'docs',
    help: 'Te fatura → «Ridërgo tek BYR». Shkon në radhën e sync-cis; gjendja dhe gabimi shfaqen te zinxhiri i auditi.',
  },
  {
    id: 'stock.adjust',
    say: /\b(rregullo|korrigjo|shto|hiq)\b.*\b(stok|magazin|sasi)/i,
    needs: 'artikulli + sasia reale',
    route: 'stock',
    help: 'Te Stoku → «Rregullim»: artikulli, sasia reale dhe arsyeja. Lëvizja shënohet me burim manual dhe u shfaq të gjithëve brenda sekondës.',
  },
  {
    id: 'doc.pay',
    say: /\b(sh[eë]no|regjistro|konfirmo)\b.*\b(pages|paguar|pagim)/i,
    needs: 'fatura',
    route: 'docs',
    help: 'Te Faturat zgjidh dokumentin → «Shëno e paguar». Afati dhe statusi rifreskojnë raportin e mbshtetjeve.',
  },
  {
    id: 'report.vat',
    say: /\b(tvsh|moms|tatim\s+mbi\s+vler)/i,
    needs: '—',
    route: 'report',
    help: '',
  },
  {
    id: 'report.margin',
    say: /\b(fitim|marz|performanc|aktivitet)/i,
    needs: '—',
    route: 'report',
    help: '',
  },
  {
    id: 'report.stock',
    say: /\b(stok|gjendje\s+(?:(magazin|artikull))|sasi\s+mungon)/i,
    needs: '—',
    route: 'stock',
    help: '',
  },
  {
    id: 'report.debt',
    say: /\b(mbetje|hulur|mang[së]ta|detyrim|kujdes)/i,
    needs: '—',
    route: 'report',
    help: '',
  },
];
function detectIntent(t: string): Intent | null {
  for (const it of INTENTS) if (it.say.test(t)) return it;
  return null;
}

// ── JWT → user id (si te assistant-sql, raundi 59c: GoTrue kthen {id,…}) ─────────
async function userFromJwt(raw: string, url: string, anon: string): Promise<string> {
  if (!raw || !url) return '';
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
function narrate(rows: Json[]): string {
  if (!rows.length) return '';
  const first = rows[0];
  const ks = Object.keys(first);
  const label = ks.find((k) => /muaj|aktivitet|emra?|pal[aë]|artikull|kanal/i.test(k));
  const val = ks.find((k) => /vler|total|fitim|tvsh|sasi|qty|qmim|spend|shitje/i.test(k));
  if (label && val) {
    const head = rows.slice(0, 3).map((x) => String(x[label]) + ' → ' + fmt(num(x[val]))).join('; ');
    return head + (rows.length > 3 ? ' (më shumë në ekran)' : '');
  }
  const nums = ks.filter((k) => typeof first[k] === 'number');
  const key = nums[0] || ks[ks.length - 1];
  if (key && /vler|total|fitim|tvsh|sasi|qty|spend/i.test(key)) {
    return rows.slice(0, 3).map((x) => fmt(num(x[key]))).join(' · ') + ' ( gjithsej ' + rows.length + ' rreshta)';
  }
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
      if (local && typeof local.say === 'string' && local.say) {
        say = local.say;
        via = 'lokal:' + q;
      } else {
        say = 'Kjo pyetje s\'mbulohet pa një model gjuhe. Provo: TVSH mujore, gjendja e stokut, fitimi sipas aktiviteteve, fushatat, anomali cmimesh.';
        via = 'lokal:pa plan';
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
        fallback: cfg ? null : 'LLM_API_KEY/LlmM_API_URL s\'janë të konfiguruar → përgjigjet nga plani lokal (kufizimi i matur në 59d)',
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
