// ⚠ FILE I GJENERUAR · mos e edito. Burimi: supabase/functions/nina-act/index.ts + _shared/*.ts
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
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS = ["sale", "purchase", "expense"];
const STATES = ["posted", "review", "rejected"];
const MAX_T = 1400; // kufi i transkriptit që përpunohet
const LLM_MS = 20000;
/* Fushat REALË të regjistrit (0001_tables.sql · documents, dhe ç'merr put_document 0014).
   Asistentja nuk shpik emra: ç'ka këtu është ç'mund të shkruajë. */
const FIELD_LABEL = {
    kind: "Lloji", status: "Statusi", inv_num: "Numri", date: "Data",
    counterparty_name: "Pala (klient/furnitor)", counterparty_nipt: "NIPT", country: "Shteti",
    total_wo_vat: "Pa TVSH", vat: "TVSH", total: "Totali", currency_code: "Cenca",
    paid: "E paguar", paid_at: "Datë pagese", pay_deadline: "Afat pagese", note: "Shënim",
    items: "Vijat",
};
/* Ç'përmend njeriu që s'ka vend në këtë skemë → thuhet hapur, nuk futet fshehurazi. */
const NOT_IN_SCHEMA = {
    "orë": "documents nuk ka kolonë ore, vetëm datën (issue_date)",
    "prioritet": "nuk ka prioritet në këtë regjistër",
    "përgjegjës": "nuk ka caktim përgjegjësie (asistentja punon me dokumente)",
    "kategori": "kategoria = activity_id (uuid), caktohet nga faqja e kompanisë",
    "adresë": "adresa nuk ruhet te documentet; pala mban emrin dhe NIPT-in",
    "titull": "titulli = numri i faturës (inv_num) ose shënimi (note)",
    "përshkrim": "përshkrimi = fusha note",
};
const MONTHS = ["janar", "shkurt", "mars", "prill", "maj", "qershor", "korrik", "gusht", "shtator", "tetor", "nëntor", "dhjetor"];
// ── vegla minimale ───────────────────────────────────────────────────────────
function envGet(k) { try {
    return Deno.env.get(k) || "";
}
catch {
    return "";
} } /* jo `env`: `_shared/config.ts` e ka të tijin, dhe dy `function` me të njëjtin emër = SyntaxError në modul (e matur 2026-12-02: 500 boot) */
function s(p, k, d = "") {
    const v = p[k];
    return typeof v === "string" ? v : typeof v === "number" ? String(v) : d;
}
function obj(p, k) {
    const v = p[k];
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}
/** Fold: të vogla + pa diakritikë (ë/ç) + hapësira të shtruara, pa pikëimuj. */
/** si `norm`, por pa prekur ndarësit e datës (5.12 / 5-12 / 5/12) — për `dateOf` */
function normSoft(t) {
    return String(t || "").normalize("NFC").toLowerCase().replace(/ë/g, "e").replace(/ç/g, "c").replace(/\s+/g, " ").trim();
}
/** si `norm` por ruan shkronjat e mëdha (për emra): ë→e, ç→c, 1:1 në gjatësi,
    që indekset e kapjes të përkthehen drejt e në origjinal. */
function foldKeep(t) {
    return String(t || "").normalize("NFC").replace(/Ë/g, "E").replace(/ë/g, "e").replace(/Ç/g, "C").replace(/ç/g, "c");
}
function norm(t) {
    return String(t || "").normalize("NFC").toLowerCase()
        .replace(/ë/g, "e").replace(/ç/g, "c")
        .replace(/[.,;:!?"`()[\]{}]/g, " ").replace(/\s+/g, " ").trim();
}
function num(v) {
    const x = typeof v === "number" ? v : Number(String(v == null ? "" : v).replace(/\s/g, "").replace(/,/g, "."));
    return Number.isFinite(x) ? Math.round(x * 100) / 100 : null;
}
function money(v) {
    if (v === null || !Number.isFinite(v))
        return "—";
    return v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
function r2(v) { return Math.round(v * 100) / 100; }
function todayOf(t) {
    return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : new Date().toISOString().slice(0, 10);
}
function shiftDate(iso, days) {
    const d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}
function lastDayPrevMonth(iso) {
    const y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 2;
    const ny = y + Math.floor(m / 12), nm = ((m % 12) + 12) % 12;
    return `${ny}-${String(nm + 1).padStart(2, "0")}-${String(new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate()).padStart(2, "0")}`;
}
function isDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso))
        return false;
    const d = new Date(iso + "T12:00:00Z");
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}
function sqDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso))
        return iso;
    return +iso.slice(8, 10) + " " + MONTHS[+iso.slice(5, 7) - 1] + " " + iso.slice(0, 4);
}
function kindSq(v) { return { sale: "shitje", purchase: "blerje", expense: "shpenzim" }[String(v)] || String(v); }
function stateSq(v) { return { posted: "e postuar", review: "në rishikim", rejected: "e refuzuar" }[String(v)] || String(v); }
/* ── nxjerrja e fushave nga e folmja ──────────────────────────────────────────
   Rregulla të vendosura (numra, data, numër fature, klasifikim). Modeli vjen vetëm
   pastaj dhe vetëm për boshet.
   RREGULL NDËRTIMOR: të gjitha modelet këtu janë ASCII të pastër dhe matohen mbi tekst
   të FOLDUAR (`norm` / `normSoft` / `foldKeep`: ë→e, ç→c). Ndërrrimi me diakritike
   (shih ## 75: `[ée]` e shkruar gabim si `é`) hesht pa gabim — prandaj roja
   `act-eval.mjs` e ndalon: asnjë kark jo-ASCII në literal regex, përveç vetë funksioneve
   të shtrirjes. */
