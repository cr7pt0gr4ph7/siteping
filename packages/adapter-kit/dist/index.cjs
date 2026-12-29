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
var index_exports = {};
__export(index_exports, {
  CLOSED_FEEDBACK_STATUSES: () => CLOSED_FEEDBACK_STATUSES,
  COMMENT_AUTHOR_ROLES: () => COMMENT_AUTHOR_ROLES,
  CONSOLE_DIAGNOSTIC_LEVELS: () => CONSOLE_DIAGNOSTIC_LEVELS,
  DEFAULT_MAX_CONTEXT_BYTES: () => DEFAULT_MAX_CONTEXT_BYTES,
  DEFAULT_PAGE_LIMIT: () => DEFAULT_PAGE_LIMIT,
  FEEDBACK_STATUSES: () => FEEDBACK_STATUSES,
  FEEDBACK_TYPES: () => FEEDBACK_TYPES,
  MAX_COMMENTS_PER_FEEDBACK: () => MAX_COMMENTS_PER_FEEDBACK,
  MAX_CONTEXT_DEPTH: () => MAX_CONTEXT_DEPTH,
  MAX_PAGE_LIMIT: () => MAX_PAGE_LIMIT,
  OPEN_FEEDBACK_STATUSES: () => OPEN_FEEDBACK_STATUSES,
  StoreDuplicateError: () => StoreDuplicateError,
  StoreLimitError: () => StoreLimitError,
  StoreNotFoundError: () => StoreNotFoundError,
  StorePersistenceError: () => StorePersistenceError,
  StoreValueTooLongError: () => StoreValueTooLongError,
  applyFeedbackFilters: () => applyFeedbackFilters,
  buildAnnotationRecord: () => buildAnnotationRecord,
  buildCommentRecord: () => buildCommentRecord,
  buildFeedbackRecord: () => buildFeedbackRecord,
  clampPagination: () => clampPagination,
  createCollectionStore: () => createCollectionStore,
  createContextFilter: () => createContextFilter,
  createContextGuard: () => createContextGuard,
  flattenAnnotation: () => flattenAnnotation,
  isClosedStatus: () => isClosedStatus,
  isStoreDuplicate: () => isStoreDuplicate,
  isStoreLimit: () => isStoreLimit,
  isStoreNotFound: () => isStoreNotFound,
  isStorePersistence: () => isStorePersistence,
  isStoreValueTooLong: () => isStoreValueTooLong,
  isUnreachableOffset: () => isUnreachableOffset,
  toFeedbackUpdate: () => toFeedbackUpdate,
  toStorableText: () => toStorableText,
  toStorableValue: () => toStorableValue
});
module.exports = __toCommonJS(index_exports);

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

// ../core/src/feedback-context.ts
var DEFAULT_MAX_CONTEXT_BYTES = 16 * 1024;
var MAX_CONTEXT_DEPTH = 64;
function isDeeperThan(value, levels) {
  if (typeof value !== "object" || value === null) return false;
  if (levels === 0) return true;
  return Object.values(value).some((item) => isDeeperThan(item, levels - 1));
}
function createContextGuard(maxContextBytes = DEFAULT_MAX_CONTEXT_BYTES) {
  if (maxContextBytes !== Number.POSITIVE_INFINITY && !(Number.isSafeInteger(maxContextBytes) && maxContextBytes > 0)) {
    throw new RangeError(
      `[siteping] \`maxContextBytes\` must be a positive integer or Infinity, got ${maxContextBytes}`
    );
  }
  return (context) => {
    if (!context) return;
    if (isDeeperThan(context, MAX_CONTEXT_DEPTH)) {
      throw new StoreValueTooLongError(`The feedback's context nests more than ${MAX_CONTEXT_DEPTH} levels`);
    }
    if (maxContextBytes === Number.POSITIVE_INFINITY) return;
    const bytes = new TextEncoder().encode(JSON.stringify(context)).byteLength;
    if (bytes > maxContextBytes) {
      throw new StoreValueTooLongError(
        `The feedback's context takes ${bytes} bytes, more than the store's \`maxContextBytes\` (${maxContextBytes})`
      );
    }
  };
}
function toFeedbackContext(output) {
  if (output === null || output === void 0) return null;
  if (typeof output !== "object" || Array.isArray(output)) {
    throw new TypeError("The context's filter must return a JSON object or null");
  }
  if (isDeeperThan(output, MAX_CONTEXT_DEPTH)) return output;
  return JSON.parse(JSON.stringify(output));
}
var MAX_REPORTED_ISSUES = 5;
var MAX_REPORT_LENGTH = 500;
function invalidContextError(issues) {
  const reasons = issues.slice(0, MAX_REPORTED_ISSUES).map(({ message, path }) => {
    const field = path?.map((segment) => String(typeof segment === "object" ? segment.key : segment)).join(".");
    return field ? `${field}: ${message}` : message;
  });
  return new Error(
    `The feedback's context doesn't match its schema: ${reasons.join("; ")}`.slice(0, MAX_REPORT_LENGTH)
  );
}
function createContextFilter(schema, { onInvalid } = {}) {
  return async (clientContext) => {
    if (clientContext === null || clientContext === void 0) return null;
    let failure;
    try {
      const result = await schema["~standard"].validate(clientContext);
      if (!result.issues) return toFeedbackContext(result.value);
      failure = invalidContextError(result.issues);
    } catch (error) {
      failure = error;
    }
    onInvalid?.(failure);
    return null;
  };
}

