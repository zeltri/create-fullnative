import { z } from "zod";
import { get } from "./env.js";

/**
 * Typed, validated application configuration.
 *
 * `config.ts` is the single source of truth for what the app needs from the
 * environment. It reads raw strings from `process.env` (via fullnative's `get`)
 * and runs them through a `zod` schema. If anything is missing or mistyped,
 * `loadConfig()` throws a single, readable error before the app starts doing
 * real work — fail fast, fail loud.
 *
 * Add your own variables here: extend `ConfigSchema` and read them inside
 * `loadConfig`. Keep everything the app needs in one place so commands and
 * services can just receive a `Config` and trust it.
 */

export const ConfigSchema = z.object({
  appName: z.string().min(1),
  logLevel: z.enum(["debug", "info", "warn", "error"]),
  nodeEnv: z.enum(["development", "production", "test"]),
  githubApiUrl: z.string().url(),
  githubUser: z.string().min(1),
});

export type Config = z.infer<typeof ConfigSchema>;

/**
 * Build and validate the config from the current `process.env`.
 *
 * `loadEnv()` must have run first so any `.env` file is already merged in.
 *
 * @throws {Error} with an aggregated, human-readable message if the schema
 *   doesn't match (missing or mistyped variable).
 */
export function loadConfig(): Config {
  const raw = {
    appName: get("APP_NAME"),
    logLevel: get("LOG_LEVEL"),
    nodeEnv: get("NODE_ENV"),
    githubApiUrl: get("GITHUB_API_URL"),
    githubUser: get("GITHUB_USER"),
  };

  const result = ConfigSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".") || "<root>"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid configuration:\n${issues}`);
  }

  return result.data;
}