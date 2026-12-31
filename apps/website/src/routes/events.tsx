import { createFileRoute } from "@tanstack/react-router";
import { EventRequestPage } from "@/components/site/event-form";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/events")({
  head: pageHead("/events", "events"),
  component: () => <EventRequestPage key="event" />,
});
