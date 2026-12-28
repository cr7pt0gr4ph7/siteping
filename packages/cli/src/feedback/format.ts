import type { CommentResponse, FeedbackResponse, FeedbackStatus } from "@siteping/core";
import { toPrintable } from "../utils/printable.js";
import type { UrlCount } from "./filters.js";
import { codeSpan, escapeMarkdown, oneLine, quote } from "./markdown.js";
import { type Format, isJson, type JsonFormat } from "./options.js";

const EXCERPT_LENGTH = 100;

export const STATUS_LABELS: Record<FeedbackStatus, string> = {
  open: "open",
  in_progress: "in progress",
  resolved: "resolved",
  wont_fix: "won't fix",
};

/** JSON escapes C0 controls itself, but not the C1 ones some terminals obey. */
export const toJson = (value: unknown, format: JsonFormat): string =>
  JSON.stringify(value, null, format === "json:pretty" ? 2 : undefined).replace(
    /[\u007f-\u009f]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );

/** The start of a text, on one line. */
export function excerpt(message: string): string {
  const line = oneLine(message);
  return line.length > EXCERPT_LENGTH ? `${line.slice(0, EXCERPT_LENGTH).trimEnd()}…` : line;
}

export const day = (date: string): string => new Date(date).toISOString().slice(0, 10);
const minute = (date: string): string => `${new Date(date).toISOString().slice(0, 16).replace("T", " ")} UTC`;
const replies = (count: number): string => `${count} ${count === 1 ? "comment" : "comments"}`;

export function formatList(feedbacks: FeedbackResponse[], format: Format): string {
  if (isJson(format)) return toJson(feedbacks, format);
  if (feedbacks.length === 0) return "No feedback found.";
  const entries = feedbacks.map(({ id, type, status, createdAt, url, authorName, comments, message }) => {
    const count = comments?.length ? [replies(comments.length)] : [];
    const facts = [type, STATUS_LABELS[status], day(createdAt)];
    if (format === "markdown") {
      const author = escapeMarkdown(oneLine(authorName));
      return `- ${[codeSpan(id), ...facts, codeSpan(url), author, ...count].join(" · ")}  \n  ${escapeMarkdown(excerpt(message))}`;
    }
    return `${[id, ...facts, url, authorName, ...count].map(oneLine).join("  ")}\n    ${excerpt(message)}`;
  });
  return entries.join("\n");
}

/** The console errors and failed requests recorded with a feedback. */
export function errorsOf({ diagnostics }: FeedbackResponse): string[] {
  const console = (diagnostics?.console ?? []).filter(({ level }) => level === "error").map(({ message }) => message);
  const network = (diagnostics?.network ?? []).map(
    ({ method, url, status }) => `${method} ${url}: ${status || "failed"}`,
  );
  return [...console, ...network];
}

/** What `show` lists above the message. `code` marks values to copy rather than read. */
function factsOf(feedback: FeedbackResponse): { label: string; value: string; code?: boolean }[] {
  const { authorName, authorEmail, createdAt, updatedAt, resolvedAt, screenshotUrl } = feedback;
  const facts: ReturnType<typeof factsOf> = [
    { label: "Status", value: STATUS_LABELS[feedback.status] },
    { label: "Page", value: feedback.url, code: true },
    { label: "Author", value: authorEmail ? `${authorName} (${authorEmail})` : authorName },
    { label: "Created", value: minute(createdAt) },
  ];
  if (updatedAt !== createdAt) facts.push({ label: "Updated", value: minute(updatedAt) });
  if (resolvedAt) facts.push({ label: "Closed", value: minute(resolvedAt) });
  facts.push({ label: "Viewport", value: feedback.viewport, code: true });
  for (const { cssSelector, textSnippet, anchorKey } of feedback.annotations) {
    facts.push({ label: "Element", value: cssSelector, code: true });
    if (textSnippet) facts.push({ label: "Text", value: excerpt(textSnippet) });
    if (anchorKey) facts.push({ label: "Anchor", value: anchorKey, code: true });
  }
  if (screenshotUrl) {
    const inline = screenshotUrl.startsWith("data:");
    facts.push({
      label: "Screenshot",
      value: inline ? `inline, save it with: siteping screenshot ${feedback.id}` : screenshotUrl,
      code: !inline,
    });
  }
  for (const error of errorsOf(feedback)) facts.push({ label: "Error", value: error, code: true });
  return facts;
}

const indent = (text: string): string =>
  toPrintable(text)
    .trim()
    .replace(/^(?=.)/gm, "    ");

function commentText({ authorName, authorRole, createdAt, body }: CommentResponse, format: Format): string {
  const date = minute(createdAt);
  return format === "markdown"
    ? `**${escapeMarkdown(oneLine(authorName))}** (${authorRole}), ${date}:\n\n${quote(body)}`
    : `${oneLine(authorName)} (${authorRole}), ${date}:\n${indent(body)}`;
}

export function formatFeedback(feedback: FeedbackResponse, format: Format): string {
  if (isJson(format)) return toJson(feedback, format);
  const { id, type, message, comments = [] } = feedback;
  const kind = type[0]?.toUpperCase() + type.slice(1);
  const thread = comments.map((comment) => commentText(comment, format));
  if (format === "markdown") {
    const facts = factsOf(feedback).map(({ label, value, code }) => {
      return `- **${label}**: ${code ? codeSpan(value) : escapeMarkdown(oneLine(value))}`;
    });
    const blocks = [`# ${kind} ${codeSpan(id)}`, quote(message), facts.join("\n")];
    if (thread.length > 0) blocks.push("## Comments", ...thread);
    return blocks.join("\n\n");
  }
  const facts = factsOf(feedback).map(({ label, value }) => `${`${label}:`.padEnd(12)}${oneLine(value)}`);
  const blocks = [`${kind} ${oneLine(id)}`, indent(message), facts.join("\n")];
  if (thread.length > 0) blocks.push(`${replies(thread.length)}:`, ...thread);
  return blocks.join("\n\n");
}

export function formatThread(comments: CommentResponse[], format: Format): string {
  if (isJson(format)) return toJson(comments, format);
  if (comments.length === 0) return "No comments.";
  return comments.map((comment) => commentText(comment, format)).join("\n\n");
}

export function formatUrls(urls: UrlCount[], format: Format): string {
  if (isJson(format)) return toJson(urls, format);
  if (urls.length === 0) return "No feedback found.";
  if (format === "markdown") return urls.map(({ url, count }) => `- ${codeSpan(url)}: ${count}`).join("\n");
  const width = String(urls[0]?.count).length;
  return urls.map(({ url, count }) => `${String(count).padStart(width)}  ${oneLine(url)}`).join("\n");
}
