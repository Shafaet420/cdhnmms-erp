import { db, isSqlConfigured, withSqlWrite, withSequenceHeal } from './index.ts';
import { users } from './schema.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';

interface FallbackUserRecord {
  id: number;
  uid: string;
  email: string;
  createdAt: string;
}

const memoryUsers: FallbackUserRecord[] = loadCollectionSync<FallbackUserRecord>('users', []);

async function upsertMemoryUser(uid: string, email: string): Promise<FallbackUserRecord> {
  const existingIdx = memoryUsers.findIndex((u) => u.uid === uid);
  if (existingIdx >= 0) {
    memoryUsers[existingIdx] = { ...memoryUsers[existingIdx], email };
    await persistCollectionAsync('users', memoryUsers);
    return memoryUsers[existingIdx];
  }
  const nextId = memoryUsers.reduce((m, u) => Math.max(m, Number(u.id) || 0), 0) + 1;
  const created: FallbackUserRecord = {
    id: nextId,
    uid,
    email,
    createdAt: new Date().toISOString(),
  };
  memoryUsers.unshift(created);
  await persistCollectionAsync('users', memoryUsers);
  return created;
}

export async function getOrCreateUser(uid: string, email: string) {
  if (!isSqlConfigured || !db) {
    return await upsertMemoryUser(uid, email);
  }
  try {
    return await withSqlWrite(() =>
      withSequenceHeal('users', async () => {
        const result = await db
          .insert(users)
          .values({
            uid,
            email,
          })
          .onConflictDoUpdate({
            target: users.uid,
            set: {
              email,
            },
          })
          .returning();

        return result[0];
      })
    );
  } catch (err: any) {
    console.error('[users.getOrCreateUser] SQL upsert failed:', err?.message || err);
    return await upsertMemoryUser(uid, email);
  }
}


