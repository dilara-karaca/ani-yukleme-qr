import { createMediaSessionHandler } from "@/lib/upload/media-route";
import { validateVideoFile } from "@/lib/upload/validation";

export const runtime = "nodejs";

export const POST = createMediaSessionHandler({
  category: "videos",
  validate: validateVideoFile,
  rateLimitPerMinute: 60,
  requireGuestName: true,
  messages: {
    success: "Video yükleme oturumu hazır.",
    missingFile: "Lütfen bir video seçin.",
    failure: "Video yüklenemedi. Bağlantınızı kontrol edip tekrar deneyin.",
  },
});
