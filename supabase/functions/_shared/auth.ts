// Autorizimi i thirrësit për Edge Function-et.
//
// Dy rrugë të ligjshme:
//   · Bearer = JWT i përdoruesit (faqja thërret me sesionin e Supabase Auth)
//     → identiteti verifikohet me auth.getUser(), rolet lexohen nga memberships
//   · Bearer = SERVICE key (cron-i brenda bazës, mjetet automatike)
//     → pritet vetëm kur përputhet me sekretin CRON_SECRET (header-i vetë s'besohet)
//
import { adminClient } from './admin.ts';
import { userClient } from './admin.ts';
import { env } from './config.ts';

export interface Caller {
  userId: string | null;
  isService: boolean;
  /** companyId → role */
  roles: Record<string, string>;
}

const WRITE_OK = new Set(['owner', 'manager', 'accountant', 'warehouse', 'marketing']);

export async function authorize(req: Request): Promise<Caller> {
  const raw = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!raw) throw new AuthError(401, 'Mungon Bearer (jwt i përdoruesit ose svc key)');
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
  if (error || !data?.user) throw new AuthError(401, 'JWT i pavlefshëm' + (error ? `: ${error.message}` : ''));
  const userId = data.user.id;
  const { data: rows, error: e2 } = await sb.from('memberships').select('company_id, role').eq('user_id', userId);
  if (e2) throw new AuthError(500, `memberships: ${e2.message}`);
  const roles: Record<string, string> = {};
  for (const r of rows || []) roles[String(r.company_id)] = String(r.role);
  if (!Object.keys(roles).length) throw new AuthError(403, 'Përdorues pa anëtesi kompanie (memberships bosh)');
  return { userId, isService: false, roles };
}

export class AuthError extends Error {
  status: number;
  constructor(status: number, msg: string) {
    super(msg);
    this.status = status;
  }
}

export function canRead(c: Caller, companyId: string): boolean {
  return c.isService || c.roles[companyId] !== undefined;
}

/** Shkrimi kërkon rol të shkrimit NË ATO kompani që preken (RLS e ndalon sërish). */
export function canWrite(c: Caller, companyIds: string[]): boolean {
  if (c.isService) return true;
  return companyIds.length > 0 && companyIds.every((id) => WRITE_OK.has(c.roles[id] ?? ''));
}

/** Kompanitë që thirrësi i sheh (kur `company_id` mungon). */
export function visibleCompanies(c: Caller): string[] | null {
  return c.isService ? null : Object.keys(c.roles);
}
