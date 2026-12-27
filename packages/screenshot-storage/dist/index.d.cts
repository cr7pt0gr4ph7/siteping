import { SitepingWarnLogger, ScreenshotStorage } from './siteping-core.cjs';
export { ScreenshotStorage } from './siteping-core.cjs';
import { S as ScreenshotObjectStore } from './object-store-Y1EAvwfF.cjs';
export { a as ScreenshotObject, b as ScreenshotUploadRejectedError, i as isScreenshotUploadRejected, c as isScreenshotUploadRejectedError } from './object-store-Y1EAvwfF.cjs';

/**
 * Why a data URL was refused — part of the error message, never the payload.
 * Match it with {@link isInvalidScreenshotError} rather than `instanceof`
 * (CommonJS entry points each bundle their own copy of the class).
 */
declare class InvalidScreenshotError extends Error {
    readonly code = "INVALID_SCREENSHOT";
    constructor(reason: string);
}
/**
 * Whether `error` is a data URL refused by validation, matched on its stable
 * `code` so it holds across bundle copies of the class.
 *
 * @param error - Any thrown value.
 */
declare function isInvalidScreenshotError(error: unknown): error is InvalidScreenshotError;

/**
 * A backend call that failed — method (or SQL statement), path (or key) and
 * status, never credentials. Its `cause` is the network error, or the
 * backend's error code and message: never the raw error body, which may echo
 * the signed request, nor a database error quoting the query's parameters.
 * Match it with {@link isObjectStoreRequestError} rather than `instanceof`
 * (CommonJS entry points each bundle their own copy of the class).
 */
declare class ObjectStoreRequestError extends Error {
    readonly backend: string;
    readonly method: string;
    readonly path: string;
    /** HTTP status of the failed response: `null` without one (network error, timeout, database). */
    readonly status: number | null;
    readonly code = "OBJECT_STORE_REQUEST_FAILED";
    constructor(backend: string, method: string, path: string, 
    /** HTTP status of the failed response: `null` without one (network error, timeout, database). */
    status: number | null, options?: {
        cause?: unknown;
    });
}
/**
 * Whether `error` is a failed backend request, matched on its stable `code`
 * so it holds across bundle copies of the class.
 *
 * @param error - Any thrown value.
 */
declare function isObjectStoreRequestError(error: unknown): error is ObjectStoreRequestError;

/**
 * URL ↔ key mapping for backends that serve objects under a base URL
 * (`<base>/<key>`): the filesystem and memory stores behind the serve
 * handler, or an S3 bucket behind a CDN / public domain. `keyFromUrl` treats
 * a URL whose key has malformed percent-encoding as not ours (`null`), so a
 * legacy or corrupt record never makes `delete` throw.
 *
 * @throws Error when `publicBaseUrl` is not an absolute http(s) URL; warns
 *   when it is plain http off this machine, which the widget's panel does not show.
 */
declare function createPublicUrlMapping(publicBaseUrl: string): {
    urlFor: (key: string) => string;
    keyFromUrl: (url: string) => string | null;
};

/**
 * Reports degraded-but-handled situations (failed reclaim of an uncertain
 * upload, refused delete) — SitePing's shared logger, with `warn`: `console`
 * satisfies it, and so does the logger handed to the server.
 */
type ScreenshotStorageLogger = SitepingWarnLogger;

/** Called with the key of every upload whose outcome is unknown. */
type UncertainUploadHook = (key: string) => void | Promise<void>;

interface ScreenshotStorageOptions {
    /**
     * Image types accepted. Defaults to JPEG, PNG and WebP. Entries are
     * case-insensitive and trimmed (`"IMAGE/GIF"` means `image/gif`). Each type must map to
     * a key extension of 1–10 lowercase letters or digits (`image/gif` → `gif`,
     * `image/x-icon` → `ico`), and active formats (`image/svg+xml` or any other
     * SVG or XML-based type, which can run scripts when opened directly) are
     * refused; `createScreenshotStorage` throws otherwise.
     */
    allowedContentTypes?: readonly string[] | undefined;
    /**
     * Largest decoded image accepted, in bytes. Defaults to 1,125,000 (what the
     * server's 1.5M-character data URL cap decodes to). Must be a
     * positive integer — `NaN`, `Infinity`, `0` or a fraction throw, since they
     * could not enforce a limit.
     */
    maxBytes?: number | undefined;
    /**
     * Prefix of generated keys (lowercase letters, digits, `-`, `_`). Defaults to
     * `siteping-`. `delete` only removes keys with this prefix, so keep it
     * distinctive when the bucket or CDN is shared with other objects, and pass
     * the same value to `createScreenshotServeHandler`, which only serves it.
     */
    keyPrefix?: string | undefined;
    /**
     * Receives warnings for degraded-but-handled situations. Defaults to
     * `console.warn`. A logger that throws is ignored: it never replaces an
     * upload error, skips the reclaim hook nor makes `delete` throw.
     */
    logger?: ScreenshotStorageLogger | undefined;
    /**
     * Receives the key of every upload whose outcome is unknown (timeout,
     * network error, 5xx), alongside its immediate removal. The backend may
     * still commit such an upload later, so enqueue the key in a durable job
     * that removes it again after a few minutes. The upload waits for the
     * removal and this hook at most 2 seconds before rethrowing its error (what
     * is still running then goes on in the background), so keep it to the
     * enqueue. Its own errors are logged, never thrown.
     */
    onUncertainUpload?: UncertainUploadHook | undefined;
}
/**
 * Build a `ScreenshotStorage` (what `DrizzleStore`, `PrismaStore` and other
 * stores accept) on top of any `ScreenshotObjectStore`.
 *
 * - Validates the widget's data URL (type allowlist, size cap) before any I/O.
 *   `allowedContentTypes` is copied when the storage is created: mutating it
 *   afterwards has no effect.
 * - Every upload gets a fresh random key, so each returned URL belongs to one
 *   upload — and therefore to one `ctx.feedbackId` — never shared between
 *   records nor content-addressed, as the core `ScreenshotStorage` URL
 *   ownership rule requires. `ctx.feedbackId` is attacker-controlled (Prisma
 *   passes the client's `clientId`) and never enters a key, so a replayed id
 *   cannot overwrite someone else's screenshot.
 * - The URL is reserved before the upload; when the upload outcome is unknown
 *   (timeout, 5xx) the key is removed at once and handed to
 *   `onUncertainUpload`, since the backend may still commit it late.
 * - `delete` ignores URLs the backend does not own (inline data URLs, other
 *   hosts) and, under the backend's own base URL, any key outside this
 *   storage's generated namespace (`<keyPrefix><hex>.<ext>`) — so a legacy or
 *   imported URL pointing at another object of a shared bucket or CDN is never
 *   deleted. Such refusals are logged as warnings.
 *
 * @example
 * ```ts
 * import { createScreenshotStorage } from "@siteping/screenshot-storage";
 * import { createS3ObjectStore } from "@siteping/screenshot-storage/s3";
 *
 * const screenshotStorage = createScreenshotStorage(createS3ObjectStore({ … }));
 * const store = createPgSitepingStore(db, { screenshotStorage });
 * ```
 */
