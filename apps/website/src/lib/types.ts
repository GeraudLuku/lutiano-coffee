import type { ContactMethod, VenueType } from "./event-fields";

export type Lang = "en" | "fr";

export interface Product {
  id: string;
  name: string;
  category: string;
  description: string | null;
  image: string | null;
  /** In XAF. For a product sold by size this is the smallest size. */
  price: number;
  sizes: { name: string; price: number }[];
  extras: { name: string; items: { name: string; price: number }[] }[];
}

export interface Catalogue {
  categories: string[];
  products: Product[];
}

/** One opening period, "07:00" to "20:00". weekday: 1 is Monday, 7 is Sunday. A day can have several, a closed day has none. */
export interface OpeningPeriod {
  weekday: number;
  opens: string;
  closes: string;
}

export interface SalesPoint {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  mobile: boolean;
  openNow: boolean;
  position: [latitude: number, longitude: number] | null;
  hours: OpeningPeriod[];
}

export interface Business {
  phone: string | null;
  email: string | null;
  address: string | null;
}

export interface Links {
  facebook: string | null;
  instagram: string | null;
  tiktok: string | null;
}

/** What every page needs, decided on the server for each visitor. */
export interface Site {
  lang: Lang;
  business: Business;
  links: Links;
  /** The terms, the privacy policy and the event form are online. */
  legalReady: boolean;
  /** The visitor's phone, to show the right store. null on a computer. */
  phone: "android" | "ios" | null;
}

export interface EventDraft {
  eventType: string;
  eventTypeOther: string;
  date: string;
  startTime: string;
  hours: string;
  guests: string;
  venue: VenueType | "";
  city: string;
  address: string;
  wants: string[];
  barista: boolean;
  baristaCount: string;
  notes: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  method: ContactMethod;
  /** Never shown to people; a robot that fills it in is refused by the API. */
  website: string;
}

/** What the API receives (see EventRequest in the backend). */
export interface EventRequest {
  eventType: string;
  date: string;
  guests: number;
  details: string;
  name: string;
  phone: string;
  email: string;
  website: string;
}
