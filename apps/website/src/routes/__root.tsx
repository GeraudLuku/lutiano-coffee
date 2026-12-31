import type { ReactNode } from "react";
import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import { Shell } from "@/components/site/shell";
import { useI18n } from "@/lib/i18n";
import { getSite } from "@/lib/site.functions";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  // Loaded once per visit; choosing a language loads it again (see useI18n).
  loader: () => getSite(),
  staleTime: Infinity,
  head: () => ({
    // Each page adds its own title, description and sharing image (see lib/seo.ts).
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "LUTIANO" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "LUTIANO" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  shellComponent: Document,
  component: () => (
    <Shell>
      <Outlet />
    </Shell>
  ),
});

function Document({ children }: { children: ReactNode }) {
  const { lang } = useI18n();
  return (
    <html lang={lang}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
