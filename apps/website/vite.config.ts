import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { nitro } from "nitro/vite";

export default defineConfig({
  plugins: [
    tanstackStart({
      server: { entry: "server" },
    }),
    nitro({
      // Otherwise a build started with Bun makes a server that only Bun can run.
      preset: "node-server",
      routeRules: {
        "/**": {
          headers: {
            "x-content-type-options": "nosniff",
            "x-frame-options": "DENY",
            "referrer-policy": "strict-origin-when-cross-origin",
          },
        },
        // These keep their name when they are replaced, so browsers check for a new one after an hour.
        "/images/**": { headers: { "cache-control": "public, max-age=3600" } },
      },
    }),
    viteReact(),
    tailwindcss(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
});
