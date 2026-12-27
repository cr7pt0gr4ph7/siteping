#!/usr/bin/env node
// Read Siteping feedback from a project's endpoint, or from a JSON file
// exported from the widget's panel. Node 22+, no dependencies, read-only.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

const HELP = `Read Siteping feedback, newest first.

Source (one of):
  --endpoint <url>      The project's Siteping endpoint, e.g. http://localhost:3000/api/siteping
  --file <path>         A JSON file exported from the widget's panel

Filters:
  --project <name>      The projectName given to the widget (required with --endpoint)
  --status <list>       open, in_progress, resolved, wont_fix, comma-separated; or
                        "active" (open, in_progress), "closed" (resolved, wont_fix)
  --type <type>         question, change, bug or other
  --url <path>          The page, exactly as recorded (by default its path, e.g. /pricing)
  --search <text>       Text the message contains
  --id <id>             One feedback
  --limit <n>           Print at most n (the totals still count every match)

Output:
  --format text|json    text (default): totals, then a digest of each feedback
                        json: { total, feedbacks } with every recorded field
  --screenshots <dir>   Save the inline screenshots there and print their paths

SITEPING_API_KEY, when set, is sent to the endpoint as a bearer token.`;

const TYPES = ["question", "change", "bug", "other"];
const STATUSES = ["open", "in_progress", "resolved", "wont_fix"];
const STATUS_GROUPS = { active: ["open", "in_progress"], closed: ["resolved", "wont_fix"] };
const PAGE_LIMIT = 100;

class UsageError extends Error {}

