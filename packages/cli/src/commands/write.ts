import { readFileSync } from "node:fs";
import type { FeedbackStatus } from "@siteping/core";
import { type Command, Option } from "commander";
import { commentInput } from "../feedback/comment-input.js";
import { toJson } from "../feedback/format.js";
import { type GlobalOptions, openSource } from "../feedback/options.js";
import { action } from "../utils/action.js";
import { print } from "../utils/print.js";

interface CommentOptions extends GlobalOptions {
  author: string;
  email: string;
  message: string;
}

function addStatusCommand(program: Command, name: string, description: string, status: FeedbackStatus, done: string) {
  program
    .command(name)
    .description(description)
    .argument("<feedback-id>")
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const options = command.optsWithGlobals<GlobalOptions>();
        const feedback = await openSource(options).setStatus(command.args[0] as string, status);
        print(options.format === "json" ? toJson(feedback) : `${done} ${feedback.id}`);
      }),
    );
}

export function addWriteCommands(program: Command): void {
  addStatusCommand(program, "resolve", "Mark a feedback as resolved", "resolved", "Resolved");
  addStatusCommand(program, "reopen", "Open a closed feedback again", "open", "Reopened");

  program
    .command("comment")
    .description("Reply to a feedback as the team; its author can read the reply in the widget")
    .argument("<feedback-id>")
    .requiredOption("--message <text>", 'The reply, or "-" to read it from stdin')
    .addOption(new Option("--author <name>", "Name to sign with").env("SITEPING_AUTHOR").makeOptionMandatory())
    .addOption(new Option("--email <address>", "The author's email address").env("SITEPING_AUTHOR_EMAIL").default(""))
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const { message, author, email, format, ...store } = command.optsWithGlobals<CommentOptions>();
        const body = message === "-" ? readFileSync(0, "utf8") : message;
        const input = commentInput({ body, authorName: author, authorEmail: email });
        const id = command.args[0] as string;
        const comment = await openSource(store).addComment(id, input);
        print(format === "json" ? toJson(comment) : `Commented on ${id}`);
        if (comment.authorRole !== "team") {
          process.stderr.write("warning: posted as the client: this login may not reply as the team\n");
        }
      }),
    )
    .addHelpText(
      "after",
      '\n  Examples:\n    $ siteping comment <feedback-id> --author Sam --message "Fixed, live tomorrow"' +
        "\n    $ siteping comment <feedback-id> --author Sam --message - < reply.txt",
    );
}
