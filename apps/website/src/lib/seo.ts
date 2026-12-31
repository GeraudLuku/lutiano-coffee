import { img } from "./assets";
import { SITE_URL } from "./config";
import { dictOf } from "./i18n";
import type { Dict } from "./translations/en";

type PageKey = keyof Dict["seo"];

/** The title, description, sharing image and canonical address of a page, in the visitor's language. */
export const pageHead =
  (path: string, page: PageKey) =>
  ({ matches }: { matches: readonly { loaderData?: unknown }[] }) => {
    const [title, description] = dictOf(matches).seo[page];
    const url = `${SITE_URL}${path === "/" ? "" : path}`;
    return {
      meta: [
        { title: title.includes("LUTIANO") ? title : `${title} | LUTIANO` },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:image", content: `${SITE_URL}${img.share}` },
        { name: "twitter:image", content: `${SITE_URL}${img.share}` },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  };
