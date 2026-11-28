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
}
