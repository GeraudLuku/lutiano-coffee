import type { Lang } from "./types";

const assets = "/assets";

export const img = {
  logo: `${assets}/lutiano-logo.png`,
  hero: `${assets}/hero.webp`,
  heroVideo: `${assets}/hero.mp4`,
  share: `${assets}/share.jpg`,
  barista: `${assets}/barista.webp`,
  corporate: `${assets}/event-corporate.webp`,
  private: `${assets}/event-brunch.webp`,
  social: `${assets}/event-social.webp`,
  cart: `${assets}/mobile-cart.webp`,
  /** The official badges, from Apple and Google. Their rules: unaltered, the App Store first, at least 40 px high. */
  storeBadge: {
    ios: (lang: Lang) => `${assets}/store-ios-${lang}.svg`,
    android: (lang: Lang) => `${assets}/store-android-${lang}.png`,
  },
  appScreen: (name: "home" | "menu" | "points", lang: Lang) => `${assets}/app-${name}-${lang}.webp`,
};
