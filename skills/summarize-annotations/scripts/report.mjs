#!/usr/bin/env node
// Summarize a JSON file of Siteping feedback into a Markdown file. Reads the
// widget panel's export or the output of retrieve-annotations' feedback.mjs
// (--format json). Node 22+, no dependencies.

import { readFileSync, writeFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { parseArgs } from "node:util";

const HELP = `Summarize a JSON file of Siteping feedback into a Markdown file.

Usage: report.mjs <file.json> [options]     "-" reads the JSON from stdin

  --output <file.md>    Where to write (default: next to the JSON, with .md; required with "-")
  --force               Replace the output if it exists

The report counts the feedback, details what is still open or in progress page by page,
and lists what is closed. Author emails are left out.`;

// Most pressing first: the order of the counts and, within a page, of the feedback.
const TYPES = { bug: "Bug", change: "Change", question: "Question", other: "Other" };
const STATUSES = { open: "open", in_progress: "in progress", resolved: "resolved", wont_fix: "won't fix" };
const MAX_ERRORS = 3;
const EXCERPT_LENGTH = 120;

class UsageError extends Error {}

function parseOptions(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      output: { type: "string" },
      force: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) return values;
  const [input] = positionals;
  if (positionals.length !== 1) throw new UsageError("Pass one JSON file.");
  if (input === "-" && !values.output) throw new UsageError('Reading from "-" needs --output.');
  const output = values.output ?? `${input.slice(0, input.length - extname(input).length)}.md`;
  if (output === input) throw new UsageError("--output is the JSON file itself.");
  return { ...values, input, output };
}

function readFeedback(input) {
  let data;
  try {
    data = JSON.parse(readFileSync(input === "-" ? 0 : input, "utf8"));
  } catch (error) {
    throw new Error(`Could not read ${input}: ${error.message}`);
  }
  const feedbacks = Array.isArray(data) ? data : data?.feedbacks;
  const valid = (feedback) => typeof feedback?.id === "string" && typeof feedback.message === "string";
  if (!Array.isArray(feedbacks) || !feedbacks.every(valid)) {
    throw new Error(`${input} holds no feedback: expected a panel export, or the JSON output of feedback.mjs.`);
  }
  // feedback.mjs --limit prints fewer than it counts.
  return { feedbacks, total: Array.isArray(data) ? feedbacks.length : (data.total ?? feedbacks.length) };
}

