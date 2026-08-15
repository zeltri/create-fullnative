import type { Config } from "../app/config.js";

/**
 * GitHub service — example of how to wrap an external HTTP API.
 *
 * This is a reference, not a production client. It demonstrates the pattern
 * the rest of the project follows for external dependencies:
 *
 * 1. A small, typed surface — only what the project actually needs.
 * 2. Structured results instead of throws for *expected* failures (a user
 *    not found is not a bug, it's a result). Network errors still throw.
 * 3. No global state. The service is built from `Config` and can be swapped
 *    or mocked in tests by constructing it with a different config.
 *
 * Compare this to `fullnative`'s `ProcessError`, which distinguishes
 * `"exit"` vs `"spawn"`: here we distinguish `ok` / `notFound` via a tagged
 * result so callers decide what to do instead of catching exceptions.
 */

export interface GitHubUser {
  login: string;
  id: number;
  name: string | null;
  company: string | null;
  publicRepos: number;
  htmlUrl: string;
}

export type GitHubResult =
  | { ok: true; user: GitHubUser }
  | { ok: false; reason: "notFound" };

export interface GitHubService {
  getUser(login: string): Promise<GitHubResult>;
}

export function createGitHubService(cfg: Config): GitHubService {
  const baseUrl = cfg.githubApiUrl.replace(/\/$/, "");

  return {
    async getUser(login): Promise<GitHubResult> {
      const url = `${baseUrl}/users/${encodeURIComponent(login)}`;
      let res: Response;
      try {
        res = await fetch(url, {
          headers: {
            Accept: "application/vnd.github+json",
            "User-Agent": cfg.appName,
          },
        });
      } catch (err) {
        // Network / DNS / connection refused — not a result the caller can
        // act on logically, so propagate as an exception.
        throw new Error(
          `github request failed for "${login}": ${err instanceof Error ? err.message : String(err)}`,
          { cause: err },
        );
      }

      if (res.status === 404) return { ok: false, reason: "notFound" };
      if (!res.ok) {
        throw new Error(`github ${url} returned HTTP ${res.status}`);
      }

      const body = (await res.json()) as Record<string, unknown>;
      const user: GitHubUser = {
        login: String(body.login ?? ""),
        id: Number(body.id ?? 0),
        name: body.name == null ? null : String(body.name),
        company: body.company == null ? null : String(body.company),
        publicRepos: Number(body.public_repos ?? 0),
        htmlUrl: String(body.html_url ?? ""),
      };
      return { ok: true, user };
    },
  };
}