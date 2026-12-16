import { createPool, isSqlAvailable, isSqlConfigured } from './index.ts';

let kvTableReady = false;

async function ensureKvTable(): Promise<boolean> {
  if (!isSqlConfigured || !isSqlAvailable()) return false;
  if (kvTableReady) return true;
  try {
    const pool = createPool();
    if (!pool) return false;
    await pool.query(`
      CREATE TABLE IF NOT EXISTS app_kv_store (
        store_key TEXT PRIMARY KEY,
        payload JSONB NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);
    kvTableReady = true;
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads a persisted JSON payload from PostgreSQL app_kv_store (parameterized query).
 * Returns null gracefully when PostgreSQL is offline or the key does not exist.
 */
export async function readSqlKvJson<T = unknown>(storeKey: string): Promise<T | null> {
  try {
    const ready = await ensureKvTable();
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
 */
export async function writeSqlKvJson(storeKey: string, payload: unknown): Promise<boolean> {
  try {
    const ready = await ensureKvTable();
    if (!ready) return false;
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
  } catch {
    return false;
  }
}
