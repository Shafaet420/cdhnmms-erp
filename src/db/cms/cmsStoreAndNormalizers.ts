import fs from 'fs';
import path from 'path';
import { initialInstitutions, initialNotices, initialNewsEvents, initialGallery, initialVideoGallery, initialDownloads } from '../../mock/initialData.ts';
import { resolveInstitutionStringId } from '../tenant.ts';
import { loadCollectionSync, persistCollectionAsync } from '../persistentStore.ts';
import { isSqlConfigured, handleSqlWriteError } from '../index.ts';
import { readSqlKvJsonStrict, writeSqlKvJson } from '../kvSqlBridge.ts';
import { isDemoSeedEnabled } from '../../utils/seedPolicy.ts';

const CMS_MEDIA_FILE_PATH = path.resolve(process.cwd(), 'data', 'cms_media_db.json');

function loadPersistedCMSMediaSync(): { gallery: any[]; videos: any[]; downloads: any[] } {
  const allowSeed = isDemoSeedEnabled();
  try {
    if (fs.existsSync(CMS_MEDIA_FILE_PATH)) {
      const content = fs.readFileSync(CMS_MEDIA_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') {
        return {
          gallery: Array.isArray(parsed.gallery) ? parsed.gallery : allowSeed ? [...initialGallery] : [],
          videos: Array.isArray(parsed.videos) ? parsed.videos : allowSeed ? [...initialVideoGallery] : [],
          downloads: Array.isArray(parsed.downloads) ? parsed.downloads : allowSeed ? [...initialDownloads] : [],
        };
      }
    }
  } catch (err) {
    console.error('Error reading cms_media_db.json from server disk:', err);
  }
  return {
    gallery: allowSeed ? [...initialGallery] : [],
    videos: allowSeed ? [...initialVideoGallery] : [],
    downloads: allowSeed ? [...initialDownloads] : [],
  };
}

const initialMediaBundle = loadPersistedCMSMediaSync();

export const cmsMemory = {
  notices: loadCollectionSync<any>('cms_notices', initialNotices),
  events: loadCollectionSync<any>('cms_events', initialNewsEvents),
  pages: loadCollectionSync<any>('cms_pages', []),
  gallery: initialMediaBundle.gallery as any[],
  videos: initialMediaBundle.videos as any[],
  downloads: initialMediaBundle.downloads as any[],
};

export function savePersistedCMSNoticesAsync(): Promise<void> {
  return persistCollectionAsync('cms_notices', cmsMemory.notices);
}

export function savePersistedCMSEventsAsync(): Promise<void> {
  return persistCollectionAsync('cms_events', cmsMemory.events);
}

export function savePersistedCMSPagesAsync(): Promise<void> {
  return persistCollectionAsync('cms_pages', cmsMemory.pages);
}

let cmsMediaHydrated = !isSqlConfigured;
let inFlightCmsMediaHydration: Promise<boolean> | null = null;

