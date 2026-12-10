"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  X,
} from "lucide-react";
import { UPLOAD_LIMITS, formatBytes } from "@/lib/upload/config";
import { uploadFileDirect } from "@/lib/upload/client-upload";
import { isHeicFile, validateGuestName, validatePhotoFile } from "@/lib/upload/validation";
import { UploadProgress } from "@/components/ui/UploadProgress";
import { ViewHeader } from "@/components/ui/ViewHeader";

type PhotoUploadStatus = "pending" | "uploading" | "success" | "error";

interface SelectedPhoto {
  id: string;
  file: File;
  previewUrl: string | null;
  isHeic: boolean;
  status: PhotoUploadStatus;
  progress: number;
  error: string | null;
}

interface PhotoUploadViewProps {
  eventSlug: string;
  onBack: () => void;
  onSuccess: () => void;
}

export function PhotoUploadView({
  eventSlug,
  onBack,
  onSuccess,
}: PhotoUploadViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [guestName, setGuestName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const trimmedName = guestName.trim();
  const isNameTooLong = guestName.length > UPLOAD_LIMITS.guestNameMaxLength;
  const canUpload =
    photos.length > 0 &&
    trimmedName.length > 0 &&
    !isNameTooLong &&
    !isUploading;

  // Component kapanırken object URL ve aktif istek temizliği
  const photosRef = useRef<SelectedPhoto[]>([]);
  photosRef.current = photos;

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      for (const item of photosRef.current) {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      }
    };
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    setError(null);
    const incoming = Array.from(fileList);
    const remainingSlots = UPLOAD_LIMITS.photoMaxCount - photos.length;

    if (remainingSlots <= 0) {
      setError(
        `Tek seferde en fazla ${UPLOAD_LIMITS.photoMaxCount} fotoğraf seçebilirsiniz.`
      );
      event.target.value = "";
      return;
    }

    const accepted: SelectedPhoto[] = [];
    let firstError: string | null = null;

    for (const file of incoming.slice(0, remainingSlots)) {
      const check = validatePhotoFile(file);
      if (!check.valid) {
        firstError = firstError ?? check.error ?? "Geçersiz dosya seçildi.";
        continue;
      }

      const heic = isHeicFile(file);
      accepted.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random()
          .toString(36)
          .slice(2, 7)}`,
        file,
        previewUrl: heic ? null : URL.createObjectURL(file),
        isHeic: heic,
        status: "pending",
        progress: 0,
        error: null,
      });
    }

    if (incoming.length > remainingSlots) {
      firstError =
        firstError ??
        `En fazla ${UPLOAD_LIMITS.photoMaxCount} fotoğraf seçebilirsiniz. İlk ${remainingSlots} fotoğraf eklendi.`;
    }

    if (accepted.length > 0) {
      setPhotos((prev) => [...prev, ...accepted]);
    }
    if (firstError) {
      setError(firstError);
    }

    event.target.value = "";
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.id !== id);
    });
    setError(null);
  };

  const updatePhotoState = (
    id: string,
    patch: Partial<Pick<SelectedPhoto, "status" | "progress" | "error">>
  ) => {
    setPhotos((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const uploadSinglePhoto = async (
    photo: SelectedPhoto,
    name: string
  ): Promise<boolean> => {
    const controller = new AbortController();
    abortRef.current = controller;

    updatePhotoState(photo.id, {
      status: "uploading",
      progress: 5,
      error: null,
    });

    try {
      await uploadFileDirect({
        eventSlug,
        category: "photos",
        file: photo.file,
        guestName: name,
        signal: controller.signal,
        onStatusChange: (status) => setIsReconnecting(status === "reconnecting"),
        onProgress: (percent) => {
          updatePhotoState(photo.id, { progress: percent });
        },
      });

      updatePhotoState(photo.id, {
        status: "success",
        progress: 100,
        error: null,
      });
      return true;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Fotoğraf yüklenemedi. Tekrar deneyebilirsiniz.";
      updatePhotoState(photo.id, {
        status: "error",
        progress: 0,
        error: message,
      });
      return false;
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleUploadQueue = async (targetIds?: string[]) => {
    if (isUploading) return;

    const nameCheck = validateGuestName(guestName);
    if (!nameCheck.valid) {
      setError(nameCheck.error ?? "Lütfen isim soyisim yazın.");
      return;
    }

    const currentPhotos = photosRef.current;
    const queue = targetIds
      ? currentPhotos.filter((p) => targetIds.includes(p.id))
      : currentPhotos.filter(
          (p) => p.status === "pending" || p.status === "error"
        );

    if (queue.length === 0) return;

    setError(null);
    setIsUploading(true);

    // Her fotoğrafın güncel durumunu senkron takip et (React state güncellemesini beklemeden)
    const statusMap = new Map<string, PhotoUploadStatus>(
      currentPhotos.map((p) => [p.id, p.status])
    );

    // Kontrollü sıralı yükleme: her fotoğraf ayrı HTTP isteğiyle sırayla gönderilir
    for (const item of queue) {
      const ok = await uploadSinglePhoto(item, nameCheck.sanitized);
      statusMap.set(item.id, ok ? "success" : "error");
    }

    setIsUploading(false);

    const statuses = Array.from(statusMap.values());
    const allSucceeded =
      statuses.length > 0 && statuses.every((s) => s === "success");

    if (allSucceeded) {
      onSuccess();
      return;
    }

    const totalFailed = statuses.filter((s) => s === "error").length;
    if (totalFailed > 0) {
      setError(
        totalFailed === 1
          ? "1 fotoğraf yüklenemedi. Üzerinden veya aşağıdaki butondan tekrar deneyebilirsiniz."
          : `${totalFailed} fotoğraf yüklenemedi. Başarısız olanları tekrar deneyebilirsiniz.`
      );
    }
  };

  const totalCount = photos.length;
  const completedCount = photos.filter((p) => p.status === "success").length;
  const failedCount = photos.filter((p) => p.status === "error").length;
  const pendingCount = photos.filter((p) => p.status === "pending").length;
  const activeIndex = photos.findIndex((p) => p.status === "uploading");

  const overallPercent =
    totalCount === 0
      ? 0
      : Math.round(
          photos.reduce((sum, photo) => {
            if (photo.status === "success") return sum + 100;
            if (photo.status === "uploading") return sum + photo.progress;
            return sum;
          }, 0) / totalCount
        );

  const showOverallProgress =
    isUploading || (completedCount > 0 && completedCount < totalCount);

  const progressLabel = isReconnecting
    ? "Bağlantı bekleniyor, kaldığı yerden devam edilecek..."
    : isUploading
    ? activeIndex >= 0
      ? `Fotoğraf ${activeIndex + 1} / ${totalCount} yükleniyor...`
      : `${completedCount} / ${totalCount} fotoğraf yüklendi`
    : `${completedCount} / ${totalCount} fotoğraf yüklendi`;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="flex flex-1 flex-col"
    >
      <div className="mb-6 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          disabled={isUploading}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 -ml-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Geri</span>
        </button>
        <span className="text-xs font-medium tabular-nums text-ink-muted">
          {photos.length} / {UPLOAD_LIMITS.photoMaxCount}
        </span>
      </div>

      <ViewHeader
        eyebrow="Fotoğraflar"
        title="Fotoğraf Yükle"
        description="Galerinden bir veya birden fazla fotoğraf seçebilirsin."
      />

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif,image/gif,.jpg,.jpeg,.png,.webp,.heic,.heif,.avif,.gif"
        multiple
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Fotoğraf seç"
      />

      {photos.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="flex min-h-56 w-full flex-col items-center justify-center rounded-3xl border border-dashed border-gold/60 bg-surface/80 p-8 text-center shadow-[0_4px_20px_rgba(44,36,32,0.03)] transition-colors hover:border-gold hover:bg-surface active:scale-[0.99]"
        >
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-gold/40 bg-blush/55 text-rose-ink">
            <Camera className="h-6 w-6 stroke-[1.5]" />
          </div>
          <span className="font-serif text-[26px] leading-tight font-medium text-ink">
            Galeriden Fotoğraf Seç
          </span>
          <span className="mt-2 text-xs font-light tracking-wide text-ink-muted">
            JPG, PNG, HEIC, WEBP, AVIF, GIF • En fazla {UPLOAD_LIMITS.photoMaxCount} fotoğraf, her biri{" "}
            {formatBytes(UPLOAD_LIMITS.photoMaxBytes)}
          </span>
        </button>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className={`relative aspect-square overflow-hidden rounded-2xl border bg-cream ${
                  photo.status === "error"
                    ? "border-rose-ink/60"
                    : photo.status === "success"
                      ? "border-gold/70"
                      : "border-border-soft"
                }`}
              >
                {photo.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photo.previewUrl}
                    alt={photo.file.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center p-2 text-center text-ink-muted">
                    <ImageIcon className="mb-1 h-5 w-5 text-rose-ink" />
                    <span className="text-[11px] font-medium">
                      {photo.isHeic ? "HEIC" : "Fotoğraf"}
                    </span>
                    <span className="mt-0.5 text-[10px]">
                      {formatBytes(photo.file.size)}
                    </span>
                  </div>
                )}

                {/* Fotoğraf yükleniyor durumu */}
                {photo.status === "uploading" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/45 p-2 text-ivory backdrop-blur-[1px]">
                    <span className="text-xs font-medium tabular-nums">
                      %{photo.progress}
                    </span>
                    <div className="mt-2 h-1 w-4/5 overflow-hidden rounded-full bg-ivory/30">
                      <div
                        className="h-full rounded-full bg-ivory transition-[width] duration-150"
                        style={{ width: `${photo.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Fotoğraf başarıyla yüklendi rozeti */}
                {photo.status === "success" && (
                  <div
                    aria-label="Yüklendi"
                    className="absolute right-1.5 bottom-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink/85 text-ivory shadow-xs"
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.2]" />
                  </div>
                )}

                {/* Fotoğraf başarısız durumu + tekil retry */}
                {photo.status === "error" && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/60 p-2 text-center text-ivory">
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => handleUploadQueue([photo.id])}
                      aria-label="Bu fotoğrafı tekrar yükle"
                      className="inline-flex items-center gap-1 rounded-full bg-ivory px-2.5 py-1 text-[11px] font-medium text-ink shadow-xs transition-transform active:scale-95 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Tekrar</span>
                    </button>
                  </div>
                )}

                {/* Kaldırma butonu (yüklenmemiş veya hatalı fotoğraflar için) */}
                {!isUploading && photo.status !== "success" && (
                  <button
                    type="button"
                    onClick={() => removePhoto(photo.id)}
                    aria-label="Fotoğrafı kaldır"
                    className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink/75 text-surface backdrop-blur-xs transition-transform active:scale-95"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}

            {photos.length < UPLOAD_LIMITS.photoMaxCount && !isUploading && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex aspect-square flex-col items-center justify-center rounded-2xl border border-dashed border-gold/60 bg-surface/70 text-ink-muted transition-colors hover:border-gold hover:text-ink active:scale-[0.98]"
              >
                <Plus className="mb-1 h-5 w-5" />
                <span className="text-xs font-medium">Ekle</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-border-soft bg-surface px-4 py-3 shadow-[0_4px_20px_rgba(44,36,32,0.03)] focus-within:border-gold">
        <label
          htmlFor="photo-guest-name"
          className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px] font-medium tracking-[0.14em] uppercase text-ink-muted"
        >
          <span>İsim Soyisim</span>
          <span className="normal-case tracking-normal font-light text-ink-muted/75">
            Zorunlu
          </span>
        </label>
        <input
          id="photo-guest-name"
          type="text"
          value={guestName}
          onChange={(e) => {
            setGuestName(e.target.value);
            if (error) setError(null);
          }}
          disabled={isUploading}
          required
          autoComplete="name"
          maxLength={UPLOAD_LIMITS.guestNameMaxLength}
          placeholder="Adın ve soyadın"
          className="w-full bg-transparent text-[16px] leading-snug font-light text-ink placeholder:italic placeholder:text-ink-muted/50 focus:outline-none disabled:opacity-60"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-blush-strong bg-blush/40 px-4 py-3 text-sm text-rose-ink"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showOverallProgress && (
        <div className="mt-5">
          <UploadProgress percent={overallPercent} label={progressLabel} />
        </div>
      )}

      <div className="mt-auto pt-8">
        <button
          type="button"
          onClick={() => handleUploadQueue()}
          disabled={
            !canUpload ||
            (pendingCount === 0 && failedCount === 0)
          }
          className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-medium text-ivory shadow-[0_6px_20px_rgba(44,36,32,0.14)] transition-all hover:bg-ink/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isUploading ? (
            <span>
              Gönderiliyor... ({completedCount}/{totalCount})
            </span>
          ) : failedCount > 0 ? (
            <>
              <RotateCcw className="h-4 w-4" />
              <span>
                {failedCount === 1
                  ? "Başarısız Fotoğrafı Tekrar Dene"
                  : `Başarısızları Tekrar Dene (${failedCount})`}
              </span>
            </>
          ) : (
            <span>
              {pendingCount > 1
                ? `${pendingCount} Fotoğrafı Gönder`
                : "Fotoğrafı Gönder"}
            </span>
          )}
        </button>
      </div>
    </motion.section>
  );
}
