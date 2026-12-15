import QRCode from 'qrcode';

export interface BanglaQRPayloadOptions {
  merchantName: string;
  merchantId: string;
  terminalId?: string;
  city?: string;
  categoryCode?: string;
  currencyCode?: string;
  amount?: number;
  referenceNo?: string;
  isDynamic?: boolean;
}

export interface BanglaQRSupportedApp {
  id: string;
  nameBn: string;
  nameEn: string;
  category: 'mfs' | 'bank' | 'wallet';
  brandColor: string;
  bgClass: string;
  textColor: string;
}

export const BANGLA_QR_SUPPORTED_APPS: BanglaQRSupportedApp[] = [
  { id: 'bkash', nameBn: 'বিকাশ', nameEn: 'bKash', category: 'mfs', brandColor: '#D12053', bgClass: 'bg-[#D12053]', textColor: 'text-white' },
  { id: 'nagad', nameBn: 'নগদ', nameEn: 'Nagad', category: 'mfs', brandColor: '#F7941D', bgClass: 'bg-[#F7941D]', textColor: 'text-white' },
  { id: 'rocket', nameBn: 'রকেট', nameEn: 'Rocket (DBBL)', category: 'mfs', brandColor: '#8C3494', bgClass: 'bg-[#8C3494]', textColor: 'text-white' },
  { id: 'cellfin', nameBn: 'সেলফিন', nameEn: 'Cellfin (IBBL)', category: 'bank', brandColor: '#008444', bgClass: 'bg-[#008444]', textColor: 'text-white' },
  { id: 'citytouch', nameBn: 'সিটিটাচ', nameEn: 'Citytouch', category: 'bank', brandColor: '#EE2A24', bgClass: 'bg-[#EE2A24]', textColor: 'text-white' },
  { id: 'astha', nameBn: 'আস্থা', nameEn: 'Astha (BRAC)', category: 'bank', brandColor: '#005A9C', bgClass: 'bg-[#005A9C]', textColor: 'text-white' },
  { id: 'upay', nameBn: 'উপায়', nameEn: 'Upay (UCB)', category: 'mfs', brandColor: '#009FD9', bgClass: 'bg-[#009FD9]', textColor: 'text-white' },
  { id: 'sonali', nameBn: 'সোনালী ই-ওয়ালেট', nameEn: 'Sonali e-Wallet', category: 'bank', brandColor: '#006A4E', bgClass: 'bg-[#006A4E]', textColor: 'text-white' },
  { id: 'nexuspay', nameBn: 'নেক্সাসপে', nameEn: 'NexusPay', category: 'bank', brandColor: '#0B2046', bgClass: 'bg-[#0B2046]', textColor: 'text-white' },
  { id: 'pubali', nameBn: 'পূবালী পাই', nameEn: 'Pubali PI', category: 'bank', brandColor: '#008752', bgClass: 'bg-[#008752]', textColor: 'text-white' },
];

/**
 * Builds standard EMVCo-compliant Bangla QR String (Bangladesh Bank Specification)
 */
export function generateBanglaQRPayload(options: BanglaQRPayloadOptions): string {
  const {
    merchantName = 'Chongaon Darul Hikmah',
    merchantId = 'BANGLA-QR-CDH-3570',
    terminalId = 'TID-01',
    city = 'Cumilla',
    categoryCode = '8211', // Educational Institutions (School / Madrasah)
    currencyCode = '050', // BDT
    amount,
    referenceNo,
    isDynamic = false,
  } = options;

  // Sanitize TLV values to printable ASCII (EMVCo spec requires 1-byte ASCII chars and max 99 length)
  const toAsciiEmv = (raw: string | undefined, fallback: string, maxLen: number): string => {
    const cleaned = String(raw ?? '')
      .replace(/[^\x20-\x7E]/g, '')
      .trim()
      .slice(0, Math.min(maxLen, 99));
    return cleaned || fallback;
  };

  // Format Helper: Tag + Length + Value
  const formatTLV = (tag: string, value: string): string => {
    const safeVal = value.slice(0, 99);
    const len = safeVal.length.toString().padStart(2, '0');
    return `${tag}${len}${safeVal}`;
  };

  const safeMerchantId = toAsciiEmv(merchantId, 'BANGLA-QR-INST', 50);
  const safeTerminalId = toAsciiEmv(terminalId, '', 25);
  const safeCategoryCode = toAsciiEmv(categoryCode, '8211', 4);
  const safeCurrencyCode = toAsciiEmv(currencyCode, '050', 3);
  const safeMerchantName = toAsciiEmv(String(merchantName || '').replace(/[^\w\s-]/g, ''), 'INSTITUTION', 25);
  const safeCity = toAsciiEmv(city, 'Dhaka', 15);
  const safeReferenceNo = toAsciiEmv(referenceNo, '', 25);

  // 00: Payload Format Indicator ("01")
  let payload = formatTLV('00', '01');

  // 01: Point of Initiation Method ("11" static, "12" dynamic with amount)
  payload += formatTLV('01', isDynamic || (amount && amount > 0) ? '12' : '11');

  // 26: Merchant Account Information (Bangladesh Bank Bangla QR National ID)
  // Subtags: 00 = GUID ("com.bb.banglaqr"), 01 = Merchant ID
  const subGUID = formatTLV('00', 'com.bb.banglaqr');
  const subMID = formatTLV('01', safeMerchantId);
  payload += formatTLV('26', `${subGUID}${subMID}`);

  // 52: Merchant Category Code (MCC)
  payload += formatTLV('52', safeCategoryCode);

  // 53: Transaction Currency ("050" = BDT)
  payload += formatTLV('53', safeCurrencyCode);

  // 54: Transaction Amount (if specified)
  if (amount && Number.isFinite(amount) && amount > 0) {
    payload += formatTLV('54', amount.toFixed(2));
  }

  // 58: Country Code ("BD")
  payload += formatTLV('58', 'BD');

  // 59: Merchant Name (Max 25 chars ASCII)
  payload += formatTLV('59', safeMerchantName);

  // 60: Merchant City (Max 15 chars ASCII)
  payload += formatTLV('60', safeCity);

  // 62: Additional Data Field (Reference / Terminal)
  let sub62 = '';
  if (safeTerminalId) sub62 += formatTLV('07', safeTerminalId);
  if (safeReferenceNo) sub62 += formatTLV('01', safeReferenceNo);
  if (sub62) {
    payload += formatTLV('62', sub62);
  }

  // 63: CRC16 Checksum
  const payloadToHash = `${payload}6304`;
  const crc = computeCRC16(payloadToHash);
  return `${payloadToHash}${crc}`;
}

