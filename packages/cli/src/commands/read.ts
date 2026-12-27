import type { FeedbackResponse } from "@siteping/core";
import { type Command, InvalidArgumentError, Option } from "commander";
import { countUrls, matchesText, SORT_KEYS, type SortKey, sortFeedbacks } from "../feedback/filters.js";
import { formatFeedback, formatList, formatThread, formatUrls } from "../feedback/format.js";
import { type GlobalOptions, openSource } from "../feedback/options.js";
import { collect, findFeedback, STATUS_FILTERS, type StatusFilter, statusesOf } from "../feedback/source.js";
import { action } from "../utils/action.js";
import { print } from "../utils/print.js";

interface UrlOptions extends GlobalOptions {
  status: StatusFilter;
  url?: string;
  urlExact?: string;
  urlRegex?: RegExp;
}

interface ListOptions extends UrlOptions {
  message?: string;
  messageRegex?: RegExp;
  sortBy: SortKey[];
}

function parseRegex(pattern: string): RegExp {
  try {
    return new RegExp(pattern);
  } catch (error) {
    throw new InvalidArgumentError((error as Error).message);
  }
}

function parseSortKeys(value: string): SortKey[] {
  return value.split(",").map((name) => {
    const key = SORT_KEYS.find((known) => known === name.trim());
    if (!key) throw new InvalidArgumentError(`Allowed keys are ${SORT_KEYS.join(", ")}.`);
    return key;
  });
}

function addFilterOptions(command: Command): Command {
  return command
    .addOption(
      new Option("--status <status>", "open includes in progress, closed includes won't fix")
        .choices(STATUS_FILTERS)
        .default("open"),
    )
    .option("--url <text>", "Page URL contains this, in any case")
    .option("--url-exact <url>", "Page URL is this")
    .option("--url-regex <pattern>", "Page URL matches this regular expression", parseRegex);
}

/** The feedback `options` ask for, filters combined. */
function select(options: UrlOptions, message: Pick<ListOptions, "message" | "messageRegex"> = {}) {
  const url = { contains: options.url, exact: options.urlExact, regex: options.urlRegex };
  const text = { contains: message.message, regex: message.messageRegex };
  return collect(
    openSource(options),
    { statuses: statusesOf(options.status) },
    (feedback: FeedbackResponse) => matchesText(feedback.url, url) && matchesText(feedback.message, text),
  );
}

export function addReadCommands(program: Command): void {
  addFilterOptions(program.command("list").description("List feedback, newest first"))
    .option("--message <text>", "First message contains this, in any case")
    .option("--message-regex <pattern>", "First message matches this regular expression", parseRegex)
    .addOption(
      new Option("--sort-by <keys>", `Comma-separated keys: ${SORT_KEYS.join(", ")}`)
        .argParser(parseSortKeys)
        .default(["created"], "created"),
    )
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const options = command.optsWithGlobals<ListOptions>();
        print(formatList(sortFeedbacks(await select(options, options), options.sortBy), options.format));
      }),
    )
    .addHelpText(
      "after",
      "\n  Dates and comments sort from the highest, author and url from A to Z." +
        "\n\n  Examples:\n    $ siteping list --url /pricing --sort-by comments,updated" +
        "\n    $ siteping list --status all --format json > feedback.json",
    );

  addFilterOptions(program.command("urls").description("List the pages with feedback, and how many each has"))
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const options = command.optsWithGlobals<UrlOptions>();
        print(formatUrls(countUrls(await select(options)), options.format));
      }),
    );

  program
    .command("show")
    .description("Show a feedback with its details and comments")
    .argument("<feedback-id>")
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const options = command.optsWithGlobals<GlobalOptions>();
        print(formatFeedback(await findFeedback(openSource(options), command.args[0] as string), options.format));
      }),
    );

  program
    .command("thread")
    .description("Show the comments of a feedback, oldest first")
    .argument("<feedback-id>")
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const options = command.optsWithGlobals<GlobalOptions>();
        const { comments = [] } = await findFeedback(openSource(options), command.args[0] as string);
        print(formatThread(comments, options.format));
      }),
    );
}
