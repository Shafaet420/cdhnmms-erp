import {
  db,
  isSqlConfigured,
  markSqlUnavailable,
  withDbRetry,
  extractSqlErrorInfo,
} from './index.ts';
import { ensureCoreTablesExist } from './schemaBootstrap.ts';
import { institutions } from './schema.ts';
import {
  registerDynamicTenantCode,
  resolveInstitutionStringId,
  refreshDynamicHostMap,
} from './tenant.ts';

let bootstrapCompleted = false;
let bootstrapInFlight: Promise<boolean> | null = null;

/**
 * Production-safe database bootstrap:
 * 1. Ensures all core PostgreSQL tables exist (CREATE TABLE IF NOT EXISTS).
 * 2. Hydrates existing SQL institutions into the in-memory tenant code & host map.
 * Never inserts, seeds, or overwrites any production rows.
 */
async function runDatabaseBootstrap(): Promise<boolean> {
  if (!isSqlConfigured || !db) {
    return true;
  }

  const schemaResult = await ensureCoreTablesExist();
  if (!schemaResult.ok) {
    console.warn(
      '[Bootstrap] Core schema is not ready yet; deferring hydration until tables exist:',
      schemaResult.error || schemaResult.missingTables.join(', ')
    );
    return false;
  }

  try {
    const existingInst: any[] = await withDbRetry(() => db.select().from(institutions), 2, 300, {
      bypassCooldown: true,
    });

    const hydratedHostInsts: any[] = [];
    for (const row of existingInst) {
      if (!row || typeof row.id !== 'number') continue;
      const meta = (row.metaPayload as any) || {};
      const strId =
        typeof meta.id === 'string' && meta.id.trim().startsWith('inst-')
          ? meta.id.trim()
          : resolveInstitutionStringId(row.id);
      registerDynamicTenantCode(strId, row.id);
      hydratedHostInsts.push({ ...meta, id: strId, db_id: row.id });
    }

    if (hydratedHostInsts.length > 0) {
      refreshDynamicHostMap(hydratedHostInsts);
    }
  } catch (err: any) {
    console.warn('[Bootstrap] institutions host hydration skipped:', extractSqlErrorInfo(err).primaryMessage);
    markSqlUnavailable(8000);
    return false;
  }

  bootstrapCompleted = true;
  return true;
}

export async function seedDatabaseIfEmpty(): Promise<boolean> {
  if (!isSqlConfigured || !db || bootstrapCompleted) {
    return true;
  }
  if (bootstrapInFlight) {
    return bootstrapInFlight;
  }
  bootstrapInFlight = runDatabaseBootstrap().finally(() => {
    bootstrapInFlight = null;
  });
  return bootstrapInFlight;
}
