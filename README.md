# create-fullnative

Scaffold a TypeScript automation project powered by
[`fullnative`](https://www.npmjs.com/package/fullnative).

## Usage

```bash
pnpm create fullnative my-app
# or
npm create fullnative my-app
```

This creates a new directory `my-app/` with a ready-to-use TypeScript project:
strict config, `tsx` for dev, `swc` for builds, `vitest` for tests, `zod` for
config validation, and `fullnative` as the runtime toolchain.

## Options

```
--no-install   Skip installing dependencies
--no-git       Skip initializing a git repository
-y, --yes      Skip prompts and accept defaults
```

## What it generates

```
my-app/
├── src/
│   ├── app/          # env, config (zod), logger, bootstrap with shutdown
│   ├── commands/     # one file = one runnable task
│   ├── services/     # wrappers around external APIs/CLIs
│   └── index.ts      # CLI entrypoint
├── .env.example
├── .swcrc
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

Every file has real, working content — no empty folders or `// TODO` stubs. The
generated project follows the same philosophy as `fullnative` itself: zero
magic, everything editable, nothing hidden in a runtime.

## Requirements

- Node.js >= 20.12 (same as `fullnative`).
- A package manager (`pnpm`, `npm`, or `yarn`).

## How it works

`create-fullnative` is a plain Node script with zero runtime dependencies —
it only uses Node built-ins. When you run `pnpm create fullnative`, the
package manager resolves `create-fullnative` from the registry (following the
`create-<name>` convention) and runs its `bin`. The CLI copies the bundled
`template/` directory into your target folder, patches `package.json` with
your project name, optionally installs deps, and optionally inits git.

## License

MIT