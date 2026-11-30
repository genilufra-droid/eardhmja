// ⚠ FILE I GJENERUAR · mos e edito. Burimi: supabase/functions/ocr-extract/index.ts + _shared/*.ts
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
/** "1.234,56" · "1 234.56" · 1234.556 · "" → numër me 2 shifra (ose null) */
function toNum(v) {
    if (typeof v === 'number')
        return isFinite(v) ? v : null;
    if (v == null)
        return null;
    let s = String(v).trim();
    if (!s || /^(nan|null|-)$/i.test(s))
        return null;
    s = s.replace(/\s|\u00a0/g, '');
    if (/,\d{1,2}$/.test(s))
        s = s.replace(/\./g, '').replace(',', '.');
    else
        s = s.replace(/,/g, '');
    const n = Number(s);
    return isFinite(n) ? n : null;
}
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
/** YYYY-MM-DD (ose Date); pranon edhe 03.11.2026 · 03/11/2026 · 2026/11/03 */
function asDate(v) {
    if (!v)
        return null;
    if (typeof v === 'object' && v instanceof Date && !isNaN(v.getTime()))
        return v.toISOString().slice(0, 10);
    const s = String(v).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m)
        return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
    m = /^(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(s);
    if (m)
        return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}
const pad = (x) => String(x).padStart(2, '0');
/** FIC-i i NSLF-së është UUID; nëse vjen si varg tjetër, hidhet poshtë (not-null unique) */
function asFic(v) {
    const s = String(v ?? '').trim().toLowerCase();
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s) ? s : null;
}
const pick = (o, ...keys) => {
    for (const k of keys)
        if (o[k] !== undefined && o[k] !== null && o[k] !== '')
            return o[k];
    return undefined;
};
/**
 * Një rresht CIS → rresht `documents` + `document_items`.
 * Rregull i pandryshueshëm: ∑ (pa TVSH) + TVSH = totalit me tolerancën e skemës (< 1 L).
 * Nëse nuk përputhet, dokumenti nuk futet si `posted` — shkon `review` me arsyen.
 */
