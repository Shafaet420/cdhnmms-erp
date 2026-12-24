import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.ts';

const { Pool } = pg;

declare global {
  var _postgresPool: pg.Pool | undefined;
}

const rawDatabaseUrl = String(process.env.DATABASE_URL || '').trim();
const hasDiscreteSqlVars = Boolean(
  process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_PASSWORD && process.env.SQL_DB_NAME
);

export const isSqlConfigured = Boolean(rawDatabaseUrl || hasDiscreteSqlVars);

let sqlCooldownUntil = 0;

export function isSqlAvailable(): boolean {
  return Boolean(isSqlConfigured && db && Date.now() >= sqlCooldownUntil);
}

export function markSqlUnavailable(cooldownMs = 8000): void {
  sqlCooldownUntil = Date.now() + cooldownMs;
}

function resolveSslConfig(): pg.PoolConfig['ssl'] {
  const explicit = String(process.env.SQL_SSL || '').trim().toLowerCase();
  const explicitReject = String(process.env.SQL_SSL_REJECT_UNAUTHORIZED || '').trim().toLowerCase();
  const rawCa = String(process.env.SQL_SSL_CA || '').trim();
  const ca = rawCa ? rawCa.replace(/\\n/g, '\n') : undefined;

  const computeRejectUnauthorized = (defaultStrict: boolean): boolean => {
    if (explicitReject === 'true' || explicitReject === '1') return true;
    if (explicitReject === 'false' || explicitReject === '0') return false;
    return ca ? true : defaultStrict;
  };

  if (explicit === 'true' || explicit === '1') {
    return { rejectUnauthorized: computeRejectUnauthorized(false), ...(ca ? { ca } : {}) };
  }
  if (explicit === 'false' || explicit === '0') {
    return false;
  }

  // Auto-enable TLS for managed remote PostgreSQL providers (Supabase, Neon, Render, sslmode=require)
  // while keeping local Unix sockets (/app/cloudsql/...) and localhost non-SSL.
  const targetHint = `${rawDatabaseUrl} ${process.env.SQL_HOST || ''}`.toLowerCase();
  const isUnixSocket = String(process.env.SQL_HOST || '').trim().startsWith('/');
  if (
    !isUnixSocket &&
    (targetHint.includes('supabase.co') ||
      targetHint.includes('supabase.com') ||
      targetHint.includes('neon.tech') ||
      targetHint.includes('render.com') ||
      targetHint.includes('sslmode=require') ||
      targetHint.includes('sslmode=verify'))
  ) {
    // Managed cloud poolers (e.g. Supabase) often present intermediate/custom CA chains not in Node's default bundle.
    return { rejectUnauthorized: computeRejectUnauthorized(false), ...(ca ? { ca } : {}) };
  }

  return false;
}

function sanitizeConnectionStringForSsl(urlStr: string, sslConfig: pg.PoolConfig['ssl']): string {
  if (!urlStr || !sslConfig) return urlStr;
  try {
    const parsed = new URL(urlStr);
    // Avoid pg-connection-string overriding our explicit Pool ssl config with strict sslmode defaults
    if (parsed.searchParams.has('sslmode')) {
      parsed.searchParams.delete('sslmode');
      return parsed.toString();
    }
  } catch {
    // Preserve raw connection string if URL parsing fails
  }
  return urlStr;
}

function parseBoundedInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(Math.round(parsed), min), max);
}

