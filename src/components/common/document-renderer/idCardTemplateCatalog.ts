import { IdCardTemplateId, Institution } from '../../../types';
import { isSafeHexColor } from '../../../utils/urlSanitizer';

export type IdCardOrientation = 'vertical' | 'horizontal';
export type IdCardRoleKind = 'student' | 'teacher' | 'staff';
export type IslamicPatternKind = 'girih' | 'ottoman' | 'mashrabiya';

export interface IdCardPalette {
  primary: string;
  secondary: string;
  accent: string;
  goldFoil: string;
  headerStart: string;
  headerEnd: string;
  surfaceTint: string;
  paperBg: string;
  badgeBg: string;
  badgeText: string;
  borderTint: string;
}

export interface IdCardTemplateMeta {
  id: IdCardTemplateId;
  name_bn: string;
  name_en: string;
  orientation: IdCardOrientation;
  patternKind: IslamicPatternKind;
  category_bn: string;
  description_bn: string;
  swatches: [string, string, string];
  palette: IdCardPalette;
}

export const ID_CARD_TEMPLATES: IdCardTemplateMeta[] = [
  {
    id: 'emerald_arch',
    name_bn: 'রয়েল এমারেল্ড মিহরাব',
    name_en: 'Royal Emerald Mihrab',
    orientation: 'vertical',
    patternKind: 'girih',
    category_bn: 'নূরানী ও হিফজ মাদ্রাসা',
    description_bn: 'গভীর পান্না-সবুজ গিরিহ তারকা হেডার, সোনালি দ্বিস্তরীয় মিহরাব ফ্রেম ও রুব এল হিজব ওয়াটারমার্ক',
    swatches: ['#065f46', '#044e3b', '#d4a017'],
    palette: {
      primary: '#065f46',
      secondary: '#022c22',
      accent: '#d4a017',
      goldFoil: '#e5b84b',
      headerStart: '#065f46',
      headerEnd: '#043927',
      surfaceTint: '#ecfdf5',
      paperBg: '#fdfcf8',
      badgeBg: '#d4a017',
      badgeText: '#1c1402',
      borderTint: '#a7f3d0',
    },
  },
  {
    id: 'golden_crescent',
    name_bn: 'আল-আন্দালুস গোল্ডেন গিরিহ',
    name_en: 'Al-Andalus Golden Girih',
    orientation: 'vertical',
    patternKind: 'ottoman',
    category_bn: 'কওমি ও আলিয়া মাদ্রাসা',
    description_bn: 'আর্কাইভাল আইভরি ক্যানভাস, এমারেল্ড-গোল্ড খিলান ক্রেস্ট, ১২-কোণা তারকা ও কর্নার ফ্লোরিশ',
    swatches: ['#064e3b', '#b45309', '#e5b84b'],
    palette: {
      primary: '#064e3b',
      secondary: '#451a03',
      accent: '#c28518',
      goldFoil: '#e2b548',
      headerStart: '#064e3b',
      headerEnd: '#78350f',
      surfaceTint: '#fcf7ea',
      paperBg: '#fbf8f1',
      badgeBg: '#b45309',
      badgeText: '#ffffff',
      borderTint: '#e7d29d',
    },
  },
  {
    id: 'sunset_coral',
    name_bn: 'কর্ডোবা রুবি ও গোল্ড আর্চ',
    name_en: 'Cordoba Ruby & Gold Arch',
    orientation: 'vertical',
    patternKind: 'mashrabiya',
    category_bn: 'ইসলামিক একাডেমি ও স্কুল',
    description_bn: 'রাজকীয় বারগান্ডি-রুবি ও অ্যান্টিক গোল্ড মাশরাবিয়া জালি, মিহরাব খিলান ও পরিষ্কার তথ্য গ্রিড',
    swatches: ['#881337', '#b45309', '#f59e0b'],
    palette: {
      primary: '#881337',
      secondary: '#4c0519',
      accent: '#d97706',
      goldFoil: '#f3c155',
      headerStart: '#9f1239',
      headerEnd: '#581122',
      surfaceTint: '#fdf2f4',
      paperBg: '#fffdfa',
      badgeBg: '#b45309',
      badgeText: '#ffffff',
      borderTint: '#f5c7d0',
    },
  },
  {
    id: 'sapphire_sky',
    name_bn: 'অটোমান ল্যাপিস ও গোল্ড',
    name_en: 'Ottoman Lapis & Gold',
    orientation: 'vertical',
    patternKind: 'ottoman',
    category_bn: 'ক্যাডেট, স্কুল ও কলেজ',
    description_bn: 'গভীর অটোমান ল্যাপিস-নেভি, সোনালি ১২-কোণা তারকা জালি ও আধুনিক উচ্চ-কন্ট্রাস্ট একাডেমিক কার্ড',
    swatches: ['#1e3a8a', '#0f172a', '#d4a017'],
    palette: {
      primary: '#1e3a8a',
      secondary: '#0f172a',
      accent: '#d4a017',
      goldFoil: '#eab949',
      headerStart: '#1e3a8a',
      headerEnd: '#0f1f4b',
      surfaceTint: '#eff4fc',
      paperBg: '#fcfdff',
      badgeBg: '#1e3a8a',
      badgeText: '#ffffff',
      borderTint: '#c4d7f5',
    },
  },
  {
    id: 'aurora_landscape',
    name_bn: 'সামারকন্দ ফিরোজা ল্যান্ডস্কেপ',
    name_en: 'Samarkand Turquoise Landscape',
    orientation: 'horizontal',
    patternKind: 'girih',
    category_bn: 'স্মার্ট মাদ্রাসা, স্কুল ও কলেজ',
    description_bn: 'চওড়া ল্যান্ডস্কেপ কার্ড, ফিরোজা-ল্যাপিস গিরিহ ব্যানার, রুব এল হিজব সিল ও মাশরাবিয়া বর্ডার',
    swatches: ['#0f766e', '#1e3a8a', '#d4a017'],
    palette: {
      primary: '#0f766e',
      secondary: '#134e4a',
      accent: '#d4a017',
      goldFoil: '#eab949',
      headerStart: '#1e3a8a',
      headerEnd: '#0f766e',
      surfaceTint: '#eef8f7',
      paperBg: '#fdfefe',
      badgeBg: '#0f766e',
      badgeText: '#ffffff',
      borderTint: '#b9e2dd',
    },
  },
  {
    id: 'solar_ribbon',
    name_bn: 'মদিনা গোল্ডেন রিবন',
    name_en: 'Madina Golden Ribbon',
    orientation: 'horizontal',
    patternKind: 'mashrabiya',
    category_bn: 'মাদ্রাসা ও উচ্চ মাধ্যমিক',
    description_bn: 'চওড়া আইভরি কার্ড, বাম পাশে গোল্ড-এমবসড মাশরাবিয়া সাইড রিবন ও সিকিউরিটি জ্যামিতিক ফুটার',
    swatches: ['#065f46', '#92400e', '#eab308'],
    palette: {
      primary: '#065f46',
      secondary: '#052e16',
      accent: '#b45309',
      goldFoil: '#e5b84b',
      headerStart: '#065f46',
      headerEnd: '#064e3b',
      surfaceTint: '#faf6ec',
      paperBg: '#fffdf8',
      badgeBg: '#b45309',
      badgeText: '#ffffff',
      borderTint: '#e5d3a4',
    },
  },
];

