import {
  ALLOWED_AUDIO_EXTENSIONS,
  ALLOWED_AUDIO_MIME_TYPES,
  ALLOWED_PHOTO_EXTENSIONS,
  ALLOWED_PHOTO_MIME_TYPES,
  ALLOWED_VIDEO_EXTENSIONS,
  ALLOWED_VIDEO_MIME_TYPES,
  UPLOAD_LIMITS,
  formatBytes,
} from "./config";

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function normalizeMimeType(mimeType: string): string {
  return mimeType.split(";")[0].trim().toLowerCase();
}

export function getFileExtension(fileName: string): string {
  const lastDot = fileName.lastIndexOf(".");
  if (lastDot === -1) return "";
  return fileName.slice(lastDot).toLowerCase();
}

export function isHeicFile(file: { name: string; type: string }): boolean {
  const mime = normalizeMimeType(file.type);
  const ext = getFileExtension(file.name);
  return (
    mime === "image/heic" ||
    mime === "image/heif" ||
    ext === ".heic" ||
    ext === ".heif"
  );
}

export function validatePhotoFile(file: {
  name: string;
  type: string;
  size: number;
}): ValidationResult {
  if (file.size <= 0) {
    return { valid: false, error: "Seçilen fotoğraf dosyası boş görünüyor." };
  }

  if (file.size > UPLOAD_LIMITS.photoMaxBytes) {
    return {
      valid: false,
      error: `Fotoğraf boyutu en fazla ${formatBytes(UPLOAD_LIMITS.photoMaxBytes)} olabilir.`,
    };
  }

  const mime = normalizeMimeType(file.type);
  const ext = getFileExtension(file.name);

  // Bazı mobil tarayıcılar HEIC/HEIF dosyaları için boş veya octet-stream MIME gönderebilir
  const isAllowedByMime = mime !== "" && ALLOWED_PHOTO_MIME_TYPES.has(mime);
  const isAllowedByFallbackExt =
    (mime === "" || mime === "application/octet-stream") &&
    ALLOWED_PHOTO_EXTENSIONS.has(ext);

  if (!isAllowedByMime && !isAllowedByFallbackExt) {
    return {
      valid: false,
      error:
        "Desteklenmeyen fotoğraf formatı. JPG, PNG, HEIC, WEBP, AVIF veya GIF seçebilirsiniz.",
    };
  }

  return { valid: true };
}

export function validateVideoFile(file: {
  name: string;
  type: string;
  size: number;
}): ValidationResult {
  if (file.size <= 0) {
    return { valid: false, error: "Seçilen video dosyası boş görünüyor." };
  }

  if (file.size > UPLOAD_LIMITS.videoMaxBytes) {
    return {
      valid: false,
      error: `Video boyutu en fazla ${formatBytes(UPLOAD_LIMITS.videoMaxBytes)} olabilir.`,
    };
  }

  const mime = normalizeMimeType(file.type);
  const ext = getFileExtension(file.name);

  const isAllowedByMime = mime !== "" && ALLOWED_VIDEO_MIME_TYPES.has(mime);
  const isAllowedByFallbackExt =
    (mime === "" || mime === "application/octet-stream") &&
    ALLOWED_VIDEO_EXTENSIONS.has(ext);

  if (!isAllowedByMime && !isAllowedByFallbackExt) {
    return {
      valid: false,
      error: "Desteklenmeyen video formatı. MP4, MOV, M4V, WEBM veya 3GP seçebilirsiniz.",
    };
  }

  return { valid: true };
}

export function validateAudioFile(file: {
  name: string;
  type: string;
  size: number;
}): ValidationResult {
  if (file.size <= 0) {
    return { valid: false, error: "Ses kaydı boş görünüyor. Lütfen tekrar kaydedin." };
  }

  if (file.size > UPLOAD_LIMITS.audioMaxBytes) {
    return {
      valid: false,
      error: `Ses kaydı en fazla ${formatBytes(UPLOAD_LIMITS.audioMaxBytes)} olabilir.`,
    };
  }

  const mime = normalizeMimeType(file.type);
  const ext = getFileExtension(file.name);

  const isAllowedByMime = mime !== "" && ALLOWED_AUDIO_MIME_TYPES.has(mime);
  const isAllowedByFallbackExt =
    (mime === "" || mime === "application/octet-stream") &&
    ALLOWED_AUDIO_EXTENSIONS.has(ext);

  if (!isAllowedByMime && !isAllowedByFallbackExt) {
    return {
      valid: false,
      error: "Desteklenmeyen ses formatı. Lütfen tekrar kayıt almayı deneyin.",
    };
  }

  return { valid: true };
}

export function sanitizeNoteText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Null byte ve yazdırılamayan kontrol karakterlerini temizle (satır sonu hariç)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

export function sanitizeGuestName(raw: string): string {
  return raw
    .replace(/\r\n/g, " ")
    .replace(/\r/g, " ")
    .replace(/\n/g, " ")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateGuestName(raw: string): {
  valid: boolean;
  sanitized: string;
  error?: string;
} {
  const sanitized = sanitizeGuestName(raw);

  if (sanitized.length === 0) {
    return {
      valid: false,
      sanitized,
      error: "Lütfen isim soyisim yazın.",
    };
  }

  if (sanitized.length > UPLOAD_LIMITS.guestNameMaxLength) {
    return {
      valid: false,
      sanitized,
      error: `İsim en fazla ${UPLOAD_LIMITS.guestNameMaxLength} karakter olabilir.`,
    };
  }

  return { valid: true, sanitized };
}

export function validateNoteText(raw: string): {
  valid: boolean;
  sanitized: string;
  error?: string;
} {
  const sanitized = sanitizeNoteText(raw);

  if (sanitized.length === 0) {
    return {
      valid: false,
      sanitized,
      error: "Lütfen göndermeden önce kısa bir not yazın.",
    };
  }

  if (sanitized.length > UPLOAD_LIMITS.noteMaxLength) {
    return {
      valid: false,
      sanitized,
      error: `Notunuz en fazla ${UPLOAD_LIMITS.noteMaxLength} karakter olabilir.`,
    };
  }

  return { valid: true, sanitized };
}

export function buildSafeFileName(
  prefix: string,
  originalName: string,
  fallbackExt: string
): string {
  const ext = getFileExtension(originalName);
  const safeExt = /^\.[a-z0-9]{2,5}$/.test(ext) ? ext : fallbackExt;
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${timestamp}-${randomSuffix}${safeExt}`;
}
