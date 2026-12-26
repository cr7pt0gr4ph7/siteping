import type { ScreenshotRegion, ScreenshotResult } from "@siteping/core";

/** The server's cap on `screenshotDataUrl`: a longer one fails the whole feedback. */
const MAX_DATA_URL_LENGTH = 1_500_000;

function isRegion(region: ScreenshotRegion): boolean {
  return [region.xPct, region.yPct, region.wPct, region.hPct].every((value) => value >= 0 && value <= 1);
}

/**
 * Check what an engine returned: the server refuses a feedback, comment
 * included, over an image or a region it can't accept. Throws on such an
 * image; drops such a region with a warning.
 */
export function checkScreenshotResult({ dataUrl, region }: ScreenshotResult): ScreenshotResult {
  if (typeof dataUrl !== "string" || !/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl)) {
    throw new Error("dataUrl must be a base64 data: URL of a JPEG, PNG or WebP image");
  }
  if (dataUrl.length > MAX_DATA_URL_LENGTH) {
    throw new Error(`dataUrl is ${dataUrl.length} characters long, the maximum is ${MAX_DATA_URL_LENGTH}`);
  }
  if (!region) return { dataUrl, region: null };
  if (isRegion(region)) return { dataUrl, region };
  console.warn("[siteping] Screenshot region ignored, its values must be fractions from 0 to 1:", region);
  return { dataUrl, region: null };
}
