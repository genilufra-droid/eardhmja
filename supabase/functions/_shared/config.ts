// Mjedisi i Edge Function-eve. Gjithçka vjen nga sekrete të Supabase-it
// (Dashboard → Settings → Edge Functions → Secrets); asnjë kyç nuk është në kod.
//
// ND-POSËLMIMI: supabase secrets set EASYPOS_BASE=... SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=...

export interface Env {
  /** p.sh. https://cloud.easypos.al — një bazë për të gjitha NIPT-et.
      **Opsionale**: pa të, `sync-cis`/`ocr-extract` punojnë pa CIS (rruga e brendshme
      e të dhënave + motori lokal i skanerit) — nuk është më arsye për 500. */
  EASYPOS_BASE: string;
  /** tokenët e kompanive: ndarja me presje "c1=<token>,c2=<token>" ose një varg për kompani */
  EASYPOS_TOKENS?: string;
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  /** key publik (anon): për klientin e përdoruesit, ku RLS zbatohet */
  SUPABASE_ANON_KEY?: string;
  /** modeli i vision-it për OCR (opsional; pa të, ocr-extract ruan vetëm skedarin) */
  LLM_API_URL?: string;
  LLM_API_KEY?: string;
  LLM_MODEL?: string;
  /** faqet për thirrje te CIS */
  CIS_PAGE_SIZE?: string;
  /** çelësi i cron-it: vërteton thirrjet automatike (Edg? Jo: JWT i përdoruesit ka rrugën tjetër) */
  CRON_SECRET?: string;
  /** praget e autonomisë për OCR (L2: vetëm besueshmëri e lartë) */
  OCR_MIN_CONFIDENCE?: string;
  OCR_MAX_PAGES?: string;
}

export function env(): Env {
  const get = (k: string, required = true): string => {
    const v = Deno.env.get(k) ?? '';
    if (required && !v) throw new Error(`Mungon sekreti ${k}`);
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
export function tokenFor(tokensRaw: string, key: string, fallback = ''): string {
  for (const part of tokensRaw.split(/[,\n]/)) {
    const [k, v] = part.split('=');
    if (k && v && k.trim().toLowerCase() === key.trim().toLowerCase()) return v.trim();
  }
  return fallback;
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    // `corsHeaders()` KETU, jo vetëm te OPTIONS: pa to, ç'do 400/401/502/503 lexohet nga
    // shfletuesi si «Failed to fetch» (net::ERR_FAILED) — faqja s'e sheh arsyen, dhe
    // Nina hesht pa shpjegim. E matur 2026-11-26 me 429-ën e kuotës së Googles.
    headers: { ...corsHeaders(), 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

/** CORS i lehtë: funksionet thirren nga faqja (Vercel) dhe nga cron-i brenda baze. */
export async function withCors(req: Request, fn: (req: Request) => Promise<Response>): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders() });
  const res = await fn(req);
  // Kokat CORS u shtohen Ç'DO përgjigjeje (edhe ato që ndërtohen me dorë, si audio/WAV),
  // pa i mbivendosur ato që funksioni vendosi vetë.
  const h = new Headers(res.headers);
  const cors = corsHeaders();
  for (const k of Object.keys(cors)) if (!h.has(k)) h.set(k, cors[k]);
  if (!h.has('access-control-expose-headers')) {
    h.set('access-control-expose-headers', 'content-type, x-nina-tts, x-nina-ms, sb-error-code');
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

export function corsHeaders(): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-nina-exec',
    'access-control-allow-methods': 'POST, GET, OPTIONS',
  };
}
