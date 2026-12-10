import { NextResponse } from "next/server";
import { getEventBySlug } from "@/lib/events";
import { DriveError, isDriveConfigured } from "@/lib/google/drive";
import type { UploadApiResponse, UploadSessionRequest } from "@/types/memory";
import { checkRateLimit, getClientIdentifier } from "./rate-limit";
import {
  STORAGE_NOT_CONFIGURED_ERROR,
  jsonError,
  resolveTrustedOrigin,
} from "./request";
import { createMediaUploadSession, type MediaCategory } from "./storage";
import { validateGuestName, type ValidationResult } from "./validation";

interface MediaRouteOptions {
  category: MediaCategory;
  validate: (file: { name: string; type: string; size: number }) => ValidationResult;
  /** Max upload sessions per client IP per minute */
  rateLimitPerMinute: number;
  /** When true, request body must include a valid guest name */
  requireGuestName?: boolean;
  messages: {
    success: string;
    missingFile: string;
    failure: string;
  };
}

function parseSessionRequest(body: unknown): UploadSessionRequest | null {
  if (!body || typeof body !== "object") return null;
  const { fileName, mimeType, size, name } = body as Record<string, unknown>;
  if (typeof fileName !== "string" || fileName.length === 0 || fileName.length > 255) return null;
  if (typeof mimeType !== "string" || mimeType.length > 128) return null;
  if (typeof size !== "number" || !Number.isSafeInteger(size)) return null;
  const request: UploadSessionRequest = { fileName, mimeType, size };
  if (typeof name === "string") {
    request.name = name;
  }
  return request;
}

/**
 * Builds the POST handler for /api/events/[slug]/{photos|videos|audio}.
 *
 * The route no longer receives the file itself. The browser sends only
 * { fileName, mimeType, size }; we validate it and answer with a Google Drive
 * resumable upload URL that the browser uploads the bytes to directly.
 */
export function createMediaSessionHandler(options: MediaRouteOptions) {
  return async function POST(
    request: Request,
    context: { params: Promise<{ slug: string }> }
  ): Promise<NextResponse<UploadApiResponse>> {
    const { slug } = await context.params;
    const event = getEventBySlug(slug);

    if (!event) {
      return jsonError(404, "Etkinlik bulunamadı.", "Geçersiz etkinlik adresi.");
    }

    const rate = checkRateLimit({
      key: `${options.category}:${event.slug}:${getClientIdentifier(request)}`,
      limit: options.rateLimitPerMinute,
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

    const origin = resolveTrustedOrigin(request);
    if (!origin) {
      return jsonError(403, "İzin verilmeyen istek.", "Bu sayfadan yükleme yapılamıyor.");
    }

    if (!isDriveConfigured()) {
      console.error("[upload] Google Drive env variables are missing (see .env.example).");
      return jsonError(503, "Depolama hazır değil.", STORAGE_NOT_CONFIGURED_ERROR);
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const sessionRequest = parseSessionRequest(body);
    if (!sessionRequest) {
      return jsonError(400, "Dosya bilgisi eksik.", options.messages.missingFile);
    }

    const check = options.validate({
      name: sessionRequest.fileName,
      type: sessionRequest.mimeType,
      size: sessionRequest.size,
    });
    if (!check.valid) {
      return jsonError(400, "Geçersiz dosya.", check.error ?? "Geçersiz dosya.");
    }

    let guestName: string | undefined;
    if (options.requireGuestName) {
      const nameCheck = validateGuestName(sessionRequest.name ?? "");
      if (!nameCheck.valid) {
        return jsonError(
          400,
          "Geçersiz isim.",
          nameCheck.error ?? "Lütfen isim soyisim yazın."
        );
      }
      guestName = nameCheck.sanitized;
    }

    try {
      const { item, uploadUrl, contentType } = await createMediaUploadSession({
        event,
        category: options.category,
        originalName: sessionRequest.fileName,
        mimeType: sessionRequest.mimeType,
        sizeBytes: sessionRequest.size,
        origin,
        guestName,
      });

      return NextResponse.json<UploadApiResponse>(
        {
          ok: true,
          message: options.messages.success,
          items: [item],
          uploadUrl,
          contentType,
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    } catch (error) {
      if (error instanceof DriveError) {
        console.error(`[upload:${options.category}] ${error.message}`, error.status, error.detail);
      } else {
        console.error(`[upload:${options.category}] Unexpected error`, error);
      }
      return jsonError(500, "Yükleme başlatılamadı.", options.messages.failure);
    }
  };
}
