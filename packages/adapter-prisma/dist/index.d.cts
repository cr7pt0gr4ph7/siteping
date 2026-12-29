import { ScreenshotStorage, SitepingStore, CommentCreateInput, CommentRecord, CommentCreateOutcome, SitepingWarnLogger, FeedbackCreateInput, FeedbackRecord, FeedbackQuery, FeedbackPage, FeedbackUpdateInput } from './siteping-core.cjs';
export { CommentCreateInput, CommentCreateOutcome, CommentPayload, FeedbackCreateInput, FeedbackPayload, FeedbackRecord, ScreenshotStorage, SitepingStore, SitepingWarnLogger, StoreDuplicateError, StoreLimitError, StoreNotFoundError, StorePersistenceError, StoreValueTooLongError, flattenAnnotation, isStoreDuplicate, isStoreLimit, isStoreNotFound, isStorePersistence, isStoreValueTooLong } from './siteping-core.cjs';
import { SitepingApiKeyHandlerOptions, SitepingPrincipal, SitepingAccessHandlerOptions, SitepingHandler } from '@siteping/server';
export { DiscordWebhookPayload, FeedbackDeleteInput, FeedbackPatchInput, GenericWebhookCommentPayload, GenericWebhookDeletionPayload, GenericWebhookEventMap, GenericWebhookPayload, GetQueryInput, SitepingAccessControl, SitepingAction, SitepingAuthorizationContext, SitepingConfigErrorCode, SitepingContextFilter, SitepingCreatedComment, SitepingDeletionTarget, SitepingHandler, SitepingHandlerBaseOptions, SitepingHttpMethod, SitepingLifecycleHooks, SitepingLogger, SitepingPrincipal, SitepingProjectContext, SitepingRequestContext, SlackWebhookPayload, WEBHOOK_EVENTS, WebhookConfig, WebhookDeliveryInfo, WebhookEvent, WebhookPayloadMap, WebhookType, dispatchWebhook, dispatchWebhooks, isSitepingConfigError } from '@siteping/server';

/**
 * Structural type for a Prisma model delegate (`prisma.sitepingFeedback`).
 *
 * Arguments are kept `unknown` so any Prisma version's generated client
 * satisfies the constraint; the adapter assembles type-safe payloads
 * internally before forwarding them.
 *
 * Members use **method syntax** (`create(args)`) rather than function-property
 * syntax (`create: (args) => ...`) on purpose: under `strictFunctionTypes`,
 * function-property parameters are checked *contravariantly*, so a real
 * generated delegate — whose `create(args: SpecificArgs)` takes a type narrower
 * than `unknown` — would fail to assign to `PrismaModelDelegate`. Method
 * signatures are checked *bivariantly* on parameters, which is exactly what we
 * want for structurally matching a third-party generated client (#99).
 */
interface PrismaModelDelegate {
    create(args: unknown): Promise<unknown>;
    findMany(args: unknown): Promise<unknown[]>;
    findUnique(args: unknown): Promise<unknown>;
    update(args: unknown): Promise<unknown>;
    delete(args: unknown): Promise<unknown>;
    deleteMany(args: unknown): Promise<unknown>;
    count(args: unknown): Promise<number>;
    /**
     * The model's field references, one per column, which Prisma 5 and later put
     * on every generated delegate. `PrismaStore` reads them to leave out a
     * column that the client's schema doesn't have yet.
     */
    readonly fields?: object | undefined;
}
/**
 * Minimal Prisma client shape expected by this adapter.
 * Consumers pass their own `PrismaClient` instance at runtime — this interface
 * defines the subset of methods the adapter actually uses, so it can be
 * referenced in handler option types without importing `@prisma/client`.
 */
interface SitepingPrismaClient {
    sitepingFeedback: PrismaModelDelegate;
    /**
     * Generated once the schema declares the `SitepingComment` model
     * (`npx @siteping/cli sync`). Optional, so a client generated from an older
     * schema keeps type-checking: `PrismaStore` then has no threads and the
     * handler answers comment writes with 501.
     */
    sitepingComment?: PrismaModelDelegate | undefined;
}
/**
 * Options accepted by `PrismaStore`.
 */
