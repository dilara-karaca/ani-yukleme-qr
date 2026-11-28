import { NextResponse } from "next/server";
import { getEventBySlug } from "@/lib/events";
import { checkRateLimit, getClientIdentifier } from "@/lib/upload/rate-limit";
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
    return NextResponse.json<UploadApiResponse>(
      { ok: false, message: "Etkinlik bulunamadı.", error: "Geçersiz etkinlik adresi." },
      { status: 404 }
    );
  }

  const rate = checkRateLimit({
    key: `notes:${event.slug}:${getClientIdentifier(request)}`,
    limit: 20,
    windowMs: 60 * 1000,
  });

  if (!rate.allowed) {
    return NextResponse.json<UploadApiResponse>(
      {
        ok: false,
        message: "Çok fazla istek.",
        error: "Lütfen biraz bekleyip tekrar deneyin.",
      },
      {
        status: 429,
        headers: rate.retryAfterSeconds
          ? { "Retry-After": String(rate.retryAfterSeconds) }
          : undefined,
      }
    );
  }

  try {
    const body = (await request.json()) as { note?: unknown };
    const rawNote = typeof body?.note === "string" ? body.note : "";
    const check = validateNoteText(rawNote);

    if (!check.valid) {
      return NextResponse.json<UploadApiResponse>(
        {
          ok: false,
          message: "Geçersiz not.",
          error: check.error,
        },
        { status: 400 }
      );
    }

    const item = await handleNoteUpload({
      event,
      noteText: check.sanitized,
    });

    return NextResponse.json<UploadApiResponse>(
      {
        ok: true,
        message: "Notunuz başarıyla alındı.",
        items: [item],
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json<UploadApiResponse>(
      {
        ok: false,
        message: "Gönderim başarısız.",
        error: "Notunuz gönderilirken bir sorun oluştu. Lütfen tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}
