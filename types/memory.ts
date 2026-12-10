export type MemoryCategory = "photos" | "videos" | "notes" | "audio";

export interface EventConfig {
  slug: string;
  title: string;
  /** Ana ekranda iki satır olarak gösterilen isimler */
  names: [string, string];
  /** Etkinlik tarihi — buradan kolayca güncellenebilir */
  dateLabel: string;
  subtitle: string;
  /** Google Drive entegrasyonu eklendiğinde kullanılacak kök klasör adı */
  driveFolderName: string;
}

export interface UploadSuccessItem {
  id: string;
  fileName: string;
  category: MemoryCategory;
  targetFolder: string;
  mimeType: string;
  sizeBytes: number;
}

export interface UploadApiResponse {
  ok: boolean;
  message: string;
  items?: UploadSuccessItem[];
  error?: string;
  /** Media only: one-time Google Drive resumable session URL the browser uploads the file to */
  uploadUrl?: string;
  /** Media only: Content-Type the browser must use when sending the file to uploadUrl */
  contentType?: string;
}

/** Body the browser sends to open a media upload session */
export interface UploadSessionRequest {
  fileName: string;
  mimeType: string;
  size: number;
  /** Required for audio uploads: guest display name */
  name?: string;
}
