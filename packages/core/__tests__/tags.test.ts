import { describe, expect, it } from "vitest";
import {
  extractTags,
  MAX_TAGS_PER_FEEDBACK,
  normalizeTag,
  normalizeTags,
  stripTrailingTags,
  TAG_MAX_LENGTH,
} from "../src/tags.js";

/** What a message is recorded as, with its own tags. */
const record = (message: string) => {
  const tags = extractTags(message);
  return [stripTrailingTags(message, tags), tags];
};

describe("normalizeTag", () => {
  it.each([
    ["#Header", "header"],
    ["  mobile ", "mobile"],
    ["#Été_2026", "été_2026"],
    ["#e\u0301te\u0301", "été"],
    ["42", "42"],
    ["日本語", "日本語"],
  ])("reads %j as %j", (raw, tag) => expect(normalizeTag(raw)).toBe(tag));

  it.each(["", "#", "##a", "a b", "a.b", "--", "x".repeat(TAG_MAX_LENGTH + 1)])("refuses %j", (raw) =>
    expect(normalizeTag(raw)).toBeNull(),
  );
});

describe("normalizeTags", () => {
  it("drops invalid tags and duplicates, and keeps at most the maximum", () => {
    expect(normalizeTags(["#A", "a", "b c", "b"])).toEqual(["a", "b"]);
    expect(normalizeTags(Array.from({ length: 30 }, (_, i) => `t${i}`))).toHaveLength(MAX_TAGS_PER_FEEDBACK);
  });
});

describe("extractTags", () => {
  it.each<[string, string[]]>([
    ["The #header is broken #Bug #mobile", ["header", "bug", "mobile"]],
    ["#a,#b;(#c) “#d”", ["a", "b", "c", "d"]],
    ["ends with #bug. And #ui!", ["bug", "ui"]],
    ["#bug #BUG", ["bug"]],
    ["ヘッダー #バグ、#緊急", ["バグ", "緊急"]],
  ])("finds the tags of %j", (text, tags) => expect(extractTags(text)).toEqual(tags));

  it.each([
    "https://example.com/#anchor and page#section",
    "the selector #main.active or #nav:hover",
    "make it #fff, #ff6600 or #FF660080",
    "see ticket #123",
    "C# and # alone",
    "#one/two",
  ])("finds none in %j", (text) => expect(extractTags(text)).toEqual([]));
});

describe("stripTrailingTags", () => {
  it.each<[string, string, string[]]>([
    ["Button is off #bug #ui", "Button is off", ["bug", "ui"]],
    ["The #header is off\n\n#Bug, #ui ", "The #header is off", ["header", "bug", "ui"]],
    ["Off, #bug", "Off", ["bug"]],
    ["The #header is off", "The #header is off", ["header"]],
    ["Fix the #header.", "Fix the #header.", ["header"]],
    ["Use #bug #fff", "Use #bug #fff", ["bug"]],
    ["  no tags  ", "  no tags  ", []],
  ])("records %j as %j", (message, text, tags) => expect(record(message)).toEqual([text, tags]));

  it("keeps a message made only of tags", () => {
    expect(record("#bug #ui")).toEqual(["#bug #ui", ["bug", "ui"]]);
  });

  it("keeps a trailing tag that is not recorded", () => {
    expect(stripTrailingTags("Off #bug #ui", ["ui"])).toBe("Off #bug");
    expect(stripTrailingTags("Off #bug", [])).toBe("Off #bug");
  });

  it("stays linear on hostile text", () => {
    const start = performance.now();
    for (const text of ["#a ".repeat(1667), " ,".repeat(2500), "#".repeat(5000), `#${"a".repeat(4999)}`]) record(text);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
