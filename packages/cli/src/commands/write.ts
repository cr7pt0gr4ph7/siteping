import type { CommentResponse, FeedbackStatus } from "@siteping/core";
import { type Command, Option } from "commander";
import { commentInput } from "../feedback/comment-input.js";
import { toJson } from "../feedback/format.js";
import { type GlobalOptions, openSource } from "../feedback/options.js";
import { CliError, changeStatus } from "../feedback/source.js";
import { action, printError } from "../utils/action.js";
import { readMessage } from "../utils/message.js";
import { print } from "../utils/print.js";

interface CommentOptions extends GlobalOptions {
  author: string;
  email: string;
  message: string;
}

type StatusOptions = GlobalOptions & Partial<CommentOptions>;

const authorOption = () => new Option("--author <name>", "Name to sign with").env("SITEPING_AUTHOR");
const emailOption = () =>
  new Option("--email <address>", "The author's email address").env("SITEPING_AUTHOR_EMAIL").default("");

function warnUnlessTeam({ authorRole }: CommentResponse): void {
  if (authorRole === "team") return;
  process.stderr.write("warning: posted as the client: this login may not reply as the team\n");
}

function addStatusCommand(program: Command, name: string, description: string, status: FeedbackStatus, done: string) {
  program
    .command(name)
    .description(description)
    .argument("<feedback-id...>")
    .option("--message <text>", 'Also reply this to each, or "-" to read it from stdin')
    .addOption(authorOption())
    .addOption(emailOption())
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const { message, author = "", email = "", format, ...store } = command.optsWithGlobals<StatusOptions>();
        if (message !== undefined && !author) throw new CliError("--message needs --author");
        const reply =
          message === undefined
            ? undefined
            : commentInput({ body: readMessage(message), authorName: author, authorEmail: email });
        const results = await changeStatus(openSource(store), command.args, status, reply);
        for (const result of results) {
          if ("error" in result) {
            printError(result.error);
            continue;
          }
          if (format !== "json") print(`${done} ${result.feedback.id}`);
          if (result.comment) warnUnlessTeam(result.comment);
        }
        if (format === "json") {
          print(toJson(results.flatMap((result) => ("feedback" in result ? [result.feedback] : []))));
        }
      }),
    );
}

export function addWriteCommands(program: Command): void {
  addStatusCommand(
    program,
    "start",
    "Mark feedback as in progress, so that nobody else takes it",
    "in_progress",
    "Started",
  );
  addStatusCommand(program, "resolve", "Mark feedback as resolved", "resolved", "Resolved");
  addStatusCommand(program, "reopen", "Open closed feedback again", "open", "Reopened");

  program
    .command("comment")
    .description("Reply to a feedback as the team; its author can read the reply in the widget")
    .argument("<feedback-id>")
    .requiredOption("--message <text>", 'The reply, or "-" to read it from stdin')
    .addOption(authorOption().makeOptionMandatory())
    .addOption(emailOption())
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const { message, author, email, format, ...store } = command.optsWithGlobals<CommentOptions>();
        const input = commentInput({ body: readMessage(message), authorName: author, authorEmail: email });
        const id = command.args[0] as string;
        const comment = await openSource(store).addComment(id, input);
        print(format === "json" ? toJson(comment) : `Commented on ${id}`);
        warnUnlessTeam(comment);
      }),
    )
    .addHelpText(
      "after",
      '\n  Examples:\n    $ siteping comment <feedback-id> --author Sam --message "Fixed, live tomorrow"' +
        "\n    $ siteping comment <feedback-id> --author Sam --message - < reply.txt",
    );
}
