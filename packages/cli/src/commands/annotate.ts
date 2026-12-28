import { FEEDBACK_TYPES, type FeedbackResponse, type FeedbackType, type RectData } from "@siteping/core";
import { type Command, InvalidArgumentError, Option } from "commander";
import { type AnnotateOptions, annotate } from "../feedback/annotate.js";
import { toJson } from "../feedback/format.js";
import { oneLine } from "../feedback/markdown.js";
import { type GlobalOptions, requireHttpOptions, storeName } from "../feedback/options.js";
import { CliError } from "../feedback/source.js";
import { action } from "../utils/action.js";
import { readMessage } from "../utils/message.js";
import { print } from "../utils/print.js";

interface CommandOptions extends GlobalOptions {
  page: string;
  target: string;
  message: string;
  type: FeedbackType;
  region?: RectData;
  author?: string;
  email?: string;
  screenshot?: true;
  inject?: true;
  widget?: string;
  viewport: AnnotateOptions["viewport"];
  storageState?: string;
  timeout: number;
  headed?: true;
}

function parseRegion(value: string): RectData {
  const [xPct, yPct, wPct, hPct, ...rest] = value.split(",").map(Number);
  const region = { xPct, yPct, wPct, hPct } as RectData;
  if (rest.length > 0 || !Object.values(region).every(Number.isFinite)) {
    throw new InvalidArgumentError("Expected four numbers from 0 to 1: x,y,width,height.");
  }
  return region;
}

function parseViewport(value: string): AnnotateOptions["viewport"] {
  const [, width, height] = /^(\d+)x(\d+)$/.exec(value) ?? [];
  if (!width || !height) throw new InvalidArgumentError("Expected a size such as 1280x720.");
  return { width: Number(width), height: Number(height) };
}

function parseTimeout(value: string): number {
  if (!(Number(value) > 0)) throw new InvalidArgumentError("Expected a number of milliseconds.");
  return Number(value);
}

function toAnnotateOptions(options: CommandOptions): AnnotateOptions {
  const { page, target, message, type, region, author, email, screenshot, inject, widget } = options;
  if (!author !== !email) throw new CliError("--author and --email go together");
  if (widget && !inject) throw new CliError("--widget only applies with --inject");
  if (inject && !author) throw new CliError("--inject needs --author and --email");
  if (inject && storeName(options) === "file")
    throw new CliError("--inject needs an http store: a file has no endpoint");
  return {
    page,
    // An absent option keeps the widget's own default.
    annotation: {
      target,
      message: readMessage(message),
      type,
      ...(region && { region }),
      ...(author && email && { identity: { name: author, email } }),
      ...(screenshot && { screenshot }),
    },
    inject: inject && { ...requireHttpOptions(options), widget },
    viewport: options.viewport,
    storageState: options.storageState,
    timeout: options.timeout,
    headed: Boolean(options.headed),
  };
}

/** What tells where the pin landed: the rest was passed in, or is a screenshot too heavy to print. */
function summarize({ id, projectName, url, type, status, message, annotations, screenshotUrl }: FeedbackResponse) {
  const elements = annotations.map(({ cssSelector, textSnippet }) => ({ cssSelector, textSnippet }));
  return { id, projectName, url, type, status, message, elements, hasScreenshot: Boolean(screenshotUrl) };
}

export function addAnnotateCommand(program: Command): void {
  program
    .command("annotate")
    .description("Pin a new feedback to an element of a page, with the project's Playwright")
    .requiredOption("--page <url>", "The page to open")
    .requiredOption("--target <selector>", "CSS selector matching exactly one element")
    .requiredOption("--message <text>", 'The feedback, or "-" to read it from stdin')
    .addOption(new Option("--type <type>", "Kind of feedback").choices(FEEDBACK_TYPES).default("other"))
    .option("--region <x,y,w,h>", "Part of the element to outline, as fractions of its box", parseRegion)
    .addOption(
      new Option("--author <name>", "Name to sign with (default: the identity in the page's widget)").env(
        "SITEPING_AUTHOR",
      ),
    )
    .addOption(new Option("--email <address>", "The author's email address").env("SITEPING_AUTHOR_EMAIL"))
    .option("--screenshot", "Attach a screenshot (default: as the page's widget does)")
    .option("--inject", "Submit to the store through a copy of the widget, for a page without automation: true")
    .option("--widget <file>", "The copy to inject (default: from the @siteping/widget installed here)")
    .addOption(
      new Option("--viewport <size>", "Browser size")
        .argParser(parseViewport)
        .default({ width: 1280, height: 720 }, "1280x720"),
    )
    .option("--storage-state <file>", "Playwright storage state, for a page behind a login")
    .addOption(new Option("--timeout <ms>", "Longest wait for each step").argParser(parseTimeout).default(15_000))
    .option("--headed", "Show the browser")
    .configureHelp({ showGlobalOptions: true })
    .action(
      action(async (command) => {
        const options = command.optsWithGlobals<CommandOptions>();
        const feedback = summarize(await annotate(toAnnotateOptions(options)));
        if (options.format === "json") return print(toJson(feedback));
        const elements = feedback.elements.map(({ cssSelector }) => cssSelector).join(", ");
        print(`Recorded ${oneLine(`${feedback.id} on ${feedback.url}, at ${elements}`)}`);
      }),
    )
    .addHelpText(
      "after",
      "\n  By default it goes through the page's own widget, which needs automation: true in its config." +
        '\n\n  Example:\n    $ siteping annotate --page http://localhost:3000/checkout --target "button[type=submit]" \\' +
        '\n        --type bug --message "Stays disabled"',
    );
}
