import { Institution, InstitutionCategory } from '../../../types';

export type TenantCategoryFilter = 'all' | 'madrasa' | 'school' | 'active';

export interface NewInstitutionFormData {
  name_bn: string;
  name_en: string;
  name_ar: string;
  category: InstitutionCategory;
  type: 'Combined' | 'Boys' | 'Girls' | 'Co-education';
  code: string;
  eiin_or_reg_no: string;
  principal_name: string;
  address_bn: string;
  phone: string;
  email: string;
  website: string;
  subdomain?: string;
  theme_color: string;
  current_session: string;
  create_initial_admin?: boolean;
  admin_username?: string;
  admin_password?: string;
  admin_email?: string;
}

export function buildDefaultNewInstitutionData(): NewInstitutionFormData {
  return {
    name_bn: '',
    name_en: '',
    name_ar: '',
    category: 'madrasa_nurani',
    type: 'Combined',
    code: '',
    eiin_or_reg_no: '',
    principal_name: '',
    address_bn: '',
    phone: '',
    email: '',
    website: '',
    subdomain: '',
    theme_color: '#047857',
    current_session: String(new Date().getFullYear()),
    create_initial_admin: false,
    admin_username: '',
    admin_password: '',
    admin_email: '',
  };
}

export const MADRASA_DASHBOARD_CATEGORIES = [
  'Qaumi_Madrasa',
  'Alia_Madrasa',
  'Noorani_Hafizia',
  'madrasa_nurani',
  'madrasa_qawmi',
  'madrasa_hifz',
  'islamic_academy',
];

export function isMadrasaInstitutionCategory(category: string): boolean {
  return MADRASA_DASHBOARD_CATEGORIES.includes(category);
}

export function getCategoryLabel(category: string): string {
  switch (category) {
    case 'Noorani_Hafizia':
    case 'madrasa_nurani':
      return 'নূরানী ও হাফেজিয়া মাদ্রাসা';
    case 'Qaumi_Madrasa':
    case 'madrasa_qawmi':
      return 'কওমি মাদ্রাসা';
    case 'Alia_Madrasa':
      return 'আলিয়া মাদ্রাসা';
    case 'madrasa_hifz':
      return 'হিফজ একাডেমি';
    case 'School':
    case 'school_high':
      return 'স্কুল ও একাডেমি';
    case 'school_primary':
      return 'প্রাইমারি স্কুল';
    case 'College':
    case 'college':
      return 'কলেজ ও কারিগরি ইনস্টিটিউট';
    case 'Kindergarten':
    case 'kindergarten':
      return 'কিন্ডারগার্টেন';
    case 'Coaching':
      return 'কোচিং ও একাডেমিক কেয়ার';
    case 'islamic_academy':
      return 'ইসলামিক ক্যাডেট একাডেমি';
    case 'technical_institute':
      return 'কারিগরি ইনস্টিটিউট';
    default:
      return category.replace('_', ' ');
  }
}

export function filterTenantInstitutions(
  institutions: Institution[],
  searchTerm: string,
  categoryFilter: TenantCategoryFilter
): Institution[] {
  return institutions.filter((inst) => {
    const matchesSearch =
      (inst.name_bn || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inst.name_en || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inst.code || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inst.eiin_or_reg_no || '').toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (categoryFilter === 'madrasa') {
      return (
        inst.category === 'madrasa_nurani' ||
        inst.category === 'madrasa_qawmi' ||
        inst.category === 'madrasa_hifz' ||
        inst.category === 'islamic_academy'
      );
    }
    if (categoryFilter === 'school') {
      return (
        inst.category === 'school_primary' ||
        inst.category === 'school_high' ||
        inst.category === 'college' ||
        inst.category === 'kindergarten' ||
        inst.category === 'technical_institute'
      );
    }
    if (categoryFilter === 'active') {
      return inst.status === 'active';
    }
    return true;
  });
}