/** Shuma/numri: «45 000», «1.245.500», «45mijë», «1,2 milion», «2.5 miliard». */
function numOf(t) {
    const re = /(\d{1,3}(?:[ .]\d{3})+|\d+(?:[.,]\d{1,2})?)(?:\s*(mij[e]?|mil[iy]+|mn|mnj|mlrd|miliard[e]?))?\b/g;
    let best = null, mm;
    while ((mm = re.exec(t))) {
        let v = Number(mm[1].replace(/[ .]/g, "").replace(",", "."));
        if (!Number.isFinite(v) || v <= 0)
            continue;
        const u = mm[2] || "";
        if (/miliard|mlrd/.test(u))
            v *= 1e9;
        else if (/mil[iy]/.test(u))
            v *= 1e6;
        else if (u)
            v *= 1e3;
        if (best === null || v > best)
            best = v;
    }
    return best === null ? null : r2(best);
}
function curOf(t) {
    if (/(euro|eur)/.test(t))
        return { code: "EUR", said: true };
    if (/(dollar|usd)/.test(t))
        return { code: "USD", said: true };
    if (/(leke|all)/.test(t))
        return { code: "ALL", said: true };
    return { code: "ALL", said: false };
}
/** Data në shqip: sot/dje/paradje/nesër, «5.12», «më 3 dhjetor 2026», «muajin e kaluar». */
function dateOf(raw, today) {
    const t = normSoft(raw);
    if (/\bsot\b/.test(t))
        return { date: today, unclear: null };
    if (/\bdje\b|\bdjeve\b/.test(t))
        return { date: shiftDate(today, -1), unclear: null };
    if (/\bparadje\b|\bparadjeve\b/.test(t))
        return { date: shiftDate(today, -2), unclear: null };
    if (/\bneser\b/.test(t))
        return { date: shiftDate(today, 1), unclear: null };
    let m = t.match(/\b(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{2,4}))?\b/);
    if (m && +m[1] <= 31 && +m[2] >= 1 && +m[2] <= 12) {
        const mo = +m[2], d = +m[1];
        const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3])
            : (mo < +today.slice(5, 7) ? +today.slice(0, 4) + 1 : +today.slice(0, 4)); // kaluar → vit tjetër
        const iso = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        return isDate(iso) ? { date: iso, unclear: null } : { date: null, unclear: "datë e pamundur: " + iso };
    }
    m = t.match(/\b(\d{1,2})\s+(janar|shkurt|mars|prill|maj|qershor|korrik|gusht|shtator|tetor|nentor|dhjetor)\b(?:\s*(\d{4}))?/)
        || t.match(/\b(janar|shkurt|mars|prill|maj|qershor|korrik|gusht|shtator|tetor|nentor|dhjetor)\b(?:\s*(\d{4}))?/);
    if (m) {
        const w = m[2] || m[1];
        const mi = MONTHS.findIndex((x) => norm(x) === w);
        if (mi >= 0) {
            const day = m[1] && m[2] ? +m[1] : null;
            const y = m[3] ? +m[3] : (mi + 1 < +today.slice(5, 7) ? +today.slice(0, 4) + 1 : +today.slice(0, 4));
            if (day === null)
                return { date: null, unclear: "u përmend vetëm muaji " + w + ", pa ditë" };
            const iso = `${y}-${String(mi + 1).padStart(2, "0")}-${String(Math.min(31, day)).padStart(2, "0")}`;
            return isDate(iso) ? { date: iso, unclear: null } : { date: null, unclear: "datë e pamundur: " + iso };
        }
    }
    if (/muajin e kaluar/.test(t))
        return { date: lastDayPrevMonth(today), unclear: "«muajin e kaluar» pa ditë → u mor fundi i muajit të kaluar" };
    if (/kete muaj|muajin kete/.test(t))
        return { date: today, unclear: null };
    return { date: null, unclear: null };
}
/** Numri i dokumentit: «fatura 4145», «faturën 4145», «nr. 88/2026», «QIRA-2026-09». */
function invNumOf(raw) {
    const t = normSoft(String(raw || ""));
    let m = t.match(/\b(?:fatura|faturen?|fte|nr\.?|numri|no\.?)\s*[:#-]?\s*([a-z]{0,4}[-/]?\d{1,6}(?:[/-]\d{2,4})?)/);
    if (m)
        return m[1].toUpperCase();
    m = t.match(/\b([a-z]{2,4}-\d{2,6}(?:-\d{2,4})?)\b/i);
    return m ? m[1].toUpperCase() : null;
}
/** Ndarës për emrat: fjalë strukturore të regjistrit (teksti këtu është i folduar). */
const STOP_WORDS = ["nji", "dy", "tre", "kater", "pes", "gjashte", "shtate", "tet", "neune", "dhyjte",
    "totali", "total", "shuma", "shume", "fatura", "fature", "klienti", "klient", "furnitori", "furnitor",
    "arsye", "muaji", "muaj", "sot", "dje", "neser", "paradje", "data", "date", "ora", "ores", "tvsh",
    "leke", "euro", "dollar", "pagesa", "pagese", "dhe", "ku", "qe", "si", "deri", "afati", "afat",
    "skadence", "mire", "eshte", "jan", "ka", "me", "pa", "per", "nga", "ne", "te", "se", "saj", "tij",
    "nipt", "nr", "numri", "regjistro", "krijo", "ndrysho", "hiq", "shto", "anulo", "konfirmo", "pohko",
    "hap", "mbyll", "postuar", "refuzuar", "paguar", "pershkrim", "shenim", "qellim", "kese", "asaj", "onte"];
const STOP_RE = new RegExp("^(?:" + STOP_WORDS.join("|") + ")$", "i");
/* Fjalë-çelës me të mëdha (NIPT/TVSH/…), jo emra të tillë. */
const KEYWORD_CAPS = /^(?:NIPT|TVSH|AL|BYR|LLK|USD|EUR|ALL|PK|PKA|KES|OK|DPT|FIC|IIC)$/;
function cleanName(c) {
    const out = [];
    /* apostrofit s'i mbërrehet goja: «Ç'Ben» lexohet «Ç Ben» — pa këtë hapi do të
       jepte «C’Ben» (shkronja e parë + shenja e murrëzimit që ka ngelur në mes). */
    for (const w of String(c || "").replace(/[’‘`'\u02BC\u02B9]/g, "").replace(/\s+/g, " ").split(" ")) {
        const x = w.replace(/[^\p{L}\p{N}.'’-]/gu, "");
        if (!x)
            continue;
        const f = x.normalize("NFC").replace(/ë/g, "e").replace(/ç/g, "c").toLowerCase();
        if (/^[0-9]+([.,][0-9]+)?$/.test(f) || STOP_RE.test(f) || KEYWORD_CAPS.test(x))
            break;
        out.push(x);
        if (out.length >= 5)
            break;
    }
    return out.join(" ").trim();
}
/** Pala: «për [Emri]», «nga [Emri]», «në emër të [Emri]», NIPT-i. */
function partyOf(raw) {
    const s0 = String(raw || "");
    /* NIPT: 8–22 karaktere. ROJA (e matur 2026-11-26): me `[A-Z0-9]` vetëm dhe me `{6,20}`
       binin NIPT-të 8-shkronjëshe si `L21415019D` — pra të gjithë regjistri ekzistues. */
    const nmt = s0.match(/\bnipt\s*[:#]?\s*([A-Za-z0-9](?:-?[A-Za-z0-9]){7,21})\b/i);
    const nipt = nmt ? (nmt[1] || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 22) : null;
    /* 1) emri brenda thonjëzave — forma më e sigurt që përkthimi zanor e jep. Bëhet PARA
       heqjes së presjeve (thonjtë rrijnë rreth tyre) dhe me apostrofët e hequr; pjesët pas
       të parës lejohen me të vogël, sepse gjinësia u ndryshon shkronjat («Qendra e Mobile»). */
    const QU = String.fromCharCode(34);
    const sq = s0.replace(/[\u201C\u201D\u201E\u00AB\u00BB]/g, QU).replace(/[\u2019\u2018`]/g, "").normalize("NFC");
    const SEG = "[A-Z][\\p{L}\\p{N}.&\\-]*";
    const SEG2 = "[\\p{L}\\p{N}.&\\-]+";
    const q = sq.match(new RegExp(QU + "\\s*(" + SEG + "(?:\\s+" + SEG2 + "){0,3})\\s*" + QU, "gu"));
    const t = foldKeep(s0).replace(/[,;:!?()]+/g, " ").replace(/[\u201C\u201D\u2018\u2019"]/g, " ").replace(/\s+/g, " ");
    if (q) {
        const c = cleanName(foldKeep(q[1]));
        if (c.length > 2)
            return { name: c.slice(0, 88), nipt };
    }
    /* 2) «për [klientin] Emri», «nga Emri», «në emër të Emrit» — emëruesi i rolit dhe
       fjalët lidhëse të gjinisë («e», «s») përjashtohen para emrit, se goja i thotë.
       ROJA e dytë (e matur live 2026-11-26): forma vepruese «regjistro/krijo/shëno
       faturën e Ndërmarrjes X» nuk ka ndjelmë «për», prandaj vepra + emëruesi + gjinësia
       lejohen si parashtesë — pa të, emri i palë humbte dhe drafti mbetej «pa palë». */
    const NOUN = "(?:(?:klient|klientin|klienti|kliente?t?|furnitor|furnitorin|furnitori|furnitore?t?|palen|firmen|firma|kompaninen|kompania|nderrmarrje?n?|llogari?n?|fature?n?|fatures|hyrje?n?|hyrjes|dalje?n?|daljes|shpenzim[i]?|shpenzimit|dorezim|pagese?|pageses|klienti?|klientit|furnitorit|nderrmarrjes|kompanise|firmes)\\s+)*";
    const LIG = "(?:(?:e|s|se|te|sajte)\\s+)?";
    const VERB = "(?:(?:regjistro|regjistroni|krijo|krijoni|sheno|shenoni|vendos|vendose|fut|futni|dergo|ndrysho|ndryshoni|harto)\\s+)?";
    const re = new RegExp("\\b(?:per|nga|ne emer te|per firmen|per kompaninen|pale|" + VERB + ")\\s+"
        + NOUN + LIG + "(" + SEG + "(?:\\s+" + SEG + "){0,4})", "gu");
    let mm;
    while ((mm = re.exec(t))) {
        const from = (mm.index || 0) + mm[0].indexOf(mm[1]);
        const c = cleanName(t.slice(from, from + mm[0].length + 24));
        if (c.length > 2)
            return { name: c.slice(0, 88), nipt };
    }
    return { name: null, nipt };
}
function kindOf(t) {
    if (/(shpenzim|derivate|karburant|qira|rroge?|ujjesjelles|drita|internet|telefon|reklam|marketing|taksa|hipotek|orenta|bankomat)/.test(t))
        return { kind: "expense", why: "fjalë shpenzimi" };
    if (/(blerje|blerjes|furnitor|hyrje mall|arsye blerje|mall per shitje\?)/.test(t) && !/shit[ee]?/.test(t))
        return { kind: "purchase", why: "fjalë blerjeje" };
    if (/(shitje|shitjes|klient|llogari|porosi|dorezim|fature per|arketime)/.test(t))
        return { kind: "sale", why: "fjalë shitjeje" };
    return { kind: "sale", why: "pa shenja blerjeje/shpenzimi → shitje (parazgjedhja e dritës manuale)" };
}
/** TVSH: «pa TVSH 20%» → shuma është pa TVSH; «me TVSH» → shuma e përmendur është totali.
    ROJA (e matur live 2026-11-26): numri pas fjalës «TVSH» është PËRQINDSJE vetëm kur e
    ndjek `%` ose «për qind» — përndryshe «pa TVSH 120 mijë» lexohej si shkalla **12%**
    (14 400 për 120 000, kur duhej 24 000). Pa shkallë të shprehur → asnjë llogaritje:
    TVSH-ja nuk hamendësohet kurrë; mbetet bosh dhe numërohet tek `missing`. */
function rateOf(t) {
    const m = t.match(/tvsh\s+(\d{1,2}(?:[.,]\d+)?)\s*(?:%|per\s+qind)/)
        || t.match(/tvsh\s*(\d{1,2}(?:[.,]\d+)?)\s*%/)
        || t.match(/(\d{1,2}(?:[.,]\d+)?)\s*(?:%|per\s+qind)\s*tvsh/);
    if (!m)
        return null;
    const v = Number(m[1].replace(",", "."));
    return Number.isFinite(v) && v > 0 && v < 100 ? v / 100 : null;
}
/** Shuma që i referohet TVSH-s: hiqet fraksioni i shkallës që `numOf` do ta numëronte. */
function moneyForVat(t) {
    return t
        .replace(/\b(?:pa|me|plus)\s+tvsh\s*(?:\d{1,2}(?:[.,]\d+)?\s*(?:%|per\s+qind))?/g, " ")
        .replace(/\btvsh\s*(?:\d{1,2}(?:[.,]\d+)?\s*(?:%|per\s+qind))?/g, " ")
        .replace(/\b\d{1,2}(?:[.,]\d+)?\s*(?:%|per\s+qind)\s*tvsh\b/g, " ");
}
function vatOf(t) {
    const rate = rateOf(t);
    const incl = /me\s+tvsh|tvsh\s+e\s+perfshire|gjithsej\s+me|total\s+me\s+tvsh/.test(t);
    const bare = numOf(moneyForVat(t));
    if (rate === null)
        return { wo: bare, vat: null, total: bare, incl: false };
    if (bare === null)
        return { wo: null, vat: null, total: null, incl };
    if (incl) {
        const wo = r2(bare / (1 + rate));
        return { wo, vat: r2(bare - wo), total: bare, incl: true };
    }
    return { wo: bare, vat: r2(bare * rate), total: r2(bare * (1 + rate)), incl: false };
}
function statusOf(t) {
    if (/(refuzo|refuzuar|hedh poshte|ansullo|jo kjo fature|s e pranoj|pa vlere)/.test(t))
        return { status: "rejected", danger: "Dokumenti do shënohej i refuzuar. A je i sigurt që dëshiron ta refuzosh?" };
    if (/(postoje|postuar|postone|aprov|mirato|e miratuar|fatoje)/.test(t))
        return { status: "posted", danger: null };
    return { status: "review", danger: null };
}
function itemsOf(raw, wo) {
    const t = foldKeep(String(raw || "")).replace(/\s+/g, " ");
    const m = t.match(/\b(\d+(?:[.,]\d+)?)\s*(njesi|copa|pes|kg|gram|litra?|m2|metra?|kuti|pallet)\b(?:\s*(?:per|me|@)\s*(\d[\d .,]*))?/i);
    if (!m)
        return [];
    const qty = Number(m[1].replace(",", "."));
    if (!(qty > 0))
        return [];
    const priceM = m[3] ? numOf(norm(m[3])) : null;
    const unit = priceM !== null ? priceM : (wo !== null ? r2(wo / qty) : null);
    const after = t.slice((m.index || 0) + m[0].length, (m.index || 0) + m[0].length + 44)
        .replace(/^[\s.,;:-]+/, "").split(/\s+(?:per|me|pa|plus|total|tvsh|deri|ne)\b/i)[0].trim();
    const nm = (after || (t.match(/\b(?:per|me)\s+([A-Z][\p{L}]{3,24}(?:-[A-Z0-9]{2,8})?)/u) || [])[1] || "Vije nga zëri").slice(0, 120);
    return [{ name: nm, qty, unit_price: unit, line_total: unit !== null ? r2(unit * qty) : wo }];
}
/** Draft nga transkripti. `filled` shëndon burimin e ç'do vlere (rojë kundër shpikjes). */
function parseLocal(text, today) {
    const raw = String(text || "").slice(0, MAX_T);
    const t = norm(raw);
    const filled = {}, unclear = [], skipped = [];
    const kind = kindOf(t);
    const dt = dateOf(raw, today);
    const cur = curOf(t);
    const vat = vatOf(t);
    const p = partyOf(raw);
    const st = statusOf(t);
    const inv = invNumOf(raw);
    const items = itemsOf(raw, vat.wo);
    const dl = t.match(/(?:derit?\s*(?:me\s*)?|afat[iy]?\s*(?:i\s*)?(?:pageses)?\s*(?:derit?\s*)?(?:me\s*)?|skadence\s*(?:me\s*)?|mbyllet\s*(?:me\s*)?)(\d{1,2}(?:\s*(?:[.\/-]\d{1,2}){1,2}|\s*[a-z]{3,10})?(?:\s*\d{4})?)/i);
    const pd = t.match(/(?:paguar|pagesuar|u\s+marre|eshte\s+marre|u\s+krye|u\s+hetuar)\s+(?:me\s+|nga\s+|ne\s+)?([0-9a-z.,\/ -]{3,26})/i);
    const nt = foldKeep(raw).match(/(?:per shenim|shenim(?:i)?|arsye(?:ja)?|per qellim)\s*[:\-]?\s*(.{6,160})/i);
    const draft = {
        kind: kind.kind, source: "manual", status: st.status,
        inv_num: inv || "", date: dt.date || "",
        counterparty_name: p.name || "", counterparty_nipt: p.nipt || "", country: "AL",
        total_wo_vat: vat.wo, vat: vat.vat, total: vat.total, currency_code: cur.code,
        paid: /(?:ska|jo|pa|endej|nuk|ende)\s+(?:e\s+)?paguar|e\s+papaguar/.test(t) ? false : /(?:esht|u)\s+(?:paguar|marre|krye|hetuar)|\bpaguar\b|\bpagesuar\b/.test(t),
        paid_at: "", pay_deadline: "", note: nt ? nt[1].trim().replace(/[\s.,;:]+$/, "").slice(0, 400) : "",
        items,
    };
    filled.kind = "rregull";
    if (dt.date)
        filled.date = "rregull";
    if (inv)
        filled.inv_num = "rregull";
    if (p.name)
        filled.counterparty_name = "rregull";
    if (p.nipt)
        filled.counterparty_nipt = "rregull";
    if (vat.wo !== null) {
        filled.total_wo_vat = "rregull";
        filled.total = "rregull";
    }
    if (vat.vat !== null)
        filled.vat = "rregull";
    if (cur.said)
        filled.currency_code = "rregull";
    if (st.status !== "review")
        filled.status = "rregull";
    if (nt)
        filled.note = "rregull";
    if (dl) {
        const g = dateOf(dl[1], today);
        if (g.date) {
            draft.pay_deadline = g.date;
            filled.pay_deadline = "rregull";
        }
    }
    if (pd) {
        const g = dateOf(pd[1], today);
        if (g.date) {
            draft.paid_at = g.date;
            draft.paid = true;
            filled.paid_at = "rregull";
            filled.paid = "rregull";
        }
    }
    const TRIG = {
        "orë": /\bor[ee]?n?\b|\bore\b|\d{1,2}:\d{2}\b|\bme\s+(?:ora|o\.)\s*\d/i,
        "prioritet": /\bprioritet|\burgjenc|\be rendes/i,
        "përgjegjës": /\bp[ee]rgjegj|\bcakto(?:ja)?\s+(?:person|punonj|pyet)/i,
        "kategori": /\bkategor/i,
        "adresë": /\badres/i,
        "titull": /\btitull/i,
        "përshkrim": /\bp[ee]rshkrim/i,
    };
    const t2 = normSoft(raw); // orët «14:30» humbasin dy-punktin në `norm`, prandaj këtu duhet tekst i papërlyer
    for (const k of Object.keys(TRIG)) {
        if (TRIG[k].test(t) || TRIG[k].test(t2))
            skipped.push(k + " — " + NOT_IN_SCHEMA[k]);
    }
    if (!dt.date)
        unclear.push(dt.unclear || "data mungon (p.sh. «më 3 dhjetor» ose «sot»)");
    if (vat.vat === null && vat.wo !== null)
        unclear.push("TVSH s'u përmend → regjistrohet pa TVSH (vat 0)");
    if (!p.name && /(?:fature|shpenzim|blerje)/.test(t))
        unclear.push("palën s'e gjeta (emri i klientit/furnitorit)");
    return { draft, filled, unclear, skipped };
}
/* ── modeli: vetëm shton mbi bazën vendosëse; pa çelës = asnjë dëm, asnjë 500 ── */
const SYS_ACT = "Je program që nxj fusha nga transkripti i folur në shqip, për regjistrimin e një dokumenti në një sistem fiskal. "
    + "Ktheh VETËM një objekt JSON me këta çelës (tjerët ndalohen): kind(sale|purchase|expense), status(posted|review|rejected), "
    + "inv_num, date(YYYY-MM-DD), counterparty_name, counterparty_nipt, total_wo_vat, vat, total, currency_code(ALL|EUR|USD), "
    + "paid(true|false), pay_deadline, note. Cdo vlere qe nuk thuhet shprehimisht lejo ta mungose — MOS SHPIK. "
    + "Ora, prioriteti, pergjegjesi, adresa dhe kategoria nuk ekzistojne ne ketu: per to kthehe me \"skipped\" arsyeine. Numra pa presje dhjetore.";
async function llmAsk(sys, user) {
    const url = env("LLM_API_URL"), key = env("LLM_API_KEY");
    if (!url || !key)
        return null;
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tm = ctrl ? setTimeout(() => { try {
        ctrl.abort();
    }
    catch { /* injorohet */ } }, LLM_MS) : null;
    try {
        const r = await fetch(url.replace(/\/+$/, "") + "/chat/completions", {
            method: "POST", signal: ctrl ? ctrl.signal : undefined,
            headers: { "content-type": "application/json", authorization: "Bearer " + key },
            body: JSON.stringify({
                model: envGet("LLM_MODEL") || "gpt-4o-mini", temperature: 0, max_tokens: 700,
                messages: [{ role: "system", content: sys }, { role: "user", content: user }],
            }),
        });
        if (!r.ok)
            return null;
        const o = (await r.json().catch(() => ({})));
        const c = ((o.choices || [])[0] || {});
        const txt = String((c.message || {}).content || "").trim()
            .replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
        if (!txt)
            return null;
        const j = JSON.parse(txt);
        return j && typeof j === "object" ? j : null;
    }
    catch {
        return null;
    }
    finally {
        if (tm)
            clearTimeout(tm);
    }
}
/** Rrjedha e redaktimit: bazat e draftit të mëparshëm ruhen; ZËSHTOHEN vetëm fushat që
    transkripti i ri i prek me siguri (`filled`). Pa këtë, «bëje 90 mijë» do t\u2019i humbte pala. */
function mergeBase(base, next, filled) {
    const keys = Object.keys(base || {});
    if (!keys.length)
        return next;
    const out = { ...base };
    for (const k of Object.keys(next)) {
        if (k === "company_id" || k === "id" || k === "_ua")
            continue;
        if (!filled[k])
            continue;
        out[k] = next[k];
    }
    if (base.id)
        out.id = base.id;
    if (base._ua)
        out._ua = base._ua;
    return out;
}
/** Bashkimi: forcat e rregullave (numra/data) mbeten; modeli mbush vetëm boshet. */
function mergeLLM(draft, filled, j) {
    const take = (k, ok) => {
        if (filled[k])
            return;
        const v = j[k];
        if (v === undefined || v === null || v === "")
            return;
        if (!ok(v))
            return;
        draft[k] = v;
        filled[k] = "model";
    };
    take("kind", (v) => KINDS.includes(String(v)));
    take("status", (v) => STATES.includes(String(v)));
    take("currency_code", (v) => ["ALL", "EUR", "USD"].includes(String(v).toUpperCase()));
    take("inv_num", (v) => /^[\w/.-]{1,24}$/.test(String(v)));
    take("counterparty_name", (v) => String(v).trim().length > 2 && String(v).trim().length < 90);
    take("counterparty_nipt", (v) => /^[A-Za-z0-9]{5,20}$/.test(String(v)));
    take("note", (v) => String(v).length > 3 && String(v).length < 400);
    take("total_wo_vat", (v) => (num(v) || 0) >= 0);
    take("vat", (v) => (num(v) || 0) >= 0);
    take("total", (v) => (num(v) || 0) >= 0);
    take("date", (v) => isDate(String(v)));
    take("pay_deadline", (v) => isDate(String(v)));
    take("paid_at", (v) => isDate(String(v)));
    if (j.paid === true && !filled.paid) {
        draft.paid = true;
        filled.paid = "model";
    }
}
/* ── pastrimi final para shkrimit (lista e mbyllur e fushave) ────────────────── */
function sanitize(draftIn) {
    const draft = draftIn || {};
    const d = {}, fixed = [];
    d.kind = KINDS.includes(String(draft.kind)) ? String(draft.kind) : "sale";
    d.status = STATES.includes(String(draft.status)) ? String(draft.status) : "review";
    d.source = "manual";
    const inv = String(draft.inv_num || "").trim().replace(/[^\w./-]/g, "").slice(0, 24);
    if (inv)
        d.inv_num = inv;
    if (isDate(String(draft.date || "")))
        d.date = String(draft.date);
    const name = String(draft.counterparty_name || "").replace(/\s+/g, " ").trim().slice(0, 88);
    if (name)
        d.counterparty_name = name;
    const nipt = String(draft.counterparty_nipt || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 20);
    if (nipt)
        d.counterparty_nipt = nipt;
    d.country = ["AL", "XK", "MK", "ME", "RS", "GR"].includes(String(draft.country || "").toUpperCase()) ? String(draft.country).toUpperCase() : "AL";
    d.currency_code = ["ALL", "EUR", "USD"].includes(String(draft.currency_code || "").toUpperCase()) ? String(draft.currency_code).toUpperCase() : "ALL";
    let wo = num(draft.total_wo_vat), vat = num(draft.vat), tot = num(draft.total);
    if (vat === null)
        vat = 0;
    if (wo === null && tot !== null) {
        wo = r2(tot - (vat > 0 ? Math.min(vat, tot) : 0));
        if (vat > 0 && tot > vat)
            fixed.push("pa TVSH u llogarit nga totali");
    }
    if (wo !== null) {
        if (wo < 0) {
            wo = Math.abs(wo);
            fixed.push("shuma negative u mor si vlerë absolute");
        }
        vat = Math.max(0, vat);
        const need = r2(wo + vat);
        // dokumenti ka check |pa_TVSH + TVSH - total| < 1 → totali ndjek gjithmonë mbledhjen
        if (tot === null || Math.abs(tot - need) >= 1) {
            if (tot !== null && Math.abs(tot - need) >= 1)
                fixed.push("totali u rregullua (pa TVSH + TVSH)");
            tot = need;
        }
        d.total_wo_vat = r2(wo);
        d.vat = r2(vat);
        d.total = r2(tot);
    }
    else if (tot !== null) {
        // u tha vetëm totali: me TVSH e përmendur → zbret; pa të → gjithçka pa TVSH
        const hasVat = vat !== null && vat > 0;
        const wo2 = r2(hasVat ? tot / (1 + vat / tot) : tot);
        d.total_wo_vat = wo2;
        d.vat = r2(hasVat ? tot - wo2 : 0);
        d.total = r2(tot);
        fixed.push(hasVat ? "pa TVSH u llogarit nga totali" : "TVSH 0 (s'u përmend)");
    }
    if (draft.paid === true || draft.paid === "true")
        d.paid = true;
    if (isDate(String(draft.paid_at || ""))) {
        d.paid_at = String(draft.paid_at);
        d.paid = true;
    }
    if (isDate(String(draft.pay_deadline || "")))
        d.pay_deadline = String(draft.pay_deadline);
    const note = String(draft.note || "").replace(/\s+/g, " ").trim().slice(0, 400);
    if (note)
        d.note = note;
    if (UUID_RE.test(String(draft.id || "")))
        d.id = String(draft.id);
    /* Korrigjimi fiskal ekziston vërtet në regjistër (`corr_type`, `corr_of`) — kalohet
       vetëm si etiketë e sigurt, sepse `put_document` i merr (0014:91). Pa to, një
       refuzim do të shkruante statusin pa treguar se dokumenti u zëvendësua. */
    /* Regjistri lejon VETËM `nk` | `nd` me shkronja të vogla (documents_corr_type_check,
       e matur 2026-11-26: `NK` kthente 400) → normalizojmë në bashkësinë e lejuar. */
    const ct = String(draft.corr_type || "").toLowerCase().replace(/[^a-z]/g, "");
    if (ct === "nk" || ct === "nd")
        d.corr_type = ct;
    if (UUID_RE.test(String(draft.corr_of || "")))
        d.corr_of = String(draft.corr_of);
    const cid = String(draft.company_id || "").trim();
    if (UUID_RE.test(cid))
        d.company_id = cid;
    const items = Array.isArray(draft.items) ? draft.items
        .filter((x) => x && typeof x === "object" && String(x.name || "").trim())
        .slice(0, 40)
        .map((x) => ({ name: String(x.name).slice(0, 120), qty: num(x.qty), unit_price: num(x.unit_price), line_total: num(x.line_total) })) : [];
    if (items.length)
        d.items = items;
    const missing = [];
    if (d.id) {
        /* Ndryshim (patch): `put_document` shkruan `coalesce(excluded.x, d.x)` — fusha që
           s'përmendet ruhet nga rreshti, prandaj redaktimi i statusit/shënimit s'duhet të
           kërkojë ripërsëritjen e numrit, datës dhe shumës (e matur live 2026-11-26:
           «refuso faturën X» bllokohej me «mungon: numri i faturës»). Kërkohet vetëm që
           ndryshimi të ekzistojë dhe të mos shuhet dokumenti pa konfirmim të dytë. */
        if (Object.keys(d).length <= 2)
            missing.push("asnjë ndryshim s'u tha");
        if (!d.status)
            d.status = "review";
    }
    else {
        if (!d.inv_num)
            missing.push("numri i faturës (put_document e kërkon)");
        if (!d.date)
            missing.push("data (issue_date, e detyrueshme)");
        if (!d.counterparty_name)
            missing.push("emri i palës");
        if (d.total_wo_vat === undefined)
            missing.push("shuma");
    }
    const danger = d.status === "rejected"
        ? "Dokumenti do shënohej i refuzuar. A je i sigurt që dëshiron ta refuzosh?" : null;
    return { d, missing, danger, fixed };
}
function fieldList(d) {
    const out = [];
    for (const k of ["kind", "status", "inv_num", "date", "counterparty_name", "counterparty_nipt", "total_wo_vat", "vat", "total", "currency_code", "paid", "paid_at", "pay_deadline", "note"]) {
        const v = d[k];
        if (v === undefined || v === "" || v === null)
            continue;
        let show = v;
        if (typeof v === "boolean")
            show = v ? "po" : "jo";
        else if (typeof v === "number")
            show = money(v) + (d.currency_code === "ALL" ? " lekë" : " " + String(d.currency_code));
        else if (k === "kind")
            show = kindSq(v);
        else if (k === "status")
            show = stateSq(v);
        else if (k === "date" || k === "paid_at" || k === "pay_deadline")
            show = sqDate(String(v));
        out.push({ k, label: FIELD_LABEL[k] || k, value: show });
    }
    const items = Array.isArray(d.items) ? d.items : [];
    if (items.length)
        out.push({ k: "items", label: "Vijat", value: items.length + " vije: " + items.slice(0, 3).map((x) => String(x.name) + " × " + String(x.qty)).join(", ") });
    return out;
}
function summaryOf(d) {
    const head = d.kind === "expense" ? "Shpenzim" : d.kind === "purchase" ? "Faturë blerjeje" : "Faturë shitje";
    const bits = [head + ' për "' + String(d.counterparty_name || "pa palë") + '"'];
    if (d.inv_num)
        bits.push("numër " + d.inv_num);
    if (d.date)
        bits.push("datë " + sqDate(String(d.date)));
    if (d.total_wo_vat !== undefined)
        bits.push(money(num(d.total_wo_vat)) + " " + (d.currency_code === "ALL" ? "lekë" : String(d.currency_code)) + " pa TVSH");
    if (num(d.vat))
        bits.push("TVSH " + money(num(d.vat)));
    if (d.total !== undefined)
        bits.push("total " + money(num(d.total)) + " " + (d.currency_code === "ALL" ? "lekë" : String(d.currency_code)));
    bits.push("statusi " + stateSq(d.status));
    if (d.paid)
        bits.push("e paguar");
    if (d.pay_deadline)
        bits.push("me afat " + sqDate(String(d.pay_deadline)));
    if (d.note)
        bits.push('shënim "' + String(d.note).slice(0, 80) + '"');
    return bits.join(", ");
}
/* Fusha që s'kanë rëndësi për konfirmimin: `corr_type`/`replace_items` i vendos
   vetë porta (ose klienti pas korrigjimit) dhe `parse` s'mund t'i kthejë kurrë,
   prandaj një draft me to nuk duhet të dështojë me "drafti ndryshoi" (i matur
   live 2026-11-26: refuzimi me `corr_type: nk` merrte 409 para se të shkruante). */
const TOKEN_SKIP = ["corr_type", "corr_of", "replace_items", "_ua", "company_id"];
async function tokenOf(uid, d) {
    const canon = JSON.stringify(Object.keys(d).filter((k) => !TOKEN_SKIP.includes(k)).sort()
        .reduce((a, k) => { a[k] = d[k]; return a; }, {}));
    try {
        return (await sha256Hex(new TextEncoder().encode(uid + "|" + canon).buffer)).slice(0, 16);
    }
    catch {
        return "pa-token";
    }
}
/* ── audit i asistentës + mbrojtje nga dërgimi i dyfishtë ───────────────────── */
const DONE = new Map();
function doneGet(k) {
    const v = DONE.get(k);
    if (!v)
        return null;
    if (Date.now() - v.at > 15 * 60 * 1000) {
        DONE.delete(k);
        return null;
    }
    return v.res;
}
function doneSet(k, res) {
    if (DONE.size > 400) {
        const first = DONE.keys().next().value;
        if (first)
            DONE.delete(first);
    }
    DONE.set(k, { at: Date.now(), res });
}
async function audit(sb, uid, cid, action, payload) {
    const row = { actor: uid, company_id: cid, action, payload };
    const a = await sb.from("audit_log").insert(row);
    if (a.error) {
        const b = await adminClient().from("audit_log").insert(row);
        return b.error ? "refuzuar" : "ok(reserve)";
    }
    return "ok";
}
function pickCompany(caller, want) {
    const ids = Object.keys(caller.roles);
    if (want)
        return UUID_RE.test(want) ? { cid: want, err: null } : { cid: null, err: "company_id duhet të jetë uuid" };
    if (ids.length === 1)
        return { cid: ids[0], err: null };
    return { cid: null, err: "ke " + ids.length + " kompani anëtarësie — dërgo company_id që të mos hamendësoj" };
}
/* Pohimi i thjeshtë. Refuzimet janë jashtë qëllimisht: «jo», «anulo», «ndrysho» s'janë
   leje për të shkruar — rruga e tyre është dega e redaktimit, jo ekzekutimi. */
const AFFIRM = /^(po|po e|ok|ok2|keso|ashtu|1|nje|konfirmo|pohko|afato|yes|confirm)$/;
async function handle(req) {
    let caller;
    try {
        caller = await authorize(req);
    }
    catch (e) {
        const x = e;
        return json({ ok: false, rejected: (x && x.message ? String(x.message) : "autorizim i munguar").slice(0, 160) }, (x && x.status) || 401);
    }
    if (caller.isService || !caller.userId)
        return json({ ok: false, rejected: "veprimet me zë kërkojnë përdorues me sesion (jo cron/shërbës)" }, 403);
    const uid = String(caller.userId);
    const raw = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    let body = {};
    try {
        body = (await req.json());
    }
    catch {
        body = {};
    }
    const op = s(body, "op", "whoami");
    /* `whoami` është lexim identiteti: nuk shkruan asgjë, prandaj s'kërkon kompani të
       zgjedhur — përndryshe përdoruesi me 2+ anësi nuk merr dot as rolin vetë.
       `parse`/`execute` mbeten të rrepta: pa `company_id` kur ka shumë, refuzohet. */
    const pc = pickCompany(caller, s(body, "company_id"));
    const sb = userClient(raw);
    if (op === "whoami") {
        const ids = Object.keys(caller.roles);
        let names = {};
        if (ids.length) {
            try {
                const { data } = await sb.from("companies").select("id,name").in("id", ids);
                for (const r of (data || []))
                    names[String(r.id)] = String(r.name || "").slice(0, 80);
            }
            catch {
                names = {};
            }
        }
        const cid = pc.cid ? String(pc.cid) : "";
        const role = cid ? (caller.roles[cid] || "") : "";
        const ownerSomewhere = ids.some((id) => caller.roles[id] === "owner");
        return json({
            ok: true, role: role || (ownerSomewhere ? "owner (në një kompani)" : ""),
            owner: cid ? role === "owner" : ownerSomewhere,
            can_act: cid ? role === "owner" : ownerSomewhere,
            need_company: pc.err ? true : false,
            gated_by: "roli owner në portë + writable_roles()/RLS në bazë",
            company_id: cid || null, company: names[cid] || null,
            companies: ids.map((id) => ({ id, role: caller.roles[id], name: names[id] || null })),
            writes: ["krijo dokument", "ndrysho dokument", "ndrysho statusin", "shëno pagesë"],
            never: ["fshirje", "SQL i lirë", "shkrim pa konfirmim të shprehur"],
        });
    }
    if (pc.err)
        return json({ ok: false, rejected: pc.err }, 400);
    const cid = String(pc.cid);
    const role = caller.roles[cid] || "";
    /* Cilën kompani prek veprimi? Përdoruesi s'e shkruan kurrë vetë (në konsoliduar vlen
       parrezolucioni i faqes), prandaj emri lexohet nga baza dhe THUHET + SHFAQET — që
       konfirmimi të jetë gjithmonë për kompaninë e saktë, jo për hamendësinë tonë. */
    let coName = "";
    try {
        const { data } = await sb.from("companies").select("name").eq("id", cid).limit(1);
        coName = String((data || [])[0]?.name || "").slice(0, 80);
    }
    catch {
        coName = "";
    }
    const today = todayOf(s(body, "today"));
    if (op === "parse") {
        const transcript = s(body, "transcript").slice(0, MAX_T);
        if (transcript.trim().length < 4)
            return json({ ok: false, rejected: "nuk kuptova asgjë nga dëgjimi (transkript bosh)" }, 400);
        const loc = parseLocal(transcript, today);
        const draft = { ...mergeBase(obj(body, "base"), loc.draft, loc.filled), company_id: cid };
        let via = "lokal";
        if (envGet("LLM_API_KEY") && envGet("NINA_ACT_LLM") !== "off") { /* NINA_ACT_LLM=off → vetëm rregullat */
            const base = obj(body, "base");
            const j = await llmAsk(SYS_ACT, "Sot: " + today + "\nTranskripti: " + transcript
                + (Object.keys(base).length ? "\nDrafti ekzistues (bazë: ndrysho VETËM ç'thongjolla fjalimi): " + JSON.stringify(base) : ""));
            if (j) {
                mergeLLM(draft, loc.filled, j);
                via = "lokal+model";
            }
        }
        const san = sanitize(draft);
        let isEdit = !!san.d.id;
        if (!isEdit && san.d.inv_num) {
            const { data } = await sb.from("documents").select("id, updated_at, status").eq("company_id", cid).eq("inv_num", String(san.d.inv_num)).limit(1);
            const hit = (data || [])[0];
            if (hit) {
                san.d.id = hit.id;
                san.d._ua = hit.updated_at;
                isEdit = true;
            }
        }
        const changed = [];
        const base0 = obj(body, "base");
        for (const k of Object.keys(san.d)) {
            if (k === "company_id" || k === "_ua")
                continue;
            if (Object.keys(base0).length && String(base0[k] === undefined ? "" : base0[k]) === String(san.d[k] === undefined ? "" : san.d[k]))
                continue;
            if (Object.keys(base0).length && !loc.filled[k] && san.d[k] === "")
                continue;
            if (san.d[k] !== undefined && san.d[k] !== "" && san.d[k] !== null)
                changed.push(FIELD_LABEL[k] || k);
        }
        const res = {
            ok: true, via, action: isEdit ? "edit_document" : "create_document",
            draft: san.d, fields: fieldList(san.d), filled: loc.filled, changed,
            missing: san.missing, unclear: loc.unclear, skipped: loc.skipped,
            fixed: san.fixed, danger: san.danger, confirm_required: true,
            token: await tokenOf(uid, san.d), doc_id: san.d.id || null, transcript,
            company_id: cid, company: coName || null,
            summary: summaryOf(san.d),
            say: (coName ? coName + " · " : "") + (isEdit ? "Do ta ndryshoja këtë:" : "Do të regjistroja këtë:")
                + " " + summaryOf(san.d) + ". A dëshiron ta konfirmosh?",
            question: "A dëshiron ta konfirmosh?",
        };
        return json(res);
    }
    if (op === "execute") {
        if (body.confirm !== true)
            return json({ ok: false, rejected: "pa konfirmim të shprehur — asgjë s'u shkrua" }, 403);
        if (role !== "owner")
            return json({ ok: false, rejected: "veprimet me zë i takojnë vetëm Pronarit (roli yt: " + (role || "pa anësi") + ")" }, 403);
        const ans = norm(s(body, "answer", "po"));
        if (ans && !AFFIRM.test(ans))
            return json({ ok: false, rejected: 'përgjigja "' + ans.slice(0, 24) + '" nuk është pohim i qartë' }, 400);
        const san = sanitize(obj(body, "draft"));
        if (san.missing.length)
            return json({ ok: false, rejected: "mungon: " + san.missing.join(", ") + " — drafti s'u dërgua" }, 400);
        /* Rreshti i rrezikut VETËM: kërkesa për konfirmim të dytë s'shkruan asgjë, prandaj
           e paraprinë kontrollin e tokenit — një garë redaktimi në UI s'duhet ta zbehë
           paralajmërimin (i matur live 2026-11-26: draft `status:rejected` me token të vjetër
           dinte 409 pa kërkuar kurrë konfirmimin e dytë). */
        if (san.danger && body.ack !== true)
            return json({ ok: false, need_second: true, rejected: san.danger }, 200);
        if (!san.d.id)
            delete san.d.id;
        const mine = await tokenOf(uid, san.d);
        const want = s(body, "token");
        if (want && want !== mine)
            return json({ ok: false, rejected: "drafti ndryshoi pas konfirmimit — rishikoje para se të veproj" }, 409);
        const dk = uid + "|" + mine;
        const prev = doneGet(dk);
        if (prev)
            return json({ ...prev, deduped: true });
        /* Idempotenca e Qëndrueshme: `DONE` është hartë brenda izoles (fshihet në
           ç'do rinizim), prandaj dy dërgesa pas njëra-tjetrës mund të krijonin dy
           fatura me të njëjtin numër (e matur live 2026-11-26: rreshta=2). Numri i
           faturës është unik në kompani → kontroll këtu, jo në kujtesë. */
        if (!san.d.id && san.d.inv_num) {
            const { data: dup } = await sb.from("documents").select("id, inv_num, updated_at, status")
                .eq("company_id", cid).eq("inv_num", String(san.d.inv_num)).limit(1);
            const hit = (dup || [])[0];
            if (hit)
                return json({ ok: false, conflict: true, existing_id: hit.id,
                    rejected: 'numri "' + san.d.inv_num + '" ekziston tashmë (statusi ' + String(hit.status || "—")
                        + ') — si ndryshim duhet hapur nga ekrani, si të ri ndrysho numrin', }, 409);
        }
        const ua = s(obj(body, "draft"), "_ua") || null;
        const rr = await sb.rpc("put_document", { p_doc: san.d, p_if_updated_at: ua });
        if (rr.error)
            return json({ ok: false, rejected: "baza e refuzoi shkrimin (" + String(rr.error.message || rr.error.code || "gabim").replace(/[<>]/g, "").slice(0, 150) + ")" }, 400);
        const out = rr.data || {};
        if (out.conflict === true)
            return json({ ok: false, conflict: true, rejected: "dikush tjetër e redaktoi më parë — rifresko dhe riprovoni" }, 409);
        const docId = String(out.id || san.d.id || "");
        const g = await audit(sb, uid, cid, "assistant_voice_" + (san.d.id ? "edit" : "create"), {
            transcript: s(body, "transcript").slice(0, 900), action: san.d.id ? "edit_document" : "create_document",
            draft: san.d, confirmed: true, token: mine, via: s(body, "via", "portë"), answer: s(body, "answer", "buton"),
            document_id: docId, skipped: Array.isArray(body.skipped) ? body.skipped : [],
        });
        const res = {
            ok: true, id: docId, action: san.d.id ? "edit_document" : "create_document", status: san.d.status,
            audit: g, conflict: false, fixed: san.fixed,
            say: (san.d.id ? "Ndryshimi u regjistrua: " : "U regjistrua: ") + summaryOf(san.d)
                + (g === "ok" || g === "ok(reserve)" ? " Veprimi ka gjurmë në audit_log." : " (Gjurma në audit_log u refuzua — kontrollo të drejtat.)"),
            action_route: "inbox",
        };
        doneSet(dk, res);
        return json(res);
    }
    return json({ ok: false, rejected: "op i panjohur: " + op + " (whoami|parse|execute)" }, 400);
}
Deno.serve((req) => withCors(req, async (r) => {
    try {
        if (r.method === "GET")
            return json({ ok: true, fn: "nina-act", ops: ["whoami", "parse", "execute"], note: "vetëm POST; asnjë shkrim pa konfirmim" });
        return await handle(r);
    }
    catch (e) {
        const x = e;
        if (x instanceof AuthError)
            return json({ ok: false, rejected: String(x.message).slice(0, 160) }, x.status || 401);
        /* Asnjë Postgres/SQL në trup: vetëm arsye e lexueshme + ndihmë konfigurimi. */
        return json({ ok: false, rejected: "porta s'mundi të përfundojë: " + String(x && x.message || x).slice(0, 140), hint: "sekretet e nevojshme: SUPABASE_URL, SUPABASE_ANON_KEY (LLM_API_* janë opsionale)" }, 503);
    }
}));
