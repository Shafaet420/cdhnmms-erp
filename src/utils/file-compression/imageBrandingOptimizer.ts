import { estimateDataUrlBytes, readFileAsDataUrl } from './fileConstantsAndChecks';
import { validateImageFileWithMagicBytes } from './fileMagicValidators';

export type BrandingAssetType = 'logo' | 'photo' | 'seal' | 'sig';

export interface OptimizedBrandingAsset {
  dataUrl: string;
  bytes: number;
  kbFormatted: string;
  width: number;
  height: number;
  mimeType: string;
}

const BRANDING_DIMENSIONS: Record<BrandingAssetType, { maxWidth: number; maxHeight: number }> = {
  logo: { maxWidth: 320, maxHeight: 320 },
  seal: { maxWidth: 300, maxHeight: 300 },
  sig: { maxWidth: 440, maxHeight: 180 },
  photo: { maxWidth: 360, maxHeight: 440 },
};

async function optimizeImageDataUrlInternal(
  rawDataUrl: string,
  dim: { maxWidth: number; maxHeight: number },
  maxTargetBytes: number,
  preserveAlpha: boolean
): Promise<OptimizedBrandingAsset> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('ব্রাউজার ইমেজ প্রসেসিং সাপোর্ট করছে না।');
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const origWidth = img.width || 0;
        const origHeight = img.height || 0;
        if (origWidth <= 0 || origHeight <= 0) {
          reject(new Error('ছবিটি ক্ষতিগ্রস্ত বা শূন্য ডাইমেনশনের।'));
          return;
        }

        const ratio = Math.min(dim.maxWidth / origWidth, dim.maxHeight / origHeight, 1);
        const targetWidth = Math.max(1, Math.round(origWidth * ratio));
        const targetHeight = Math.max(1, Math.round(origHeight * ratio));

        const renderAtScale = (
          scaleFactor: number,
          mime: string,
          quality?: number
        ): { url: string; w: number; h: number } => {
          const w = Math.max(24, Math.round(targetWidth * scaleFactor));
          const h = Math.max(24, Math.round(targetHeight * scaleFactor));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('ক্যানভাস কনটেক্সট তৈরি করা যায়নি।');
          }
          ctx.clearRect(0, 0, w, h);
          if (!preserveAlpha && mime === 'image/jpeg') {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          const url = quality !== undefined ? canvas.toDataURL(mime, quality) : canvas.toDataURL(mime);
          return { url, w, h };
        };

        let bestResult = renderAtScale(1, 'image/webp', 0.88);
        let bestBytes = estimateDataUrlBytes(bestResult.url);
        let usedMime = bestResult.url.startsWith('data:image/webp') ? 'image/webp' : 'image/png';

        if (!bestResult.url.startsWith('data:image/webp')) {
          if (!preserveAlpha) {
            usedMime = 'image/jpeg';
            for (const q of [0.86, 0.78, 0.70, 0.62, 0.54, 0.45]) {
              const candidate = renderAtScale(1, 'image/jpeg', q);
              const b = estimateDataUrlBytes(candidate.url);
              bestResult = candidate;
              bestBytes = b;
              if (b <= maxTargetBytes) break;
            }
            if (bestBytes > maxTargetBytes) {
              for (const scale of [0.82, 0.68, 0.55, 0.45]) {
                const candidate = renderAtScale(scale, 'image/jpeg', 0.65);
                const b = estimateDataUrlBytes(candidate.url);
                bestResult = candidate;
                bestBytes = b;
                if (b <= maxTargetBytes) break;
              }
            }
          } else {
            usedMime = 'image/png';
            for (const scale of [1, 0.85, 0.72, 0.6, 0.48, 0.38]) {
              const candidate = renderAtScale(scale, 'image/png');
              const b = estimateDataUrlBytes(candidate.url);
              bestResult = candidate;
              bestBytes = b;
              if (b <= maxTargetBytes) break;
            }
          }
        } else {
          // WebP supported (preserves alpha transparency for logo, seal, sig!)
          const qualities = [0.90, 0.84, 0.78, 0.70, 0.62, 0.54, 0.46];
          for (const q of qualities) {
            const candidate = renderAtScale(1, 'image/webp', q);
            const b = estimateDataUrlBytes(candidate.url);
            bestResult = candidate;
            bestBytes = b;
            if (b <= maxTargetBytes) {
              break;
            }
          }
          if (bestBytes > maxTargetBytes) {
            for (const scale of [0.85, 0.72, 0.60, 0.48]) {
              const candidate = renderAtScale(scale, 'image/webp', 0.65);
              const b = estimateDataUrlBytes(candidate.url);
              bestResult = candidate;
              bestBytes = b;
              if (b <= maxTargetBytes) break;
            }
          }
        }

        if (!bestResult.url.startsWith('data:image/')) {
          reject(new Error('ছবিটি বৈধ ইমেজ ফরম্যাটে রূপান্তর করা যায়নি।'));
          return;
        }

        resolve({
          dataUrl: bestResult.url,
          bytes: bestBytes,
          kbFormatted: `${Math.max(1, Math.round(bestBytes / 1024))} KB`,
          width: bestResult.w,
          height: bestResult.h,
          mimeType: usedMime,
        });
      } catch {
        reject(new Error('ছবি প্রসেস ও রিসাইজ করতে সমস্যা হয়েছে। অনুগ্রহ করে অন্য ছবি দিন।'));
      }
    };
    img.onerror = () =>
      reject(new Error('ফাইলটি বৈধ ছবি নয়। অনুগ্রহ করে JPG, PNG বা WebP ছবি আপলোড করুন।'));
    img.src = rawDataUrl;
  });
}

