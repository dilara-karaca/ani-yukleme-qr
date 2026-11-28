import type { UploadApiResponse } from "@/types/memory";

export interface UploadWithProgressOptions {
  url: string;
  formData: FormData;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

/**
 * Mobil bağlantılarda gerçek yükleme yüzdesi (progress) ve bağlantı kopması tespiti için
 * XMLHttpRequest tabanlı upload yardımcısı.
 */
export function uploadFormDataWithProgress({
  url,
  formData,
  onProgress,
  signal,
}: UploadWithProgressOptions): Promise<UploadApiResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    const handleAbort = () => {
      xhr.abort();
      reject(new Error("Yükleme iptal edildi."));
    };

    if (signal) {
      if (signal.aborted) {
        reject(new Error("Yükleme iptal edildi."));
        return;
      }
      signal.addEventListener("abort", handleAbort, { once: true });
    }

    const cleanup = () => {
      if (signal) {
        signal.removeEventListener("abort", handleAbort);
      }
    };

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.min(
          99,
          Math.round((event.loaded / event.total) * 100)
        );
        onProgress(percent);
      }
    });

    xhr.addEventListener("load", () => {
      cleanup();
      let payload: UploadApiResponse | null = null;
      try {
        payload = JSON.parse(xhr.responseText) as UploadApiResponse;
      } catch {
        payload = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && payload?.ok) {
        onProgress?.(100);
        resolve(payload);
        return;
      }

      const errorMessage =
        payload?.error ||
        (xhr.status === 413
          ? "Dosya boyutu izin verilen limiti aşıyor."
          : xhr.status === 429
            ? "Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar deneyin."
            : "Yükleme sırasında bir sorun oluştu. Lütfen tekrar deneyin.");

      reject(new Error(errorMessage));
    });

    xhr.addEventListener("error", () => {
      cleanup();
      reject(
        new Error(
          "İnternet bağlantısı kesildi veya sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin."
        )
      );
    });

    xhr.addEventListener("timeout", () => {
      cleanup();
      reject(
        new Error(
          "Yükleme zaman aşımına uğradı. Daha iyi bir bağlantıda tekrar deneyebilirsiniz."
        )
      );
    });

    xhr.open("POST", url);
    xhr.timeout = 5 * 60 * 1000; // Büyük videolar için 5 dakika
    xhr.send(formData);
  });
}
