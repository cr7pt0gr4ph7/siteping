import { S as ScreenshotObjectStore } from './object-store-Y1EAvwfF.cjs';

interface CloudflareImagesObjectStoreOptions {
    /** Cloudflare account id (API calls). */
    accountId: string;
    /** API token with the `Cloudflare Images: Edit` permission. */
    apiToken: string;
    /** Account hash of the delivery URLs (`imagedelivery.net/<hash>/…`), shown in the Images dashboard. */
    accountHash: string;
    /** Variant the widget renders. Defaults to `public`. */
    variant?: string | undefined;
    /** Delivery URL root — set it when serving Images from a custom domain (`https://example.com/cdn-cgi/imagedelivery`). */
    deliveryBaseUrl?: string | undefined;
    fetch?: typeof fetch | undefined;
    /** Budget of each call in milliseconds, retries and response body included: an integer from 1 to 2147483647. Defaults to 5000. */
    timeoutMs?: number | undefined;
}
/**
 * Screenshots on Cloudflare Images. Each object is uploaded under its
 * generated key as the custom image id, so the delivery URL is known before
 * the upload completes.
 */
declare function createCloudflareImagesObjectStore({ accountId, apiToken, accountHash, variant, deliveryBaseUrl, fetch, timeoutMs, }: CloudflareImagesObjectStoreOptions): ScreenshotObjectStore;

export { ScreenshotObjectStore, createCloudflareImagesObjectStore };
export type { CloudflareImagesObjectStoreOptions };
