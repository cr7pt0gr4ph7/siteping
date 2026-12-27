import { S as ScreenshotObjectStore } from './object-store-Y1EAvwfF.cjs';

interface SigV4Credentials {
    accessKeyId: string;
    secretAccessKey: string;
    /** Temporary credentials (STS). */
    sessionToken?: string | undefined;
}

interface S3ObjectStoreOptions extends SigV4Credentials {
    /**
     * S3 API endpoint, without the bucket: `https://s3.<region>.amazonaws.com`,
     * `https://<account>.r2.cloudflarestorage.com` (`<account>.eu.r2…` for the
     * EU jurisdiction), `https://s3.<region>.backblazeb2.com`, your MinIO URL…
     */
    endpoint: string;
    bucket: string;
    /** Signing region. Defaults to `auto` (Cloudflare R2); use the bucket's region on AWS and B2. */
    region?: string | undefined;
    /**
     * Public URL objects are read from: the bucket's public domain, a CDN in
     * front of it, or `createScreenshotServeHandler` when the bucket is private.
     * An absolute URL, https in production: the widget's panel only shows
     * https screenshots, and plain http ones on this machine.
     */
    publicBaseUrl: string;
    fetch?: typeof fetch | undefined;
    /** Budget of each call in milliseconds, retries and response body included: an integer from 1 to 2147483647. Defaults to 5000. */
    timeoutMs?: number | undefined;
    /**
     * Clock read once per request to sign it (`x-amz-date` and credential scope).
     * Defaults to the host clock; supply a corrected one when the host clock is
     * skewed, since S3 rejects signatures more than a few minutes off.
     */
    now?: (() => Date) | undefined;
    /**
     * Read a `403 AccessDenied` on GET as a missing object. Enable it when the
     * credentials have `s3:GetObject` but not `s3:ListBucket` (a common
     * least-privilege IAM policy): S3 then answers a missing key with
     * `403 AccessDenied` instead of `404 NoSuchKey`, so the serve handler would
     * return `500` instead of `404`. Only the `AccessDenied` code is mapped —
     * credential failures (`SignatureDoesNotMatch`, `InvalidAccessKeyId`,
     * `ExpiredToken`, `RequestTimeTooSkewed`…) still throw. Trade-off: a policy
     * that also lacks `s3:GetObject` then shows as `404` rather than failing.
     * Deletes need no mapping (S3 answers `204` for a missing key). Defaults to `false`.
     */
    treatAccessDeniedAsMissing?: boolean | undefined;
    /**
     * `Cache-Control` stored with each object, which a public bucket and a CDN
     * in front of it send with the screenshot. Defaults to
     * `public, max-age=31536000, immutable`: a key is never reused, so any cache
     * may keep it, but `delete` cannot reach those copies. Shorten it (e.g.
     * `public, max-age=86400`) when a deleted screenshot must stop being served
     * sooner, such as for erasure requests. Written into each object at upload:
     * a change only applies to later uploads. Printable ASCII on one line. A
     * private bucket served by `createScreenshotServeHandler` answers with the
     * handler's `cacheControl` instead.
     */
    cacheControl?: string | undefined;
}
/**
 * Screenshots in any S3-compatible bucket — AWS S3, Cloudflare R2, Backblaze
 * B2, MinIO, DigitalOcean Spaces… Requests are signed with SigV4 over
 * WebCrypto, so no AWS SDK is needed and it runs on edge runtimes too.
 * Uses path-style URLs (`<endpoint>/<bucket>/<key>`), supported by all of them.
 */
declare function createS3ObjectStore({ endpoint, bucket, region, publicBaseUrl, accessKeyId, secretAccessKey, sessionToken, fetch, timeoutMs, now, treatAccessDeniedAsMissing, cacheControl, }: S3ObjectStoreOptions): ScreenshotObjectStore;

export { ScreenshotObjectStore, createS3ObjectStore };
export type { S3ObjectStoreOptions };
