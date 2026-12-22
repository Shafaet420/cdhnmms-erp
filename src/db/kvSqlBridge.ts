import {
  createPool,
  isSqlAvailable,
  isSqlConfigured,
  withDbRetry,
  extractSqlErrorInfo,
} from './index.ts';

let kvTableReady = false;
let kvTableCheckErrorLogged = false;

export async function ensureKvTableReady(options?: { bypassCooldown?: boolean }): Promise<boolean> {
  if (!isSqlConfigured) return false;
  if (!options?.bypassCooldown && !isSqlAvailable()) return false;
  if (kvTableReady) return true;
  const pool = createPool();
  if (!pool) return false;
  try {
    await withDbRetry(
      async () => {
        try {
          await pool.query('SELECT 1 FROM app_kv_store LIMIT 1');
        } catch (probeErr: any) {
          const info = extractSqlErrorInfo(probeErr);
          if (info.codes.includes('42P01')) {
            await pool.query(`
              CREATE TABLE IF NOT EXISTS app_kv_store (
                store_key TEXT PRIMARY KEY,
                payload JSONB NOT NULL,
                updated_at TIMESTAMP DEFAULT NOW()
              );
            `);
            return;
          }
          throw probeErr;
        }
      },
      2,
      300,
      { bypassCooldown: Boolean(options?.bypassCooldown) }
    );
    kvTableReady = true;
    kvTableCheckErrorLogged = false;
    return true;
  } catch (err: any) {
    if (!kvTableCheckErrorLogged) {
      kvTableCheckErrorLogged = true;
      const info = extractSqlErrorInfo(err);
      console.warn('[kvSqlBridge] app_kv_store probe/DDL failed:', info.primaryCode || info.primaryMessage);
    }
    return false;
  }
}

export interface KvStrictReadResult<T = unknown> {
  ok: boolean;
  found: boolean;
  value: T | null;
  error?: unknown;
}

/**
 * Strictly reads a KV JSON entry with retry and cooldown bypass so cold-boot hydration
 * can reliably distinguish between "DB reachable & key absent" vs "DB unreachable".
 */
export async function readSqlKvJsonStrict<T = unknown>(
  storeKey: string,
  options?: { bypassCooldown?: boolean }
): Promise<KvStrictReadResult<T>> {
  if (!isSqlConfigured) {
    return { ok: true, found: false, value: null };
  }
  const bypassCooldown = options?.bypassCooldown !== false;
  try {
    const ready = await ensureKvTableReady({ bypassCooldown });
    if (!ready) {
      const err: any = new Error('ডাটাবেজ সংযোগ সাময়িকভাবে বিচ্ছিন্ন থাকায় পূর্বের সংরক্ষিত তথ্য লোড করা যায়নি। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন। [কোড: DB_CONN_ERR]');
      err.code = 'DB_CONN_ERR';
      err.statusCode = 503;
      return { ok: false, found: false, value: null, error: err };
    }
    const pool = createPool();
    if (!pool) {
      return { ok: false, found: false, value: null };
    }
    const res = await withDbRetry(
      () => pool.query('SELECT payload FROM app_kv_store WHERE store_key = $1 LIMIT 1', [storeKey]),
      2,
      300,
      { bypassCooldown }
    );
    if (!res.rows || res.rows.length === 0) {
      return { ok: true, found: false, value: null };
    }
    return { ok: true, found: true, value: (res.rows[0]?.payload ?? null) as T | null };
  } catch (err: any) {
    const info = extractSqlErrorInfo(err);
    console.warn(`[kvSqlBridge] Strict read failed for "${storeKey}":`, info.primaryCode || info.primaryMessage);
    return { ok: false, found: false, value: null, error: err };
  }
}

/**
 * Reads a persisted JSON payload from PostgreSQL app_kv_store (parameterized query).
 * Returns null gracefully when PostgreSQL is offline or the key does not exist.
 */
export async function readSqlKvJson<T = unknown>(storeKey: string): Promise<T | null> {
  const result = await readSqlKvJsonStrict<T>(storeKey, { bypassCooldown: true });
  return result.ok ? result.value : null;
}

/**
 * Atomically upserts a JSON payload into PostgreSQL app_kv_store (parameterized query).
 * Always bypasses read cooldown and retries transient errors when PostgreSQL is configured.
 * When `options.throwOnSqlError` is true, ANY SQL error (including disconnects) is rethrown.
 */
export async function writeSqlKvJson(
  storeKey: string,
  payload: unknown,
  options?: { throwOnSqlError?: boolean }
): Promise<boolean> {
  if (!isSqlConfigured) return false;
  try {
    const ready = await ensureKvTableReady({ bypassCooldown: true });
    if (!ready) {
      const err: any = new Error('ডাটাবেজ সংযোগ সাময়িকভাবে বিচ্ছিন্ন থাকায় তথ্য সংরক্ষণ করা যায়নি। অনুগ্রহ করে কয়েক সেকেন্ড পর আবার চেষ্টা করুন। [কোড: DB_CONN_ERR]');
      err.code = 'DB_CONN_ERR';
      err.statusCode = 503;
      if (options?.throwOnSqlError) {
        throw err;
      }
      return false;
    }
    const pool = createPool();
    if (!pool) return false;
    const serialized = JSON.stringify(payload);
    await withDbRetry(
      () =>
        pool.query(
          `INSERT INTO app_kv_store (store_key, payload, updated_at)
           VALUES ($1, $2::jsonb, NOW())
           ON CONFLICT (store_key)
           DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
          [storeKey, serialized]
        ),
      2,
      300,
      { bypassCooldown: true }
    );
    return true;
  } catch (err: any) {
    const info = extractSqlErrorInfo(err);
    console.error(`[kvSqlBridge] Failed to write "${storeKey}" (${info.primaryCode || 'UNKNOWN'}):`, info.primaryMessage);
    if (options?.throwOnSqlError) {
      throw err;
    }
    return false;
  }
}

