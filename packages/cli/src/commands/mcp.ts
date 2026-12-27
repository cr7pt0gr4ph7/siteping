import { type Command, Option } from "commander";
import { type GlobalOptions, openSource } from "../feedback/options.js";
import { action } from "../utils/action.js";

interface McpOptions extends GlobalOptions {
  readOnly?: true;
  author: string;
}

export function addMcpCommand(program: Command): void {
  program
    .command("mcp")
    .description("Start an MCP server on stdio, for an assistant to read and handle the feedback")
    .option("--read-only", "Leave out the tools that resolve, reopen and comment")
    .addOption(
      new Option("--author <name>", "Name the assistant's comments are signed with")
        .env("SITEPING_AUTHOR")
        .default("Assistant"),
    )
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const { readOnly = false, author, ...options } = command.optsWithGlobals<McpOptions>();
        const source = openSource(options);
        const version = program.version() ?? "0.0.0";
        // Only this command pays for loading the SDK.
        const [{ serveStdio }, { createMcpServer }] = await Promise.all([
          import("@modelcontextprotocol/server/stdio"),
          import("../feedback/mcp-server.js"),
        ]);
        serveStdio(() => createMcpServer({ source, version, readOnly, author }), {
          // stdout carries the protocol.
          onerror: (error) => process.stderr.write(`${error.message}\n`),
        });
      }),
    )
    .addHelpText(
      "after",
      "\n  Examples:\n    $ claude mcp add siteping -- npx -y @siteping/cli mcp" + "\n    $ siteping mcp --read-only",
    );
}