export const createPool = () => {
  if (!isSqlConfigured) {
    return undefined as unknown as pg.Pool;
  }
  if (!global._postgresPool) {
    const connectTimeoutMs = parseBoundedInt(process.env.SQL_CONNECT_TIMEOUT_MS, 10000, 1500, 60000);
    const queryTimeoutMs = parseBoundedInt(process.env.SQL_QUERY_TIMEOUT_MS, 20000, 3000, 120000);
    const poolMax = parseBoundedInt(process.env.SQL_POOL_MAX, 5, 1, 20);
    const sslConfig = resolveSslConfig();

    const basePoolConfig: pg.PoolConfig = {
      max: poolMax,
      connectionTimeoutMillis: connectTimeoutMs,
      query_timeout: queryTimeoutMs,
      idleTimeoutMillis: 20000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      maxUses: 75,
      ssl: sslConfig,
    };

    const poolConfig: pg.PoolConfig = rawDatabaseUrl
      ? {
          ...basePoolConfig,
          connectionString: sanitizeConnectionStringForSsl(rawDatabaseUrl, sslConfig),
        }
      : {
          ...basePoolConfig,
          host: process.env.SQL_HOST,
          user: process.env.SQL_USER,
          password: process.env.SQL_PASSWORD,
          database: process.env.SQL_DB_NAME,
          port: process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432,
        };

    global._postgresPool = new Pool(poolConfig);

    global._postgresPool.on('error', () => {
      // Idle client connection errors are automatically recycled by node-postgres
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = isSqlConfigured && pool ? drizzle(pool, { schema }) : (null as any);

// Non-blocking startup probe so the first user request never hangs on an unreachable SQL host
if (isSqlConfigured && pool) {
  pool
    .connect()
    .then((client) => {
      client.release();
      sqlCooldownUntil = 0;
    })
    .catch((probeErr: any) => {
      const info = extractSqlErrorInfo(probeErr);
      console.warn('[DB:startup] Initial PostgreSQL probe failed:', info.primaryCode || info.primaryMessage);
      markSqlUnavailable(8000);
    });
}

export interface UnwrappedSqlErrorInfo {
  codes: string[];
  messages: string[];
  combinedMessage: string;
  primaryCode: string;
  primaryMessage: string;
}

/**
 * Recursively unwraps DrizzleQueryError / pg error chains (err -> cause -> cause)
 * so PostgreSQL error codes and Node network/TLS errors are never masked by Drizzle's wrapper.
 */
export function extractSqlErrorInfo(err: any): UnwrappedSqlErrorInfo {
  const codes: string[] = [];
  const messages: string[] = [];
  const seen = new Set<any>();
  let cur: any = err;
  let depth = 0;

  while (cur && depth < 5 && !seen.has(cur)) {
    seen.add(cur);
    if (typeof cur === 'string') {
      if (cur.trim()) messages.push(cur.trim());
      break;
    }
    const codeVal = cur?.code || cur?.errno;
    if (typeof codeVal === 'string' && codeVal.trim() && !codes.includes(codeVal.trim())) {
      codes.push(codeVal.trim());
    }
    if (typeof cur?.message === 'string' && cur.message.trim()) {
      messages.push(cur.message.trim());
    }
    if (typeof cur?.detail === 'string' && cur.detail.trim()) {
      messages.push(cur.detail.trim());
    }
    cur = cur?.cause || cur?.originalError || cur?.error;
    depth += 1;
  }

  const primaryCode = codes[0] || '';
  const specificMsg =
    messages.find((m) => !m.startsWith('Failed query:')) || messages[0] || String(err || '');

  return {
    codes,
    messages,
    combinedMessage: messages.join(' | '),
    primaryCode,
    primaryMessage: specificMsg,
  };
}

const TRANSIENT_SQL_CODES = new Set([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ECONNABORTED',
  'EPIPE',
  '08000',
  '08001',
  '08003',
  '08004',
  '08006',
  '08P01',
  '57P01',
  '57P02',
  '57P03',
  '53300',
]);

const SSL_ERROR_CODES = new Set([
  'SELF_SIGNED_CERT_IN_CHAIN',
  'DEPTH_ZERO_SELF_SIGNED_CERT',
  'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'CERT_HAS_EXPIRED',
  'ERR_TLS_CERT_ALTNAME_INVALID',
]);

export function isSqlConnectionError(err: any): boolean {
  const { codes, combinedMessage } = extractSqlErrorInfo(err);
  if (codes.some((c) => TRANSIENT_SQL_CODES.has(c))) {
    return true;
  }
  return (
    combinedMessage.includes('SQL_COOLDOWN_ACTIVE') ||
    combinedMessage.includes('Connection terminated') ||
    combinedMessage.includes('Connection closed') ||
    combinedMessage.includes('Client has encountered a connection error') ||
    /timeout|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|EPIPE|ENOTFOUND|socket hang up|too many clients|MaxClientsInSessionMode|remaining connection slots/i.test(
      combinedMessage
    )
  );
}

export interface ClassifiedSqlError {
  statusCode: number;
  code: string;
  message: string;
}

/**
 * Classifies PostgreSQL / Drizzle / TLS / Pooler errors into safe, user-facing Bangla messages
 * with short diagnostic codes (never exposing raw SQL, hostnames, or credentials).
 */
export function classifySqlError(err: any): ClassifiedSqlError | null {
  const { codes, combinedMessage } = extractSqlErrorInfo(err);
  const hasCode = (set: Set<string> | string[]) => {
    const target = Array.isArray(set) ? new Set(set) : set;
    return codes.some((c) => target.has(c));
  };

  if (
    hasCode(SSL_ERROR_CODES) ||
    /self-signed certificate|unable to verify the first certificate|no pg_hba\.conf|sslmode|TLS|SSL connection/i.test(
      combinedMessage
    )
  ) {
    return {
      statusCode: 503,
      code: 'DB_SSL_ERR',
      message: 'ডাটাবেস SSL সিকিউরিটি সংযোগে সমস্যা হয়েছে। অনুগ্রহ করে সার্ভার SSL কনফিগারেশন যাচাই করুন। [কোড: DB_SSL_ERR]',
    };
  }

  if (hasCode(['42P01']) || /relation\s+"[^"]+"\s+does not exist/i.test(combinedMessage)) {
    return {
      statusCode: 503,
      code: 'DB_SCHEMA_ERR',
      message: 'ডাটাবেস টেবিল এখনো প্রস্তুত নয়। অনুগ্রহ করে ডাটাবেস স্কিমা পুশ (db:push) সম্পন্ন করুন। [কোড: DB_SCHEMA_ERR]',
    };
  }

  if (
    hasCode(['28P01', '28000', '3D000']) ||
    /password authentication failed|Tenant or user not found|database\s+"[^"]+"\s+does not exist/i.test(
      combinedMessage
    )
  ) {
    return {
      statusCode: 503,
      code: 'DB_AUTH_ERR',
      message: 'ডাটাবেস অথেনটিকেশন বা DATABASE_URL কনফিগারেশনে ত্রুটি রয়েছে। [কোড: DB_AUTH_ERR]',
    };
  }

  if (hasCode(['ETIMEDOUT', '57014']) || /timeout|timed out|statement timeout|Query read timeout/i.test(combinedMessage)) {
    return {
      statusCode: 503,
      code: 'DB_TIMEOUT_ERR',
      message: 'ডাটাবেস সাড়া দিতে অতিরিক্ত সময় নিচ্ছে। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন। [কোড: DB_TIMEOUT_ERR]',
    };
  }

  if (isSqlConnectionError(err)) {
    return {
      statusCode: 503,
      code: 'DB_CONN_ERR',
      message: 'ডাটাবেস সংযোগ সাময়িকভাবে বিচ্ছিন্ন রয়েছে। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন। [কোড: DB_CONN_ERR]',
    };
  }

  if (hasCode(['23505']) || /duplicate key value violates unique constraint/i.test(combinedMessage)) {
    return {
      statusCode: 409,
      code: 'DB_CONFLICT_ERR',
      message: 'ডুপ্লিকেট বা সাংঘর্ষিক ডাটা পাওয়া গেছে। পেজ রিলোড করে আবার চেষ্টা করুন। [কোড: DB_CONFLICT_ERR]',
    };
  }

  if (hasCode(['22P02', '23502', '23503', '23514', '22001'])) {
    return {
      statusCode: 400,
      code: 'VALIDATION_ERR',
      message: 'প্রদত্ত তথ্যের ফরম্যাট সঠিক নয় বা প্রয়োজনীয় তথ্য অসম্পূর্ণ। অনুগ্রহ করে যাচাই করুন। [কোড: VALIDATION_ERR]',
    };
  }

  return null;
}

/**
 * Logs unwrapped SQL write errors and rethrows whenever a real SQL database is configured,
 * ensuring production never falsely returns 200 OK while PostgreSQL rejected or missed a write.
 */
export function handleSqlWriteError(context: string, err: any): void {
  const info = extractSqlErrorInfo(err);
  console.error(`[DB:${context}] SQL write failed (${info.primaryCode || 'UNKNOWN'}):`, info.primaryMessage);
  if (isSqlConfigured || !isSqlConnectionError(err)) {
    throw err;
  }
}

/**
 * Same as handleSqlWriteError, plus invokes an async/sync rollback callback before rethrowing
 * so in-memory/disk caches never diverge from PostgreSQL.
 */
export async function handleSqlWriteErrorWithRollback(
  context: string,
  err: any,
  rollback?: () => void | Promise<void>
): Promise<void> {
  const info = extractSqlErrorInfo(err);
  console.error(`[DB:${context}] SQL write failed (${info.primaryCode || 'UNKNOWN'}):`, info.primaryMessage);
  if (isSqlConfigured || !isSqlConnectionError(err)) {
    if (rollback) {
      try {
        await rollback();
      } catch (rbErr: any) {
        console.error(`[DB:${context}] Memory rollback failed:`, rbErr?.message || rbErr);
      }
    }
    throw err;
  }
}

let schemaBootstrapHook: (() => Promise<boolean>) | null = null;

/**
 * Registers an idempotent schema-bootstrap callback invoked automatically if PostgreSQL
 * reports 42P01 (undefined table) before startup seeding finishes.
 */
export function registerSchemaBootstrapHook(hook: () => Promise<boolean>): void {
  schemaBootstrapHook = hook;
}

/**
 * Executes a database operation with bounded exponential retry and circuit-breaker cooldown
 * on transient connection drops or timeouts (Supabase pooler / Render / Cloud SQL safe).
 */
export async function withDbRetry<T = any>(
  queryFn: () => Promise<T>,
  maxRetries = 2,
  delayMs = 300,
  options?: { bypassCooldown?: boolean }
): Promise<T> {
  if (!isSqlConfigured || !db) {
    throw new Error('SQL_COOLDOWN_ACTIVE');
  }
  if (!options?.bypassCooldown && !isSqlAvailable()) {
    throw new Error('SQL_COOLDOWN_ACTIVE');
  }

  let lastError: any;
  let schemaHealAttempted = false;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await queryFn();
      sqlCooldownUntil = 0;
      return result;
    } catch (err: any) {
      lastError = err;
      const errInfo = extractSqlErrorInfo(err);
      const isMissingTable =
        errInfo.codes.includes('42P01') || /relation\s+"[^"]+"\s+does not exist/i.test(errInfo.combinedMessage);
      if (isMissingTable && schemaBootstrapHook && !schemaHealAttempted) {
        schemaHealAttempted = true;
        const healed = await schemaBootstrapHook().catch(() => false);
        if (healed) {
          try {
            const retryResult = await queryFn();
            sqlCooldownUntil = 0;
            return retryResult;
          } catch (retryErr: any) {
            lastError = retryErr;
            if (!isSqlConnectionError(retryErr)) {
              throw retryErr;
            }
          }
        }
      }

      if (!isSqlConnectionError(lastError)) {
        throw lastError;
      }

      if (attempt === maxRetries) {
        markSqlUnavailable(8000);
        throw lastError;
      }

      await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1) * (attempt + 1)));
    }
  }
  throw lastError;
}

