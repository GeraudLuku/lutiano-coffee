import { notFound, useRouter, useRouterState } from "@tanstack/react-router";
import { LANG_COOKIE } from "./language";
import { en, type Dict } from "./translations/en";
import { fr } from "./translations/fr";
import type { Lang, Site } from "./types";

const dicts: Record<Lang, Dict> = { en, fr };
const YEAR = 365 * 24 * 60 * 60;

const NO_SITE: Site = {
  lang: "fr",
  business: { phone: null, email: null, address: null },
  links: { facebook: null, instagram: null, tiktok: null },
  legalReady: false,
  phone: null,
};

/** The root route loads it for every page. An error page can be drawn without it, so this never fails. */
export const siteOf = (matches: readonly { loaderData?: unknown }[]): Site =>
  (matches[0]?.loaderData as Site | undefined) ?? NO_SITE;

export const dictOf = (matches: readonly { loaderData?: unknown }[]): Dict =>
  dicts[siteOf(matches).lang];

/** The loader of a legal page: the page doesn't exist until the texts are online. */
export const legalOnly = async ({
  parentMatchPromise,
}: {
  parentMatchPromise: Promise<{ loaderData?: Site | undefined }>;
}) => {
  if (!(await parentMatchPromise).loaderData?.legalReady) throw notFound();
};

export function useSite(): Site {
  return useRouterState({ select: (s) => siteOf(s.matches) });
}

export function useI18n() {
  const router = useRouter();
  const { lang } = useSite();
  /** Remembers the choice, then loads the page's texts and titles again in that language. */
  const setLang = (next: Lang) => {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=${YEAR}; samesite=lax`;
    void router.invalidate();
  };
  return { lang, setLang, t: dicts[lang] };
}