interface PrismaStoreOptions {
    /**
     * When `true`, the `?search=` filter is built with `mode: "insensitive"`
     * (case-insensitive across all letters, including non-ASCII).
     *
     * When `false`, the filter is built without `mode` — uses each database's
     * default `LIKE` semantics (case-insensitive ASCII on SQLite by default;
     * case-sensitive on PostgreSQL with the standard `LIKE` operator;
     * collation-driven on MySQL and SQL Server).
     *
     * When omitted, the value is auto-detected from the Prisma client's active
     * provider: providers whose generated client exposes `mode?: QueryMode`
     * (`postgresql`, `mongodb`, `cockroachdb`) get `true`; others (`mysql`,
     * `sqlite`, `sqlserver`) get `false`. Unknown / undetectable providers
     * default to `false` — `contains` without `mode` works on every provider;
     * `mode: "insensitive"` throws on MySQL/SQLite/SQL Server, so the safer
     * default is to omit it.
     */
    caseInsensitiveSearch?: boolean;
    /**
     * Optional storage backend for screenshots. Without it, the data URL is
     * persisted inline on `Feedback.screenshotUrl` with a one-time warn.
     */
    screenshotStorage?: ScreenshotStorage | undefined;
    /**
     * Where degraded-but-handled situations are reported — a failed screenshot
     * upload or cleanup, screenshots stored inline. Defaults to `console`; a
     * logger that throws or rejects never fails the store.
     */
    logger?: SitepingWarnLogger | undefined;
    /**
     * Largest `context` a feedback may carry, in bytes of serialized JSON:
     * 16 KiB by default, `Infinity` for no limit. A larger one is refused with
     * `StoreValueTooLongError`, which the server answers with a 422.
     */
    maxContextBytes?: number | undefined;
}
/**
 * Prisma-backed implementation of `SitepingStore`.
 *
 * Wraps a PrismaClient to satisfy the abstract store interface.
 *
 * Pass `screenshotStorage` to externalise screenshots (S3, R2, B2, …) — the
 * widget's data URL is uploaded and only the returned URL is persisted, so
 * the database stays small. Without `screenshotStorage`, the data URL is
 * persisted inline (logged once on first use as a heads-up).
 *
 * Text a database may refuse — NUL, an unpaired surrogate — is replaced by
 * U+FFFD in everything the store writes or looks up (`toStorableText`), as
 * PostgreSQL rejects it: such a submission is stored instead of failing, and
 * a lookup holding the same characters finds it.
 */
