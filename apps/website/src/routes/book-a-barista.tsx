import { createFileRoute } from "@tanstack/react-router";
import { EventRequestPage } from "@/components/site/event-form";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/book-a-barista")({
  head: pageHead("/book-a-barista", "book"),
  component: () => <EventRequestPage key="barista" barista />,
});
