import { toPrintable } from "../utils/printable.js";

// Visitors typed most of what goes through here: escaped, it can't add a
// heading, a link, an image or HTML of its own.

export const oneLine = (text: string): string => toPrintable(text).replace(/\s+/g, " ").trim();

/** One line of literal text. `#`, `+`, `-`, `=` and `1.` only mean something at its start. */
export const escapeMarkdown = (text: string): string =>
  text
    .replace(/[\\`*_[\]<>&~|]/g, "\\$&")
    .replace(/^[#+=-]/, "\\$&")
    .replace(/^(\d+)([.)])/, "$1\\$2");

/** A code span, fenced by more backticks than the text holds. */
export function codeSpan(text: string): string {
  const content = oneLine(text);
  if (!content) return "(none)";
  const longest = Math.max(0, ...(content.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  const pad = longest > 0 ? " " : "";
  return `${fence}${pad}${content}${pad}${fence}`;
}

export const quote = (text: string): string =>
  toPrintable(text)
    .trim()
    .split("\n")
    .map((line) => `> ${escapeMarkdown(line.trim())}`.trimEnd())
    .join("\n");
