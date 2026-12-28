import { Institution, WebsiteConfig } from '../../../types';
import { safeStorage } from '../../../utils/safeStorage';
import { initialWebsiteConfig } from '../../../mock/initialData';
import { isDemoSeedEnabled } from '../../../utils/seedPolicy';

export const getInitialWebsiteConfigForInstitution = (inst: Institution): WebsiteConfig => {
  const nameBn = String(inst?.name_bn || '').trim();
  const nameEn = String(inst?.name_en || nameBn).trim();
  if (!nameBn && !nameEn) {
    return initialWebsiteConfig;
  }
  const inst001Slides = Array.isArray(initialWebsiteConfig?.banner_slides)
    ? initialWebsiteConfig.banner_slides
    : [];
  const defaultHeroImg =
    initialWebsiteConfig.hero_banner_image ||
    'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=1200&auto=format&fit=crop&q=80';
  const heroImg =
    inst.id === 'inst-001'
      ? defaultHeroImg
      : inst.id === 'inst-002'
      ? 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200&auto=format&fit=crop&q=80'
      : inst.id === 'inst-003'
      ? 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80'
      : inst.id === 'inst-004'
      ? 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=1200&auto=format&fit=crop&q=80'
      : inst.id === 'inst-005'
      ? 'https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?w=1200&auto=format&fit=crop&q=80'
      : defaultHeroImg;

  const isMadrasaInst = !inst.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(inst.category);
  const slide2Img =
    (inst.id === 'inst-001' && inst001Slides[1]?.image_url) ||
    (isMadrasaInst
      ? 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=1200&auto=format&fit=crop&q=80'
      : 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=1200&auto=format&fit=crop&q=80');
  const slide3Img =
    (inst.id === 'inst-001' && inst001Slides[2]?.image_url) ||
    (isMadrasaInst
      ? 'https://images.unsplash.com/photo-1519817650390-64a93db51149?w=1200&auto=format&fit=crop&q=80'
      : 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1200&auto=format&fit=crop&q=80');

  const addrText = inst.address_bn || inst.address || '';

  return {
    hero_title_bn: `${nameBn || nameEn}-এ আপনাকে স্বাগতম`,
    hero_subtitle_bn: inst.principal_speech
      ? inst.principal_speech.length > 150
        ? inst.principal_speech.slice(0, 150) + '...'
        : inst.principal_speech
      : `${nameBn || nameEn} একটি আদর্শ শিক্ষা প্রতিষ্ঠান।`,
    hero_title_en: `Welcome to ${nameEn || nameBn}`,
    hero_subtitle_en: `Quality education, moral excellence, and holistic learning at ${nameEn || nameBn}.`,
    primary_color: inst.theme_color || inst.theme_color_primary || '#047857',
    admission_open: true,
    hero_banner_image: heroImg,
    banner_slides: [
      {
        id: `slide-${inst.id}-1`,
        image_url: heroImg,
        title_bn: nameBn || nameEn,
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
        image_url: slide2Img,
        title_bn: `${inst.name_bn}-এ ভর্তি চলছে`,
        subtitle_bn: 'অভিজ্ঞ শিক্ষক ও মনোরম পরিবেশে নতুন শিক্ষাবর্ষে সীমিত আসনে ভর্তি চলছে',
        badge: `ভর্তি বিজ্ঞপ্তি ${inst.current_session || new Date().getFullYear()}`,
        link_action: 'apply',
        is_active: true,
      },
      {
        id: `slide-${inst.id}-3`,
        image_url: slide3Img,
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
    office_hours_bn: isMadrasaInst
      ? 'শনিবার হতে বৃহস্পতিবার: সকাল ৮:০০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)'
      : 'শনিবার হতে বৃহস্পতিবার: সকাল ৮:৩০ - বিকাল ৪:০০ (শুক্রবার সাপ্তাহিক ছুটি)',
  };
};

export function loadMultiTenantCmsList<T extends { institution_id?: string }>(
  primaryKey: string,
  fallbackKey: string | null,
  initialItems: T[]
): T[] {
  const allowSeed = isDemoSeedEnabled();
  const saved = safeStorage.getItem(primaryKey) || (fallbackKey ? safeStorage.getItem(fallbackKey) : null);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) return [];
        const hasMulti = parsed.some((item: any) => item.institution_id && item.institution_id !== 'inst-001');
        if (hasMulti) return parsed;
        const inst001Items = parsed.map((item: any) => ({ ...item, institution_id: item.institution_id || 'inst-001' }));
        if (!allowSeed) return inst001Items;
        const others = initialItems.filter((item) => item.institution_id !== 'inst-001');
        return [...inst001Items, ...others];
      }
    } catch {}
  }
  return allowSeed ? initialItems : [];
}
