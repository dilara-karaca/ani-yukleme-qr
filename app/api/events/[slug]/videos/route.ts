import { NextResponse } from "next/server";
import { getEventBySlug } from "@/lib/events";
import { checkRateLimit, getClientIdentifier } from "@/lib/upload/rate-limit";
import { handleMediaUpload } from "@/lib/upload/storage";
import { validateVideoFile } from "@/lib/upload/validation";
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
    key: `videos:${event.slug}:${getClientIdentifier(request)}`,
    limit: 10,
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
          message: "Dosya bulunamadı.",
          error: "Lütfen bir video seçin.",
        },
        { status: 400 }
      );
    }

    const check = validateVideoFile(rawFile);
    if (!check.valid) {
      return NextResponse.json<UploadApiResponse>(
        {
          ok: false,
          message: "Geçersiz dosya.",
          error: check.error,
        },
        { status: 400 }
      );
    }

    const item = await handleMediaUpload({
      event,
      category: "videos",
      file: rawFile,
    });

    return NextResponse.json<UploadApiResponse>(
      {
        ok: true,
        message: "Video başarıyla alındı.",
        items: [item],
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json<UploadApiResponse>(
      {
        ok: false,
        message: "Yükleme başarısız.",
        error: "Video işlenirken bir sorun oluştu. Bağlantınızı kontrol edip tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}
