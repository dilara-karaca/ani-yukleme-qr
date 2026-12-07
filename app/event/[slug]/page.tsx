import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccessRequiredView } from "@/components/AccessRequiredView";
import { EventHub } from "@/components/EventHub";
import { hasEventAccess } from "@/lib/events-access";
import { getEventBySlug } from "@/lib/events";

interface EventPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ k?: string | string[] }>;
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

export default async function EventPage({ params, searchParams }: EventPageProps) {
  const { slug } = await params;
  const { k } = await searchParams;
  const event = getEventBySlug(slug);

  if (!event) {
    notFound();
  }

  // The key comes from the QR code link: /event/<slug>?k=<key>
  if (!hasEventAccess(event.slug, typeof k === "string" ? k : null)) {
    return <AccessRequiredView event={event} />;
  }

  return <EventHub event={event} />;
}
