import { SitepingStore, FeedbackCreateInput, FeedbackRecord, FeedbackCreateOutcome, FeedbackQuery, FeedbackPage, FeedbackUpdateInput, CommentCreateInput, CommentRecord, CommentCreateOutcome } from './siteping-core.cjs';
export { SitepingStore, StoreDuplicateError, StoreLimitError, StoreNotFoundError, StorePersistenceError, StoreValueTooLongError, isStoreDuplicate, isStoreLimit, isStoreNotFound, isStorePersistence, isStoreValueTooLong } from './siteping-core.cjs';

interface LocalStorageStoreOptions {
    /** localStorage key prefix — defaults to `'siteping_feedbacks'` */
    key?: string | undefined;
    /**
     * Largest `context` a feedback may carry, in bytes of serialized JSON:
     * 16 KiB by default, `Infinity` for no limit. A larger one is refused with
     * `StoreValueTooLongError`.
     */
    maxContextBytes?: number | undefined;
}
/**
 * Client-side `SitepingStore` implementation backed by `localStorage`.
 *
 * Designed for demos, prototyping, and static sites that don't need a server.
 * Data persists across page reloads but is scoped to the current origin.
 *
 * All store semantics (clientId dedup, filtering, pagination, discussion
 * threads, error contract, screenshot-drop retry on quota) come from core's
 * `createCollectionStore` engine — this class only supplies the storage
 * primitives: JSON persistence with Date revival, quota-safe writes, an id
 * generator.
 *
 * Note: localStorage has its own ~5 MB hard cap; inline screenshots are OK
 * for prototyping but will hit the cap quickly. Production users should use
 * adapter-prisma with a configured `ScreenshotStorage`.
 *
 * Unreadable data is never silently destroyed. Records are revived leniently
 * (a missing `annotations` or `comments` list becomes `[]`), and an entry that can't be
 * revived (see `isRevivable`) is skipped without hiding the others. Before
 * the next write replaces `<key>`, whatever was skipped — those entries, or
 * the whole raw blob when it isn't a JSON array — is appended to the JSON
 * array under `<key>.corrupt` (e.g. `siteping_feedbacks.corrupt`), next to
 * any earlier backup; if that copy can't be written, the write throws
 * `StorePersistenceError` and `<key>` is left as is.
 *
 * @example
 * ```ts
 * import { initSiteping } from '@siteping/widget'
 * import { LocalStorageStore } from '@siteping/adapter-localstorage'
 *
 * const store = new LocalStorageStore()
 *
 * initSiteping({
 *   store,
 *   projectName: 'my-demo',
 * })
 * ```
 */
declare class LocalStorageStore implements SitepingStore {
    private readonly key;
    /**
     * What the last `load()` could not read — skipped entries, or the whole raw
     * blob when it isn't a JSON array — backed up by the next `persist` before
     * `<key>` is overwritten. Empty when everything was read.
     */
    private unread;
    private readonly engine;
    constructor(options?: LocalStorageStoreOptions);
    private load;
    /**
     * Persist the full feedback array, or throw `StorePersistenceError` (with
     * the underlying exception as `cause` — quota, storage disabled, …) when the
     * write fails. Centralized here so no mutating method can accidentally
     * report a phantom success on a lost write.
     *
     * What `load()` couldn't read is first backed up to `<key>.corrupt`; if
     * that copy fails, the write fails with it.
     */
    private persist;
    /**
     * Append `entries` to the JSON array under `<key>.corrupt`. Entries already
     * there are skipped: a write that fails after its backup landed leaves them
     * in `<key>`, so the next write backs up the same ones again.
     */
    private backUp;
    private generateId;
    /** Throws `StoreDuplicateError` when a feedback with the same `clientId` exists. */
    createFeedback(data: FeedbackCreateInput): Promise<FeedbackRecord>;
    createFeedbackIfAbsent(data: FeedbackCreateInput): Promise<FeedbackCreateOutcome>;
    getFeedbacks(query: FeedbackQuery): Promise<FeedbackPage>;
    findByClientId(clientId: string): Promise<FeedbackRecord | null>;
    updateFeedback(id: string, data: FeedbackUpdateInput): Promise<FeedbackRecord>;
    deleteFeedback(id: string): Promise<void>;
    deleteAllFeedbacks(projectName: string): Promise<void>;
    verifyProjectOwnership(id: string, projectName: string): Promise<boolean>;
    addComment(feedbackId: string, data: CommentCreateInput): Promise<CommentRecord>;
    addCommentIfAbsent(feedbackId: string, data: CommentCreateInput): Promise<CommentCreateOutcome>;
    deleteComment(feedbackId: string, commentId: string): Promise<void>;
    /**
     * Remove all data from localStorage for this store key (a `<key>.corrupt`
     * backup is kept). Throws `StorePersistenceError` when storage is
     * unavailable — server-side, or access revoked.
     */
    clear(): void;
}

export { LocalStorageStore };
export type { LocalStorageStoreOptions };
