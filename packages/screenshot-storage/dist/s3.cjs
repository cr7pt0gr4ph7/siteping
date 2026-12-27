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

// src/backends/s3.ts
var s3_exports = {};
__export(s3_exports, {
  createS3ObjectStore: () => createS3ObjectStore
});
module.exports = __toCommonJS(s3_exports);

// src/constants/http.ts
var OBJECT_STORE_REQUEST_TIMEOUT_MS = 5e3;
var OBJECT_STORE_REQUEST_MAX_ATTEMPTS = 3;
var OBJECT_STORE_RETRY_BASE_DELAY_MS = 100;
var TIMER_MAX_DELAY_MS = 2147483647;
var HTTP_STATUS_NOT_FOUND = 404;
var HTTP_STATUS_FORBIDDEN = 403;
var HTTP_STATUS_TOO_MANY_REQUESTS = 429;

// src/constants/s3.ts
var SIGV4_ALGORITHM = "AWS4-HMAC-SHA256";
var S3_SERVICE = "s3";
var SIGV4_SCOPE_TERMINATOR = "aws4_request";
var S3_DEFAULT_REGION = "auto";
var S3_ACCESS_DENIED_ERROR_CODE = "AccessDenied";
var S3_ERROR_CODE_PATTERN = /<Code>\s*([^<\s]+)\s*<\/Code>/;
var S3_ERROR_MESSAGE_PATTERN = /<Message>([^<]*)<\/Message>/;

