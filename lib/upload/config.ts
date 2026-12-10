import type { MemoryCategory } from "@/types/memory";

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const MB = 1024 * 1024;

export const UPLOAD_LIMITS = {
  photoMaxBytes:
    parsePositiveInt(process.env.NEXT_PUBLIC_MAX_PHOTO_SIZE_MB, 30) * MB,
  photoMaxCount: parsePositiveInt(
    process.env.NEXT_PUBLIC_MAX_PHOTOS_PER_UPLOAD,
    20
  ),
  videoMaxCount: parsePositiveInt(
    process.env.NEXT_PUBLIC_MAX_VIDEOS_PER_UPLOAD,
    5
  ),
  videoMaxBytes:
    parsePositiveInt(process.env.NEXT_PUBLIC_MAX_VIDEO_SIZE_MB, 300) * MB,
  audioMaxBytes:
    parsePositiveInt(process.env.NEXT_PUBLIC_MAX_AUDIO_SIZE_MB, 25) * MB,
  audioMaxDurationSeconds: 180,
  noteMaxLength: 1000,
  /** Misafir isim-soyisim alanı (not / ses formları) */
  guestNameMaxLength: 80,
} as const;

export const ALLOWED_PHOTO_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/avif",
  "image/gif",
]);

export const ALLOWED_PHOTO_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".heic",
  ".heif",
  ".avif",
  ".gif",
]);

export const ALLOWED_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/x-m4v",
  "video/3gpp",
]);

export const ALLOWED_VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".webm", ".m4v", ".3gp"]);

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/aac",
  "audio/x-m4a",
]);

export const ALLOWED_AUDIO_EXTENSIONS = new Set([
  ".webm",
  ".m4a",
  ".mp4",
  ".mp3",
  ".ogg",
  ".wav",
  ".aac",
]);

/** Google Drive entegrasyonunda kullanılacak hedef alt klasör adları */
export const DRIVE_SUBFOLDERS: Record<MemoryCategory, string> = {
  photos: "Fotoğraflar",
  videos: "Videolar",
  notes: "Notlar",
  audio: "Sesler",
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
}