function normalizeCis(raw, kind) {
    const invNum = String(pick(raw, 'invoiceNumber', 'nr', 'id') ?? '').trim();
    if (!invNum)
        return null;
    const issue = asDate(pick(raw, 'issueDate', 'date')) ?? asDate(new Date());
    if (!issue)
        return null;
    const total = round2(toNum(pick(raw, 'totalAmount', 'total', 'amount')));
    const vat = round2(toNum(pick(raw, 'vatAmount', 'vat')));
    const wo = round2(toNum(pick(raw, 'subtotalAmount', 'totalWithoutVat')) || (total - vat));
    const rawItems = (Array.isArray(raw.items) ? raw.items : Array.isArray(raw.lines) ? raw.lines : []);
    const items = rawItems.map((it) => {
        const qty = round2(toNum(pick(it, 'quantity', 'qty')) ?? 0);
        const price = round2(toNum(pick(it, 'price', 'unitPrice', 'unit_price')) ?? 0);
        const line = round2(toNum(pick(it, 'lineTotal', 'lineTotalAmount', 'line_total')) ?? qty * price);
        return { name: String(pick(it, 'name', 'itemName', 'description') ?? 'pa emër').trim(), qty, unit_price: price, line_total: line };
    });
    const sumItems = round2(items.reduce((s, x) => s + x.line_total, 0));
    let reason = null;
    if (Math.abs(wo + vat - total) >= 1)
        reason = `∑ pa TVSH (${wo}) + TVSH (${vat}) ≠ totali (${total})`;
    else if (items.length && Math.abs(sumItems - total) >= 1)
        reason = `∑ e rreshtave (${sumItems}) ≠ totali (${total})`;
    const paid = /^(1|true|po|yes|paid)$/i.test(String(pick(raw, 'isPaid', 'paid') ?? ''));
    return {
        inv_num: invNum,
        kind,
        source: 'cis',
        status: reason ? 'review' : 'posted',
        issue_date: issue,
        pay_deadline: asDate(pick(raw, 'dueDate', 'payDeadline')),
        counterparty_name: String(pick(raw, 'customerName', 'partnerName', 'supplierName') ?? '—').trim(),
        counterparty_nipt: (() => {
            const n = String(pick(raw, 'customerNipt', 'partnerNipt', 'nipt') ?? '').trim();
            return n ? n : null;
        })(),
        total_wo_vat: wo,
        vat,
        total,
        currency_code: String(pick(raw, 'currencyCode', 'currency') ?? 'ALL').slice(0, 3).toUpperCase(),
        ex_rate: round2(toNum(pick(raw, 'exchangeRate', 'exRate')) ?? 1) || 1,
        fic: asFic(pick(raw, 'fic')),
        iic: (() => { const s = String(pick(raw, 'iic') ?? '').trim(); return s ? s.slice(0, 120) : null; })(),
        is_paid: paid,
        paid_at: paid ? asDate(pick(raw, 'paidDate')) : null,
        confidence: reason ? 0.6 : 1,
        items,
        review_reason: reason,
    };
}
/** trupi për `documents` (pa items; pa fusha që i vendos trigger-i) */
function docRow(d, companyId, activityId, counterpartyId) {
    return {
        company_id: companyId,
        activity_id: activityId,
        kind: d.kind,
        source: d.source,
        status: d.status,
        counterparty_id: counterpartyId,
        inv_num: d.inv_num,
        issue_date: d.issue_date,
        pay_deadline: d.pay_deadline,
        total_wo_vat: d.total_wo_vat,
        vat: d.vat,
        total: d.total,
        currency_code: d.currency_code,
        ex_rate: d.ex_rate,
        fic: d.fic,
        iic: d.iic,
        is_paid: d.is_paid,
        paid_at: d.paid_at,
        confidence: d.confidence,
        description: d.review_reason ? `CIS: ${d.review_reason}` : null,
    };
}
async function sha256Hex(buf) {
    const h = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const extOf = (mime) => /png/i.test(mime) ? 'png' : /webp/i.test(mime) ? 'webp' : /pdf/i.test(mime) ? 'pdf' : 'jpg';
const REQUIRED = ['nr', 'date', 'party_name', 'total'];
const PROMPT_VERSION = 'v3';
const OCR_SYSTEM = [
    'Je ekstraktues faturash shqiptare. Kthehen VETËM një objekt JSON, pa koment.',
    'Fushat: nr (numri i faturës, p.sh. "286/2026"), date (YYYY-MM-DD), party_name, party_nipt,',
    'total_wo_vat, vat, total (numra pa presje mijëshe, p.sh. 14716.66), currency (ALL/EUR),',
    'fic (UUID 36 kark nëse shihet te blloku i NSLF-së), iic (varg nëse shihet),',
    'items: [{name, qty, unit_price, line_total}], confidence (0..1 sa je i sigurt).',
    'Rregulla: (1) asnjë vlerë e shpikur — nëse nuk lexohet, jep null; (2) numrat shqip:',
    '"1.234,56" = 1234.56; (3) totali = total_wo_vat + vat (në mungesë të njërës, llogarit',
    'njërën nga dy të tjerat); (4) confidence ≤ 0.6 kur nr ose total është i paqartë.',
].join(' ');
function buildUserPrompt(mimeHint) {
    return [
        `Foto/skan fature (${mimeHint}). Kthe JSON-in sipas skemës.`,
        'Kërko veçanërisht: "Fatura nr.", "Data e lëshimit", "NIPT/PI", "Vlera pa TVSH", "TVSH", "Totali",',
        'si dhe bllokun "FIC"/"IIC" (POS/NSLF). Nëse ka më shumë faqe, mblidh rreshtat e gjitha.',
    ].join(' ');
}
/** Lexon tekstin e modelit → JSON (pranon edhe blloqe ```json … ```, edhe rreshta përreth) */
function parseModelJson(text) {
    const cleaned = String(text || '').replace(/```(json)?/gi, '').trim();
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start)
        return null;
    try {
        const j = JSON.parse(cleaned.slice(start, end + 1));
        return j && typeof j === 'object' ? j : null;
    }
    catch {
        return null;
    }
}
/** Vargu i modelit → OcrFields të tipizuara, me plotësim logjik + fields_low */
function toFields(j) {
    const num = (k) => {
        const v = j[k];
        if (typeof v === 'number')
            return round2(v);
        if (typeof v === 'string') {
            const s = v.replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.');
            const n = Number(s);
            return isFinite(n) ? round2(n) : null;
        }
        return null;
    };
    const str = (k) => {
        const v = j[k];
        return v == null || v === '' || v === 'null' ? null : String(v).trim();
    };
    const itemsRaw = Array.isArray(j.items) ? j.items : [];
    const items = itemsRaw.map((it) => {
        const qty = Number(typeof it.qty === 'number' ? it.qty : Number(String(it.qty ?? '').replace(',', '.')) || 0);
        const unit = Number(typeof it.unit_price === 'number' ? it.unit_price : Number(String(it.unit_price ?? '').replace(',', '.')) || 0);
        const lt = Number(typeof it.line_total === 'number' ? it.line_total : unit * qty);
        return { name: String(it.name ?? 'pa emër').trim(), qty: round2(qty), unit_price: round2(unit), line_total: round2(lt) };
    });
    let total = num('total');
    let wo = num('total_wo_vat');
    let vat = num('vat');
    let fixed = false;
    if (total == null && wo != null && vat != null) {
        total = round2(wo + vat);
        fixed = true;
    }
    else if (wo == null && total != null && vat != null) {
        wo = round2(total - vat);
        fixed = true;
    }
    else if (vat == null && total != null && wo != null) {
        vat = round2(total - wo);
        fixed = true;
    }
    const low = [];
    for (const k of REQUIRED)
        if (j[k] == null || j[k] === '')
            low.push(k);
    if (total == null)
        low.push('total');
    if (wo == null || vat == null)
        low.push('tvsh');
    if (!str('fic'))
        low.push('fic');
    const declared = Number(j.confidence);
    const filled = 1 - Math.min(1, low.length / 6);
    const confidence = isFinite(declared) && declared > 0 && declared <= 1
        ? Math.min(declared, fixed ? 0.95 : 1)
        : round2(filled * 0.9 * 100) / 100;
    return {
        nr: str('nr'), date: asDate(j.date), party_name: str('party_name'), party_nipt: str('party_nipt'),
        total_wo_vat: wo, vat, total, currency: (str('currency') ?? 'ALL').slice(0, 3).toUpperCase(),
        fic: (() => {
            const s = str('fic');
            return s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ? s.toLowerCase() : null;
        })(),
        iic: str('iic'), items, confidence, fields_low: low, raw: j,
        note: fixed ? 'Një nga tre shumat u llogarit nga dy të tjerat' : null,
    };
}
/** Një thirrje te API-ja e konfiguruar (LLM_API_URL / LLM_API_KEY / LLM_MODEL) */
async function readInvoiceImage(bytes, mime) {
    const e = env();
    if (!e.LLM_API_URL || !e.LLM_API_KEY || !e.LLM_MODEL) {
        throw new Error('OCR i pa konfiguruar: mungojnë sekretet LLM_API_URL / LLM_API_KEY / LLM_MODEL');
    }
    const t0 = Date.now();
    const b64 = toB64(bytes);
    const res = await fetch(e.LLM_API_URL.replace(/\/+$/, '') + '/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + e.LLM_API_KEY },
        body: JSON.stringify({
            model: e.LLM_MODEL,
            temperature: 0,
            response_format: { type: 'json_object' },
            max_tokens: 1800,
            messages: [
                { role: 'system', content: OCR_SYSTEM },
                {
                    role: 'user',
                    content: [
                        { type: 'text', text: buildUserPrompt(mime) },
                        { type: 'image_url', image_url: { url: `data:${mime};base64,${b64}` } },
                    ],
                },
            ],
        }),
    });
    if (!res.ok)
        throw new Error(`LLM ${res.status} ${res.statusText || ''}`.trim());
    const j = (await res.json());
    const choices = j.choices;
    const text = choices?.[0]?.message?.content ?? '';
    const parsed = parseModelJson(text);
    if (!parsed)
        throw new Error('LLM dha tekst jo-JSON: ' + String(text).slice(0, 120));
    const usage = j.usage;
    return { fields: toFields(parsed), model: e.LLM_MODEL, usage: usage ?? null, latencyMs: Date.now() - t0 };
}
function toB64(u8) {
    let bin = '';
    const CH = 0x8000;
    for (let i = 0; i < u8.length; i += CH)
        bin += String.fromCharCode.apply(null, Array.from(u8.subarray(i, i + CH)));
    return btoa(bin);
}
const cisPath = (kind) => `/utilities/cis-invoices/${kind}`;
/** Një faqe CIS. Pranon si {rows:[…]} ashtu edhe array të pastër. */
async function cisPage(o, kind, page, fromDate, toDate, perPage = 200) {
    if (!o.base || !o.token)
        throw new Error('easyPos: mungon base URL ose token');
    const f = o.fetchImpl ?? fetch;
    const res = await f(o.base.replace(/\/+$/, '') + cisPath(kind), {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + o.token },
        body: JSON.stringify({ page, perPage, from: fromDate, to: toDate }),
    });
    if (!res.ok)
        throw new Error(`easyPos CIS ${res.status} ${res.statusText || ''}`.trim());
    const j = (await res.json());
    const rows = (Array.isArray(j) ? j : Array.isArray(j.data) ? j.data : Array.isArray(j.invoices) ? j.invoices :
        Array.isArray(j.rows) ? j.rows : Array.isArray(j.content) ? j.content : []);
    const total = Number(j.total ?? j.totalElements ?? rows.length) || rows.length;
    const pages = Number(j.pages ?? j.totalPages ?? 1) || 1;
    return { rows, page: Number(j.page ?? page) || page, pages, total };
}
/** Sa faqe ka në dispozicion — mbrojtje nga pafundësia. */
async function cisAll(o, kind, fromDate, toDate, perPage = 200, maxPages = 200) {
    const out = [];
    for (let p = 1; p <= maxPages; p++) {
        const r = await cisPage(o, kind, p, fromDate, toDate, perPage);
        out.push(...r.rows);
        if (r.rows.length < perPage)
            break;
        if (p >= (r.pages || 1))
            break;
    }
    return out;
}
/** Dokumenti fiskal (PDF ose PNG për recepta) si bajt. */
async function invoiceDoc(o, iic, pdfType, lang = 'sq') {
    if (!iic)
        throw new Error('dokumenti pa IIC (NSLF)');
    const f = o.fetchImpl ?? fetch;
    const res = await f(o.base.replace(/\/+$/, '') + '/fiscalisation-service/v1/invoice/pdf', {
        method: 'POST',
        headers: {
            'content-type': 'application/json',
            accept: pdfType === 'receipt' ? 'image/png, application/pdf' : 'application/pdf',
            authorization: 'Bearer ' + o.token,
        },
        body: JSON.stringify({ iic, pdfType, lang }),
    });
    if (!res.ok)
        throw new Error(`easyPos dokument ${res.status} ${res.statusText || ''}`.trim());
    const mime = res.headers.get('content-type') || 'application/pdf';
    if (/json/i.test(mime)) {
        const j = (await res.json());
        const b64 = String(j.pdf ?? j.file ?? j.content ?? j.base64 ?? '');
        const bytes = fromB64(b64);
        if (!bytes)
            throw new Error('JSON pa përmbajtje dokumenti');
        return { bytes, mime: /png/i.test(String(j.type ?? '')) ? 'image/png' : 'application/pdf' };
    }
    const buf = await res.arrayBuffer();
    if (!buf.byteLength)
        throw new Error('përgjigje bosh nga easyPos');
    return { bytes: new Uint8Array(buf), mime };
}
function fromB64(s) {
    const t = String(s || '').replace(/^data:[^,]*,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
    if (!t || t.length % 4)
        return null;
    const bin = atob(t);
    const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++)
        u[i] = bin.charCodeAt(i);
    return u;
}
const shiftDay = (day, d) => {
    const t = new Date(day + 'T00:00:00Z');
    t.setUTCDate(t.getUTCDate() + d);
    return t.toISOString().slice(0, 10);
};
/**
 * Kthen faturën e CIS që përputhet, ose null.
 * `windowDays` = sa ditë para/pas datës së OCR-it lexohet CIS (default 20).
 */
async function findInCis(o, kind, hints, windowDays = 20) {
    if (!o.base || !o.token)
        return null;
    const anchor = hints.date ?? shiftDay(new Date().toISOString().slice(0, 10), 0);
    const rows = await cisAll(o, kind, shiftDay(anchor, -windowDays), shiftDay(anchor, windowDays));
    let best = null;
    for (const raw of rows) {
        const d = normalizeCis(raw, kind === 'purchases' ? 'purchase' : 'sale');
        if (!d)
            continue;
        if (hints.fic && d.fic && d.fic === hints.fic) {
            return { inv_num: d.inv_num, fic: d.fic, iic: d.iic, issue_date: d.issue_date, total: d.total, status: d.status, strength: 'fic' };
        }
        const sameTotal = hints.total != null && Math.abs(round2(hints.total) - d.total) < 1;
        const sameNipt = !!hints.nipt && !!d.counterparty_nipt &&
            hints.nipt.toUpperCase().replace(/\s/g, '') === d.counterparty_nipt.toUpperCase().replace(/\s/g, '');
        const nearDate = !!d.issue_date && !!hints.date && Math.abs(daysBetween(d.issue_date, hints.date)) <= windowDays;
        const sameNr = !!hints.nr && normalizeNr(d.inv_num) === normalizeNr(hints.nr);
        const strength = sameNr && sameTotal ? 'nipt_total_date' : sameNipt && sameTotal && nearDate ? 'nipt_total_date' :
            sameTotal && nearDate ? 'total_date' : null;
        if (strength && (!best || rank(strength) > rank(best.strength))) {
            best = { inv_num: d.inv_num, fic: d.fic, iic: d.iic, issue_date: d.issue_date, total: d.total, status: d.status, strength };
        }
    }
    return best;
}
const rank = (s) => (s === 'fic' ? 3 : s === 'nipt_total_date' ? 2 : 1);
/** 286/2026 · 286-2026 · "F-286/2026" → "286/2026" */
function normalizeNr(x) {
    const m = /(\d[\d/]*)\s*\/\s*(\d{4})/.exec(String(x || ''));
    return m ? `${m[1].replace(/\s/g, '')}/${m[2]}` : String(x || '').trim().toLowerCase();
}
function daysBetween(a, b) {
    return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
}
/** Numrat që duhet të përputhen me dokumentin: ∑ (pa TVSH) + TVSH = totali */
function totalsOk(o) {
    const t = round2(o.total ?? 0);
    if (!t)
        return false;
    return Math.abs(round2(o.total_wo_vat ?? 0) + round2(o.vat ?? 0) - t) < 1;
}
// ——— ocr-extract/index.ts ———
/**
 * ocr-extract — Foto/skan në Storage → dokument i regjistruar (ose në review).
 *
 * Rrjedha (e njëjtë logjika me prototipin, vetëm se tani me bazë reale):
 *   1. ngarko skedarin nga bucket `docs` (id-et e lejuara vijnë nga RLS e Storage)
 *   2. sha256 → nëse i njëjti skedar ekziston tashmë: KTHEJIM i dokumentit ekzistues
 *      (parandalon dyfishimin kur përdoruesi e ngarkon dy herë të njëjtën foto)
 *   3. model i vizionit → JSON i tipizuar (vision.ts)
 *   4. validim aritmetik: ∑ pa TVSH + TVSH = totali, data e vlefshme, NIPT 10 kark
 *   5. kërkim në CIS (cis-lookup) → nëse fatura ekziston aty, dokumenti OCR shënohet
 *      `duplicate_in_cis` dhe lidhet; regjistrimi dyfish nuk ndodh
 *   6. skala e autonomisë: status `posted` VETËM kur besueshmëria ≥ pragut dhe
 *      arithmetic-ok; përndryshe `review`. `extraction_runs` + `audit_log` shkruhen gjithmonë.
 *
 * Thirrje:
 *   POST /functions/v1/ocr-extract { "path": "docs/<company>/<sha>.jpg", "company_id": "…",
 *                                    "kind"?: "purchase", "activity_id"?: "…", "force"?: true }
 *   Authorization: Bearer <jwt përdoruesit>   (cron/i brendshëm nuk bën OCR)
 */
const NIPT_OK = /^[A-Za-z]\d{10}[A-Za-z]$/;
Deno.serve((req) => withCors(req, async (r) => {
    if (r.method !== 'POST')
        return json({ error: 'Vetëm POST (ngarkesë dokumenti)' }, 405);
    let body;
    try {
        body = (await r.json());
    }
    catch {
        return json({ error: 'Trupi duhet të jetë JSON' }, 400);
    }
    const path = String(body.path ?? '');
    const companyId = String(body.company_id ?? '');
    if (!/^docs\/[0-9a-f-]{36}\/[0-9a-f]{64}\.(jpg|jpeg|png|webp|pdf)$/i.test(path)) {
        return json({ error: 'path i papranuar; forma e pritur: docs/<company_uuid>/<sha256>.<jpg|png|webp|pdf>' }, 400);
    }
    if (!companyId)
        return json({ error: 'company_id është i detyrueshëm' }, 400);
    let caller;
    try {
        caller = await authorize(r);
    }
    catch (e) {
        return json({ error: e.message }, e.status ?? 401);
    }
    if (!canWrite(caller, [companyId])) {
        return json({ error: 'Regjistrimi kërkon rol owner / menaxhere / kontabil në këtë kompani' }, 403);
    }
    const sb = adminClient();
    const e = env();
    const minConf = Number(e.OCR_MIN_CONFIDENCE) || 0.97;
    /* 1 · bajtet nga Storage */
    const { data: blob, error: dlErr } = await sb.storage.from('docs').download(path.replace(/^docs\//, ''));
    if (dlErr || !blob)
        return json({ error: 'Skedari nuk u gjet në bucket-in docs: ' + (dlErr?.message ?? path) }, 404);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const mime = String(blob.type || (/\.(pdf)$/i.test(path) ? 'application/pdf' : 'image/jpeg'));
    const hash = await sha256Hex(bytes.buffer);
    /* 2 · idempotentë: i njëjti skedar → i njëjti dokument */
    const { data: existing } = await sb.from('documents')
        .select('id, status, inv_num, total, confidence, sha256').eq('sha256', hash).eq('company_id', companyId).maybeSingle();
    if (existing && body.force !== true) {
        return json({
            action: 'registered', doc_id: existing.id, path, sha256: hash, model: 'cache', confidence: Number(existing.confidence ?? 1),
            fields: { nr: existing.inv_num, total: existing.total }, fields_low: [], cis_match: null,
            note: 'i njëjti sha256 ishte procesuar më parë (force=true për ta ritjuritur)',
        });
    }
    /* 3 · modeli i vizionit */
    let vision;
    try {
        vision = await readInvoiceImage(bytes, mime);
    }
    catch (err) {
        const note = err.message;
        await sb.from('audit_log').insert({
            actor: caller.userId, company_id: companyId, action: 'ocr.error',
            payload: { path, sha256: hash, note },
        });
        return json({ error: note, path, sha256: hash }, /pa konfiguruar/.test(note) ? 400 : 502);
    }
    const f = vision.fields;
    /* 4 · validime (të njëjtat rregulla si check constraints në bazë) */
    const problems = [];
    if (!f.nr)
        problems.push('numri i faturës s’u lexua');
    if (!f.date)
        problems.push('data s’u lexua');
    if (!totalsOk(f))
        problems.push('∑ pa TVSH + TVSH ≠ totali');
    if (f.party_nipt && !NIPT_OK.test(f.party_nipt))
        problems.push('NIPT ' + f.party_nipt + ' s’ka formën 1+10+1');
    const sumItems = round2(f.items.reduce((s, x) => s + x.line_total, 0));
    if (f.items.length && f.total != null && Math.abs(sumItems - f.total) >= 1)
        problems.push(`∑ rreshtave ${sumItems} ≠ ${f.total}`);
    /* 5 · përputhja me CIS */
    const { data: company } = await sb.from('companies').select('*').eq('id', companyId).maybeSingle();
    const ep = easyPosFor(company ?? { id: companyId });
    let cis = null;
    if (ep.token) {
        try {
            cis = await findInCis(ep, 'purchases', { nr: f.nr, nipt: f.party_nipt, total: f.total, date: f.date, fic: f.fic });
        }
        catch (err) {
            problems.push('CIS: ' + err.message);
        }
    }
    let linkedDocId = null;
    if (cis?.fic) {
        const { data: cd } = await sb.from('documents').select('id, status').eq('company_id', companyId).eq('fic', cis.fic).maybeSingle();
        linkedDocId = cd?.id ? String(cd.id) : null;
    }
    /* 6 · statusi sipas autonomisë */
    const autoOk = f.confidence >= minConf && !problems.length;
    const duplicate = !!cis && (cis.strength === 'fic' || (cis.strength === 'nipt_total_date' && !!linkedDocId));
    const status = duplicate ? 'rejected' : autoOk ? 'posted' : 'review';
    let action = duplicate ? 'duplicate_in_cis' : status === 'posted' ? 'registered' : 'review';
    if (body.dryRun === true)
        action = 'not_registered';
    let docId = linkedDocId;
    if (action !== 'not_registered') {
        const cpId = await ensureParty(sb, f.party_name, f.party_nipt);
        const row = {
            company_id: companyId,
            activity_id: body.activity_id ? String(body.activity_id) : await defaultActivity(sb, companyId),
            kind: (body.kind === 'sale' ? 'sale' : 'purchase'),
            source: 'ocr',
            status,
            counterparty_id: cpId,
            inv_num: f.nr ?? 'pa nr',
            issue_date: f.date ?? new Date().toISOString().slice(0, 10),
            pay_deadline: null,
            total_wo_vat: f.total_wo_vat ?? 0,
            vat: f.vat ?? 0,
            total: f.total ?? round2((f.total_wo_vat ?? 0) + (f.vat ?? 0)),
            currency_code: f.currency || 'ALL',
            ex_rate: 1,
            fic: f.fic,
            iic: f.iic,
            is_paid: false,
            paid_at: null,
            confidence: f.confidence,
            description: [
                `OCR (${vision.model}, ${PROMPT_VERSION}) besueshmëri ${f.confidence}`,
                problems.length ? '· ' + problems.join(' · ') : '',
                cis ? `· CIS: ${cis.inv_num} (${cis.strength})${cis.fic ? ' FIC ' + cis.fic : ''}` : '',
                f.note ? '· ' + f.note : '',
            ].filter(Boolean).join(' '),
            storage_path: path,
            sha256: hash,
        };
        if (status === 'posted') {
            row.reviewed_by = caller.userId;
            row.reviewed_at = new Date().toISOString();
        }
        if (duplicate && linkedDocId) {
            docId = linkedDocId;
        }
        else {
            const { data: ins, error: ie } = await sb.from('documents').insert(row).select('id').maybeSingle();
            if (ie)
                return json({ error: 'documents: ' + ie.message, problems, path, sha256: hash }, 400);
            docId = ins?.id ? String(ins.id) : null;
        }
        if (docId && f.items.length && !duplicate) {
            await sb.from('document_items').insert(f.items.map((it) => ({
                document_id: docId, name: it.name, qty: it.qty, unit_price: it.unit_price, line_total: it.line_total,
            })));
        }
        const { error: ee } = await sb.from('extraction_runs').insert({
            document_id: docId, model: vision.model, prompt_version: PROMPT_VERSION, confidence: f.confidence,
            fields_low: f.fields_low, raw: { ...f.raw, _problems: problems, _cis: cis, _usage: vision.usage, _ms: vision.latencyMs },
        });
        if (ee)
            problems.push('extraction_runs: ' + ee.message);
        await sb.from('audit_log').insert({
            actor: caller.userId, company_id: companyId, action: 'ocr.' + action,
            payload: { path, sha256: hash, doc_id: docId, confidence: f.confidence, status, problems, cis: cis?.inv_num ?? null },
        });
    }
    const out = {
        path, sha256: hash, model: vision.model, confidence: f.confidence,
        fields: f, fields_low: f.fields_low,
        cis_match: cis ? { fic: cis.fic, inv_num: cis.inv_num, total: cis.total, status: cis.status } : null,
        action, doc_id: docId, note: problems.length ? problems.join(' · ') : null,
    };
    return json(out, action === 'not_registered' || status === 'review' ? 200 : 201);
}));
async function defaultActivity(sb, companyId) {
    const { data } = await sb.from('activities').select('id').eq('company_id', companyId).limit(1).maybeSingle();
    return data?.id ? String(data.id) : null;
}
async function ensureParty(sb, name, nipt) {
    if (!name)
        return null;
    if (nipt) {
        const { data } = await sb.from('counterparties').select('id').eq('nipt', nipt).maybeSingle();
        if (data?.id)
            return String(data.id);
    }
    const { data } = await sb.from('counterparties').insert({ name: name.trim(), nipt: nipt || null, country: 'AL' })
        .select('id').maybeSingle();
    return data?.id ? String(data.id) : null;
}
