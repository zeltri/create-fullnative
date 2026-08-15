import { describe, it, expect, vi, afterEach } from "vitest";
import { createGitHubService } from "./github.js";
import type { Config } from "../app/config.js";

/**
 * Example test for the GitHub service.
 *
 * `fetch` is mocked so the test doesn't hit the network. This documents how
 * to unit-test services that wrap external APIs: stub the boundary (fetch
 * here), assert on the structured result, and don't try to be clever about
 * it.
 */

function makeConfig(overrides: Partial<Config> = {}): Config {
  return {
    appName: "fullnative-app",
    logLevel: "info",
    nodeEnv: "development",
    githubApiUrl: "https://api.github.com",
    githubUser: "octocat",
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createGitHubService", () => {
  it("returns ok with a parsed user on 200", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            login: "octocat",
            id: 583231,
            name: "The Octocat",
            company: "@github",
            public_repos: 8,
            html_url: "https://github.com/octocat",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      ),
    );

    const svc = createGitHubService(makeConfig());
    const result = await svc.getUser("octocat");

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user.login).toBe("octocat");
      expect(result.user.publicRepos).toBe(8);
      expect(result.user.htmlUrl).toBe("https://github.com/octocat");
    }
  });

  it("returns notFound on 404", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("Not Found", { status: 404 })),
    );

    const svc = createGitHubService(makeConfig());
    const result = await svc.getUser("nope-nope");

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("notFound");
  });

  it("throws on a non-2xx non-404 status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("rate limited", { status: 403 })),
    );

    const svc = createGitHubService(makeConfig());
    await expect(svc.getUser("octocat")).rejects.toThrow(/HTTP 403/);
  });

  it("throws on a network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("getaddrinfo ENOTFOUND");
      }),
    );

    const svc = createGitHubService(makeConfig());
    await expect(svc.getUser("octocat")).rejects.toThrow(/github request failed/);
  });
});