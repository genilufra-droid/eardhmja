// Klienti administrativ i funksioneve + tokenët e kompanive.
//
// Shënim arkitekturor: këtu nuk përdoret `@supabase/supabase-js`. Edge runtime-i i
// Supabase-it i zgjidh importet `https://` gjatë kompilimit (pa rrjet) — ç'do funksion
// që importonte esm.sh dështonte me `BOOT_ERROR: Module not found` (e matur 2026-11-28:
// esm.sh · deno.land · jsdelivr · raw.githubusercontent · `jsr:` · `npm:` — të gjitha).
// `createRestClient` (rest.ts) jep të njëjtën sipërfaqe mbi PostgREST/GoTrue me `fetch`,
// prandaj trupi i funksionit del vetë-përmbajtës.
import { createRestClient, type RestClient, type SBUser } from './rest.ts';
import { env, tokenFor } from './config.ts';

export type { RestClient };

export function adminClient(): RestClient {
  const e = env();
  return createRestClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY);
}

export interface CompanyRef { id: string; nipt?: string | null; easypos_token_ref?: string | null }

/**
 * Tokeni i easyPos Cloud për një kompani. Rendi i kërkimit — kolona e vetme që
 * ekziston në `companies` është `easypos_token_ref`, që ruan EMRIN e sekretit,
 * kurrë vetë tokenin (asnjë sekret nuk shkruhet në bazë):
 *   1) EASYPOS_TOKENS me çelës = companies.nipt
 *   2) EASYPOS_TOKENS me çelës = companies.id
 *   3) EASYPOS_TOKENS me çelës = companies.easypos_token_ref
 */
export function easyPosFor(c: CompanyRef): { base: string; token: string } {
  const e = env();
  const raw = e.EASYPOS_TOKENS ?? '';
  const token = tokenFor(raw, String(c.nipt ?? ''),
    tokenFor(raw, c.id, tokenFor(raw, String(c.easypos_token_ref ?? ''), '')));
  return { base: (e.EASYPOS_BASE || '').replace(/\/+$/, ''), token };
}

/**
 * Klient i kufizuar nga JWT i përdoruesit (anon key + Bearer e përdoruesit).
 * Pse: RLS + `security invoker` vlejnë VETËM këtu. Çdo lexim i të dhënave të
 * ndjeshme (p.sh. raporte të bëra me `public.ai_query`) duhet të bëhet me këtë
 * klient, jo me adminClient() — përndryshe shërbyesi bëhet "umbrella" mbi RLS.
 */
export function userClient(jwt: string): RestClient {
  const e = env();
  const key = e.SUPABASE_ANON_KEY || e.SUPABASE_SERVICE_ROLE_KEY;
  // `apikey` = kyçi publik; `authorization` = JWT i përdoruesit. GoTrue refuzon
  // `apikey: <jwt>` („Invalid API key"), ndërsa PostgREST kërkon që të dyta të jenë
  // të ndara — prandaj headerët konstruktohen një nga një, jo me fallback.
  return {
    ...createRestClient(e.SUPABASE_URL, key, { authorization: 'Bearer ' + jwt }),
    auth: {
      getUser: (token?: string) => fetch(e.SUPABASE_URL.replace(/\/+$/, '') + '/auth/v1/user', {
        headers: { apikey: key, authorization: 'Bearer ' + (token || jwt) },
      }).then(async (r) => {
        const t = await r.text();
        // `GET /auth/v1/user` kthen vetë objektin e përdoruesit (PA mbështjellësin
        // `data.user` që përdor supabase-js) — prandaj formati provohas të dyja.
        let u: SBUser | null = null;
        try {
          const j = JSON.parse(t) as { data?: { user?: SBUser }; user?: SBUser } & Partial<SBUser>;
          u = (j && (j as { data?: { user?: SBUser } }).data?.user) || (j && (j as { user?: SBUser }).user) ||
            (j && typeof (j as SBUser).id === 'string' ? (j as SBUser) : null);
        } catch { u = null }
        return r.ok && u && u.id
          ? { data: { user: u }, error: null }
          : { data: { user: null }, error: { message: 'auth ' + r.status + ": përdorues s'u gjet" } };
      }),
    },
  };
}