// Visitors typed most of these values: escaped, none can add a heading, a link, an image or HTML.
// `#`, `+`, `-`, `=` and `1.` only mean something at the start of a line.
const text = (value) =>
  String(value ?? "")
    .replace(/[\\`*_[\]<>&~|]/g, "\\$&")
    .replace(/^[#+=-]/, "\\$&")
    .replace(/^(\d+)([.)])/, "$1\\$2");
const oneLine = (value) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();

/** An inline code span, fenced by more backticks than the value holds. */
function code(value) {
  const content = oneLine(value);
  if (!content) return "(none)";
  const fence = "`".repeat(Math.max(0, ...(content.match(/`+/g) ?? []).map((run) => run.length)) + 1);
  const pad = fence.length > 1 ? " " : "";
  return `${fence}${pad}${content}${pad}${fence}`;
}

const quote = (value, indent) =>
  value
    .trim()
    .split(/\r\n|\r|\n/)
    .map((line) => `${indent}> ${text(line.trim())}`.trimEnd())
    .join("\n");

function excerpt(value) {
  const line = oneLine(value);
  return text(line.length > EXCERPT_LENGTH ? `${line.slice(0, EXCERPT_LENGTH).trimEnd()}…` : line);
}

const day = (value) => (Number.isNaN(Date.parse(value)) ? "unknown date" : new Date(value).toISOString().slice(0, 10));
const isActive = ({ status }) => status !== "resolved" && status !== "wont_fix";
const count = (n) => `${n} ${n === 1 ? "feedback" : "feedbacks"}`;
const label = (labels, value) => (Object.hasOwn(labels, value) ? labels[value] : text(oneLine(value)));

function tally(feedbacks, key, labels) {
  return Object.entries(labels)
    .map(([value, name]) => [feedbacks.filter((feedback) => feedback[key] === value).length, name.toLowerCase()])
    .filter(([n]) => n > 0)
    .map(([n, name]) => `${n} ${name}`)
    .join(", ");
}

/** The client spoke last: a question nobody answered, or a thread that ends with their reply. */
function awaitsReply({ type, comments }) {
  const last = comments?.at(-1);
  return last ? last.authorRole !== "team" : type === "question";
}

function screenshot(url) {
  if (/^https?:\/\//.test(url) && URL.canParse(url)) return `[open](<${new URL(url).href}>)`;
  // Inline data stays in the JSON. feedback.mjs leaves the path of the file it saved, or a note.
  return url.startsWith("data:") ? "in the JSON file" : code(url);
}

function errorsOf({ diagnostics }) {
  const console = (diagnostics?.console ?? []).filter(({ level }) => level === "error").map(({ message }) => message);
  const network = (diagnostics?.network ?? []).map(
    ({ method, url, status }) => `${method} ${url} → ${status || "failed"}`,
  );
  return [...new Set([...console, ...network])];
}

function detail(feedback) {
  const { id, type, status, authorName, createdAt, message, viewport, annotations, screenshotUrl, comments } = feedback;
  const facts = [label(STATUSES, status), text(oneLine(authorName)), day(createdAt), code(viewport), code(id)];
  const waiting = awaitsReply(feedback) ? " · **awaiting a reply**" : "";
  const lines = [`- **${label(TYPES, type)}** · ${facts.join(" · ")}${waiting}`, "", quote(message, "  "), ""];

  for (const { cssSelector, textSnippet } of annotations ?? []) {
    lines.push(`  - Element: ${code(cssSelector)}${textSnippet ? `, “${excerpt(textSnippet)}”` : ""}`);
  }
  if (screenshotUrl) lines.push(`  - Screenshot: ${screenshot(screenshotUrl)}`);
  const errors = errorsOf(feedback);
  for (const error of errors.slice(0, MAX_ERRORS)) lines.push(`  - Error: ${code(error)}`);
  if (errors.length > MAX_ERRORS) lines.push(`  - ${errors.length - MAX_ERRORS} more errors in the JSON file`);
  for (const { authorName: author, authorRole, createdAt: date, body } of comments ?? []) {
    const role = authorRole === "team" ? "team" : "client";
    lines.push(`  - Reply from ${text(oneLine(author))} (${role}, ${day(date)}):`, "", quote(body, "    "), "");
  }
  return lines.join("\n").trimEnd();
}

function report({ feedbacks, total }, source) {
  const time = ({ createdAt }) => Date.parse(createdAt) || 0;
  const rank = ({ type }) => Object.keys(TYPES).indexOf(type) >>> 0; // An unknown type goes last.
  const newest = feedbacks.toSorted((a, b) => time(b) - time(a));
  const active = newest.filter(isActive);
  const closed = newest.filter((feedback) => !isActive(feedback));
  const waiting = active.filter(awaitsReply).length;
  const projects = [...new Set(feedbacks.map(({ projectName }) => oneLine(projectName)).filter(Boolean))];

  const blocks = [`# Feedback summary${projects.length ? `: ${text(projects.join(", "))}` : ""}`];
  const overview = [`- **Total**: ${count(feedbacks.length)} in ${code(source)}`];
  if (total > feedbacks.length) overview.push(`- **Partial**: ${total} matched, this file holds ${feedbacks.length}`);
  if (feedbacks.length > 0) {
    overview.push(`- **Status**: ${tally(feedbacks, "status", STATUSES)}`);
    overview.push(`- **Received**: ${day(newest.at(-1).createdAt)} to ${day(newest[0].createdAt)}`);
  }
  if (active.length > 0) overview.push(`- **Still to handle**: ${active.length} (${tally(active, "type", TYPES)})`);
  if (waiting > 0) overview.push(`- **Awaiting a reply**: ${waiting}`);
  blocks.push(overview.join("\n"));

  if (active.length > 0) {
    blocks.push("## To handle");
    const pages = Map.groupBy(active, ({ url }) => url);
    for (const [url, onPage] of [...pages].sort((a, b) => b[1].length - a[1].length)) {
      blocks.push(`### ${code(url)}: ${count(onPage.length)}`);
      blocks.push(...onPage.toSorted((a, b) => rank(a) - rank(b)).map(detail));
    }
  }
  if (closed.length > 0) {
    const lines = closed.map(({ id, status, url, message }) => {
      return `- ${label(STATUSES, status)} · ${code(url)} · ${excerpt(message)} · ${code(id)}`;
    });
    blocks.push("## Closed", lines.join("\n"));
  }
  return `${blocks.join("\n\n")}\n`;
}

function main() {
  const options = parseOptions(process.argv.slice(2));
  if (options.help) return HELP;
  const feedback = readFeedback(options.input);
  const source = options.input === "-" ? "stdin" : basename(options.input);
  try {
    writeFileSync(options.output, report(feedback, source), { flag: options.force ? "w" : "wx" });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw new Error(`${options.output} already exists: pass --force to replace it, or another --output.`);
  }
  return `Wrote ${options.output} (${count(feedback.feedbacks.length)}).`;
}

try {
  console.log(main());
} catch (error) {
  const usage = error instanceof UsageError || error.code?.startsWith("ERR_PARSE_ARGS");
  console.error(usage ? `${error.message}\n\n${HELP}` : error.message);
  process.exitCode = 1;
}
