import type { App } from "../app/app.js";
import { createGitHubService } from "../services/github.js";

/**
 * Example command: look up a GitHub user and print a short summary.
 *
 * This file documents the convention every command in this project follows:
 *
 * - A command is a plain async function named after its task.
 * - It receives the already-initialized `App` and the remaining argv slice
 *   for its own arguments. It never builds its own env/config/logger.
 * - It owns its own success/error messaging but lets unexpected errors bubble
 *   up to `App.run`, which logs and exits.
 * - It returns `void`; the process exit code is decided by `App.run`.
 *
 * Run it with:
 *
 *   pnpm start github.user <login>
 *
 * If no login is passed, it falls back to `GITHUB_USER` from the config.
 */

export async function githubUser(app: App, args: string[]): Promise<void> {
  const login = args[0] ?? app.config.githubUser;
  if (!login) {
    app.logger.error("usage: github.user <login>");
    return;
  }

  app.logger.info("looking up github user", { login });
  const github = createGitHubService(app.config);
  const result = await github.getUser(login);

  if (!result.ok) {
    app.logger.warn("user not found", { login });
    return;
  }

  const u = result.user;
  app.logger.info("found", {
    login: u.login,
    name: u.name ?? "(none)",
    company: u.company ?? "(none)",
    repos: u.publicRepos,
    url: u.htmlUrl,
  });
}