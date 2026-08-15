import { get } from "./env.js";

/**
 * Thin leveled logger.
 *
 * There is nothing fancy here on purpose. Two output modes:
 *
 * - `development`: colored, human-readable, one line per entry.
 * - `production` / anything else: a single JSON object per line, suitable for
 *   shipping to a log aggregator.
 *
 * The level is read once from `LOG_LEVEL` (defaults to `info`). Anything below
 * the configured level is dropped. The logger is synchronous and writes to
 * `stderr` so stdout stays clean for script output you might pipe.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVELS: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const COLORS: Record<LogLevel, string> = {
  debug: "\x1b[90m",
  info: "\x1b[36m",
  warn: "\x1b[33m",
  error: "\x1b[31m",
};
const RESET = "\x1b[0m";

export interface Logger {
  debug(msg: string, meta?: Record<string, unknown>): void;
  info(msg: string, meta?: Record<string, unknown>): void;
  warn(msg: string, meta?: Record<string, unknown>): void;
  error(msg: string, meta?: Record<string, unknown>): void;
}

/**
 * Build a logger from the current `process.env`. `loadEnv()` must have run
 * first if you want `LOG_LEVEL` to come from a `.env` file.
 */
export function createLogger(): Logger {
  const level: LogLevel = parseLevel(get("LOG_LEVEL", "info"));
  const levelRank: number = LEVELS[level];
  const isDev = get("NODE_ENV", "development") === "development";

  function shouldLog(l: LogLevel): boolean {
    return LEVELS[l] >= levelRank;
  }

  function write(l: LogLevel, msg: string, meta?: Record<string, unknown>): void {
    if (!shouldLog(l)) return;
    const ts = new Date().toISOString();

    if (isDev) {
      const prefix = `${COLORS[l]}${l.padEnd(5)}${RESET} ${ts}`;
      const tail = meta && Object.keys(meta).length ? " " + JSON.stringify(meta) : "";
      process.stderr.write(`${prefix} ${msg}${tail}\n`);
    } else {
      const line = JSON.stringify({ t: ts, level: l, msg, ...meta });
      process.stderr.write(line + "\n");
    }
  }

  return {
    debug: (m, meta) => write("debug", m, meta),
    info: (m, meta) => write("info", m, meta),
    warn: (m, meta) => write("warn", m, meta),
    error: (m, meta) => write("error", m, meta),
  };
}

function parseLevel(value: string | undefined): LogLevel {
  if (value === "debug" || value === "info" || value === "warn" || value === "error") {
    return value;
  }
  return "info";
}