import fs from 'fs';
import path from 'path';
import {
  db,
  isSqlConfigured,
  isSqlAvailable,
  withDbRetry,
  handleSqlWriteError,
  handleSqlWriteErrorWithRollback,
  extractSqlErrorInfo,
} from './index.ts';
import { institutions } from './schema.ts';
import { eq, sql } from 'drizzle-orm';
import { initialInstitutions, initialInstitution } from '../mock/initialData.ts';
import {
  resolveInstitutionNumericId,
  resolveInstitutionStringId,
  registerDynamicTenantCode,
  refreshDynamicHostMap,
} from './tenant.ts';
import { isDemoSeedEnabled } from '../utils/seedPolicy.ts';

const DB_FILE_PATH = path.resolve(process.cwd(), 'data', 'institutions_db.json');

function loadPersistedInstitutions(): any[] {
  const allowSeed = isDemoSeedEnabled();
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const content = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (!allowSeed) {
          return parsed.map((item) => ({
            ...item,
            _persisted_from_disk: true,
          }));
        }
        const initialMap = new Map(initialInstitutions.map((i) => [i.id, i]));
        const merged = parsed.map((item) => {
          const base = initialMap.get(item.id) || {};
          return {
            ...base,
            ...item,
            _persisted_from_disk: true,
          };
        });
        initialInstitutions.forEach((item) => {
          if (!merged.some((m) => m.id === item.id)) {
            merged.push({ ...item, _is_seed_only: true });
          }
        });
        return merged;
      }
    }
  } catch {
    // Fallback below
  }
  return allowSeed ? initialInstitutions.map((item) => ({ ...item, _is_seed_only: true })) : [];
}

let writeQueue: Promise<void> = Promise.resolve();

