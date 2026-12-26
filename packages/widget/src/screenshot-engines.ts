import type { BuiltInScreenshotEngine, ScreenshotEngineName, ScreenshotEngineOptions } from "@siteping/core";
import { type AnnotatedScreenshot, captureAnnotatedScreenshot } from "./screenshot.js";

const isBuiltIn = (engine: BuiltInScreenshotEngine): boolean =>
  Object.hasOwn(RUN, (engine as Partial<BuiltInScreenshotEngine> | null)?.engine ?? "");

/**
 * The engines to try, in order. Empty when screenshots are off, `html2canvas`
 * when `screenshotEngine` isn't set. An invalid one is skipped with a warning.
 */
export function resolveScreenshotEngines(
  enabled: boolean | undefined,
  setting: BuiltInScreenshotEngine | readonly BuiltInScreenshotEngine[] | undefined,
): BuiltInScreenshotEngine[] {
  if (!enabled) return [];
  const engines: readonly BuiltInScreenshotEngine[] = [setting ?? { engine: "html2canvas" as const }].flat();
  return engines.filter((engine) => {
    // Plain JS may pass anything.
    if (isBuiltIn(engine)) return true;
    console.warn("[siteping] Invalid screenshotEngine entry, skipped:", engine);
    return false;
  });
}

const RUN: {
  [Name in ScreenshotEngineName]: (
    rect: DOMRect,
    options: ScreenshotEngineOptions[Name] | undefined,
  ) => Promise<AnnotatedScreenshot | null>;
} = {
  html2canvas: (rect, options) => captureAnnotatedScreenshot(rect, options),
};

/**
 * Take the screenshot with the first engine that works. One that gives
 * nothing or that fails leaves its place to the next. Null when none is left:
 * the feedback goes without an image.
 */
export async function takeScreenshot(
  rect: DOMRect,
  engines: readonly BuiltInScreenshotEngine[],
): Promise<AnnotatedScreenshot | null> {
  for (const engine of engines) {
    try {
      const screenshot = await RUN[engine.engine](rect, engine.options);
      if (screenshot) return screenshot;
    } catch (err) {
      console.warn(`[siteping] Screenshot engine "${engine.engine}" failed:`, err);
    }
  }
  return null;
}
