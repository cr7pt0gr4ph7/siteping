/**
 * Custom tags — the `#hashtags` a feedback carries.
 *
 * A tag is stored without its `#`, lowercased, so `#Header` and `#header` are
 * one tag. It is written in the message itself (`extractTags`) or added later
 * from the panel; the tags that close a message are then dropped from the
 * recorded text (`stripTrailingTags`), while those inside a sentence stay.
 */

/** Most tags one feedback holds. */
export const MAX_TAGS_PER_FEEDBACK = 20;

/** Longest tag, in characters, without its `#`. */
export const TAG_MAX_LENGTH = 50;

const TAG_PATTERN = /^[\p{L}\p{M}\p{N}_-]+$/u;

/**
 * A `#tag` in running text: at the start or after a space or an opening
 * punctuation mark, and not running on into more text — `page#anchor`,
 * `/#/route` and `#main.active` hold no tag. The escapes are typographic
 * quotes and CJK punctuation: the bundles are kept ASCII.
 */
const TEXT_TAG_PATTERN =
  /(?<![^\s([{"'\u00ab\u201c\u2018,;\u3001\uff0c])#([\p{L}\p{M}\p{N}_-]+)(?![./:=@#&?]*[\p{L}\p{M}\p{N}_-])/gu;

/** `#fff`, `#ff6600`: in a visitor's text, a colour rather than a tag. */
const HEX_COLOR_PATTERN = /^(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;

/** What separates the tags closing a message. */
const TAG_SEPARATOR_PATTERN = /([\s,;\u3001\uff0c]+)/;

/**
 * `raw` as a stored tag — without its leading `#`, lowercased — or `null`
 * when it is not one: empty, longer than {@link TAG_MAX_LENGTH}, or holding
 * anything but letters, digits, `-` and `_`.
 */
export function normalizeTag(raw: string): string | null {
  const tag = raw.trim().replace(/^#/, "").normalize("NFC").toLowerCase();
  return tag.length <= TAG_MAX_LENGTH && TAG_PATTERN.test(tag) && /[\p{L}\p{N}]/u.test(tag) ? tag : null;
}

/** The valid tags of `raw`, normalized, each once, in order — at most {@link MAX_TAGS_PER_FEEDBACK}. */
export function normalizeTags(raw: readonly string[]): string[] {
  const tags = new Set<string>();
  for (const item of raw) {
    const tag = normalizeTag(item);
    if (tag !== null) tags.add(tag);
    if (tags.size === MAX_TAGS_PER_FEEDBACK) break;
  }
  return [...tags];
}

/** Whether `name` (what follows the `#`) reads as a tag in running text, not as a number (`#123`) or a colour (`#fff`). */
function isTextTag(name: string): boolean {
  return /\p{L}/u.test(name) && !HEX_COLOR_PATTERN.test(name);
}

/** The `#tags` written in `text`, wherever they are, normalized. */
export function extractTags(text: string): string[] {
  return normalizeTags([...text.matchAll(TEXT_TAG_PATTERN)].map((match) => match[1] ?? "").filter(isTextTag));
}

/**
 * `text` without the run of `#tags` closing it, for a feedback recorded with
 * `tags`: they are kept there, so nothing is lost. A tag inside the text
 * stays, and so does one missing from `tags`. A text made only of tags comes
 * back unchanged: a feedback needs a message.
 */
export function stripTrailingTags(text: string, tags: readonly string[]): string {
  // Even indexes hold the words, odd ones the separators between them.
  const parts = text.split(TAG_SEPARATOR_PATTERN);
  let end = parts.length;
  let stripped = false;
  for (; end > 0; end--) {
    const part = parts[end - 1] ?? "";
    if (part === "" || end % 2 === 0) continue;
    const tag = part.startsWith("#") && isTextTag(part.slice(1)) ? normalizeTag(part) : null;
    if (tag === null || !tags.includes(tag)) break;
    stripped = true;
  }
  return stripped && end > 0 ? parts.slice(0, end).join("") : text;
}