/**
 * Mandatory SQL write helper: bypasses read circuit-breaker cooldown so mutations never
 * silently drop to ephemeral disk when a real PostgreSQL database is configured.
 */
export async function withSqlWrite<T = any>(
  queryFn: () => Promise<T>,
  maxRetries = 2,
  delayMs = 300
): Promise<T> {
  return withDbRetry(queryFn, maxRetries, delayMs, { bypassCooldown: true });
}

const ALLOWED_SERIAL_TABLES = new Set([
  'institutions',
  'users',
  'students',
  'teachers',
  'staff',
  'admissions',
  'website_pages',
  'website_notices',
  'website_events',
  'accounting_transactions',
  'fee_invoices',
  'attendance_records',
  'exams',
  'exam_marks',
  'parent_teacher_messages',
]);

/**
 * Wraps a serial-PK INSERT so if PostgreSQL raises a primary-key sequence drift collision (23505),
 * the table's serial sequence is synced to MAX(id) + 1 and the INSERT is retried once safely.
 */
export async function withSequenceHeal<T = any>(
  tableName: string,
  insertFn: () => Promise<T>
): Promise<T> {
  try {
    return await insertFn();
  } catch (err: any) {
    const info = extractSqlErrorInfo(err);
    const isPkDrift =
      ALLOWED_SERIAL_TABLES.has(tableName) &&
      (info.codes.includes('23505') || info.combinedMessage.includes(`${tableName}_pkey`));
    if (!isPkDrift) {
      throw err;
    }
    const activePool = createPool();
    if (!activePool) {
      throw err;
    }
    try {
      await activePool.query(
        `SELECT setval(pg_get_serial_sequence($1, 'id'), COALESCE((SELECT MAX(id) FROM "${tableName}"), 0) + 1, false)`,
        [tableName]
      );
    } catch (healErr: any) {
      console.warn(`[DB:${tableName}] Sequence heal skipped:`, extractSqlErrorInfo(healErr).primaryMessage);
      throw err;
    }
    return await insertFn();
  }
}

