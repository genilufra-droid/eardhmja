// Hyrja e modulit http nuk mund të zgjidhet offline: ia lidhim me kontratën
// lokale (types.ts). `deno check` përdor deklarimet reale të supabase-js.
declare module 'https://esm.sh/@supabase/supabase-js@2.45.0' {
  import type { SupabaseLike } from './types.ts';
  export type SupabaseClient = SupabaseLike;
  export function createClient(url: string, key: string, opts?: Record<string, unknown>): SupabaseLike;
}
