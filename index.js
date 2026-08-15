#!/usr/bin/env node
// create-fullnative: scaffolds a TypeScript automation project that uses `fullnative`.
//
// The generator itself uses `fullnative` (Folder/File/Process) for all filesystem
// and subprocess work, and `@clack/prompts` for a pleasant CLI UX.
//
// Dependencies of the generator live in this package's package.json; they are
// NOT part of the generated template. The template is a separate, dependency-
// light project that only declares what the *generated* app needs.

import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { EOL } from "node:os";

import * as p from "@clack/prompts";
import { Folder, File, Process, ProcessError } from "fullnative";

const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = require("./package.json");

const TEMPLATE_DIR = new Folder(join(__dirname, "template"));
const DEFAULT_NAME = "fullnative-app";

// --- tiny helpers ----------------------------------------------------------

function bail(message) {
  p.cancel(message);
  process.exit(1);
}

function isFlag(arg, ...names) {
  return names.includes(arg);
}

function isValidName(name) {
  return /^(?:@[a-z0-9-]+\/)?[a-z0-9][a-z0-9._-]*$/.test(name) && name.length <= 214;
}

function detectPackageManager() {
  if (process.env.npm_config_user_agent?.startsWith("pnpm")) return "pnpm";
  if (process.env.npm_config_user_agent?.startsWith("yarn")) return "yarn";
  return "npm";
}

// --- scaffolding steps (fullnative) ----------------------------------------

/**
 * Copy the bundled template/ into the target directory using `Folder.copyTo`.
 * `copyTo` is recursive: it walks each child (File or Folder) and copies it,
 * creating parent directories as needed.
 */
async function copyTemplate(targetDir) {
  await TEMPLATE_DIR.copyTo(targetDir);
}

/**
 * The template ships a `gitignore` file (no dot) because npm publish drops
 * files named `.gitignore`. Rename it to the real `.gitignore` using File.
 */
async function renameGitignore(targetDir) {
  const target = new Folder(targetDir);
  const from = target.file("gitignore");
  if (await from.exists()) {
    await from.moveTo(join(targetDir, ".gitignore"));
  }
}

/**
 * Patch `name` in the generated package.json using File read/write.
 */
async function patchPackageJson(targetDir, projectName) {
  const pkgFile = new File(join(targetDir, "package.json"));
  const json = await pkgFile.readJson();
  json.name = projectName;
  await pkgFile.writeJson(json);
}

/**
 * Check whether the target directory exists and is non-empty, using Folder.
 * Returns true if it's safe to scaffold into it.
 */
async function isDirEmpty(targetDir) {
  const folder = new Folder(targetDir);
  if (!(await folder.exists())) return true;
  const entries = await folder.list();
  return entries.length === 0;
}

/**
 * Run `git init`, add, and commit inside the target dir using Process.
 * stdio is inherited so the user sees git's output (if any).
 */
async function initGit(targetDir, proc) {
  await proc.cmd("git", "init", "-q").in(targetDir).run();
  await proc.cmd("git", "add", "-A").in(targetDir).run();
  await proc
    .cmd("git", "commit", "-q", "-m", "chore: scaffold with create-fullnative")
    .in(targetDir)
    .run();
}

/**
 * Run `<packageManager> install` inside the target dir, inheriting stdio so
 * the user sees live install progress.
 */
async function installDeps(targetDir, packageManager, proc) {
  // Inherit stdio so pnpm/npm's spinner and progress show up in the terminal.
  const child = proc
    .cmd(packageManager, "install")
    .in(targetDir)
    .spawn({ stdio: "inherit" });
  const result = await child.wait();
  if (!result.ok) {
    bail(
      `\`${packageManager} install\` failed (exit ${result.exitCode}).\n` +
        `You can finish the setup manually by running \`${packageManager} install\` inside the project.`,
    );
  }
}

// --- prompts (clack) -------------------------------------------------------

/**
 * Ask for the project name via clack. Validates with the npm name rules and
 * re-prompts on invalid input. Returns `null` if the user cancels.
 */
async function askProjectName(initial) {
  return p.text({
    message: "Project name:",
    initialValue: initial ?? DEFAULT_NAME,
    placeholder: DEFAULT_NAME,
    validate: (value) => {
      if (!value || !value.trim()) return "Please enter a name.";
      if (!isValidName(value.trim())) {
        return "Use a valid npm package name (lowercase, letters/digits/-/_).";
      }
    },
  });
}

/**
 * Confirm whether to install deps and init git. When the user passed flags on
 * the command line we skip the prompts entirely.
 */
