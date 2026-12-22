import fs from 'fs';
import path from 'path';
import { classifySqlError } from '../db/index.ts';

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

export interface SafeClientErrorResult {
  statusCode: number;
  code: string;
  message: string;
}

/**
 * Classifies server/DB errors into a client-safe HTTP status, short error code,
 * and plain Bangla explanation without exposing paths, stack traces, or raw SQL.
 */
export function classifyClientError(
  err: unknown,
  fallback = 'অভ্যন্তরীণ সার্ভার ত্রুটি ঘটেছে।'
): SafeClientErrorResult {
  const sqlClassified = classifySqlError(err);
  if (sqlClassified) {
    return sqlClassified;
  }

  const rawStatus = Number((err as any)?.statusCode ?? (err as any)?.status);
  const explicitStatus =
    Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599 ? rawStatus : null;
  const rawCode = typeof (err as any)?.code === 'string' ? (err as any).code.trim() : '';
  const explicitCode =
    rawCode && /^[A-Z0-9_]{2,40}$/.test(rawCode)
      ? rawCode
      : explicitStatus === 503
      ? 'DB_CONN_ERR'
      : explicitStatus === 409
      ? 'DB_CONFLICT_ERR'
      : explicitStatus === 400
      ? 'VALIDATION_ERR'
      : explicitStatus === 404
      ? 'NOT_FOUND'
      : explicitStatus === 403
      ? 'FORBIDDEN'
      : explicitStatus === 401
      ? 'UNAUTHORIZED'
      : 'SERVER_ERR';
  const resolvedStatus = explicitStatus ?? (explicitCode === 'DB_CONN_ERR' ? 503 : 500);

  const raw = typeof err === 'string' ? err : (err as any)?.message;
  if (!raw || typeof raw !== 'string') {
    const msg = fallback.includes('[কোড:') ? fallback : `${fallback} [কোড: ${explicitCode}]`;
    return { statusCode: resolvedStatus, code: explicitCode, message: msg };
  }
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.length > 260 ||
    /(\/app\/|\/usr\/|node_modules|at\s+\S+\s+\(|Failed query:|SQL|syntax error|relation\s+"|ECONN|ENOENT|EACCES|EROFS|ENOSPC)/i.test(
      trimmed
    )
  ) {
    const msg = fallback.includes('[কোড:') ? fallback : `${fallback} [কোড: ${explicitCode}]`;
    return { statusCode: resolvedStatus, code: explicitCode, message: msg };
  }
  const finalMsg =
    trimmed.includes('[কোড:')
      ? trimmed
      : `${trimmed} [কোড: ${explicitCode}]`;
  return { statusCode: resolvedStatus, code: explicitCode, message: finalMsg };
}

/**
 * Returns a client-safe error message without exposing filesystem paths,
 * stack traces, or raw database internals.
 */
export function toSafeClientError(err: unknown, fallback = 'অভ্যন্তরীণ সার্ভার ত্রুটি ঘটেছে।'): string {
  return classifyClientError(err, fallback).message;
}

/**
 * Sends a consistent JSON error response using the classified HTTP status, code, and safe message.
 */
export function sendSafeErrorResponse(
  res: { status: (code: number) => { json: (body: any) => any } },
  err: unknown,
  fallback = 'অভ্যন্তরীণ সার্ভার ত্রুটি ঘটেছে।'
) {
  const classified = classifyClientError(err, fallback);
  return res.status(classified.statusCode).json({
    success: false,
    code: classified.code,
    error: classified.message,
  });
}
