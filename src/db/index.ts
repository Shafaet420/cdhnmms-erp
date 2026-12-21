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

export function markSqlUnavailable(cooldownMs = 30000): void {
  sqlCooldownUntil = Date.now() + cooldownMs;
}

function resolveSslConfig(): pg.PoolConfig['ssl'] {
  const explicit = String(process.env.SQL_SSL || '').trim().toLowerCase();
  const rejectUnauthorized = process.env.SQL_SSL_REJECT_UNAUTHORIZED !== 'false';

  if (explicit === 'true' || explicit === '1') {
    return { rejectUnauthorized };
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
    return { rejectUnauthorized };
  }

  return false;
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
          connectionString: rawDatabaseUrl,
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
    .catch(() => {
      markSqlUnavailable(30000);
    });
}

export function isSqlConnectionError(err: any): boolean {
  const msg = String(err?.message || err?.cause?.message || err || '');
  return (
    msg.includes('SQL_COOLDOWN_ACTIVE') ||
    msg.includes('Connection terminated') ||
    msg.includes('timeout') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ECONNREFUSED') ||
    msg.includes('EPIPE') ||
    msg.includes('Connection closed') ||
    msg.includes('Client has encountered a connection error') ||
    err?.code === 'ECONNRESET' ||
    err?.code === 'ECONNREFUSED' ||
    err?.code === 'ETIMEDOUT' ||
    err?.code === 'ENOTFOUND' ||
    err?.code === '57P01' ||
    err?.code === '57P03' ||
    err?.code === '08001' ||
    err?.code === '08006'
  );
}

/**
 * Logs SQL write errors and rethrows non-connection errors (constraint/type/schema bugs)
 * so the API never falsely returns 200 OK while PostgreSQL rejected the write (preventing split-brain).
 * Allows graceful disk/memory fallback only when PostgreSQL is genuinely unreachable.
 */
export function handleSqlWriteError(context: string, err: any): void {
  const detail = err?.code || err?.message || String(err);
  console.error(`[DB:${context}] SQL write failed:`, detail);
  if (!isSqlConnectionError(err)) {
    throw err;
  }
}

/**
 * Same as handleSqlWriteError, plus invokes an async/sync rollback callback before rethrowing
 * non-connection SQL errors so in-memory/disk caches stay consistent with PostgreSQL.
 */
export async function handleSqlWriteErrorWithRollback(
  context: string,
  err: any,
  rollback?: () => void | Promise<void>
): Promise<void> {
  const detail = err?.code || err?.message || String(err);
  console.error(`[DB:${context}] SQL write failed:`, detail);
  if (!isSqlConnectionError(err)) {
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

/**
 * Executes a database operation with bounded retry and circuit-breaker cooldown
 * on transient connection drops or timeouts (Supabase pooler / cPanel / Cloud SQL safe).
 */
export async function withDbRetry<T = any>(queryFn: () => Promise<T>, maxRetries = 1, delayMs = 300): Promise<T> {
  if (!isSqlAvailable()) {
    throw new Error('SQL_COOLDOWN_ACTIVE');
  }

  let lastError: any;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await queryFn();
      sqlCooldownUntil = 0;
      return result;
    } catch (err: any) {
      lastError = err;
      if (!isSqlConnectionError(err)) {
        throw err;
      }

      if (attempt === maxRetries) {
        markSqlUnavailable(30000);
        throw err;
      }

      await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
    }
  }
  throw lastError;
}



