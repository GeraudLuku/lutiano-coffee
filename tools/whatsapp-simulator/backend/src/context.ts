import type { Server as IOServer } from "socket.io";
import type pg from "pg";
import type { AppConfig } from "./config/env.js";
import type { Db } from "./database/connection.js";
import type { Logger } from "./shared/logger.js";
import { createRealtime, type Realtime } from "./realtime/socket.js";

/** Dependencies shared by routes, services and workers. Passed explicitly, no globals. */
export type AppContext = {
  config: AppConfig;
  pool: pg.Pool;
  db: Db;
  logger: Logger;
  realtime: Realtime;
};

export function createContext(parts: { config: AppConfig; pool: pg.Pool; db: Db; logger: Logger; io?: IOServer }): AppContext {
  return { ...parts, realtime: createRealtime(parts.io) };
}
