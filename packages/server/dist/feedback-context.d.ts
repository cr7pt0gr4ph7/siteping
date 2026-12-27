/**
 * The `context` of a feedback: a JSON object the host application attaches.
 *
 * SitePing gives it no meaning and never reads it. Over HTTP, anyone who can
 * post a feedback chooses its content, so the stores bound it before they
 * process or write any of it.
 */
/** Any value JSON can hold. */
export type JsonValue = string | number | boolean | null | JsonValue[] | {
    [key: string]: JsonValue;
};
/** Application-specific data of a feedback, such as the app's version: any JSON object. */
export type FeedbackContext = {
    [key: string]: JsonValue;
};
/** Default `maxContextBytes` of the stores: 16 KiB of serialized JSON. */
export declare const DEFAULT_MAX_CONTEXT_BYTES: number;
/**
 * Most levels of objects and arrays a context may nest, itself included.
 * 16 KiB fit thousands, which overflow the stack of code that walks them, and
 * databases bound the depth of JSON too.
 */
export declare const MAX_CONTEXT_DEPTH = 64;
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
export declare function createContextGuard(maxContextBytes?: number): (context: FeedbackContext | null | undefined) => void;
