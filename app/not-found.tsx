import Link from "next/link";
import { PageShell } from "@/components/ui/PageShell";

export default function NotFound() {
  return (
    <PageShell>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <p className="text-xs font-medium tracking-[0.2em] uppercase text-gold">
          404
        </p>
        <h1 className="mt-3 font-serif text-3xl font-medium text-ink">
          Etkinlik Bulunamadı
        </h1>
        <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-muted">
          Aradığınız etkinlik sayfası mevcut değil veya bağlantı hatalı
          olabilir.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full border border-border-soft bg-surface px-6 py-3 text-sm font-medium text-ink transition-colors hover:border-gold"
        >
          Ana Sayfaya Dön
        </Link>
      </div>
    </PageShell>
  );
}
