import fs from 'fs';
import path from 'path';
import { initialWebsiteConfig, initialInstitutions } from '../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { getInstitutionRawById, getInstitutionsRaw, updateInstitutionDb } from './institutions.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';

const DB_FILE_PATH = path.resolve(process.cwd(), 'data', 'website_configs_db.json');

export function buildDefaultWebsiteConfigForInstitution(inst: any) {
  if (!inst || inst.id === 'inst-001') {
    return initialWebsiteConfig;
  }
  const heroImg =
    inst.id === 'inst-002'
      ? 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200&auto=format&fit=crop&q=80'
      : inst.id === 'inst-003'
      ? 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80'
      : inst.id === 'inst-004'
      ? 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=1200&auto=format&fit=crop&q=80'
      : inst.id === 'inst-005'
      ? 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=1200&auto=format&fit=crop&q=80'
      : 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1200&auto=format&fit=crop&q=80';

  const addrText = inst.address_bn || inst.address || '';

  return {
    institution_id: inst.id,
    hero_title_bn: `${inst.name_bn}-এ আপনাকে স্বাগতম`,
    hero_subtitle_bn: inst.principal_speech
      ? inst.principal_speech.length > 150
        ? inst.principal_speech.slice(0, 150) + '...'
        : inst.principal_speech
      : `${inst.name_bn} একটি আদর্শ শিক্ষা প্রতিষ্ঠান।`,
    hero_title_en: `Welcome to ${inst.name_en}`,
    hero_subtitle_en: `Quality education, moral excellence, and holistic learning at ${inst.name_en}.`,
    primary_color: inst.theme_color || inst.theme_color_primary || '#047857',
    admission_open: true,
    hero_banner_image: heroImg,
    banner_slides: [
      {
        id: `slide-${inst.id}-1`,
        image_url: heroImg,
        title_bn: inst.name_bn,
        subtitle_bn: inst.principal_speech
          ? inst.principal_speech.length > 120
            ? inst.principal_speech.slice(0, 120) + '...'
            : inst.principal_speech
          : 'আধুনিক ও মানসম্মত শিক্ষার এক অনন্য প্রতিষ্ঠান',
        badge: 'প্রধান ক্যাম্পাস',
        link_action: 'gallery',
        is_active: true,
      },
      {
        id: `slide-${inst.id}-2`,
        image_url: 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=1200&auto=format&fit=crop&q=80',
        title_bn: `${inst.name_bn}-এ ভর্তি চলছে`,
        subtitle_bn: 'অভিজ্ঞ শিক্ষক ও মনোরম পরিবেশে নতুন শিক্ষাবর্ষে সীমিত আসনে ভর্তি চলছে',
        badge: `ভর্তি বিজ্ঞপ্তি ${inst.current_session || new Date().getFullYear()}`,
        link_action: 'apply',
        is_active: true,
      },
      {
        id: `slide-${inst.id}-3`,
        image_url: 'https://images.unsplash.com/photo-1519817650390-64a93db51149?w=1200&auto=format&fit=crop&q=80',
        title_bn: `${inst.name_bn}-এর বার্ষিক আয়োজন ও সমাপনী অনুষ্ঠান`,
        subtitle_bn: 'সাফল্যের ধারাবাহিকতায় আমাদের শিক্ষার্থীদের মেধার স্বাক্ষর ও পুরস্কার বিতরণী',
        badge: 'সাফল্য ও গৌরব',
        link_action: 'events',
        is_active: true,
      },
    ],
    about_text_bn: `${inst.established_year ? inst.established_year + ' সালে প্রতিষ্ঠিত ' : ''}${
      inst.name_bn
    } ${addrText ? addrText + ' অঞ্চলের' : 'দেশের'} এক শীর্ষস্থানীয় শিক্ষা প্রতিষ্ঠান।`,
    principal_message_bn:
      inst.principal_speech || `${inst.name_bn}-এর পক্ষ থেকে সম্মানিত অভিভাবক ও শুভানুধ্যায়ীদের আন্তরিক শুভেচ্ছা।`,
  };
}

function buildInitialMultiWebsiteConfigs(): Record<string, any> {
  const map: Record<string, any> = {
    'inst-001': initialWebsiteConfig,
  };
  for (const inst of initialInstitutions) {
    if (inst.id !== 'inst-001') {
      map[inst.id] = buildDefaultWebsiteConfigForInstitution(inst);
    }
  }
  return map;
}

function loadPersistedWebsiteConfigsSync(): Record<string, any> {
  const defaults = buildInitialMultiWebsiteConfigs();
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const content = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (typeof parsed === 'object' && parsed !== null) {
        return { ...defaults, ...parsed };
      }
    }
  } catch (err) {
    console.error('Error reading website_configs_db.json from server disk:', err);
  }
  return defaults;
}

