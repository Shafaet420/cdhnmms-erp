import { createPool, isSqlAvailable, isSqlConfigured, isSqlConnectionError } from './index.ts';

let kvTableReady = false;
let kvTableCheckErrorLogged = false;

export async function ensureKvTableReady(): Promise<boolean> {
  if (!isSqlConfigured || !isSqlAvailable()) return false;
  if (kvTableReady) return true;
  const pool = createPool();
  if (!pool) return false;
  try {
    // Check read access first so non-admin DB users (without CREATE privilege on public schema) succeed
    await pool.query('SELECT 1 FROM app_kv_store LIMIT 1');
    kvTableReady = true;
    kvTableCheckErrorLogged = false;
    return true;
  } catch (probeErr: any) {
    // Only attempt DDL fallback when the table genuinely does not exist (PostgreSQL 42P01)
    if (probeErr?.code === '42P01') {
      try {
        await pool.query(`
          CREATE TABLE IF NOT EXISTS app_kv_store (
            store_key TEXT PRIMARY KEY,
            payload JSONB NOT NULL,
            updated_at TIMESTAMP DEFAULT NOW()
          );
        `);
        kvTableReady = true;
        kvTableCheckErrorLogged = false;
        return true;
      } catch (ddlErr: any) {
        if (!kvTableCheckErrorLogged) {
          kvTableCheckErrorLogged = true;
          console.warn('[kvSqlBridge] app_kv_store missing and DDL fallback unavailable:', ddlErr?.code || ddlErr?.message);
        }
        return false;
      }
    }
    if (!kvTableCheckErrorLogged) {
      kvTableCheckErrorLogged = true;
      console.warn('[kvSqlBridge] app_kv_store probe failed:', probeErr?.code || probeErr?.message);
    }
    return false;
  }
}

/**
 * Reads a persisted JSON payload from PostgreSQL app_kv_store (parameterized query).
 * Returns null gracefully when PostgreSQL is offline or the key does not exist.
 */
export async function readSqlKvJson<T = unknown>(storeKey: string): Promise<T | null> {
  try {
    const ready = await ensureKvTableReady();
    if (!ready) return null;
    const pool = createPool();
    if (!pool) return null;
    const res = await pool.query(
      'SELECT payload FROM app_kv_store WHERE store_key = $1 LIMIT 1',
      [storeKey]
    );
    if (!res.rows || res.rows.length === 0) return null;
    return (res.rows[0]?.payload ?? null) as T | null;
  } catch {
    return null;
  }
}

/**
 * Atomically upserts a JSON payload into PostgreSQL app_kv_store (parameterized query).
 * Safe no-op when PostgreSQL is not configured or temporarily unavailable.
 * When `options.throwOnSqlError` is true, non-connection SQL write errors are logged and rethrown.
 */
export async function writeSqlKvJson(
  storeKey: string,
  payload: unknown,
  options?: { throwOnSqlError?: boolean }
): Promise<boolean> {
  try {
    if (!isSqlConfigured || !isSqlAvailable()) return false;
    const ready = await ensureKvTableReady();
    if (!ready) {
      if (options?.throwOnSqlError) {
        throw new Error(`app_kv_store unavailable for key "${storeKey}"`);
      }
      return false;
    }
    const pool = createPool();
    if (!pool) return false;
    await pool.query(
      `INSERT INTO app_kv_store (store_key, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (store_key)
       DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      [storeKey, JSON.stringify(payload)]
    );
    return true;
  } catch (err: any) {
    console.error(`[kvSqlBridge] Failed to write "${storeKey}":`, err?.code || err?.message || err);
    if (options?.throwOnSqlError && !isSqlConnectionError(err)) {
      throw err;
    }
    return false;
  }
}
