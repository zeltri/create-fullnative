# fullnative-app

TypeScript automation project scaffolded with **`create-fullnative`** and powered
by [`fullnative`](https://www.npmjs.com/package/fullnative).

This is a starter kit, not a framework. There is no magic and no hidden runtime:
every file in `src/` is yours to read and edit. The scaffold gives you a sane
layout for writing scripts, CLIs, and automations of any size on top of
`fullnative` (files, folders, processes, shell sessions, and env loading).

## Requirements

- **Node.js >= 20.12** (same as `fullnative`; required for native `util.parseEnv`).
- A package manager: `pnpm` (recommended), `npm`, or `yarn`.

## Stack

| Tool       | Role                                             |
| ---------- | ------------------------------------------------ |
| TypeScript | Strict types, `NodeNext` modules, ES2022 target. |
| `tsx`      | Run `.ts` directly in development (no build step).|
| `swc`      | Fast production build to `dist/`.                |
| `vitest`   | Tests, already wired with one example.           |
| `zod`      | Runtime validation of environment/config.       |
| `fullnative` | File, Folder, Process, Shell, `env`, etc.      |

## Project layout

```
.
├── src/
│   ├── app/
│   │   ├── env.ts        # load .env, expose typed getters (fullnative env)
│   │   ├── config.ts    # zod-validated config built from env
│   │   ├── logger.ts     # thin leveled logger (dev vs prod formatting)
│   │   └── app.ts        # bootstrap: wires env/config/logger + shutdown
│   ├── commands/         # one file = one runnable script/task
│   │   ├── index.ts      # command registry + CLI dispatch
│   │   └── github.user.ts # example command
│   ├── services/         # wrappers around external APIs/CLIs
│   │   └── github.ts     # example service
│   └── index.ts          # entrypoint (picks command from argv)
├── .env.example
├── .swcrc
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

## Getting started

1. Copy the environment file and edit it:

   ```bash
   cp .env.example .env
   ```

2. Run in development (no build step, hot reload):

   ```bash
   pnpm run dev
   ```

3. Run a specific command (the example reads a GitHub user):

   ```bash
   pnpm start github.user octocat
   ```

4. Build for production (swc compiles, tsc typechecks):

   ```bash
   pnpm run build
   node dist/index.js github.user octocat
   ```

5. Run the tests:

   ```bash
   pnpm test
   ```

## Writing a new command

A command is a plain function that receives the already-initialized `App`
(env, config, logger) plus its own arguments. It never creates its own
`Shell`/`Process` from scratch — it goes through `app` so logging, shutdown,
and config stay consistent.

1. Create `src/commands/my-task.ts`:

   ```ts
   import type { App } from "../app/app.js";

   export async function myTask(app: App, args: string[]): Promise<void> {
     app.logger.info("running my-task", { args });
     // ...use app.config, app.env, fullnative, etc.
   }
   ```

2. Register it in `src/commands/index.ts`.

3. Run it: `pnpm start my-task [extra args]`

## Writing a new service

A service wraps an external dependency (an HTTP API, a CLI tool, a database).
See `src/services/github.ts` for the pattern: a small typed surface that
returns structured errors instead of throwing on expected failures, so the
caller can decide what to do.

## Configuration & env loading

- `src/app/env.ts` calls `load()` from `fullnative` at startup. `load()`
  **rejects if `.env` is missing**, so the loader catches that and falls back
  to the real `process.env` — letting you run in environments that inject
  variables directly (CI, containers) without a `.env` file.
- `src/app/config.ts` validates the environment with a `zod` schema and
  fails fast with a clear message if something is missing or mistyped.
- Edit `src/app/config.ts` to add your own variables — keep the schema as the
  single source of truth for what the app needs.

## Graceful shutdown

`App.run(main)` registers handlers for `SIGINT` and `SIGTERM`. When either
signal arrives, the app waits for the running task to settle, runs any
registered cleanup hooks, and exits. Long-running background jobs started via
`fullnative`'s `Shell.bg()` should be stopped in your cleanup hook.

## License

MIT