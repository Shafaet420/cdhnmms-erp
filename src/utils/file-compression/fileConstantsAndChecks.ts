export const MAX_UPLOAD_FILE_BYTES = 1024 * 1024; // 1 MB default
export const MAX_DOCUMENT_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB for CMS notices/downloads
export const MAX_VIDEO_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB for Student Performance videos
export const MAX_BACKUP_FILE_BYTES = 15 * 1024 * 1024; // 15 MB for Disaster Recovery backups

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
export const ALLOWED_VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
export const ALLOWED_DOC_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

const BLOCKED_VIDEO_EXTENSIONS = ['.mp4', '.mov', '.avi', '.mkv', '.webm', '.wmv', '.flv', '.m4v', '.3gp', '.mpeg', '.mpg'];
const BLOCKED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.flac', '.wma'];

export const isVideoFile = (file: File): boolean => {
  if (file.type && file.type.toLowerCase().startsWith('video/')) return true;
  const lower = (file.name || '').toLowerCase();
  return BLOCKED_VIDEO_EXTENSIONS.some((ext) => lower.endsWith(ext));
};

export const isAudioFile = (file: File): boolean => {
  if (file.type && file.type.toLowerCase().startsWith('audio/')) return true;
  const lower = (file.name || '').toLowerCase();
  return BLOCKED_AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
};

export const isAllowedDocumentFile = (file: File, allowOfficeAndText = false): boolean => {
  if (isVideoFile(file) || isAudioFile(file)) return false;
  const mime = (file.type || '').toLowerCase();
  const lower = (file.name || '').toLowerCase();
  if (mime === 'image/svg+xml' || lower.endsWith('.svg') || lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.js')) {
    return false;
  }
  const allowedMimes = allowOfficeAndText ? ALLOWED_DOC_MIME_TYPES : [...ALLOWED_IMAGE_MIME_TYPES, 'application/pdf'];
  if (mime && allowedMimes.includes(mime)) return true;
  const baseAllowed =
    lower.endsWith('.pdf') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp');
  if (baseAllowed) return true;
  if (allowOfficeAndText) {
    return lower.endsWith('.doc') || lower.endsWith('.docx') || lower.endsWith('.txt');
  }
  return false;
};

export const isImageFile = (file: File): boolean => {
  if (isVideoFile(file) || isAudioFile(file)) return false;
  const mime = (file.type || '').toLowerCase();
  const lower = (file.name || '').toLowerCase();
  if (mime === 'image/svg+xml' || lower.endsWith('.svg')) return false;
  if (mime && ALLOWED_IMAGE_MIME_TYPES.includes(mime)) return true;
  return (
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp')
  );
};

export const estimateDataUrlBytes = (dataUrl: string): number => {
  if (!dataUrl) return 0;
  const base64Index = dataUrl.indexOf(',');
  if (base64Index === -1) return dataUrl.length;
  const base64 = dataUrl.slice(base64Index + 1);
  return Math.floor((base64.length * 3) / 4);
};

export const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ফাইল পড়তে সমস্যা হয়েছে।'));
    reader.readAsDataURL(file);
  });

export async function readFileHeaderBytes(file: File, length = 16): Promise<Uint8Array | null> {
  try {
    if (typeof file.slice !== 'function') return null;
    const slice = file.slice(0, length);
    if (typeof slice.arrayBuffer === 'function') {
      const buf = await slice.arrayBuffer();
      return new Uint8Array(buf);
    }
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result instanceof ArrayBuffer) {
          resolve(new Uint8Array(reader.result));
        } else {
          resolve(null);
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsArrayBuffer(slice);
    });
  } catch {
    return null;
  }
}

export function hasImageMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

export function hasVideoMagicBytes(bytes: Uint8Array): 'mp4' | 'webm' | 'mov' | null {
  if (bytes.length < 8) return null;
  // WebM / Matroska EBML header: 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return 'webm';
  }
  // ISO Base Media (MP4 / MOV): 'ftyp' at bytes 4..7
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    if (bytes.length >= 10 && bytes[8] === 0x71 && bytes[9] === 0x74) {
      return 'mov';
    }
    return 'mp4';
  }
  return null;
}
