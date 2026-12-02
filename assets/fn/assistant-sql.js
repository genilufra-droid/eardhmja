// ⚠ FILE I GJENERUAR · mos e edito. Burimi: supabase/functions/assistant-sql/index.ts + _shared/*.ts
//   riprodho: python3 .build/bundle-fn.py && python3 .build/bundle-fn.py --emit
// ⚠ FILE I GJENERUAR — mos e edito: burimi është supabase/functions/{slug}/index.ts
//   + supabase/functions/_shared/*.ts   ·   riprodho: python3 .build/bundle-fn.py
function env() {
    const get = (k, required = true) => {
        const v = Deno.env.get(k) ?? '';
        if (required && !v)
            throw new Error(`Mungon sekreti ${k}`);
        return v;
    };
    return {
        EASYPOS_BASE: get('EASYPOS_BASE', false).replace(/\/+$/, ''),
        EASYPOS_TOKENS: Deno.env.get('EASYPOS_TOKENS') ?? '',
        SUPABASE_URL: get('SUPABASE_URL').replace(/\/+$/, ''),
        SUPABASE_SERVICE_ROLE_KEY: get('SUPABASE_SERVICE_ROLE_KEY'),
        SUPABASE_ANON_KEY: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        LLM_API_URL: Deno.env.get('LLM_API_URL') ?? '',
        LLM_API_KEY: Deno.env.get('LLM_API_KEY') ?? '',
        LLM_MODEL: Deno.env.get('LLM_MODEL') ?? '',
        CIS_PAGE_SIZE: Deno.env.get('CIS_PAGE_SIZE') ?? '200',
        CRON_SECRET: Deno.env.get('CRON_SECRET') ?? '',
        OCR_MIN_CONFIDENCE: Deno.env.get('OCR_MIN_CONFIDENCE') ?? '0.97',
        OCR_MAX_PAGES: Deno.env.get('OCR_MAX_PAGES') ?? '3',
    };
}
/** Tokeni sipas kompanisë: "nipt:token" ose "companyId:token", ndarë me presje. */
function tokenFor(tokensRaw, key, fallback = '') {
    for (const part of tokensRaw.split(/[,\n]/)) {
        const [k, v] = part.split('=');
        if (k && v && k.trim().toLowerCase() === key.trim().toLowerCase())
            return v.trim();
    }
    return fallback;
}
function json(body, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        // `corsHeaders()` KETU, jo vetëm te OPTIONS: pa to, ç'do 400/401/502/503 lexohet nga
        // shfletuesi si «Failed to fetch» (net::ERR_FAILED) — faqja s'e sheh arsyen, dhe
        // Nina hesht pa shpjegim. E matur 2026-11-26 me 429-ën e kuotës së Googles.
        headers: { ...corsHeaders(), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
}
/** CORS i lehtë: funksionet thirren nga faqja (Vercel) dhe nga cron-i brenda baze. */
async function withCors(req, fn) {
    if (req.method === 'OPTIONS')
        return new Response('ok', { headers: corsHeaders() });
    const res = await fn(req);
    // Kokat CORS u shtohen Ç'DO përgjigjeje (edhe ato që ndërtohen me dorë, si audio/WAV),
    // pa i mbivendosur ato që funksioni vendosi vetë.
    const h = new Headers(res.headers);
    const cors = corsHeaders();
    for (const k of Object.keys(cors))
        if (!h.has(k))
            h.set(k, cors[k]);
    if (!h.has('access-control-expose-headers')) {
        h.set('access-control-expose-headers', 'content-type, x-nina-tts, x-nina-ms, sb-error-code');
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
function corsHeaders() {
    return {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-nina-exec',
        'access-control-allow-methods': 'POST, GET, OPTIONS',
    };
}
class Builder {
    url;
    verb;
    params = [];
    head = {};
    bodyJson = null;
    one = false;
    nullOne = false;
    constructor(url, auth, verb, json) {
        this.url = url;
        this.verb = verb;
        this.head = { ...auth };
        if (json != null) {
            this.bodyJson = json;
            this.head['content-type'] = 'application/json';
        }
    }
    /** `Prefer` shtesë (p.sh. `count=exact`, `return=representation`). */
    prefer(v) { this.head.prefer = join(this.head.prefer, v); return this; }
    /**
     * `.select(cols)` funksionon në dy anët e zinxhirit: para shkrimit përcakton
     * fushat e kthyera, pas `.insert()/.update()/.delete()` kërkon që PostgREST t'i
     * kthejë rreshtat (sjellja e supabase-js).
     */
    select(cols = '*') {
        this.params.push('select=' + enc(cols));
        this.head.accept = 'application/json';
        if (this.verb !== 'GET')
            this.head.prefer = join(this.head.prefer, 'return=representation');
        return this;
    }
    insert(rows) { this.verb = 'POST'; this.bodyJson = JSON.stringify(rows); return this; }
    upsert(rows, opts) {
        this.verb = 'POST';
        this.bodyJson = JSON.stringify(rows);
        this.head.prefer = join(this.head.prefer, 'resolution=merge-duplicates');
        if (opts && opts.onConflict)
            this.params.push('on_conflict=' + enc(opts.onConflict));
        return this;
    }
    update(patch) { this.verb = 'PATCH'; this.bodyJson = JSON.stringify(patch); return this; }
    delete() { this.verb = 'DELETE'; return this; }
    eq(k, v) { return this.f(k, 'eq', v); }
    neq(k, v) { return this.f(k, 'neq', v); }
    gt(k, v) { return this.f(k, 'gt', v); }
    gte(k, v) { return this.f(k, 'gte', v); }
    lt(k, v) { return this.f(k, 'lt', v); }
    lte(k, v) { return this.f(k, 'lte', v); }
    like(k, v) { return this.f(k, 'like', v); }
    ilike(k, v) { return this.f(k, 'ilike', v); }
    is(k, v) { return this.f(k, 'is', v); }
    in(k, vs) { return this.f(k, 'in', '(' + vs.join(',') + ')'); }
    not(k, op, v) { return this.f(k, 'not', op + '.' + String(v)); }
    /** Filter i përbërë PostgREST: `or("a.eq.1,b.eq.2")` (sipërfaqja e `TableQuery` në types.ts). */
    or(expr) { this.params.push('or=' + enc('(' + expr + ')')); return this; }
    and(expr) { this.params.push('and=' + enc('(' + expr + ')')); return this; }
    order(col, opts) {
        const dir = (opts && opts.ascending === false) ? 'desc' : 'asc';
        const nf = opts && opts.nullsFirst === undefined ? '' : (opts.nullsFirst ? '.nullsfirst' : '.nullslast');
        this.params.push('order=' + enc(col) + '.' + dir + nf);
        return this;
    }
    limit(n) { this.params.push('limit=' + n); return this; }
    range(from, to) { this.head.range = from + '-' + to; return this; }
    /** `single()`/`maybeSingle()` ngushtojnë rezultatin nga rreshta në një rresht. */
    single() { this.one = true; return this; }
    maybeSingle() { this.nullOne = true; return this; }
    f(k, op, v) {
        this.params.push(enc(k) + '=' + op + '.' + String(v));
        return this;
    }
    then(onf, rjf) {
        return this.run().then(onf, rjf);
    }
    async run() {
        const qs = this.params.length ? '?' + this.params.join('&') : '';
        const headers = { ...this.head };
        if (this.bodyJson != null)
            headers['content-type'] = 'application/json';
        if (this.one || this.nullOne)
            headers.accept = 'application/vnd.pgrst.object+json';
        let res;
        try {
            res = await fetch(this.url + qs, {
                method: this.verb, headers, body: this.bodyJson ?? undefined,
            });
        }
        catch (e) {
            return { data: null, error: { message: 'PostgREST: rrjeta: ' + String(e.message) }, count: null };
        }
        const text = await res.text();
        // `Prefer: count=exact` → PostgREST jep `content-range: 0-9/123`; numri i plotë aty.
        const cr = res.headers.get('content-range') || '';
        const count = cr.indexOf('/') >= 0 ? (Number(cr.split('/')[1]) || null) : null;
        if (!res.ok) {
            const j = safeJson(text);
            const msg = (j && j.message) || res.status + ' ' + res.statusText || text.slice(0, 160);
            return { data: null, error: { message: String(msg), code: j?.code, details: j?.details ?? undefined, hint: j?.hint ?? undefined }, count };
        }
        if (!text)
            return { data: null, error: null, count };
        const parsed = safeJson(text);
        if (this.nullOne) {
            if (Array.isArray(parsed))
                return parsed.length ? { data: parsed[0], error: null, count } : { data: null, error: null, count };
            return { data: parsed, error: null, count };
        }
        if (this.one && !Array.isArray(parsed) && parsed && typeof parsed === 'object')
            return { data: parsed, error: null, count };
        return { data: parsed, error: null, count };
    }
}
function safeJson(s) {
    try {
        return JSON.parse(s);
    }
    catch {
        return s;
    }
}
function enc(s) { return encodeURIComponent(s); }
function join(cur, v) { return cur ? cur + ',' + v : v; }
/**
 * `storage.from(bucket)` — një operacion në radhë, si `StorageQuery`: `.upload()` mbetjet
 * të pazgjidhura deri te `await`, ndërsa `.download()`/`.remove()` premtohen menjëherë.
 */
class StorageBucket {
    base;
    bucket;
    hdr;
    pending = null;
    constructor(base, bucket, hdr) {
        this.base = base;
        this.bucket = bucket;
        this.hdr = hdr;
    }
    obj(path) {
        return this.base + '/storage/v1/object/' + encodeURIComponent(this.bucket) + '/' + path.split('/').map(enc).join('/');
    }
    upload(path, body, opts) {
        this.pending = async () => {
            const headers = { ...this.hdr(), 'content-type': (opts && opts.contentType) || 'application/octet-stream' };
            if (opts && opts.upsert)
                headers['x-upsert'] = 'true';
            try {
                const r = await fetch(this.obj(path), { method: 'POST', headers, body: body });
                const t = await r.text();
                if (!r.ok)
                    return { data: null, error: { message: 'storage ' + r.status + ': ' + t.slice(0, 160) } };
                const j = safeJson(t);
                return { data: { path: (j && j.Path) || path, id: j && j.Id ? String(j.Id) : undefined }, error: null };
            }
            catch (e) {
                return { data: null, error: { message: 'storage: rrjeta: ' + String(e.message) } };
            }
        };
        return this;
    }
    async download(path) {
        try {
            const r = await fetch(this.obj(path), { headers: this.hdr() });
            if (!r.ok)
                return { data: null, error: { message: 'storage ' + r.status + ': ' + (await r.text()).slice(0, 160) } };
            return { data: await r.blob(), error: null };
        }
        catch (e) {
            return { data: null, error: { message: 'storage: rrjeta: ' + String(e.message) } };
        }
    }
    async remove(paths) {
        try {
            const r = await fetch(this.obj(''), {
                method: 'DELETE', headers: { ...this.hdr(), 'content-type': 'application/json' },
                body: JSON.stringify({ paths }),
            });
            const t = await r.text();
            if (!r.ok)
                return { data: null, error: { message: 'storage ' + r.status + ': ' + t.slice(0, 160) } };
            return { data: safeJson(t), error: null };
        }
        catch (e) {
            return { data: null, error: { message: 'storage: rrjeta: ' + String(e.message) } };
        }
    }
    then(onf, rjf) {
        const run = this.pending || (async () => ({ data: null, error: { message: 'storage: pa operacion (upload para await)' } }));
        this.pending = null;
        return run().then(onf, rjf);
    }
}
/** Krijon një klient për `url` me `key` (anon për RLS të përdoruesit, service_role për admin). */
function createRestClient(url, key, extraHeaders) {
    const base = url.replace(/\/+$/, '');
    const auth = { apikey: key, authorization: 'Bearer ' + key, ...(extraHeaders || {}) };
    const hdr = () => ({ apikey: key, authorization: (extraHeaders && extraHeaders.authorization) || 'Bearer ' + key });
    return {
        from(table) {
            return new Builder(base + '/rest/v1/' + encodeURIComponent(table), auth, 'GET');
        },
        rpc(fn, params) {
            return new Builder(base + '/rest/v1/rpc/' + encodeURIComponent(fn), auth, 'POST', JSON.stringify(params || {})).prefer('return=representation');
        },
        storage: { from(bucket) { return new StorageBucket(base, bucket, hdr); } },
        auth: {
            async getUser(jwt) {
                try {
                    const r = await fetch(base + '/auth/v1/user', {
                        headers: { apikey: key, authorization: 'Bearer ' + (jwt || key) },
                    });
                    const j = safeJson(await r.text());
                    const user = j && j.data && j.data.user ? j.data.user : null;
                    if (!r.ok || !user)
                        return { data: { user: null }, error: { message: "auth " + r.status + ": përdorues s'u gjet" } };
                    return { data: { user }, error: null };
                }
                catch (e) {
                    return { data: { user: null }, error: { message: 'auth: rrjeta: ' + String(e.message) } };
                }
            },
        },
    };
}
// ——— _shared/admin.ts ———
// Klienti administrativ i funksioneve + tokenët e kompanive.
//
// Shënim arkitekturor: këtu nuk përdoret `@supabase/supabase-js`. Edge runtime-i i
// Supabase-it i zgjidh importet `https://` gjatë kompilimit (pa rrjet) — ç'do funksion
// që importonte esm.sh dështonte me `BOOT_ERROR: Module not found` (e matur 2026-11-28:
// esm.sh · deno.land · jsdelivr · raw.githubusercontent · `jsr:` · `npm:` — të gjitha).
// `createRestClient` (rest.ts) jep të njëjtën sipërfaqe mbi PostgREST/GoTrue me `fetch`,
// prandaj trupi i funksionit del vetë-përmbajtës.
function adminClient() {
    const e = env();
    return createRestClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY);
}
/**
 * Tokeni i easyPos Cloud për një kompani. Rendi i kërkimit — kolona e vetme që
 * ekziston në `companies` është `easypos_token_ref`, që ruan EMRIN e sekretit,
 * kurrë vetë tokenin (asnjë sekret nuk shkruhet në bazë):
 *   1) EASYPOS_TOKENS me çelës = companies.nipt
 *   2) EASYPOS_TOKENS me çelës = companies.id
 *   3) EASYPOS_TOKENS me çelës = companies.easypos_token_ref
 */
function easyPosFor(c) {
    const e = env();
    const raw = e.EASYPOS_TOKENS ?? '';
    const token = tokenFor(raw, String(c.nipt ?? ''), tokenFor(raw, c.id, tokenFor(raw, String(c.easypos_token_ref ?? ''), '')));
    return { base: (e.EASYPOS_BASE || '').replace(/\/+$/, ''), token };
}
/**
 * Klient i kufizuar nga JWT i përdoruesit (anon key + Bearer e përdoruesit).
 * Pse: RLS + `security invoker` vlejnë VETËM këtu. Çdo lexim i të dhënave të
 * ndjeshme (p.sh. raporte të bëra me `public.ai_query`) duhet të bëhet me këtë
 * klient, jo me adminClient() — përndryshe shërbyesi bëhet "umbrella" mbi RLS.
 */
function userClient(jwt) {
    const e = env();
    const key = e.SUPABASE_ANON_KEY || e.SUPABASE_SERVICE_ROLE_KEY;
    // `apikey` = kyçi publik; `authorization` = JWT i përdoruesit. GoTrue refuzon
    // `apikey: <jwt>` („Invalid API key"), ndërsa PostgREST kërkon që të dyta të jenë
    // të ndara — prandaj headerët konstruktohen një nga një, jo me fallback.
    return {
        ...createRestClient(e.SUPABASE_URL, key, { authorization: 'Bearer ' + jwt }),
        auth: {
            getUser: (token) => fetch(e.SUPABASE_URL.replace(/\/+$/, '') + '/auth/v1/user', {
                headers: { apikey: key, authorization: 'Bearer ' + (token || jwt) },
            }).then(async (r) => {
                const t = await r.text();
                // `GET /auth/v1/user` kthen vetë objektin e përdoruesit (PA mbështjellësin
                // `data.user` që përdor supabase-js) — prandaj formati provohas të dyja.
                let u = null;
                try {
                    const j = JSON.parse(t);
                    u = (j && j.data?.user) || (j && j.user) ||
                        (j && typeof j.id === 'string' ? j : null);
                }
                catch {
                    u = null;
                }
                return r.ok && u && u.id
                    ? { data: { user: u }, error: null }
                    : { data: { user: null }, error: { message: 'auth ' + r.status + ": përdorues s'u gjet" } };
            }),
        },
    };
}
const WRITE_OK = new Set(['owner', 'manager', 'accountant', 'warehouse', 'marketing']);
async function authorize(req) {
    const raw = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!raw)
        throw new AuthError(401, 'Mungon Bearer (jwt i përdoruesit ose svc key)');
    const e = env();
    if (e.CRON_SECRET && raw === e.CRON_SECRET) {
        return { userId: null, isService: true, roles: {} };
    }
    // Identiteti dhe anësia lexohen ME JWT-në e vetë përdoruesit (anon key + Bearer),
    // jo me service key: `auth/v1/user` pranon ç'do key të vlefshme + tokenin e
    // përdoruesit, ndërsa `memberships` ka politikë RLS ku rreshti vetë e lejon
    // leximin e anësisë së tij. Kjo i bën funksionet të punojnë pa pasur nevojë
    // për një sekret shërbyesi (që në këtë projekt s'ka vend ku të fihet).
    const jwt = /^(?:[A-Za-z0-9_-]+\.){2}[A-Za-z0-9_-]+$/.test(raw) ? raw : '';
    const sb = jwt ? userClient(jwt) : adminClient();
    const { data, error } = await sb.auth.getUser(jwt || raw);
    if (error || !data?.user)
        throw new AuthError(401, 'JWT i pavlefshëm' + (error ? `: ${error.message}` : ''));
    const userId = data.user.id;
    const { data: rows, error: e2 } = await sb.from('memberships').select('company_id, role').eq('user_id', userId);
    if (e2)
        throw new AuthError(500, `memberships: ${e2.message}`);
    const roles = {};
    for (const r of rows || [])
        roles[String(r.company_id)] = String(r.role);
    if (!Object.keys(roles).length)
        throw new AuthError(403, 'Përdorues pa anëtesi kompanie (memberships bosh)');
    return { userId, isService: false, roles };
}
class AuthError extends Error {
    status;
    constructor(status, msg) {
        super(msg);
        this.status = status;
    }
}
function canRead(c, companyId) {
    return c.isService || c.roles[companyId] !== undefined;
}
/** Shkrimi kërkon rol të shkrimit NË ATO kompani që preken (RLS e ndalon sërish). */
function canWrite(c, companyIds) {
    if (c.isService)
        return true;
    return companyIds.length > 0 && companyIds.every((id) => WRITE_OK.has(c.roles[id] ?? ''));
}
/** Kompanitë që thirrësi i sheh (kur `company_id` mungon). */
function visibleCompanies(c) {
    return c.isService ? null : Object.keys(c.roles);
}
// ——— assistant-sql/index.ts ———
/**
 * assistant-sql — Pyetje në shqip → SELECT mbi pamjet → rreshta + SQL i shfaqur.
 *
 * Mbrojtjet (të dyja të domosdoshme):
 *   · Ekzekutimi bëhet me `public.ai_query()` (SECURITY INVOKER) dhe me KLIENTIN E
 *     PËRDORUESIT (anon key + JWT-i i thirrësit) — RLS e pamjeve zbatohet si në UI,
 *     prandaj asistenti nuk ka kurrë më shumë të drejta se njeriu që pyet.
 *   · SQL filtreshe KËTU para thirrjes: një pohim, pa pikëprerje, pa fjalë shkrimi,
 *     vetëm mbi relacionet e listës së bardhë.
 *
 * Pa LLM_* sekretet funksioni përdor PLANET LOKALE (7 pyetjet më të shpeshta) — kështu
 * integrimi testohet offline dhe sillet njëlloj si prototipi.
 *
 *   POST /functions/v1/assistant-sql  { "question": "kush ka vonesa pagese", "company_id": "…"? }
 *   Authorization: Bearer <jwt përdoruesit>
 */
const ALLOWED = [
    'v_activity_pnl_monthly', 'v_open_exceptions', 'v_vat_month', 'v_supplier_aging',
    'v_price_anomalies', 'v_rpt_items', 'v_rpt_stock', 'v_stock_legacy_orphans',
    'documents', 'document_items', 'counterparties', 'cash_days', 'articles', 'stock_movements',
    'stock_batches', 'goods_receipts', 'goods_receipt_lines', 'production_orders',
    'production_inputs', 'campaigns', 'companies', 'activities', 'warehouses',
    'audit_log', 'memberships', 'user_profiles', 'wa_messages', 'export_log',
    'extraction_runs', 'sync_runs',
];
const FORBIDDEN = /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|do|set|reset|vacuum|refresh|comment|pg_read_file|pg_ls_dir|pg_sleep|setseed|dblink|lo_import|lo_get|current_setting)\b/i;
function scope(companyId, alias = '') {
    return companyId ? ` and ${alias}company_id = '${companyId}'::uuid` : '';
}
/* ── kuptim i shqipes pa model gjuhe: normalizim + rrënjë + muaj + top-N ─────────
   Shqipja fleksionon: «fatura/faturat/faturave/faturë», «arkën/arka/arkat»,
   «prodhim/prodhimi/prodhimit». Përputhja fjalë-për-fjalë dështonte te forma e
   gjashtë, prandaj këtu krahasohen RRËNJËT e normalizuara (pa diakritikë — ashtu
   si i kthen njohja e zërit në shfletues). */
