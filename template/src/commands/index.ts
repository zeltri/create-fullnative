import type { App } from "../app/app.js";
import { githubUser } from "./github.user.js";

/**
 * Command registry.
 *
 * Add a command here when you create a new file under `src/commands/`. The key
 * is the name users pass on the CLI: `pnpm start <name> [args...]]`.
 *
 * Keeping the registry explicit (rather than auto-discovering files) matches
 * the project's philosophy: no magic, everything is readable and greppable.
 */

export type Command = (app: App, args: string[]) => Promise<void>;

export const commands: Record<string, Command> = {
  "github.user": githubUser,
};

export function getCommand(name: string): Command | undefined {
  return commands[name];
}