declare class PrismaStore implements SitepingStore {
    /** @internal */
    private prisma;
    private readonly screenshotStorage;
    private readonly logger;
    /** Module-level flag would leak across PrismaStore instances in tests; use per-instance. */
    private inlineFallbackWarned;
    /** @internal */
    private caseInsensitiveSearch;
    private readonly checkContext;
    /** Whether the client's schema has the `context` column: `sync` is never required within a major. */
    private readonly hasContextColumn;
    private missingContextColumnWarned;
    /** Read shape of every feedback query — with the thread once the client has the comment model. */
    private readonly include;
    /**
     * Add a comment to a feedback's thread — defined only when the client has
     * the `SitepingComment` delegate, unless a subclass defines its own. Without
     * it the store has no threads, and the handler answers comment writes with
     * 501 instead of every post failing with a Prisma error. Declared, not a
     * field: a field would set it on every instance, hiding a subclass's method.
     */
    readonly addComment?: (feedbackId: string, data: CommentCreateInput) => Promise<CommentRecord>;
    /**
     * {@link addComment} reporting whether this call inserted the comment —
     * defined under the same condition, unless a subclass overrides
     * `addComment` alone. The `clientId` unique constraint arbitrates races: a
     * concurrent insert that loses reports `created: false`.
     */
    readonly addCommentIfAbsent?: (feedbackId: string, data: CommentCreateInput) => Promise<CommentCreateOutcome>;
    /** Delete one comment from a feedback's thread — defined under the same condition as {@link addComment}. */
    readonly deleteComment?: (feedbackId: string, commentId: string) => Promise<void>;
    constructor(prisma: SitepingPrismaClient, options?: PrismaStoreOptions);
    /**
     * With a `screenshotStorage`, the row is inserted first and the screenshot
     * attached once uploaded: the storage then receives the id the record is
     * stored under (see `ScreenshotStorage.upload`) — the database draws it,
     * so the `id` tie-break of `getFeedbacks` keeps following creation order —
     * and a replay of a stored `clientId`, refused by the insert, uploads
     * nothing. Without one, the data URL is stored inline in the same insert.
     */
    createFeedback(data: FeedbackCreateInput): Promise<FeedbackRecord>;
    private insertFeedback;
    /**
     * The screenshot URL to attach to a stored feedback: the storage's, or
     * `null` when the upload fails — the screenshot is dropped rather than
     * silently inlined, since an inline fallback would bloat the database
     * unnoticed during a multi-minute storage outage. The feedback itself is
     * kept; the warning surfaces the missing screenshot. Operators who prefer
     * inlining on failure can wrap their `upload` and return the data URL: the
     * store treats whatever it returns as final.
     */
    private uploadScreenshot;
    /**
     * `context`, or `null` through a client whose schema lacks its column: the
     * feedback is saved without it rather than lost, with a one-time warning.
     */
    private keptContext;
    /** The data URL itself, without a storage — with a one-time warning so production operators notice. */
    private inlineScreenshot;
    /**
     * Best-effort cleanup of stored screenshots through `ScreenshotStorage.delete`
     * — the hook the interface documents for feedback deletion. Failures are
     * logged and swallowed: an orphaned object is preferable to a delete that
     * reports failure after the row is already gone. Inline `data:` URLs and
     * stores without a `delete` hook are skipped.
     *
     * Deletes run through a pool of at most {@link SCREENSHOT_DELETE_CONCURRENCY}
     * concurrent calls: a project delete may free thousands of objects, and one
     * socket each at once would exhaust the file descriptors of a serverless
     * function, orphaning most of them.
     */
    private discardScreenshots;
    /** URLs of the stored screenshots in `projectName` — only fetched when a `delete` hook can use them. */
    private storedScreenshotUrls;
    findByClientId(clientId: string): Promise<FeedbackRecord | null>;
    getFeedbacks(query: FeedbackQuery): Promise<FeedbackPage>;
    updateFeedback(id: string, data: FeedbackUpdateInput): Promise<FeedbackRecord>;
    /**
     * Insert a comment. A replayed `clientId` returns the stored comment, looked
     * up first so a replay never runs into the thread cap; a concurrent replay
     * that wins the insert race surfaces as P2002 and is read back the same
     * way. The `connect` turns a missing feedback into Prisma's P2025 on every
     * provider, rather than each database's own foreign-key error. The cap on
     * `client` comments is a count before the insert, so posts racing for the
     * last free slot may overshoot it; a `team` comment skips it.
     */
    private insertComment;
    private findComment;
    /**
     * Delete one comment. Both ids go in one `deleteMany`, so a comment of
     * another thread and an unknown one are the same zero-row miss.
     */
    private removeComment;
    deleteFeedback(id: string): Promise<void>;
    /**
     * Delete every feedback of exactly `projectName`, with its stored
     * screenshots. A `projectName` filter compares with the column's
     * collation, and the one Prisma gives MySQL tables (`utf8mb4_unicode_ci`)
     * ignores case, accents and trailing spaces: `ACME ` and `Acmé` would go
     * with `acme`. So the names the filter finds come first; Prisma applies
     * `distinct` in memory, comparing exactly. When the very name is the only
     * one, as always on PostgreSQL and SQLite, the project goes in one atomic
     * `deleteMany`, as it always did. Otherwise only the rows holding the very
     * name are deleted, by id, {@link PROJECT_DELETE_CHUNK_SIZE} at a time: not
     * atomic past one batch, and deleting again removes the rest.
     */
    deleteAllFeedbacks(projectName: string): Promise<void>;
    /**
     * Verify that a feedback record with `id` belongs to `projectName`.
     * Returns `true` when the record exists and matches, `false` otherwise.
     */
    verifyProjectOwnership(id: string, projectName: string): Promise<boolean>;
}
/** The handler's data from your Prisma client, through a built-in `PrismaStore`. */
interface PrismaHandlerPrismaSource {
    /** Prisma client, wrapped in a `PrismaStore` internally. */
    prisma: SitepingPrismaClient;
    /**
     * Optional storage backend for screenshots. Without one, the data URL is
     * persisted inline on `Feedback.screenshotUrl` with a one-time warn.
     */
    screenshotStorage?: ScreenshotStorage;
    /**
     * Override case-insensitive search behaviour for the built-in `PrismaStore`.
     * See `PrismaStoreOptions.caseInsensitiveSearch` for details on
     * auto-detection and per-provider semantics.
     */
    caseInsensitiveSearch?: boolean;
    /** Size limit of a feedback's `context` in the built-in `PrismaStore` — see `PrismaStoreOptions.maxContextBytes`. */
    maxContextBytes?: number | undefined;
    /** Pass either `prisma` or `store`, never both. */
    store?: never;
}
/** The handler's data from any store — which owns its screenshot strategy and search semantics. */
interface PrismaHandlerStoreSource {
    /** Abstract store, used as is. */
    store: SitepingStore;
    /** Pass either `prisma` or `store`, never both. */
    prisma?: never;
    /** `prisma` only: a custom store handles its own screenshots. */
    screenshotStorage?: never;
    /** `prisma` only: a custom store owns its search semantics. */
    caseInsensitiveSearch?: never;
    /** `prisma` only: a custom store sets its own limit. */
    maxContextBytes?: never;
}
/**
 * How the handler reaches its data: a Prisma client XOR any store. Options
 * of the built-in `PrismaStore` exist on the `prisma` side only, so a store
 * passed with them — or with no source at all — is a type error rather than
 * options silently ignored.
 */
