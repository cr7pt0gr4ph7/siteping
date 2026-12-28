// @vitest-environment jsdom

import type { FeedbackResponse } from "@siteping/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createT } from "../../src/i18n/index.js";
import { buildTagList, buildTags, type TagDraft, type TagOptions } from "../../src/panel-tags.js";

const t = createT("en");
const SEEDED = ["header", "bug"];

function mount({ tags = SEEDED, draft = { text: "" }, ...options }: Partial<TagOptions> & { tags?: string[] } = {}) {
  const save = vi.fn<TagOptions["save"]>(async (next) => next);
  const feedback = { id: "fb-1", tags } as unknown as FeedbackResponse;
  const root = buildTags(feedback, { t, canEdit: true, draft, save, ...options });
  if (root) document.body.replaceChildren(root);
  const input = () => root!.querySelector("input")!;
  return {
    root,
    save,
    draft,
    input,
    chips: () => [...root!.querySelectorAll(".sp-tag")].map((chip) => chip.textContent),
    alert: () => root!.querySelector('[role="alert"]')!.textContent,
    remove: (tag: string) => root!.querySelector<HTMLButtonElement>(`[aria-label="Remove tag ${tag}"]`)!.click(),
    type: (text: string, init: InputEventInit = {}) => {
      input().value = text;
      input().dispatchEvent(new InputEvent("input", init));
    },
    enter: () => input().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", cancelable: true })),
  };
}

afterEach(() => document.body.replaceChildren());

describe("buildTagList", () => {
  it("lists the tags as text", () => {
    const list = buildTagList(["a"], t);
    expect(list.textContent).toBe("#a");
    expect(list.getAttribute("aria-label")).toBe("Tags");
  });
});

describe("buildTags", () => {
  it("only lists the tags to a visitor who may not change them, and nothing without any", () => {
    const { root } = mount({ canEdit: false });
    expect(root?.textContent).toBe("#header#bug");
    expect(root?.querySelector("button, input")).toBeNull();
    expect(mount({ canEdit: false, tags: [] }).root).toBeNull();
  });

  it("adds a tag on Enter, with or without its #, and empties the field", async () => {
    const view = mount();
    view.type("#Mobile");
    view.enter();

    await vi.waitFor(() => expect(view.chips()).toEqual(["#header", "#bug", "#mobile"]));
    expect(view.save).toHaveBeenCalledExactlyOnceWith(["header", "bug", "mobile"]);
    expect(view.input().value).toBe("");
  });

  it("adds a tag with the Add button", async () => {
    const view = mount({ tags: [] });
    view.type("ui");
    view.root!.querySelector<HTMLButtonElement>(".sp-btn-primary")!.click();
    await vi.waitFor(() => expect(view.chips()).toEqual(["#ui"]));
  });

  it("adds a tag as soon as a separator closes it, several when pasted, but not mid-composition", async () => {
    const view = mount({ tags: [] });
    view.type("ui ", { isComposing: true });
    expect(view.save).not.toHaveBeenCalled();
    view.type("#ui, #layout header");
    await vi.waitFor(() => expect(view.chips()).toEqual(["#ui", "#layout", "#header"]));
    expect(view.save).toHaveBeenCalledOnce();
  });

  it("removes a tag and keeps the focus in the editor", async () => {
    const view = mount();
    view.remove("header");
    expect(document.activeElement).toBe(view.input());
    await vi.waitFor(() => expect(view.chips()).toEqual(["#bug"]));
    expect(view.save).toHaveBeenCalledExactlyOnceWith(["bug"]);
  });

  it("sends nothing for a tag already there", () => {
    const view = mount();
    view.type("#BUG");
    view.enter();
    expect(view.save).not.toHaveBeenCalled();
    expect(view.input().value).toBe("");
  });

  it("keeps what is not a tag in the field, says why, and adds the rest", async () => {
    const view = mount({ tags: [] });
    view.type("ok a.b");
    await vi.waitFor(() => expect(view.chips()).toEqual(["#ok"]));
    expect(view.input().value).toBe("a.b");
    expect(view.alert()).toBe("Letters, digits, - and _ only, 50 characters at most.");
  });

  it("refuses a 21st tag", () => {
    const view = mount({ tags: Array.from({ length: 20 }, (_, i) => `t${i}`) });
    view.type("more");
    view.enter();
    expect(view.save).not.toHaveBeenCalled();
    expect(view.alert()).toBe("20 tags at most.");
  });

  it("restores the tags and the text when saving fails", async () => {
    const view = mount({ save: vi.fn().mockRejectedValue(new Error("offline")) });
    view.type("ui");
    view.enter();
    await vi.waitFor(() => expect(view.alert()).toBe("Not saved. Try again."));
    expect(view.chips()).toEqual(["#header", "#bug"]);
    expect(view.input().value).toBe("ui");
  });

  it("holds a second edit while one is in flight, and settles the view drawn meanwhile", async () => {
    let settle: (tags: string[]) => void = () => {};
    const save = vi.fn(() => new Promise<string[]>((resolve) => (settle = resolve)));
    const draft: TagDraft = { text: "" };
    const first = mount({ draft, save });
    first.remove("header");
    first.remove("bug");
    expect(save).toHaveBeenCalledOnce();
    expect(first.input().readOnly).toBe(true);

    const second = mount({ draft, save });
    expect(second.input().readOnly).toBe(true);
    settle(["bug"]);

    await vi.waitFor(() => expect(second.chips()).toEqual(["#bug"]));
    expect(second.input().readOnly).toBe(false);
  });
});
