import fs from 'fs';
import path from 'path';
import { isDemoSeedEnabled } from '../utils/seedPolicy.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const writeQueues = new Map<string, Promise<void>>();

function resolveStorePath(collectionName: string): string {
  const safeName = collectionName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fullPath = path.resolve(DATA_DIR, `db_${safeName}.json`);
  if (!fullPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error(`Invalid persistence collection name: ${collectionName}`);
  }
  return fullPath;
}

/**
 * Synchronously loads a persisted JSON array collection on server startup.
 * Falls back to a shallow clone of `seedData` if the disk store does not exist yet
 * or cannot be parsed.
 */
export function loadCollectionSync<T>(collectionName: string, seedData: T[]): T[] {
  const filePath = resolveStorePath(collectionName);
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as T[];
      }
    }
  } catch (err) {
    console.error(`[PersistentStore] Failed to load ${collectionName}, using seed data:`, err);
  }
  return isDemoSeedEnabled() ? [...seedData] : [];
}

/**
 * Queues an atomic write (`.tmp` -> `rename`) of the collection array to disk.
 * Safe under concurrent writes for the same collection.
 */
export function persistCollectionAsync<T>(collectionName: string, items: T[]): Promise<void> {
  const filePath = resolveStorePath(collectionName);
  const serialized = JSON.stringify(items);
  const prev = writeQueues.get(collectionName) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      try {
        await fs.promises.mkdir(DATA_DIR, { recursive: true });
        const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
        await fs.promises.writeFile(tmpPath, serialized, 'utf-8');
        await fs.promises.rename(tmpPath, filePath);
      } catch (err) {
        console.error(`[PersistentStore] Failed to persist ${collectionName}:`, err);
      }
    });
  writeQueues.set(collectionName, next);
  return next;
}
