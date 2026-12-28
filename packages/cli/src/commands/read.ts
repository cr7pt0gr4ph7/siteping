import { writeFileSync } from "node:fs";
import { FEEDBACK_TYPES, type FeedbackResponse, type FeedbackType } from "@siteping/core";
import { type Command, InvalidArgumentError, Option } from "commander";
import { countUrls, matchesText, SORT_KEYS, type SortKey, sortFeedbacks } from "../feedback/filters.js";
import { formatFeedback, formatList, formatThread, formatUrls, toJson } from "../feedback/format.js";
import { type GlobalOptions, isJson, openSource } from "../feedback/options.js";
import { formatReport, pick } from "../feedback/report.js";
import { inlineScreenshot } from "../feedback/screenshot.js";
import {
  CliError,
  collect,
  type FeedbackSource,
  findFeedback,
  STATUS_FILTERS,
  type StatusFilter,
  statusesOf,
} from "../feedback/source.js";
import { action } from "../utils/action.js";
import { print } from "../utils/print.js";

interface UrlOptions extends GlobalOptions {
  status: StatusFilter;
  type?: FeedbackType;
  author?: string;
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

function addFilterOptions(command: Command, status: StatusFilter = "open"): Command {
  return command
    .addOption(
      new Option("--status <status>", "open includes in progress, closed includes won't fix")
        .choices(STATUS_FILTERS)
        .default(status),
    )
    .addOption(new Option("--type <type>", "Feedback of this type").choices(FEEDBACK_TYPES))
    .option("--author <text>", "Author's name contains this, in any case")
    .option("--url <text>", "Page URL contains this, in any case")
    .option("--url-exact <url>", "Page URL is this")
    .option("--url-regex <pattern>", "Page URL matches this regular expression", parseRegex);
}

/** The feedback `options` ask for, filters combined. */
function select(
  options: UrlOptions,
  message: Pick<ListOptions, "message" | "messageRegex"> = {},
  source: FeedbackSource = openSource(options),
) {
  const url = { contains: options.url, exact: options.urlExact, regex: options.urlRegex };
  const text = { contains: message.message, regex: message.messageRegex };
  return collect(
    source,
    { statuses: statusesOf(options.status) },
    (feedback: FeedbackResponse) =>
      (!options.type || feedback.type === options.type) &&
      matchesText(feedback.authorName, { contains: options.author }) &&
      matchesText(feedback.url, url) &&
      matchesText(feedback.message, text),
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

  addFilterOptions(
    program.command("report").description("Write a Markdown report: counts, then open feedback in full, by page"),
    "all",
  )
    .argument("[feedback-id...]", "Only these, in full even when closed")
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const options = command.optsWithGlobals<UrlOptions>();
        if (isJson(options.format)) throw new CliError("A report is Markdown: for JSON, use list --format json");
        const source = openSource(options);
        const ids = command.args;
        const feedbacks = await select(options, {}, source);
        if (ids.length === 0) print(formatReport(feedbacks, source.label));
        else print(formatReport(pick(feedbacks, ids), source.label, true));
      }),
    )
    .addHelpText(
      "after",
      "\n  Examples:\n    $ siteping report > feedback.md\n    $ siteping report --status open --url /pricing",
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
    .command("screenshot")
    .description("Save the screenshot of a feedback as an image file")
    .argument("<feedback-id>")
    .option("--output <file>", "Where to save it (default: <feedback-id>.jpg, .png or .webp)")
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const { output, ...options } = command.optsWithGlobals<GlobalOptions & { output?: string }>();
        const feedback = await findFeedback(openSource(options), command.args[0] as string);
        const { base64, extension } = inlineScreenshot(feedback);
        // The id comes from the source: keep it from naming another directory.
        const path = output ?? `${feedback.id.replace(/[^\w-]/g, "_")}.${extension}`;
        try {
          writeFileSync(path, Buffer.from(base64, "base64"));
        } catch (error) {
          throw new CliError(`Could not write ${path}: ${(error as Error).message}`);
        }
        print(isJson(options.format) ? toJson({ path }, options.format) : `Saved ${path}`);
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
