import { QrCode } from "lucide-react";
import type { EventConfig } from "@/types/memory";
import { PageShell } from "@/components/ui/PageShell";
import { Ornament } from "@/components/ui/Ornament";

interface AccessRequiredViewProps {
  event: EventConfig;
}

/** Shown when the page is opened without the key from the QR code (or with a wrong one). */
export function AccessRequiredView({ event }: AccessRequiredViewProps) {
  return (
    <PageShell>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <p className="text-[11px] font-medium tracking-[0.3em] uppercase text-gold">
          {event.title}
        </p>

        <div className="mt-8 flex h-20 w-20 items-center justify-center rounded-full border border-gold/50 bg-blush/60 text-rose-ink">
          <QrCode className="h-8 w-8 stroke-[1.5]" />
        </div>

        <h1 className="mt-7 font-serif text-[40px] leading-none font-light tracking-tight text-ink">
          QR Kodu Okut
        </h1>

        <Ornament className="my-6" />

        <p className="max-w-[18rem] font-serif text-[20px] italic leading-snug text-ink-muted text-balance">
          Anılarını paylaşmak için masalardaki QR kodu telefonunun kamerasıyla okutman yeterli.
        </p>

        <p className="mt-8 max-w-[17rem] text-xs leading-relaxed text-ink-muted/80">
          QR kodu okuttuğun hâlde bu ekranı görüyorsan, bağlantıyı yeniden açmayı dene.
        </p>
      </div>
    </PageShell>
  );
}
