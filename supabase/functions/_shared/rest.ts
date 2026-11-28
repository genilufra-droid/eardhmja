// Klient PostgREST / GoTrue / Storage i ndërtuar mbi `fetch` — PA varësi të jashtme.
//
// Pse ekziston (i matur, 2026-11-28): Edge runtime-i i Supabase-it e zgjidh importet
// `https://` (esm.sh, jsdelivr, deno.land, raw.githubusercontent) GJATË kompilimit
// (paraprakisja `sb-compile-edge-runtime`), dhe atij hapi i mungon rrjeta — ç'do
// `import … from 'https://…'` dështon me `Module not found` → `BOOT_ERROR: Function failed
// to start`. Në të njëjtin proces `fetch` punon (api.github.com · 200 · 278 ms), andaj
// koda jonë bëhet vetë-përmbajtese: e njëjta sjellje që kërkonim nga `@supabase/supabase-js`,
// 90 rreshta mbi PostgREST-in që funksioni e ka për dorë.
//
// Sipërfaqja = saktësisht ajo që përdorin Edge Function-et tona (nga kodit, jo nga imagjinata):
//   from(t).select(cols).eq|neq|gt|gte|lt|lte|like|ilike|in|is.order().limit().maybeSingle()
//   from(t).insert(rows) · .update(patch) · .delete() · .upsert(rows)
//   rpc(emër, param) · storage.from(bucket).download(path) · auth.getUser(jwt)
// Kthimet janë `{ data, error }` (njësi me supabase-js), prandaj thirrësit s'ndryshojnë.

export interface SBError { message: string; code?: string; details?: string; hint?: string }
export interface SBResult<T> { data: T | null; error: SBError | null; count: number | null }

type Verb = 'GET' | 'POST' | 'PATCH' | 'DELETE';
type Single<T> = T extends readonly (infer U)[] ? U : T;

class Builder<T = unknown> implements PromiseLike<SBResult<T>> {
  private params: string[] = [];
  private head: Record<string, string> = {};
  private bodyJson: string | null = null;
  private one = false;
  private nullOne = false;

  constructor(private url: string, auth: Record<string, string>, private verb: Verb, json?: string) {
    this.head = { ...auth };
    if (json != null) { this.bodyJson = json; this.head['content-type'] = 'application/json'; }
  }

  /** `Prefer` shtesë (p.sh. `count=exact`, `return=representation`). */
  prefer(v: string): this { this.head.prefer = join(this.head.prefer, v); return this; }

  /**
   * `.select(cols)` funksionon në dy anët e zinxhirit: para shkrimit përcakton
   * fushat e kthyera, pas `.insert()/.update()/.delete()` kërkon që PostgREST t'i
   * kthejë rreshtat (sjellja e supabase-js).
   */
  select(cols = '*'): this {
    this.params.push('select=' + enc(cols));
    this.head.accept = 'application/json';
    if (this.verb !== 'GET') this.head.prefer = join(this.head.prefer, 'return=representation');
    return this;
  }

  insert(rows: unknown): this { this.verb = 'POST'; this.bodyJson = JSON.stringify(rows); return this; }
  upsert(rows: unknown, opts?: { onConflict?: string }): this {
    this.verb = 'POST';
    this.bodyJson = JSON.stringify(rows);
    this.head.prefer = join(this.head.prefer, 'resolution=merge-duplicates');
    if (opts && opts.onConflict) this.params.push('on_conflict=' + enc(opts.onConflict));
    return this;
  }
  update(patch: unknown): this { this.verb = 'PATCH'; this.bodyJson = JSON.stringify(patch); return this; }
  delete(): this { this.verb = 'DELETE'; return this; }

  eq(k: string, v: unknown): this { return this.f(k, 'eq', v); }
  neq(k: string, v: unknown): this { return this.f(k, 'neq', v); }
  gt(k: string, v: unknown): this { return this.f(k, 'gt', v); }
  gte(k: string, v: unknown): this { return this.f(k, 'gte', v); }
  lt(k: string, v: unknown): this { return this.f(k, 'lt', v); }
  lte(k: string, v: unknown): this { return this.f(k, 'lte', v); }
  like(k: string, v: unknown): this { return this.f(k, 'like', v); }
  ilike(k: string, v: unknown): this { return this.f(k, 'ilike', v); }
  is(k: string, v: null): this { return this.f(k, 'is', v); }
  in(k: string, vs: readonly unknown[]): this { return this.f(k, 'in', '(' + vs.join(',') + ')'); }
  not(k: string, op: string, v: unknown): this { return this.f(k, 'not', op + '.' + String(v)); }

