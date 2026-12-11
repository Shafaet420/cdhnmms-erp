/**
 * Shared Bengali/English digit normalization & input validation helpers
 * Used across Admission Forms, Marks Entry, Fee Inputs, and Express API validation.
 */

const BN_TO_EN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

const EN_TO_BN_DIGIT_MAP: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

export function normalizeBengaliDigits(value?: string | number | null): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[০-৯]/g, (d) => BN_TO_EN_DIGIT_MAP[d] || d);
}

export function toBengaliDigits(value?: string | number | null): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[0-9]/g, (d) => EN_TO_BN_DIGIT_MAP[d] || d);
}

export function normalizeDigitsOnly(value?: string | number | null): string {
  return normalizeBengaliDigits(value).replace(/\D/g, '');
}

/**
 * Normalizes a Bangladesh mobile number (handles Bengali digits, spaces, dashes, and optional +88/88 prefix).
 */
export function normalizeBdMobile(value?: string | null): string {
  const digits = normalizeDigitsOnly(value);
  if (digits.length === 13 && digits.startsWith('8801')) {
    return digits.slice(2);
  }
  return digits;
}

export function isValidBdMobile(value?: string | null): boolean {
  const normalized = normalizeBdMobile(value);
  return /^01[3-9]\d{8}$/.test(normalized);
}

/**
 * Birth Registration Number in Bangladesh is 17 digits.
 */
export function isValidBirthRegNo(value?: string | null): boolean {
  const digits = normalizeDigitsOnly(value);
  if (!digits) return true; // optional field unless explicitly checked for presence
  return digits.length === 17;
}

/**
 * Bangladesh NID is 10 (Smart NID), 13, or 17 digits.
 */
export function isValidNid(value?: string | null): boolean {
  const digits = normalizeDigitsOnly(value);
  if (!digits) return true; // optional field
  return digits.length === 10 || digits.length === 13 || digits.length === 17;
}

export function isFutureDate(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return false;
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  return parsed.getTime() > todayEnd.getTime();
}

/**
 * Sanitizes decimal numeric text inputs (supports Bengali digits, prevents multiple dots & negative signs).
 */
export function sanitizeDecimalTextInput(raw: string): string {
  const normalized = normalizeBengaliDigits(raw);
  let out = '';
  let hasDot = false;
  for (const ch of normalized) {
    if (ch >= '0' && ch <= '9') {
      out += ch;
    } else if (ch === '.' && !hasDot) {
      hasDot = true;
      out += out.length === 0 ? '0.' : '.';
    }
  }
  return out;
}

/**
 * Sanitizes integer text inputs (supports Bengali digits, strips leading unnecessary zeros while allowing empty string).
 */
export function sanitizeIntegerTextInput(raw: string): string {
  const digits = normalizeDigitsOnly(raw);
  if (!digits) return '';
  return digits.replace(/^0+(?=\d)/, '');
}

export function parseNumericInput(raw: string | number | null | undefined, fallback = 0): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : fallback;
  const cleaned = sanitizeDecimalTextInput(String(raw ?? ''));
  if (!cleaned || cleaned === '.') return fallback;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}
