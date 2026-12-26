// @vitest-environment jsdom

import type { CustomScreenshotEngine, ScreenshotEngine } from "@siteping/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isolateFromHost } from "../../src/host-isolation.js";

const mocks = vi.hoisted(() => ({ render: vi.fn(), createRender: vi.fn() }));

vi.mock("@siteping/screenshot-html2canvas", () => ({
  createHtml2CanvasEngine: mocks.createRender,
}));

const { resolveScreenshotEngines, takeScreenshot } = await import("../../src/screenshot-engines.js");

const HTML2CANVAS = { engine: "html2canvas" } as const;
const RENDERED = { dataUrl: "data:image/jpeg;base64,DOM", region: { xPct: 0, yPct: 0, wPct: 1, hPct: 1 } };
const rect = new DOMRect(10, 20, 30, 40);
const context = { rect, ignoreElement: expect.any(Function), isWidgetElement: expect.any(Function) };

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  mocks.render.mockReset().mockResolvedValue(RENDERED);
  mocks.createRender.mockReset().mockReturnValue({ onScreenshot: mocks.render });
});
afterEach(() => warn.mockRestore());

describe("resolveScreenshotEngines", () => {
  it("is off without enableScreenshot, whatever the engines", () => {
    expect(resolveScreenshotEngines(undefined, undefined)).toEqual([]);
    expect(resolveScreenshotEngines(false, [HTML2CANVAS])).toEqual([]);
  });

  it("defaults to `html2canvas`, and takes an empty list at its word", () => {
    expect(resolveScreenshotEngines(true, undefined)).toEqual([HTML2CANVAS]);
    expect(resolveScreenshotEngines(true, [])).toEqual([]);
  });

  it("keeps the order and the options", () => {
    const custom = { onScreenshot: () => null };
    const tuned = { engine: "html2canvas", options: { maxWidth: 800 } } as const;
    expect(resolveScreenshotEngines(true, [custom, tuned])).toEqual([custom, tuned]);
  });

  it("takes a lone engine", () => {
    expect(resolveScreenshotEngines(true, HTML2CANVAS)).toEqual([HTML2CANVAS]);
    const custom = { onScreenshot: () => null };
    expect(resolveScreenshotEngines(true, custom)).toEqual([custom]);
  });

  it("skips invalid entries with a warning, a name alone included", () => {
    const engines = [
      "html2canvas",
      { engine: "toString" },
      { engine: "capture:tab" },
      null,
      {},
      { onScreenshot: "no" },
      HTML2CANVAS,
    ];
    expect(resolveScreenshotEngines(true, engines as unknown as ScreenshotEngine[])).toEqual([HTML2CANVAS]);
    expect(warn).toHaveBeenCalledTimes(6);
    expect(warn.mock.calls[0]?.[1]).toBe("html2canvas");
  });
});

describe("takeScreenshot", () => {
  const custom = { onScreenshot: () => ({ dataUrl: "data:image/png;base64,AAAA" }) };

  it("takes nothing without an engine", async () => {
    expect(await takeScreenshot(rect, [])).toBeNull();
    expect(mocks.render).not.toHaveBeenCalled();
  });

  it("stops at the first engine that works", async () => {
    expect(await takeScreenshot(rect, [HTML2CANVAS, custom])).toEqual(RENDERED);
    expect(mocks.render).toHaveBeenCalledExactlyOnceWith(context);
  });

  it("goes on when the rendering gives nothing", async () => {
    mocks.render.mockResolvedValue(null);
    expect(await takeScreenshot(rect, [HTML2CANVAS, custom])).toEqual({
      dataUrl: "data:image/png;base64,AAAA",
      region: null,
    });
  });

  it("hands the engine its options", async () => {
    await takeScreenshot(rect, [{ engine: "html2canvas", options: { maxWidth: 800 } }]);
    expect(mocks.createRender).toHaveBeenCalledExactlyOnceWith({ maxWidth: 800 });
  });

  it("resolves null, and never rejects, when every engine fails", async () => {
    mocks.render.mockRejectedValue(new Error("no canvas"));
    const fails = { onScreenshot: () => Promise.reject(new Error("no image")) };
    expect(await takeScreenshot(rect, [fails, HTML2CANVAS])).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
  });
});