export async function ensureCmsMediaHydrated(strict = false): Promise<boolean> {
  if (!isSqlConfigured || cmsMediaHydrated) return true;
  if (!inFlightCmsMediaHydration) {
    inFlightCmsMediaHydration = (async () => {
      const res = await readSqlKvJsonStrict<{ gallery?: any[]; videos?: any[]; downloads?: any[] }>('store:cms_media', {
        bypassCooldown: strict,
      });
      if (!res.ok) {
        return false;
      }
      if (res.found && res.value && typeof res.value === 'object') {
        if (Array.isArray(res.value.gallery)) {
          cmsMemory.gallery = res.value.gallery;
        }
        if (Array.isArray(res.value.videos)) {
          cmsMemory.videos = res.value.videos;
        }
        if (Array.isArray(res.value.downloads)) {
          cmsMemory.downloads = res.value.downloads;
        }
      }
      cmsMediaHydrated = true;
      return true;
    })().finally(() => {
      inFlightCmsMediaHydration = null;
    });
  }

  const ok = await inFlightCmsMediaHydration;
  if (!ok && strict) {
    const err = new Error(
      'ডাটাবেজ থেকে মিডিয়া তথ্য লোড করা যায়নি; সুরক্ষার স্বার্থে সেভ বাতিল করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন। [কোড: DB_CONN_ERR]'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'DB_CONN_ERR';
    throw err;
  }
  return ok;
}

void ensureCmsMediaHydrated(false);

export async function savePersistedCMSMediaAsync(): Promise<void> {
  const mediaPayload = {
    gallery: cmsMemory.gallery,
    videos: cmsMemory.videos,
    downloads: cmsMemory.downloads,
  };
  if (isSqlConfigured) {
    try {
      await writeSqlKvJson('store:cms_media', mediaPayload, { throwOnSqlError: true });
    } catch (err) {
      handleSqlWriteError('cms.media.sync', err);
    }
  }
  const snapshot = JSON.stringify(mediaPayload, null, 2);
  try {
    const dir = path.dirname(CMS_MEDIA_FILE_PATH);
    await fs.promises.mkdir(dir, { recursive: true });
    const tmpPath = `${CMS_MEDIA_FILE_PATH}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
    await fs.promises.writeFile(tmpPath, snapshot, 'utf-8');
    await fs.promises.rename(tmpPath, CMS_MEDIA_FILE_PATH);
  } catch (err) {
    console.error('Error writing cms_media_db.json to server disk:', err);
  }
}

export function normalizeNoticeRow(r: any) {
  if (!r) return r;
  const meta = (r.metaPayload && typeof r.metaPayload === 'object') ? r.metaPayload : ((r.meta_payload && typeof r.meta_payload === 'object') ? r.meta_payload : {});
  const instNum = r.institutionId || r.institution_id || meta.institutionId || 1;
  const instStr = (typeof r.institution_id === 'string' && r.institution_id.startsWith('inst-'))
    ? r.institution_id
    : (typeof meta.institution_id === 'string' && meta.institution_id.startsWith('inst-'))
      ? meta.institution_id
      : resolveInstitutionStringId(Number(instNum) || 1);
  const instObj = initialInstitutions.find(i => i.id === instStr);
  const instPrefix = instObj?.code ? instObj.code.split('-')[0] : (instStr === 'inst-001' ? 'চদহ' : 'INST');
  const instSession = instObj?.current_session || String(new Date().getFullYear());
  const rawDate = meta.publish_date || r.publish_date || r.publishDate;
  let formattedDate = new Date().toISOString().split('T')[0];
  if (rawDate) {
    try {
      formattedDate = typeof rawDate === 'string' && rawDate.length >= 10
        ? rawDate.slice(0, 10)
        : new Date(rawDate).toISOString().split('T')[0];
    } catch {}
  }
  const titleVal = r.title || meta.title_bn || meta.title || r.title_bn || 'সাধারণ বিজ্ঞপ্তি';
  const contentVal = r.content || meta.content_bn || meta.content || r.content_bn || titleVal;
  return {
    ...meta,
    ...r,
    id: String(meta.id || r.id || `ntc-${Date.now()}`),
    institution_id: instStr,
    institutionId: Number(instNum) || 1,
    notice_no: r.notice_no || meta.notice_no || `${instPrefix}/বিজ্ঞপ্তি/${instSession}/${String(r.id || 1).padStart(3, '0')}`,
    title: titleVal,
    title_bn: r.title_bn || meta.title_bn || titleVal,
    content: contentVal,
    content_bn: r.content_bn || meta.content_bn || contentVal,
    category: r.category || meta.category || 'General',
    priority: r.priority || meta.priority || 'normal',
    publish_date: formattedDate,
    is_published: r.is_published !== false && meta.is_published !== false,
    is_public: r.is_public !== false && meta.is_public !== false,
    published_to_web: r.published_to_web !== false && meta.published_to_web !== false,
    distribute_to_web: r.distribute_to_web !== false && meta.distribute_to_web !== false,
    distribute_to_student_portal: r.distribute_to_student_portal !== false && meta.distribute_to_student_portal !== false,
    distribute_to_teacher_portal: r.distribute_to_teacher_portal !== false && meta.distribute_to_teacher_portal !== false,
    distribute_to_admin_portal: r.distribute_to_admin_portal !== false && meta.distribute_to_admin_portal !== false,
  };
}

export function normalizeEventRow(r: any) {
  if (!r) return r;
  const meta = (r.metaPayload && typeof r.metaPayload === 'object') ? r.metaPayload : ((r.meta_payload && typeof r.meta_payload === 'object') ? r.meta_payload : {});
  const instNum = r.institutionId || r.institution_id || meta.institutionId || 1;
  const instStr = (typeof r.institution_id === 'string' && r.institution_id.startsWith('inst-'))
    ? r.institution_id
    : (typeof meta.institution_id === 'string' && meta.institution_id.startsWith('inst-'))
      ? meta.institution_id
      : resolveInstitutionStringId(Number(instNum) || 1);
  const instObj = initialInstitutions.find(i => i.id === instStr);
  const rawDate = meta.date || r.date || r.event_date || r.eventDate;
  let formattedDate = new Date().toISOString().split('T')[0];
  if (rawDate) {
    try {
      formattedDate = typeof rawDate === 'string' && rawDate.length >= 10
        ? rawDate.slice(0, 10)
        : new Date(rawDate).toISOString().split('T')[0];
    } catch {}
  }
  const titleVal = r.title || meta.title || 'বিশেষ ইভেন্ট';
  const descVal = r.content || meta.content || r.description || meta.description || r.summary || meta.summary || titleVal;
  return {
    ...meta,
    ...r,
    id: String(meta.id || r.id || `evt-${Date.now()}`),
    institution_id: instStr,
    institutionId: Number(instNum) || 1,
    title: titleVal,
    type: r.type || meta.type || 'Event',
    date: formattedDate,
    event_date: formattedDate,
    summary: r.summary || meta.summary || descVal,
    content: descVal,
    description: descVal,
    location: r.location || meta.location || (instObj?.name_bn ? `${instObj.name_bn} ক্যাম্পাস` : 'প্রতিষ্ঠান ক্যাম্পাস'),
    image_url: r.image_url || meta.image_url || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&auto=format&fit=crop&q=80',
    is_published: r.is_published !== false && meta.is_published !== false,
  };
}
