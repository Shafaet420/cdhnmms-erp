import fs from 'fs';
import path from 'path';
import { initialStudentPerformances } from '../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';
import { isSqlConfigured, handleSqlWriteError } from './index.ts';
import { readSqlKvJsonStrict, writeSqlKvJson } from './kvSqlBridge.ts';

const DB_FILE_PATH = path.resolve(process.cwd(), 'data', 'student_performances_db.json');
const PERF_LOCK_KEY = 'store:student_performances';

function loadPersistedPerformancesSync(): any[] {
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const content = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error reading student_performances_db.json from server disk:', err);
  }
  return [...initialStudentPerformances];
}

let memoryPerformances: any[] = loadPersistedPerformancesSync();
const likedActorTracker = new Set<string>();

function syncLikedActorsFromMemory(): void {
  for (const perf of memoryPerformances) {
    if (perf && perf.id && Array.isArray(perf.liked_actors)) {
      for (const actor of perf.liked_actors) {
        if (typeof actor === 'string' && actor) {
          likedActorTracker.add(`${perf.id}::${actor}`);
        }
      }
    }
  }
}

syncLikedActorsFromMemory();

let writeQueue: Promise<void> = Promise.resolve();
let perfHydrated = !isSqlConfigured;
let inFlightPerfHydration: Promise<boolean> | null = null;

