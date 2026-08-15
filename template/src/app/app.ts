import { loadEnv } from "./env.js";
import { loadConfig, type Config } from "./config.js";
import { createLogger, type Logger } from "./logger.js";

/**
 * App bootstrap.
 *
 * `App` wires together the three pieces every automation needs — environment,
 * validated config, and a logger — and gives commands a single, predictable
 * entrypoint. It also owns the process lifecycle: `App.run(main)` registers
 * `SIGINT`/`SIGTERM` handlers so long-running scripts can shut down cleanly.
 *
 * Commands and services receive an `App` instance and never build their own
 * env/config/logger — that keeps logging, config, and shutdown consistent
 * across the whole project.
 *
 * Philosophy (same as fullnative): no magic, no decorators, no hidden
 * singletons. Everything here is plain functions and classes you can read,
 * edit, and delete.
 */

export interface App {
  readonly env: typeof import("./env.js");
  readonly config: Config;
  readonly logger: Logger;
  /** Register a function to run on SIGINT/SIGTERM before the process exits. */
  onShutdown(fn: () => Promise<void> | void): void;
}

/**
 * Build an `App` from the real environment. This is the only place that
 * constructs `env`/`config`/`logger`; the rest of the code receives them.
 */
export async function createApp(): Promise<App> {
  await loadEnv();
  const config = loadConfig();
  const logger = createLogger();

  const shutdownHooks: Array<() => Promise<void> | void> = [];
  let shuttingDown = false;

  const app: App = {
    env: await import("./env.js"),
    config,
    logger,
    onShutdown: (fn) => shutdownHooks.push(fn),
  };

  // ---- signal handling -------------------------------------------------
  // Registered once per process. Both signals trigger the same cleanup path
  // so the behaviour is identical whether you Ctrl-C in dev or get a
  // SIGTERM from a container orchestrator in prod.
  const handleSignal = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.warn(`received ${signal}, shutting down…`);

    (async () => {
      // Run cleanup hooks in reverse registration order (LIFO) so resources
      // acquired later are released first. Each hook gets a generous timeout
      // so a stuck hook doesn't hang the process forever.
      const timeout = (fn: () => Promise<void> | void) =>
        Promise.race([
          Promise.resolve(fn()),
          new Promise((res) => setTimeout(res, 5000)),
        ]);

      for (const fn of [...shutdownHooks].reverse()) {
        try {
          await timeout(fn);
        } catch (err) {
          logger.error("shutdown hook failed", errToMeta(err));
        }
      }
      process.exit(0);
    })().catch(() => process.exit(1));
  };

  process.on("SIGINT", () => handleSignal("SIGINT"));
  process.on("SIGTERM", () => handleSignal("SIGTERM"));

  return app;
}

/**
 * Run a main function inside the app lifecycle.
 *
 * - Builds the `App` (env + config + logger + signal handlers).
 * - Calls `main(app, args)`.
 * - On an uncaught error inside `main`, logs it and exits with code 1.
 * - On a clean return, exits with code 0.
 *
 * Use this as the top-level wrapper of your entrypoint:
 *
 * ```ts
 * run(async (app, args) => { ... });
 * ```
 */
export async function run(
  main: (app: App, args: string[]) => Promise<void>,
): Promise<void> {
  let app: App | undefined;
  try {
    app = await createApp();
    const args = process.argv.slice(2);
    await main(app, args);
    process.exit(0);
  } catch (err) {
    if (app) app.logger.error("uncaught error", errToMeta(err));
    else process.stderr.write(`error: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  }
}

function errToMeta(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    const meta: Record<string, unknown> = { error: err.message };
    if (err.stack) meta.stack = err.stack;
    return meta;
  }
  return { error: String(err) };
}