import { createFileRoute } from "@tanstack/react-router";
import { AppLanding } from "@/components/site/app-landing";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/get-the-app")({
  head: pageHead("/get-the-app", "app"),
  component: AppLanding,
});
