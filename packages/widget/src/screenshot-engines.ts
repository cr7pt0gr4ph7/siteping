import type {
  BuiltInScreenshotEngine,
  CustomScreenshotEngine,
  ScreenshotEngine,
  ScreenshotEngineName,
  ScreenshotEngineOptions,
  ScreenshotResult,
} from "@siteping/core";
import { isWidgetSurface } from "./host-isolation.js";

const isBuiltIn = (engine: ScreenshotEngine): engine is BuiltInScreenshotEngine =>
  Object.hasOwn(LOADERS, (engine as Partial<BuiltInScreenshotEngine> | null)?.engine ?? "");

export const isCustomEngine = (engine: ScreenshotEngine | undefined): engine is CustomScreenshotEngine =>
  typeof (engine as Partial<CustomScreenshotEngine> | null | undefined)?.onScreenshot === "function";

/**
 * The engines to try, in order. Empty when screenshots are off, `html2canvas`
 * when `screenshotEngine` isn't set. An invalid one is skipped with a warning.
 */
export function resolveScreenshotEngines(
  enabled: boolean | undefined,
  setting: ScreenshotEngine | readonly ScreenshotEngine[] | undefined,
): ScreenshotEngine[] {
  if (!enabled) return [];
  const engines: readonly ScreenshotEngine[] = [setting ?? { engine: "html2canvas" as const }].flat();
  return engines.filter((engine) => {
    // Plain JS may pass anything.
    if (isCustomEngine(engine) || isBuiltIn(engine)) return true;
    console.warn("[siteping] Invalid screenshotEngine entry, skipped:", engine);
    return false;
  });
}

/** Makes a built-in engine from its options. */
type Factories = {
  [Name in ScreenshotEngineName]: (options?: ScreenshotEngineOptions[Name]) => CustomScreenshotEngine;
};

/** Each built-in engine is a chunk of its own, loaded on first use. */
const LOADERS: { [Name in ScreenshotEngineName]: () => Promise<Factories[Name]> } = {
  html2canvas: async () => {
    const { captureAnnotatedScreenshot } = await import("./screenshot.js");
    return (options) => ({ onScreenshot: ({ rect }) => captureAnnotatedScreenshot(rect, options) });
  },
};

async function createEngine<Name extends ScreenshotEngineName>({
  engine,
  options,
}: BuiltInScreenshotEngine<Name>): Promise<CustomScreenshotEngine> {
  return (await LOADERS[engine]())(options);
}

/**
 * What an engine leaves out of its image. No `instanceof`: a node of a
 * same-origin frame belongs to that frame's own `Node` and `Element`.
 */
function ignoreElement(node: object): boolean {
  const { nodeType, parentElement } = node as Node;
  const element = nodeType === 1 ? (node as Element) : parentElement;
  return Boolean(element?.closest('siteping-widget, [data-siteping-ignore="true"]')) || isWidgetSurface(node as Node);
}

async function runEngine(resolved: ScreenshotEngine, rect: DOMRect): Promise<ScreenshotResult | null> {
  const engine = isCustomEngine(resolved) ? resolved : await createEngine(resolved);
  const result = await engine.onScreenshot({ rect, ignoreElement });
  if (!result) return null;
  const { checkScreenshotResult } = await import("./screenshot-result.js");
  return checkScreenshotResult(result);
}

/**
 * Take the screenshot with the first engine that works. One that gives
 * nothing or that fails leaves its place to the next. Null when none is left:
 * the feedback goes without an image.
 *
 * Call it from the visitor's click, with no wait in between: the first engine
 * may open a prompt that needs one.
 */
export async function takeScreenshot(
  rect: DOMRect,
  engines: readonly ScreenshotEngine[],
): Promise<ScreenshotResult | null> {
  for (const engine of engines) {
    try {
      const screenshot = await runEngine(engine, rect);
      if (screenshot) return screenshot;
    } catch (err) {
      const name = isCustomEngine(engine) ? "(custom)" : `"${engine.engine}"`;
      console.warn(`[siteping] Screenshot engine ${name} failed:`, err);
    }
  }
  return null;
}
