// @vitest-environment jsdom

import { MemoryStore } from "@siteping/adapter-memory";
import type { SitepingAnnotateOptions, SitepingAutomation, SitepingConfig } from "@siteping/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeDOMRect, mockMatchMedia } from "../helpers.js";

mockMatchMedia(false);

// ---------------------------------------------------------------------------
// `annotate()` and `automation` through the real launcher, anchor generation
// and StoreClient over a MemoryStore. Only the annotator is stubbed, to hold
// the bus a popup submission goes through.
// ---------------------------------------------------------------------------

const popup = vi.hoisted(() => ({ bus: null as { emit: (event: string, data?: unknown) => void } | null }));

vi.mock(new URL("../../src/annotator.js", import.meta.url).pathname, () => ({
  Annotator: vi.fn(function (this: unknown, ...args: unknown[]) {
    popup.bus = args.find((arg): arg is NonNullable<typeof popup.bus> => {
      return typeof arg === "object" && arg !== null && "emit" in arg;
    }) as typeof popup.bus;
    return { destroy: vi.fn(), refreshLabels: vi.fn() };
  }),
}));

const capture = vi.hoisted(() => vi.fn());
vi.mock(new URL("../../src/screenshot.js", import.meta.url).pathname, () => ({
  captureAnnotatedScreenshot: capture,
}));

// jsdom does not implement CSS.escape.
if (typeof globalThis.CSS === "undefined") {
  (globalThis as Record<string, unknown>).CSS = { escape: (s: string) => s };
} else if (!CSS.escape) {
  CSS.escape = (s: string) => s;
}

import { launch } from "../../src/launcher.js";

const alice = { name: "Alice", email: "alice@example.com" };
const exposed = () => Reflect.get(window, "__siteping") as SitepingAutomation | undefined;

