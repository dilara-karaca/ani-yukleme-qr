import { NextResponse } from "next/server";
import { getEventBySlug } from "@/lib/events";
import { checkRateLimit, getClientIdentifier } from "@/lib/upload/rate-limit";
import { handleMediaUpload } from "@/lib/upload/storage";
import { validateAudioFile } from "@/lib/upload/validation";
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
    key: `audio:${event.slug}:${getClientIdentifier(request)}`,
    limit: 15,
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
    const formData = await request.formData();
    const rawFile = formData.get("file");

    if (!(rawFile instanceof File)) {
      return NextResponse.json<UploadApiResponse>(
        {
          ok: false,
          message: "Ses kaydı bulunamadı.",
          error: "Lütfen önce bir ses kaydı oluşturun.",
        },
        { status: 400 }
      );
    }

    const check = validateAudioFile(rawFile);
    if (!check.valid) {
      return NextResponse.json<UploadApiResponse>(
        {
          ok: false,
          message: "Geçersiz ses dosyası.",
          error: check.error,
        },
        { status: 400 }
      );
    }

    const item = await handleMediaUpload({
      event,
      category: "audio",
      file: rawFile,
    });

    return NextResponse.json<UploadApiResponse>(
      {
        ok: true,
        message: "Ses kaydınız başarıyla alındı.",
        items: [item],
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json<UploadApiResponse>(
      {
        ok: false,
        message: "Gönderim başarısız.",
        error: "Ses kaydınız gönderilirken bir sorun oluştu. Lütfen tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}