// src/constants/screenshots.ts
var KEY_RANDOM_BYTES = 16;
var IMAGE_CONTENT_TYPE_SOURCE = "image/[a-z0-9.+-]+";
var IMAGE_CONTENT_TYPE_PATTERN = new RegExp(`^${IMAGE_CONTENT_TYPE_SOURCE}$`, "i");
var IMAGE_DATA_URL_PATTERN = new RegExp(`^data:(${IMAGE_CONTENT_TYPE_SOURCE});base64,([a-z0-9+/=\\s]+)$`, "i");
var DEFAULT_SERVED_SCREENSHOT_CACHE_CONTROL = "public, max-age=31536000, immutable";
var KEY_PREFIX_SOURCE = "[a-z0-9_-]{0,64}";
var KEY_RANDOM_SOURCE = `[a-f0-9]{${KEY_RANDOM_BYTES * 2}}`;
var KEY_EXTENSION_SOURCE = "[a-z0-9]{1,10}";
var KEY_PREFIX_PATTERN = new RegExp(`^${KEY_PREFIX_SOURCE}$`);
var KEY_EXTENSION_PATTERN = new RegExp(`^${KEY_EXTENSION_SOURCE}$`);
var GENERATED_KEY_SUFFIX_PATTERN = new RegExp(`^${KEY_RANDOM_SOURCE}\\.${KEY_EXTENSION_SOURCE}$`);
var GENERATED_KEY_PATTERN = new RegExp(`^${KEY_PREFIX_SOURCE}${KEY_RANDOM_SOURCE}\\.${KEY_EXTENSION_SOURCE}$`);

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
function assertHeaderValue(factory, option, value) {
  assertRequiredString(factory, option, value);
  if (/[^\x20-\x7e]/.test(value)) {
    throw new Error(
      `[siteping] ${factory}: ${option} must be printable ASCII (no line break, tab or other control character, no non-ASCII character)`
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

// src/core/public-url.ts
function createPublicUrlMapping(publicBaseUrl) {
  const base = normalizeBaseUrl(publicBaseUrl, "publicBaseUrl");
  warnUnlessHttps(base, "publicBaseUrl");
  return {
    urlFor: (key) => `${base}/${encodeURIComponent(key)}`,
    keyFromUrl: (url) => {
      if (!url.startsWith(`${base}/`)) return null;
      const key = safeDecodeURIComponent(url.slice(base.length + 1));
      return key !== null && key.length > 0 && !key.includes("/") ? key : null;
    }
  };
}

// src/backends/sigv4.ts
var textEncoder = new TextEncoder();
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(data) {
  const bytes = typeof data === "string" ? textEncoder.encode(data) : data;
  return toHex(await crypto.subtle.digest("SHA-256", bytes));
}
async function hmac(key, message) {
  const cryptoKey = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", cryptoKey, textEncoder.encode(message));
}
function encodeRfc3986(value) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
}
function canonicalUri(url) {
  return url.pathname.split("/").map((segment) => encodeRfc3986(decodeURIComponent(segment))).join("/");
}
function canonicalQuery(url) {
  return [...url.searchParams.entries()].map(([key, value]) => [encodeRfc3986(key), encodeRfc3986(value)]).sort(([keyA, valueA], [keyB, valueB]) => keyA === keyB ? valueA < valueB ? -1 : 1 : keyA < keyB ? -1 : 1).map(([key, value]) => `${key}=${value}`).join("&");
}
function toAmzDate(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
async function signS3Request(request, credentials, region, signingDate) {
  const amzDate = toAmzDate(signingDate);
  const dateStamp = amzDate.slice(0, 8);
  const headers = {
    ...Object.fromEntries(Object.entries(request.headers).map(([name, value]) => [name.toLowerCase(), value])),
    host: request.url.host,
    "x-amz-content-sha256": request.payloadHash,
    "x-amz-date": amzDate,
    ...credentials.sessionToken ? { "x-amz-security-token": credentials.sessionToken } : {}
  };
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${String(headers[name]).trim().replace(/\s+/g, " ")}
`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    request.method.toUpperCase(),
    canonicalUri(request.url),
    canonicalQuery(request.url),
    canonicalHeaders,
    signedHeaders,
    request.payloadHash
  ].join("\n");
  const scope = `${dateStamp}/${region}/${S3_SERVICE}/${SIGV4_SCOPE_TERMINATOR}`;
  const stringToSign = [SIGV4_ALGORITHM, amzDate, scope, await sha256Hex(canonicalRequest)].join("\n");
  const dateKey = await hmac(textEncoder.encode(`AWS4${credentials.secretAccessKey}`), dateStamp);
  const regionKey = await hmac(dateKey, region);
  const serviceKey = await hmac(regionKey, S3_SERVICE);
  const signingKey = await hmac(serviceKey, SIGV4_SCOPE_TERMINATOR);
  const signature = toHex(await hmac(signingKey, stringToSign));
  const { host: _host, ...sendableHeaders } = headers;
  return {
    ...sendableHeaders,
    authorization: `${SIGV4_ALGORITHM} Credential=${credentials.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  };
}

// src/backends/s3.ts
function isAccessDeniedError(errorBody) {
  return S3_ERROR_CODE_PATTERN.exec(errorBody)?.[1] === S3_ACCESS_DENIED_ERROR_CODE;
}
function describeS3Error(errorBody) {
  const code = S3_ERROR_CODE_PATTERN.exec(errorBody)?.[1];
  if (code === void 0) return void 0;
  const message = S3_ERROR_MESSAGE_PATTERN.exec(errorBody)?.[1]?.trim();
  return message ? `${code}: ${message}` : code;
}
function createS3ObjectStore({
  endpoint,
  bucket,
  region = S3_DEFAULT_REGION,
  publicBaseUrl,
  accessKeyId,
  secretAccessKey,
  sessionToken,
  fetch = globalThis.fetch,
  timeoutMs,
  now = () => /* @__PURE__ */ new Date(),
  treatAccessDeniedAsMissing = false,
  cacheControl = DEFAULT_SERVED_SCREENSHOT_CACHE_CONTROL
}) {
  const factory = "createS3ObjectStore";
  assertRequiredString(factory, "bucket", bucket);
  assertRequiredString(factory, "region", region);
  assertRequiredString(factory, "accessKeyId", accessKeyId);
  assertRequiredString(factory, "secretAccessKey", secretAccessKey);
  assertTimeoutMs(factory, timeoutMs);
  assertHeaderValue(factory, "cacheControl", cacheControl);
  const credentials = { accessKeyId, secretAccessKey, ...sessionToken ? { sessionToken } : {} };
  const endpointBase = normalizeBaseUrl(endpoint, "endpoint");
  if (new URL(endpointBase).pathname.endsWith(`/${encodeRfc3986(bucket)}`)) {
    console.warn(
      `[siteping] endpoint ends with the bucket name "${bucket}": objects would be stored under "${bucket}/<key>", not where publicBaseUrl reads them \u2014 remove the bucket from endpoint`
    );
  }
  const getMissingStatuses = treatAccessDeniedAsMissing ? [HTTP_STATUS_NOT_FOUND, HTTP_STATUS_FORBIDDEN] : [HTTP_STATUS_NOT_FOUND];
  const objectUrl = (key) => new URL(`${endpointBase}/${encodeRfc3986(bucket)}/${encodeRfc3986(key)}`);
  const send = async (method, key, options = {}) => {
    const url = objectUrl(key);
    const headers = await signS3Request(
      { method, url, headers: options.headers ?? {}, payloadHash: await sha256Hex(options.body ?? new Uint8Array()) },
      credentials,
      region,
      now()
    );
    return sendBackendRequest({
      backend: "S3",
      url,
      init: {
        method,
        headers: { ...options.unsignedHeaders, ...headers },
        ...options.body ? { body: options.body } : {}
      },
      fetch,
      ...timeoutMs === void 0 ? {} : { timeoutMs },
      // A PUT sends the same bytes under the same fresh key: repeating it stores the same object.
      idempotent: true,
      ...options.acceptStatuses ? { acceptStatuses: options.acceptStatuses } : {},
      ...options.isUpload ? { isUpload: true } : {},
      describeError: describeS3Error
    });
  };
  return {
    name: "S3",
    ...createPublicUrlMapping(publicBaseUrl),
    async put({ key, bytes, contentType }) {
      await send("PUT", key, {
        body: bytes,
        headers: { "content-type": contentType },
        unsignedHeaders: { "cache-control": cacheControl },
        isUpload: true
      });
    },
    async remove(key) {
      await send("DELETE", key, { acceptStatuses: [HTTP_STATUS_NOT_FOUND] });
    },
    // Lets a private bucket be served through createScreenshotServeHandler.
    async get(key) {
      const response = await send("GET", key, { acceptStatuses: getMissingStatuses });
      if (response.status === HTTP_STATUS_NOT_FOUND) return null;
      const failure = (cause) => new ObjectStoreRequestError("S3", "GET", objectUrl(key).pathname, response.status, { cause });
      const read = (body) => body.catch((cause) => {
        throw failure(cause);
      });
      if (response.status === HTTP_STATUS_FORBIDDEN) {
        const errorBody = await read(response.text());
        if (isAccessDeniedError(errorBody)) return null;
        throw failure(describeS3Error(errorBody));
      }
      return {
        bytes: new Uint8Array(await read(response.arrayBuffer())),
        contentType: response.headers.get("content-type") ?? "application/octet-stream"
      };
    }
  };
}
//# sourceMappingURL=s3.cjs.map