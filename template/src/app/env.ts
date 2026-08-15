import { load, get, requireEnv } from "fullnative";

/**
 * Environment loading wrapper.
 *
 * `fullnative.load()` parses a `.env` file with Node's native `util.parseEnv`,
 * interpolates `${VAR}` references, and merges the result into `process.env`
 * **without overwriting** variables that are already set there. The real
 * environment always wins.
 *
 * `load()` rejects if the file is missing — this wrapper treats that as
 * optional so the app can still run in environments that inject variables
 * directly (CI, containers) without a `.env` file on disk. If you want the
 * missing file to be a hard error, replace the catch with a re-throw.
 */

export { get, requireEnv };

/**
 * Load `.env` into `process.env`. Safe to call more than once: variables
 * already present in the real environment are never overwritten by the file.
 *
 * @param path Path to the env file. Defaults to `.env`.
 */
export async function loadEnv(path = ".env"): Promise<void> {
  try {
    await load(path);
  } catch (err) {
    // ENOENT is fine — fall back to the real process.env.
    if (!isNotFound(err)) throw err;
  }
}

function isNotFound(err: unknown): boolean {
  return err instanceof Error && "code" in err && (err as NodeJS.ErrnoException).code === "ENOENT";
}