function savePersistedInstitutions(data: any[]): Promise<void> {
  const cleanData = data.map((item) => {
    const copy = { ...item };
    delete copy._is_seed_only;
    return copy;
  });
  const snapshot = JSON.stringify(cleanData, null, 2);
  writeQueue = writeQueue.catch(() => {}).then(async () => {
    try {
      const dir = path.dirname(DB_FILE_PATH);
      await fs.promises.mkdir(dir, { recursive: true });
      const tmpPath = `${DB_FILE_PATH}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
      await fs.promises.writeFile(tmpPath, snapshot, 'utf-8');
      await fs.promises.rename(tmpPath, DB_FILE_PATH);
    } catch {
      // Ignore disk write issues in read-only containers
    }
  });
  return writeQueue;
}

let memoryInstitutions: any[] = loadPersistedInstitutions();
refreshDynamicHostMap(memoryInstitutions);
let institutionMutationQueue: Promise<any> = Promise.resolve();
let lastSqlHostHydrationAt = 0;
let inFlightHostHydration: Promise<void> | null = null;
const HOST_MAP_REFRESH_TTL_MS = 15_000;

/**
 * Ensures the in-memory host -> institution_id map has been hydrated from SQL
 * at least once on cold container boot (and refreshes on cache miss after a short TTL).
 */
export async function ensureHostMapHydrated(forceOnMiss = false): Promise<void> {
  if (!isSqlAvailable()) return;
  const now = Date.now();
  const neverHydrated = lastSqlHostHydrationAt === 0;
  const staleForMiss = forceOnMiss && now - lastSqlHostHydrationAt > HOST_MAP_REFRESH_TTL_MS;
  if (!neverHydrated && !staleForMiss) return;

  if (!inFlightHostHydration) {
    inFlightHostHydration = getInstitutions()
      .then(() => {
        lastSqlHostHydrationAt = Date.now();
      })
      .catch(() => {
        // Keep disk/memory host map active on transient SQL outage
      })
      .finally(() => {
        inFlightHostHydration = null;
      });
  }
  await inFlightHostHydration;
}

function pickNewestRecord(meta: any, mem: any): { primary: any; secondary: any } {
  const memIsSeedOnly = Boolean(mem?._is_seed_only) && !mem?.updated_at;
  if (memIsSeedOnly) {
    return { primary: meta || {}, secondary: {} };
  }
  const metaTime = meta?.updated_at ? Date.parse(meta.updated_at) : 0;
  const memTime = mem?.updated_at ? Date.parse(mem.updated_at) : 0;
  if (memTime > metaTime) {
    return { primary: mem || {}, secondary: meta || {} };
  }
  return { primary: meta || {}, secondary: mem || {} };
}

export async function getInstitutions() {
  if (!isSqlAvailable()) {
    return memoryInstitutions.map((m) => {
      const copy = { ...m };
      delete copy._is_seed_only;
      delete copy._persisted_from_disk;
      return copy;
    });
  }

  try {
    const list: any[] = await withDbRetry(() => db.select().from(institutions));
    if (list && list.length > 0) {
      const initialMap = new Map<string, any>(initialInstitutions.map((i) => [i.id, i]));

      const merged = list.map((row) => {
        const meta = (row.metaPayload as any) || {};
        const stringId = meta.id || resolveInstitutionStringId(row.id);
        registerDynamicTenantCode(stringId, row.id);
        const base = initialMap.get(stringId) || {};
        const mem = memoryInstitutions.find((m) => m.id === stringId) || {};

        const { primary, secondary } = pickNewestRecord(meta, mem);

        const combined: any = {
          ...base,
          ...secondary,
          ...primary,
          db_id: row.id,
          id: stringId,
          name_bn:
            primary.name_bn !== undefined
              ? primary.name_bn
              : secondary.name_bn !== undefined
              ? secondary.name_bn
              : row.name ?? base.name_bn,
          name_en:
            primary.name_en !== undefined
              ? primary.name_en
              : secondary.name_en !== undefined
              ? secondary.name_en
              : row.shortName ?? base.name_en,
          address_bn:
            primary.address_bn !== undefined
              ? primary.address_bn
              : secondary.address_bn !== undefined
              ? secondary.address_bn
              : row.address ?? base.address_bn,
          phone:
            primary.phone !== undefined
              ? primary.phone
              : secondary.phone !== undefined
              ? secondary.phone
              : row.phone ?? base.phone,
          email:
            primary.email !== undefined
              ? primary.email
              : secondary.email !== undefined
              ? secondary.email
              : row.email ?? base.email,
          status: (primary.status || secondary.status || row.status || base.status || 'active').toLowerCase(),
        };

        // Preserve _tenant_settings_sync from whichever has the newest settings timestamp
        if (meta?._tenant_settings_sync || mem?._tenant_settings_sync) {
          const metaSyncTime = meta?._tenant_settings_sync?.updated_at
            ? Date.parse(meta._tenant_settings_sync.updated_at)
            : 0;
          const memSyncTime = mem?._tenant_settings_sync?.updated_at
            ? Date.parse(mem._tenant_settings_sync.updated_at)
            : 0;
          combined._tenant_settings_sync =
            memSyncTime > metaSyncTime ? mem._tenant_settings_sync : meta._tenant_settings_sync || mem._tenant_settings_sync;
        }

        delete combined._is_seed_only;
        delete combined._persisted_from_disk;
        return combined;
      });

      const sqlIds = new Set(merged.map((m) => m.id));
      for (const mem of memoryInstitutions) {
        if (!sqlIds.has(mem.id)) {
          const copy = { ...mem };
          delete copy._is_seed_only;
          delete copy._persisted_from_disk;
          merged.push(copy);
        }
      }

      // Keep in-memory cache synchronized with authoritative merged result
      memoryInstitutions = merged.map((m) => ({ ...m, _persisted_from_disk: true }));
      refreshDynamicHostMap(memoryInstitutions);

      return merged;
    }

    return memoryInstitutions;
  } catch {
    return memoryInstitutions;
  }
}

export async function findInstitutionByIdExact(instId: string | number) {
  const all = await getInstitutions();
  const strId = String(instId ?? '').trim();
  if (!strId) return null;
  const numId = /^\d+$/.test(strId) ? parseInt(strId, 10) : Number.NaN;

  return all.find((i) => i.id === strId || (!Number.isNaN(numId) && i.db_id === numId)) || null;
}

export async function getInstitutionById(instId: string | number) {
  const exact = await findInstitutionByIdExact(instId);
  if (exact) return exact;
  const all = await getInstitutions();
  return all[0] || initialInstitution;
}

export const getInstitutionsRaw = getInstitutions;
export const getInstitutionRawById = getInstitutionById;

async function syncInstitutionsSequence(): Promise<void> {
  try {
    await db.execute(
      sql`SELECT setval(pg_get_serial_sequence('institutions', 'id'), GREATEST((SELECT COALESCE(MAX(id), 1) FROM institutions), 1), true)`
    );
  } catch {
    // Non-fatal if DB user lacks sequence setval privilege
  }
}

export async function updateInstitutionDb(instId: string | number, updated: any) {
  const runMutation = async () => {
    let numId = await resolveInstitutionNumericId(instId);
    const requestedStrId =
      typeof instId === 'string' && instId.trim().startsWith('inst-')
        ? instId.trim()
        : resolveInstitutionStringId(numId);

    const isSettingsSyncOnly =
      Object.keys(updated || {}).length === 1 && updated._tenant_settings_sync !== undefined;

    const nowIso = new Date().toISOString();

    let sqlExistingRow: any = null;
    let existingMeta: any = {};

    if (isSqlConfigured && db) {
      try {
        const existingRows = await withDbRetry(
          () => db.select().from(institutions).where(eq(institutions.id, numId)),
          2,
          300,
          { bypassCooldown: true }
        );
        if (existingRows && existingRows.length > 0) {
          sqlExistingRow = existingRows[0];
          existingMeta = (sqlExistingRow.metaPayload as any) || {};
        } else if (requestedStrId.startsWith('inst-')) {
          // Recover authoritative DB row by meta_payload->>'id' if numeric mapping was cold/stale
          const byCodeRows = await withDbRetry(
            () =>
              db
                .select()
                .from(institutions)
                .where(sql`${institutions.metaPayload}->>'id' = ${requestedStrId}`)
                .limit(1),
            1,
            250,
            { bypassCooldown: true }
          );
          if (byCodeRows && byCodeRows.length > 0) {
            sqlExistingRow = byCodeRows[0];
            existingMeta = (sqlExistingRow.metaPayload as any) || {};
            numId = sqlExistingRow.id;
            registerDynamicTenantCode(requestedStrId, numId);
          }
        }
      } catch (lookupErr) {
        // Defer error handling to the authoritative write below so rollback & client classification stay uniform
        const info = extractSqlErrorInfo(lookupErr);
        console.warn('[DB:institutions.update.lookup] Pre-read lookup failed:', info.primaryCode || info.primaryMessage);
      }
    }

    const strId = (existingMeta?.id && String(existingMeta.id).startsWith('inst-'))
      ? String(existingMeta.id)
      : requestedStrId;
    const initialBase = initialInstitutions.find((i) => i.id === strId) || {};

    const memExisting = memoryInstitutions.find(
      (i) => i.id === strId || i.id === instId || i.db_id === numId
    );
    const { primary, secondary } = pickNewestRecord(existingMeta, memExisting);

    const sanitizedUpdated = { ...updated };
    delete sanitizedUpdated._is_seed_only;
    delete sanitizedUpdated._persisted_from_disk;

    const nextRecord: any = {
      ...initialBase,
      ...secondary,
      ...primary,
      ...sanitizedUpdated,
      id: strId,
      db_id: numId,
      updated_at: isSettingsSyncOnly
        ? primary.updated_at || secondary.updated_at || nowIso
        : nowIso,
      _persisted_from_disk: true,
    };
    delete nextRecord._is_seed_only;

    // Preserve existing _tenant_settings_sync if this update did not supply it
    if (!sanitizedUpdated._tenant_settings_sync && (primary._tenant_settings_sync || secondary._tenant_settings_sync)) {
      nextRecord._tenant_settings_sync = primary._tenant_settings_sync || secondary._tenant_settings_sync;
    }

    const prevInstitutions = [...memoryInstitutions];
    let targetFound = false;
    memoryInstitutions = memoryInstitutions.map((i) => {
      if (i.id === strId || i.id === instId || i.db_id === numId) {
        targetFound = true;
        return nextRecord;
      }
      return i;
    });

    if (!targetFound) {
      memoryInstitutions.push(nextRecord);
    }

    refreshDynamicHostMap(memoryInstitutions);
    await savePersistedInstitutions(memoryInstitutions);

    const cleanResult = { ...nextRecord };
    delete cleanResult._is_seed_only;
    delete cleanResult._persisted_from_disk;

    if (!isSqlConfigured || !db) {
      return cleanResult;
    }

    try {
      return await withDbRetry(
        async () => {
          const updateFields: any = {
            metaPayload: cleanResult,
            updatedAt: new Date(),
          };

          if (cleanResult.name_bn !== undefined) updateFields.name = cleanResult.name_bn;
          if (cleanResult.name_en !== undefined) updateFields.shortName = cleanResult.name_en;
          if (cleanResult.address_bn !== undefined) updateFields.address = cleanResult.address_bn;
          if (cleanResult.phone !== undefined) updateFields.phone = cleanResult.phone;
          if (cleanResult.email !== undefined) updateFields.email = cleanResult.email;
          if (cleanResult.status !== undefined) updateFields.status = cleanResult.status;

          // Atomic PostgreSQL UPSERT eliminates 23505 race conditions when pre-read misses or concurrent writes collide
          await db
            .insert(institutions)
            .values({
              id: numId,
              name: cleanResult.name_bn ?? 'শিক্ষা প্রতিষ্ঠান',
              shortName: cleanResult.name_en ?? 'Institution',
              address: cleanResult.address_bn ?? '',
              phone: cleanResult.phone ?? '',
              email: cleanResult.email ?? '',
              status: cleanResult.status || 'active',
              metaPayload: cleanResult,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: institutions.id,
              set: updateFields,
            });

          registerDynamicTenantCode(strId, numId);
          if (!sqlExistingRow) {
            await syncInstitutionsSequence();
          }

          return cleanResult;
        },
        2,
        300,
        { bypassCooldown: true }
      );
    } catch (err) {
      await handleSqlWriteErrorWithRollback('institutions.update', err, async () => {
        memoryInstitutions = prevInstitutions;
        refreshDynamicHostMap(memoryInstitutions);
        await savePersistedInstitutions(memoryInstitutions);
      });
      return cleanResult;
    }
  };

  const queuedPromise = institutionMutationQueue.catch(() => {}).then(runMutation);
  institutionMutationQueue = queuedPromise;
  return await queuedPromise;
}

export async function createInstitutionDb(data: any) {
  const runCreation = async () => {
    const rawId = typeof data?.id === 'string' ? data.id.trim() : '';
    const strId = /^inst-[a-zA-Z0-9_-]{3,32}$/.test(rawId) ? rawId : `inst-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const fullObj: any = {
      ...data,
      id: strId,
      updated_at: nowIso,
    };

    if (isSqlConfigured && db) {
      const insertValues = {
        name: fullObj.name_bn || fullObj.name || 'নতুন শিক্ষা প্রতিষ্ঠান',
        shortName: fullObj.name_en || fullObj.shortName || 'New Institution',
        address: fullObj.address_bn || fullObj.address || '',
        phone: fullObj.phone || '',
        email: fullObj.email || '',
        status: fullObj.status || 'active',
        metaPayload: fullObj,
      };

      try {
        let inserted: any[];
        try {
          inserted = await withDbRetry(
            () => db.insert(institutions).values(insertValues).returning(),
            2,
            300,
            { bypassCooldown: true }
          );
        } catch (insertErr: any) {
          // Self-heal PostgreSQL serial sequence drift (23505 on institutions_pkey) once automatically
          const info = extractSqlErrorInfo(insertErr);
          if (info.codes.includes('23505') && /institutions_pkey/i.test(info.combinedMessage)) {
            await syncInstitutionsSequence();
            inserted = await withDbRetry(
              () => db.insert(institutions).values(insertValues).returning(),
              1,
              300,
              { bypassCooldown: true }
            );
          } else {
            throw insertErr;
          }
        }

        if (inserted && inserted[0]) {
          fullObj.db_id = inserted[0].id;
          registerDynamicTenantCode(strId, inserted[0].id);
          // Persist db_id inside SQL metaPayload as well so subsequent merges stay exact
          await withDbRetry(
            () =>
              db
                .update(institutions)
                .set({ metaPayload: fullObj, updatedAt: new Date() })
                .where(eq(institutions.id, inserted[0].id)),
            1,
            250,
            { bypassCooldown: true }
          ).catch(() => {});
        }
      } catch (err) {
        handleSqlWriteError('institutions.create', err);
      }
    }

    if (!fullObj.db_id) {
      registerDynamicTenantCode(strId);
    }

    const existingIdx = memoryInstitutions.findIndex((i) => i.id === strId);
    if (existingIdx >= 0) {
      memoryInstitutions[existingIdx] = { ...memoryInstitutions[existingIdx], ...fullObj, _persisted_from_disk: true };
    } else {
      memoryInstitutions.push({ ...fullObj, _persisted_from_disk: true });
    }
    refreshDynamicHostMap(memoryInstitutions);
    await savePersistedInstitutions(memoryInstitutions);

    return fullObj;
  };

  const queuedPromise = institutionMutationQueue.catch(() => {}).then(runCreation);
  institutionMutationQueue = queuedPromise;
  return await queuedPromise;
}

