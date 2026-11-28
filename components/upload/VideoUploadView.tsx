"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Film,
  RotateCcw,
  Trash2,
  Video,
} from "lucide-react";
import { UPLOAD_LIMITS, formatBytes } from "@/lib/upload/config";
import { uploadFormDataWithProgress } from "@/lib/upload/client-upload";
import { validateVideoFile } from "@/lib/upload/validation";
import { UploadProgress } from "@/components/ui/UploadProgress";
import { ViewHeader } from "@/components/ui/ViewHeader";

interface VideoUploadViewProps {
  eventSlug: string;
  onBack: () => void;
  onSuccess: () => void;
}

export function VideoUploadView({
  eventSlug,
  onBack,
  onSuccess,
}: VideoUploadViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    const check = validateVideoFile(file);
    if (!check.valid) {
      setError(check.error ?? "Geçersiz video dosyası.");
      event.target.value = "";
      return;
    }

    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setVideoFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    event.target.value = "";
  };

  const clearVideo = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    setVideoFile(null);
    setPreviewUrl(null);
    setError(null);
    setProgress(0);
  };

  const handleCancelUpload = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsUploading(false);
    setProgress(0);
  };

  const handleUpload = async () => {
    if (!videoFile || isUploading) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError(
        "İnternet bağlantısı bulunamadı. Bağlantınız geldiğinde tekrar deneyebilirsiniz."
      );
      return;
    }

    setError(null);
    setIsUploading(true);
    setProgress(3);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const formData = new FormData();
      formData.append("file", videoFile);

      await uploadFormDataWithProgress({
        url: `/api/events/${encodeURIComponent(eventSlug)}/videos`,
        formData,
        onProgress: setProgress,
        signal: controller.signal,
      });

      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Video yüklenirken bir sorun oluştu. Bağlantınızı kontrol edip tekrar deneyin."
      );
      setIsUploading(false);
      setProgress(0);
    } finally {
      abortRef.current = null;
    }
  };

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
      </div>

      <ViewHeader
        eyebrow="Videolar"
        title="Video Yükle"
        description="Galerinden kısa bir video anısı seçip bizimle paylaşabilirsin."
      />

      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Video seç"
      />

      {!videoFile ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="flex min-h-56 w-full flex-col items-center justify-center rounded-3xl border border-dashed border-gold/60 bg-surface/80 p-8 text-center shadow-[0_4px_20px_rgba(44,36,32,0.03)] transition-colors hover:border-gold hover:bg-surface active:scale-[0.99]"
        >
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-gold/40 bg-blush/55 text-rose-ink">
            <Video className="h-6 w-6 stroke-[1.5]" />
          </div>
          <span className="font-serif text-[26px] leading-tight font-medium text-ink">
            Galeriden Video Seç
          </span>
          <span className="mt-2 text-xs font-light tracking-wide text-ink-muted">
            MP4, MOV, WEBM • En fazla {formatBytes(UPLOAD_LIMITS.videoMaxBytes)}
          </span>
        </button>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border-soft bg-surface shadow-[0_4px_20px_rgba(44,36,32,0.04)]">
          {previewUrl && (
            <div className="relative bg-ink/95">
              <video
                src={previewUrl}
                controls
                playsInline
                preload="metadata"
                className="max-h-72 w-full object-contain"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-3 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream text-rose-ink">
                <Film className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">
                  {videoFile.name}
                </p>
                <p className="text-xs text-ink-muted">
                  {formatBytes(videoFile.size)}
                </p>
              </div>
            </div>

            {!isUploading && (
              <button
                type="button"
                onClick={clearVideo}
                aria-label="Videoyu kaldır"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-cream hover:text-ink"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {videoFile && videoFile.size > 30 * 1024 * 1024 && !isUploading && !error && (
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">
          Büyük videoların yüklenmesi bağlantına göre biraz zaman alabilir.
          Yükleme sırasında bu ekranı açık tutmanı öneririz.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-2xl border border-blush-strong bg-blush/40 px-4 py-3 text-sm text-rose-ink"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isUploading && (
        <div className="mt-5 space-y-3">
          <UploadProgress
            percent={progress}
            label="Video gönderiliyor, lütfen sayfayı kapatmayın..."
          />
          <button
            type="button"
            onClick={handleCancelUpload}
            className="w-full py-2 text-center text-xs font-medium text-ink-muted underline underline-offset-4 hover:text-ink"
          >
            Yüklemeyi İptal Et
          </button>
        </div>
      )}

      <div className="mt-auto pt-8">
        <button
          type="button"
          onClick={handleUpload}
          disabled={!videoFile || isUploading}
          className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-medium text-ivory shadow-[0_6px_20px_rgba(44,36,32,0.14)] transition-all hover:bg-ink/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {error && !isUploading ? (
            <>
              <RotateCcw className="h-4 w-4" />
              <span>Tekrar Dene</span>
            </>
          ) : isUploading ? (
            <span>Gönderiliyor...</span>
          ) : (
            <span>Videoyu Gönder</span>
          )}
        </button>
      </div>
    </motion.section>
  );
}
