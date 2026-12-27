import { SitepingStore, SitepingWarnLogger, ScreenshotStorage } from './siteping-core.cjs';
export { FeedbackRecord, ScreenshotStorage, SitepingStore } from './siteping-core.cjs';

/** Table names — override to fit your naming or avoid collisions. */
interface SitepingTableNames {
    feedbacks: string;
    annotations: string;
    comments: string;
}
declare const DEFAULT_SITEPING_TABLE_NAMES: SitepingTableNames;

/**
 * The store returned by the dialect factories — the full contract, including
 * the ownership check, the atomic `createFeedbackIfAbsent` and discussion
 * threads with the atomic `addCommentIfAbsent`.
 */
type DrizzleStore = SitepingStore & Required<Pick<SitepingStore, "verifyProjectOwnership" | "createFeedbackIfAbsent" | "addComment" | "addCommentIfAbsent" | "deleteComment">>;
/**
 * Where the store reports degraded-but-non-fatal situations (failed
 * screenshot uploads or cleanups, inline screenshots) — SitePing's shared
 * logger, with `warn`: `console` satisfies it, and so does the logger handed
 * to the server. A logger that throws or rejects never fails the store.
 */
type DrizzleStoreLogger = SitepingWarnLogger;
interface DrizzleStoreOptions {
    /**
     * Upload screenshots to external storage (S3, R2, Cloudflare Images…) and
     * persist only the returned URL. Without it, the base64 data URL is stored
     * inline (warned once) — fine for development, heavy for production.
     */
    screenshotStorage?: ScreenshotStorage | undefined;
    /**
     * Degraded-path reporting (failed uploads/cleanups, inline screenshots).
     * The store never picks a logging backend itself: without one these events
     * are dropped, so pass your application's logger (or `console`) to see them.
     */
    logger?: DrizzleStoreLogger | undefined;
    /**
     * Clock for record timestamps: `createdAt` of new feedbacks and comments,
     * `updatedAt` of status updates. Defaults to the system clock.
     */
    now?: (() => Date) | undefined;
    /**
     * Largest `context` a feedback may carry, in bytes of serialized JSON:
     * 16 KiB by default, `Infinity` for no limit. A larger one is refused with
     * `StoreValueTooLongError`, which the server answers with a 422.
     */
    maxContextBytes?: number | undefined;
}

export { DEFAULT_SITEPING_TABLE_NAMES };
export type { DrizzleStore, DrizzleStoreLogger, DrizzleStoreOptions, SitepingTableNames };