let memoryWebsiteConfigs: Record<string, any> = loadPersistedWebsiteConfigsSync();

let writeQueue: Promise<void> = Promise.resolve();

function savePersistedWebsiteConfigsAsync(data: Record<string, any>): Promise<void> {
  const snapshot = JSON.stringify(data, null, 2);
  writeQueue = writeQueue.catch(() => {}).then(async () => {
    try {
      const dir = path.dirname(DB_FILE_PATH);
      await fs.promises.mkdir(dir, { recursive: true });
      const tmpPath = `${DB_FILE_PATH}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
      await fs.promises.writeFile(tmpPath, snapshot, 'utf-8');
      await fs.promises.rename(tmpPath, DB_FILE_PATH);
    } catch (err) {
      console.error('Error writing website_configs_db.json to server disk:', err);
    }
  });
  return writeQueue;
}

export async function getWebsiteConfig(tenantId?: string | number) {
  const instId = tenantId ? resolveInstitutionStringId(await resolveInstitutionNumericId(tenantId)) : 'inst-001';
  try {
    const inst = await getInstitutionRawById(instId);
    if (inst && inst._website_config_sync && typeof inst._website_config_sync === 'object') {
      const synced = inst._website_config_sync;
      const current = memoryWebsiteConfigs[instId];
      if (!current || (synced.updated_at && (!current.updated_at || synced.updated_at > current.updated_at))) {
        memoryWebsiteConfigs[instId] = {
          ...(current || buildDefaultWebsiteConfigForInstitution(inst)),
          ...synced,
          institution_id: instId,
        };
      }
    }
    if (memoryWebsiteConfigs[instId]) {
      return memoryWebsiteConfigs[instId];
    }
    if (inst && inst.id === instId) {
      const built = buildDefaultWebsiteConfigForInstitution(inst);
      memoryWebsiteConfigs[instId] = built;
      return built;
    }
  } catch {
    if (memoryWebsiteConfigs[instId]) {
      return memoryWebsiteConfigs[instId];
    }
  }
  return memoryWebsiteConfigs[instId] || initialWebsiteConfig;
}

export async function getAllWebsiteConfigs() {
  try {
    const rawList = await getInstitutionsRaw();
    for (const inst of rawList) {
      if (inst?.id && inst._website_config_sync && typeof inst._website_config_sync === 'object') {
        const synced = inst._website_config_sync;
        const current = memoryWebsiteConfigs[inst.id];
        if (!current || (synced.updated_at && (!current.updated_at || synced.updated_at > current.updated_at))) {
          memoryWebsiteConfigs[inst.id] = {
            ...(current || buildDefaultWebsiteConfigForInstitution(inst)),
            ...synced,
            institution_id: inst.id,
          };
        }
      }
    }
  } catch {
    // Fallback to memoryWebsiteConfigs
  }
  return memoryWebsiteConfigs;
}

const ALLOWED_WEBSITE_CONFIG_KEYS = new Set([
  'hero_title_bn',
  'hero_subtitle_bn',
  'hero_title_en',
  'hero_subtitle_en',
  'hero_banner_image',
  'banner_slides',
  'primary_color',
  'layout_theme',
  'admission_open',
  'featured_video_url',
  'about_text_bn',
  'about_text_en',
  'principal_message_bn',
  'principal_message_en',
  'office_hours_bn',
  'principal_photo',
  'logo_url',
  'social_links',
  'ticker_text_bn',
]);

export async function updateWebsiteConfigDb(tenantId: string | number, updated: any) {
  const instId = resolveInstitutionStringId(await resolveInstitutionNumericId(tenantId || 'inst-001'));
  return withKeyLock(`website:${instId}`, async () => {
    const current = await getWebsiteConfig(instId);
    const sanitizedPatch: Record<string, any> = {};
    if (updated && typeof updated === 'object') {
      for (const key of Object.keys(updated)) {
        if (ALLOWED_WEBSITE_CONFIG_KEYS.has(key)) {
          sanitizedPatch[key] = updated[key];
        }
      }
    }
    const merged = {
      ...current,
      ...sanitizedPatch,
      institution_id: instId,
      updated_at: new Date().toISOString(),
    };

    memoryWebsiteConfigs[instId] = merged;
    await savePersistedWebsiteConfigsAsync(memoryWebsiteConfigs);
    try {
      await updateInstitutionDb(instId, { _website_config_sync: merged });
    } catch {
      // Ignore SQL metadata sync error
    }
    return merged;
  });
}
