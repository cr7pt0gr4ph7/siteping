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
  LocalStorageStore: () => LocalStorageStore,
  StoreDuplicateError: () => StoreDuplicateError,
  StoreLimitError: () => StoreLimitError,
  StoreNotFoundError: () => StoreNotFoundError,
  StorePersistenceError: () => StorePersistenceError,
  StoreValueTooLongError: () => StoreValueTooLongError,
  isStoreDuplicate: () => isStoreDuplicate,
  isStoreLimit: () => isStoreLimit,
  isStoreNotFound: () => isStoreNotFound,
  isStorePersistence: () => isStorePersistence,
  isStoreValueTooLong: () => isStoreValueTooLong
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

// src/index.ts
var DEFAULT_KEY = "siteping_feedbacks";
var LocalStorageStore = class {
  key;
  /**
   * What the last `load()` could not read — skipped entries, or the whole raw
   * blob when it isn't a JSON array — backed up by the next `persist` before
   * `<key>` is overwritten. Empty when everything was read.
   */
  unread = [];
  engine;
  constructor(options) {
    this.key = options?.key ?? DEFAULT_KEY;
    this.engine = createCollectionStore({
      load: () => this.load(),
      persist: (next) => {
        this.persist(next);
      },
      generateId: () => this.generateId(),
      // `load` revives comment dates like the record's own.
      comments: true,
      maxContextBytes: options?.maxContextBytes
    });
  }
  // ---------------------------------------------------------------------------
  // Storage primitives
  // ---------------------------------------------------------------------------
  load() {
    this.unread = [];
    let raw;
    try {
      raw = localStorage.getItem(this.key);
    } catch {
      return [];
    }
    if (!raw) return [];
    const { records, unread } = readBlob(raw);
    this.unread = unread;
    return records;
  }
  /**
   * Persist the full feedback array, or throw `StorePersistenceError` (with
   * the underlying exception as `cause` — quota, storage disabled, …) when the
   * write fails. Centralized here so no mutating method can accidentally
   * report a phantom success on a lost write.
   *
   * What `load()` couldn't read is first backed up to `<key>.corrupt`; if
   * that copy fails, the write fails with it.
   */
  persist(feedbacks) {
    try {
      if (this.unread.length > 0) this.backUp(this.unread);
      localStorage.setItem(this.key, JSON.stringify(feedbacks));
    } catch (cause) {
      throw new StorePersistenceError(void 0, { cause });
    }
    this.unread = [];
  }
  /**
   * Append `entries` to the JSON array under `<key>.corrupt`. Entries already
   * there are skipped: a write that fails after its backup landed leaves them
   * in `<key>`, so the next write backs up the same ones again.
   */
  backUp(entries) {
    const backupKey = `${this.key}.corrupt`;
    const saved = readBackup(localStorage.getItem(backupKey));
    const known = new Set(saved.map((entry) => JSON.stringify(entry)));
    const added = entries.filter((entry) => !known.has(JSON.stringify(entry)));
    if (added.length > 0) localStorage.setItem(backupKey, JSON.stringify([...saved, ...added]));
  }
  generateId() {
    try {
      return crypto.randomUUID();
    } catch {
      return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
  }
  // ---------------------------------------------------------------------------
  // SitepingStore implementation — delegated to the collection engine
  // ---------------------------------------------------------------------------
  /** Throws `StoreDuplicateError` when a feedback with the same `clientId` exists. */
  createFeedback(data) {
    return this.engine.createFeedback(data);
  }
  createFeedbackIfAbsent(data) {
    return this.engine.createFeedbackIfAbsent(data);
  }
  getFeedbacks(query) {
    return this.engine.getFeedbacks(query);
  }
  findByClientId(clientId) {
    return this.engine.findByClientId(clientId);
  }
  updateFeedback(id, data) {
    return this.engine.updateFeedback(id, data);
  }
  deleteFeedback(id) {
    return this.engine.deleteFeedback(id);
  }
  deleteAllFeedbacks(projectName) {
    return this.engine.deleteAllFeedbacks(projectName);
  }
  verifyProjectOwnership(id, projectName) {
    return this.engine.verifyProjectOwnership(id, projectName);
  }
  addComment(feedbackId, data) {
    return this.engine.addComment(feedbackId, data);
  }
  addCommentIfAbsent(feedbackId, data) {
    return this.engine.addCommentIfAbsent(feedbackId, data);
  }
  deleteComment(feedbackId, commentId) {
    return this.engine.deleteComment(feedbackId, commentId);
  }
  /**
   * Remove all data from localStorage for this store key (a `<key>.corrupt`
   * backup is kept). Throws `StorePersistenceError` when storage is
   * unavailable — server-side, or access revoked.
   */
  clear() {
    try {
      localStorage.removeItem(this.key);
    } catch (cause) {
      throw new StorePersistenceError(void 0, { cause });
    }
  }
};
var REQUIRED_STRING_KEYS = [
  "id",
  "projectName",
  "message",
  "url",
  "viewport",
  "userAgent",
  "authorName",
  "authorEmail",
  "clientId"
];
function isObject(value) {
  return typeof value === "object" && value !== null;
}
function isDateString(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}
function isDatedList(list) {
  return list == null || Array.isArray(list) && list.every((item) => isObject(item) && isDateString(item.createdAt));
}
function isRevivable(entry) {
  if (!isObject(entry)) return false;
  const { type, status, createdAt, updatedAt, resolvedAt, annotations, comments } = entry;
  return REQUIRED_STRING_KEYS.every((key) => typeof entry[key] === "string") && FEEDBACK_TYPES.some((known) => known === type) && FEEDBACK_STATUSES.some((known) => known === status) && isDateString(createdAt) && isDateString(updatedAt) && (resolvedAt == null || isDateString(resolvedAt)) && isDatedList(annotations) && isDatedList(comments);
}
function readBlob(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { records: [], unread: [raw] };
  }
  if (!Array.isArray(data)) return { records: [], unread: [raw] };
  const records = [];
  const unread = [];
  for (const entry of data) {
    if (isRevivable(entry)) records.push(reviveFeedback(entry));
    else unread.push(entry);
  }
  return { records, unread };
}
function readBackup(raw) {
  if (raw === null) return [];
  try {
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [raw];
  } catch {
    return [raw];
  }
}
function reviveAnnotation(raw) {
  return {
    ...raw,
    anchorKey: raw.anchorKey ?? null,
    createdAt: new Date(raw.createdAt)
  };
}
function reviveComment(raw) {
  return { ...raw, createdAt: new Date(raw.createdAt) };
}
function reviveFeedback(raw) {
  return {
    ...raw,
    createdAt: new Date(raw.createdAt),
    updatedAt: new Date(raw.updatedAt),
    resolvedAt: raw.resolvedAt ? new Date(raw.resolvedAt) : null,
    annotations: (raw.annotations ?? []).map(reviveAnnotation),
    comments: (raw.comments ?? []).map(reviveComment),
    // Legacy back-fill: every nullable field is present on the in-memory
    // shape, as `null`, exactly like a freshly built record. Plain JSON
    // values (region, diagnostics, context) survive the round-trip verbatim.
    urlPattern: raw.urlPattern ?? null,
    screenshotUrl: raw.screenshotUrl ?? null,
    screenshotRegion: raw.screenshotRegion ?? null,
    diagnostics: raw.diagnostics ?? null,
    context: raw.context ?? null
  };
}
//# sourceMappingURL=index.cjs.map