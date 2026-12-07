import { AccessRequiredView } from "@/components/AccessRequiredView";
import { EventHub } from "@/components/EventHub";
import { hasEventAccess } from "@/lib/events-access";
import { getDefaultEvent } from "@/lib/events";

interface HomePageProps {
  searchParams: Promise<{ k?: string | string[] }>;
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const { k } = await searchParams;
  const event = getDefaultEvent();

  if (!hasEventAccess(event.slug, typeof k === "string" ? k : null)) {
    return <AccessRequiredView event={event} />;
  }

  return <EventHub event={event} />;
}
