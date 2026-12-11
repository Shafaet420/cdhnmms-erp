export const MADRASA_CATEGORIES = [
  'Qaumi_Madrasa',
  'Alia_Madrasa',
  'Noorani_Hafizia',
  'madrasa_nurani',
  'madrasa_qawmi',
  'madrasa_hifz',
  'islamic_academy',
] as const;

export const MADRASA_CATEGORY_SET = new Set<string>(MADRASA_CATEGORIES);

export function isMadrasaCategory(category?: string | null): boolean {
  if (!category) return true;
  return MADRASA_CATEGORY_SET.has(String(category));
}
