import { and, eq } from 'drizzle-orm';
import {
  db,
  isSqlAvailable,
  isSqlConfigured,
  withDbRetry,
  withSqlWrite,
  withSequenceHeal,
  handleSqlWriteErrorWithRollback,
} from '../index.ts';
import { websitePages } from '../schema.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
import { withKeyLock } from '../../server/concurrencyLock.ts';
import {
  cmsMemory,
  ensureCmsMediaHydrated,
  savePersistedCMSMediaAsync,
  savePersistedCMSPagesAsync,
} from './cmsStoreAndNormalizers.ts';

// Pages
export async function getPages(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return cmsMemory.pages.filter((p) => (p.institution_id || 'inst-001') === targetStringId || p.institutionId === targetNumId);
    }
    return cmsMemory.pages;
  }
  try {
    return await withDbRetry(async () => {
      if (targetNumId !== null) {
        return await db.select().from(websitePages).where(eq(websitePages.institutionId, targetNumId));
      }
      return await db.select().from(websitePages);
    });
  } catch {
    if (targetStringId) {
      return cmsMemory.pages.filter((p) => (p.institution_id || 'inst-001') === targetStringId || p.institutionId === targetNumId);
    }
    return cmsMemory.pages;
  }
}

export async function createPage(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

  return withKeyLock(`cms:pages:${instStringId}`, async () => {
    const cleanSlug = String(data.slug || data.title || `page-${Date.now()}`).trim();
    const newP = {
      ...data,
      id: data.id || `pg-${Date.now()}`,
      institution_id: instStringId,
      institutionId: instNumericId,
      title: data.title,
      slug: cleanSlug,
      content: data.content,
    };

    const prevPages = [...cmsMemory.pages];
    const existingIdx = cmsMemory.pages.findIndex(
      (p) =>
        ((p.institution_id || 'inst-001') === instStringId || p.institutionId === instNumericId) &&
        (String(p.id) === String(newP.id) || (cleanSlug && p.slug === cleanSlug))
    );
    if (existingIdx >= 0) {
      cmsMemory.pages[existingIdx] = { ...cmsMemory.pages[existingIdx], ...newP };
    } else {
      cmsMemory.pages.unshift(newP);
    }
    await savePersistedCMSPagesAsync();

    if (!isSqlConfigured || !db) {
      return newP;
    }
    try {
      const result = await withSqlWrite(() =>
        withSequenceHeal('website_pages', async () => {
          const existingSql = await db
            .select({ id: websitePages.id })
            .from(websitePages)
            .where(and(eq(websitePages.institutionId, instNumericId), eq(websitePages.slug, cleanSlug)));
          if (existingSql.length > 0) {
            return await db
              .update(websitePages)
              .set({
                title: newP.title,
                slug: cleanSlug,
                content: newP.content,
                metaPayload: newP,
              })
              .where(eq(websitePages.id, existingSql[0].id))
              .returning();
          }
          return await db
            .insert(websitePages)
            .values({
              institutionId: instNumericId,
              title: newP.title,
              slug: cleanSlug,
              content: newP.content,
              metaPayload: newP,
            })
            .returning();
        })
      );
      return result[0] || newP;
    } catch (err) {
      await handleSqlWriteErrorWithRollback('cms.pages.create', err, async () => {
        cmsMemory.pages = prevPages;
        await savePersistedCMSPagesAsync();
      });
      return newP;
    }
  });
}

export async function deletePage(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(`cms:pages:${targetStringId || 'global'}`, async () => {
    const prevPages = [...cmsMemory.pages];
    cmsMemory.pages = cmsMemory.pages.filter((p) => {
      const isMatch = p.id === id || String(p.id) === String(id) || p.slug === id;
      if (!isMatch) return true;
      if (targetStringId && (p.institution_id || 'inst-001') !== targetStringId && p.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });
    await savePersistedCMSPagesAsync();

    if (!isSqlConfigured || !db) {
      return { success: true };
    }
    try {
      await withSqlWrite(async () => {
        const numId = Number(id);
        if (!isNaN(numId)) {
          const cond =
            targetNumId !== null
              ? and(eq(websitePages.id, numId), eq(websitePages.institutionId, targetNumId))
              : eq(websitePages.id, numId);
          await db.delete(websitePages).where(cond);
        } else {
          const cond =
            targetNumId !== null
              ? and(eq(websitePages.slug, id), eq(websitePages.institutionId, targetNumId))
              : eq(websitePages.slug, id);
          await db.delete(websitePages).where(cond);
        }
      });
      return { success: true };
    } catch (err) {
      await handleSqlWriteErrorWithRollback('cms.pages.delete', err, async () => {
        cmsMemory.pages = prevPages;
        await savePersistedCMSPagesAsync();
      });
      return { success: true };
    }
  });
}

// CMS Media (Gallery, Video Gallery, Downloads) Server Persistence
export async function getCMSMedia(tenantId?: string | number) {
  await ensureCmsMediaHydrated(false);
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  const filterTenant = (list: any[]) =>
    targetStringId ? list.filter((item) => (item.institution_id || 'inst-001') === targetStringId) : list;

  return {
    gallery: filterTenant(cmsMemory.gallery),
    videos: filterTenant(cmsMemory.videos),
    downloads: filterTenant(cmsMemory.downloads),
  };
}

export async function syncCMSMedia(type: 'gallery' | 'videos' | 'downloads', items: any[], tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : 1;
  const targetStringId = resolveInstitutionStringId(targetNumId);

  return withKeyLock('cms:media', async () => {
    await ensureCmsMediaHydrated(true);

    const tagged = (Array.isArray(items) ? items : []).map((i) => ({
      ...i,
      institution_id: targetStringId,
    }));

    const prevGallery = [...cmsMemory.gallery];
    const prevVideos = [...cmsMemory.videos];
    const prevDownloads = [...cmsMemory.downloads];

    try {
      if (type === 'gallery') {
        cmsMemory.gallery = [
          ...tagged,
          ...cmsMemory.gallery.filter((g) => (g.institution_id || 'inst-001') !== targetStringId),
        ];
        await savePersistedCMSMediaAsync();
        return cmsMemory.gallery.filter((g) => (g.institution_id || 'inst-001') === targetStringId);
      }
      if (type === 'videos') {
        cmsMemory.videos = [
          ...tagged,
          ...cmsMemory.videos.filter((v) => (v.institution_id || 'inst-001') !== targetStringId),
        ];
        await savePersistedCMSMediaAsync();
        return cmsMemory.videos.filter((v) => (v.institution_id || 'inst-001') === targetStringId);
      }
      if (type === 'downloads') {
        cmsMemory.downloads = [
          ...tagged,
          ...cmsMemory.downloads.filter((d) => (d.institution_id || 'inst-001') !== targetStringId),
        ];
        await savePersistedCMSMediaAsync();
        return cmsMemory.downloads.filter((d) => (d.institution_id || 'inst-001') === targetStringId);
      }
      return [];
    } catch (err) {
      cmsMemory.gallery = prevGallery;
      cmsMemory.videos = prevVideos;
      cmsMemory.downloads = prevDownloads;
      throw err;
    }
  });
}
