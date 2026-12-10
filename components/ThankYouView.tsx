"use client";

import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { Ornament } from "@/components/ui/Ornament";

interface ThankYouViewProps {
  eventTitle: string;
  onReturnHome: () => void;
}

export function ThankYouView({ eventTitle, onReturnHome }: ThankYouViewProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="flex flex-1 flex-col items-center justify-center py-10 text-center"
    >
      <div className="mb-8 flex h-20 w-20 items-center justify-center rounded-full border border-gold/50 bg-blush/60 text-rose-ink shadow-[0_10px_30px_rgba(143,91,88,0.1)]">
        <div className="flex h-14 w-14 items-center justify-center rounded-full border border-gold/30 bg-surface/70">
          <Check className="h-6 w-6 stroke-[1.5]" />
        </div>
      </div>

      <p className="font-serif text-[clamp(1.6rem,6.5vw,2rem)] leading-[1.15] font-light tracking-tight text-ink text-balance">
        {eventTitle}
      </p>

      <h1 className="mt-5 font-serif text-[52px] leading-none font-light tracking-tight text-ink">
        Teşekkürler
      </h1>

      <Ornament className="my-7" />

      <p className="max-w-[17rem] text-[16px] leading-relaxed font-light text-ink-muted text-balance">
        Bu özel günün bir parçasını bizimle paylaştığın için çok teşekkür
        ederiz.
      </p>

      <button
        type="button"
        onClick={onReturnHome}
        className="mt-12 inline-flex min-h-13 w-full max-w-xs items-center justify-center rounded-full border border-gold/50 bg-surface/80 px-6 py-3 text-[13px] font-medium tracking-[0.14em] uppercase text-ink shadow-[0_2px_12px_rgba(44,36,32,0.04)] transition-colors hover:border-gold hover:bg-cream/50 active:scale-[0.99]"
      >
        Ana Sayfaya Dön
      </button>
    </motion.section>
  );
}
