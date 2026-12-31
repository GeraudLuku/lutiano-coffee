import type { Lang, Site } from "./types";

export const LANG_COOKIE = "lutiano-lang";

/** The language the visitor chose; otherwise the first of French or English their browser asks for; otherwise French. */
export function chooseLang(saved: string | undefined, accept: string | undefined): Lang {
  if (saved === "fr" || saved === "en") return saved;
  const wanted = (accept ?? "")
    .split(",")
    .map((part) => {
      const [tag = "", ...params] = part.trim().toLowerCase().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { lang: tag.split("-")[0], q: q ? Number(q.split("=")[1]) : 1 };
    })
    .filter((x) => (x.lang === "fr" || x.lang === "en") && x.q > 0)
    .sort((a, b) => b.q - a.q)[0];
  return wanted?.lang === "en" ? "en" : "fr";
}

/** The visitor's phone, from the browser's User-Agent. */
export function phoneOf(userAgent: string | undefined): Site["phone"] {
  if (/android/i.test(userAgent ?? "")) return "android";
  return /iphone|ipad|ipod/i.test(userAgent ?? "") ? "ios" : null;
}
