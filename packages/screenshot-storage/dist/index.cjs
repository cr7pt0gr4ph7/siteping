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

// src/index.ts
var src_exports = {};
__export(src_exports, {
  InvalidScreenshotError: () => InvalidScreenshotError,
  ObjectStoreRequestError: () => ObjectStoreRequestError,
  ScreenshotUploadRejectedError: () => ScreenshotUploadRejectedError,
  createPublicUrlMapping: () => createPublicUrlMapping,
  createScreenshotServeHandler: () => createScreenshotServeHandler,
  createScreenshotStorage: () => createScreenshotStorage,
  isInvalidScreenshotError: () => isInvalidScreenshotError,
  isObjectStoreRequestError: () => isObjectStoreRequestError,
  isScreenshotUploadRejected: () => isScreenshotUploadRejected,
  isScreenshotUploadRejectedError: () => isScreenshotUploadRejectedError
});
module.exports = __toCommonJS(src_exports);

// src/constants/errors.ts
var SCREENSHOT_UPLOAD_REJECTED_CODE = "SCREENSHOT_UPLOAD_REJECTED";
var OBJECT_STORE_REQUEST_FAILED_CODE = "OBJECT_STORE_REQUEST_FAILED";
var INVALID_SCREENSHOT_CODE = "INVALID_SCREENSHOT";

// src/constants/screenshots.ts
var DEFAULT_ALLOWED_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp"];
var ACTIVE_IMAGE_SUBTYPE_PATTERN = /svg|xml/;
var DOWNLOAD_ONLY_CONTENT_TYPE = "application/octet-stream";
var DEFAULT_MAX_SCREENSHOT_BYTES = 1125e3;
var UNCERTAIN_UPLOAD_RECLAIM_TIMEOUT_MS = 2e3;
var DEFAULT_KEY_PREFIX = "siteping-";
var KEY_RANDOM_BYTES = 16;
var BASE64_BYTES_PER_GROUP = 3;
var BASE64_CHARACTERS_PER_GROUP = 4;
var DATA_URL_HEADER_MAX_LENGTH = 128;
var BASE64_LINE_LENGTH = 76;
var BASE64_LINE_BREAK_LENGTH = 2;
var IMAGE_CONTENT_TYPE_SOURCE = "image/[a-z0-9.+-]+";
var IMAGE_CONTENT_TYPE_PATTERN = new RegExp(`^${IMAGE_CONTENT_TYPE_SOURCE}$`, "i");
var IMAGE_DATA_URL_PATTERN = new RegExp(`^data:(${IMAGE_CONTENT_TYPE_SOURCE});base64,([a-z0-9+/=\\s]+)$`, "i");
var CONTENT_TYPE_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico"
};
var SERVED_SCREENSHOT_CONTENT_SECURITY_POLICY = "default-src 'none'; sandbox";
var DEFAULT_SERVED_SCREENSHOT_CACHE_CONTROL = "public, max-age=31536000, immutable";
var AUTHORIZED_SERVED_SCREENSHOT_CACHE_CONTROL = "private, no-cache";
var KEY_PREFIX_SOURCE = "[a-z0-9_-]{0,64}";
var KEY_RANDOM_SOURCE = `[a-f0-9]{${KEY_RANDOM_BYTES * 2}}`;
var KEY_EXTENSION_SOURCE = "[a-z0-9]{1,10}";
var KEY_PREFIX_PATTERN = new RegExp(`^${KEY_PREFIX_SOURCE}$`);
var KEY_EXTENSION_PATTERN = new RegExp(`^${KEY_EXTENSION_SOURCE}$`);
var GENERATED_KEY_SUFFIX_PATTERN = new RegExp(`^${KEY_RANDOM_SOURCE}\\.${KEY_EXTENSION_SOURCE}$`);
var GENERATED_KEY_PATTERN = new RegExp(`^${KEY_PREFIX_SOURCE}${KEY_RANDOM_SOURCE}\\.${KEY_EXTENSION_SOURCE}$`);

// src/core/error-code.ts
function hasErrorCode(error, code) {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}