  /** Filter i përbërë PostgREST: `or("a.eq.1,b.eq.2")` (sipërfaqja e `TableQuery` në types.ts). */
  or(expr: string): this { this.params.push('or=' + enc('(' + expr + ')')); return this; }
  and(expr: string): this { this.params.push('and=' + enc('(' + expr + ')')); return this; }

  order(col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }): this {
    const dir = (opts && opts.ascending === false) ? 'desc' : 'asc';
    const nf = opts && opts.nullsFirst === undefined ? '' : (opts!.nullsFirst ? '.nullsfirst' : '.nullslast');
    this.params.push('order=' + enc(col) + '.' + dir + nf);
    return this;
  }

  limit(n: number): this { this.params.push('limit=' + n); return this; }
  range(from: number, to: number): this { this.head.range = from + '-' + to; return this; }
  /** `single()`/`maybeSingle()` ngushtojnë rezultatin nga rreshta në një rresht. */
  single(): Builder<Single<T>> { this.one = true; return this as unknown as Builder<Single<T>>; }
  maybeSingle(): Builder<Single<T>> { this.nullOne = true; return this as unknown as Builder<Single<T>>; }

  private f(k: string, op: string, v: unknown): this {
    this.params.push(enc(k) + '=' + op + '.' + String(v));
    return this;
  }

  then<R1 = SBResult<T>, R2 = never>(
    onf?: ((v: SBResult<T>) => R1 | PromiseLike<R1>) | null,
    rjf?: ((r: unknown) => R2 | PromiseLike<R2>) | null,
  ): PromiseLike<R1 | R2> {
    return this.run().then(onf, rjf);
  }

  private async run(): Promise<SBResult<T>> {
    const qs = this.params.length ? '?' + this.params.join('&') : '';
    const headers: Record<string, string> = { ...this.head };
    if (this.bodyJson != null) headers['content-type'] = 'application/json';
    if (this.one || this.nullOne) headers.accept = 'application/vnd.pgrst.object+json';
    let res: Response;
    try {
      res = await fetch(this.url + qs, {
        method: this.verb, headers, body: this.bodyJson ?? undefined,
      });
    } catch (e) {
      return { data: null, error: { message: 'PostgREST: rrjeta: ' + String((e as Error).message) }, count: null };
    }
    const text = await res.text();
    // `Prefer: count=exact` → PostgREST jep `content-range: 0-9/123`; numri i plotë aty.
    const cr = res.headers.get('content-range') || '';
    const count = cr.indexOf('/') >= 0 ? (Number(cr.split('/')[1]) || null) : null;
    if (!res.ok) {
      const j = safeJson(text) as Partial<SBError> | null;
      const msg = (j && j.message) || res.status + ' ' + res.statusText || text.slice(0, 160);
      return { data: null, error: { message: String(msg), code: j?.code, details: j?.details ?? undefined, hint: j?.hint ?? undefined }, count };
    }
    if (!text) return { data: null, error: null, count };
    const parsed = safeJson(text);
    if (this.nullOne) {
      if (Array.isArray(parsed)) return parsed.length ? { data: parsed[0] as T, error: null, count } : { data: null, error: null, count };
      return { data: parsed as T, error: null, count };
    }
    if (this.one && !Array.isArray(parsed) && parsed && typeof parsed === 'object') return { data: parsed as T, error: null, count };
    return { data: parsed as T, error: null, count };
  }
}

function safeJson(s: string): unknown {
  try { return JSON.parse(s); } catch { return s; }
}
function enc(s: string): string { return encodeURIComponent(s); }
function join(cur: string | undefined, v: string): string { return cur ? cur + ',' + v : v; }

/**
 * Rreshtat dalin `any` — fiks si `@supabase/supabase-js` pa gjenerikë (`from(t).select()`
 * kthen `data: any[]`). Tipizimi bëhet te thirrësi (`as DocRow[]`, `as DocRow`); nëse
 * doim `Record<string, unknown>`, ç'do dekompozim ekzistues do të kërkonte kalime
 * tipesh kurrë nuk mjafton… Pra: një `any` i qëndrueshëm këtu është më i mirë se 40
 * kalime në tre funksione, dhe kontrolli i të dhënave bëhet me validimet (që ekzistojnë).
 */
export type SBRow = any;

export interface RestClient {
  from(table: string): Builder<SBRow[]>;
  rpc(fn: string, params?: Record<string, unknown>): Builder<SBRow>;
  storage: { from(bucket: string): StorageBucket };
  auth: { getUser(jwt?: string): PromiseLike<{ data: { user: SBUser | null }; error: SBError | null }> };
}

export interface SBUser {
  id: string;
  email?: string | null;
  app_metadata?: Record<string, unknown>;
  user_metadata?: Record<string, unknown>;
}

/**
 * `storage.from(bucket)` — një operacion në radhë, si `StorageQuery`: `.upload()` mbetjet
 * të pazgjidhura deri te `await`, ndërsa `.download()`/`.remove()` premtohen menjëherë.
 */
