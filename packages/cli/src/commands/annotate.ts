import { FEEDBACK_TYPES, type FeedbackResponse, type FeedbackType, type RectData } from "@siteping/core";
import { type Command, InvalidArgumentError, Option } from "commander";
import * as z from "zod";
import { type AnnotateOptions, annotate, type Finding } from "../feedback/annotate.js";
import { excerpt, toJson } from "../feedback/format.js";
import { oneLine } from "../feedback/markdown.js";
import { type GlobalOptions, isJson, requireHttpOptions, storeName } from "../feedback/options.js";
import { CliError } from "../feedback/source.js";
import { action, printError } from "../utils/action.js";
import { readJson, readMessage } from "../utils/message.js";
import { print } from "../utils/print.js";

interface CommandOptions extends GlobalOptions {
  page?: string;
  target?: string;
  message?: string;
  from?: string;
  type: FeedbackType;
  region?: RectData;
  author?: string;
  email?: string;
  screenshot?: true;
  inject?: true;
  widget?: string;
  viewport: Finding["viewport"];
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

function parseViewport(value: string): Finding["viewport"] {
  const [, width, height] = /^(\d+)x(\d+)$/.exec(value) ?? [];
  if (!width || !height) throw new InvalidArgumentError("Expected a size such as 1280x720.");
  return { width: Number(width), height: Number(height) };
}

function parseTimeout(value: string): number {
  if (!(Number(value) > 0)) throw new InvalidArgumentError("Expected a number of milliseconds.");
  return Number(value);
}

/** One entry of `--from`: the options that differ from one finding to the next. */
const findingSchema = z.strictObject({
  page: z.string().optional(),
  target: z.string().min(1),
  message: z.string().min(1),
  type: z.enum(FEEDBACK_TYPES).optional(),
  region: z.strictObject({ xPct: z.number(), yPct: z.number(), wPct: z.number(), hPct: z.number() }).optional(),
  viewport: z.string().optional(),
});

function toFindings(options: CommandOptions): Finding[] {
  const { page, target, message, from, type, region, author, email, screenshot, viewport } = options;
  // An absent option keeps the widget's own default.
  const shared = {
    ...(author && email && { identity: { name: author, email } }),
    ...(screenshot && { screenshot }),
  };
  if (!from) {
    if (!page || !target || !message) throw new CliError("Pass --page, --target and --message, or --from");
    const annotation = { target, message: readMessage(message), type, ...(region && { region }), ...shared };
    return [{ page, viewport, annotation }];
  }
  if (target || message || region) throw new CliError("--from replaces --target, --message and --region");
  return readJson(from, z.array(findingSchema).min(1)).map((finding, index) => {
    const url = URL.parse(finding.page ?? page ?? "", page);
    if (!url) throw new CliError(`Finding ${index + 1} has no page: give it a full URL, or a path with --page`);
    try {
      return {
        page: url.href,
        viewport: finding.viewport ? parseViewport(finding.viewport) : viewport,
        annotation: {
          target: finding.target,
          message: finding.message,
          type: finding.type ?? type,
          ...(finding.region && { region: finding.region }),
          ...shared,
        },
      };
    } catch (error) {
      throw new CliError(`Finding ${index + 1}: ${(error as Error).message}`);
    }
  });
}

function toAnnotateOptions(options: CommandOptions): AnnotateOptions {
  const { author, email, inject, widget } = options;
  if (!author !== !email) throw new CliError("--author and --email go together");
  if (widget && !inject) throw new CliError("--widget only applies with --inject");
  if (inject && !author) throw new CliError("--inject needs --author and --email");
  if (inject && storeName(options) === "file")
    throw new CliError("--inject needs an http store: a file has no endpoint");
  return {
    findings: toFindings(options),
    inject: inject && { ...requireHttpOptions(options), widget },
    storageState: options.storageState,
    timeout: options.timeout,
    headed: Boolean(options.headed),
  };
}

/** What tells where the pin landed: the rest was passed in, or is a screenshot too heavy to print. */
function summarize({ annotations, screenshotUrl, ...feedback }: FeedbackResponse) {
  const { id, projectName, url, viewport, type, status, message } = feedback;
  const elements = annotations.map(({ cssSelector, textSnippet, anchorKey }) => ({
    cssSelector,
    textSnippet,
    anchorKey: anchorKey ?? null,
  }));
  const hasScreenshot = Boolean(screenshotUrl);
  return { id, projectName, url, viewport, type, status, message, elements, hasScreenshot };
}

/** The element in the page's words: a generated selector alone doesn't tell whether it is the one meant. */
function describe({ cssSelector, textSnippet, anchorKey }: ReturnType<typeof summarize>["elements"][number]): string {
  const text = textSnippet ? ` "${excerpt(textSnippet)}"` : "";
  return `${cssSelector}${text}${anchorKey ? ` (anchor ${anchorKey})` : ""}`;
}

export function addAnnotateCommand(program: Command): void {
  program
    .command("annotate")
    .description("Pin new feedback to elements of pages, with the project's Playwright")
    .option("--page <url>", "The page to open")
    .option("--target <selector>", "CSS selector matching exactly one element")
    .option("--message <text>", 'The feedback, or "-" to read it from stdin')
    .option(
      "--from <file>",
      'Record many: a JSON array of { target, message, type?, page?, viewport?, region? }, or "-"',
    )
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
        const results = await annotate(toAnnotateOptions(options));
        for (const result of results) {
          if ("error" in result) {
            printError(options.from ? `${result.finding.annotation.target}: ${result.error}` : result.error);
          } else if (!isJson(options.format)) {
            const { id, url, viewport, elements } = summarize(result.feedback);
            print(`Recorded ${oneLine(`${id} on ${url} (${viewport}), at ${elements.map(describe).join(", ")}`)}`);
          }
        }
        if (!isJson(options.format)) return;
        const recorded = results.flatMap((result) => ("feedback" in result ? [summarize(result.feedback)] : []));
        if (options.from) print(toJson(recorded, options.format));
        else if (recorded[0]) print(toJson(recorded[0], options.format));
      }),
    )
    .addHelpText(
      "after",
      "\n  By default it goes through the page's own widget, which needs automation: true in its config." +
        '\n\n  Examples:\n    $ siteping annotate --page http://localhost:3000/checkout --target "button[type=submit]" \\' +
        '\n        --type bug --message "Stays disabled"' +
        "\n    $ siteping annotate --page http://localhost:3000 --from findings.json",
    );
}