// ../core/src/filters.ts
var DEFAULT_PAGE_LIMIT = 50;
var MAX_PAGE_LIMIT = 100;
function toPositiveInteger(value, fallback) {
  return value !== void 0 && Number.isFinite(value) ? Math.max(1, Math.floor(value)) : fallback;
}
function clampPagination(query) {
  const page = toPositiveInteger(query.page, 1);
  const limit = Math.min(toPositiveInteger(query.limit, DEFAULT_PAGE_LIMIT), MAX_PAGE_LIMIT);
  return { page, limit, skip: (page - 1) * limit };
}
function isUnreachableOffset(skip) {
  return !Number.isSafeInteger(skip);
}
function sortTime(record) {
  const time = record.createdAt.getTime();
  return Number.isNaN(time) ? Number.MIN_SAFE_INTEGER : time;
}
function matchesFeedbackQuery(record, query) {
  const { type, status, statuses, url, urlPattern, search } = query;
  return record.projectName === query.projectName && (!type || record.type === type) && // `statuses` (bucket / any-of) wins over the exact `status` filter when
  // both are present; an empty array is treated as absent.
  (statuses && statuses.length > 0 ? statuses.includes(record.status) : !status || record.status === status) && (!url || record.url === url) && (!urlPattern || record.urlPattern === urlPattern) && (!search || record.message.toLowerCase().includes(search.toLowerCase()));
}
function applyFeedbackFilters(items, query) {
  const results = items.filter((f) => matchesFeedbackQuery(f, query));
  results.sort((a, b) => sortTime(b) - sortTime(a));
  const total = results.length;
  const { limit, skip } = clampPagination(query);
  return { feedbacks: results.slice(skip, skip + limit), total };
}

