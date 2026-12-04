import { migrate } from "drizzle-orm/node-postgres/migrator";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { loadConfig } from "../config/env.js";
import { createDb, createPool } from "./connection.js";

/** Applies version-controlled migrations. Safe to run repeatedly. */
export async function runMigrations(databaseUrl: string): Promise<void> {
  const pool = createPool(databaseUrl, 2);
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    await migrate(createDb(pool), { migrationsFolder: join(here, "migrations") });
  } finally {
    await pool.end();
  }
}

// CLI entry: `npm run db:migrate`
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const config = loadConfig();
  runMigrations(config.databaseUrl)
    .then(() => {
      console.log("Migrations applied");
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
