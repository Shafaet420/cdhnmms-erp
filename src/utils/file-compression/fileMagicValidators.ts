import {
  ALLOWED_VIDEO_MIME_TYPES,
  MAX_BACKUP_FILE_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
  hasImageMagicBytes,
  hasVideoMagicBytes,
  isAudioFile,
  isImageFile,
  isVideoFile,
  readFileHeaderBytes,
} from './fileConstantsAndChecks';

export async function validateImageFileWithMagicBytes(
  file: File,
  maxInputBytes = 10 * 1024 * 1024
): Promise<{ ok: boolean; error?: string }> {
  if (!file) {
    return { ok: false, error: 'কোনো ফাইল নির্বাচন করা হয়নি।' };
  }
  if (isVideoFile(file)) {
    return {
      ok: false,
      error: 'এখানে ভিডিও ফাইল আপলোড করা যাবে না। কেবল JPG, PNG বা WebP ছবি নির্বাচন করুন।',
    };
  }
  if (isAudioFile(file)) {
    return {
      ok: false,
      error: 'এখানে অডিও ফাইল আপলোড করা যাবে না। কেবল JPG, PNG বা WebP ছবি নির্বাচন করুন।',
    };
  }
  if (!isImageFile(file)) {
    return {
      ok: false,
      error: `"${file.name}" বৈধ ছবি নয়। কেবল JPG, PNG বা WebP ছবি নির্বাচন করুন।`,
    };
  }
  if (file.size > maxInputBytes) {
    const mb = Math.round(maxInputBytes / (1024 * 1024));
    return {
      ok: false,
      error: `ছবির আকার সর্বোচ্চ ${mb} মেগাবাইট (${mb} MB) হতে পারবে।`,
    };
  }
  const header = await readFileHeaderBytes(file, 16);
  if (header) {
    if (hasVideoMagicBytes(header)) {
      return {
        ok: false,
        error: 'এটি একটি ভিডিও ফাইল—ছবির জায়গায় ভিডিও আপলোড করা যাবে না।',
      };
    }
    if (!hasImageMagicBytes(header)) {
      return {
        ok: false,
        error: `"${file.name}" ফাইলটির ফরম্যাট বৈধ JPG, PNG বা WebP ছবি নয়।`,
      };
    }
  }
  return { ok: true };
}

export async function validateVideoFileWithMagicBytes(
  file: File,
  maxBytes = MAX_VIDEO_UPLOAD_BYTES
): Promise<{ ok: boolean; format?: 'mp4' | 'webm' | 'mov'; mimeType?: string; error?: string }> {
  if (!file) {
    return { ok: false, error: 'কোনো ভিডিও ফাইল নির্বাচন করা হয়নি।' };
  }
  const mime = (file.type || '').toLowerCase();
  const lower = (file.name || '').toLowerCase();
  const extAllowed = lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov');
  const mimeAllowed = ALLOWED_VIDEO_MIME_TYPES.includes(mime);

  if (!extAllowed && !mimeAllowed) {
    return {
      ok: false,
      error: 'কেবল MP4, WebM বা MOV ভিডিও ফাইল আপলোড করা যাবে।',
    };
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `ভিডিওর সাইজ সর্বোচ্চ ${mb} মেগাবাইট (${mb} MB) হতে পারবে। বড় ভিডিও হলে YouTube লিংক ব্যবহার করুন।`,
    };
  }
  const header = await readFileHeaderBytes(file, 16);
  if (header) {
    const detected = hasVideoMagicBytes(header);
    if (!detected) {
      return {
        ok: false,
        error: `"${file.name}" বৈধ MP4, WebM বা MOV ভিডিও ফাইল নয়।`,
      };
    }
    const resolvedMime =
      detected === 'webm' ? 'video/webm' : detected === 'mov' ? 'video/quicktime' : 'video/mp4';
    return { ok: true, format: detected, mimeType: resolvedMime };
  }
  const fallbackFormat: 'mp4' | 'webm' | 'mov' = lower.endsWith('.webm')
    ? 'webm'
    : lower.endsWith('.mov')
    ? 'mov'
    : 'mp4';
  return {
    ok: true,
    format: fallbackFormat,
    mimeType:
      fallbackFormat === 'webm'
        ? 'video/webm'
        : fallbackFormat === 'mov'
        ? 'video/quicktime'
        : 'video/mp4',
  };
}

export function validateBackupFile(
  file: File,
  maxBytes = MAX_BACKUP_FILE_BYTES
): { ok: boolean; error?: string } {
  if (!file) {
    return { ok: false, error: 'কোনো ব্যাকআপ ফাইল নির্বাচন করা হয়নি।' };
  }
  if (isVideoFile(file) || isAudioFile(file) || isImageFile(file)) {
    return {
      ok: false,
      error: 'মিডিয়া ফাইল ব্যাকআপ হিসেবে রিস্টোর করা যাবে না। কেবল .json, .cdhbk বা .cdhnms-backup ফাইল দিন।',
    };
  }
  const lower = (file.name || '').toLowerCase();
  if (!lower.endsWith('.json') && !lower.endsWith('.cdhbk') && !lower.endsWith('.cdhnms-backup')) {
    return {
      ok: false,
      error: 'কেবল বৈধ .json, .cdhbk বা .cdhnms-backup ব্যাকআপ ফাইল আপলোড করুন।',
    };
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      error: `ব্যাকআপ ফাইলটি সর্বোচ্চ ${mb} মেগাবাইটের কম হতে হবে।`,
    };
  }
  return { ok: true };
}
