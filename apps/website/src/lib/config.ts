import type { Lang } from "./types";

export const SITE_URL = "https://lutiano.com";

/**
 * The customer app in each store. Google Play finds it by its application id. Apple's address needs the number App Store
 * Connect gives the app (".../app/id1234567890"): put it here once the app is created there, the bundle id only holds its place.
 */
export const STORES = {
  android: "https://play.google.com/store/apps/details?id=com.lutiano.lutiano_customer",
  ios: "https://apps.apple.com/app/com.lutiano.lutianoCustomer",
};

/** "1 500 XAF" in French, "1,500 XAF" in English. The franc has no cents. */
export const formatPrice = (xaf: number, lang: Lang) =>
  `${Math.round(xaf)
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, lang === "fr" ? "\u00a0" : ",")}\u00a0XAF`;