describe("annotate()", () => {
  let store: MemoryStore;
  let instance: ReturnType<typeof launch>;

  const start = (options: Partial<SitepingConfig> = {}) => {
    instance = launch({ store, projectName: "demo", forceShow: true, identity: alice, ...options } as SitepingConfig);
    return instance;
  };
  const stored = async () => (await store.getFeedbacks({ projectName: "demo" })).feedbacks;

  beforeEach(() => {
    localStorage.clear();
    capture.mockReset();
    store = new MemoryStore();
    document.body.innerHTML = `
      <main>
        <button id="buy">Buy now</button>
        <p class="twin">One</p>
        <p class="twin">Two</p>
        <p id="hidden">Hidden</p>
        <p id="masked" data-siteping-ignore="true">Secret</p>
      </main>`;
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return this.id === "hidden" ? makeDOMRect(0, 0, 0, 0) : makeDOMRect(100, 200, 400, 50);
    });
  });

  afterEach(() => {
    instance?.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("records a feedback pinned to the whole element, and announces it", async () => {
    const sent = vi.fn();
    start().on("feedback:sent", sent);

    const feedback = await instance.annotate({ target: "#buy", message: "  Too small  ", type: "bug" });

    expect(await stored()).toHaveLength(1);
    expect(feedback).toMatchObject({
      type: "bug",
      message: "Too small",
      status: "open",
      authorName: "Alice",
      url: window.location.pathname,
      screenshotUrl: null,
    });
    expect(feedback.annotations).toHaveLength(1);
    expect(feedback.annotations[0]).toMatchObject({ elementTag: "BUTTON", xPct: 0, yPct: 0, wPct: 1, hPct: 1 });
    expect(sent).toHaveBeenCalledWith(feedback);
    expect(capture).not.toHaveBeenCalled();
  });

  it("takes an element, a region of it and another author", async () => {
    const target = document.querySelectorAll(".twin")[1]!;
    const region = { xPct: 0.5, yPct: 0, wPct: 0.5, hPct: 1 };
    const bob = { name: "Bob", email: "bob@example.com" };
    const feedback = await start().annotate({ target, message: "Here", region, identity: bob });

    expect(feedback).toMatchObject({ type: "other", authorName: "Bob" });
    expect(feedback.annotations[0]).toMatchObject({ elementTag: "P", ...region });
  });

  it("captures the outlined region when asked to", async () => {
    capture.mockResolvedValue({ dataUrl: "data:image/jpeg;base64,AA==", region: null });
    const region = { xPct: 0.5, yPct: 0, wPct: 0.5, hPct: 1 };
    const feedback = await start().annotate({ target: "#buy", message: "Look", region, screenshot: true });

    expect(capture.mock.calls[0]?.[0]).toMatchObject({ x: 300, y: 200, width: 200, height: 50 });
    expect(feedback.screenshotUrl).toBe("data:image/jpeg;base64,AA==");
  });

  it.each<[string, SitepingAnnotateOptions, RegExp]>([
    ["an ambiguous selector", { target: ".twin", message: "x" }, /matches 2 elements/],
    ["a selector that matches nothing", { target: "#gone", message: "x" }, /matches 0 elements/],
    ["an invalid selector", { target: "p[", message: "x" }, /not a valid CSS selector/],
    ["a target without a box", { target: "#hidden", message: "x" }, /not rendered/],
    ["a masked target", { target: "#masked", message: "x" }, /data-siteping-ignore/],
    ["an empty message", { target: "#buy", message: "  " }, /non-empty/],
    ["an unknown type", { target: "#buy", message: "x", type: "idea" as "bug" }, /type must be one of/],
    [
      "a region in percent instead of fractions",
      { target: "#buy", message: "x", region: { xPct: 0, yPct: 0, wPct: 50, hPct: 50 } },
      /between 0 and 1/,
    ],
    ["an author without an email", { target: "#buy", message: "x", identity: { name: "A", email: "" } }, /valid email/],
  ])("rejects %s, recording nothing", async (_name, options, reason) => {
    start();
    await expect(instance.annotate(options)).rejects.toMatchObject({
      code: "VALIDATION",
      message: expect.stringMatching(reason),
    });
    expect(await stored()).toEqual([]);
  });

  it("rejects without an author rather than open the identity modal", async () => {
    start({ identity: undefined });
    await expect(instance.annotate({ target: "#buy", message: "x" })).rejects.toThrow(/no author/);
  });

  it("falls back to the identity saved in this browser", async () => {
    localStorage.setItem("siteping_identity", JSON.stringify({ name: "Carol", email: "carol@example.com" }));
    start({ identity: undefined });
    expect((await instance.annotate({ target: "#buy", message: "x" })).authorName).toBe("Carol");
  });

  it("rejects with the store's own error, reported to the host too", async () => {
    const failure = new Error("disk full");
    const onError = vi.fn();
    vi.spyOn(store, "createFeedback").mockRejectedValue(failure);
    start({ onError });

    await expect(instance.annotate({ target: "#buy", message: "x" })).rejects.toBe(failure);
    expect(onError).toHaveBeenCalledWith(failure);
  });

  it("records overlapping calls one after the other", async () => {
    start();
    await Promise.all(["a", "b", "c"].map((message) => instance.annotate({ target: "#buy", message })));
    expect((await stored()).map((f) => f.message).sort()).toEqual(["a", "b", "c"]);
  });

  it("cancels a popup submission sent meanwhile, whose form stays open", async () => {
    start();
    const create = store.createFeedback.bind(store);
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const spy = vi.spyOn(store, "createFeedback").mockImplementation(async (input) => {
      await held;
      return create(input);
    });
    const pending = instance.annotate({ target: "#buy", message: "scripted" });
    await vi.waitFor(() => expect(spy).toHaveBeenCalledOnce());

    const emit = vi.spyOn(popup.bus!, "emit");
    popup.bus!.emit("annotation:complete", {});
    expect(emit).toHaveBeenCalledWith("submission:cancelled");

    release();
    await pending;
    expect(await stored()).toHaveLength(1);
  });

  it("rejects on a destroyed handle and on a skipped widget", async () => {
    start().destroy();
    await expect(instance.annotate({ target: "#buy", message: "x" })).rejects.toThrow(/not running/);

    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(console, "info").mockImplementation(() => {});
    start({ forceShow: false, automation: true });
    vi.unstubAllEnvs();
    await expect(instance.annotate({ target: "#buy", message: "x" })).rejects.toThrow(/not running/);
    expect(exposed()).toBeUndefined();
  });

  describe("automation", () => {
    it("exposes nothing by default", () => {
      start();
      expect(exposed()).toBeUndefined();
    });

    it("exposes the page-script API until the widget is destroyed", async () => {
      start({ automation: true });
      expect(Object.keys(exposed() ?? {}).sort()).toEqual(["annotate", "focusFeedback", "refresh"]);
      await exposed()!.annotate({ target: "#buy", message: "from a script" });
      expect(await stored()).toHaveLength(1);

      instance.destroy();
      expect(exposed()).toBeUndefined();
    });

    it("leaves alone a global the page replaced", () => {
      start({ automation: true });
      const own = {};
      Reflect.set(window, "__siteping", own);
      instance.destroy();
      expect(exposed()).toBe(own);
      Reflect.deleteProperty(window, "__siteping");
    });
  });
});
