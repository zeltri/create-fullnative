import { run } from "./app/app.js";
import { commands, getCommand } from "./commands/index.js";

/**
 * Entry point.
 *
 * Usage: `pnpm start <command> [args...]`
 *
 * If no command is given, prints the list of available commands and exits.
 */
run(async (app, args) => {
  const name = args[0];

  if (!name) {
    app.logger.info("no command provided. available:");
    for (const key of Object.keys(commands)) app.logger.info(`  ${key}`);
    return;
  }

  const command = getCommand(name);
  if (!command) {
    app.logger.error(`unknown command: "${name}"`);
    app.logger.info("available:");
    for (const key of Object.keys(commands)) app.logger.info(`  ${key}`);
    return;
  }

  await command(app, args.slice(1));
});