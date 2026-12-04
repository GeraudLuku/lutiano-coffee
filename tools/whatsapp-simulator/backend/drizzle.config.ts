import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/database/schema/index.ts",
  out: "./src/database/migrations",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgresql://wasim:wasim@localhost:5432/whatsapp_simulator",
  },
  strict: true,
  verbose: true,
});
