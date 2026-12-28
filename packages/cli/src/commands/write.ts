import type { CommentResponse, FeedbackStatus } from "@siteping/core";
import { type Command, Option } from "commander";
import * as z from "zod";
import { commentInput } from "../feedback/comment-input.js";
import { toJson } from "../feedback/format.js";
import { type GlobalOptions, isJson, openSource } from "../feedback/options.js";
import { CliError, changeStatus, type StatusChange } from "../feedback/source.js";
import { action, printError } from "../utils/action.js";
import { readJson, readMessage } from "../utils/message.js";
import { print } from "../utils/print.js";

interface CommentOptions extends GlobalOptions {
  author: string;
  email: string;
  message: string;
}

type StatusOptions = GlobalOptions & { [K in keyof CommentOptions]?: CommentOptions[K] | undefined } & {
  from?: string | undefined;
};

const authorOption = () => new Option("--author <name>", "Name to sign with").env("SITEPING_AUTHOR");
const emailOption = () =>
  new Option("--email <address>", "The author's email address").env("SITEPING_AUTHOR_EMAIL").default("");

/** One warning, however many replies: they all come from the same login. */
function warnUnlessTeam(comments: (CommentResponse | undefined)[]): void {
  if (comments.every((comment) => !comment || comment.authorRole === "team")) return;
  process.stderr.write("warning: posted as the client: this login may not reply as the team\n");
}

const changesSchema = z.array(z.strictObject({ id: z.string().min(1), message: z.string().optional() })).min(1);

function toChanges(ids: string[], { from, message, author, email = "" }: StatusOptions): StatusChange[] {
  if (Boolean(from) === ids.length > 0) throw new CliError("Pass feedback ids, or --from");
  if (from && message !== undefined) throw new CliError("--from replaces --message");
  const body = message === undefined ? undefined : readMessage(message);
  const changes = from ? readJson(from, changesSchema) : [...new Set(ids)].map((id) => ({ id, message: body }));
  return changes.map((change) => {
    if (change.message === undefined) return { id: change.id };
    if (!author) throw new CliError("A message needs --author");
    return { id: change.id, reply: commentInput({ body: change.message, authorName: author, authorEmail: email }) };
  });
}

function addStatusCommand(program: Command, name: string, description: string, status: FeedbackStatus, done: string) {
  program
    .command(name)
    .description(description)
    .argument("[feedback-id...]")
    .option("--message <text>", 'Also reply this to each, or "-" to read it from stdin')
    .option("--from <file>", 'Reply to each on its own: a JSON array of { id, message? }, or "-"')
    .addOption(authorOption())
    .addOption(emailOption())
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const { message, from, author, email, format, ...store } = command.optsWithGlobals<StatusOptions>();
        const changes = toChanges(command.args, { message, from, author, email, format });
        const results = await changeStatus(openSource(store), changes, status);
        for (const result of results) {
          if ("error" in result) printError(result.error);
          else if (!isJson(format)) print(`${done} ${result.id}`);
        }
        const changed = results.flatMap((result) => ("feedback" in result ? [result] : []));
        warnUnlessTeam(changed.map(({ comment }) => comment));
        if (isJson(format))
          print(
            toJson(
              changed.map(({ feedback }) => feedback),
              format,
            ),
          );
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
        print(isJson(format) ? toJson(comment, format) : `Commented on ${id}`);
        warnUnlessTeam([comment]);
      }),
    )
    .addHelpText(
      "after",
      '\n  Examples:\n    $ siteping comment <feedback-id> --author Sam --message "Fixed, live tomorrow"' +
        "\n    $ siteping comment <feedback-id> --author Sam --message - < reply.txt",
    );
}