let decimalFinanceChecked = false;

/**
 * Idempotently upgrades legacy INTEGER finance amount columns to DOUBLE PRECISION
 * on live Supabase / PostgreSQL instances so decimal Taka (e.g. 500.50) never crashes with 22P02.
 */
export async function ensureDecimalFinanceColumns(): Promise<void> {
  if (!isSqlConfigured || decimalFinanceChecked) return;
  const activePool = createPool();
  if (!activePool) return;
  try {
    const res = await activePool.query(
      `SELECT table_name, column_name, data_type
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND (
           (table_name = 'accounting_transactions' AND column_name = 'amount')
           OR (table_name = 'fee_invoices' AND column_name IN ('total_amount', 'paid_amount', 'due_amount'))
           OR (table_name = 'exam_marks' AND column_name = 'marks')
         )`
    );
    const ALLOWED_TABLES = new Set(['accounting_transactions', 'fee_invoices', 'exam_marks']);
    const ALLOWED_COLUMNS = new Set(['amount', 'total_amount', 'paid_amount', 'due_amount', 'marks']);
    const toUpgrade = (res.rows || []).filter(
      (r: any) => String(r.data_type || '').toLowerCase() === 'integer'
    );
    for (const col of toUpgrade) {
      const tbl = ALLOWED_TABLES.has(col.table_name) ? col.table_name : null;
      const cname = ALLOWED_COLUMNS.has(col.column_name) ? col.column_name : null;
      if (!tbl || !cname) continue;
      await activePool.query(
        `ALTER TABLE "${tbl}" ALTER COLUMN "${cname}" TYPE DOUBLE PRECISION USING "${cname}"::double precision`
      );
    }
    decimalFinanceChecked = true;
  } catch (err: any) {
    const info = extractSqlErrorInfo(err);
    console.warn('[DB:schema] Decimal column check/upgrade skipped:', info.primaryCode || info.primaryMessage);
  }
}




