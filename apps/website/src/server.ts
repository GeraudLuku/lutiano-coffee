import handler, { createServerEntry } from "@tanstack/react-start/server-entry";

import { consumeLastCapturedError } from "./lib/error-capture";
import { errorPage } from "./lib/error-page";

/** For test sites, which must not appear in Google next to the real one. */
const HIDDEN_FROM_SEARCH = process.env["HIDE_FROM_SEARCH"] === "true";

async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));

  return errorPage();
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as {
      unhandled?: unknown;
      message?: unknown;
    };

    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default createServerEntry({
  async fetch(request, opts) {
    try {
      const response = await normalizeCatastrophicSsrResponse(await handler.fetch(request, opts));
      if (HIDDEN_FROM_SEARCH) response.headers.set("x-robots-tag", "noindex");
      return response;
    } catch (error) {
      console.error(error);

      return errorPage();
    }
  },
});
