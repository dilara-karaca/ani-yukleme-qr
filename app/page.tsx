import { EventHub } from "@/components/EventHub";
import { getDefaultEvent } from "@/lib/events";

export default function HomePage() {
  const event = getDefaultEvent();
  return <EventHub event={event} />;
}
