import fs from 'fs';
import path from 'path';

const lockTails = new Map<string, Promise<void>>();

/**
 * Per-key asynchronous mutex (FIFO queue) for serializing read-modify-write
 * operations within a single tenant/resource while allowing different tenants
 * to run in parallel without cross-tenant blocking.
 */
export async function withKeyLock<T>(key: string, task: () => T | Promise<T>): Promise<T> {
  const previousTail = lockTails.get(key) || Promise.resolve();
  let releaseLock!: () => void;
  const currentGate = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });
  const nextTail = previousTail.catch(() => {}).then(() => currentGate);
  lockTails.set(key, nextTail);

  await previousTail.catch(() => {});
  try {
    return await task();
  } finally {
    releaseLock();
    if (lockTails.get(key) === nextTail) {
      lockTails.delete(key);
    }
  }
}

/**
 * Serialized atomic JSON file writer using temp-file + rename so concurrent
 * requests never produce partial or corrupted JSON on disk.
 */
export async function atomicWriteJsonFile(filePath: string, data: unknown): Promise<void> {
  const serialized = JSON.stringify(data, null, 2);
  await withKeyLock(`file:${filePath}`, async () => {
    let tmpPath = '';
    try {
      const dir = path.dirname(filePath);
      await fs.promises.mkdir(dir, { recursive: true });
      tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
      await fs.promises.writeFile(tmpPath, serialized, 'utf-8');
      await fs.promises.rename(tmpPath, filePath);
    } catch (err) {
      if (tmpPath) {
        try {
          await fs.promises.unlink(tmpPath);
        } catch {
          // Ignore cleanup failure
        }
      }
      console.error(`Atomic write failed for ${path.basename(filePath)}:`, err);
      throw err;
    }
  });
}

/**
 * Returns a client-safe error message without exposing filesystem paths,
 * stack traces, or raw database internals.
 */
export function toSafeClientError(err: unknown, fallback = 'অভ্যন্তরীণ সার্ভার ত্রুটি ঘটেছে।'): string {
  const raw = typeof err === 'string' ? err : (err as any)?.message;
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.length > 260 ||
    /(\/app\/|\/usr\/|node_modules|at\s+\S+\s+\(|SQL|syntax error|relation\s+"|ECONN|ENOENT|EACCES)/i.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
