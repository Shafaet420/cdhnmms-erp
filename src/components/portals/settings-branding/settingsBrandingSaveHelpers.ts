import { Institution } from '../../../types';
import { fetchWithAuthRetry } from '../../../utils/safeStorage';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import {
  optimizeBrandingAssetToDataUrl,
  estimateDataUrlBytes,
  validateImageFileWithMagicBytes,
  recompressBrandingDataUrlIfNeeded,
  type BrandingAssetType,
} from '../../../utils/fileCompression';

export type SettingsTabId =
  | 'profile'
  | 'logo'
  | 'principal'
  | 'session'
  | 'academic'
  | 'theme'
  | 'gateways'
  | 'preview'
  | 'security'
  | 'domain';

export const MADRASA_CATEGORIES = [
  'Qaumi_Madrasa',
  'Alia_Madrasa',
  'Noorani_Hafizia',
  'madrasa_nurani',
  'madrasa_qawmi',
  'madrasa_hifz',
  'islamic_academy',
];

export const ASSET_FIELD_MAP: Record<BrandingAssetType, keyof Institution> = {
  logo: 'logo_url',
  photo: 'principal_photo',
  seal: 'seal_url',
  sig: 'signature_url',
};

export const formatDataUrlKb = (url: string): string | null => {
  if (!url || !url.startsWith('data:image/')) return null;
  const kb = Math.max(1, Math.round(estimateDataUrlBytes(url) / 1024));
  return `${kb} KB`;
};

export const sanitizeAssetUrl = async (
  raw: string,
  assetKind: BrandingAssetType
): Promise<string> => {
  const val = (raw || '').trim();
  if (!val) return '';
  if (!isSafeClientUrl(val, true)) {
    return '';
  }
  if (/^data:/i.test(val) && !/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(val)) {
    return '';
  }
  return await recompressBrandingDataUrlIfNeeded(val, assetKind, 145 * 1024);
};

export const uploadBrandingAssetToServer = async (
  file: File,
  target: BrandingAssetType,
  targetInstId: string
): Promise<{
  ok: boolean;
  finalUrl?: string;
  kbFormatted?: string;
  width?: number;
  height?: number;
  updatedAt?: string;
  serverInstitution?: Institution;
  error?: string;
}> => {
  const check = await validateImageFileWithMagicBytes(file, 10 * 1024 * 1024);
  if (check.ok === false) {
    return { ok: false, error: check.error };
  }

  const optimized = await optimizeBrandingAssetToDataUrl(file, target);
  const finalUrl = optimized.dataUrl;

  const res = await fetchWithAuthRetry(
    '/api/settings/upload-asset',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assetType: target,
        dataUrl: finalUrl,
        institution_id: targetInstId,
      }),
    },
    targetInstId
  );

  if (!res.ok) {
    let errMsg = 'সার্ভারে ছবিটি সংরক্ষণ করা যায়নি। অনুগ্রহ করে বৈধ JPG, PNG বা WebP ছবি দিন।';
    try {
      const errJson = await res.json();
      if (errJson?.error) errMsg = String(errJson.error);
    } catch {
      // keep default message
    }
    return { ok: false, error: errMsg };
  }

  const payload = await res.json();
  const serverInst = payload?.data?.institution;
  return {
    ok: true,
    finalUrl,
    kbFormatted: optimized.kbFormatted,
    width: optimized.width,
    height: optimized.height,
    updatedAt: serverInst?.updated_at,
    serverInstitution: serverInst,
  };
};

export const flushSettingsToServerEndpoints = async (params: {
  targetInstId: string;
  departments: any[];
  classes: any[];
  subjects: any[];
  routines: any[];
  paymentGateways: any[];
  smsGateways: any[];
  securitySettings: any;
  flushCurriculum?: boolean;
  flushGateways?: boolean;
  flushSecurity?: boolean;
}) => {
  const {
    targetInstId,
    departments,
    classes,
    subjects,
    routines,
    paymentGateways,
    smsGateways,
    securitySettings,
    flushCurriculum = false,
    flushGateways = false,
    flushSecurity = false,
  } = params;

  let curriculumOk = true;
  if (flushCurriculum) {
    const curriculumRes = await fetchWithAuthRetry(
      '/api/settings/curriculum',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ departments, classes, subjects, routines }),
      },
      targetInstId
    );
    curriculumOk = curriculumRes.ok;
  }

  let gatewaysOk = true;
  if (flushGateways) {
    const gatewayPayload: Record<string, any> = { paymentGateways };
    if (Array.isArray(smsGateways) && smsGateways.length > 0 && (params as any).includeSmsGateways) {
      gatewayPayload.smsGateways = smsGateways;
    }
    const gatewaysRes = await fetchWithAuthRetry(
      '/api/settings/gateways',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gatewayPayload),
      },
      targetInstId
    );
    gatewaysOk = gatewaysRes.ok;
  }

  let securityOk = true;
  if (flushSecurity) {
    const securityRes = await fetchWithAuthRetry(
      '/api/settings/security',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...securitySettings, institution_id: targetInstId }),
      },
      targetInstId
    );
    securityOk = securityRes.ok;
  }

  return {
    curriculumOk,
    gatewaysOk,
    securityOk,
  };
};
