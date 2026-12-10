import { createMediaSessionHandler } from "@/lib/upload/media-route";
import { validatePhotoFile } from "@/lib/upload/validation";

export const runtime = "nodejs";

// Every photo opens its own upload session. The limit is generous on purpose: at the venue
// many guests share one Wi-Fi network, so they all appear to come from the same IP address.
export const POST = createMediaSessionHandler({
  category: "photos",
  validate: validatePhotoFile,
  rateLimitPerMinute: 300,
  requireGuestName: true,
  messages: {
    success: "Fotoğraf yükleme oturumu hazır.",
    missingFile: "Lütfen bir fotoğraf seçin.",
    failure: "Fotoğraf yüklenemedi. Lütfen tekrar deneyin.",
  },
});
