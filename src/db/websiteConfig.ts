import fs from 'fs';
import path from 'path';
import { initialWebsiteConfig, initialInstitutions } from '../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { getInstitutionRawById, getInstitutionsRaw, updateInstitutionDb } from './institutions.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';
import { handleSqlWriteErrorWithRollback } from './index.ts';

const DB_FILE_PATH = path.resolve(process.cwd(), 'data', 'website_configs_db.json');

export function buildDefaultWebsiteConfigForInstitution(inst: any) {
  if (!inst) {
    return initialWebsiteConfig;
  }
  const inst001Slides = Array.isArray(initialWebsiteConfig?.banner_slides)
    ? initialWebsiteConfig.banner_slides
    : [];
  const heroImg =
    inst.id === 'inst-001'
      ? initialWebsiteConfig.hero_banner_image
      : inst.id === 'inst-002'
      ? 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200&auto=format&fit=crop&q=80'
      : inst.id === 'inst-003'
      ? 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80'
      : inst.id === 'inst-004'
      ? 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=1200&auto=format&fit=crop&q=80'
      : inst.id === 'inst-005'
      ? 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=1200&auto=format&fit=crop&q=80'
      : 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1200&auto=format&fit=crop&q=80';

  const slide2Img =
    (inst.id === 'inst-001' && inst001Slides[1]?.image_url) ||
    'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=1200&auto=format&fit=crop&q=80';
  const slide3Img =
    (inst.id === 'inst-001' && inst001Slides[2]?.image_url) ||
    'https://images.unsplash.com/photo-1519817650390-64a93db51149?w=1200&auto=format&fit=crop&q=80';

  const nameBn = String(inst.name_bn || 'আদর্শ শিক্ষা প্রতিষ্ঠান').trim();
  const nameEn = String(inst.name_en || nameBn).trim();
  const addrText = String(inst.address_bn || inst.address || '').trim();
  const principalSpeech = String(inst.principal_speech || '').trim();
  const estYear = String(inst.established_year || '').trim();
  const sessionLabel = String(inst.current_session || new Date().getFullYear()).trim();

  return {
    institution_id: inst.id,
    hero_title_bn: `${nameBn}-এ আপনাকে স্বাগতম`,
    hero_subtitle_bn: principalSpeech
      ? principalSpeech.length > 150
        ? principalSpeech.slice(0, 150) + '...'
        : principalSpeech
      : `${nameBn} একটি আদর্শ শিক্ষা প্রতিষ্ঠান।`,
    hero_title_en: `Welcome to ${nameEn}`,
    hero_subtitle_en: `Quality education, moral excellence, and holistic learning at ${nameEn}.`,
    primary_color: inst.theme_color || inst.theme_color_primary || '#047857',
    admission_open: true,
    hero_banner_image: heroImg,
    banner_slides: [
      {
        id: `slide-${inst.id}-1`,
        image_url: heroImg,
        title_bn: nameBn,
        subtitle_bn: principalSpeech
          ? principalSpeech.length > 120
            ? principalSpeech.slice(0, 120) + '...'
            : principalSpeech
          : 'আধুনিক ও মানসম্মত শিক্ষার এক অনন্য প্রতিষ্ঠান',
        badge: 'প্রধান ক্যাম্পাস',
        link_action: 'gallery',
        is_active: true,
      },
      {
        id: `slide-${inst.id}-2`,
        image_url: slide2Img,
        title_bn: `${nameBn}-এ ভর্তি চলছে`,
        subtitle_bn: 'অভিজ্ঞ শিক্ষক ও মনোরম পরিবেশে নতুন শিক্ষাবর্ষে সীমিত আসনে ভর্তি চলছে',
        badge: `ভর্তি বিজ্ঞপ্তি ${sessionLabel}`,
        link_action: 'apply',
        is_active: true,
      },
      {
        id: `slide-${inst.id}-3`,
        image_url: slide3Img,
        title_bn: `${nameBn}-এর বার্ষিক আয়োজন ও সমাপনী অনুষ্ঠান`,
        subtitle_bn: 'সাফল্যের ধারাবাহিকতায় আমাদের শিক্ষার্থীদের মেধার স্বাক্ষর ও পুরস্কার বিতরণী',
        badge: 'সাফল্য ও গৌরব',
        link_action: 'events',
        is_active: true,
      },
    ],
    about_text_bn: `${estYear ? estYear + ' সালে প্রতিষ্ঠিত ' : ''}${nameBn} ${
      addrText ? addrText + ' অঞ্চলের' : 'দেশের'
    } এক শীর্ষস্থানীয় শিক্ষা প্রতিষ্ঠান।`,
    principal_message_bn:
      principalSpeech || `${nameBn}-এর পক্ষ থেকে সম্মানিত অভিভাবক ও শুভানুধ্যায়ীদের আন্তরিক শুভেচ্ছা।`,
    office_hours_bn:
      initialWebsiteConfig.office_hours_bn ||
      'শনিবার হতে বৃহস্পতিবার: সকাল ৮:০০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)',
  };
}