const TEMPLATE_MAP = new Map<IdCardTemplateId, IdCardTemplateMeta>(
  ID_CARD_TEMPLATES.map((t) => [t.id, t])
);

export const VALID_ID_CARD_TEMPLATES = new Set<IdCardTemplateId>(
  ID_CARD_TEMPLATES.map((t) => t.id)
);

export function resolveIdCardTemplateId(raw?: string | null): IdCardTemplateId {
  if (raw && TEMPLATE_MAP.has(raw as IdCardTemplateId)) {
    return raw as IdCardTemplateId;
  }
  return 'emerald_arch';
}

export function resolveRoleIdCardTemplateId(
  documentType: string,
  institution?: Partial<Institution> | null,
  templateOverride?: string | null
): IdCardTemplateId {
  if (templateOverride) {
    return resolveIdCardTemplateId(templateOverride);
  }
  if (documentType === 'Teacher ID Card') {
    return resolveIdCardTemplateId(
      institution?.teacher_id_card_template || institution?.id_card_template
    );
  }
  if (documentType === 'Staff ID Card') {
    return resolveIdCardTemplateId(
      institution?.staff_id_card_template ||
        institution?.teacher_id_card_template ||
        institution?.id_card_template
    );
  }
  return resolveIdCardTemplateId(institution?.id_card_template);
}

