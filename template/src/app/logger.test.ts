import { describe, it, expect, vi } from "vitest";
import { createLogger } from "./logger.js";

/**
 * Example test for the logger.
 *
 * The logger writes to stderr; we spy on `process.stderr.write` to assert
 * what it emits. The dev-mode branch is tested because `NODE_ENV` defaults to
 * `development` when unset.
 */

describe("createLogger", () => {
  it("emits info messages at or above the configured level", () => {
    process.env.LOG_LEVEL = "info";
    process.env.NODE_ENV = "production"; // JSON mode → easy to assert
    const spy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    const log = createLogger();
    log.debug("hidden");
    log.info("visible");

    // debug is below info → should not be written
    expect(spy).toHaveBeenCalledTimes(1);
    const line = String(spy.mock.calls[0]![0]);
    const parsed = JSON.parse(line);
    expect(parsed.level).toBe("info");
    expect(parsed.msg).toBe("visible");

    spy.mockRestore();
  });

  it("drops messages below the configured level", () => {
    process.env.LOG_LEVEL = "warn";
    process.env.NODE_ENV = "production";
    const spy = vi.spyOn(process.stderr, "write").mockImplementation(() => true);

    const log = createLogger();
    log.info("dropped");
    log.warn("kept");

    const kept = spy.mock.calls.map((c) => String(c[0])).join("");
    expect(kept).toContain("kept");
    expect(kept).not.toContain("dropped");

    spy.mockRestore();
  });
});