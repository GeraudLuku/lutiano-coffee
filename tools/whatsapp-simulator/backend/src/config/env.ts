import { z } from "zod";

const booleanFromEnv = (fallback: boolean) =>
  z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? fallback : v === "true"));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
  FRONTEND_URL: z.string().default("http://localhost:5173"),
  SERVE_FRONTEND: booleanFromEnv(false),
  FRONTEND_DIST_PATH: z.string().default("../frontend/dist"),
  ENCRYPTION_KEY: z.string().default(""),
  MEDIA_STORAGE_PATH: z.string().default("./storage/media"),
  MEDIA_MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(16 * 1024 * 1024),
  WEBHOOK_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
  WEBHOOK_MAX_RETRIES: z.coerce.number().int().min(0).default(5),
  WEBHOOK_RESPONSE_MAX_BYTES: z.coerce.number().int().positive().default(65536),
  WEBHOOK_ALLOW_HTTP: booleanFromEnv(false),
  WEBHOOK_ALLOW_PRIVATE_DESTINATIONS: booleanFromEnv(false),
  WORKERS_ENABLED: booleanFromEnv(true),
  SESSION_WINDOW_HOURS: z.coerce.number().positive().default(24),
  LOGIN_RATE_LIMIT_PER_15_MIN: z.coerce.number().int().positive().default(20),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export type AppConfig = {
  nodeEnv: "development" | "test" | "production";
  port: number;
  databaseUrl: string;
  databasePoolMax: number;
  frontendUrl: string;
  serveFrontend: boolean;
  frontendDistPath: string;
  encryptionKey: Buffer;
  mediaStoragePath: string;
  mediaMaxUploadBytes: number;
  webhookTimeoutMs: number;
  webhookMaxRetries: number;
  webhookResponseMaxBytes: number;
  webhookAllowHttp: boolean;
  webhookAllowPrivateDestinations: boolean;
  workersEnabled: boolean;
  sessionWindowHours: number;
  loginRateLimitPer15Min: number;
  logLevel: "fatal" | "error" | "warn" | "info" | "debug" | "trace" | "silent";
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = schema.parse(env);
  let encryptionKey: Buffer;
  if (parsed.ENCRYPTION_KEY) {
    encryptionKey = Buffer.from(parsed.ENCRYPTION_KEY, "base64");
    if (encryptionKey.length !== 32) {
      throw new Error("ENCRYPTION_KEY must be a base64-encoded 32-byte key");
    }
  } else if (parsed.NODE_ENV === "production") {
    throw new Error("ENCRYPTION_KEY is required in production");
  } else {
    // Development / test fallback: deterministic key so local data survives restarts.
    encryptionKey = Buffer.alloc(32, 7);
  }

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    databaseUrl: parsed.DATABASE_URL,
    databasePoolMax: parsed.DATABASE_POOL_MAX,
    frontendUrl: parsed.FRONTEND_URL,
    serveFrontend: parsed.SERVE_FRONTEND,
    frontendDistPath: parsed.FRONTEND_DIST_PATH,
    encryptionKey,
    mediaStoragePath: parsed.MEDIA_STORAGE_PATH,
    mediaMaxUploadBytes: parsed.MEDIA_MAX_UPLOAD_BYTES,
    webhookTimeoutMs: parsed.WEBHOOK_TIMEOUT_MS,
    webhookMaxRetries: parsed.WEBHOOK_MAX_RETRIES,
    webhookResponseMaxBytes: parsed.WEBHOOK_RESPONSE_MAX_BYTES,
    webhookAllowHttp: parsed.WEBHOOK_ALLOW_HTTP,
    webhookAllowPrivateDestinations: parsed.WEBHOOK_ALLOW_PRIVATE_DESTINATIONS,
    workersEnabled: parsed.WORKERS_ENABLED,
    sessionWindowHours: parsed.SESSION_WINDOW_HOURS,
    loginRateLimitPer15Min: parsed.LOGIN_RATE_LIMIT_PER_15_MIN,
    logLevel: parsed.LOG_LEVEL,
  };
}
