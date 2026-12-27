/**
 * The `context` of a feedback: a JSON object the host application attaches.
 *
 * SitePing gives it no meaning and never reads it. Over HTTP, anyone who can
 * post a feedback chooses its content, so the stores bound it before they
 * process or write any of it.
 */

import { StoreValueTooLongError } from "./types.js";

/** Any value JSON can hold. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Application-specific data of a feedback, such as the app's version: any JSON object. */
export type FeedbackContext = { [key: string]: JsonValue };

/** Default `maxContextBytes` of the stores: 16 KiB of serialized JSON. */
export const DEFAULT_MAX_CONTEXT_BYTES = 16 * 1024;

/**
 * Most levels of objects and arrays a context may nest, itself included.
 * 16 KiB fit thousands, which overflow the stack of code that walks them, and
 * databases bound the depth of JSON too.
 */
export const MAX_CONTEXT_DEPTH = 64;

/** Whether `value` nests more than `levels` levels of objects and arrays. Never goes deeper than that. */
function isDeeperThan(value: unknown, levels: number): boolean {
  if (typeof value !== "object" || value === null) return false;
  if (levels === 0) return true;
  return Object.values(value).some((item) => isDeeperThan(item, levels - 1));
}

/**
 * The check a store runs on `FeedbackCreateInput.context` before anything
 * else touches it: throws `StoreValueTooLongError` (HTTP 422, so no client
 * retries it) when the context takes more than `maxContextBytes` as UTF-8
 * JSON, or nests more than {@link MAX_CONTEXT_DEPTH} levels.
 *
 * @param maxContextBytes - {@link DEFAULT_MAX_CONTEXT_BYTES} by default;
 *   `Infinity` lifts the size limit, never the depth limit.
 * @throws `RangeError` when `maxContextBytes` is neither a positive integer
 *   nor `Infinity`: a `NaN` read from the environment would lift the limit.
 */
export function createContextGuard(
  maxContextBytes: number = DEFAULT_MAX_CONTEXT_BYTES,
): (context: FeedbackContext | null | undefined) => void {
  if (maxContextBytes !== Number.POSITIVE_INFINITY && !(Number.isSafeInteger(maxContextBytes) && maxContextBytes > 0)) {
    throw new RangeError(
      `[siteping] \`maxContextBytes\` must be a positive integer or Infinity, got ${maxContextBytes}`,
    );
  }
  return (context) => {
    if (!context) return;
    if (isDeeperThan(context, MAX_CONTEXT_DEPTH)) {
      throw new StoreValueTooLongError(`The feedback's context nests more than ${MAX_CONTEXT_DEPTH} levels`);
    }
    if (maxContextBytes === Number.POSITIVE_INFINITY) return;
    const bytes = new TextEncoder().encode(JSON.stringify(context)).byteLength;
    if (bytes > maxContextBytes) {
      throw new StoreValueTooLongError(
        `The feedback's context takes ${bytes} bytes, more than the store's \`maxContextBytes\` (${maxContextBytes})`,
      );
    }
  };
}
