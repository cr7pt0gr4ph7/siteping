import { SitepingStore, FeedbackCreateInput, FeedbackRecord, FeedbackCreateOutcome, FeedbackQuery, FeedbackPage, FeedbackUpdateInput, CommentCreateInput, CommentRecord, CommentCreateOutcome } from './siteping-core.cjs';
export { SitepingStore, StoreDuplicateError, StoreLimitError, StoreNotFoundError, StorePersistenceError, StoreValueTooLongError, isStoreDuplicate, isStoreLimit, isStoreNotFound, isStorePersistence, isStoreValueTooLong } from './siteping-core.cjs';

interface MemoryStoreOptions {
    /**
     * Largest `context` a feedback may carry, in bytes of serialized JSON:
     * 16 KiB by default, `Infinity` for no limit. A larger one is refused with
     * `StoreValueTooLongError`.
     */
    maxContextBytes?: number | undefined;
}
/**
 * In-memory `SitepingStore` implementation.
 *
 * Zero dependencies, works in any JS environment (Node, Bun, Deno, browser,
 * Cloudflare Workers). Data lives in a plain array — lost on process restart.
 *
 * Use cases:
 * - **Testing** — fast, isolated store for unit/integration tests
 * - **Demos** — lightweight store that needs no database or localStorage
 * - **Reference** — simplest possible adapter for contributors to study
 *
 * All store semantics (clientId dedup, filtering, pagination, discussion
 * threads, error contract) come from core's `createCollectionStore` engine — this class
 * only supplies the storage primitives: an array, an id generator.
 *
 * @example
 * ```ts
 * import { MemoryStore } from '@siteping/adapter-memory'
 *
 * const store = new MemoryStore()
 * // Pass to createSitepingHandler({ store }) or initSiteping({ store })
 * ```
 */
declare class MemoryStore implements SitepingStore {
    private feedbacks;
    private idCounter;
    private readonly engine;
    constructor(options?: MemoryStoreOptions);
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
    /** Remove all data from this store instance. */
    clear(): void;
}

export { MemoryStore };
export type { MemoryStoreOptions };