export function getIdCardTemplateMeta(raw?: string | null): IdCardTemplateMeta {
  return TEMPLATE_MAP.get(resolveIdCardTemplateId(raw)) || ID_CARD_TEMPLATES[0];
}

export function isHorizontalIdCardTemplate(raw?: string | null): boolean {
  return getIdCardTemplateMeta(raw).orientation === 'horizontal';
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 4;
  const g = parseInt(full.slice(2, 4), 16) || 120;
  const b = parseInt(full.slice(4, 6), 16) || 87;
  return [r, g, b];
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getReadableTextOnHex(hex: string): string {
  const [r, g, b] = parseHexRgb(hex);
  // Relative luminance approximation (ITU-R BT.709)
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.62 ? '#0f172a' : '#ffffff';
}

export function resolveIdCardPalette(
  templateId: IdCardTemplateId,
  institution: Partial<Institution> | undefined,
  options?: {
    useBrandColors?: boolean;
    primaryColor?: string;
    secondaryColor?: string;
    accentColor?: string;
  }
): IdCardPalette {
  const meta = getIdCardTemplateMeta(templateId);
  const useBrand =
    options?.useBrandColors !== undefined
      ? options.useBrandColors
      : Boolean(institution?.id_card_use_brand_colors);

  if (!useBrand) {
    return meta.palette;
  }

  const brandPrimary = isSafeHexColor(
    options?.primaryColor ||
      institution?.theme_color_primary ||
      institution?.primary_brand_color ||
      institution?.theme_color ||
      '',
    meta.palette.primary
  );
  const brandSecondary = isSafeHexColor(
    options?.secondaryColor || institution?.secondary_color || '',
    meta.palette.secondary
  );
  const brandAccent = isSafeHexColor(
    options?.accentColor || institution?.accent_color || '',
    meta.palette.accent
  );

  return {
    primary: brandPrimary,
    secondary: brandSecondary,
    accent: brandAccent,
    goldFoil: brandAccent,
    headerStart: brandPrimary,
    headerEnd: brandSecondary,
    surfaceTint: hexToRgba(brandPrimary, 0.07),
    paperBg: meta.palette.paperBg,
    badgeBg: brandAccent,
    badgeText: getReadableTextOnHex(brandAccent),
    borderTint: hexToRgba(brandPrimary, 0.24),
  };
}

export interface IdCardNormalizedData {
  roleKind: IdCardRoleKind;
  roleBadgeEn: string;
  roleBadgeBn: string;
  nameBn: string;
  subtitle: string;
  idLabel: string;
  idValue: string;
  fields: Array<{ label: string; value: string; highlight?: boolean }>;
  instructions: string[];
  authorityLabel: string;
  gender?: string;
  signatureUrl?: string;
}

export function extractIdCardData(
  documentType: string,
  data: any,
  institution: Partial<Institution>,
  isMadrasa: boolean
): IdCardNormalizedData {
  const safeData = data || {};
  const session = institution?.current_session || '২০২৬';
  const phone = institution?.phone || '—';

  if (documentType === 'Teacher ID Card') {
    return {
      roleKind: 'teacher',
      roleBadgeEn: 'Teacher',
      roleBadgeBn: 'শিক্ষক পরিচয়পত্র',
      nameBn: safeData.name_bn || safeData.recipient_name || 'সম্মানিত শিক্ষক',
      subtitle: safeData.designation || 'সিনিয়র শিক্ষক',
      idLabel: 'শিক্ষক আইডি',
      idValue: safeData.teacher_id || safeData.recipient_id || 'TCH-001',
      fields: [
        { label: 'বিভাগ', value: safeData.department || 'সাধারণ' },
        { label: 'সেশন', value: session },
        { label: 'মোবাইল', value: safeData.mobile || phone },
        { label: 'রক্তের গ্রুপ', value: safeData.blood_group || '—', highlight: true },
      ],
      instructions: [
        'এই পরিচয়পত্রটি অত্র প্রতিষ্ঠানের সম্মানিত শিক্ষকের প্রমাণপত্র।',
        'কর্মস্থলে থাকাকালীন এটি সাথে রাখা আবশ্যক।',
        'কার্ডটি হারিয়ে গেলে তাৎক্ষণিক প্রশাসনকে অবহিত করুন।',
        `জরুরি প্রয়োজনে যোগাযোগ: ${phone}`,
      ],
      authorityLabel: 'কর্তৃপক্ষের স্বাক্ষর',
      gender: safeData.gender,
      signatureUrl: safeData.user_signature || institution?.signature_url,
    };
  }

  if (documentType === 'Staff ID Card') {
    return {
      roleKind: 'staff',
      roleBadgeEn: 'Staff',
      roleBadgeBn: 'কর্মচারী পরিচয়পত্র',
      nameBn: safeData.name_bn || safeData.recipient_name || 'সম্মানিত কর্মকর্তা',
      subtitle: safeData.designation || 'অফিস কর্মকর্তা',
      idLabel: 'স্টাফ আইডি',
      idValue: safeData.employee_id || safeData.staff_id || safeData.recipient_id || 'STF-001',
      fields: [
        { label: 'শাখা', value: safeData.department || 'অফিস প্রশাসন' },
        { label: 'সেশন', value: session },
        { label: 'মোবাইল', value: safeData.mobile || phone },
        { label: 'রক্তের গ্রুপ', value: safeData.blood_group || '—', highlight: true },
      ],
      instructions: [
        'এই পরিচয়পত্রটি অত্র প্রতিষ্ঠানের সম্মানিত স্টাফের প্রমাণপত্র।',
        'কর্মস্থলে থাকাকালীন এটি সাথে রাখা আবশ্যক।',
        'কার্ডটি হারিয়ে গেলে তাৎক্ষণিক প্রশাসনকে অবহিত করুন।',
        `জরুরি প্রয়োজনে যোগাযোগ: ${phone}`,
      ],
      authorityLabel: 'কর্তৃপক্ষের স্বাক্ষর',
      gender: safeData.gender,
      signatureUrl: safeData.user_signature || institution?.signature_url,
    };
  }

  return {
    roleKind: 'student',
    roleBadgeEn: 'Student',
    roleBadgeBn: 'শিক্ষার্থী পরিচয়পত্র',
    nameBn: safeData.name_bn || safeData.student_name || safeData.recipient_name || 'শিক্ষার্থী',
    subtitle: safeData.name_en || 'Student',
    idLabel: 'আইডি',
    idValue: safeData.student_id || safeData.recipient_id || 'STD-001-2026-001',
    fields: [
      { label: 'শ্রেণি', value: safeData.class_name || safeData.class_id || '১ম শ্রেণি' },
      { label: 'রোল', value: safeData.roll_no || '০১' },
      { label: 'সেশন', value: session },
      { label: 'রক্ত', value: safeData.blood_group || '—', highlight: true },
    ],
    instructions: [
      'পরিচয়পত্র সর্বদা সাথে রাখা ও প্রদর্শন করা বাধ্যতামূলক।',
      `কার্ডটি হারিয়ে গেলে তাৎক্ষণিক ${isMadrasa ? 'মাদ্রাসা অফিসে' : 'প্রতিষ্ঠান দপ্তরে'} জানাতে হবে।`,
      'এটি হস্তান্তরযোগ্য নয় এবং মেয়াদ শেষে অফিসে জমা দিতে হবে।',
      `জরুরি প্রয়োজনে যোগাযোগ: ${phone}`,
    ],
    authorityLabel: isMadrasa ? 'অধ্যক্ষ / মুহতামিম' : 'অধ্যক্ষ / প্রধান শিক্ষক',
    gender: safeData.gender,
    signatureUrl: safeData.user_signature || institution?.signature_url,
  };
}