export class StorageBucket {
  private pending: (() => Promise<{ data: { path: string; id?: string } | null; error: SBError | null }>) | null = null;
  constructor(private base: string, private bucket: string, private hdr: () => Record<string, string>) {}
  private obj(path: string): string {
    return this.base + '/storage/v1/object/' + encodeURIComponent(this.bucket) + '/' + path.split('/').map(enc).join('/');
  }
  upload(path: string, body: ArrayBuffer | Uint8Array | Blob, opts?: { contentType?: string; upsert?: boolean }): this {
    this.pending = async () => {
      const headers: Record<string, string> = { ...this.hdr(), 'content-type': (opts && opts.contentType) || 'application/octet-stream' };
      if (opts && opts.upsert) headers['x-upsert'] = 'true';
      try {
        const r = await fetch(this.obj(path), { method: 'POST', headers, body: body as BodyInit });
        const t = await r.text();
        if (!r.ok) return { data: null, error: { message: 'storage ' + r.status + ': ' + t.slice(0, 160) } };
        const j = safeJson(t) as { Id?: string; Path?: string } | null;
        return { data: { path: (j && j.Path) || path, id: j && j.Id ? String(j.Id) : undefined }, error: null };
      } catch (e) {
        return { data: null, error: { message: 'storage: rrjeta: ' + String((e as Error).message) } };
      }
    };
    return this;
  }
  async download(path: string): Promise<{ data: Blob | null; error: SBError | null }> {
    try {
      const r = await fetch(this.obj(path), { headers: this.hdr() });
      if (!r.ok) return { data: null, error: { message: 'storage ' + r.status + ': ' + (await r.text()).slice(0, 160) } };
      return { data: await r.blob(), error: null };
    } catch (e) {
      return { data: null, error: { message: 'storage: rrjeta: ' + String((e as Error).message) } };
    }
  }
  async remove(paths: string[]): Promise<{ data: unknown; error: SBError | null }> {
    try {
      const r = await fetch(this.obj(''), {
        method: 'DELETE', headers: { ...this.hdr(), 'content-type': 'application/json' },
        body: JSON.stringify({ paths }),
      });
      const t = await r.text();
      if (!r.ok) return { data: null, error: { message: 'storage ' + r.status + ': ' + t.slice(0, 160) } };
      return { data: safeJson(t), error: null };
    } catch (e) {
      return { data: null, error: { message: 'storage: rrjeta: ' + String((e as Error).message) } };
    }
  }
  then<R1 = { data: { path: string; id?: string } | null; error: SBError | null }, R2 = never>(
    onf?: ((v: { data: { path: string; id?: string } | null; error: SBError | null }) => R1 | PromiseLike<R1>) | null,
    rjf?: ((r: unknown) => R2 | PromiseLike<R2>) | null,
  ): PromiseLike<R1 | R2> {
    const run = this.pending || (async () => ({ data: null, error: { message: 'storage: pa operacion (upload para await)' } }));
    this.pending = null;
    return run().then(onf, rjf);
  }
}

/** Krijon një klient për `url` me `key` (anon për RLS të përdoruesit, service_role për admin). */
export function createRestClient(url: string, key: string, extraHeaders?: Record<string, string>): RestClient {
  const base = url.replace(/\/+$/, '');
  const auth: Record<string, string> = { apikey: key, authorization: 'Bearer ' + key, ...(extraHeaders || {}) };
  const hdr = () => ({ apikey: key, authorization: (extraHeaders && extraHeaders.authorization) || 'Bearer ' + key });
  return {
      from(table: string) {
      return new Builder(base + '/rest/v1/' + encodeURIComponent(table), auth, 'GET');
    },
    rpc(fn: string, params?: Record<string, unknown>) {
      return new Builder(base + '/rest/v1/rpc/' + encodeURIComponent(fn), auth, 'POST',
        JSON.stringify(params || {})).prefer('return=representation');
    },
    storage: { from(bucket: string) { return new StorageBucket(base, bucket, hdr); } },
    auth: {
      async getUser(jwt?: string) {
        try {
          const r = await fetch(base + '/auth/v1/user', {
            headers: { apikey: key, authorization: 'Bearer ' + (jwt || key) },
          });
          const j = safeJson(await r.text()) as { data?: { user?: SBUser } } | null;
          const user = j && j.data && j.data.user ? j.data.user : null;
          if (!r.ok || !user) return { data: { user: null }, error: { message: "auth " + r.status + ": përdorues s'u gjet" } };
          return { data: { user }, error: null };
        } catch (e) {
          return { data: { user: null }, error: { message: 'auth: rrjeta: ' + String((e as Error).message) } };
        }
      },
    },
  };
}