function loadPersistedWebsiteConfigsSync(): Record<string, any> {
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const content = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (typeof parsed === 'object' && parsed !== null) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error reading website_configs_db.json from server disk:', err);
  }
  return {};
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
    const liveDefault = inst && inst.id === instId ? buildDefaultWebsiteConfigForInstitution(inst) : null;
    if (inst && inst._website_config_sync && typeof inst._website_config_sync === 'object') {
      const synced = inst._website_config_sync;
      const current = memoryWebsiteConfigs[instId];
      if (!current || (synced.updated_at && (!current.updated_at || synced.updated_at > current.updated_at))) {
        memoryWebsiteConfigs[instId] = {
          ...(liveDefault || current || initialWebsiteConfig),
          ...synced,
          institution_id: instId,
        };
      }
    }
    const persisted = memoryWebsiteConfigs[instId];
    if (persisted && persisted.updated_at) {
      return {
        ...(liveDefault || {}),
        ...persisted,
        institution_id: instId,
      };
    }
    if (liveDefault) {
      return liveDefault;
    }
  } catch {
    if (memoryWebsiteConfigs[instId]) {
      return memoryWebsiteConfigs[instId];
    }
  }
  const seedInst = initialInstitutions.find((i) => i.id === instId);
  return memoryWebsiteConfigs[instId] || (seedInst ? buildDefaultWebsiteConfigForInstitution(seedInst) : initialWebsiteConfig);
}

export async function getAllWebsiteConfigs() {
  const result: Record<string, any> = { ...memoryWebsiteConfigs };
  try {
    const rawList = await getInstitutionsRaw();
    for (const inst of rawList) {
      if (!inst?.id) continue;
      const liveDefault = buildDefaultWebsiteConfigForInstitution(inst);
      if (inst._website_config_sync && typeof inst._website_config_sync === 'object') {
        const synced = inst._website_config_sync;
        const current = memoryWebsiteConfigs[inst.id];
        if (!current || (synced.updated_at && (!current.updated_at || synced.updated_at > current.updated_at))) {
          memoryWebsiteConfigs[inst.id] = {
            ...liveDefault,
            ...synced,
            institution_id: inst.id,
          };
        }
      }
      const persisted = memoryWebsiteConfigs[inst.id];
      result[inst.id] =
        persisted && persisted.updated_at
          ? { ...liveDefault, ...persisted, institution_id: inst.id }
          : liveDefault;
    }
  } catch {
    // Fallback to persisted memoryWebsiteConfigs + seed defaults
    for (const inst of initialInstitutions) {
      if (!result[inst.id]) {
        result[inst.id] = buildDefaultWebsiteConfigForInstitution(inst);
      }
    }
  }
  return result;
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

    const hadPrevConfig = Object.prototype.hasOwnProperty.call(memoryWebsiteConfigs, instId);
    const prevConfig = memoryWebsiteConfigs[instId];
    memoryWebsiteConfigs[instId] = merged;
    await savePersistedWebsiteConfigsAsync(memoryWebsiteConfigs);
    try {
      await updateInstitutionDb(instId, { _website_config_sync: merged });
    } catch (err) {
      await handleSqlWriteErrorWithRollback('websiteConfig.sync', err, async () => {
        if (hadPrevConfig) {
          memoryWebsiteConfigs[instId] = prevConfig;
        } else {
          delete memoryWebsiteConfigs[instId];
        }
        await savePersistedWebsiteConfigsAsync(memoryWebsiteConfigs);
      });
    }
    return merged;
  });
}