describe("a custom engine", () => {
  const DATA_URL = "data:image/png;base64,AAAA";
  const run = (onScreenshot: CustomScreenshotEngine["onScreenshot"]) =>
    takeScreenshot(rect, [{ onScreenshot }, HTML2CANVAS]);

  it("is called within the click, as a method, with the annotated rect", async () => {
    const engine = { onScreenshot: vi.fn().mockResolvedValue({ dataUrl: DATA_URL, region: RENDERED.region }) };
    const taken = takeScreenshot(rect, [engine, HTML2CANVAS]);
    expect(engine.onScreenshot).toHaveBeenCalledExactlyOnceWith(context);
    expect(engine.onScreenshot.mock.contexts[0]).toBe(engine);
    expect(await taken).toEqual({ dataUrl: DATA_URL, region: RENDERED.region });
    expect(mocks.render).not.toHaveBeenCalled();
  });

  it("may answer synchronously and without a region", async () => {
    expect(await run(() => ({ dataUrl: DATA_URL }))).toEqual({ dataUrl: DATA_URL, region: null });
  });

  it("is told what to leave out", async () => {
    document.body.innerHTML = `<siteping-widget></siteping-widget><p>text</p>
      <div data-siteping-ignore="true"><b>secret</b></div><i data-siteping-ignore="false"></i>`;
    const overlay = document.createElement("div");
    isolateFromHost(overlay);
    document.body.append(overlay);
    const frame = document.createElement("iframe");
    document.body.append(frame);
    const inFrame = frame.contentDocument?.body as HTMLElement;
    inFrame.innerHTML = '<div data-siteping-ignore="true"><b>secret</b></div><p>text</p>';
    let ignore: (node: object) => boolean = () => false;
    let isWidget = ignore;
    await run(({ ignoreElement, isWidgetElement }) => {
      ignore = ignoreElement;
      isWidget = isWidgetElement;
      return null;
    });
    const find = (selector: string) => document.querySelector(selector) as Element;
    expect(["siteping-widget", "div", "b"].map((s) => ignore(find(s)))).toEqual([true, true, true]);
    expect(ignore(find("b").firstChild as Node)).toBe(true);
    expect(ignore(overlay)).toBe(true);
    expect(["body", "p", "i"].map((s) => ignore(find(s)))).toEqual([false, false, false]);
    expect(ignore(find("p").firstChild as Node)).toBe(false);
    expect(ignore(document)).toBe(false);
    // A same-origin frame has its own Node and Element.
    expect(ignore(inFrame.querySelector("b")?.firstChild as Node)).toBe(true);
    expect(ignore(inFrame.querySelector("p") as Element)).toBe(false);
    expect([overlay, find("div"), document].map(isWidget)).toEqual([true, false, false]);
    document.body.innerHTML = "";
  });

  it.each([[null], [undefined]])("goes on when it gives %s, without a warning", async (nothing) => {
    expect(await run(() => nothing)).toEqual(RENDERED);
    expect(warn).not.toHaveBeenCalled();
  });

  it("goes on when it throws or rejects", async () => {
    const throws = () => {
      throw new Error("sync");
    };
    expect(await run(throws)).toEqual(RENDERED);
    expect(await run(() => Promise.reject(new Error("async")))).toEqual(RENDERED);
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["another format", { dataUrl: "data:image/svg+xml;base64,AAAA" }],
    ["a web address", { dataUrl: "https://img.example/1.png" }],
    ["no string", { dataUrl: 1 }],
    ["an image over the server's cap", { dataUrl: DATA_URL.padEnd(1_500_001, "A") }],
  ])("goes on with a warning when it gives %s", async (_, result) => {
    expect(await run(() => result as never)).toEqual(RENDERED);
    expect(warn).toHaveBeenCalledOnce();
  });

  it("keeps the image but not an invalid region", async () => {
    for (const region of [{ xPct: 0, yPct: 0, wPct: 1.2, hPct: 1 }, { xPct: Number.NaN }]) {
      expect(await run(() => ({ dataUrl: DATA_URL, region: region as never }))).toEqual({
        dataUrl: DATA_URL,
        region: null,
      });
    }
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
