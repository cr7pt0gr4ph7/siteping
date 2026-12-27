import {
  ACTIVE_IMAGE_SUBTYPE_PATTERN,
  AUTHORIZED_SERVED_SCREENSHOT_CACHE_CONTROL,
  BASE64_BYTES_PER_GROUP,
  BASE64_CHARACTERS_PER_GROUP,
  BASE64_LINE_BREAK_LENGTH,
  BASE64_LINE_LENGTH,
  CONTENT_TYPE_EXTENSIONS,
  DATA_URL_HEADER_MAX_LENGTH,
  DEFAULT_ALLOWED_CONTENT_TYPES,
  DEFAULT_KEY_PREFIX,
  DEFAULT_MAX_SCREENSHOT_BYTES,
  DEFAULT_SERVED_SCREENSHOT_CACHE_CONTROL,
  DOWNLOAD_ONLY_CONTENT_TYPE,
  GENERATED_KEY_SUFFIX_PATTERN,
  IMAGE_CONTENT_TYPE_PATTERN,
  IMAGE_DATA_URL_PATTERN,
  KEY_EXTENSION_PATTERN,
  KEY_PREFIX_PATTERN,
  KEY_RANDOM_BYTES,
  SERVED_SCREENSHOT_CONTENT_SECURITY_POLICY,
  UNCERTAIN_UPLOAD_RECLAIM_TIMEOUT_MS
} from "./chunk-MRL2BGDO.js";
import {
  assertHeaderValue
} from "./chunk-PHQTMFTE.js";
import {
  createPublicUrlMapping
} from "./chunk-ES2Y7V6K.js";
import {
  INVALID_SCREENSHOT_CODE,
  ObjectStoreRequestError,
  ScreenshotUploadRejectedError,
  hasErrorCode,
  isObjectStoreRequestError,
  isScreenshotUploadRejected,
  isScreenshotUploadRejectedError
} from "./chunk-WP4ENUYO.js";
import {
  safeDecodeURIComponent,
  warnSafely
} from "./chunk-FOYP3CP2.js";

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
export {
  InvalidScreenshotError,
  ObjectStoreRequestError,
  ScreenshotUploadRejectedError,
  createPublicUrlMapping,
  createScreenshotServeHandler,
  createScreenshotStorage,
  isInvalidScreenshotError,
  isObjectStoreRequestError,
  isScreenshotUploadRejected,
  isScreenshotUploadRejectedError
};
//# sourceMappingURL=index.js.map