type PrismaHandlerSource = PrismaHandlerPrismaSource | PrismaHandlerStoreSource;
/** Options of `createSitepingHandler` under the `apiKey` policy — every `@siteping/server` option. */
type HandlerOptions = Omit<SitepingApiKeyHandlerOptions, "store"> & PrismaHandlerSource;
/** Options of `createSitepingHandler` under a custom `access` policy (see `@siteping/server`). */
type PrismaAccessHandlerOptions<Principal extends SitepingPrincipal> = Omit<SitepingAccessHandlerOptions<Principal>, "store"> & PrismaHandlerSource;
/**
 * Create request handlers for the Siteping API endpoint — `@siteping/server`'s
 * `createSitepingHandler` over a Prisma-backed store, with every server option.
 *
 * Takes either a `prisma` client, wrapped in a `PrismaStore`, or any `store` —
 * never both, and never neither (see `PrismaHandlerSource`).
 *
 * **Rate limiting** is not handled by this library. Apply rate limiting at the
 * framework or reverse-proxy level (e.g. Next.js middleware, Nginx, Cloudflare).
 * The POST endpoint in particular should be rate-limited to prevent abuse, since
 * the widget typically calls it from unauthenticated browser contexts.
 *
 * @example Next.js App Router — `app/api/siteping/route.ts`
 * ```ts
 * import { createSitepingHandler } from '@siteping/adapter-prisma'
 * import { prisma } from '@/lib/prisma'
 *
 * export const { GET, POST, PATCH, DELETE, OPTIONS } = createSitepingHandler({ prisma })
 * ```
 *
 * @example With abstract store
 * ```ts
 * import { createSitepingHandler, PrismaStore } from '@siteping/adapter-prisma'
 * import { prisma } from '@/lib/prisma'
 *
 * const store = new PrismaStore(prisma)
 * export const { GET, POST, PATCH, DELETE, OPTIONS } = createSitepingHandler({ store })
 * ```
 */
declare function createSitepingHandler<Principal extends SitepingPrincipal>(options: PrismaAccessHandlerOptions<Principal>): SitepingHandler;
declare function createSitepingHandler(options: HandlerOptions): SitepingHandler;
/** Options assembled at runtime, either policy. */
declare function createSitepingHandler<Principal extends SitepingPrincipal>(options: HandlerOptions | PrismaAccessHandlerOptions<Principal>): SitepingHandler;

export { PrismaStore, createSitepingHandler };
export type { HandlerOptions, PrismaAccessHandlerOptions, PrismaHandlerPrismaSource, PrismaHandlerSource, PrismaHandlerStoreSource, PrismaModelDelegate, PrismaStoreOptions, SitepingPrismaClient };
