import { NextResponse } from "next/server";
import { getEventBySlug } from "@/lib/events";
import { ACCESS_KEY_HEADER, hasEventAccess } from "@/lib/events-access";
import { DriveError, isDriveConfigured } from "@/lib/google/drive";
import { checkRateLimit, getClientIdentifier } from "@/lib/upload/rate-limit";
import {
  ACCESS_DENIED_ERROR,
  STORAGE_NOT_CONFIGURED_ERROR,
  jsonError,
} from "@/lib/upload/request";
import { handleNoteUpload } from "@/lib/upload/storage";
import { validateNoteText } from "@/lib/upload/validation";
import type { UploadApiResponse } from "@/types/memory";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const event = getEventBySlug(slug);

  if (!event) {
    return jsonError(404, "Etkinlik bulunamadı.", "Geçersiz etkinlik adresi.");
  }

  if (!hasEventAccess(event.slug, request.headers.get(ACCESS_KEY_HEADER))) {
    return jsonError(403, "Erişim reddedildi.", ACCESS_DENIED_ERROR);
  }

  // Generous limit: guests at the venue usually share one Wi-Fi IP address
  const rate = checkRateLimit({
    key: `notes:${event.slug}:${getClientIdentifier(request)}`,
    limit: 60,
    windowMs: 60 * 1000,
  });

  if (!rate.allowed) {
    return jsonError(
      429,
      "Çok fazla istek.",
      "Lütfen biraz bekleyip tekrar deneyin.",
      rate.retryAfterSeconds ? { "Retry-After": String(rate.retryAfterSeconds) } : undefined
    );
  }

  if (!isDriveConfigured()) {
    console.error("[upload:notes] Google Drive env variables are missing (see .env.example).");
    return jsonError(503, "Depolama hazır değil.", STORAGE_NOT_CONFIGURED_ERROR);
  }

  let rawNote = "";
  try {
    const body = (await request.json()) as { note?: unknown };
    rawNote = typeof body?.note === "string" ? body.note : "";
  } catch {
    rawNote = "";
  }

  const check = validateNoteText(rawNote);
  if (!check.valid) {
    return jsonError(400, "Geçersiz not.", check.error ?? "Geçersiz not.");
  }

  try {
    const item = await handleNoteUpload({ event, noteText: check.sanitized });

    return NextResponse.json<UploadApiResponse>(
      {
        ok: true,
        message: "Notunuz başarıyla alındı.",
        items: [item],
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof DriveError) {
      console.error(`[upload:notes] ${error.message}`, error.status, error.detail);
    } else {
      console.error("[upload:notes] Unexpected error", error);
    }
    return jsonError(
      500,
      "Gönderim başarısız.",
      "Notunuz gönderilirken bir sorun oluştu. Lütfen tekrar deneyin."
    );
  }
}
