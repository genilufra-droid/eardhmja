// ⚠ FILE I GJENERUAR · mos e edito. Burimi: supabase/functions/nina-voice/index.ts + _shared/*.ts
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
// ——— nina-voice/index.ts ———
/**
 * nina-voice — veshë dhe gojë për Ninën (ASR + TTS anash, kur pajisja s'i ka).
 *
 * Pse ekziston: Web Speech API i Chrome/Edge nuk e njeh shqipen — `lang='sq-AL'`
 * del `language-not-supported` (asnjë transkript), prandaj «talk to talk» në
 * shfletues s'bëhet vetë. Ky funksion e çon audion te ofruesi OpenAI-compatible
 * që përdoret tashmë për model gjuhe (`LLM_API_URL` + `LLM_API_KEY`), dhe kthen
 * tekstin (ASR) ose audion (TTS). Pa këto sekrete: 503 me emrat e saktë të
 * çelësave — një pamundësi duhet thënë, jo të duket sikur «s'u gjegj».
 *
 *   POST { op:'asr', audio:'<base64>', mime?, lang? }  → { ok, text, ms, model }
 *   POST { op:'tts', text, voice?, format? }           → audio/mpeg (binar)
 *   GET                                                 → 405
 *
 * Hyrja: vetëm me JWT të përdoruesit (`verify_jwt: true` + `authorize()`), dhe
 * asnjëherë nuk ruan audio: kalon një herë nga Edge Runtime te ofruesi.
 */
const MAX_AUDIO_B64 = 12_000_000; // ≈ 8.5 MB audio (3 min wav 16k / ~1 min webm)
const MAX_TEXT = 1200;
const get = (k) => {
    try {
        return Deno.env.get(k) || '';
    }
    catch {
        return '';
    }
};
function b64ToBytes(s) {
    const clean = String(s || '').replace(/^data:[^,]*,/, '').replace(/\s+/g, '');
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++)
        out[i] = bin.charCodeAt(i);
    return out;
}
const extOf = (mime) => (/wav|wave/i.test(mime) ? 'wav' : /ogg/i.test(mime) ? 'ogg' : /mp3|mpeg/i.test(mime) ? 'mp3' :
    /mp4|m4a/i.test(mime) ? 'm4a' : 'webm');
/* ── dy dialekte TTS në një derë ───────────────────────────────────────────────────
   Kontrata me faqen s'ndryshon (POST {op:'tts',text,voice,format,speed}), por ofruesit
   flasin dy gjuhë:
     · OpenAI dhe portat e përputhshme (Groq, Together, vLLM): `POST <base>/audio/speech`
       → binar MP3.
     · Google Gemini TTS: `POST <host>/v1beta/models/<model>:generateContent` me
       `responseModalities:["AUDIO"]` → base64 **PCM i papërpunuar** (pa kokë WAV).
   Udhëzuesi i operatorit (Axhenda Online) përdor të dytin — pa degën «gemini» këtu,
   `TTS_MODEL=gemini-2.5-flash-preview-tts` do të binte në 404 te /audio/speech, dhe
   Nina do të dëgjonte vetë silencin. Prandaj zbulimi bëhet nga emri i modelit/URL. */
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
/** Gemini 3.x TTS flet «Interactions API» (`POST /v1beta/interactions`): trupi ka
    `input` + `response_format` + `generation_config.speech_config`, kurse forma e
    vjetër (`…/models/<model>:generateContent` me `responseModalities`) është e
    2.5-ses — e cilës Google e shkëputi më 2026-11-17. Një klient që vendos
    `TTS_MODEL=gemini-3.8-flash-tts` s'duhet të marrë 404 vetëm sepse mielli
    i kaluar e dërgonte tek porta tjetër. */
function geminiModern(model) {
    return /^gemini-[3-9]/i.test(String(model || ''));
}
function ttsKind(url, model) {
    const p = (get('TTS_PROVIDER') || '').toLowerCase();
    if (p === 'gemini' || p === 'google')
        return 'gemini';
    if (p === 'openai' || p === 'groq' || p === 'azure')
        return 'openai';
    return (/googleapis\.com|generativelanguage/i.test(url) || /^gemini[-.]/i.test(model)) ? 'gemini' : 'openai';
}
/* Kuota e ofruesit e kthyer në gjë të dobishme: «Rate limit exceeded … (limit: 10
   requests per day on Free Tier). Please retry in 13h35m» lexohet këtu si minuta,
   që faqja (a) t'ja thotë klientit dhe (b) të mos e rishpërthejë kuotën me thirrje
   që s'mund të dalin dot gjatë dritares. */
