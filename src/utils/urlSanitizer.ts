/**
 * Shared client-side URL safety validation & HTML entity escaping helpers
 * for CMS forms, public website views, and generated HTML downloads.
 */

export function isSafeClientUrl(rawUrl: unknown, allowEmpty = true): boolean {
  if (rawUrl === undefined || rawUrl === null) return allowEmpty;
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return allowEmpty;
  if (/[\x00-\x1F\x7F]/.test(trimmed)) return false;
  if (/^(javascript|vbscript):/i.test(trimmed)) return false;
  if (/^data:text\/html/i.test(trimmed)) return false;
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (trimmed.startsWith('/')) return true;
  if (
    /^data:(image\/(png|jpe?g|webp|gif)|video\/(mp4|webm|ogg)|audio\/(mpeg|mp3|ogg|wav|webm)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|text\/plain);base64,/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

export function escapeHtmlText(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const YOUTUBE_URL_REGEX = /^.*(?:youtu\.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([a-zA-Z0-9_-]{11})(?:[?&#/]|$)/;

export function extractSafeYouTubeId(rawIdOrUrl: unknown): string | null {
  if (typeof rawIdOrUrl !== 'string') return null;
  const trimmed = rawIdOrUrl.trim();
  if (!trimmed) return null;
  if (YOUTUBE_ID_REGEX.test(trimmed)) return trimmed;
  const match = trimmed.match(YOUTUBE_URL_REGEX);
  if (match && match[1] && YOUTUBE_ID_REGEX.test(match[1])) {
    return match[1];
  }
  return null;
}

export function isSafeHexColor(color: unknown, fallback = '#047857'): string {
  if (typeof color === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim())) {
    return color.trim();
  }
  return fallback;
}