export async function ensurePerformancesHydrated(strict = false): Promise<boolean> {
  if (!isSqlConfigured || perfHydrated) return true;
  if (!inFlightPerfHydration) {
    inFlightPerfHydration = (async () => {
      const res = await readSqlKvJsonStrict<any[]>('store:student_performances', { bypassCooldown: strict });
      if (!res.ok) {
        return false;
      }
      if (res.found && Array.isArray(res.value)) {
        memoryPerformances = res.value;
        syncLikedActorsFromMemory();
      }
      perfHydrated = true;
      return true;
    })().finally(() => {
      inFlightPerfHydration = null;
    });
  }

  const ok = await inFlightPerfHydration;
  if (!ok && strict) {
    const err = new Error(
      'ডাটাবেজ থেকে পারফরম্যান্স তথ্য লোড করা যায়নি; সুরক্ষার স্বার্থে সেভ বাতিল করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন। [কোড: DB_CONN_ERR]'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'DB_CONN_ERR';
    throw err;
  }
  return ok;
}

void ensurePerformancesHydrated(false);

function savePersistedPerformancesDiskAsync(data: any[]): Promise<void> {
  const snapshot = JSON.stringify(data, null, 2);
  writeQueue = writeQueue.catch(() => {}).then(async () => {
    try {
      const dir = path.dirname(DB_FILE_PATH);
      await fs.promises.mkdir(dir, { recursive: true });
      const tmpPath = `${DB_FILE_PATH}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
      await fs.promises.writeFile(tmpPath, snapshot, 'utf-8');
      await fs.promises.rename(tmpPath, DB_FILE_PATH);
    } catch (err) {
      console.error('Error writing student_performances_db.json to server disk:', err);
    }
  });
  return writeQueue;
}

async function savePersistedPerformancesAsync(data: any[], prevSnapshot?: any[]): Promise<void> {
  const sqlCopy = data.slice(0, 1000);
  if (isSqlConfigured) {
    try {
      await writeSqlKvJson('store:student_performances', sqlCopy, { throwOnSqlError: true });
    } catch (err) {
      if (prevSnapshot) {
        memoryPerformances = prevSnapshot;
      }
      handleSqlWriteError('performances.save', err);
    }
  }
  await savePersistedPerformancesDiskAsync(data);
}

export async function getStudentPerformances(tenantId?: string | number) {
  await ensurePerformancesHydrated(false);
  if (!tenantId) return memoryPerformances;

  const targetNumId = await resolveInstitutionNumericId(tenantId);
  const targetStringId = resolveInstitutionStringId(targetNumId);

  return memoryPerformances.filter((p) => {
    const pInst = p.institution_id || 'inst-001';
    return pInst === targetStringId || pInst === String(tenantId);
  });
}

async function createStudentPerformanceUnlocked(data: any, instStringId: string) {
  const newPerformance = {
    ...data,
    id: data.id || `perf-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    institution_id: instStringId,
    student_ids: Array.isArray(data.student_ids) ? data.student_ids : [],
    student_names: Array.isArray(data.student_names) ? data.student_names : [],
    media_type: data.media_type || 'photo',
    likes_count: Number(data.likes_count || 0),
    liked_actors: Array.isArray(data.liked_actors) ? data.liked_actors : [],
    created_at: data.created_at || new Date().toISOString(),
  };

  const prevPerformances = [...memoryPerformances];
  const existingIndex = memoryPerformances.findIndex(
    (p) => p.id === newPerformance.id && (p.institution_id || 'inst-001') === instStringId
  );
  if (existingIndex >= 0) {
    memoryPerformances[existingIndex] = { ...memoryPerformances[existingIndex], ...newPerformance };
  } else {
    memoryPerformances.unshift(newPerformance);
  }
  await savePersistedPerformancesAsync(memoryPerformances, prevPerformances);
  return newPerformance;
}

export async function createStudentPerformance(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId || 'inst-001');
  const instStringId = resolveInstitutionStringId(instNumericId);
  return withKeyLock(PERF_LOCK_KEY, async () => {
    await ensurePerformancesHydrated(true);
    return createStudentPerformanceUnlocked(data, instStringId);
  });
}

export async function updateStudentPerformance(id: string, updated: any, tenantId?: string | number) {
  const targetNumId = await resolveInstitutionNumericId(tenantId || updated?.institution_id || 'inst-001');
  const targetStringId = resolveInstitutionStringId(targetNumId);

  return withKeyLock(PERF_LOCK_KEY, async () => {
    await ensurePerformancesHydrated(true);
    const prevPerformances = [...memoryPerformances];
    let updatedRecord: any = null;

    memoryPerformances = memoryPerformances.map((p) => {
      const isSameTenant = !tenantId || (p.institution_id || 'inst-001') === targetStringId;
      if (p.id === id && isSameTenant) {
        updatedRecord = { ...p, ...updated, institution_id: p.institution_id || targetStringId || 'inst-001' };
        return updatedRecord;
      }
      return p;
    });

    if (!updatedRecord) {
      return await createStudentPerformanceUnlocked(
        {
          ...updated,
          id,
          institution_id: updated?.institution_id || targetStringId || 'inst-001',
        },
        targetStringId
      );
    }

    await savePersistedPerformancesAsync(memoryPerformances, prevPerformances);
    return updatedRecord;
  });
}

export async function deleteStudentPerformance(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(PERF_LOCK_KEY, async () => {
    await ensurePerformancesHydrated(true);
    const prevPerformances = [...memoryPerformances];
    memoryPerformances = memoryPerformances.filter((p) => {
      if (p.id !== id) return true;
      if (targetStringId && (p.institution_id || 'inst-001') !== targetStringId) return true;
      return false;
    });
    await savePersistedPerformancesAsync(memoryPerformances, prevPerformances);
    return true;
  });
}

export async function likeStudentPerformance(id: string, tenantId?: string | number, actorKey?: string) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(PERF_LOCK_KEY, async () => {
    await ensurePerformancesHydrated(true);
    const isMatchTenant = (p: any) =>
      !targetStringId || (p.institution_id || 'inst-001') === targetStringId || p.institution_id === String(tenantId);

    if (actorKey) {
      const dedupKey = `${id}::${actorKey}`;
      if (likedActorTracker.has(dedupKey)) {
        const existing = memoryPerformances.find((p) => p.id === id && isMatchTenant(p));
        return existing || null;
      }
      if (likedActorTracker.size > 10000) {
        likedActorTracker.clear();
      }
      likedActorTracker.add(dedupKey);
    }

    const prevPerformances = [...memoryPerformances];
    let updatedRecord: any = null;

    memoryPerformances = memoryPerformances.map((p) => {
      if (p.id === id && isMatchTenant(p)) {
        const prevActors = Array.isArray(p.liked_actors) ? p.liked_actors : [];
        if (actorKey && prevActors.includes(actorKey)) {
          updatedRecord = p;
          return p;
        }
        const nextActors = actorKey ? [...prevActors.slice(-499), actorKey] : prevActors;
        updatedRecord = {
          ...p,
          likes_count: (Number(p.likes_count) || 0) + 1,
          liked_actors: nextActors,
        };
        return updatedRecord;
      }
      return p;
    });

    if (updatedRecord) {
      try {
        await savePersistedPerformancesAsync(memoryPerformances, prevPerformances);
      } catch (err) {
        if (actorKey) {
          likedActorTracker.delete(`${id}::${actorKey}`);
        }
        throw err;
      }
    }
    return updatedRecord;
  });
}
