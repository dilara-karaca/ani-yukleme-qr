"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { AlertCircle, ArrowLeft, Loader2, RotateCcw } from "lucide-react";
import { UPLOAD_LIMITS } from "@/lib/upload/config";
import { ViewHeader } from "@/components/ui/ViewHeader";
import type { UploadApiResponse } from "@/types/memory";

interface NoteFormViewProps {
  eventSlug: string;
  onBack: () => void;
  onSuccess: () => void;
}

export function NoteFormView({
  eventSlug,
  onBack,
  onSuccess,
}: NoteFormViewProps) {
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmedLength = note.trim().length;
  const trimmedName = name.trim();
  const charCount = note.length;
  const isTooLong = charCount > UPLOAD_LIMITS.noteMaxLength;
  const isNameTooLong = name.length > UPLOAD_LIMITS.guestNameMaxLength;
  const canSubmit =
    trimmedLength > 0 &&
    trimmedName.length > 0 &&
    !isTooLong &&
    !isNameTooLong &&
    !isSubmitting;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(
        `/api/events/${encodeURIComponent(eventSlug)}/notes`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ note, name: trimmedName }),
        }
      );

      let data: UploadApiResponse | null = null;
      try {
        data = (await response.json()) as UploadApiResponse;
      } catch {
        data = null;
      }

      if (!response.ok || !data?.ok) {
        throw new Error(
          data?.error ||
            "Notunuz gönderilirken bir sorun oluştu. Lütfen tekrar deneyin."
        );
      }

      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Bağlantı sorunu oluştu. Lütfen tekrar deneyin."
      );
      setIsSubmitting(false);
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
          disabled={isSubmitting}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 -ml-2 text-sm font-medium text-ink-muted transition-colors hover:text-ink disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Geri</span>
        </button>
      </div>

      <ViewHeader
        eyebrow="Notlar"
        title="Not Gönder"
        description="Bizim için güzel dileklerini veya bugünden küçük bir hatıra yazabilirsin."
      />

      <form onSubmit={handleSubmit} className="flex flex-1 flex-col">
        <div className="rounded-3xl border border-border-soft bg-surface p-4 shadow-[0_4px_20px_rgba(44,36,32,0.03)] focus-within:border-gold">
          <label htmlFor="guest-note" className="sr-only">
            Notunuz
          </label>
          <textarea
            id="guest-note"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              if (error) setError(null);
            }}
            disabled={isSubmitting}
            rows={6}
            maxLength={UPLOAD_LIMITS.noteMaxLength}
            placeholder="Sonsuz mutluluklar..."
            className="w-full resize-none bg-transparent text-[17px] leading-relaxed font-light text-ink placeholder:italic placeholder:text-ink-muted/50 focus:outline-none disabled:opacity-60"
          />
          <div className="mt-2 flex items-center justify-end border-t border-border-soft/70 pt-2.5 text-xs tabular-nums text-ink-muted">
            <span className={isTooLong ? "text-rose-ink font-medium" : ""}>
              {charCount} / {UPLOAD_LIMITS.noteMaxLength}
            </span>
          </div>
        </div>

        <div className="mt-3 rounded-2xl border border-border-soft bg-surface px-4 py-3 shadow-[0_4px_20px_rgba(44,36,32,0.03)] focus-within:border-gold">
          <label
            htmlFor="guest-name"
            className="mb-1.5 flex items-baseline justify-between gap-2 text-[11px] font-medium tracking-[0.14em] uppercase text-ink-muted"
          >
            <span>İsim Soyisim</span>
            <span className="normal-case tracking-normal font-light text-ink-muted/75">
              Zorunlu
            </span>
          </label>
          <input
            id="guest-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            disabled={isSubmitting}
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

        <div className="mt-auto pt-8">
          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-medium text-ivory shadow-[0_6px_20px_rgba(44,36,32,0.14)] transition-all hover:bg-ink/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Gönderiliyor...</span>
              </>
            ) : error ? (
              <>
                <RotateCcw className="h-4 w-4" />
                <span>Tekrar Dene</span>
              </>
            ) : (
              <span>Notu Gönder</span>
            )}
          </button>
        </div>
      </form>
    </motion.section>
  );
}