function quotaInfo(status, msg) {
    const m = String(msg || '');
    if (status !== 429 && !/rate limit|per day on Free Tier/i.test(m))
        return null;
    const hh = /(\d+)\s*h(ours?)?\s*(\d+)?/i.exec(m);
    const mm = /(\d+)\s*m(in)?/i.exec(m);
    const mins = hh ? Number(hh[1]) * 60 + (hh[2] ? Number(hh[2]) : 0) : (mm ? Number(mm[1]) : 60);
    return {
        quota: true, retryAfterMin: mins,
        hint: 'Kuota falas e ofruesit të zërit u mbarua për sot (Google AI Studio: 10 '
            + 'kërkesë/ditë për gemini-3.8-flash-tts; Groq për dëgjim: 2 000/ditë). Deri atëherë '
            + 'Nina flet me zërin e pajisjes — ose aktivizo pagesën te aistudio.google.com '
            + '(shih https://ai.dev/rate-limit). Riprovo pas ' + mins + ' minutash.',
    };
}
/** Kokë WAV 44-bajtëshe: Gemini kthen PCM 16-bit mono, shfletuesi lyp kontejner. */
function pcmToWav(pcm, rate, channels = 1) {
    const out = new Uint8Array(44 + pcm.byteLength);
    const dv = new DataView(out.buffer);
    const tag = (off, t) => { for (let i = 0; i < 4; i++)
        out[off + i] = t.charCodeAt(i); };
    tag(0, 'RIFF');
    dv.setUint32(4, 36 + pcm.byteLength, true);
    tag(8, 'WAVE');
    tag(12, 'fmt ');
    dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true);
    dv.setUint16(22, channels, true);
    dv.setUint32(24, rate, true);
    dv.setUint32(28, rate * channels * 2, true);
    dv.setUint16(32, channels * 2, true);
    dv.setUint16(34, 16, true);
    tag(36, 'data');
    dv.setUint32(40, pcm.byteLength, true);
    out.set(pcm, 44);
    return out;
}
Deno.serve((req) => withCors(req, async (r) => {
    if (r.method !== 'POST')
        return json({ error: 'vetëm POST (op: asr | tts)' }, 405);
    try {
        await authorize(r);
    }
    catch (e) {
        return json({ error: e.message }, e.status ?? 401);
    }
    let body = {};
    try {
        body = (await r.json());
    }
    catch {
        return json({ error: 'trupi s’është JSON' }, 400);
    }
    const op = String(body.op || '').toLowerCase();
    const key = get('LLM_API_KEY') || get('STT_API_KEY');
    const base = (get('STT_API_URL') || get('LLM_API_URL')).replace(/\/+$/, '');
    if (!key || !base) {
        return json({
            ok: false,
            error: 'ASR/TTS s’është i konfiguruar: mungojnë LLM_API_KEY dhe LLM_API_URL (ose STT_API_URL/STT_API_KEY).',
            hint: 'supabase secrets set LLM_API_KEY=… LLM_API_URL=https://…/v1 LLM_MODEL=… STT_MODEL=… '
                + 'TTS_PROVIDER=gemini TTS_MODEL=… TTS_VOICE=… · Groq (kyç falas te console.groq.com/keys): '
                + 'LLM_API_URL=https://api.groq.com/openai/v1 · STT_MODEL=whisper-large-v3; '
                + 'Gemini TTS (kyç te aistudio.google.com/apikey): TTS_MODEL=gemini-3.8-flash-tts · '
                + 'TTS_VOICE=Kore — shqipja ("Tosk Albanian") është vetëm te Flash, jo te '
                + 'Flash-Lite; `gemini-2.5-flash-preview-tts` u shkëput më 2026-11-17 · '
                + 'TTS_API_URL: leje bosh (merret GEMINI_BASE)',
            fallback: op === 'asr' ? 'përdor fushën e tekstit (mikrofoni i shfletuesit s’e njeh shqipen)' : 'zëri i pajisjes (speechSynthesis) mbetet i vlefshëm',
        }, 503);
    }
    if (op === 'asr') {
        const b64 = String(body.audio || '');
        if (b64.length < 320)
            return json({ ok: false, error: 'audio e shkurtër (provoni të flisni më gjatë)' }, 400);
        if (b64.length > MAX_AUDIO_B64)
            return json({ ok: false, error: 'kalon ' + Math.round(MAX_AUDIO_B64 / 1e6) + ' MB — ndajeni në copa' }, 413);
        const mime = String(body.mime || 'audio/webm');
        const t0 = Date.now();
        try {
            const fd = new FormData();
            const bytes = b64ToBytes(b64);
            fd.append('file', new Blob([bytes.buffer], { type: mime }), 'nina.' + extOf(mime));
            fd.append('model', get('STT_MODEL') || 'whisper-1');
            fd.append('language', String(body.lang || 'sq'));
            // klienti i dërgueshëm (dok-u i bisedës) sjell fjalorin e plotë të biznesit;
            // pa të mbetet lista bazë. Whisper e përdor `prompt` si anshmëri orthografie.
            fd.append('prompt', (String(body.prompt || '').trim().slice(0, 224))
                || 'Shqip standard, numra dhe data; terminologji: TVSH, faturë, xehë, stok, BYR.');
            const res = await fetch(base + '/audio/transcriptions', {
                method: 'POST', headers: { authorization: 'Bearer ' + key }, body: fd,
            });
            const o = (await res.json().catch(() => ({})));
            if (!res.ok)
                return json({ ok: false, error: 'ofruesi ' + res.status + ': ' + String(o.error || o.message || '').slice(0, 200) }, 502);
            const text = String(o.text || '').trim();
            return json({ ok: true, text, ms: Date.now() - t0, model: get('STT_MODEL') || 'whisper-1', lang: String(body.lang || 'sq') });
        }
        catch (err) {
            return json({ ok: false, error: 'ASR: ' + String(err.message || err).slice(0, 160) }, 502);
        }
    }
    if (op === 'tts') {
        const text = String(body.text || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
        if (!text)
            return json({ ok: false, error: 'teksti bosh' }, 400);
        const model = get('TTS_MODEL') || 'tts-1';
        const ttsUrl = (get('TTS_API_URL') || '').replace(/\/+$/, '');
        const url = ttsUrl || base;
        const kind = ttsKind(url, model);
        const t0 = Date.now();
        try {
            if (kind === 'gemini') {
                // `voice` nga faqja fiton mbi TTS_VOICE (klonimi/zoimi i zërit zgjidhet aty);
                // Gemini i pranon emrat e paracaktuar: Kore, Puck, Charon, Fenrir, Zephyr, …
                const voice = String(body.voice || get('TTS_VOICE') || 'Kore');
                /* Shtëpia e Gemini: `TTS_API_URL` vetëm kur operatori e vendosi vetë; përndryshe
                   Google. Baza e ASR-së (sot Groq) s'është Google — me çelësat e parë realë
                   (2026-11-26) kjo këtu dha: «Unknown request URL: POST /openai/v1/v1beta/
                   interactions». Pra adresa merret nga Google kur e tregon ajo vetë, ose merret
                   GEMINI_BASE — kurrë te ofruesi i dëgjimit. */
                const gh = ttsUrl || (/generativelanguage\.googleapis\.com/i.test(url) ? url : '');
                const vbeta = gh ? (/\/v1beta\/?$/.test(gh) ? gh : gh + '/v1beta') : GEMINI_BASE;
                const modern = geminiModern(model);
                const gkey = get('TTS_API_KEY') || key;
                const endpoint = modern ? vbeta + '/interactions'
                    : vbeta + '/models/' + encodeURIComponent(model) + ':generateContent';
                /* 3.x e mban `text` si transkript të fjalëpërfjellë: udhëzimet e tonit
                   s'hyjnë aty (përndryshe Nina i lexon me zë), por te `speech_metadata.style`. */
                const style = get('TTS_STYLE') || 'clear and informative, steady pace';
                const payload = modern
                    ? {
                        model,
                        input: [{
                                type: 'user_input',
                                content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style }] }],
                            }],
                        // `audio/l16` → PCM i pastër 24 kHz, që koka WAV të vendoset këtu (faqja
                        // merr `audio/wav`); nëse preferohet WAV i gatshëm, vendos TTS_RAW=wav.
                        response_format: get('TTS_RAW') === 'wav'
                            ? { type: 'audio', mime_type: 'audio/wav', sample_rate: 24000 }
                            : { type: 'audio', mime_type: 'audio/l16', sample_rate: 24000 },
                        generation_config: { speech_config: [{ voice }] },
                    }
                    : {
                        contents: [{ parts: [{ text }] }],
                        generationConfig: { responseModalities: ['AUDIO'], temperature: 0.4 },
                        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
                    };
                const res = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'content-type': 'application/json', 'x-goog-api-key': gkey },
                    body: JSON.stringify(payload),
                });
                const o = (await res.json().catch(() => ({})));
                if (!res.ok) {
                    const e = o.error;
                    const em = String((e && e.message) || '').slice(0, 200);
                    const q = quotaInfo(res.status, em);
                    return json({
                        ok: false,
                        error: 'Gemini TTS ' + res.status + (modern ? ' (interactions)' : '') + ': ' + em,
                        ...(q || {}),
                    }, q ? 429 : 502);
                }
                /* Audio-ja: te 3.x është `steps[].content[]` (item `audio` me `data` base64),
                   te 2.5 `candidates[].content.parts[].inlineData`. */
                let dataB64 = '';
                let mime = '';
                if (modern) {
                    const steps = Array.isArray(o.steps) ? o.steps : [];
                    for (let i = steps.length - 1; i >= 0 && !dataB64; i--) {
                        const st = steps[i] || {};
                        if (st.type && String(st.type) !== 'model_output')
                            continue;
                        const cs = Array.isArray(st.content) ? st.content : [];
                        for (let j = cs.length - 1; j >= 0; j--) {
                            const it = cs[j] || {};
                            if (it.type === 'audio' && it.data) {
                                dataB64 = String(it.data);
                                mime = String(it.mime_type || '');
                                break;
                            }
                        }
                    }
                }
                else {
                    const cand = (o.candidates || [])[0];
                    const parts = ((cand?.content)?.parts) || [];
                    const inline = parts.map((x) => x.inlineData).find((d) => d && d.data);
                    if (inline) {
                        dataB64 = String(inline.data);
                        mime = String(inline.mimeType || 'audio/L16;codec=pcm;rate=24000');
                    }
                }
                if (!dataB64) {
                    return json({
                        ok: false,
                        error: 'Gemini TTS: pa audiokare (' + (modern ? 'steps' : 'blocks') + '='
                            + JSON.stringify((o.promptFeedback || o.blockReason || o.status || '')).slice(0, 120) + ')',
                    }, 502);
                }
                const rate = Number((/rate=(\d+)/.exec(mime) || [0, '24000'])[1]) || 24000;
                const raw = b64ToBytes(dataB64);
                // `/wav` në `mime` do të thotë se ofruesi e paketoi vetë → dërgohet siç është.
                const buf = /wav/i.test(mime) ? raw : pcmToWav(raw, rate);
                return new Response(buf.buffer, {
                    status: 200,
                    headers: {
                        'content-type': 'audio/wav', 'content-length': String(buf.byteLength),
                        'x-nina-tts': 'gemini:' + model + ':' + voice, 'x-nina-ms': String(Date.now() - t0),
                        'cache-control': 'no-store', 'access-control-allow-origin': '*',
                    },
                });
            }
            const tkey = get('TTS_API_KEY') || key;
            const res = await fetch(url + '/audio/speech', {
                method: 'POST',
                headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tkey },
                body: JSON.stringify({
                    model, voice: String(body.voice || get('TTS_VOICE') || 'alloy'),
                    input: text, response_format: String(body.format || 'mp3'), speed: Number(body.speed || 1.05),
                }),
            });
            if (!res.ok) {
                const o = (await res.json().catch(() => ({})));
                const em = String(o.error || o.message || '').slice(0, 200);
                const q = quotaInfo(res.status, em);
                return json({ ok: false, error: 'ofruesi ' + res.status + ': ' + em, ...(q || {}) }, q ? 429 : 502);
            }
            const buf = await res.arrayBuffer();
            const fmt = String(body.format || 'mp3');
            return new Response(buf, {
                status: 200,
                headers: {
                    'content-type': fmt === 'wav' ? 'audio/wav' : 'audio/mpeg',
                    'content-length': String(buf.byteLength),
                    'x-nina-tts': 'openai:' + model, 'x-nina-ms': String(Date.now() - t0),
                    'cache-control': 'no-store',
                    'access-control-allow-origin': '*',
                },
            });
        }
        catch (err) {
            return json({ ok: false, error: 'TTS: ' + String(err.message || err).slice(0, 160) }, 502);
        }
    }
    return json({ ok: false, error: 'op i panjohur: ' + (op || '—') + ' (asr | tts)' }, 400);
}));
