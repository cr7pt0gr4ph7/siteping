import type { Command } from "commander";
import { CliError } from "../feedback/source.js";
import { toPrintable } from "./printable.js";

/**
 * A commander action for `run`: an expected failure goes to stderr in one line.
 * It sets the exit code instead of exiting, which could cut piped output short.
 */
export function action(run: (command: Command) => Promise<void> | void) {
  return async (...parameters: unknown[]): Promise<void> => {
    try {
      // Commander passes the command last, after its arguments and options.
      await run(parameters.at(-1) as Command);
    } catch (error) {
      if (!(error instanceof CliError)) throw error;
      process.stderr.write(`error: ${toPrintable(error.message).slice(0, 500)}\n`);
      process.exitCode = 1;
    }
  };
}