const SQ_SUFFIX = ['uara', 'uesha', 'et', 'at', 'ave', 'ëve', 'as', 'ua', 'un', 'um', 'on', 'os',
    'ja', 'je', 'ri', 'ra', 're', 'me', 'te', 'ne', 'ni', 't', 's', 'a', 'e', 'i', 'o', 'u', 'ë'];
function normSq(t) {
    return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function stemWord(w) {
    let x = w;
    if (x.length > 5) {
        for (const s of SQ_SUFFIX) {
            if (x.length - s.length >= 4 && x.endsWith(s)) {
                x = x.slice(0, -s.length);
                break;
            }
        }
    }
    return x;
}
function stems(t) {
    return normSq(t).split(' ').filter(Boolean).map(stemWord);
}
const SQ_MONTHS = [
    ['janar', '01'], ['shkurt', '02'], ['mars', '03'], ['prill', '04'], ['maj', '05'], ['qershor', '06'],
    ['korrik', '07'], ['gusht', '08'], ['shtator', '09'], ['tetor', '10'], ['nendor', '11'], ['dhjetor', '12'],
];
/* Ora e Tiranës: runtime-i është UTC — në dy orët e para të muajit «këtë muaj»
   do të thoshte ende muaji i kaluar. Një rresht, përgjithmonë. */
function tiraneNow() {
    try {
        return new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Tirane' }).format(new Date()) + 'T12:00:00Z');
    }
    catch (e) {
        return new Date(Date.now() + 60 * 60 * 1000);
    }
}
/* Aktivitetet që klienti i thotë me emër — LISTË E MBYLLUR; fraza SQL ndërtohet
   vetëm nga këto fjalë, prandaj s'ka tekstin e lirë të hyjë në LIKE. */
const ACT_SQ = ['karburant', 'energj', 'qira', 'rrog', 'telefon', 'uj', 'marketing', 'transport', 'sigurim', 'mirmbajtje'];
function actOf(t) {
    const n = normSq(t);
    for (const a of ACT_SQ)
        if (n.includes(a))
            return a;
    return null;
}
/** «tvsh qershor», «faturat muajin e kaluar», «xeha 05/2026» → { ym, next, label } */
function monthOf(t, anchor) {
    const n = normSq(t);
    if (!n)
        return null;
    const now = /^20\d\d-\d\d-\d\d$/.test(String(anchor || ''))
        ? new Date(String(anchor) + 'T12:00:00Z') : tiraneNow();
    const pad = (v) => String(v).padStart(2, '0');
    let y = (n.match(/\b(20\d\d)\b/) || [])[1] || String(now.getFullYear());
    let m = '';
    for (const [name, num] of SQ_MONTHS)
        if (n.includes(name)) {
            m = num;
            break;
        }
    if (!m) {
        const d = n.match(/\b(1[0-2]|0?[1-9])\s*\/\s*(20\d\d)\b/);
        if (d) {
            m = pad(+d[1]);
            y = d[2];
        }
    }
    if (!m && /k(e|ë)te muaj|k(ty)?ij muaji|ky muaj|muajin keta/.test(n)) {
        m = pad(now.getMonth() + 1);
        y = String(now.getFullYear());
    }
    if (!m && /muaj(in)? e kaluar|muaj paraprak|muaji i kaluar|para muaji/.test(n)) {
        const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
        m = pad(d.getUTCMonth() + 1);
        y = String(d.getUTCFullYear());
    }
    if (!m)
        return null;
    const mi = +m, yi = +y;
    const ny = mi === 12 ? yi + 1 : yi, nm = mi === 12 ? 1 : mi + 1;
    return { ym: `${y}-${m}-01`, next: `${ny}-${pad(nm)}-01`, label: `${y}-${m}` };
}
/** Sa rreshta kërkon pyetja dhe në cilin rend (më të vegjlit / më të mëdhatë). */
function want(t) {
    const n = normSq(t);
    const num = (n.match(/\b(\d{1,3})\b/) || [])[1];
    let limit = num ? Math.min(Math.max(+num, 1), 200) : 40;
    if (/\b(top|majore|me (te )?mira|me (te )?medha|me shume)\b/.test(n) && !num)
        limit = 10;
    const low = /\b(me (te )?(ulet|vogla|keq)|mali|min(?:imum)?|me e vogel|me te vogla|munges|mungon|mbetur|pa pagese)\b/.test(n);
    return { limit, dir: low ? 'asc' : 'desc' };
}
function filt(m, col) {
    return m ? ` and ${col} >= '${m.ym}'::date and ${col} < '${m.next}'::date` : '';
}
/** Rreshtat e planet: NJË burim i vetëm — ushqen si planet lokale ashtu edhe
    `capabilities`, që klienti të mos mbajë listë tjetër aftësish (pa dy të vërteta). */
function planRows(m, L, D, companyId, act = null) {
    /* filtra aktiviteti si ndryshore, jo template i folur me backticks — testi i planeve
       i lethon template-t e thjeshta (nested `shkruan` do t'i çonte ndarjen). */
    const actF = act ? " and lower(activity_name) like '%" + act + "%'" : '';
    return [
        {
            k: ['vones', 'manges', 'detyrim', 'hulur', 'aging', 'mbshtetje', 'sa kemi hulur', 'kush nuk ka pagesuar'],
            sql: `select p.name as furnitor, a.oldest_due, a.days_overdue, a.open_amount
              from v_supplier_aging a join counterparties p on p.id = a.counterparty_id
             where 1 = 1${scope(companyId, 'a.')}
             order by a.days_overdue ${D}, a.open_amount desc limit ${L}`,
            why: 'Vonesat e pagesës sipas furnitorit',
        },
        {
            k: ['tvsh', 'vat', 'dft', 'deklarata', 'moms', 'tatim'],
            sql: `select month, vat_out, vat_in, round(coalesce(vat_out, 0) - coalesce(vat_in, 0), 0) as per_tatim,
                   n_sales, n_purchases, n_without_fic
              from v_vat_month where 1 = 1${scope(companyId)}${filt(m, 'month')}
             order by month desc limit ${L}`,
            why: 'TVSH mujore: dalëse minus hyrëse, dhe dokumentet pa FIC',
        },
        {
            k: ['fitim', 'humor', 'pnl', 'rezultat', 'aktivitet', 'performanc', 'marzh', 'sa kemi fituar'],
            sql: `select month, activity_name, sales, purchases, expenses,
                   round(sales - purchases - expenses, 0) as rezultati
              from v_activity_pnl_monthly where 1 = 1${scope(companyId)}${filt(m, 'month')}
             order by month desc, rezultati ${D} limit ${L}`,
            why: 'Fitimi sipas aktiviteteve, për muaj',
        },
        {
            /* ## 74: «sa ka kushtuar karburanti muajin e kaluar» deri dje binte te
               çmimet mesatare të artikujve — afër, por jo e pyetja. */
            k: ['shpenzim', 'karburant', 'energj', 'qira', 'rrog', 'telefon', 'uj', 'kosto', 'kushtoi', 'kushtuar', 'operativ', 'hajnie',
                'sa ka kushtuar', 'ka kushtuar', 'sa kushton', 'sa me kushtoi'],
            sql: `select month, activity_name as aktiviteti, expenses as shpenzime
              from v_activity_pnl_monthly
             where 1 = 1${scope(companyId)}${filt(m, 'month')}${actF}
             order by month desc, expenses ${D} limit ${L}`,
            why: act ? 'Shpenzimet sipas aktiviteteve — ' + act : 'Shpenzimet sipas aktiviteteve',
        },
        {
            k: ['magazin', 'stok', 'sasi', 'mbingark', 'artikuj', 'nevoj', 'leverx', 'inventa', 'gjendja e mallrave'],
            sql: `select article_name, move, sum(qty) as sasia, sum(qty * coalesce(unit_cost, 0)) as vlera
              from v_rpt_stock where 1 = 1${scope(companyId)}${filt(m, 'occurred_on')}
             group by 1, 2 order by vlera ${D} nulls last limit ${L}`,
            why: 'Lëvizjet e stokut për artikull dhe lloj dokumenti',
        },
        {
            k: ['fushe', 'marketing', 'klik', 'impresion', 'roas', 'agjensi', 'kanal', 'leads', 'fushata'],
            sql: `select name, channel, start_date, spend, impressions, clicks, leads, revenue_attributed,
                   round(revenue_attributed - spend, 0) as mbetje
              from campaigns where 1 = 1${scope(companyId)}${filt(m, 'start_date')}
             order by start_date desc limit ${L}`,
            why: 'Fushatat: shpenzimet kundrejt të ardhurave të atribuara',
        },
        {
            k: ['perjasht', 'problem', 'e hapur', 'risk', 'dyshim', 'pritje'],
            sql: `select kind, count(*) as numri, min(days_open) as me_i_rifreshit, max(days_open) me_i_vjeter
              from v_open_exceptions where 1 = 1${scope(companyId)}
             group by 1 order by numri desc limit ${L}`,
            why: 'Përjashtimet e hapura (inventarizim i munguar, besim i ulët nga OCR)',
        },
        {
            k: ['cmim', 'anomali', 'shtrenjt', 'lir', 'konflikt', 'rriti cmimet', 'ngriti cmimet', 'u rriten', 'mosperputhje cmimesh'],
            sql: `select article, min_price, max_price, spread, suppliers
              from v_price_anomalies where 1 = 1${scope(companyId)}
             order by spread ${D} limit ${L}`,
            why: 'Anomalitë e çmimeve midis furnitorëve',
        },
        {
            // 'sa para ka' dhe 'xeha sot' u shtuan këtu (ishte në planin e dytë, që e kishte
            // `day_date` → 400): forma më e natyrshme shqipe për arka, dhe ky plan ekzekuton.
            k: ['ark', 'xeha', 'xehja', 'arke', 'para ne ark', 'depozite', 'terheqje', 'mbyllje', 'hapje', 'cila eshte xeha',
                'sa para ka', 'xeha sot', 'ka ne arke'],
            sql: `select day, state, opening, deposited, withdrawn, expected, declared, diff,
                   round(coalesce(diff, 0), 2) as diferenca
              from cash_days where 1 = 1${scope(companyId, '')}${filt(m, 'day')}
             order by day desc limit ${L}`,
            why: 'Xeha sipas ditës: hapje + depozite − tërheqje, dhe diferenca ndaj numërimit',
        },
        {
            k: ['audit', 'kush e ndryshoi', 'kush e fshi', 'gjurm', 'ndryshim', 'veprim', 'kush e pagesoi'],
            sql: `select at, actor, action, left(payload::text, 140) as payload
              from audit_log where 1 = 1${scope(companyId, '')}${filt(m, 'at')}
             order by at desc limit ${L}`,
            why: 'Gjurma e auditit: kush, kur, çfarë',
        },
        {
            k: ['prodhim', 'sera', 'rendiment', 'batch', 'urdheres prodhimi', 'kosove'],
            sql: `select produced_on, line_name, batch_no, planned_qty, actual_qty, yield_pct,
                   round(cost_total, 2) as kosto, case when own_retail then 'veter' else 'jo' end as rrjeti, status
              from production_orders where 1 = 1${scope(companyId)}${filt(m, 'produced_on')}
             order by produced_on desc nulls last limit ${L}`,
            why: 'Urdhëresat e prodhimit: e planifikuar kundrejt të realizuarës, rendimenti',
        },
        {
            k: ['magazat', 'magazinat', 'cilat magazina', 'per magaz'],
            sql: `select w.name as magazina, count(s.id) as levizje,
                   round(coalesce(sum(s.qty * coalesce(s.unit_cost, 0)), 0), 2) as vlera
              from warehouses w
              left join stock_movements s on s.warehouse_id = w.id${companyId ? ` and s.company_id = '${companyId}'::uuid` : ''}
             where 1 = 1${scope(companyId, 'w.')}
             group by 1 order by vlera desc nulls last limit ${L}`,
            why: 'Magazat: lëvizjet dhe vlera e qarkullimit',
        },
        {
            k: ['artikull me i mire', 'top artikuj', 'me i shituri', 'shitjet per artikull', 'cilat artikuj',
                'cilat mallra', 'mallra shiten', 'mallrat me te shitura', 'prodhimi me i mire', 'qe shiten me shume'],
            sql: `select i.name as artikulli, sum(i.qty) as sasia, round(sum(i.line_total), 2) as shitje,
                   count(distinct d.id) as fatura
              from document_items i join documents d on d.id = i.document_id
             where d.kind = 'sale'${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             group by 1 order by shitje ${D} nulls last limit ${L}`,
            why: 'Artikujt sipas vlerës së shitjes',
        },
        {
            k: ['klient', 'bleres', 'partner', 'kush blen', 'klientet me te medha', 'kujt i kemi shitur'],
            sql: `select p.name as klienti, count(d.id) as fatura, round(sum(d.total), 2) as vlera,
                   max(d.issue_date) as fatura_e_fundit
              from documents d join counterparties p on p.id = d.counterparty_id
             where d.kind = 'sale'${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             group by 1 order by vlera ${D} nulls last limit ${L}`,
            why: 'Klientët sipas vlerës së shitjeve',
        },
        {
            k: ['fatura te papaguara', 'pa pagese', 'sa me ka mbetur', 'detytime te klienteve', 'jcime te hapura',
                'fatura qe nuk jane paguar', 'nuk jane paguar', 'kush na ka borxh', 'detyrimet e klienteve'],
            sql: `select d.inv_num, p.name as klienti, d.issue_date, d.pay_deadline, round(d.total, 2) as totali,
                   (current_date - d.pay_deadline) as vonesa_dite
              from documents d left join counterparties p on p.id = d.counterparty_id
             where d.kind = 'sale' and coalesce(d.is_paid, false) = false${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             order by vonesa_dite desc nulls last limit ${L}`,
            why: "Faturat e shitjes që s'janë paguar, me vonesën në ditë",
        },
        {
            k: ['sa fatura', 'sa dokumente', 'numri i faturave', 'fatura ket muaj', 'sasia e dokumenteve', 'arkiva'],
            sql: `select d.kind, d.status, count(*) as numri, round(coalesce(sum(d.total), 0), 2) as vlera,
                   min(d.issue_date) as me_e_vjeter, max(d.issue_date) as me_e_re
              from documents d
             where 1 = 1${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             group by 1, 2 order by numri desc limit ${L}`,
            why: 'Numri i dokumenteve sipas llojit dhe statusit (me datat kufi)',
        },
        {
            // `cash_days` (0012) i ka kolonat day/state/opening/deposited/withdrawn/
            // expected/declared/diff — planin e vjetër e kisha shkruar me day_date/
            // opening_cash/counted_cash, që s'ekzistojnë (400 me Postgres).
            k: ['diferenca e ark', 'sa mungon', 'numërim', 'kasier', 'mangesi', 'shtesë', 'përputhje'],
            sql: `select day, state, round(coalesce(diff, 0), 2) as diferenca,
                   round(expected, 2) as e_pritura, round(declared, 2) as numeruar,
                   (closed_at is not null) as eshte_mbyllur, coalesce(note, '') as shenim
              from cash_days
             where coalesce(diff, 0) <> 0${scope(companyId, '')}${filt(m, 'day')}
             order by abs(coalesce(diff, 0)) desc limit ${L}`,
            why: 'Ditët ku numërimi i kasierit s’përputhet me ç’pritej (më e madhja në krye)',
        },
        {
            k: ['kushton', 'cmim', 'cmimet', 'per artikull', 'Lista e cmimeve', 'sa kushton'],
            // `v_rpt_items` i ka emrat gati: `article`, `unit_price`, `std_cost`, `margin`,
            // `issue_date` — bashkimi me `articles` dukej i natyrshëm por `article_id` s'ekziston.
            sql: `select s.article as artikulli, count(*) as fatura, round(coalesce(sum(s.qty), 0), 2) as sasia,
                   round(coalesce(avg(s.unit_price), 0), 2) as cmimi_mesatar,
                   round(coalesce(avg(s.std_cost), 0), 2) as kosto_mesatare,
                   round(coalesce(sum(s.margin), 0), 2) as marzhi
              from v_rpt_items s
             where s.kind = 'sale'${scope(companyId, 's.')}${filt(m, 's.issue_date')}
             group by 1 order by sasia desc nulls last limit ${L}`,
            why: 'Çmimet mesatare dhe sasitë sipas artikullit',
        },
        {
            k: ['fiskal', 'fic', 'pafiskalizuar', 'byr', 'radhe', 'dergim', 'pa fike'],
            sql: `select d.inv_num, d.fiscal_state, d.fiscal_attempts, left(coalesce(d.fiscal_error, ''), 90) as gabimi,
                   d.issue_date, round(d.total, 2) as totali
              from documents d
             where coalesce(d.fiscal_state, '') <> 'ok'${scope(companyId, 'd.')}${filt(m, 'd.issue_date')}
             order by d.issue_date desc nulls last limit ${L}`,
            why: "Dokumentet që s'kanë kaluar te BYR (gjendja, ripërpunimet, gabimi)",
        },
    ];
}
/** Etiketat e aftësive, nga e njëjta listë (që UI të mos mbajë version tjetër). */
function planCapabilities() {
    return planRows(null, 5, 'desc', null, null).map((r) => ({ why: r.why, k: r.k.slice(0, 3) }));
}
/** Një rrënjë e kyçit është "e mbuluar" kur pyetja e përmban atë: fjalë-për-fjalë
    (2 pikë) ose kur fjalja e pyetjes është një formë e zgjeruar e saj (1 pikë).
    Drejtimi është i njëanshëm — fjalja e pyetjes mbin rrënjën, jo anasjelltas —
    sepse në të kundërt «kush» e mbyllte «kushton» (dhe pyetja për çmimet e
    rritura binte te lista e çmimeve). Leja e zgjerimit duhet: fleksioni dhe
    njohja e zërit japin forma të ndryshme («arkë»/«arka»/«arkat»). */
function coverPts(qs, k) {
    if (qs.indexOf(k) >= 0)
        return 2;
    const min = k.length < 4 ? 3 : 4;
    return qs.some((w) => w.length >= min && w.indexOf(k) === 0) ? 1 : 0;
}
/** Sa i fortë është mbulimi i një kyçi (pikë: fjalë të sakta > fjalë të pjesshme). */
function coverCount(qs, keyStems) {
    let n = 0;
    for (const k of keyStems)
        n += coverPts(qs, k);
    return n;
}
/** Pyetja e mbulon KYÇIN PLOT: ç'do rrënjë e tij gjendet në pyetje. Kyçet ruhen si
    fraze («fatura te papaguara» = fatura + papaguara), prandaj një përputhje e
    vetme nuk mjafton — përndryshe «cilat fatura nuk janë paguar» merr planin e
    numërimit, sepse të dy planet kanë fjalën «fatura». */
function keyCovers(qs, keyStems) {
    return keyStems.length > 0 && keyStems.every((k) => coverPts(qs, k) > 0);
}
/** Planet lokale: të njëjtat përgjigje që prototipi i jep, plus muaji, top-N
    dhe 8 forma pyetjesh që deri tani kërkonin model gjuhe.

    Deri këtu mjaftonte «fjalën e fundit të një kyçi»: rendi i listës i shërngonte
    pyetjet shumëfjalëshe («cilat fatura nuk janë paguar» bindet te numërimi, sepse
    të dy planet kanë «fatura») dhe një përputhje e vetme mjaftonte për të dhënë një
    tabelë tjetër («xehja e kasës» përfundonte te gjurma e auditit). Tani:
      1) një plan konkurmon vetëm me kyçe të mbuluara PLOT;
      2) fiton pikëzimi (sa fjalë dhe sa të sakta), jo rendi i listës;
      3) pa asnjë përputhje të plotë kthehet `null` → përgjigja «pa plan» me
         listën e aftësive. Hamendësimi ishte më i keq se mungesa. */
function localPlan(qRaw, companyId, anchor) {
    const qs = stems(qRaw);
    const m = monthOf(qRaw, anchor);
    const w = want(qRaw);
    let best = null;
    const act = actOf(qRaw);
    for (const c of planRows(m, w.limit, w.dir, companyId, act)) {
        let n = 0;
        for (const k of c.k) {
            const ks = stems(k);
            if (!keyCovers(qs, ks))
                continue;
            n += 100 + coverCount(qs, ks);
        }
        if (!n)
            continue;
        if (!best || n > best.n)
            best = { n, sql: c.sql, why: c.why };
    }
    return best ? { sql: best.sql, why: best.why, rejected: null } : null;
}
function validate(sql) {
    const s = String(sql || '').trim().replace(/;+$/, '').replace(/--.*$/gm, ' ');
    if (!s)
        return 'SQL bosh';
    if (s.includes(';'))
        return 'Nje pohim ne here';
    if (!/^select\b/i.test(s))
        return 'Vetem SELECT lejohet';
    if (FORBIDDEN.test(s))
        return 'Fjale kyce e ndaluar ne pyetje';
    const rels = [...s.matchAll(/\b(?:from|join)\s+([a-z_][\w.]*)/gi)].map((m) => m[1].split('.').pop());
    const bad = rels.filter((r) => !ALLOWED.includes(r));
    if (bad.length)
        return 'Jashte listes: ' + bad.slice(0, 3).join(', ');
    if (/\bselect\s+\*/i.test(s) && !/\blimit\b/i.test(s))
        return 'SELECT * pa LIMIT';
    return null;
}
/** Kolonat reale merren nga information_schema (metadata), një herë për proces. */
let hint = '';
async function schemaHint(user) {
    if (hint)
        return hint;
    const { data } = await user.rpc('ai_query', {
        p_sql: `select table_name || ': ' || string_agg(column_name, ', ' order by ordinal_position) as cols
              from information_schema.columns
             where table_schema = 'public'
               and table_name in (${ALLOWED.map((t) => `'${t}'`).join(',')})
              group by table_name order by table_name`,
        p_limit: 200,
    });
    const list = Array.isArray(data) ? data : [];
    hint = list.map((x) => x.cols).join('\n');
    return hint;
}
const SYS = [
    'Ti gjeneron NJE pohim SELECT per Postgres mbi skemen publike te nje aplikimi financiar shqiptar.',
    'Rregulla qe s’mund te shkelehen:',
    '1) Vetem SELECT. Pa pikaperje, pa komente, pa CTE qe shkruan, pa funksione anesore.',
    '2) Perdor VETEM relacionet e listuara me poshte (kolonat reale jepen bashke).',
    '3) Shumat si numra (14716.66), datat YYYY-MM-DD; formati shqip behet ne UI, ketu jo.',
    '4) Shto LIMIT (max 200) kur pyetja kerkon liste.',
    '5) Mos e filtero company_id nese pyetja perfshin te gjitha kompanite.',
    'Kthehu JSON: {"sql": "...", "why": "1-2 fjale shqip"}.',
].join('\n');
async function askModel(question, companyId, user) {
    const e = env();
    const res = await fetch((e.LLM_API_URL || '').replace(/\/+$/, '') + '/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + (e.LLM_API_KEY || '') },
        body: JSON.stringify({
            model: e.LLM_MODEL,
            temperature: 0,
            max_tokens: 700,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: SYS + '\n\nRelacionet:\n' + (await schemaHint(user)).slice(0, 6000) },
                { role: 'user', content: question + (companyId ? `\n(company_id = ${companyId})` : '') },
            ],
        }),
    });
    if (!res.ok)
        throw new Error('LLM ' + res.status);
    const j = (await res.json());
    const text = j.choices?.[0]?.message?.content ?? '';
    const m = /\{[\s\S]*\}/.exec(text);
    if (!m)
        throw new Error(' pergjigje jo-JSON');
    const o = JSON.parse(m[0]);
    return { sql: String(o.sql ?? ''), why: String(o.why ?? 'plani i modelit'), rejected: null };
}
Deno.serve((req) => withCors(req, async (r) => {
    if (r.method !== 'POST')
        return json({ error: 'Vetem POST' }, 405);
    let body = {};
    try {
        body = (await r.json());
    }
    catch { /* lejohet edhe ?q= për hetime me curl */ }
    const jwt = (r.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    // «capabilities»: ç'di ky truri, nga e njëjta listë planetesh (UI s'mban listë tjetër)
    if (body.capabilities)
        return json({ ok: true, plans: planCapabilities() }, 200);
    const question = String(body.question ?? new URL(r.url).searchParams.get('q') ?? '').slice(0, 500);
    /* Dy hyrje, një portë: `question` (planifikojmë ne) ose `sql` (plan i gatshëm nga
       `nina-talk`, kur modeli e ka shkruar vetë SELECT-in). Të dyja kalojnë nën të
       njëjtin validate() dhe ekzekutohen me `ai_query` nën RLS — SELECT-i i modelit
       s'është përjashtim nga kontrolli, është thjesht hyrje tjetër. */
    const givenSql = typeof body.sql === 'string' ? body.sql.trim().slice(0, 4000) : '';
    /* «today» nga faqja: të dhënat ankorohen te një ditë e njohur, ndërsa ora e
       serverit ecur përpara — pa spirancë, «këtë muaj» ndjek orën, jo dokumentet. */
    const anchor = /^20\d\d-\d\d-\d\d$/.test(String(body.today ?? '')) ? String(body.today) : null;
    if (!question.trim() && !givenSql)
        return json({ error: 'Pyetja mungon (fusca "question")' }, 400);
    const companyId = body.company_id ? String(body.company_id) : null;
    let caller;
    try {
        caller = await authorize(r);
    }
    catch (e) {
        return json({ error: e.message }, e.status ?? 401);
    }
    const e = env();
    const user = userClient(jwt);
    let plan = null;
    let via = 'lokal';
    if (givenSql) {
        plan = { sql: givenSql, why: 'plan i modelit, i verifikuar nga porta', rejected: null };
        via = 'model:sql-i-gati';
    }
    else {
        /* Rendi (## 71c): i pari plani i MATUR lokal, modeli vetëm kur ai s'ka gjë.
           Me çelësin e parë real (2026-11-26) modeli i vendosur përpara jepte 400
           «Një pohim në herë» për 3 nga 11 pyetjet që plani lokal i mbulonte dot,
           dhe te «arkë» merrte «Lista e arkave» në vend të xehes. SELECT-i i modelit
           është i ndershëm, por nuk është i matur — andaj vjen si shtesë, jo si zëvendësim. */
        plan = localPlan(question, companyId, anchor);
        if (plan)
            via = 'lokal';
        else if (e.LLM_API_URL && e.LLM_API_KEY && e.LLM_MODEL) {
            try {
                plan = await askModel(question, companyId, user);
                via = e.LLM_MODEL || 'llm';
            }
            catch (err) {
                plan = null;
                console.warn('LLM deshtoi, dhe s\'ka plan lokal për këtë pyetje:', err.message);
            }
        }
    }
    if (!plan) {
        return json({
            question,
            answer: null,
            note: 'Pa model gjuhe kjo pyetje s’mbulohet. Pa model di këto: '
                + planCapabilities().slice(0, 8).map((x) => x.why).join(' · '),
            plans: planCapabilities(),
            allowed: ALLOWED,
        });
    }
    const rejected = validate(plan.sql);
    if (rejected)
        return json({ question, sql: plan.sql, why: plan.why, rejected }, 400);
    // `ai_query` ekzekutohet gjithmonë nën RLS: me klientin e përdoruesit kur ka JWT,
    // dhe me atë shërbyes vetëm kur thirrja vjen nga cron-i (CRON_SECRET, pa JWT).
    const run = jwt
        ? await user.rpc('ai_query', { p_sql: plan.sql, p_limit: 200 })
        : await adminClient().rpc('ai_query', { p_sql: plan.sql, p_limit: 200 });
    const { data, error } = run;
    if (error)
        return json({ question, sql: plan.sql, why: plan.why, rejected: 'Postgres: ' + error.message }, 400);
    const rows = Array.isArray(data) ? data : [];
    const auditRow = {
        actor: caller.userId, company_id: companyId, action: 'assistant.sql',
        payload: { question, sql: plan.sql, rows: rows.length, via, why: plan.why },
    };
    // Shkrimi i audit-it provohas me klientin e përdoruesit (RLS e lejon vetë
    // regjistrimin e audit-it), dhe vetëm pastaj me atë shërbyes — në këtë mënyrë
    // funksioni punon edhe kur projekti s'ka sekret shërbyesi.
    const a1 = await user.from('audit_log').insert(auditRow);
    const audit = a1.error ? await adminClient().from('audit_log').insert(auditRow) : a1;
    return json({
        question, sql: plan.sql, why: plan.why, via, rows: rows.slice(0, 200), count: rows.length,
        audit: audit.error ? 'refuzuar: ' + audit.error.message : 'ok',
    });
}));