export const optimizeBrandingAssetToDataUrl = async (
  file: File,
  targetType: BrandingAssetType
): Promise<OptimizedBrandingAsset> => {
  const check = await validateImageFileWithMagicBytes(file, 10 * 1024 * 1024);
  if (check.ok === false) {
    throw new Error(check.error);
  }
  const rawDataUrl = await readFileAsDataUrl(file);
  const dim = BRANDING_DIMENSIONS[targetType] || { maxWidth: 320, maxHeight: 320 };
  const preserveAlpha = targetType !== 'photo';
  const MAX_TARGET_BYTES = 78 * 1024; // ~78 KB upper bound (within 30-80 KB target)
  const optimized = await optimizeImageDataUrlInternal(rawDataUrl, dim, MAX_TARGET_BYTES, preserveAlpha);
  if (optimized.bytes > 148 * 1024) {
    throw new Error('ছবিটি রিসাইজ করার পরও ১৫০ KB-এর বেশি রয়ে গেছে। অনুগ্রহ করে অপেক্ষাকৃত হালকা ছবি দিন।');
  }
  return optimized;
};

export const recompressBrandingDataUrlIfNeeded = async (
  dataUrl: string,
  targetType: BrandingAssetType,
  maxBytes = 145 * 1024
): Promise<string> => {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return dataUrl;
  if (estimateDataUrlBytes(dataUrl) <= maxBytes) return dataUrl;
  try {
    const dim = BRANDING_DIMENSIONS[targetType] || { maxWidth: 320, maxHeight: 320 };
    const optimized = await optimizeImageDataUrlInternal(dataUrl, dim, 78 * 1024, targetType !== 'photo');
    return optimized.dataUrl;
  } catch {
    return dataUrl;
  }
};

export const optimizeCmsImageToDataUrl = async (
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; maxTargetBytes?: number }
): Promise<OptimizedBrandingAsset> => {
  const check = await validateImageFileWithMagicBytes(file, 10 * 1024 * 1024);
  if (check.ok === false) {
    throw new Error(check.error);
  }
  const rawDataUrl = await readFileAsDataUrl(file);
  const maxWidth = options?.maxWidth ?? 1280;
  const maxHeight = options?.maxHeight ?? 840;
  const maxTargetBytes = options?.maxTargetBytes ?? 220 * 1024; // Crisp HD under 220 KB (server cap 350 KB)
  const optimized = await optimizeImageDataUrlInternal(
    rawDataUrl,
    { maxWidth, maxHeight },
    maxTargetBytes,
    false
  );
  if (optimized.bytes > 340 * 1024) {
    throw new Error('ছবিটি অপটিমাইজ করার পরও নির্ধারিত সাইজ সীমার বেশি। অনুগ্রহ করে ছোট ছবি নির্বাচন করুন।');
  }
  return optimized;
};
