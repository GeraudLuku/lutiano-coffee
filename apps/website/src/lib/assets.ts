import type { Lang } from "./types";

/** Not in /assets: the server tells browsers to keep that folder for a year, for files whose name changes with their content. */
const images = "/images";

export const img = {
  logo: `${images}/lutiano-logo.png`,
  hero: `${images}/hero.webp`,
  heroVideo: `${images}/hero.mp4`,
  share: `${images}/share.jpg`,
  barista: `${images}/barista.webp`,
  corporate: `${images}/event-corporate.webp`,
  private: `${images}/event-brunch.webp`,
  social: `${images}/event-social.webp`,
  cart: `${images}/mobile-cart.webp`,
  /** The official badges, from Apple and Google. Their rules: unaltered, the App Store first, at least 40 px high. */
  storeBadge: {
    ios: (lang: Lang) => `${images}/store-ios-${lang}.svg`,
    android: (lang: Lang) => `${images}/store-android-${lang}.png`,
  },
  appScreen: (name: "home" | "menu" | "points", lang: Lang) => `${images}/app-${name}-${lang}.webp`,
};
