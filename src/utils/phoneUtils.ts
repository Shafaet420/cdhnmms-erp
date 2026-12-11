/**
 * Phone Number Utilities for Mobile Dialers & SMS Dispatch
 * Supports Bengali numerals (০-৯) conversion to standard dialable tel: format.
 */

export const toDialablePhoneNumber = (phoneStr?: string): string => {
  if (!phoneStr) return '';
  const bnToEnMap: Record<string, string> = {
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
  const ascii = phoneStr.replace(/[০-৯]/g, (d) => bnToEnMap[d] || d);
  const trimmed = ascii.trim();
  const hasLeadingPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');
  return hasLeadingPlus ? `+${digitsOnly}` : digitsOnly;
};

export const formatPhoneNumberDisplay = (phoneStr?: string): string => {
  if (!phoneStr) return '';
  return phoneStr.trim();
};
