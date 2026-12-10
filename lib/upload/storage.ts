import crypto from "node:crypto";
import type { EventConfig, MemoryCategory, UploadSuccessItem } from "@/types/memory";
import { createResumableUploadSession, uploadTextFile, withFolder } from "@/lib/google/drive";
import { DRIVE_SUBFOLDERS } from "./config";
import { buildSafeFileName, getFileExtension, normalizeMimeType } from "./validation";

export type MediaCategory = Exclude<MemoryCategory, "notes">;

/** Prefix used in Drive file names, e.g. "foto-2026-12-12T20-15-03-123Z-k3j9a1.jpg" */
const FILE_NAME_PREFIX: Record<MemoryCategory, string> = {
  photos: "foto",
  videos: "video",
  audio: "ses",
  notes: "not",
};

const EXTENSION_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".heif": "image/heif",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".m4v": "video/x-m4v",
  ".3gp": "video/3gpp",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".aac": "audio/aac",
};

function getFallbackExtension(category: MemoryCategory, mimeType: string): string {
  const mime = normalizeMimeType(mimeType);
  if (category === "photos") {
    if (mime === "image/png") return ".png";
    if (mime === "image/webp") return ".webp";
    if (mime === "image/heic") return ".heic";
    if (mime === "image/heif") return ".heif";
    if (mime === "image/avif") return ".avif";
    if (mime === "image/gif") return ".gif";
    return ".jpg";
  }
  if (category === "videos") {
    if (mime === "video/quicktime") return ".mov";
    if (mime === "video/webm") return ".webm";
    if (mime === "video/x-m4v") return ".m4v";
    if (mime === "video/3gpp") return ".3gp";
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

/**
 * Some mobile browsers send an empty or generic MIME type (often for HEIC).
 * In that case derive it from the extension so Drive previews the file correctly.
 */
function resolveContentType(fileName: string, mimeType: string): string {
  const mime = normalizeMimeType(mimeType);
  if (mime && mime !== "application/octet-stream") return mime;
  return EXTENSION_TO_MIME[getFileExtension(fileName)] ?? "application/octet-stream";
}

export function getTargetFolderPath(event: EventConfig, category: MemoryCategory): string {
  return `${event.driveFolderName}/${DRIVE_SUBFOLDERS[category]}`;
}

/**
 * Creates the Drive file entry for a photo / video / audio message and returns a
 * resumable upload URL. The browser then sends the bytes straight to Google.
 */
function slugifyGuestName(name: string): string {
  const slug = name
    .trim()
    .replace(/[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return slug || "misafir";
}

export async function createMediaUploadSession(params: {
  event: EventConfig;
  category: MediaCategory;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  origin: string;
  guestName?: string;
}): Promise<{ item: UploadSuccessItem; uploadUrl: string; contentType: string }> {
  const { event, category, originalName, sizeBytes, origin, guestName } = params;
  const contentType = resolveContentType(originalName, params.mimeType);
  const prefix = guestName
    ? `${FILE_NAME_PREFIX[category]}-${slugifyGuestName(guestName)}`
    : FILE_NAME_PREFIX[category];
  const fileName = buildSafeFileName(
    prefix,
    originalName,
    getFallbackExtension(category, contentType)
  );

  const uploadUrl = await withFolder(event.driveFolderName, DRIVE_SUBFOLDERS[category], (folderId) =>
    createResumableUploadSession({
      folderId,
      fileName,
      mimeType: contentType,
      sizeBytes,
      origin,
      description: guestName ? `İsim: ${guestName}` : undefined,
    })
  );

  return {
    uploadUrl,
    contentType,
    item: {
      id: crypto.randomUUID(),
      fileName,
      category,
      targetFolder: getTargetFolderPath(event, category),
      mimeType: contentType,
      sizeBytes,
    },
  };
}

/** Saves a guest note as a UTF-8 .txt file in the event's "Notlar" folder. */
export async function handleNoteUpload(params: {
  event: EventConfig;
  noteText: string;
  guestName: string;
}): Promise<UploadSuccessItem> {
  const { event, noteText, guestName } = params;
  const fileName = buildSafeFileName(FILE_NAME_PREFIX.notes, "not.txt", ".txt");
  const content = `${noteText}\n\nİsim: ${guestName}`;
  const saved = await withFolder(event.driveFolderName, DRIVE_SUBFOLDERS.notes, (folderId) =>
    uploadTextFile({ folderId, fileName, content })
  );

  return {
    id: saved.id,
    fileName,
    category: "notes",
    targetFolder: getTargetFolderPath(event, "notes"),
    mimeType: "text/plain; charset=utf-8",
    sizeBytes: Buffer.byteLength(content, "utf8"),
  };
}
