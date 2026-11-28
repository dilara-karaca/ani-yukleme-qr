import crypto from "node:crypto";
import type { EventConfig, MemoryCategory, UploadSuccessItem } from "@/types/memory";
import { DRIVE_SUBFOLDERS } from "./config";
import { buildSafeFileName, normalizeMimeType } from "./validation";

function getFallbackExtension(category: MemoryCategory, mimeType: string): string {
  const mime = normalizeMimeType(mimeType);
  if (category === "photos") {
    if (mime === "image/png") return ".png";
    if (mime === "image/webp") return ".webp";
    if (mime === "image/heic") return ".heic";
    if (mime === "image/heif") return ".heif";
    return ".jpg";
  }
  if (category === "videos") {
    if (mime === "video/quicktime") return ".mov";
    if (mime === "video/webm") return ".webm";
    return ".mp4";
  }
  if (category === "audio") {
    if (mime === "audio/mp4" || mime === "audio/x-m4a") return ".m4a";
    if (mime === "audio/mpeg") return ".mp3";
    if (mime === "audio/ogg") return ".ogg";
    if (mime === "audio/wav") return ".wav";
    return ".webm";
  }
  return ".txt";
}

export function getTargetFolderPath(
  event: EventConfig,
  category: MemoryCategory
): string {
  return `${event.driveFolderName}/${DRIVE_SUBFOLDERS[category]}`;
}

/**
 * Medya (fotoğraf, video, ses) yüklemeleri için sade server-side kayıt giriş noktası.
 *
 * TODO (Sonraki Aşama): Google Drive entegrasyonu hazır olduğunda,
 * bu fonksiyon içinde `file.stream()` veya resumable upload ile
 * ilgili Drive klasörüne (`targetFolder`) yükleme yapılacaktır.
 */
export async function handleMediaUpload(params: {
  event: EventConfig;
  category: Exclude<MemoryCategory, "notes">;
  file: File;
}): Promise<UploadSuccessItem> {
  const { event, category, file } = params;
  const targetFolder = getTargetFolderPath(event, category);
  const mimeType = normalizeMimeType(file.type) || "application/octet-stream";
  const fileName = buildSafeFileName(
    category,
    file.name,
    getFallbackExtension(category, mimeType)
  );

  // Dosyanın gerçekten okunabildiğini doğrula (büyük dosyalar için stream tüketimi yerine yalnızca metadata doğrulaması + ileride Drive stream'i)
  return {
    id: crypto.randomUUID(),
    fileName,
    category,
    targetFolder,
    mimeType,
    sizeBytes: file.size,
  };
}

/**
 * Not gönderimleri için sade server-side kayıt giriş noktası.
 *
 * TODO (Sonraki Aşama): Google Drive entegrasyonu hazır olduğunda,
 * `noteText` içeriği UTF-8 `.txt` dosyası olarak `targetFolder` altına kaydedilecektir.
 */
export async function handleNoteUpload(params: {
  event: EventConfig;
  noteText: string;
}): Promise<UploadSuccessItem> {
  const { event, noteText } = params;
  const targetFolder = getTargetFolderPath(event, "notes");
  const fileName = buildSafeFileName("not", "not.txt", ".txt");
  const sizeBytes = Buffer.byteLength(noteText, "utf8");

  return {
    id: crypto.randomUUID(),
    fileName,
    category: "notes",
    targetFolder,
    mimeType: "text/plain; charset=utf-8",
    sizeBytes,
  };
}
