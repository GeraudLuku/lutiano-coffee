/**
 * The LUTIANO API, called from the website's server only (the browser never talks to it, except to load product photos).
 *
 * All visitors share this server's address, and the API limits each address to 120 reads a minute, so answers are kept for
 * five minutes. When the API is down, the last good answer is served; with none, the caller gets null and shows a message.
 */
import type { Business, Catalogue, EventRequest, Lang, Product, SalesPoint } from "./types";

const API = process.env["API_URL"] ?? "http://localhost:8080/api/v1";
/** Where a visitor's browser loads photos from. Differs from API_URL when the server reaches the API on a private address. */
const PUBLIC_API = process.env["PUBLIC_API_URL"] ?? API;
const FRESH_FOR = 5 * 60_000;
const TIMEOUT = 8_000;
const PAGE_SIZE = 200;

interface Envelope<T> {
  data?: T;
  error?: { message?: string };
}
interface Page<T> {
  items: T[];
  pages: number;
}
interface ApiProduct {
  id: string;
  name: string;
  price_xaf: number;
  category: string;
  description: string | null;
  image_url: string | null;
  variants: { variant_name: string; price_xaf: number }[];
  addon_groups: { name: string; addons: { name: string; price_xaf: number }[] }[];
}
interface ApiOperation {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  type: string;
  open_now: boolean;
  latitude: number | null;
  longitude: number | null;
  hours: { weekday: number; opens: string; closes: string }[];
}

const cache = new Map<string, { at: number; value: Promise<unknown> }>();

/** Reads through the cache. A failed refresh keeps the previous answer. */
async function cached<T>(key: string, load: () => Promise<T>): Promise<T | null> {
  const hit = cache.get(key) as { at: number; value: Promise<T> } | undefined;
  if (hit && Date.now() - hit.at < FRESH_FOR) return hit.value;
  const value = load().catch((error: unknown) => {
    console.error(
      `[LUTIANO API] ${key}: ${error instanceof Error ? error.message : String(error)}`,
    );
    if (hit) return hit.value;
    cache.delete(key);
    throw error;
  });
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function get<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, { signal: AbortSignal.timeout(TIMEOUT) });
  const body = (await response.json()) as Envelope<T>;
  if (!response.ok || body.data === undefined)
    throw new Error(`${path} answered ${response.status}`);
  return body.data;
}

async function getAll<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const data = await get<Page<T>>(`${path}?size=${PAGE_SIZE}&page=${page}`);
    items.push(...data.items);
    pages = data.pages;
  }
  return items;
}

const photo = (path: string | null) => (path ? `${PUBLIC_API}${path}` : null);

function toProduct(p: ApiProduct): Product {
  const sizes = p.variants.map((v) => ({ name: v.variant_name, price: v.price_xaf }));
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    description: p.description,
    image: photo(p.image_url),
    price: sizes.length ? Math.min(...sizes.map((s) => s.price)) : p.price_xaf,
    sizes,
    extras: p.addon_groups
      .filter((g) => g.addons.length)
      .map((g) => ({
        name: g.name,
        items: g.addons.map((a) => ({ name: a.name, price: a.price_xaf })),
      })),
  };
}

const orNull = <T>(value: Promise<T | null>) => value.catch(() => null);

export const fetchCatalogue = () =>
  orNull(
    cached<Catalogue>("catalogue", async () => {
      const [categories, items] = await Promise.all([
        getAll<{ name: string }>("/public/categories"),
        getAll<ApiProduct>("/public/products"),
      ]);
      const products = items.map(toProduct);
      const used = new Set(products.map((p) => p.category));
      return { categories: categories.map((c) => c.name).filter((c) => used.has(c)), products };
    }),
  );

export const fetchSalesPoints = () =>
  orNull(
    cached<SalesPoint[]>("sales points", async () => {
      const list = await getAll<{ id: string }>("/public/operations");
      // Only the detail has the opening hours.
      const details = await Promise.all(
        list.map((o) => get<ApiOperation>(`/public/operations/${o.id}`)),
      );
      return details.map((o) => ({
        id: o.id,
        name: o.name,
        address: o.address,
        city: o.city,
        mobile: o.type === "MOBILE",
        openNow: o.open_now,
        position: o.latitude != null && o.longitude != null ? [o.latitude, o.longitude] : null,
        hours: o.hours.map((h) => ({
          weekday: h.weekday,
          opens: h.opens.slice(0, 5),
          closes: h.closes.slice(0, 5),
        })),
      }));
    }),
  );

export const fetchBusiness = () =>
  orNull(cached<Business>("business", () => get<Business>("/public/business")));

export type SendResult = { ok: true; reference: string } | { ok: false; message: string | null };

/** Sends an event request for a visitor. Their address goes along, so the API limits each visitor and not this server. */
export async function postEventRequest(
  request: EventRequest,
  lang: Lang,
  address: string | undefined,
): Promise<SendResult> {
  try {
    const response = await fetch(`${API}/public/event-requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept-Language": lang,
        ...(address ? { "X-Forwarded-For": address } : {}),
      },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    const body = (await response.json()) as Envelope<{ reference: string }>;
    if (response.ok && body.data) return { ok: true, reference: body.data.reference };
    // The API explains what to correct (4xx) in the visitor's language; a server fault says nothing useful to them.
    return { ok: false, message: response.status < 500 ? (body.error?.message ?? null) : null };
  } catch (error) {
    console.error("[LUTIANO API] event request:", error instanceof Error ? error.message : error);
    return { ok: false, message: null };
  }
}
