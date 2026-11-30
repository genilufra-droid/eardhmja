// ⚠ FILE I GJENERUAR · mos e edito. Burimi: supabase/functions/sync-cis/index.ts + _shared/*.ts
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
// ——— sync-cis/index.ts ———
/**
 * sync-cis — Marrja e faturave nga CIS (easyPos Cloud) dhe regjistrimi i tyre.
 *
 * Ç\'ben:
 *   1. lexon kompanitë që thirrësi i sheh (RLS: anësi + rolet nga memberships)
 *   2. thërret /utilities/cis-invoices/purchases dhe /sales për dritën e datave
 *   3. normalizon (numra, data, FIC, ∑ rreshtave) → `documents` + `document_items`
 *   4. shënon çdo ndryshim në `audit_log` (invariantja: asnjë efekt tatimor pa gjurmë)
 *   5. mbyll me `sync_runs` (fetched/inserted) që shihet te Settings → Sinkronizimet
 *
 * Autonomia (L0-L3 nga Settings): në L0 funksioni NUK shkruan dokumente — vetëm
 * raporton ç\'ka gjetur; në L1-L2 shkruan si `posted` kur ∑ përputhet, përndryshe `review`.
 *
 * Thirrje:
 *   POST /functions/v1/sync-cis
 *   { "scope": "last_7d" | "last_30d" | "month" | { "from": "2026-10-01", "to": "2026-10-31" },
 *     "company_id"?: "…", "kind"?: "purchases" | "sales", "dryRun"?: true, "applyStock"?: false }
 *   Authorization: Bearer <jwt përdoruesi>   (ose Bearer <CRON_SECRET> për cron-in)
 *
 * Rregulli i identitetit: dokumenti pa FIC nuk bëhet `posted` (unique nulls-not-distinct
 * (company_id, fic) do t\'i forconte dy dokumente të tilla të njëra-tjetrës); ai shkon
 * në `review` me shënim, dhe zëvendësohet nga versioni me FIC kur vjen në CIS.
 */
