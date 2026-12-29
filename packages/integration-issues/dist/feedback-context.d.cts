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
/** JSON whose optional keys may be `undefined`, as a schema or a spread leaves them. */
type JsonOutput = string | number | boolean | null | readonly JsonOutput[] | FeedbackContextOutput;
/**
 * What a filter of the `context` may return: a JSON object, whose optional
 * keys may be `undefined`. Those keys are left out of what is stored.
 */
export type FeedbackContextOutput = {
    readonly [key: string]: JsonOutput | undefined;
};
/** Outcome of a {@link FeedbackContextSchema}: the value it lets through, or what is wrong. */
export type FeedbackContextSchemaResult<Output> = {
    readonly value: Output;
    readonly issues?: undefined;
} | {
    readonly issues: ReadonlyArray<{
        readonly message: string;
        readonly path?: ReadonlyArray<PropertyKey | {
            readonly key: PropertyKey;
        }> | undefined;
    }>;
};
/**
 * A schema that says which `context` is kept: any
 * [Standard Schema](https://standardschema.dev) (zod, valibot, arktype…)
 * whose output is a JSON object.
 *
 * Its output is stored, so whether unknown keys are stripped is the schema's
 * decision: `z.object` strips them, `z.looseObject` and arktype's default
 * keep them.
 */
export interface FeedbackContextSchema<Output extends FeedbackContextOutput | null = FeedbackContextOutput | null> {
    readonly "~standard": {
        readonly version: 1;
        readonly vendor: string;
        readonly validate: (value: unknown) => FeedbackContextSchemaResult<Output> | Promise<FeedbackContextSchemaResult<Output>>;
        readonly types?: {
            readonly input: unknown;
            readonly output: Output;
        } | undefined;
    };
}
/** Whether `value` is a Standard Schema. A schema may be a function too (arktype). */
export declare function isFeedbackContextSchema(value: unknown): value is FeedbackContextSchema;
/**
 * The context to store for what a filter returned: plain JSON, without the
 * keys left `undefined`.
 *
 * @throws `TypeError` when `output` isn't a JSON object — an untyped caller's.
 */
export declare function toFeedbackContext(output: FeedbackContextOutput | null | undefined): FeedbackContext | null;
/**
 * Keep of a client's `context` only what `schema` lets through.
 *
 * `createSitepingHandler` runs this for its `context` option. Call it in an
 * HTTP route of your own that hands submissions straight to a store: the
 * stores save the context they are given.
 *
 * The returned function never rejects because of the client's data. A context
 * the schema refuses gives `null`, so the feedback can still be stored, and is
 * reported to `onInvalid`. An absent context gives `null` without asking the
 * schema.
 *
 * @example
 * ```ts
 * const filterContext = createContextFilter(z.object({ version: z.string().max(50) }), { onInvalid: console.error });
 * await store.createFeedback({ ...input, context: await filterContext(body.context) });
 * ```
 */
export declare function createContextFilter(schema: FeedbackContextSchema, { onInvalid }?: {
    onInvalid?: ((error: unknown) => void) | undefined;
}): (clientContext: unknown) => Promise<FeedbackContext | null>;
export {};
