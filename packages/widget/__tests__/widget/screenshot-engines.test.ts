// @vitest-environment jsdom

import type { BuiltInScreenshotEngine } from "@siteping/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ render: vi.fn() }));

vi.mock(new URL("../../src/screenshot.js", import.meta.url).pathname, () => ({
  captureAnnotatedScreenshot: mocks.render,
}));

const { resolveScreenshotEngines, takeScreenshot } = await import("../../src/screenshot-engines.js");

const HTML2CANVAS = { engine: "html2canvas" } as const;
const RENDERED = { dataUrl: "data:image/jpeg;base64,DOM", region: { xPct: 0, yPct: 0, wPct: 1, hPct: 1 } };
const rect = new DOMRect(10, 20, 30, 40);

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  mocks.render.mockReset().mockResolvedValue(RENDERED);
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
    const tuned = { engine: "html2canvas", options: { maxWidth: 800 } } as const;
    expect(resolveScreenshotEngines(true, [HTML2CANVAS, tuned])).toEqual([HTML2CANVAS, tuned]);
  });

  it("takes a lone engine", () => {
    expect(resolveScreenshotEngines(true, HTML2CANVAS)).toEqual([HTML2CANVAS]);
  });

  it("skips invalid entries with a warning, a name alone included", () => {
    const engines = ["html2canvas", { engine: "toString" }, { engine: "capture:tab" }, null, {}, HTML2CANVAS];
    expect(resolveScreenshotEngines(true, engines as unknown as BuiltInScreenshotEngine[])).toEqual([HTML2CANVAS]);
    expect(warn).toHaveBeenCalledTimes(5);
    expect(warn.mock.calls[0]?.[1]).toBe("html2canvas");
  });
});

describe("takeScreenshot", () => {
  it("takes nothing without an engine", async () => {
    expect(await takeScreenshot(rect, [])).toBeNull();
    expect(mocks.render).not.toHaveBeenCalled();
  });

  it("renders the annotated rect", async () => {
    expect(await takeScreenshot(rect, [HTML2CANVAS])).toEqual(RENDERED);
    expect(mocks.render).toHaveBeenCalledExactlyOnceWith(rect, undefined);
  });

  it("hands the engine its options", async () => {
    await takeScreenshot(rect, [{ engine: "html2canvas", options: { maxWidth: 800 } }]);
    expect(mocks.render).toHaveBeenCalledExactlyOnceWith(rect, { maxWidth: 800 });
  });

  it("resolves null, and never rejects, when the engine fails or gives nothing", async () => {
    mocks.render.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("no canvas"));
    expect(await takeScreenshot(rect, [HTML2CANVAS])).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    expect(await takeScreenshot(rect, [HTML2CANVAS])).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
  });
});
