import { createFileRoute } from "@tanstack/react-router";

/** For the container's and the cluster's health checks. It doesn't call the API: the site stays up without it. */
export const Route = createFileRoute("/healthz")({
  server: { handlers: { GET: () => new Response("ok\n") } },
});
