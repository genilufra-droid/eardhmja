/**
 * Kontrata minimale e klientit Supabase që përdorim në Edge Functions.
 * Qëllimi: `tsc` të kontrollojë emrat e metodave dhe mënyrën e trajtimit të
 * `error`-it (Supabase i kthen gabimet si vlerë, jo si hedhje), pa varur nga
 * paketat e rrjetit. Në runtime është klienti real i supabase-js v2.
 */
export interface PostgrestError { message: string; code?: string; details?: string; hint?: string }

export interface QueryResult<T = Record<string, unknown>> {
  data: T[] | T | null;
  error: PostgrestError | null;
  count: number | null;
}

export interface TableQuery extends PromiseLike<QueryResult> {
  select(cols?: string): this;
  eq(col: string, val: unknown): this;
  neq(col: string, val: unknown): this;
  in(col: string, vals: readonly unknown[]): this;
  is(col: string, val: null): this;
  gte(col: string, val: unknown): this;
  lte(col: string, val: unknown): this;
  lt(col: string, val: unknown): this;
  gt(col: string, val: unknown): this;
  not(col: string, op: string, val: unknown): this;
  or(expr: string): this;
  order(col: string, opts?: { ascending?: boolean; nullsFirst?: boolean }): this;
  limit(n: number): this;
  single(): this;
  maybeSingle(): this;
  insert(rows: unknown, opts?: { count?: 'exact' }): this;
  upsert(rows: unknown, opts?: { onConflict?: string; count?: 'exact' }): this;
  update(row: unknown): this;
  delete(): this;
}

export interface StorageQuery extends PromiseLike<{ data: { path: string; id?: string } | null; error: PostgrestError | null }> {
  upload(path: string, body: ArrayBuffer | Uint8Array | Blob, opts?: { contentType?: string; upsert?: boolean }): this;
  download(path: string): PromiseLike<{ data: Blob | null; error: PostgrestError | null }>;
  remove(paths: string[]): PromiseLike<{ data: unknown; error: PostgrestError | null }>;
}

export interface SupabaseLike {
  from(table: string): TableQuery;
  rpc(fn: string, args?: Record<string, unknown>): PromiseLike<{ data: unknown; error: PostgrestError | null }>;
  storage: { from(bucket: string): StorageQuery };
  auth: {
    getUser(token?: string): PromiseLike<{ data: { user: { id: string; email?: string | null; app_metadata?: Record<string, unknown> } | null }; error: PostgrestError | null }>;
  };
}

/* ---------- objektet që qarkullojnë mes Edge Function-evet ---------- */
export type CisKind = 'sale' | 'purchase';

export interface Company {
  id: string;
  name: string;
  nipt: string;
  /** EMRI i sekretit (jo vetë tokeni): tokens → EASYPOS_TOKENS sipas NIPT/id/ref */
  easypos_token_ref?: string | null;
  active_activity_id?: string | null;
  [k: string]: unknown;
}

/** rreshti i `documents` si e sheh PostgREST-i (emrat realë të kolonave) */
export interface DocRow {
  company_id: string;
  activity_id: string | null;
  kind: CisKind | 'expense';
  source: 'cis' | 'ocr' | 'email' | 'manual';
  status: 'posted' | 'review' | 'rejected';
  counterparty_id: string | null;
  inv_num: string;
  issue_date: string;
  pay_deadline: string | null;
  total_wo_vat: number;
  vat: number;
  total: number;
  currency_code: string;
  ex_rate: number;
  fic: string | null;
  iic: string | null;
  is_paid: boolean;
  paid_at: string | null;
  confidence: number;
  description: string | null;
  storage_path?: string | null;
  sha256?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
}

export interface SyncSummary {
  from: string;
  to: string;
  companies: number;
  fetched: number;
  inserted: number;
  updated: number;
  review: number;
  skipped: number;
  stockRows: number;
  errors: string[];
  ms: number;
  dryRun: boolean;
}

/** përgjigja e ocr-extract */
export interface OcrResult {
  path: string;
  sha256: string;
  model: string;
  confidence: number;
  fields: Record<string, unknown>;
  fields_low: string[];
  cis_match: { fic: string | null; inv_num: string | null; total: number | null; status: string | null } | null;
  action: 'registered' | 'review' | 'duplicate_in_cis' | 'not_registered';
  doc_id: string | null;
  note: string | null;
}

/** validimi i SQL-së së gjeneruar nga asistenti */
export interface SqlPlan {
  sql: string;
  why: string;
  rejected: string | null;
}
