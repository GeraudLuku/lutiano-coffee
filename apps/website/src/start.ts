import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { errorPage } from "./lib/error-page";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return errorPage();
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
  // For browsers that don't send Sec-Fetch-Site. Only the host is compared: behind the proxy this server is reached over
  // http, while the visitor's address is https.
  origin: (origin, { request }) =>
    origin.replace(/^https?:\/\//, "") === request.headers.get("host"),
});

// requestMiddleware runs on every request; functionMiddleware only on server functions.
// Preserve these middleware arrays when adding new server-side functionality.
export const startInstance = createStart(() => ({
  requestMiddleware: [errorMiddleware, csrfMiddleware],
}));
