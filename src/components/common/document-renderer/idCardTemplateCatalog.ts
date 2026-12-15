import { IdCardTemplateId, Institution } from '../../../types';
import { isSafeHexColor } from '../../../utils/urlSanitizer';

export type IdCardOrientation = 'vertical' | 'horizontal';
export type IdCardRoleKind = 'student' | 'teacher' | 'staff';

export interface IdCardPalette {
  primary: string;
  secondary: string;
  accent: string;
  headerStart: string;
  headerEnd: string;
  surfaceTint: string;
  badgeBg: string;
  badgeText: string;
  borderTint: string;
}

export interface IdCardTemplateMeta {
  id: IdCardTemplateId;
  name_bn: string;
  name_en: string;
  orientation: IdCardOrientation;
  category_bn: string;
  description_bn: string;
  swatches: [string, string, string];
  palette: IdCardPalette;
}

export const ID_CARD_TEMPLATES: IdCardTemplateMeta[] = [
  {
    id: 'emerald_arch',
    name_bn: 'রয়েল এমারেল্ড আর্চ',
    name_en: 'Royal Emerald Arch',
    orientation: 'vertical',
    category_bn: 'নূরানী ও হিফজ মাদ্রাসা',
    description_bn: 'গভীর এমারেল্ড-টিল গ্রেডিয়েন্ট, সাদা আর্চ হেডার ও সোনালি ব্যাজ',
    swatches: ['#047857', '#0f766e', '#f59e0b'],
    palette: {
      primary: '#047857',
      secondary: '#064e3b',
      accent: '#f59e0b',
      headerStart: '#047857',
      headerEnd: '#115e59',
      surfaceTint: '#ecfdf5',
      badgeBg: '#f59e0b',
      badgeText: '#451a03',
      borderTint: '#a7f3d0',
    },
  },
  {
    id: 'golden_crescent',
    name_bn: 'গোল্ডেন ক্রিসেন্ট হেরিটেজ',
    name_en: 'Golden Crescent Heritage',
    orientation: 'vertical',
    category_bn: 'কওমি ও আলিয়া মাদ্রাসা',
    description_bn: 'পান্না-সবুজ ও সোনালি ওয়েভ হেডার, জ্যামিতিক ফ্রেম ও আইভরি বডি',
    swatches: ['#065f46', '#b45309', '#f59e0b'],
    palette: {
      primary: '#065f46',
      secondary: '#78350f',
      accent: '#d97706',
      headerStart: '#064e3b',
      headerEnd: '#b45309',
      surfaceTint: '#fffbeb',
      badgeBg: '#d97706',
      badgeText: '#ffffff',
      borderTint: '#fde68a',
    },
  },
  {
    id: 'sunset_coral',
    name_bn: 'সানসেট কোরাল মডার্ন',
    name_en: 'Sunset Coral Modern',
    orientation: 'vertical',
    category_bn: 'আধুনিক স্কুল ও কিন্ডারগার্টেন',
    description_bn: 'উজ্জ্বল কোরাল-রোজ ও ট্যাঞ্জারিন ওয়েভ হেডার, রঙিন ফটো রিং',
    swatches: ['#e11d48', '#f97316', '#facc15'],
    palette: {
      primary: '#e11d48',
      secondary: '#9f1239',
      accent: '#f97316',
      headerStart: '#e11d48',
      headerEnd: '#f97316',
      surfaceTint: '#fff1f2',
      badgeBg: '#e11d48',
      badgeText: '#ffffff',
      borderTint: '#fecdd3',
    },
  },
  {
    id: 'sapphire_sky',
    name_bn: 'সফায়ার স্কাই ডায়নামিক',
    name_en: 'Sapphire Sky Dynamic',
    orientation: 'vertical',
    category_bn: 'জেনারেল স্কুল ও ক্যাডেট',
    description_bn: 'কোবাল্ট-ব্লু ও সায়ান অ্যাঙ্গেল্ড হেডার, পরিষ্কার আধুনিক তথ্য কার্ড',
    swatches: ['#1d4ed8', '#0284c7', '#06b6d4'],
    palette: {
      primary: '#1d4ed8',
      secondary: '#1e3a8a',
      accent: '#06b6d4',
      headerStart: '#1d4ed8',
      headerEnd: '#0284c7',
      surfaceTint: '#eff6ff',
      badgeBg: '#0284c7',
      badgeText: '#ffffff',
      borderTint: '#bfdbfe',
    },
  },
  {
    id: 'aurora_landscape',
    name_bn: 'অরোরা ল্যান্ডস্কেপ প্রো',
    name_en: 'Aurora Landscape Pro',
    orientation: 'horizontal',
    category_bn: 'স্মার্ট স্কুল, কলেজ ও পলিটেকনিক',
    description_bn: 'চওড়া ল্যান্ডস্কেপ কার্ড, ভায়োলেট-ইন্ডিগো-টিল অরোরা ব্যানার',
    swatches: ['#4f46e5', '#7c3aed', '#0d9488'],
    palette: {
      primary: '#4f46e5',
      secondary: '#312e81',
      accent: '#0d9488',
      headerStart: '#4f46e5',
      headerEnd: '#0d9488',
      surfaceTint: '#eef2ff',
      badgeBg: '#4f46e5',
      badgeText: '#ffffff',
      borderTint: '#c7d2fe',
    },
  },
  {
    id: 'solar_ribbon',
    name_bn: 'সোলার গোল্ড রিবন',
    name_en: 'Solar Gold Ribbon',
    orientation: 'horizontal',
    category_bn: 'মাদ্রাসা ও উচ্চ মাধ্যমিক',
    description_bn: 'চওড়া ল্যান্ডস্কেপ কার্ড, রুবি-ক্রিমসন ও গোল্ড সাইড রিবন স্টাইল',
    swatches: ['#be123c', '#d97706', '#fbbf24'],
    palette: {
      primary: '#be123c',
      secondary: '#881337',
      accent: '#d97706',
      headerStart: '#be123c',
      headerEnd: '#d97706',
      surfaceTint: '#fef2f2',
      badgeBg: '#d97706',
      badgeText: '#ffffff',
      borderTint: '#fecdd3',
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
    headerStart: brandPrimary,
    headerEnd: brandSecondary,
    surfaceTint: hexToRgba(brandPrimary, 0.08),
    badgeBg: brandAccent,
    badgeText: getReadableTextOnHex(brandAccent),
    borderTint: hexToRgba(brandPrimary, 0.25),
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
    idValue: safeData.student_id || safeData.recipient_id || 'CDH-STD-001',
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
