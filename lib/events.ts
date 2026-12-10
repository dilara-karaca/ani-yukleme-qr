import type { EventConfig } from "@/types/memory";

export const DEFAULT_EVENT_SLUG = "yunus-merve";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const EVENTS: Record<string, EventConfig> = {
  "yunus-merve": {
    slug: "yunus-merve",
    title: "Merve & Yunus Emre",
    names: ["Merve", "Yunus Emre"],
    // Etkinlik tarihini buradan kolayca değiştirebilirsiniz
    dateLabel: "12.12.2026",
    subtitle: "Bu özel günümüzden bir anıyı bizimle paylaş.",
    driveFolderName: "YUNUS & MERVE",
  },
};

export function isValidEventSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && slug.length <= 64;
}

export function getEventBySlug(slug: string): EventConfig | null {
  const normalized = slug.trim().toLowerCase();
  if (!isValidEventSlug(normalized)) {
    return null;
  }
  return EVENTS[normalized] ?? null;
}

export function getDefaultEvent(): EventConfig {
  return EVENTS[DEFAULT_EVENT_SLUG];
}