/**
 * Standard CRC16-CCITT (0xFFFF, Poly: 0x1021) as required by EMVCo
 */
function computeCRC16(str: string): string {
  let crc = 0xffff;
  for (let c = 0; c < str.length; c++) {
    crc ^= (str.charCodeAt(c) & 0xff) << 8;
    for (let i = 0; i < 8; i++) {
      if ((crc & 0x8000) !== 0) {
        crc = (crc << 1) ^ 0x1021;
      } else {
        crc = crc << 1;
      }
    }
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Generates Base64 Data URL for Bangla QR with official high contrast
 */
export async function createBanglaQRDataUrl(
  options: BanglaQRPayloadOptions,
  size: number = 280
): Promise<string> {
  const payload = generateBanglaQRPayload(options);
  try {
    return await QRCode.toDataURL(payload, {
      width: size,
      margin: 1,
      color: {
        dark: '#004d40', // Deep Bangladesh Bank teal/emerald
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    });
  } catch (err) {
    console.error('Failed to generate Bangla QR:', err);
    return '';
  }
}

export interface ParsedBanglaQR {
  isValid: boolean;
  isDynamic: boolean;
  merchantName?: string;
  merchantId?: string;
  terminalId?: string;
  city?: string;
  categoryCode?: string;
  currencyCode?: string;
  amount?: number;
  referenceNo?: string;
  crc?: string;
  crcValid?: boolean;
  rawPayload: string;
}

/**
 * Parses EMVCo TLV payload string into structured object
 */
export function parseBanglaQRPayload(rawPayload: string): ParsedBanglaQR {
  const result: ParsedBanglaQR = {
    isValid: false,
    isDynamic: false,
    rawPayload,
  };

  if (!rawPayload || rawPayload.length < 20) {
    return result;
  }

  try {
    let index = 0;
    const tlvMap: { [tag: string]: string } = {};

    while (index < rawPayload.length) {
      if (index + 4 > rawPayload.length) break;
      const tag = rawPayload.slice(index, index + 2);
      const length = parseInt(rawPayload.slice(index + 2, index + 4), 10);
      if (isNaN(length) || length < 0) break;
      const valStart = index + 4;
      const valEnd = valStart + length;
      if (valEnd > rawPayload.length) break;
      const value = rawPayload.slice(valStart, valEnd);
      tlvMap[tag] = value;
      index = valEnd;
    }

    if (!tlvMap['00'] || tlvMap['00'] !== '01') {
      return result;
    }

    result.isValid = true;
    result.isDynamic = tlvMap['01'] === '12';

    // Tag 26: Merchant Info (Subtags 00, 01)
    if (tlvMap['26']) {
      const sub26 = tlvMap['26'];
      let subIdx = 0;
      while (subIdx < sub26.length) {
        if (subIdx + 4 > sub26.length) break;
        const subTag = sub26.slice(subIdx, subIdx + 2);
        const subLen = parseInt(sub26.slice(subIdx + 2, subIdx + 4), 10);
        if (isNaN(subLen)) break;
        const subVal = sub26.slice(subIdx + 4, subIdx + 4 + subLen);
        if (subTag === '01') {
          result.merchantId = subVal;
        }
        subIdx += 4 + subLen;
      }
    }

    if (tlvMap['52']) result.categoryCode = tlvMap['52'];
    if (tlvMap['53']) result.currencyCode = tlvMap['53'];
    if (tlvMap['54']) result.amount = parseFloat(tlvMap['54']) || undefined;
    if (tlvMap['59']) result.merchantName = tlvMap['59'];
    if (tlvMap['60']) result.city = tlvMap['60'];

    // Tag 62: Additional Data (Subtags: 01=Reference, 07=Terminal)
    if (tlvMap['62']) {
      const sub62 = tlvMap['62'];
      let subIdx = 0;
      while (subIdx < sub62.length) {
        if (subIdx + 4 > sub62.length) break;
        const subTag = sub62.slice(subIdx, subIdx + 2);
        const subLen = parseInt(sub62.slice(subIdx + 2, subIdx + 4), 10);
        if (isNaN(subLen)) break;
        const subVal = sub62.slice(subIdx + 4, subIdx + 4 + subLen);
        if (subTag === '01') result.referenceNo = subVal;
        if (subTag === '07') result.terminalId = subVal;
        subIdx += 4 + subLen;
      }
    }

    // CRC16 Check
    if (tlvMap['63']) {
      result.crc = tlvMap['63'];
      const payloadBeforeCRC = rawPayload.slice(0, rawPayload.lastIndexOf('6304') + 4);
      const computed = computeCRC16(payloadBeforeCRC);
      result.crcValid = computed.toUpperCase() === tlvMap['63'].toUpperCase();
    }
  } catch (err) {
    console.warn('Error parsing Bangla QR:', err);
  }

  return result;
}


