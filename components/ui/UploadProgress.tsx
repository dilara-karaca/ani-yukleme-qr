"use client";

interface UploadProgressProps {
  percent: number;
  label?: string;
}

export function UploadProgress({
  percent,
  label = "Gönderiliyor...",
}: UploadProgressProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full rounded-2xl border border-border-soft bg-surface/90 p-4 shadow-[0_2px_12px_rgba(44,36,32,0.03)]"
    >
      <div className="mb-2 flex items-center justify-between text-xs font-medium text-ink-muted">
        <span>{label}</span>
        <span className="tabular-nums text-ink">%{clamped}</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-cream">
        <div
          className="h-full rounded-full bg-rose-ink transition-[width] duration-200 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
