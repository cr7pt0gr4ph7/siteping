import type { FeedbackResponse } from "@siteping/core";
import { CliError } from "./source.js";

export interface InlineImage {
  mimeType: string;
  extension: string;
  base64: string;
}

/** The image a feedback carries. A hosted one is only named: its URL may need a login this command doesn't have. */
export function inlineScreenshot({ id, screenshotUrl }: FeedbackResponse): InlineImage {
  if (!screenshotUrl) throw new CliError(`Feedback ${id} has no screenshot`);
  if (!screenshotUrl.startsWith("data:"))
    throw new CliError(`The screenshot of ${id} is hosted: open ${screenshotUrl}`);
  const [, type, base64] = /^data:image\/(jpeg|png|webp);base64,(.+)$/s.exec(screenshotUrl) ?? [];
  if (!type || !base64) throw new CliError(`The screenshot of ${id} is not a JPEG, PNG or WebP image`);
  return { mimeType: `image/${type}`, extension: type === "jpeg" ? "jpg" : type, base64 };
}
