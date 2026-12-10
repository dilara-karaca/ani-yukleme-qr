"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  Mic,
  RotateCcw,
  Square,
} from "lucide-react";
import { UPLOAD_LIMITS } from "@/lib/upload/config";
import { uploadFileDirect } from "@/lib/upload/client-upload";
import { UploadProgress } from "@/components/ui/UploadProgress";
import { ViewHeader } from "@/components/ui/ViewHeader";

interface AudioRecordViewProps {
  eventSlug: string;
  onBack: () => void;
  onSuccess: () => void;
}

type RecordState = "idle" | "recording" | "recorded";

function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/mp4",
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "";
}

function getExtensionForAudioMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes("mp4") || lower.includes("m4a")) return ".m4a";
  if (lower.includes("ogg")) return ".ogg";
  if (lower.includes("mpeg")) return ".mp3";
  if (lower.includes("wav")) return ".wav";
  return ".webm";
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function AudioRecordView({
  eventSlug,
  onBack,
  onSuccess,
}: AudioRecordViewProps) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [recordState, setRecordState] = useState<RecordState>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioMimeType, setAudioMimeType] = useState<string>("audio/webm");
  const [guestName, setGuestName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isReconnecting, setIsReconnecting] = useState(false);

  const trimmedName = guestName.trim();
  const isNameTooLong = guestName.length > UPLOAD_LIMITS.guestNameMaxLength;
  const canSubmit =
    recordState === "recorded" &&
    !!audioBlob &&
    trimmedName.length > 0 &&
    !isNameTooLong &&
    !isUploading;

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopTimer();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }
      stopTracks();
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl, stopTimer, stopTracks]);

  const stopRecording = useCallback(() => {
    stopTimer();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      mediaRecorderRef.current.stop();
    }
  }, [stopTimer]);

  const startRecording = async () => {
    setError(null);

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError(
        "Tarayıcınız ses kaydını desteklemiyor. Güncel bir mobil tarayıcı ile deneyebilirsiniz."
      );
      return;
    }

    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setAudioBlob(null);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = pickSupportedAudioMimeType();
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        stopTimer();
        stopTracks();

        const finalMime =
          recorder.mimeType || preferredMime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });

        if (blob.size === 0) {
          setError("Ses kaydı alınamadı. Lütfen tekrar deneyin.");
          setRecordState("idle");
          return;
        }

        setAudioMimeType(finalMime);
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        setRecordState("recorded");
      };

      recorder.onerror = () => {
        stopTimer();
        stopTracks();
        setError("Kayıt sırasında bir hata oluştu. Lütfen tekrar deneyin.");
        setRecordState("idle");
      };

      recorder.start(250);
      setElapsedSeconds(0);
      setRecordState("recording");

      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => {
          const next = prev + 1;
          if (next >= UPLOAD_LIMITS.audioMaxDurationSeconds) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } catch (err) {
      stopTracks();
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setError(
          "Mikrofon izni verilmedi. Tarayıcı ayarlarından mikrofon erişimine izin verip tekrar deneyebilirsiniz."
        );
      } else if (err instanceof DOMException && err.name === "NotFoundError") {
        setError("Cihazınızda kullanılabilir bir mikrofon bulunamadı.");
      } else {
        setError("Mikrofona erişilemedi. Lütfen tekrar deneyin.");
      }
      setRecordState("idle");
    }
  };

  const resetRecording = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioUrl(null);
    setAudioBlob(null);
    setElapsedSeconds(0);
    setError(null);
    setRecordState("idle");
  };

  const handleUpload = async () => {
    if (!canSubmit || !audioBlob) return;

    setError(null);
    setIsUploading(true);
    setProgress(5);

    try {
      const ext = getExtensionForAudioMime(audioMimeType);
      const file = new File([audioBlob], `ses-kaydi${ext}`, {
        type: audioMimeType,
      });

      await uploadFileDirect({
        eventSlug,
        category: "audio",
        file,
        guestName: trimmedName,
        onProgress: setProgress,
        onStatusChange: (status) => setIsReconnecting(status === "reconnecting"),
      });

      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ses kaydı gönderilirken bir sorun oluştu. Lütfen tekrar deneyin."
      );
      setIsUploading(false);
      setProgress(0);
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
          disabled={isUploading || recordState === "recording"}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 -ml-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Geri</span>
        </button>
        <span className="text-xs text-ink-muted">
          En fazla {formatDuration(UPLOAD_LIMITS.audioMaxDurationSeconds)}
        </span>
      </div>

      <ViewHeader
        eyebrow="Sesler"
        title="Ses Kaydet"
        description="Sesli bir tebrik veya güzel bir dileğini doğrudan kaydedip bırakabilirsin."
      />

      <div className="flex flex-col items-center justify-center rounded-3xl border border-border-soft bg-surface px-6 py-10 text-center shadow-[0_4px_20px_rgba(44,36,32,0.03)]">
        <div className="mb-4 font-serif text-6xl font-light tabular-nums tracking-tight text-ink">
          {formatDuration(elapsedSeconds)}
        </div>

        {recordState === "idle" && (
          <>
            <button
              type="button"
              onClick={startRecording}
              className="mt-2 flex h-20 w-20 items-center justify-center rounded-full border border-blush-strong bg-blush/70 text-rose-ink shadow-[0_8px_24px_rgba(143,91,88,0.12)] transition-transform hover:scale-[1.02] active:scale-95"
              aria-label="Ses kaydını başlat"
            >
              <Mic className="h-8 w-8 stroke-[1.75]" />
            </button>
            <p className="mt-4 text-sm font-medium text-ink">
              Kayda Başlamak İçin Dokun
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Mikrofon izni istenecektir.
            </p>
          </>
        )}

        {recordState === "recording" && (
          <>
            <button
              type="button"
              onClick={stopRecording}
              className="relative mt-2 flex h-20 w-20 items-center justify-center rounded-full bg-rose-ink text-ivory shadow-[0_8px_24px_rgba(143,91,88,0.28)] transition-transform active:scale-95"
              aria-label="Ses kaydını durdur"
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 animate-ping rounded-full bg-rose-ink/25"
              />
              <Square className="relative h-6 w-6 fill-current" />
            </button>
            <p className="mt-4 text-sm font-medium text-rose-ink">
              Kaydediliyor... Durdurmak için dokun
            </p>
          </>
        )}

        {recordState === "recorded" && audioUrl && (
          <div className="mt-2 w-full space-y-5">
            <audio
              src={audioUrl}
              controls
              preload="metadata"
              className="w-full"
            />
            {!isUploading && (
              <button
                type="button"
                onClick={resetRecording}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-border-soft px-4 py-2 text-xs font-medium text-ink-muted transition-colors hover:border-gold hover:text-ink"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Tekrar Kaydet</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 rounded-2xl border border-border-soft bg-surface px-4 py-3 shadow-[0_4px_20px_rgba(44,36,32,0.03)] focus-within:border-gold">
        <label
          htmlFor="audio-guest-name"
          className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px] font-medium tracking-[0.14em] uppercase text-ink-muted"
        >
          <span>İsim Soyisim</span>
          <span className="normal-case tracking-normal font-light text-ink-muted/75">
            Zorunlu
          </span>
        </label>
        <input
          id="audio-guest-name"
          type="text"
          value={guestName}
          onChange={(e) => {
            setGuestName(e.target.value);
            if (error) setError(null);
          }}
          disabled={isUploading || recordState === "recording"}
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

      {isUploading && (
        <div className="mt-5">
          <UploadProgress
            percent={progress}
            label={isReconnecting ? "Bağlantı bekleniyor, kaldığı yerden devam edilecek..." : "Ses kaydınız gönderiliyor..."}
          />
        </div>
      )}

      <div className="mt-auto pt-8">
        <button
          type="button"
          onClick={handleUpload}
          disabled={!canSubmit}
          className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-medium text-ivory shadow-[0_6px_20px_rgba(44,36,32,0.14)] transition-all hover:bg-ink/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {error && !isUploading && recordState === "recorded" ? (
            <>
              <RotateCcw className="h-4 w-4" />
              <span>Tekrar Dene</span>
            </>
          ) : isUploading ? (
            <span>Gönderiliyor...</span>
          ) : (
            <span>Ses Kaydını Gönder</span>
          )}
        </button>
      </div>
    </motion.section>
  );
}
