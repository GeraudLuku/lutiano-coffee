/** The languages the admin web is translated into. English is the default. */
export const LANGUAGES = ['en', 'fr'] as const;
export type Language = (typeof LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'en';

/** The supported language a tag stands for ("fr-FR", "EN_gb", "fr"), or null when we are not translated into it. */
export function supportedLanguage(tag: string | null | undefined): Language | null {
  const base = tag?.trim().toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.find(l => l === base) ?? null;
}

/**
 * The language to show, in order: the choice saved on the account, the choice remembered in this browser,
 * the first browser language we speak, and English.
 */
export function detectLanguage(opts: { account?: string | null; stored?: string | null; browser?: readonly string[] | null }): Language {
  const fromBrowser = (opts.browser ?? []).map(supportedLanguage).find((l): l is Language => l !== null);
  return supportedLanguage(opts.account) ?? supportedLanguage(opts.stored) ?? fromBrowser ?? DEFAULT_LANGUAGE;
}
