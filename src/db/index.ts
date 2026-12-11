import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.ts';

const { Pool } = pg;

declare global {
  var _postgresPool: pg.Pool | undefined;
}

export const isSqlConfigured = Boolean(
  process.env.SQL_HOST && process.env.SQL_USER && process.env.SQL_PASSWORD && process.env.SQL_DB_NAME
);

let sqlCooldownUntil = 0;

export function isSqlAvailable(): boolean {
  return Boolean(isSqlConfigured && db && Date.now() >= sqlCooldownUntil);
}

export function markSqlUnavailable(cooldownMs = 120000): void {
  sqlCooldownUntil = Date.now() + cooldownMs;
}

export const createPool = () => {
  if (!isSqlConfigured) {
    return undefined as unknown as pg.Pool;
  }
  if (!global._postgresPool) {
    const poolConfig: pg.PoolConfig = {
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      port: process.env.SQL_PORT ? parseInt(process.env.SQL_PORT, 10) : 5432,
      max: 5,
      connectionTimeoutMillis: 1500,
      idleTimeoutMillis: 30000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 5000,
      maxUses: 75,
      ssl:
        process.env.SQL_SSL === 'true'
          ? { rejectUnauthorized: process.env.SQL_SSL_REJECT_UNAUTHORIZED !== 'false' }
          : false,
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
      markSqlUnavailable(120000);
    });
}

/**
 * Executes a database operation with bounded retry and circuit-breaker cooldown
 * on transient connection drops or timeouts.
 */
export async function withDbRetry<T = any>(queryFn: () => Promise<T>, maxRetries = 0, delayMs = 250): Promise<T> {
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
      const msg = String(err?.message || err?.cause?.message || err || '');
      const isConnectionIssue =
        msg.includes('Connection terminated') ||
        msg.includes('timeout') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ECONNREFUSED') ||
        msg.includes('Connection closed') ||
        msg.includes('Client has encountered a connection error') ||
        err?.code === 'ECONNRESET' ||
        err?.code === 'ECONNREFUSED' ||
        err?.code === 'ETIMEDOUT' ||
        err?.code === '57P01';

      if (!isConnectionIssue) {
        throw err;
      }

      if (attempt === maxRetries) {
        markSqlUnavailable(120000);
        throw err;
      }

      await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
    }
  }
  throw lastError;
}


