"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/backends/cloudflare-images.ts
var cloudflare_images_exports = {};
__export(cloudflare_images_exports, {
  createCloudflareImagesObjectStore: () => createCloudflareImagesObjectStore
});
module.exports = __toCommonJS(cloudflare_images_exports);

// src/constants/cloudflare-images.ts
var CLOUDFLARE_API_BASE_URL = "https://api.cloudflare.com/client/v4";
var CLOUDFLARE_IMAGES_DELIVERY_BASE_URL = "https://imagedelivery.net";
var CLOUDFLARE_IMAGES_DEFAULT_VARIANT = "public";
var CLOUDFLARE_IMAGES_UPLOAD_FIELDS = {
  file: "file",
  id: "id"
};

// src/constants/http.ts
var OBJECT_STORE_REQUEST_TIMEOUT_MS = 5e3;
var OBJECT_STORE_REQUEST_MAX_ATTEMPTS = 3;
var OBJECT_STORE_RETRY_BASE_DELAY_MS = 100;
var TIMER_MAX_DELAY_MS = 2147483647;
var HTTP_STATUS_NOT_FOUND = 404;
var HTTP_STATUS_TOO_MANY_REQUESTS = 429;

// ../core/src/deep-link.ts
function parseHttpUrl(url, base) {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

// src/core/base-url.ts
function trimTrailingSlashes(value) {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") end--;
  return value.slice(0, end);
}
function normalizeBaseUrl(value, option) {
  const url = parseHttpUrl(value);
  if (!url) throw new Error(`[siteping] ${option} must be an absolute http(s) URL`);
  if (url.username || url.password) {
    throw new Error(`[siteping] ${option} must not contain credentials (user:password@)`);
  }
  if (value.includes("?") || value.includes("#")) {
    throw new Error(`[siteping] ${option} must not contain a query or a fragment (? or #)`);
  }
  return trimTrailingSlashes(`${url.origin}${url.pathname}`);
}
function isLoopbackHostname(hostname) {
  return hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1" || hostname === "[::1]";
}
function warnUnlessHttps(base, option) {
  if (base.startsWith("https://") || isLoopbackHostname(new URL(base).hostname)) return;
  console.warn(
    `[siteping] ${option} "${base}" is neither https nor on this machine: the widget's panel will not show its screenshots, and a dashboard served over https blocks them as mixed content.`
  );
}

// src/constants/errors.ts
var SCREENSHOT_UPLOAD_REJECTED_CODE = "SCREENSHOT_UPLOAD_REJECTED";
var OBJECT_STORE_REQUEST_FAILED_CODE = "OBJECT_STORE_REQUEST_FAILED";

// src/core/object-store.ts
var ScreenshotUploadRejectedError = class extends Error {
  code = SCREENSHOT_UPLOAD_REJECTED_CODE;
  constructor(message, options) {
    super(message, options);
    this.name = "ScreenshotUploadRejectedError";
  }
};

// src/core/http.ts
var ObjectStoreRequestError = class extends Error {
  constructor(backend, method, path, status, options) {
    super(`[siteping] ${backend} ${method} ${path} failed${status === null ? "" : ` with status ${status}`}`, options);
    this.backend = backend;
    this.method = method;
    this.path = path;
    this.status = status;
    this.name = "ObjectStoreRequestError";
  }
  backend;
  method;
  path;
  status;
  code = OBJECT_STORE_REQUEST_FAILED_CODE;
};
var HTTP_SERVER_ERROR_MIN = 500;
async function sendBackendRequest({
  backend,
  url,
  init,
  fetch: fetchImplementation,
  timeoutMs = OBJECT_STORE_REQUEST_TIMEOUT_MS,
  idempotent,
  acceptStatuses = [],
  isUpload = false,
  describeError
}) {
  const method = init.method ?? "GET";
  const deadline = Date.now() + timeoutMs;
  const signal = AbortSignal.timeout(timeoutMs);
  let mayHaveStored = false;
  for (let attempt = 1; ; attempt++) {
    let response;
    let networkError;
    try {
      response = await fetchImplementation(url, { ...init, signal });
    } catch (error) {
      networkError = error;
    }
    if (response && (response.ok || acceptStatuses.includes(response.status))) return response;
    const status = response?.status ?? null;
    const failure = new ObjectStoreRequestError(backend, method, url.pathname, status, {
      cause: response ? describeError(await response.text().catch(() => "")) : networkError
    });
    const transient = status === null || status >= HTTP_SERVER_ERROR_MIN;
    mayHaveStored ||= transient;
    if (attempt < OBJECT_STORE_REQUEST_MAX_ATTEMPTS && (status === HTTP_STATUS_TOO_MANY_REQUESTS || idempotent && transient)) {
      const delay = retryDelayMs(attempt, response);
      if (Date.now() + delay < deadline) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
    }
    if (isUpload && !mayHaveStored) {
      throw new ScreenshotUploadRejectedError(failure.message, { cause: failure });
    }
    throw failure;
  }
}
function retryDelayMs(attempt, response) {
  const retryAfter = response?.headers.get("retry-after")?.trim();
  if (retryAfter) {
    if (/^\d+$/.test(retryAfter)) return Number(retryAfter) * 1e3;
    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  }
  return Math.random() * OBJECT_STORE_RETRY_BASE_DELAY_MS * 2 ** (attempt - 1);
}

// src/core/option-checks.ts
function assertTimeoutMs(factory, timeoutMs) {
  if (timeoutMs !== void 0 && !(Number.isInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= TIMER_MAX_DELAY_MS)) {
    throw new Error(
      `[siteping] ${factory}: timeoutMs must be an integer number of milliseconds from 1 to ${TIMER_MAX_DELAY_MS}, got ${String(timeoutMs)}`
    );
  }
}
function assertRequiredString(factory, option, value) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`[siteping] ${factory}: ${option} is required (a non-empty string)`);
  }
}
function assertPathSegment(factory, option, value) {
  assertRequiredString(factory, option, value);
  if (/[/?#%\\\s]/.test(value)) {
    throw new Error(
      `[siteping] ${factory}: ${option} must be a single URL path segment (no /, ?, #, %, \\ or whitespace)`
    );
  }
}

// src/core/safe-decode-uri-component.ts
function safeDecodeURIComponent(encoded) {
  try {
    return decodeURIComponent(encoded);
  } catch (error) {
    if (error instanceof URIError) return null;
    throw error;
  }
}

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
//# sourceMappingURL=cloudflare-images.cjs.map