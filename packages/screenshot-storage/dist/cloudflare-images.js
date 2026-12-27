import {
  assertPathSegment,
  assertRequiredString,
  assertTimeoutMs
} from "./chunk-PHQTMFTE.js";
import {
  HTTP_STATUS_NOT_FOUND,
  sendBackendRequest
} from "./chunk-WP4ENUYO.js";
import {
  normalizeBaseUrl,
  safeDecodeURIComponent,
  warnUnlessHttps
} from "./chunk-O6NHTIHG.js";

// src/constants/cloudflare-images.ts
var CLOUDFLARE_API_BASE_URL = "https://api.cloudflare.com/client/v4";
var CLOUDFLARE_IMAGES_DELIVERY_BASE_URL = "https://imagedelivery.net";
var CLOUDFLARE_IMAGES_DEFAULT_VARIANT = "public";
var CLOUDFLARE_IMAGES_UPLOAD_FIELDS = {
  file: "file",
  id: "id"
};

// src/backends/cloudflare-images.ts
function describeCloudflareError(body) {
  try {
    const { errors } = JSON.parse(body);
    return Array.isArray(errors) && errors.length > 0 ? errors.map(({ code, message }) => `${String(code)}: ${String(message)}`).join("; ") : void 0;
  } catch {
    return void 0;
  }
}
function createCloudflareImagesObjectStore({
  accountId,
  apiToken,
  accountHash,
  variant = CLOUDFLARE_IMAGES_DEFAULT_VARIANT,
  deliveryBaseUrl = CLOUDFLARE_IMAGES_DELIVERY_BASE_URL,
  fetch = globalThis.fetch,
  timeoutMs
}) {
  const factory = "createCloudflareImagesObjectStore";
  assertRequiredString(factory, "accountId", accountId);
  assertRequiredString(factory, "apiToken", apiToken);
  assertPathSegment(factory, "accountHash", accountHash);
  assertPathSegment(factory, "variant", variant);
  assertTimeoutMs(factory, timeoutMs);
  const imagesUrl = `${CLOUDFLARE_API_BASE_URL}/accounts/${encodeURIComponent(accountId)}/images/v1`;
  const deliveryBase = normalizeBaseUrl(deliveryBaseUrl, "deliveryBaseUrl");
  warnUnlessHttps(deliveryBase, "deliveryBaseUrl");
  const deliveryPrefix = `${deliveryBase}/${accountHash}/`;
  const authorization = { Authorization: `Bearer ${apiToken}` };
  const request = (url, init, extra) => sendBackendRequest({
    backend: "Cloudflare Images",
    url,
    init,
    fetch,
    ...timeoutMs === void 0 ? {} : { timeoutMs },
    ...extra,
    describeError: describeCloudflareError
  });
  return {
    name: "Cloudflare Images",
    urlFor: (key) => `${deliveryPrefix}${encodeURIComponent(key)}/${variant}`,
    keyFromUrl(url) {
      if (!url.startsWith(deliveryPrefix)) return null;
      const [key, deliveredVariant, ...rest] = url.slice(deliveryPrefix.length).split("/");
      return key && deliveredVariant && rest.length === 0 ? safeDecodeURIComponent(key) : null;
    },
    async put({ key, bytes, contentType }) {
      const form = new FormData();
      form.append(CLOUDFLARE_IMAGES_UPLOAD_FIELDS.file, new Blob([bytes], { type: contentType }), key);
      form.append(CLOUDFLARE_IMAGES_UPLOAD_FIELDS.id, key);
      await request(
        new URL(imagesUrl),
        { method: "POST", headers: authorization, body: form },
        { idempotent: false, isUpload: true }
      );
    },
    async remove(key) {
      await request(
        new URL(`${imagesUrl}/${encodeURIComponent(key)}`),
        { method: "DELETE", headers: authorization },
        { idempotent: true, acceptStatuses: [HTTP_STATUS_NOT_FOUND] }
      );
    }
  };
}
export {
  createCloudflareImagesObjectStore
};
//# sourceMappingURL=cloudflare-images.js.map