async function askSetupFlags(defaults) {
  const doInstall = await p.confirm({
    message: "Install dependencies?",
    initialValue: defaults.install,
  });
  if (p.isCancel(doInstall)) return null;

  let doGit = defaults.git;
  if (doInstall) {
    const answer = await p.confirm({
      message: "Initialize a git repository?",
      initialValue: defaults.git,
    });
    if (p.isCancel(answer)) return null;
    doGit = answer;
  } else {
    doGit = false;
  }
  return { install: doInstall, git: doGit };
}

// --- main ------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);

  if (args.some((a) => isFlag(a, "-h", "--help"))) {
    printUsage();
    process.exit(0);
  }

  const argName = args.find((a) => !a.startsWith("-"));
  const flagInstall = !args.some((a) => isFlag(a, "--no-install"));
  const flagGit = !args.some((a) => isFlag(a, "--no-git"));
  const yes = args.some((a) => isFlag(a, "-y", "--yes"));

  p.intro(`create-fullnative v${pkg.version}`);

  // 1. Project name ------------------------------------------------------
  let projectName = argName;
  if (!projectName) {
    if (yes) bail("Missing <project-name>. Run: pnpm create fullnative <project-name>");
    const answer = await askProjectName();
    if (p.isCancel(answer)) bail("Cancelled.");
    projectName = answer.trim();
  } else if (!isValidName(projectName)) {
    bail(`Invalid project name: "${projectName}".\nUse a valid npm package name (lowercase, letters/digits/-/_).`);
  }

  const targetDir = resolve(projectName);

  // 2. Safety checks on the target dir -----------------------------------
  if (projectName === ".") {
    const hasPkg = await new File(join(targetDir, "package.json")).exists();
    if (hasPkg) bail(`A package.json already exists in "${targetDir}". Refusing to overwrite.`);
  } else if (await new Folder(targetDir).exists()) {
    const empty = await isDirEmpty(targetDir);
    if (!empty) bail(`Target directory "${projectName}" is not empty. Pick another name or empty the folder.`);
  }

  // 3. Confirm install/git ----------------------------------------------
  let doInstall = flagInstall;
  let doGit = flagGit;
  if (!yes) {
    const result = await askSetupFlags({ install: flagInstall, git: flagGit });
    if (result === null) bail("Cancelled.");
    doInstall = result.install;
    doGit = result.git;
  } else if (!doInstall) {
    // No install → no point initing git either.
    doGit = false;
  }

  // 4. Scaffolding -------------------------------------------------------
  const s = p.spinner();
  s.start(`Scaffolding project in ${targetDir}`);

  try {
    await copyTemplate(targetDir);
    await renameGitignore(targetDir);
    await patchPackageJson(targetDir, projectName);
  } catch (err) {
    s.stop("Scaffolding failed");
    bail(err instanceof Error ? err.message : String(err));
  }
  s.stop("Template copied");

  const packageManager = detectPackageManager();
  const proc = new Process();

  // 5. Install deps ------------------------------------------------------
  if (doInstall) {
    s.start(`Installing dependencies with ${packageManager}`);
    try {
      await installDeps(targetDir, packageManager, proc);
    } catch (err) {
      s.stop("Install failed");
      if (err instanceof ProcessError) bail(`\`${err.command}\` failed: ${err.stderr.trim() || err.message}`);
      bail(err instanceof Error ? err.message : String(err));
    }
    s.stop("Dependencies installed");
  } else {
    p.log.warn(`Skipping dependency install. Run \`${packageManager} install\` later.`);
  }

  // 6. git init ----------------------------------------------------------
  if (doGit) {
    s.start("Initializing git repository");
    try {
      await initGit(targetDir, proc);
    } catch (err) {
      s.stop("git init failed");
      p.log.warn(`git setup failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    s.stop("Git repository initialized");
  }

  // 7. Outro -------------------------------------------------------------
  const steps = [];
  if (projectName !== ".") steps.push(`cd ${projectName}`);
  if (!doInstall) steps.push(`${packageManager} install`);
  steps.push(`${packageManager} run dev`);
  steps.push(`${packageManager} test`);

  p.note(steps.map((s) => `  ${s}`).join(EOL), "Next steps");
  p.outro(`Project "${projectName}" is ready 🎉`);
}

function printUsage() {
  process.stdout.write(`
Usage:
  pnpm create fullnative <project-name> [options]
  npm create fullnative <project-name> [options]

Options:
  --no-install    Skip installing dependencies
  --no-git         Skip initializing a git repository
  -y, --yes        Skip prompts and accept defaults (installs deps, inits git)
  -h, --help       Show this help
`);
}

main().catch((err) => {
  p.cancel(err instanceof Error ? err.message : String(err));
  process.exit(1);
});