// src/core/data-url.ts
var InvalidScreenshotError = class extends Error {
  code = INVALID_SCREENSHOT_CODE;
  constructor(reason) {
    super(`[siteping] screenshot rejected: ${reason}`);
    this.name = "InvalidScreenshotError";
  }
};
function isInvalidScreenshotError(error) {
  return hasErrorCode(error, INVALID_SCREENSHOT_CODE);
}
function assertMaxBytes(maxBytes) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new Error(
      `[siteping] createScreenshotStorage: maxBytes must be a positive integer number of bytes, got ${String(maxBytes)}`
    );
  }
}
function normalizeContentTypes(allowedContentTypes) {
  return Object.freeze(allowedContentTypes.map((contentType) => contentType.trim().toLowerCase()));
}
function assertParsableContentTypes(allowedContentTypes) {
  for (const contentType of allowedContentTypes) {
    if (!IMAGE_CONTENT_TYPE_PATTERN.test(contentType)) {
      throw new Error(
        `[siteping] createScreenshotStorage: allowed content type "${contentType}" does not match ${IMAGE_CONTENT_TYPE_PATTERN.source}: no image data URL can carry it \u2014 drop it from allowedContentTypes`
      );
    }
  }
}
function maxBase64Length(maxBytes) {
  return Math.ceil(maxBytes / BASE64_BYTES_PER_GROUP) * BASE64_CHARACTERS_PER_GROUP;
}
function maxDataUrlLength(maxBytes) {
  const payloadLength = maxBase64Length(maxBytes);
  const lineBreaksLength = Math.ceil(payloadLength / BASE64_LINE_LENGTH) * BASE64_LINE_BREAK_LENGTH;
  return DATA_URL_HEADER_MAX_LENGTH + payloadLength + lineBreaksLength;
}
function decodeBase64(payload) {
  const binary = atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
function decodeImageDataUrl(dataUrl, limits) {
  if (dataUrl.length > maxDataUrlLength(limits.maxBytes)) {
    throw new InvalidScreenshotError(
      `data URL of ${dataUrl.length} characters exceeds the ${limits.maxBytes}-byte limit`
    );
  }
  const match = IMAGE_DATA_URL_PATTERN.exec(dataUrl);
  if (!match?.[1] || !match[2]) throw new InvalidScreenshotError("not a base64 image data URL");
  const contentType = match[1].toLowerCase();
  if (!limits.allowedContentTypes.includes(contentType)) {
    throw new InvalidScreenshotError(`content type ${contentType} is not allowed`);
  }
  const payload = match[2].replace(/\s/g, "");
  if (payload.length > maxBase64Length(limits.maxBytes)) {
    throw new InvalidScreenshotError(
      `base64 payload of ${payload.length} characters exceeds the ${limits.maxBytes}-byte limit`
    );
  }
  let bytes;
  try {
    bytes = decodeBase64(payload);
  } catch {
    throw new InvalidScreenshotError("invalid base64 payload");
  }
  if (bytes.length === 0) throw new InvalidScreenshotError("empty image");
  if (bytes.length > limits.maxBytes) {
    throw new InvalidScreenshotError(`${bytes.length} bytes exceeds the ${limits.maxBytes}-byte limit`);
  }
  return { contentType, bytes };
}

// src/core/object-store.ts
var ScreenshotUploadRejectedError = class extends Error {
  code = SCREENSHOT_UPLOAD_REJECTED_CODE;
  constructor(message, options) {
    super(message, options);
    this.name = "ScreenshotUploadRejectedError";
  }
};
function isScreenshotUploadRejectedError(error) {
  return hasErrorCode(error, SCREENSHOT_UPLOAD_REJECTED_CODE);
}
function isScreenshotUploadRejected(error) {
  return isScreenshotUploadRejectedError(error);
}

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
function isObjectStoreRequestError(error) {
  return hasErrorCode(error, OBJECT_STORE_REQUEST_FAILED_CODE);
}

// ../core/src/deep-link.ts
function parseHttpUrl(url, base) {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

// ../core/src/logger.ts
function warnSafely(logger, message, context) {
  try {
    Promise.resolve(logger.warn(message, context)).catch(() => {
    });
  } catch {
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

// src/core/active-content.ts
function inertImageContentType(contentType) {
  const mediaType = (contentType.split(";")[0] ?? "").trim().toLowerCase();
  if (!IMAGE_CONTENT_TYPE_PATTERN.test(mediaType)) return null;
  return ACTIVE_IMAGE_SUBTYPE_PATTERN.test(mediaType.slice("image/".length)) ? null : mediaType;
}
function assertInertContentTypes(allowedContentTypes) {
  for (const contentType of allowedContentTypes) {
    if (inertImageContentType(contentType) === null) {
      throw new Error(
        `[siteping] createScreenshotStorage: allowed content type "${contentType}" is an active format that can run scripts when opened directly \u2014 drop it from allowedContentTypes (screenshots are raster images)`
      );
    }
  }
}

// src/core/generated-key.ts
function assertKeyPrefix(keyPrefix, caller) {
  if (!KEY_PREFIX_PATTERN.test(keyPrefix)) {
    throw new Error(`[siteping] ${caller}: keyPrefix "${keyPrefix}" must match ${KEY_PREFIX_PATTERN.source}`);
  }
}
function keyExtensionFor(contentType) {
  return CONTENT_TYPE_EXTENSIONS[contentType] ?? (contentType.split("/")[1] ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}
function assertKeyableContentTypes(allowedContentTypes) {
  for (const contentType of allowedContentTypes) {
    const extension = keyExtensionFor(contentType);
    if (!KEY_EXTENSION_PATTERN.test(extension)) {
      throw new Error(
        `[siteping] createScreenshotStorage: allowed content type "${contentType}" yields key extension "${extension}", which does not match ${KEY_EXTENSION_PATTERN.source}: its keys could not be served \u2014 drop it from allowedContentTypes`
      );
    }
  }
}
function randomHex(byteCount) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteCount));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function generateKey(keyPrefix, contentType) {
  return `${keyPrefix}${randomHex(KEY_RANDOM_BYTES)}.${keyExtensionFor(contentType)}`;
}
function isGeneratedKey(key, keyPrefix) {
  return key.startsWith(keyPrefix) && GENERATED_KEY_SUFFIX_PATTERN.test(key.slice(keyPrefix.length));
}

// src/core/uncertain-upload.ts
function createUncertainUploadReclaimer({
  objectStore,
  logger,
  onUncertainUpload
}) {
  return async (key) => {
    const removal = Promise.resolve().then(() => objectStore.remove(key)).catch((reclaimError) => {
      warnSafely(logger, `[siteping] ${objectStore.name}: could not reclaim an uncertain upload`, {
        key,
        error: reclaimError
      });
    });
    const hook = Promise.resolve().then(() => onUncertainUpload?.(key)).catch((hookError) => {
      warnSafely(logger, `[siteping] ${objectStore.name}: onUncertainUpload failed`, { key, error: hookError });
    }).then(() => true);
    let timer;
    const deadline = new Promise((resolve) => {
      timer = setTimeout(() => resolve(false), UNCERTAIN_UPLOAD_RECLAIM_TIMEOUT_MS);
    });
    const [, hookSettled] = await Promise.all([Promise.race([removal, deadline]), Promise.race([hook, deadline])]);
    clearTimeout(timer);
    if (!hookSettled) {
      warnSafely(
        logger,
        `[siteping] ${objectStore.name}: onUncertainUpload has not settled after ${UNCERTAIN_UPLOAD_RECLAIM_TIMEOUT_MS} ms \u2014 the upload error is reported without waiting for it`,
        { key }
      );
    }
  };
}

// src/core/screenshot-storage.ts
var defaultLogger = {
  warn(message, context) {
    console.warn(message, context);
  }
};
function createScreenshotStorage(objectStore, {
  allowedContentTypes = DEFAULT_ALLOWED_CONTENT_TYPES,
  maxBytes = DEFAULT_MAX_SCREENSHOT_BYTES,
  keyPrefix = DEFAULT_KEY_PREFIX,
  logger = defaultLogger,
  onUncertainUpload
} = {}) {
  assertKeyPrefix(keyPrefix, "createScreenshotStorage");
  assertMaxBytes(maxBytes);
  const normalizedContentTypes = normalizeContentTypes(allowedContentTypes);
  assertParsableContentTypes(normalizedContentTypes);
  assertInertContentTypes(normalizedContentTypes);
  assertKeyableContentTypes(normalizedContentTypes);
  const reclaimUncertainUpload = createUncertainUploadReclaimer({ objectStore, logger, onUncertainUpload });
  return {
    async upload(dataUrl) {
      const image = decodeImageDataUrl(dataUrl, { allowedContentTypes: normalizedContentTypes, maxBytes });
      const key = generateKey(keyPrefix, image.contentType);
      const url = objectStore.urlFor(key);
      try {
        await objectStore.put({ key, bytes: image.bytes, contentType: image.contentType });
      } catch (error) {
        if (!isScreenshotUploadRejectedError(error)) await reclaimUncertainUpload(key);
        throw error;
      }
      return { url };
    },
    async delete(url) {
      const key = objectStore.keyFromUrl(url);
      if (!key) return;
      if (!isGeneratedKey(key, keyPrefix)) {
        warnSafely(logger, `[siteping] ${objectStore.name}: refusing to delete an object this storage did not generate`, {
          key,
          keyPrefix
        });
        return;
      }
      await objectStore.remove(key);
    }
  };
}

// src/core/option-checks.ts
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

// src/core/serve-handler.ts
function createScreenshotServeHandler(objectStore, {
  authorize,
  cacheControl = DEFAULT_SERVED_SCREENSHOT_CACHE_CONTROL,
  keyPrefix = DEFAULT_KEY_PREFIX
} = {}) {
  assertKeyPrefix(keyPrefix, "createScreenshotServeHandler");
  assertHeaderValue("createScreenshotServeHandler", "cacheControl", cacheControl);
  const read = objectStore.get?.bind(objectStore);
  if (!read) {
    throw new Error(
      `[siteping] createScreenshotServeHandler: ${objectStore.name} has no get() \u2014 it serves screenshots from its own URLs`
    );
  }
  const responseCacheControl = authorize ? AUTHORIZED_SERVED_SCREENSHOT_CACHE_CONTROL : cacheControl;
  return {
    async GET(request) {
      const key = keyFromRequestUrl(request.url);
      if (key === null || !isGeneratedKey(key, keyPrefix)) return new Response(null, { status: 404 });
      if (authorize && !await authorize(request, { key })) return new Response(null, { status: 403 });
      const etag = servedScreenshotEtag(key);
      const cacheHeaders = { "Cache-Control": responseCacheControl, ETag: etag };
      const ifNoneMatch = parseIfNoneMatch(request.headers.get("If-None-Match"));
      if (authorize && ifNoneMatch.listedTags.includes(etag)) {
        return new Response(null, { status: 304, headers: cacheHeaders });
      }
      const object = await read(key);
      if (!object) return new Response(null, { status: 404 });
      if (ifNoneMatch.matchesAny || ifNoneMatch.listedTags.includes(etag)) {
        return new Response(null, { status: 304, headers: cacheHeaders });
      }
      const inertType = inertImageContentType(object.contentType);
      return new Response(object.bytes, {
        headers: {
          ...cacheHeaders,
          ...inertType ? { "Content-Type": inertType } : { "Content-Type": DOWNLOAD_ONLY_CONTENT_TYPE, "Content-Disposition": "attachment" },
          "Content-Security-Policy": SERVED_SCREENSHOT_CONTENT_SECURITY_POLICY,
          "X-Content-Type-Options": "nosniff"
        }
      });
    }
  };
}
function keyFromRequestUrl(requestUrl) {
  const lastSegment = new URL(requestUrl).pathname.split("/").pop() ?? "";
  return safeDecodeURIComponent(lastSegment);
}
function servedScreenshotEtag(key) {
  return `"${key}"`;
}
function parseIfNoneMatch(ifNoneMatch) {
  const entries = (ifNoneMatch ?? "").split(",").map((entry) => entry.trim()).filter((entry) => entry !== "");
  return {
    matchesAny: entries.includes("*"),
    listedTags: entries.filter((entry) => entry !== "*").map((entry) => entry.replace(/^W\//, ""))
  };
}
//# sourceMappingURL=index.cjs.map