const KIND_OF = { purchases: 'purchase', sales: 'sale' };
function windowOf(scope) {
    const to = new Date().toISOString().slice(0, 10);
    if (scope && typeof scope === 'object') {
        const s = scope;
        return { from: s.from ?? to.slice(0, 8) + '01', to: s.to ?? to };
    }
    if (scope === 'last_30d')
        return { from: shift(to, -30), to };
    if (scope === 'month')
        return { from: to.slice(0, 8) + '01', to };
    if (scope === 'last_90d')
        return { from: shift(to, -90), to };
    return { from: shift(to, -7), to };
}
function shift(day, d) {
    const t = new Date(day + 'T00:00:00Z');
    t.setUTCDate(t.getUTCDate() + d);
    return t.toISOString().slice(0, 10);
}
async function loadCtx(sb, c, wantedActivity, autonomy) {
    const { data: acts } = await sb.from('activities').select('id, name');
    const activities = {};
    const { data: wh } = await sb.from('warehouses').select('id').limit(1).maybeSingle();
    const list = (acts ?? []).filter((a) => a.company_id === c.id);
    for (const a of list)
        activities[String(a.id)] = String(a.id);
    const act = wantedActivity ?? (list.length === 1 ? String(list[0].id) : null);
    const auton = autonomy; // L0-L3 nga Settings; dërgohet me kërkesën (default L2)
    return {
        company: { ...c, active_activity_id: act },
        activities,
        warehouseId: wh?.id ? String(wh.id) : null,
        autonomy: isFinite(auton) ? auton : 2,
    };
}
/** Palët: gjej nga NIPT-i, përndryjq krijo (emri pastrohet nga hapësirat e tepërta) */
async function ensureCounterparty(sb, name, nipt) {
    const clean = String(name || '').replace(/\s+/g, ' ').trim();
    if (!clean || clean === '—')
        return null;
    if (nipt) {
        const { data: hit } = await sb.from('counterparties').select('id, name').eq('nipt', nipt).maybeSingle();
        if (hit?.id) {
            if (String(hit.name) !== clean)
                await sb.from('counterparties').update({ name: clean }).eq('id', hit.id);
            return String(hit.id);
        }
    }
    const { data, error } = await sb.from('counterparties')
        .insert({ name: clean, nipt: nipt || null, country: 'AL' }).select('id').maybeSingle();
    if (error) {
        // NIPT tashmë i regjistruar nga një kompani tjetër → merr atë rresht
        const { data: again } = await sb.from('counterparties').select('id').eq('nipt', nipt ?? '—').maybeSingle();
        if (again?.id)
            return String(again.id);
        return null;
    }
    return data?.id ? String(data.id) : null;
}
async function saveDoc(sb, ctx, d, dryRun, actorId) {
    const companyId = String(ctx.company.id);
    if (dryRun || ctx.autonomy <= 0) {
        return { action: 'skip', docId: null, note: dryRun ? 'dryRun' : 'autonomia = L0 (vetëm mbledh)' };
    }
    const cpId = await ensureCounterparty(sb, d.counterparty_name, d.counterparty_nipt);
    const row = {
        company_id: companyId,
        activity_id: ctx.company.active_activity_id ?? null,
        kind: d.kind,
        source: 'cis',
        status: d.review_reason || !d.fic ? 'review' : 'posted',
        counterparty_id: cpId,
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
        confidence: d.review_reason ? Math.min(d.confidence, 0.9) : d.confidence,
        description: d.review_reason ?? (d.fic ? null : 'CIS: pa FIC (validim i vonshëm)'),
    };
    if (row.status === 'posted') {
        row.reviewed_by = actorId;
        row.reviewed_at = new Date().toISOString();
    }
    let docId = null;
    let action = 'insert';
    if (d.fic) {
        // Një upsert i verbër mbi (company_id, fic) do t'a zëvendësonte pa dallim dokumentin;
        // këtu krahasohet paraprakisht: nëse fatura ekziston dhe është e konfirmuar,
        // me të njëjtën vlerë → skip (kontabili s'preket nga rifreskimi).
        const { data: found } = await sb.from('documents').select('id, status, total')
            .eq('company_id', companyId).eq('fic', d.fic).maybeSingle();
        if (found?.id) {
            docId = String(found.id);
            action = 'update';
            const same = Math.abs(Number(found.total ?? 0) - d.total) < 1;
            if (String(found.status) === 'posted' && same) {
                return { action: 'skip', docId, note: 'e njëjta vlerë, dokument i konfirmuar' };
            }
            const { error } = await sb.from('documents').update(row).eq('id', docId);
            if (error)
                return { action: 'skip', docId, note: error.message };
        }
        else {
            const { data, error } = await sb.from('documents').insert(row).select('id').maybeSingle();
            if (error)
                return { action: 'skip', docId: null, note: error.message };
            docId = data?.id ? String(data.id) : null;
        }
    }
    else {
        const { data: found } = await sb.from('documents').select('id, status')
            .eq('company_id', companyId).eq('inv_num', d.inv_num).eq('kind', d.kind).maybeSingle();
        if (found?.id) {
            docId = String(found.id);
            action = 'update';
            if (String(found.status) === 'posted') {
                return { action: 'skip', docId, note: 'tashmë e regjistruar (pa FIC për t’u përputhur)' };
            }
            const { error } = await sb.from('documents').update(row).eq('id', docId);
            if (error)
                return { action: 'skip', docId, note: error.message };
        }
        else {
            const { data, error } = await sb.from('documents').insert(row).select('id').maybeSingle();
            if (error)
                return { action: 'skip', docId: null, note: error.message };
            docId = data?.id ? String(data.id) : null;
        }
    }
    if (docId && d.items.length) {
        await sb.from('document_items').delete().eq('document_id', docId);
        const { error } = await sb.from('document_items').insert(d.items.map((it) => ({ document_id: docId, name: it.name, qty: it.qty, unit_price: it.unit_price, line_total: it.line_total })));
        if (error)
            return { action, docId, note: `items: ${error.message}` };
    }
    await sb.from('audit_log').insert({
        actor: actorId, company_id: companyId, action: `cis.${action}`,
        payload: { inv_num: d.inv_num, kind: d.kind, total: d.total, fic: d.fic, status: row.status, via: 'sync-cis' },
    });
    return { action, docId, note: null };
}
/** Lëvizjet e stokut nga blerjet (vetëm kur kërkohet shprehimisht: applyStock) */
async function applyStock(sb, ctx, docId, items) {
    if (!docId || !ctx.warehouseId || !items.length)
        return 0;
    const { data: docs } = await sb.from('documents').select('id, issue_date').eq('id', docId).maybeSingle();
    if (!docs)
        return 0;
    const { data: arts } = await sb.from('articles').select('id, name, std_cost, shelf_life_days, unit')
        .eq('company_id', String(ctx.company.id));
    const byName = new Map();
    for (const a of arts ?? [])
        byName.set(String(a.name).trim().toLowerCase(), a);
    let n = 0;
    for (const it of items) {
        const a = byName.get(String(it.name).trim().toLowerCase());
        if (!a)
            continue;
        const qty = round2(it.qty);
        if (!(qty > 0))
            continue;
        const unitCost = round2(Number(a.std_cost ?? 0)) || round2(items.length ? it.unit_price : 0);
        const { error } = await sb.from('stock_movements').insert({
            company_id: String(ctx.company.id), warehouse_id: ctx.warehouseId, activity_id: ctx.company.active_activity_id ?? null,
            article_id: String(a.id), article_name: it.name, move: 'in', qty, unit_cost: unitCost,
            doc_id: docId, occurred_on: String(docs.issue_date ?? new Date().toISOString().slice(0, 10)),
        });
        if (!error)
            n++;
    }
    return n;
}
Deno.serve((req) => withCors(req, async (r) => {
    const t0 = Date.now();
    let body = {};
    try {
        if (r.method === 'POST')
            body = (await r.json());
    }
    catch { /* GET pa trup = parametri defaultë */ }
    let caller;
    try {
        caller = await authorize(r);
    }
    catch (e) {
        return json({ error: e.message }, e.status ?? 401);
    }
    const sb = adminClient();
    const perPage = Math.max(20, Math.min(1000, Number(env().CIS_PAGE_SIZE) || 200));
    const { from, to } = windowOf(body.scope ?? 'last_7d');
    const kinds = body.kind ? [String(body.kind)] : ['purchases', 'sales'];
    const dryRun = body.dryRun === true;
    const applyStockFlag = body.applyStock === true;
    const wantedActivity = body.activity_id ? String(body.activity_id) : null;
    const allowed = visibleCompanies(caller);
    const { data: companies, error: ce } = await sb.from('companies').select('*');
    if (ce)
        return json({ error: 'companies: ' + ce.message }, 500);
    let targets = (companies ?? []);
    if (body.company_id)
        targets = targets.filter((c) => c.id === String(body.company_id));
    if (allowed)
        targets = targets.filter((c) => allowed.includes(c.id));
    targets = targets.filter((c) => canRead(caller, c.id));
    if (!targets.length)
        return json({ error: 'Asnjë kompani e aksesueshme për këtë përdorues', from, to }, 403);
    const canWriteAny = canWrite(caller, targets.map((c) => c.id));
    if (!dryRun && !canWriteAny) {
        return json({ error: 'Rolet e lejuara për regjistrim: owner, menaxhere, kontabil (në të gjitha kompanitë)', from, to }, 403);
    }
    const sum = {
        from, to, companies: 0, fetched: 0, inserted: 0, updated: 0, review: 0, skipped: 0,
        stockRows: 0, errors: [], ms: 0, dryRun,
    };
    for (const c of targets) {
        const ep = easyPosFor(c);
        if (!ep.base || !ep.token) {
            sum.errors.push(`${c.name}: pa token easyPos (sekreti EASYPOS_TOKENS, sipas NIPT / easypos_token_ref)`);
            continue;
        }
        const ctx = await loadCtx(sb, c, wantedActivity, Number(body.autonomy ?? 2));
        let fetched = 0, inserted = 0, updated = 0, review = 0, skipped = 0, stock = 0;
        for (const kind of kinds) {
            const cisKind = KIND_OF[kind] ?? 'purchase';
            let rows = [];
            try {
                rows = await cisAll({ base: ep.base, token: ep.token }, kind, from, to, perPage);
            }
            catch (e) {
                sum.errors.push(`${c.name}/${kind}: ${e.message}`);
                continue;
            }
            fetched += rows.length;
            for (const raw of rows) {
                const d = normalizeCis(raw, cisKind);
                if (!d) {
                    skipped++;
                    sum.errors.push(`${c.name}: rresht CIS pa numër datë → injoruar`);
                    continue;
                }
                if (d.items.length) {
                    const sumIt = round2(d.items.reduce((s, x) => s + x.line_total, 0));
                    if (Math.abs(sumIt - d.total) >= 1 && !d.review_reason)
                        d.review_reason = `∑ rreshtave ${sumIt} ≠ totali ${d.total}`;
                }
                const r = await saveDoc(sb, ctx, d, dryRun, caller.userId);
                if (r.action === 'insert') {
                    inserted++;
                    if (d.review_reason || !d.fic)
                        review++;
                }
                else if (r.action === 'update')
                    updated++;
                else
                    skipped++;
                if (applyStockFlag && r.docId && cisKind === 'purchase')
                    stock += await applyStock(sb, ctx, r.docId, d.items);
            }
        }
        sum.companies++;
        sum.fetched += fetched;
        sum.inserted += inserted;
        sum.updated += updated;
        sum.review += review;
        sum.skipped += skipped;
        sum.stockRows += stock;
        if (!dryRun) {
            await sb.from('sync_runs').insert({
                company_id: c.id,
                endpoint: 'cis:' + kinds.join('+'),
                from_date: from, to_date: to, fetched, inserted: inserted + updated,
            });
        }
    }
    sum.ms = Date.now() - t0;
    return new Response(JSON.stringify(sum), {
        status: 200,
        headers: { ...corsHeaders(), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
}));
