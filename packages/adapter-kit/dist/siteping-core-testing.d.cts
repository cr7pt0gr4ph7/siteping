/**
 * Shared conformance test suite for `SitepingStore` implementations.
 *
 * Adapters import this and run it with their store factory to verify they
 * satisfy the full store contract — no need to write the same 50+ tests
 * from scratch.
 *
 * @example
 * ```ts
 * import { testSitepingStore } from './siteping-core-testing.cjs'
 * import { DrizzleStore } from '../src/index.js'
 *
 * testSitepingStore(() => new DrizzleStore(db))
 * ```
 */
import type { SitepingStore } from "./types.cjs";
/** Tuning knobs for backends whose documented contract legitimately varies. */
export interface StoreConformanceOptions {
    /**
     * Whether `search` matches case-insensitively. Defaults to `true` (the
     * in-memory pipeline's behavior). Set to `false` for SQL backends whose
     * collation is case-sensitive — the suite then only asserts same-case
     * substring matching.
     */
    caseInsensitiveSearch?: boolean | undefined;
    /**
     * Make the backend of `store` refuse every write until the returned
     * function is called — a spy throwing from `localStorage.setItem`, a flag
     * your `persist` reads. It enables the persistence-failure cases: each
     * mutation must then reject with `StorePersistenceError` (matched via
     * `isStorePersistence`) and leave what reads return as it was. Without it
     * those cases are reported as skipped, never as passed. Meant for backends
     * that can accept a write and lose it (quota, revoked storage); a store
     * whose writes cannot fail, like an in-memory one, leaves it out.
     */
    failWrites?: ((store: SitepingStore) => () => void) | undefined;
}
/**
 * Run the full `SitepingStore` conformance test suite.
 *
 * @param factory — called before each test to create a fresh, empty store instance. May be async.
 * @param options — contract variations, see {@link StoreConformanceOptions}.
 */
export declare function testSitepingStore(factory: () => SitepingStore | Promise<SitepingStore>, options?: StoreConformanceOptions): void;
