/**
 * Who publishes the website and the app, for the terms and the privacy policy. Fill these in once the company is registered:
 * while one is null, those pages say they are a draft.
 */
export const COMPANY: Record<
  "name" | "address" | "registration" | "privacyContact",
  string | null
> = {
  name: null,
  address: null,
  registration: null,
  privacyContact: null,
};

/** The date of the current legal texts. Change it with the texts. */
export const LEGAL_UPDATED = "2026-12-30";

export const isDraft = Object.values(COMPANY).some((v) => v === null);
