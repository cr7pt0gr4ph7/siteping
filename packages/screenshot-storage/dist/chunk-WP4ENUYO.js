// src/constants/http.ts
var OBJECT_STORE_REQUEST_TIMEOUT_MS = 5e3;
var OBJECT_STORE_REQUEST_MAX_ATTEMPTS = 3;
var OBJECT_STORE_RETRY_BASE_DELAY_MS = 100;
var TIMER_MAX_DELAY_MS = 2147483647;
var HTTP_STATUS_NOT_FOUND = 404;
var HTTP_STATUS_FORBIDDEN = 403;
var HTTP_STATUS_TOO_MANY_REQUESTS = 429;

// src/constants/errors.ts
var SCREENSHOT_UPLOAD_REJECTED_CODE = "SCREENSHOT_UPLOAD_REJECTED";
var OBJECT_STORE_REQUEST_FAILED_CODE = "OBJECT_STORE_REQUEST_FAILED";
var INVALID_SCREENSHOT_CODE = "INVALID_SCREENSHOT";

// src/core/error-code.ts
function hasErrorCode(error, code) {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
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

export {
  INVALID_SCREENSHOT_CODE,
  hasErrorCode,
  TIMER_MAX_DELAY_MS,
  HTTP_STATUS_NOT_FOUND,
  HTTP_STATUS_FORBIDDEN,
  ScreenshotUploadRejectedError,
  isScreenshotUploadRejectedError,
  isScreenshotUploadRejected,
  ObjectStoreRequestError,
  isObjectStoreRequestError,
  sendBackendRequest
};
//# sourceMappingURL=chunk-WP4ENUYO.js.map