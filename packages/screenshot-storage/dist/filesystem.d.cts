/** A stored screenshot. */
interface ScreenshotObject {
    key: string;
    /** Backed by a plain `ArrayBuffer` so it is a valid `BodyInit` / `BlobPart`. */
    bytes: Uint8Array<ArrayBuffer>;
    contentType: string;
}
/**
 * Where screenshot bytes live — the port every backend implements (Cloudflare
 * Images, an S3-compatible bucket, the local filesystem, a database table,
 * memory, or anything else).
 *
 * `createScreenshotStorage` owns everything backend-agnostic (data URL
 * validation, key generation, upload recovery, URL ↔ key mapping calls);
 * a backend only moves bytes.
 */
interface ScreenshotObjectStore {
    /** Backend name, used in error messages. */
    readonly name: string;
    /** Store the object under `key`. Keys are generated, unique and safe in paths and URLs. */
    put(object: ScreenshotObject): Promise<void>;
    /** Delete the object. Must succeed when it is already absent. */
    remove(key: string): Promise<void>;
    /** URL the widget renders for `key` — known before the upload finishes. */
    urlFor(key: string): string;
    /** Key behind a URL this store produced, or `null` for any other URL. */
    keyFromUrl(url: string): string | null;
    /**
     * Read an object back. Required only by backends without their own public
     * URL (filesystem, database, memory), served through `createScreenshotServeHandler`.
     */
    get?(key: string): Promise<Omit<ScreenshotObject, "key"> | null>;
}

interface FilesystemObjectStoreOptions {
    /** Directory the screenshots are written to (created when missing). */
    directory: string;
    /** Where `createScreenshotServeHandler` is mounted, e.g. `https://app.example.com/api/siteping/screenshots`. */
    publicBaseUrl: string;
}
/**
 * Screenshots as files on the local disk (Node.js). Serve them with
 * `createScreenshotServeHandler`, or point `publicBaseUrl` at a static file
 * server for `directory`. Not suited to serverless platforms with ephemeral disks.
 *
 * Each screenshot `<key>` is stored with a `<key>.content-type` sidecar holding
 * its content type, so any type allowed by `createScreenshotStorage` is served
 * back with the type it was uploaded with.
 */
declare function createFilesystemObjectStore({ directory, publicBaseUrl, }: FilesystemObjectStoreOptions): ScreenshotObjectStore;

export { createFilesystemObjectStore };
export type { FilesystemObjectStoreOptions, ScreenshotObjectStore };
