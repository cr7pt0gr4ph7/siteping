// ../core/src/type-utils.ts
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function hasOwn(value, key) {
  return isRecord(value) && key in value;
}

// ../core/src/types.ts
var FEEDBACK_TYPES = ["question", "change", "bug", "other"];
var FEEDBACK_STATUSES = ["open", "in_progress", "resolved", "wont_fix"];
var CLOSED_FEEDBACK_STATUSES = ["resolved", "wont_fix"];
var OPEN_FEEDBACK_STATUSES = ["open", "in_progress"];
function isClosedStatus(status) {
  return CLOSED_FEEDBACK_STATUSES.includes(status);
}
function toFeedbackUpdate(status, closedAt = /* @__PURE__ */ new Date()) {
  return isClosedStatus(status) ? { status, resolvedAt: closedAt } : { status, resolvedAt: null };
}
var COMMENT_AUTHOR_ROLES = ["client", "team"];
var MAX_COMMENTS_PER_FEEDBACK = 100;
var StoreNotFoundError = class extends Error {
  code = "STORE_NOT_FOUND";
  constructor(message = "Record not found", options) {
    super(message, options);
    this.name = "StoreNotFoundError";
  }
};
var StoreDuplicateError = class extends Error {
  code = "STORE_DUPLICATE";
  constructor(message = "Duplicate record", options) {
    super(message, options);
    this.name = "StoreDuplicateError";
  }
};
var StorePersistenceError = class extends Error {
  code = "STORE_PERSISTENCE";
  constructor(message = "Failed to persist store mutation", options) {
    super(message, options);
    this.name = "StorePersistenceError";
  }
};
var StoreLimitError = class extends Error {
  code = "STORE_LIMIT";
  constructor(message = "Store limit reached", options) {
    super(message, options);
    this.name = "StoreLimitError";
  }
};
var StoreValueTooLongError = class extends Error {
  code = "STORE_VALUE_TOO_LONG";
  constructor(message = "Value too long for the store", options) {
    super(message, options);
    this.name = "StoreValueTooLongError";
  }
};
function hasErrorCode(error, code) {
  return hasOwn(error, "code") && error.code === code;
}
function isStoreNotFound(error) {
  if (error instanceof StoreNotFoundError) return true;
  return hasErrorCode(error, "STORE_NOT_FOUND") || hasErrorCode(error, "P2025");
}
function isStoreDuplicate(error) {
  if (error instanceof StoreDuplicateError) return true;
  return hasErrorCode(error, "STORE_DUPLICATE") || hasErrorCode(error, "P2002");
}
function isStorePersistence(error) {
  if (error instanceof StorePersistenceError) return true;
  return hasErrorCode(error, "STORE_PERSISTENCE");
}
function isStoreLimit(error) {
  if (error instanceof StoreLimitError) return true;
  return hasErrorCode(error, "STORE_LIMIT");
}
function isStoreValueTooLong(error) {
  if (error instanceof StoreValueTooLongError) return true;
  return hasErrorCode(error, "STORE_VALUE_TOO_LONG");
}
function flattenAnnotation(ann) {
  return {
    cssSelector: ann.anchor.cssSelector,
    xpath: ann.anchor.xpath,
    textSnippet: ann.anchor.textSnippet,
    elementTag: ann.anchor.elementTag,
    elementId: ann.anchor.elementId,
    textPrefix: ann.anchor.textPrefix,
    textSuffix: ann.anchor.textSuffix,
    fingerprint: ann.anchor.fingerprint,
    neighborText: ann.anchor.neighborText,
    anchorKey: ann.anchor.anchorKey ?? null,
    xPct: ann.rect.xPct,
    yPct: ann.rect.yPct,
    wPct: ann.rect.wPct,
    hPct: ann.rect.hPct,
    scrollX: ann.scrollX,
    scrollY: ann.scrollY,
    viewportW: ann.viewportW,
    viewportH: ann.viewportH,
    devicePixelRatio: ann.devicePixelRatio
  };
}
var CONSOLE_DIAGNOSTIC_LEVELS = ["log", "info", "warn", "error"];

// ../core/src/text.ts
var UNSTORABLE_CODE_UNITS = /\0|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
var REPLACEMENT_CHARACTER = "\uFFFD";
function toStorableText(text) {
  return text.replace(UNSTORABLE_CODE_UNITS, REPLACEMENT_CHARACTER);
}
function isPlainObject(value) {
  if (typeof value !== "object" || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function toStorableValue(value) {
  if (typeof value === "string") return toStorableText(value);
  if (Array.isArray(value)) return value.map(toStorableValue);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [toStorableText(key), toStorableValue(item)])
  );
}

export {
  FEEDBACK_TYPES,
  FEEDBACK_STATUSES,
  CLOSED_FEEDBACK_STATUSES,
  OPEN_FEEDBACK_STATUSES,
  isClosedStatus,
  toFeedbackUpdate,
  COMMENT_AUTHOR_ROLES,
  MAX_COMMENTS_PER_FEEDBACK,
  StoreNotFoundError,
  StoreDuplicateError,
  StorePersistenceError,
  StoreLimitError,
  StoreValueTooLongError,
  isStoreNotFound,
  isStoreDuplicate,
  isStorePersistence,
  isStoreLimit,
  isStoreValueTooLong,
  flattenAnnotation,
  CONSOLE_DIAGNOSTIC_LEVELS,
  toStorableText,
  toStorableValue
};
//# sourceMappingURL=chunk-SJZPERU7.js.map