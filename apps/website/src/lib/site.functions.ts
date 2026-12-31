/** What pages ask the website's own server for. These run on the server; in the browser each becomes a request to it. */
import { createServerFn } from "@tanstack/react-start";
import { getCookie, getRequestHeader, getRequestIP } from "@tanstack/react-start/server";
import { fetchBusiness, fetchCatalogue, fetchSalesPoints, postEventRequest } from "./api.server";
import { LANG_COOKIE, chooseLang, phoneOf } from "./language";
import type { EventRequest, Site } from "./types";

const FEATURED = 4;

const env = (name: string) => process.env[name]?.trim() || null;
const legalReady = () => env("LEGAL_READY") === "true";
const visitorLang = () => chooseLang(getCookie(LANG_COOKIE), getRequestHeader("accept-language"));

export const getSite = createServerFn({ method: "GET" }).handler(async (): Promise<Site> => ({
  lang: visitorLang(),
  business: (await fetchBusiness()) ?? { phone: null, email: null, address: null },
  links: {
    facebook: env("FACEBOOK_URL"),
    instagram: env("INSTAGRAM_URL"),
    tiktok: env("TIKTOK_URL"),
  },
  legalReady: legalReady(),
  phone: phoneOf(getRequestHeader("user-agent")),
}));

/** A few products for the home page, those with a photo first. */
export const getFeatured = createServerFn({ method: "GET" }).handler(async () => {
  const catalogue = await fetchCatalogue();
  if (!catalogue) return null;
  const photosFirst = [...catalogue.products].sort((a, b) => Number(!!b.image) - Number(!!a.image));
  return photosFirst.slice(0, FEATURED);
});

export const getCatalogue = createServerFn({ method: "GET" }).handler(() => fetchCatalogue());

export const getSalesPoints = createServerFn({ method: "GET" }).handler(() => fetchSalesPoints());

/** The API checks every value; the form's own checks only help the visitor. */
export const sendEventRequest = createServerFn({ method: "POST" })
  .validator((request: EventRequest) => request)
  .handler(({ data }) => {
    if (!legalReady()) return { ok: false as const, message: null };
    return postEventRequest(data, visitorLang(), getRequestIP({ xForwardedFor: true }));
  });
