import { NextResponse } from "next/server";
import { getEventBySlug } from "@/lib/events";
import { checkRateLimit, getClientIdentifier } from "@/lib/upload/rate-limit";
import { handleMediaUpload } from "@/lib/upload/storage";
import { validatePhotoFile } from "@/lib/upload/validation";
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

  // Tek seferde 20 fotoğrafın ayrı isteklerle yüklenmesini ve olası tekrar denemeleri
  // sorunsuz karşılayacak, ancak yoğun spam isteklerini engelleyecek sınır.
  const rate = checkRateLimit({
    key: `photos:${event.slug}:${getClientIdentifier(request)}`,
    limit: 60,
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
    const singleFile = formData.get("file");
    const legacyFiles = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File);

    let file: File | null = null;
    if (singleFile instanceof File) {
      file = singleFile;
    } else if (legacyFiles.length === 1) {
      file = legacyFiles[0];
    } else if (legacyFiles.length > 1) {
      return NextResponse.json<UploadApiResponse>(
        {
          ok: false,
          message: "Tek istekte birden fazla fotoğraf desteklenmiyor.",
          error: "Her fotoğraf ayrı istek olarak gönderilmelidir.",
        },
        { status: 400 }
      );
    }

    if (!file) {
      return NextResponse.json<UploadApiResponse>(
        {
          ok: false,
          message: "Dosya bulunamadı.",
          error: "Lütfen bir fotoğraf seçin.",
        },
        { status: 400 }
      );
    }

    const check = validatePhotoFile(file);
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
      category: "photos",
      file,
    });

    return NextResponse.json<UploadApiResponse>(
      {
        ok: true,
        message: "Fotoğraf başarıyla alındı.",
        items: [item],
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json<UploadApiResponse>(
      {
        ok: false,
        message: "Yükleme başarısız.",
        error: "Fotoğraf işlenirken bir sorun oluştu. Lütfen tekrar deneyin.",
      },
      { status: 500 }
    );
  }
}
