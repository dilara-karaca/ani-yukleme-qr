"use client";

import { useState } from "react";
import { AnimatePresence, motion, type Variants } from "framer-motion";
import {
  ArrowLeft,
  Camera,
  ChevronRight,
  Heart,
  Mail,
  Mic,
  Video,
} from "lucide-react";
import type { EventConfig, MemoryCategory } from "@/types/memory";
import { PageShell } from "@/components/ui/PageShell";
import {
  FilmStripAnimation,
  type FilmStripPhase,
} from "@/components/ui/FilmStripAnimation";
import { ThankYouView } from "@/components/ThankYouView";
import { PhotoUploadView } from "@/components/upload/PhotoUploadView";
import { VideoUploadView } from "@/components/upload/VideoUploadView";
import { NoteFormView } from "@/components/upload/NoteFormView";
import { AudioRecordView } from "@/components/upload/AudioRecordView";

type ActiveView = "welcome" | "menu" | MemoryCategory | "thank-you";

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
    title: "Ses Kaydı Bırak",
    subtitle: "Sesinle bir mesaj bırak",
    icon: Mic,
  },
];

const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.12 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};

export function EventHub({ event }: EventHubProps) {
  const [view, setView] = useState<ActiveView>("welcome");

  const handleSuccess = () => setView("thank-you");
  const handleReturnMenu = () => setView("menu");
  const handleReturnWelcome = () => setView("welcome");

  const filmPhase: FilmStripPhase = view;

  return (
    <PageShell decoration={<FilmStripAnimation phase={filmPhase} />}>
      <AnimatePresence mode="wait">
        {view === "welcome" && (
          <motion.section
            key="welcome"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="relative z-10 flex flex-1 flex-col items-center justify-center px-1 text-center"
          >
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="flex w-full max-w-sm flex-col items-center"
            >
              <span className="mb-8 flex h-14 w-14 items-center justify-center rounded-full border border-gold/45 bg-blush/50 text-rose-ink">
                <Heart className="h-6 w-6 stroke-[1.4]" />
              </span>

              <h1 className="font-serif text-[clamp(1.75rem,7.5vw,2.35rem)] leading-[1.15] font-light tracking-tight text-ink text-balance">
                Anılarımızı Birlikte Biriktirelim ♡
              </h1>

              <p className="mt-5 max-w-[18.5rem] text-[15px] leading-relaxed font-light text-ink-muted text-pretty sm:max-w-[20rem] sm:text-[16px]">
                Bu özel günümüze ait fotoğraf, video, not veya ses kaydınızı
                yükleyerek anılarımıza ortak olun.
              </p>

              <button
                type="button"
                onClick={() => setView("menu")}
                className="mt-10 inline-flex min-h-13 w-full max-w-xs items-center justify-center rounded-full bg-ink px-8 py-3.5 text-[13px] font-medium tracking-[0.16em] uppercase text-ivory shadow-[0_8px_24px_rgba(44,36,32,0.14)] transition-transform active:scale-[0.985]"
              >
                Anı Yükle
              </button>
            </motion.div>
          </motion.section>
        )}

        {view === "menu" && (
          <motion.div
            key="menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="relative z-10 flex flex-1 flex-col"
          >
            <div className="mb-6 flex items-center">
              <button
                type="button"
                onClick={handleReturnWelcome}
                aria-label="Karşılama sayfasına dön"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-border-soft bg-surface/90 text-ink-muted transition-colors hover:border-gold/50 hover:text-ink active:scale-[0.98]"
              >
                <ArrowLeft className="h-5 w-5 stroke-[1.5]" />
              </button>
            </div>

            <header className="mb-8 text-center">
              <h1
                aria-label={event.title}
                className="font-serif text-[clamp(1.85rem,7.5vw,2.5rem)] leading-[1.05] font-light tracking-tight text-ink"
              >
                <span className="block">{event.names[0]}</span>
                <span className="my-0.5 block text-[0.85em] text-gold" aria-hidden="true">
                  &amp;
                </span>
                <span className="block">{event.names[1]}</span>
              </h1>
              <p className="mx-auto mt-4 max-w-[17rem] text-[14px] font-light leading-relaxed text-ink-muted text-pretty">
                Paylaşmak istediğin anı türünü seç.
              </p>
            </header>

            <motion.nav
              aria-label="Anı paylaşım seçenekleri"
              variants={listVariants}
              initial="hidden"
              animate="show"
              className="relative flex flex-col gap-2.5"
            >
              {ACTION_CARDS.map((card) => {
                const Icon = card.icon;
                return (
                  <motion.button
                    key={card.id}
                    type="button"
                    variants={itemVariants}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.985 }}
                    transition={{ type: "spring", stiffness: 400, damping: 28 }}
                    onClick={() => setView(card.id)}
                    className="group relative z-10 flex min-h-[3.25rem] w-full items-center gap-3 rounded-[18px] border border-border-soft bg-surface/95 py-2.5 pr-3.5 pl-3 text-left shadow-[0_4px_16px_rgba(44,36,32,0.035)] transition-[border-color,box-shadow,background-color] duration-200 hover:border-gold/60 hover:bg-surface hover:shadow-[0_10px_28px_rgba(44,36,32,0.08)] sm:min-h-14 sm:gap-3.5 sm:rounded-[20px] sm:py-3 sm:pr-4 sm:pl-3.5"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-blush/55 text-rose-ink transition-colors duration-200 group-hover:border-gold/55 group-hover:bg-blush sm:h-11 sm:w-11">
                      <Icon className="h-4 w-4 stroke-[1.5] sm:h-5 sm:w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-serif text-[clamp(1.05rem,4.2vw,1.25rem)] leading-tight font-medium tracking-tight text-ink">
                        {card.title}
                      </span>
                      <span className="mt-0.5 block text-[11px] font-light tracking-wide text-ink-muted sm:text-[12px]">
                        {card.subtitle}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 stroke-[1.5] text-gold transition-transform duration-200 group-hover:translate-x-1" />
                  </motion.button>
                );
              })}
            </motion.nav>

            <footer className="mt-auto pt-10 text-center">
              <p className="text-[14px] font-light text-ink-muted/80">
                Gönderdiklerin yalnızca bizimle paylaşılır.
              </p>
            </footer>
          </motion.div>
        )}

        {view === "photos" && (
          <PhotoUploadView
            key="photos"
            eventSlug={event.slug}
            onBack={handleReturnMenu}
            onSuccess={handleSuccess}
          />
        )}

        {view === "videos" && (
          <VideoUploadView
            key="videos"
            eventSlug={event.slug}
            onBack={handleReturnMenu}
            onSuccess={handleSuccess}
          />
        )}

        {view === "notes" && (
          <NoteFormView
            key="notes"
            eventSlug={event.slug}
            onBack={handleReturnMenu}
            onSuccess={handleSuccess}
          />
        )}

        {view === "audio" && (
          <AudioRecordView
            key="audio"
            eventSlug={event.slug}
            onBack={handleReturnMenu}
            onSuccess={handleSuccess}
          />
        )}

        {view === "thank-you" && (
          <ThankYouView
            key="thank-you"
            eventTitle={event.title}
            onReturnHome={handleReturnWelcome}
          />
        )}
      </AnimatePresence>
    </PageShell>
  );
}
