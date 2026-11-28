"use client";

import { useState } from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import { Camera, ChevronRight, Mail, Mic, Video } from "lucide-react";
import type { EventConfig, MemoryCategory } from "@/types/memory";
import { PageShell } from "@/components/ui/PageShell";
import { Ornament } from "@/components/ui/Ornament";
import { ThankYouView } from "@/components/ThankYouView";
import { PhotoUploadView } from "@/components/upload/PhotoUploadView";
import { VideoUploadView } from "@/components/upload/VideoUploadView";
import { NoteFormView } from "@/components/upload/NoteFormView";
import { AudioRecordView } from "@/components/upload/AudioRecordView";

type ActiveView = "home" | MemoryCategory | "thank-you";

interface EventHubProps {
  event: EventConfig;
}

const ACTION_CARDS: Array<{
  id: MemoryCategory;
  title: string;
  subtitle: string;
  icon: typeof Camera;
}> = [
  {
    id: "photos",
    title: "Fotoğraf Yükle",
    subtitle: "Galerinden anılarını seç",
    icon: Camera,
  },
  {
    id: "videos",
    title: "Video Yükle",
    subtitle: "Kısa bir an paylaş",
    icon: Video,
  },
  {
    id: "notes",
    title: "Not Gönder",
    subtitle: "Güzel dileklerini yaz",
    icon: Mail,
  },
  {
    id: "audio",
    title: "Ses Kaydet",
    subtitle: "Sesinle bir mesaj bırak",
    icon: Mic,
  },
];

const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.2 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};

export function EventHub({ event }: EventHubProps) {
  const [view, setView] = useState<ActiveView>("home");

  const handleSuccess = () => setView("thank-you");
  const handleReturnHome = () => setView("home");

  return (
    <PageShell>
      <AnimatePresence mode="wait">
        {view === "home" && (
          <motion.div
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="flex flex-1 flex-col"
          >
            <header className="pt-2 pb-10 text-center">
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="flex items-center justify-center gap-3 text-[11px] font-medium tracking-[0.32em] uppercase text-gold"
              >
                <span className="h-px w-8 bg-gold/50" aria-hidden="true" />
                {event.dateLabel}
                <span className="h-px w-8 bg-gold/50" aria-hidden="true" />
              </motion.p>

              <motion.h1
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: "easeOut" }}
                aria-label={event.title}
                className="mt-7 font-serif leading-[0.95] font-light text-ink"
              >
                <span className="block text-[64px] tracking-tight" aria-hidden="true">
                  {event.names[0]}
                </span>
                <span
                  className="-my-1 block font-script text-[56px] leading-none font-normal text-gold"
                  aria-hidden="true"
                >
                  &amp;
                </span>
                <span className="block text-[64px] tracking-tight" aria-hidden="true">
                  {event.names[1]}
                </span>
              </motion.h1>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.25 }}
              >
                <Ornament className="mt-8" />
                <p className="mx-auto mt-6 max-w-[18rem] font-serif text-[22px] italic leading-snug text-ink-muted text-balance">
                  {event.subtitle}
                </p>
              </motion.div>
            </header>

            <motion.nav
              aria-label="Anı paylaşım seçenekleri"
              variants={listVariants}
              initial="hidden"
              animate="show"
              className="flex flex-col gap-3.5"
            >
              {ACTION_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <motion.button
                    key={card.id}
                    type="button"
                    variants={itemVariants}
                    onClick={() => setView(card.id)}
                    className="group flex min-h-24 w-full items-center gap-4 rounded-[28px] border border-border-soft bg-surface/90 py-4 pr-5 pl-4 text-left shadow-[0_6px_24px_rgba(44,36,32,0.04)] transition-all duration-200 hover:border-gold/60 hover:shadow-[0_10px_32px_rgba(44,36,32,0.07)] active:scale-[0.985]"
                  >
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-blush/55 text-rose-ink transition-colors duration-200 group-hover:bg-blush">
                      <Icon className="h-6 w-6 stroke-[1.5]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-serif text-[25px] leading-tight font-medium tracking-tight text-ink">
                        {card.title}
                      </span>
                      <span className="mt-1 block text-[13px] font-light tracking-wide text-ink-muted">
                        {card.subtitle}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 stroke-[1.5] text-gold transition-transform duration-200 group-hover:translate-x-0.5" />
                  </motion.button>
                );
              })}
            </motion.nav>

            <footer className="mt-auto pt-12 text-center">
              <p className="font-serif text-base italic text-ink-muted/80">
                Gönderdiklerin yalnızca bizimle paylaşılır.
              </p>
            </footer>
          </motion.div>
        )}

        {view === "photos" && (
          <PhotoUploadView
            key="photos"
            eventSlug={event.slug}
            onBack={handleReturnHome}
            onSuccess={handleSuccess}
          />
        )}

        {view === "videos" && (
          <VideoUploadView
            key="videos"
            eventSlug={event.slug}
            onBack={handleReturnHome}
            onSuccess={handleSuccess}
          />
        )}

        {view === "notes" && (
          <NoteFormView
            key="notes"
            eventSlug={event.slug}
            onBack={handleReturnHome}
            onSuccess={handleSuccess}
          />
        )}

        {view === "audio" && (
          <AudioRecordView
            key="audio"
            eventSlug={event.slug}
            onBack={handleReturnHome}
            onSuccess={handleSuccess}
          />
        )}

        {view === "thank-you" && (
          <ThankYouView
            key="thank-you"
            eventTitle={event.title}
            onReturnHome={handleReturnHome}
          />
        )}
      </AnimatePresence>
    </PageShell>
  );
}