declare function createScreenshotStorage(objectStore: ScreenshotObjectStore, { allowedContentTypes, maxBytes, keyPrefix, logger, onUncertainUpload, }?: ScreenshotStorageOptions): ScreenshotStorage;

/** The screenshot a request asks for, handed to `authorize`. */
interface ScreenshotServeRequestTarget {
    /** Generated key of the requested screenshot, already inside `keyPrefix`. */
    key: string;
}
interface ScreenshotServeHandlerOptions {
    /**
     * Decide whether the request may read screenshots (e.g. same session check
     * as the feedback API). Defaults to public — keys are unguessable. When set,
     * responses are marked `Cache-Control: private, no-cache`: shared caches (CDN,
     * proxy) never serve an authorized screenshot to a request that skipped this
     * check, and the browser revalidates every reuse, so a revoked access takes
     * effect at once (a matching `If-None-Match` costs a `304` answered without
     * reading the object — the ETag is the never-reused key, so no backend I/O).
     * Receives the requested key for per-screenshot decisions.
     */
    authorize?: ((request: Request, target: ScreenshotServeRequestTarget) => boolean | Promise<boolean>) | undefined;
    /**
     * `Cache-Control` of the responses when there is no `authorize`. Defaults to
     * `public, max-age=31536000, immutable`: a key names the same bytes forever,
     * so any cache may keep a screenshot, but `delete` cannot reach those
     * copies. Shorten it (e.g. `public, max-age=86400`) when a deleted
     * screenshot must stop being served sooner, such as for erasure requests: a
     * revalidation reads the object, so a deleted one answers `404`.
     * Printable ASCII on one line, checked even with `authorize`, whose
     * responses stay `private, no-cache` whatever this says.
     */
    cacheControl?: string | undefined;
    /**
     * Namespace served: only keys `<keyPrefix><hex>.<ext>` are read, anything
     * else answers `404`. Use the `keyPrefix` given to `createScreenshotStorage`
     * (defaults to the same `siteping-`), so applications sharing a directory or
     * bucket under distinct prefixes cannot read each other's screenshots
     * through this handler.
     */
    keyPrefix?: string | undefined;
}
/**
 * `GET` handler serving screenshots from backends without their own public
 * URL (filesystem, database, memory). Mount it on the path the backend's
 * `publicBaseUrl` points at, taking the key from the last path segment:
 *
 * ```ts
 * // app/api/siteping/screenshots/[key]/route.ts
 * export const { GET } = createScreenshotServeHandler(objectStore);
 * ```
 *
 * Only keys generated by `createScreenshotStorage` under `keyPrefix` are
 * served, so the handler can neither read arbitrary paths nor another
 * namespace sharing the backend. Every response is sandboxed
 * (`Content-Security-Policy: default-src 'none'; sandbox`) and `nosniff`, and
 * only an inert image type is served inline: anything else a backend holds
 * (an SVG, `text/html`, a missing type) is sent as an
 * `application/octet-stream` attachment, so a stored object can never act as
 * a document of the application's origin.
 */
declare function createScreenshotServeHandler(objectStore: ScreenshotObjectStore, { authorize, cacheControl, keyPrefix, }?: ScreenshotServeHandlerOptions): {
    GET: (request: Request) => Promise<Response>;
};

export { InvalidScreenshotError, ObjectStoreRequestError, ScreenshotObjectStore, createPublicUrlMapping, createScreenshotServeHandler, createScreenshotStorage, isInvalidScreenshotError, isObjectStoreRequestError };
export type { ScreenshotServeHandlerOptions, ScreenshotServeRequestTarget, ScreenshotStorageLogger, ScreenshotStorageOptions, UncertainUploadHook };
