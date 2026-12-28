/**
 * Custom tags of a feedback: chips on its card, and an editor in the detail
 * view when the visitor may change them. Imported by the panel only, so it
 * ships in the lazily loaded panel chunk.
 */

import { type FeedbackResponse, MAX_TAGS_PER_FEEDBACK, normalizeTag, TAG_MAX_LENGTH } from "@siteping/core";
import { el, parseSvg, setText } from "./dom-utils.js";
import { type TFunction, tWithParams } from "./i18n/index.js";
import { ICON_CLOSE } from "./icons.js";

/** What ends a tag in the field: a tag holds none of these. Escaped (CJK commas): the bundle is kept ASCII. */
const SEPARATORS = /[\s,;\u3001\uff0c]+/;

/**
 * A feedback's tag editor, kept by the panel across renders: a list reload or
 * a panel action's `refresh()` draws the detail view again, and the text in
 * the field and a save in flight must outlive that.
 */
export interface TagDraft {
  text: string;
  saving?: boolean | undefined;
  /** The render on screen, which a save that settles goes to, whichever render sent it. */
  view?: TagView | undefined;
}

interface TagView {
  /** Draw `tags` with the draft's text and saving state, and `failed` as the error. */
  draw(tags: readonly string[], failed: string): void;
}

export interface TagOptions {
  t: TFunction;
  /** Whether the visitor may change the tags; they are only listed otherwise. */
  canEdit: boolean;
  draft: TagDraft;
  /** Replace the tags; resolves with those stored, rejects when it failed. */
  save: (tags: string[]) => Promise<string[]>;
}

function tagItem(tag: string): HTMLElement {
  const item = el("li", { class: "sp-tag" });
  const label = el("span", { class: "sp-tag-label" });
  setText(label, `#${tag}`);
  item.appendChild(label);
  return item;
}

function emptyTagList(t: TFunction): HTMLElement {
  // `role` too: WebKit drops the list semantics of an unstyled list.
  return el("ul", { class: "sp-tags", role: "list", "aria-label": t("tags.title") });
}

/** The tags as read-only chips. */
export function buildTagList(tags: readonly string[], t: TFunction): HTMLElement {
  const list = emptyTagList(t);
  list.append(...tags.map(tagItem));
  return list;
}

/** The tags of the detail view; `null` when there is none to read and no way to add one. */
export function buildTags(feedback: FeedbackResponse, { t, canEdit, draft, save }: TagOptions): HTMLElement | null {
  let tags: readonly string[] = feedback.tags ?? [];
  if (!canEdit) return tags.length > 0 ? buildTagList(tags, t) : null;

  const root = el("div");
  const list = emptyTagList(t);
  const input = document.createElement("input");
  input.type = "text";
  input.className = "sp-input sp-tag-input";
  input.placeholder = t("tags.placeholder");
  input.setAttribute("aria-label", input.placeholder);
  input.autocomplete = "off";
  input.autocapitalize = "none";
  input.spellcheck = false;
  input.enterKeyHint = "done";
  const add = document.createElement("button");
  add.type = "button";
  add.className = "sp-btn-primary";
  setText(add, t("tags.add"));
  const row = el("div", { class: "sp-tag-row" });
  row.append(input, add);
  // Filled on failure: an alert is announced when its text changes.
  const error = el("div", { class: "sp-thread-error", role: "alert" });
  root.append(list, row, error);

  const draw = (next: readonly string[], failed: string): void => {
    tags = next;
    const saving = draft.saving === true;
    list.replaceChildren(
      ...tags.map((tag) => {
        const item = tagItem(tag);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "sp-tag-remove";
        remove.setAttribute("aria-label", tWithParams(t, "tags.remove", { tag }));
        remove.setAttribute("aria-disabled", String(saving));
        remove.appendChild(parseSvg(ICON_CLOSE));
        remove.addEventListener("click", () => {
          if (draft.saving) return;
          // The button goes away with its tag: keep the keyboard focus here.
          input.focus({ preventScroll: true });
          void replace(tags.filter((other) => other !== tag));
        });
        item.appendChild(remove);
        return item;
      }),
    );
    // Read-only rather than disabled, which would drop the keyboard focus.
    input.readOnly = saving;
    add.setAttribute("aria-busy", String(saving));
    add.setAttribute("aria-disabled", String(saving));
    if (input.value !== draft.text) input.value = draft.text;
    setText(error, failed);
  };

  /** Save `next`. `rest` is what stays in the field once it is stored. */
  const replace = async (next: string[], rest = draft.text, note = ""): Promise<void> => {
    const before = tags;
    draft.saving = true;
    draw(tags, "");
    let stored = before;
    let failed = note;
    try {
      stored = await save(next);
      draft.text = rest;
    } catch {
      // The text stays in the field for another try.
      failed = t("tags.error");
    }
    draft.saving = false;
    // The view may have been drawn again meanwhile: settle the one on screen.
    (draft.view ?? view).draw(stored, failed);
  };

  /** Add the tags typed in the field; what is not a tag stays there, with the reason. */
  const commit = (): void => {
    if (draft.saving) return;
    draft.text = input.value;
    const next = [...tags];
    const refused: string[] = [];
    let note = "";
    for (const word of draft.text.split(SEPARATORS)) {
      if (!word) continue;
      const tag = normalizeTag(word);
      if (tag !== null && next.includes(tag)) continue;
      if (tag !== null && next.length < MAX_TAGS_PER_FEEDBACK) {
        next.push(tag);
        continue;
      }
      refused.push(word);
      note =
        tag === null
          ? tWithParams(t, "tags.invalid", { max: TAG_MAX_LENGTH })
          : tWithParams(t, "tags.full", { max: MAX_TAGS_PER_FEEDBACK });
    }
    const rest = refused.join(" ");
    if (next.length > tags.length) {
      void replace(next, rest, note);
      return;
    }
    draft.text = rest;
    draw(tags, note);
  };

  input.addEventListener("input", (event) => {
    draft.text = input.value;
    // A separator closes the tag. Read from the text, not from the key: on-screen
    // keyboards send none. A composition's own spaces are left alone.
    if (!(event as InputEvent).isComposing && SEPARATORS.test(input.value)) commit();
  });
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    commit();
  });
  add.addEventListener("click", () => {
    commit();
    input.focus({ preventScroll: true });
  });

  const view: TagView = { draw };
  draft.view = view;
  draw(tags, "");
  return root;
}