// ../core/src/store-helpers.ts
function buildAnnotationRecord(input, ctx) {
  return {
    id: ctx.id,
    feedbackId: ctx.feedbackId,
    cssSelector: input.cssSelector,
    xpath: input.xpath,
    textSnippet: input.textSnippet,
    elementTag: input.elementTag,
    elementId: input.elementId ?? null,
    textPrefix: input.textPrefix,
    textSuffix: input.textSuffix,
    fingerprint: input.fingerprint,
    neighborText: input.neighborText,
    anchorKey: input.anchorKey ?? null,
    xPct: input.xPct,
    yPct: input.yPct,
    wPct: input.wPct,
    hPct: input.hPct,
    scrollX: input.scrollX,
    scrollY: input.scrollY,
    viewportW: input.viewportW,
    viewportH: input.viewportH,
    devicePixelRatio: input.devicePixelRatio,
    createdAt: ctx.now
  };
}
function buildCommentRecord(input, ctx) {
  return {
    id: ctx.id,
    feedbackId: ctx.feedbackId,
    body: input.body,
    authorName: input.authorName,
    authorEmail: input.authorEmail,
    authorRole: input.authorRole,
    clientId: input.clientId,
    createdAt: ctx.now ?? /* @__PURE__ */ new Date()
  };
}
function buildFeedbackRecord(input, ctx) {
  const now = ctx.now ?? /* @__PURE__ */ new Date();
  return {
    id: ctx.id,
    type: input.type,
    message: input.message,
    status: input.status,
    projectName: input.projectName,
    url: input.url,
    urlPattern: input.urlPattern ?? null,
    authorName: input.authorName,
    authorEmail: input.authorEmail,
    viewport: input.viewport,
    userAgent: input.userAgent,
    clientId: input.clientId,
    resolvedAt: null,
    createdAt: now,
    updatedAt: now,
    annotations: input.annotations.map(
      (ann) => buildAnnotationRecord(ann, { id: ctx.annotationId(), feedbackId: ctx.id, now })
    ),
    screenshotUrl: input.screenshotDataUrl ?? null,
    screenshotRegion: input.screenshotRegion ?? null,
    diagnostics: input.diagnostics ?? null,
    context: input.context ?? null
  };
}
function createCollectionStore(backend) {
  const checkContext = createContextGuard(backend.maxContextBytes);
  let tail = Promise.resolve();
  function mutate(mutation) {
    const result = tail.then(() => {
      const loaded = backend.load();
      return Array.isArray(loaded) ? mutation(loaded) : loaded.then(mutation);
    });
    tail = result.catch(() => {
    });
    return result;
  }
  const createFeedbackIfAbsent = (data) => mutate(async (feedbacks) => {
    checkContext(data.context);
    const existing = feedbacks.find((f) => f.clientId === data.clientId);
    if (existing) return { feedback: existing, created: false };
    const record = buildFeedbackRecord(data, {
      id: backend.generateId(),
      annotationId: () => backend.generateId()
    });
    if (backend.comments) record.comments = [];
    const next = [record, ...feedbacks];
    try {
      await backend.persist(next);
    } catch (err) {
      if (!record.screenshotUrl) throw err;
      record.screenshotUrl = null;
      await backend.persist(next);
    }
    return { feedback: record, created: true };
  });
  const store = {
    createFeedbackIfAbsent,
    async createFeedback(data) {
      const { feedback, created } = await createFeedbackIfAbsent(data);
      if (!created) throw new StoreDuplicateError(`A feedback with clientId ${data.clientId} already exists`);
      return feedback;
    },
    async getFeedbacks(query) {
      return applyFeedbackFilters(await backend.load(), query);
    },
    async findByClientId(clientId) {
      return (await backend.load()).find((f) => f.clientId === clientId) ?? null;
    },
    updateFeedback: (id, data) => mutate(async (feedbacks) => {
      const current = feedbacks.find((f) => f.id === id);
      if (!current) throw new StoreNotFoundError();
      const updated = {
        ...current,
        status: data.status,
        resolvedAt: data.resolvedAt,
        updatedAt: /* @__PURE__ */ new Date()
      };
      await backend.persist(feedbacks.map((f) => f === current ? updated : f));
      return updated;
    }),
    deleteFeedback: (id) => mutate(async (feedbacks) => {
      if (!feedbacks.some((f) => f.id === id)) throw new StoreNotFoundError();
      await backend.persist(feedbacks.filter((f) => f.id !== id));
    }),
    deleteAllFeedbacks: (projectName) => mutate(async (feedbacks) => {
      await backend.persist(feedbacks.filter((f) => f.projectName !== projectName));
    }),
    async verifyProjectOwnership(id, projectName) {
      const fb = (await backend.load()).find((f) => f.id === id);
      return fb !== void 0 && fb.projectName === projectName;
    }
  };
  if (!backend.comments) return store;
  const addCommentIfAbsent = (feedbackId, data) => mutate(async (feedbacks) => {
    const existing = feedbacks.flatMap((f) => f.comments ?? []).find((c) => c.clientId === data.clientId);
    if (existing) return { comment: existing, created: false };
    const current = feedbacks.find((f) => f.id === feedbackId);
    if (!current) throw new StoreNotFoundError();
    const thread = current.comments ?? [];
    if (data.authorRole === "client" && thread.filter((c) => c.authorRole === "client").length >= MAX_COMMENTS_PER_FEEDBACK) {
      throw new StoreLimitError(`A thread holds at most ${MAX_COMMENTS_PER_FEEDBACK} client comments`);
    }
    const comment = buildCommentRecord(data, { id: backend.generateId(), feedbackId });
    const updated = { ...current, comments: [...thread, comment] };
    await backend.persist(feedbacks.map((f) => f === current ? updated : f));
    return { comment, created: true };
  });
  return {
    ...store,
    addCommentIfAbsent,
    async addComment(feedbackId, data) {
      return (await addCommentIfAbsent(feedbackId, data)).comment;
    },
    deleteComment: (feedbackId, commentId) => mutate(async (feedbacks) => {
      const current = feedbacks.find((f) => f.id === feedbackId);
      const thread = current?.comments ?? [];
      if (!current || !thread.some((c) => c.id === commentId)) throw new StoreNotFoundError();
      const updated = { ...current, comments: thread.filter((c) => c.id !== commentId) };
      await backend.persist(feedbacks.map((f) => f === current ? updated : f));
    })
  };
}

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
//# sourceMappingURL=index.cjs.map