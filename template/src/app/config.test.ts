import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { loadConfig, ConfigSchema } from "./config.js";

/**
 * Example test for the config schema.
 *
 * Tests here are plain functions — no magic, no globals beyond what vitest
 * provides. They run via `pnpm test`.
 *
 * This file also documents the convention: tests live next to the code they
 * cover (`config.test.ts` next to `config.ts`), and vitest picks them up via
 * the `src` test glob in `vitest.config.ts`.
 */

describe("ConfigSchema", () => {
  it("parses a valid environment", () => {
    const result = ConfigSchema.safeParse({
      appName: "fullnative-app",
      logLevel: "info",
      nodeEnv: "development",
      githubApiUrl: "https://api.github.com",
      githubUser: "octocat",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid log level", () => {
    const result = ConfigSchema.safeParse({
      appName: "fullnative-app",
      logLevel: "verbose",
      nodeEnv: "development",
      githubApiUrl: "https://api.github.com",
      githubUser: "octocat",
    });
    expect(result.success).toBe(false);
  });

  it("rejects a malformed URL", () => {
    const result = ConfigSchema.safeParse({
      appName: "fullnative-app",
      logLevel: "info",
      nodeEnv: "development",
      githubApiUrl: "not-a-url",
      githubUser: "octocat",
    });
    expect(result.success).toBe(false);
  });
});

describe("loadConfig", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      APP_NAME: "fullnative-app",
      LOG_LEVEL: "info",
      NODE_ENV: "development",
      GITHUB_API_URL: "https://api.github.com",
      GITHUB_USER: "octocat",
    };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("returns a typed config from process.env", () => {
    const cfg = loadConfig();
    expect(cfg.appName).toBe("fullnative-app");
    expect(cfg.githubUser).toBe("octocat");
    expect(cfg.logLevel).toBe("info");
  });

  it("throws when a required variable is missing", () => {
    delete process.env.GITHUB_USER;
    expect(() => loadConfig()).toThrow(/Invalid configuration/);
  });
});