function parseOptions(argv) {
  const text = { type: "string" };
  const { values } = parseArgs({
    args: argv,
    options: {
      endpoint: text,
      file: text,
      project: text,
      status: text,
      type: text,
      url: text,
      search: text,
      id: text,
      limit: text,
      format: { type: "string", default: "text" },
      screenshots: text,
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) return values;

  if (!values.endpoint === !values.file) throw new UsageError("Pass either --endpoint or --file.");
  if (values.endpoint && !values.project) throw new UsageError("--endpoint needs --project.");
  if (values.endpoint && !/^https?:\/\//.test(values.endpoint)) {
    throw new UsageError("--endpoint must be an absolute http(s) URL.");
  }
  if (values.type && !TYPES.includes(values.type)) throw new UsageError(`--type must be one of ${TYPES.join(", ")}.`);
  if (!["text", "json"].includes(values.format)) throw new UsageError("--format must be text or json.");
  if (values.limit !== undefined && !/^[1-9]\d*$/.test(values.limit)) {
    throw new UsageError("--limit must be a positive integer.");
  }
  const statuses = values.status && (STATUS_GROUPS[values.status] ?? values.status.split(","));
  if (statuses && !statuses.every((status) => STATUSES.includes(status))) {
    throw new UsageError(`--status takes ${STATUSES.join(", ")}, active or closed.`);
  }
  return { ...values, statuses, limit: values.limit === undefined ? Number.POSITIVE_INFINITY : Number(values.limit) };
}

async function fetchPage(options, page) {
  const url = new URL(options.endpoint);
  const query = {
    projectName: options.project,
    page,
    limit: PAGE_LIMIT,
    statuses: options.statuses?.join(","),
    type: options.type,
    url: options.url,
    search: options.search,
  };
  for (const [name, value] of Object.entries(query)) if (value !== undefined) url.searchParams.set(name, String(value));

  const key = process.env.SITEPING_API_KEY;
  let response;
  try {
    response = await fetch(url, {
      headers: key ? { Authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    throw new Error(`Could not reach ${options.endpoint}: ${error.cause?.message || error.message}`);
  }
  if (response.status === 401 || response.status === 403) {
    const hint = key ? "it refused SITEPING_API_KEY" : "set SITEPING_API_KEY to the key the server is configured with";
    throw new Error(`${options.endpoint} answered ${response.status}: ${hint}.`);
  }
  const body = await response.text();
  if (!response.ok) throw new Error(`${options.endpoint} answered ${response.status}: ${body.slice(0, 500)}`);
  let list;
  try {
    list = JSON.parse(body);
  } catch {
    // Not JSON: reported below, as any other unexpected body.
  }
  if (!Array.isArray(list?.feedbacks)) throw new Error(`${options.endpoint} is not a Siteping endpoint.`);
  return list;
}

async function readEndpoint(options) {
  // By id: a feedback that arrives meanwhile shifts the pages and repeats a record.
  const byId = new Map();
  for (let page = 1; ; page++) {
    const { feedbacks, total } = await fetchPage(options, page);
    for (const feedback of feedbacks) byId.set(feedback.id, feedback);
    if (feedbacks.length === 0 || page * PAGE_LIMIT >= total) return [...byId.values()];
  }
}

function readExport(path) {
  let feedbacks;
  try {
    feedbacks = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    throw new Error(`Could not read ${path}: ${error.message}`);
  }
  if (!Array.isArray(feedbacks) || !feedbacks.every((feedback) => typeof feedback?.id === "string")) {
    throw new Error(`${path} is not a feedback export: expected a JSON array of feedbacks.`);
  }
  return feedbacks;
}

/** The server's filters, for an export, plus `--id`, which the server has no filter for. */
function matches(feedback, { project, statuses, type, url, search, id }) {
  return (
    (!project || feedback.projectName === project) &&
    (!statuses || statuses.includes(feedback.status)) &&
    (!type || feedback.type === type) &&
    (!url || feedback.url === url) &&
    (!search || feedback.message.toLowerCase().includes(search.toLowerCase())) &&
    (!id || feedback.id === id)
  );
}

/**
 * Replace an inline screenshot, which can weigh a megabyte of base64, by its
 * size or by the file it is saved to. A hosted screenshot keeps its URL.
 */
function lightenScreenshot(feedback, directory) {
  const inline = /^data:image\/(jpeg|png|webp);base64,(.*)$/s.exec(feedback.screenshotUrl ?? "");
  if (!inline) return feedback;
  const image = Buffer.from(inline[2], "base64");
  if (!directory) {
    const size = `${Math.ceil(image.length / 1024)} KB`;
    return { ...feedback, screenshotUrl: `inline ${inline[1]}, ${size}: pass --screenshots <dir> to save it` };
  }
  mkdirSync(directory, { recursive: true });
  // The id comes from the source: keep it from naming another directory.
  const file = join(directory, `${feedback.id.replace(/[^A-Za-z0-9_-]/g, "_")}.${inline[1]}`);
  writeFileSync(file, image);
  return { ...feedback, screenshotUrl: file };
}

function tally(feedbacks, key) {
  const counts = new Map();
  for (const feedback of feedbacks) counts.set(feedback[key], (counts.get(feedback[key]) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([value, count]) => `${count} ${quote(value)}`);
}

// Visitors typed these values: quoted on one line, none can pass for the script's own output.
const quote = (value) => JSON.stringify(value ?? "");

function describe(feedback) {
  const lines = [
    `## ${quote(feedback.id)} ${quote(feedback.type)} ${quote(feedback.status)}`,
    `page: ${quote(feedback.url)}  created: ${quote(feedback.createdAt)}  by: ${quote(feedback.authorName)}  viewport: ${quote(feedback.viewport)}`,
    `message: ${quote(feedback.message)}`,
  ];
  for (const annotation of feedback.annotations ?? []) {
    lines.push(`element: ${quote(annotation.cssSelector)}  text: ${quote(annotation.textSnippet)}`);
  }
  if (feedback.screenshotUrl) lines.push(`screenshot: ${quote(feedback.screenshotUrl)}`);
  for (const entry of feedback.diagnostics?.console ?? []) {
    if (entry.level === "error") lines.push(`console error: ${quote(entry.message)}`);
  }
  for (const request of feedback.diagnostics?.network ?? []) {
    lines.push(`failed request: ${quote(`${request.method} ${request.url} ${request.status}`)}`);
  }
  for (const comment of feedback.comments ?? []) {
    lines.push(`reply (${quote(comment.authorRole)}, ${quote(comment.authorName)}): ${quote(comment.body)}`);
  }
  return lines.join("\n");
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) return HELP;

  const source = options.file ? readExport(options.file) : await readEndpoint(options);
  const matching = source.filter((feedback) => matches(feedback, options));
  const shown = matching.slice(0, options.limit).map((feedback) => lightenScreenshot(feedback, options.screenshots));

  if (options.format === "json") return JSON.stringify({ total: matching.length, feedbacks: shown }, null, 2);
  if (matching.length === 0) return "0 feedbacks match.";
  const totals = [
    `${matching.length} feedbacks match${shown.length < matching.length ? `, the first ${shown.length} shown` : ""}.`,
    `by status: ${tally(matching, "status").join(", ")}`,
    `by type: ${tally(matching, "type").join(", ")}`,
    `by page: ${tally(matching, "url").join(", ")}`,
  ];
  return [totals.join("\n"), ...shown.map(describe)].join("\n\n");
}

try {
  console.log(await main());
} catch (error) {
  const usage = error instanceof UsageError || error.code?.startsWith("ERR_PARSE_ARGS");
  console.error(usage ? `${error.message}\n\n${HELP}` : error.message);
  process.exitCode = 1;
}
