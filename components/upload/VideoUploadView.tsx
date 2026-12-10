"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Plus,
  RotateCcw,
  Trash2,
  Video,
} from "lucide-react";
import { UPLOAD_LIMITS, formatBytes } from "@/lib/upload/config";
import { uploadFileDirect } from "@/lib/upload/client-upload";
import { validateGuestName, validateVideoFile } from "@/lib/upload/validation";
import { UploadProgress } from "@/components/ui/UploadProgress";
import { ViewHeader } from "@/components/ui/ViewHeader";

type VideoUploadStatus = "pending" | "uploading" | "success" | "error";

interface SelectedVideo {
  id: string;
  file: File;
  previewUrl: string;
  status: VideoUploadStatus;
  progress: number;
  error: string | null;
}

interface VideoUploadViewProps {
  eventSlug: string;
  onBack: () => void;
  onSuccess: () => void;
}

const LARGE_UPLOAD_BYTES = 30 * 1024 * 1024;

export function VideoUploadView({
  eventSlug,
  onBack,
  onSuccess,
}: VideoUploadViewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cancelledRef = useRef(false);

  const [videos, setVideos] = useState<SelectedVideo[]>([]);
  const [guestName, setGuestName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const trimmedName = guestName.trim();
  const isNameTooLong = guestName.length > UPLOAD_LIMITS.guestNameMaxLength;
  const canUpload =
    videos.length > 0 &&
    trimmedName.length > 0 &&
    !isNameTooLong &&
    !isUploading;

  // Latest list for async code and unmount cleanup (state updates are not synchronous)
  const videosRef = useRef<SelectedVideo[]>([]);
  videosRef.current = videos;

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      for (const item of videosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    setError(null);
    const incoming = Array.from(fileList);
    const remainingSlots = UPLOAD_LIMITS.videoMaxCount - videos.length;

    if (remainingSlots <= 0) {
      setError(`Tek seferde en fazla ${UPLOAD_LIMITS.videoMaxCount} video seçebilirsiniz.`);
      event.target.value = "";
      return;
    }

    const accepted: SelectedVideo[] = [];
    let firstError: string | null = null;

    for (const file of incoming.slice(0, remainingSlots)) {
      const check = validateVideoFile(file);
      if (!check.valid) {
        firstError = firstError ?? check.error ?? "Geçersiz video dosyası.";
        continue;
      }
      accepted.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        status: "pending",
        progress: 0,
        error: null,
      });
    }

    if (incoming.length > remainingSlots) {
      firstError =
        firstError ??
        `En fazla ${UPLOAD_LIMITS.videoMaxCount} video seçebilirsiniz. İlk ${remainingSlots} video eklendi.`;
    }

    if (accepted.length > 0) setVideos((prev) => [...prev, ...accepted]);
    if (firstError) setError(firstError);
    event.target.value = "";
  };

  const removeVideo = (id: string) => {
    setVideos((prev) => {
      const target = prev.find((v) => v.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((v) => v.id !== id);
    });
    setError(null);
  };

  const updateVideo = (
    id: string,
    patch: Partial<Pick<SelectedVideo, "status" | "progress" | "error">>
  ) => {
    setVideos((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  /** Uploads one video; returns its final status */
  const uploadSingleVideo = async (
    video: SelectedVideo,
    name: string
  ): Promise<VideoUploadStatus> => {
    const controller = new AbortController();
    abortRef.current = controller;
    updateVideo(video.id, { status: "uploading", progress: 2, error: null });

    try {
      await uploadFileDirect({
        eventSlug,
        category: "videos",
        file: video.file,
        guestName: name,
        signal: controller.signal,
        onStatusChange: (status) => setIsReconnecting(status === "reconnecting"),
        onProgress: (percent) => updateVideo(video.id, { progress: percent }),
      });
      updateVideo(video.id, { status: "success", progress: 100, error: null });
      return "success";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        // Cancelled by the guest: put it back in the queue, not an error
        updateVideo(video.id, { status: "pending", progress: 0, error: null });
        return "pending";
      }
      updateVideo(video.id, {
        status: "error",
        progress: 0,
        error:
          err instanceof Error
            ? err.message
            : "Video yüklenemedi. Tekrar deneyebilirsiniz.",
      });
      return "error";
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setIsReconnecting(false);
    }
  };

  const handleUploadQueue = async (targetIds?: string[]) => {
    if (isUploading) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError("İnternet bağlantısı bulunamadı. Bağlantınız geldiğinde tekrar deneyebilirsiniz.");
      return;
    }

    const nameCheck = validateGuestName(guestName);
    if (!nameCheck.valid) {
      setError(nameCheck.error ?? "Lütfen isim soyisim yazın.");
      return;
    }

    const current = videosRef.current;
    const queue = targetIds
      ? current.filter((v) => targetIds.includes(v.id))
      : current.filter((v) => v.status === "pending" || v.status === "error");
    if (queue.length === 0) return;

    setError(null);
    setIsUploading(true);
    cancelledRef.current = false;

    const statusMap = new Map<string, VideoUploadStatus>(current.map((v) => [v.id, v.status]));

    // One video at a time: on mobile data parallel uploads would only slow each other down
    for (const item of queue) {
      if (cancelledRef.current) break;
      statusMap.set(item.id, await uploadSingleVideo(item, nameCheck.sanitized));
    }

    setIsUploading(false);

    const statuses = Array.from(statusMap.values());
    if (statuses.length > 0 && statuses.every((s) => s === "success")) {
      onSuccess();
      return;
    }

    const failed = statuses.filter((s) => s === "error").length;
    if (failed > 0) {
      setError(
        failed === 1
          ? "1 video yüklenemedi. Aşağıdaki butondan tekrar deneyebilirsiniz."
          : `${failed} video yüklenemedi. Başarısız olanları tekrar deneyebilirsiniz.`
      );
    }
  };

  const handleCancelUpload = () => {
    cancelledRef.current = true;
    abortRef.current?.abort();
  };

  const totalCount = videos.length;
  const completedCount = videos.filter((v) => v.status === "success").length;
  const failedCount = videos.filter((v) => v.status === "error").length;
  const pendingCount = videos.filter((v) => v.status === "pending").length;
  const activeIndex = videos.findIndex((v) => v.status === "uploading");
  const remainingBytes = videos
    .filter((v) => v.status !== "success")
    .reduce((sum, v) => sum + v.file.size, 0);

  const overallPercent =
    totalCount === 0
      ? 0
      : Math.round(
          videos.reduce((sum, v) => {
            if (v.status === "success") return sum + 100;
            if (v.status === "uploading") return sum + v.progress;
            return sum;
          }, 0) / totalCount
        );

  const progressLabel = isReconnecting
    ? "Bağlantı bekleniyor, kaldığı yerden devam edilecek..."
    : activeIndex >= 0
      ? totalCount > 1
        ? `Video ${activeIndex + 1} / ${totalCount} gönderiliyor, lütfen sayfayı kapatmayın...`
        : "Video gönderiliyor, lütfen sayfayı kapatmayın..."
      : `${completedCount} / ${totalCount} video yüklendi`;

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
          {videos.length} / {UPLOAD_LIMITS.videoMaxCount}
        </span>
      </div>

      <ViewHeader
        eyebrow="Videolar"
        title="Video Yükle"
        description="Galerinden bir veya birden fazla video anısı seçip bizimle paylaşabilirsin."
      />

      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm,video/x-m4v,video/3gpp,.mp4,.mov,.m4v,.webm,.3gp"
        multiple
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Video seç"
      />

      {videos.length === 0 ? (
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
            MP4, MOV, M4V, WEBM, 3GP • En fazla {UPLOAD_LIMITS.videoMaxCount} video, her biri{" "}
            {formatBytes(UPLOAD_LIMITS.videoMaxBytes)}
          </span>
        </button>
      ) : (
        <ul className="space-y-2.5">
          {videos.map((video) => (
            <li
              key={video.id}
              className={`overflow-hidden rounded-2xl border bg-surface shadow-[0_2px_12px_rgba(44,36,32,0.03)] ${
                video.status === "error"
                  ? "border-rose-ink/50"
                  : video.status === "success"
                    ? "border-gold/70"
                    : "border-border-soft"
              }`}
            >
              <div className="flex items-center gap-3 p-2.5 pr-3">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ink/90">
                  {/* "#t=0.1" makes iOS Safari render the first frame as a thumbnail */}
                  <video
                    src={`${video.previewUrl}#t=0.1`}
                    muted
                    playsInline
                    preload="metadata"
                    className="h-full w-full object-cover"
                  />
                  {video.status === "success" && (
                    <div
                      aria-label="Yüklendi"
                      className="absolute inset-0 flex items-center justify-center bg-ink/45 text-ivory"
                    >
                      <Check className="h-5 w-5 stroke-[2.2]" />
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{video.file.name}</p>
                  <p
                    className={`mt-0.5 text-xs ${
                      video.status === "error" ? "text-rose-ink" : "text-ink-muted"
                    }`}
                  >
                    {formatBytes(video.file.size)}
                    {video.status === "uploading" && ` • %${video.progress}`}
                    {video.status === "success" && " • Yüklendi"}
                    {video.status === "error" && " • Yüklenemedi"}
                  </p>
                  {video.status === "uploading" && (
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-cream">
                      <div
                        className="h-full rounded-full bg-rose-ink transition-[width] duration-200 ease-out"
                        style={{ width: `${video.progress}%` }}
                      />
                    </div>
                  )}
                </div>

                {!isUploading && video.status === "error" && (
                  <button
                    type="button"
                    onClick={() => handleUploadQueue([video.id])}
                    aria-label="Bu videoyu tekrar yükle"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-rose-ink transition-colors hover:bg-cream"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
                {!isUploading && video.status !== "success" && (
                  <button
                    type="button"
                    onClick={() => removeVideo(video.id)}
                    aria-label="Videoyu kaldır"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-cream hover:text-ink"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </li>
          ))}

          {videos.length < UPLOAD_LIMITS.videoMaxCount && !isUploading && (
            <li>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-gold/60 bg-surface/70 text-sm font-medium text-ink-muted transition-colors hover:border-gold hover:text-ink active:scale-[0.99]"
              >
                <Plus className="h-4 w-4" />
                <span>Video Ekle</span>
              </button>
            </li>
          )}
        </ul>
      )}

      <div className="mt-4 rounded-2xl border border-border-soft bg-surface px-4 py-3 shadow-[0_4px_20px_rgba(44,36,32,0.03)] focus-within:border-gold">
        <label
          htmlFor="video-guest-name"
          className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px] font-medium tracking-[0.14em] uppercase text-ink-muted"
        >
          <span>İsim Soyisim</span>
          <span className="normal-case tracking-normal font-light text-ink-muted/75">
            Zorunlu
          </span>
        </label>
        <input
          id="video-guest-name"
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

      {remainingBytes > LARGE_UPLOAD_BYTES && !isUploading && !error && (
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">
          Toplam {formatBytes(remainingBytes)} gönderilecek. Bağlantına göre biraz zaman
          alabilir; yükleme sırasında bu ekranı açık tutmanı öneririz.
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
          <UploadProgress percent={overallPercent} label={progressLabel} />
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
          onClick={() => handleUploadQueue()}
          disabled={
            !canUpload || (pendingCount === 0 && failedCount === 0)
          }
          className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-medium text-ivory shadow-[0_6px_20px_rgba(44,36,32,0.14)] transition-all hover:bg-ink/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isUploading ? (
            <span>
              Gönderiliyor... ({completedCount}/{totalCount})
            </span>
          ) : failedCount > 0 && pendingCount === 0 ? (
            <>
              <RotateCcw className="h-4 w-4" />
              <span>
                {failedCount === 1
                  ? "Başarısız Videoyu Tekrar Dene"
                  : `Başarısızları Tekrar Dene (${failedCount})`}
              </span>
            </>
          ) : (
            <span>
              {pendingCount + failedCount > 1
                ? `${pendingCount + failedCount} Videoyu Gönder`
                : "Videoyu Gönder"}
            </span>
          )}
        </button>
      </div>
    </motion.section>
  );
}
