// Klienti administrativ i funksioneve + tokenët e kompanive.
// (URL-ja e modulit zgjidhet nga shims.d.ts gjatë kontrollit offline.)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { env, tokenFor } from './config.ts';

export function adminClient(): SupabaseClient {
  const e = env();
  return createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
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
export function userClient(jwt: string): SupabaseClient {
  const e = env();
  return createClient(e.SUPABASE_URL, e.SUPABASE_ANON_KEY || e.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { authorization: 'Bearer ' + jwt } },
  });
}
