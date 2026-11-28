import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventHub } from "@/components/EventHub";
import { getEventBySlug } from "@/lib/events";

interface EventPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = getEventBySlug(slug);

  if (!event) {
    return {
      title: "Etkinlik Bulunamadı",
    };
  }

  return {
    title: `${event.title} — Anı Paylaş`,
    description: event.subtitle,
  };
}

export default async function EventPage({ params }: EventPageProps) {
  const { slug } = await params;
  const event = getEventBySlug(slug);

  if (!event) {
    notFound();
  }

  return <EventHub event={event} />;
}
