import { Command } from "commander";
import { addAnnotateCommand } from "./commands/annotate.js";
import { doctorCommand } from "./commands/doctor.js";
import { initCommand } from "./commands/init.js";
import { addLoginCommands } from "./commands/login.js";
import { addMcpCommand } from "./commands/mcp.js";
import { addReadCommands } from "./commands/read.js";
import { statusCommand } from "./commands/status.js";
import { syncCommand } from "./commands/sync.js";
import { addWriteCommands } from "./commands/write.js";
import { addGlobalOptions } from "./feedback/options.js";

const program = new Command()
  .name("siteping")
  .description("Set up Siteping in your project, and handle its feedback")
  .version("0.6.2"); // x-release-please-version

program.commandsGroup("Setup:");

program
  .command("init")
  .description("Set up the Prisma schema and API route in your project")
  .action(initCommand)
  .addHelpText("after", "\n  Examples:\n    $ siteping init");

program
  .command("sync")
  .description("Sync the Prisma schema (non-interactive, CI-friendly)")
  .option("--schema <path>", "Path to the schema.prisma file")
  .action(syncCommand)
  .addHelpText("after", "\n  Examples:\n    $ siteping sync\n    $ siteping sync --schema prisma/schema.prisma");

program
  .command("status")
  .description("Full diagnostic of the Siteping integration")
  .option("--schema <path>", "Path to the schema.prisma file")
  .action(statusCommand)
  .addHelpText("after", "\n  Examples:\n    $ siteping status\n    $ siteping status --schema prisma/schema.prisma");

program
  .command("doctor")
  .description("Test the connection to the Siteping API")
  .option("--url <url>", "Site base URL; a path in it prefixes --endpoint (default: http://localhost:3000)")
  .option("--endpoint <path>", "Endpoint path (default: /api/siteping)")
  .option("--api-key <key>", "Bearer token for endpoints configured with apiKey")
  .action(doctorCommand)
  .addHelpText(
    "after",
    "\n  Examples:\n    $ siteping doctor\n    $ siteping doctor --url https://staging.example.com --endpoint /api/feedback\n    $ siteping doctor --url https://app.example.com --api-key $SITEPING_API_KEY",
  );

addGlobalOptions(program);
// Outside the 1.x promise, see "Experimental APIs" in the versioning docs.
program.commandsGroup("Feedback (experimental, may change in a minor release):");
addLoginCommands(program);
addReadCommands(program);
addWriteCommands(program);
addAnnotateCommand(program);
addMcpCommand(program);

// `siteping list | head` closes the pipe early: that is no failure.
process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code !== "EPIPE") throw error;
  process.exit();
});

await program.parseAsync();
