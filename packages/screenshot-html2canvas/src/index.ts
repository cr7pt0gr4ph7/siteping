import type { CustomScreenshotEngine, Html2CanvasEngineOptions } from "@siteping/core";
import { captureAnnotatedScreenshot } from "./capture.js";

export type {
  CustomScreenshotEngine,
  Html2CanvasEngineOptions,
  ScreenshotContext,
  ScreenshotRegion,
  ScreenshotResult,
} from "@siteping/core";

/**
 * A screenshot engine for the widget's `screenshotEngine` that rebuilds the
 * area around the annotation from the DOM, with html2canvas-pro. The visitor
 * sees nothing. The widget's `"html2canvas"` is this engine.
 */
export function createHtml2CanvasEngine(options: Html2CanvasEngineOptions = {}): CustomScreenshotEngine {
  return { onScreenshot: ({ rect }) => captureAnnotatedScreenshot(rect, options) };
}
