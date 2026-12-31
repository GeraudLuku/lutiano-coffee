import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SITE_URL } from "@/lib/config";
import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders need a server the test run lacks.
const match = (path: string) => createRouter({ routeTree }).matchRoutes(path).at(-1)?.routeId;

describe("App routing", () => {
  it.each([
    "/products",
    "/find-us",
    "/baristas",
    "/events",
    "/book-a-barista",
    "/get-the-app",
    "/about",
    "/support",
    "/terms",
    "/privacy",
    "/delete-account",
    "/licenses",
  ])("has the page %s", (path) => {
    expect(match(path)).toBe(path);
  });
  it("has a home page", () => {
    expect(match("/")).toBe("/");
  });
  it("no longer has an admin page", () => {
    expect(match("/admin")).toBe(rootRouteId);
  });
  it("lists only existing pages in the sitemap", () => {
    const sitemap = readFileSync("public/sitemap.xml", "utf8");
    const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(
      ([, url]) => url?.replace(SITE_URL, "") || "/",
    );
    expect(paths.length).toBeGreaterThan(5);
    for (const path of paths) expect(match(path)).toBe(path);
  });
});
