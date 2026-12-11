import {
  MAX_UPLOAD_FILE_BYTES,
  estimateDataUrlBytes,
  isAllowedDocumentFile,
  isAudioFile,
  isImageFile,
  isVideoFile,
  readFileAsDataUrl,
} from './fileConstantsAndChecks';
import { validateImageFileWithMagicBytes } from './fileMagicValidators';

export const compressImageToDataUrl = async (
  file: File,
  maxDim = 400,
  quality = 0.75
): Promise<string> => {
  const check = await validateImageFileWithMagicBytes(file);
  if (check.ok === false) {
    throw new Error(check.error);
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error('ব্রাউজার ইমেজ প্রসেসিং সাপোর্ট করছে না।');
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width <= 0 || height <= 0) {
          reject(new Error('ছবিটি ক্ষতিগ্রস্ত বা পড়া যাচ্ছে না।'));
          return;
        }
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ছবি রিসাইজ করতে সমস্যা হয়েছে।'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        let compressed = canvas.toDataURL('image/webp', quality);
        if (!compressed.startsWith('data:image/webp')) {
          compressed = canvas.toDataURL('image/jpeg', quality);
        }
        if (!compressed || !compressed.startsWith('data:image/')) {
          reject(new Error('ছবি অপটিমাইজ করা যায়নি।'));
          return;
        }
        resolve(compressed);
      } catch {
        reject(new Error('ছবি প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে বৈধ JPG/PNG/WebP ছবি দিন।'));
      }
    };
    img.onerror = () =>
      reject(new Error('ফাইলটি বৈধ ছবি হিসেবে লোড হয়নি। অনুগ্রহ করে JPG, PNG বা WebP ছবি নির্বাচন করুন।'));
    img.src = rawDataUrl;
  });
};

export async function captureVideoThumbnailToDataUrl(file: File): Promise<string | null> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return null;
  const objectUrl = URL.createObjectURL(file);
  return new Promise((resolve) => {
    const video = document.createElement('video');
    let settled = false;
    const cleanup = (result: string | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(objectUrl);
      resolve(result);
    };

    const timeoutId = setTimeout(() => cleanup(null), 4500);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    video.onloadeddata = () => {
      try {
        const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
        video.currentTime = Math.min(1, duration / 3);
      } catch {
        cleanup(null);
      }
    };

    video.onseeked = () => {
      try {
        const vw = video.videoWidth || 640;
        const vh = video.videoHeight || 360;
        const maxW = 640;
        const maxH = 360;
        const ratio = Math.min(maxW / vw, maxH / vh, 1);
        const w = Math.max(120, Math.round(vw * ratio));
        const h = Math.max(80, Math.round(vh * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup(null);
          return;
        }
        ctx.drawImage(video, 0, 0, w, h);
        let thumb = canvas.toDataURL('image/webp', 0.72);
        if (!thumb.startsWith('data:image/webp')) {
          thumb = canvas.toDataURL('image/jpeg', 0.72);
        }
        if (estimateDataUrlBytes(thumb) > 85 * 1024) {
          thumb = canvas.toDataURL('image/jpeg', 0.55);
        }
        cleanup(thumb.startsWith('data:image/') ? thumb : null);
      } catch {
        cleanup(null);
      }
    };

    video.onerror = () => cleanup(null);
    video.src = objectUrl;
  });
}

export async function processDocumentUpload(
  file: File,
  options?: {
    maxBytes?: number;
    compressImages?: boolean;
    maxImageDim?: number;
    allowOfficeAndText?: boolean;
  }
): Promise<{ ok: true; name: string; url: string; sizeFormatted: string } | { ok: false; error: string }> {
  const maxBytes = options?.maxBytes ?? MAX_UPLOAD_FILE_BYTES;
  const compressImages = options?.compressImages ?? true;
  const maxImageDim = options?.maxImageDim ?? 900;
  const allowOfficeAndText = options?.allowOfficeAndText ?? false;

  if (isVideoFile(file) || isAudioFile(file)) {
    return {
      ok: false,
      error: 'এখানে ভিডিও বা অডিও ফাইল আপলোড করা যাবে না। কেবল অনুমোদিত ডকুমেন্ট বা ছবি দিন।',
    };
  }

  if (!isAllowedDocumentFile(file, allowOfficeAndText)) {
    return {
      ok: false,
      error: allowOfficeAndText
        ? `"${file.name}" ফরম্যাটটি সমর্থিত নয়। কেবল PDF, DOC, DOCX, TXT, JPG, PNG বা WEBP ফাইল আপলোড করুন।`
        : `"${file.name}" ফরম্যাটটি সমর্থিত নয়। কেবল PDF, JPG, PNG বা WEBP ফাইল আপলোড করুন।`,
    };
  }

  if (isImageFile(file)) {
    const imgCheck = await validateImageFileWithMagicBytes(file, 10 * 1024 * 1024);
    if (imgCheck.ok === false) {
      return { ok: false, error: imgCheck.error };
    }
    try {
      const url = compressImages
        ? await compressImageToDataUrl(file, maxImageDim, 0.75)
        : await readFileAsDataUrl(file);
      const bytes = estimateDataUrlBytes(url);
      if (bytes > maxBytes) {
        const limitLabel = maxBytes >= 1024 * 1024 ? `${(maxBytes / (1024 * 1024)).toFixed(0)} এমবি` : `${Math.round(maxBytes / 1024)} KB`;
        return {
          ok: false,
          error: `"${file.name}" কমপ্রেস করার পরও ${limitLabel}-র বেশি। অনুগ্রহ করে ছোট ফাইল দিন।`,
        };
      }
      return {
        ok: true,
        name: file.name,
        url,
        sizeFormatted: `${Math.max(1, Math.round(bytes / 1024))} KB`,
      };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || `"${file.name}" ছবিটি প্রসেস করা যায়নি।`,
      };
    }
  }

  if (file.size > maxBytes) {
    const limitLabel = maxBytes >= 1024 * 1024 ? `${(maxBytes / (1024 * 1024)).toFixed(0)} এমবি` : `${Math.round(maxBytes / 1024)} KB`;
    return {
      ok: false,
      error: `"${file.name}" ফাইলটি সর্বোচ্চ ${limitLabel}-র বেশি হতে পারবে না।`,
    };
  }

  const url = await readFileAsDataUrl(file);
  const sizeFormatted =
    file.size >= 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
      : `${Math.max(1, Math.round(file.size / 1024))} KB`;
  return { ok: true, name: file.name, url, sizeFormatted };
}
