import { createMediaSessionHandler } from "@/lib/upload/media-route";
import { validateAudioFile } from "@/lib/upload/validation";

export const runtime = "nodejs";

export const POST = createMediaSessionHandler({
  category: "audio",
  validate: validateAudioFile,
  rateLimitPerMinute: 60,
  requireGuestName: true,
  messages: {
    success: "Ses kaydı yükleme oturumu hazır.",
    missingFile: "Lütfen önce bir ses kaydı oluşturun.",
    failure: "Ses kaydınız gönderilemedi. Lütfen tekrar deneyin.",
  },
});
