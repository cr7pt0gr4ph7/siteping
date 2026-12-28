import type { FeedbackResponse, FeedbackStatus, FeedbackType } from "@siteping/core";
import { awaitsReply, countUrls, isClosed } from "./filters.js";
import { day, errorsOf, excerpt, STATUS_LABELS } from "./format.js";
import { codeSpan, escapeMarkdown, oneLine, quote } from "./markdown.js";
import { CliError } from "./source.js";

// Most pressing first: the order of the counts and, within a page, of the feedback.
const TYPES: FeedbackType[] = ["bug", "change", "question", "other"];
const STATUSES = Object.keys(STATUS_LABELS) as FeedbackStatus[];
const MAX_ERRORS = 3;

const count = (n: number): string => `${n} ${n === 1 ? "feedback" : "feedbacks"}`;
const indent = (text: string, by: string): string => text.replace(/^(?=.)/gm, by);

/** `2 open, 1 in progress`: the values in use, in the order of `values`. */
function tally<T extends string>(found: readonly T[], values: readonly T[], label: (value: T) => string): string {
  return values
    .map((value) => ({ value, n: found.filter((other) => other === value).length }))
    .filter(({ n }) => n > 0)
    .map(({ value, n }) => `${n} ${label(value)}`)
    .join(", ");
}

function screenshotOf({ id, screenshotUrl }: FeedbackResponse): string | null {
  if (!screenshotUrl) return null;
  if (screenshotUrl.startsWith("data:")) return codeSpan(`siteping screenshot ${id}`);
  return codeSpan(screenshotUrl);
}

function detail(feedback: FeedbackResponse): string {
  const { id, type, status, authorName, createdAt, message, viewport, annotations, comments = [] } = feedback;
  const facts = [STATUS_LABELS[status], escapeMarkdown(oneLine(authorName)), day(createdAt)];
  const waiting = awaitsReply(feedback) ? " · **awaiting a reply**" : "";
  const kind = type[0]?.toUpperCase() + type.slice(1);
  const lines = [
    `- **${kind}** · ${[...facts, codeSpan(viewport), codeSpan(id)].join(" · ")}${waiting}`,
    "",
    indent(quote(message), "  "),
    "",
  ];
  for (const { cssSelector, textSnippet, anchorKey } of annotations) {
    const text = textSnippet ? `, “${escapeMarkdown(excerpt(textSnippet))}”` : "";
    lines.push(`  - Element: ${codeSpan(cssSelector)}${text}${anchorKey ? `, anchor ${codeSpan(anchorKey)}` : ""}`);
  }
  const screenshot = screenshotOf(feedback);
  if (screenshot) lines.push(`  - Screenshot: ${screenshot}`);
  const errors = [...new Set(errorsOf(feedback))];
  for (const error of errors.slice(0, MAX_ERRORS)) lines.push(`  - Error: ${codeSpan(error)}`);
  if (errors.length > MAX_ERRORS) lines.push(`  - ${errors.length - MAX_ERRORS} more errors`);
  for (const { authorName: author, authorRole, createdAt: date, body } of comments) {
    const from = `${escapeMarkdown(oneLine(author))} (${authorRole}, ${day(date)})`;
    lines.push(`  - Reply from ${from}:`, "", indent(quote(body), "    "), "");
  }
  return lines.join("\n").trimEnd();
}

/** In full, page by page. */
function byPage(feedbacks: FeedbackResponse[]): string[] {
  return countUrls(feedbacks).flatMap(({ url, count: onPage }) => {
    const page = feedbacks.filter((feedback) => feedback.url === url);
    page.sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type));
    return [`### ${codeSpan(url)}: ${count(onPage)}`, ...page.map(detail)];
  });
}

/** Those of `feedbacks` with one of `ids`, none of which may be missing. */
export function pick(feedbacks: FeedbackResponse[], ids: readonly string[]): FeedbackResponse[] {
  const missing = ids.filter((id) => !feedbacks.some((feedback) => feedback.id === id));
  if (missing.length > 0) throw new CliError(`Not found, or left out by the filters: ${missing.join(", ")}`);
  return feedbacks.filter(({ id }) => ids.includes(id));
}

/**
 * A Markdown document on `feedbacks`, newest first: the counts, what is still
 * open in full, page by page, and what is closed in a line each, or also in
 * full when `closedInFull`. Emails stay out.
 */
export function formatReport(feedbacks: FeedbackResponse[], label: string, closedInFull = false): string {
  const active = feedbacks.filter((feedback) => !isClosed(feedback));
  const closed = feedbacks.filter(isClosed);
  const waiting = active.filter(awaitsReply).length;

  const overview = [`- **Total**: ${count(feedbacks.length)} in ${codeSpan(label)}`];
  const [newest, oldest] = [feedbacks[0], feedbacks.at(-1)];
  if (newest && oldest) {
    const statuses = feedbacks.map(({ status }) => status);
    overview.push(`- **Status**: ${tally(statuses, STATUSES, (status) => STATUS_LABELS[status])}`);
    overview.push(`- **Received**: ${day(oldest.createdAt)} to ${day(newest.createdAt)}`);
  }
  if (active.length > 0) {
    const types = active.map(({ type }) => type);
    overview.push(`- **Still to handle**: ${active.length} (${tally(types, TYPES, String)})`);
  }
  if (waiting > 0) overview.push(`- **Awaiting a reply**: ${waiting}`);

  const blocks = ["# Feedback report", overview.join("\n")];
  if (active.length > 0) blocks.push("## To handle", ...byPage(active));
  if (closed.length > 0 && closedInFull) blocks.push("## Closed", ...byPage(closed));
  else if (closed.length > 0) {
    const lines = closed.map(({ id, status, url, message }) => {
      return `- ${STATUS_LABELS[status]} · ${codeSpan(url)} · ${escapeMarkdown(excerpt(message))} · ${codeSpan(id)}`;
    });
    blocks.push("## Closed", lines.join("\n"));
  }
  return blocks.join("\n\n");
}
