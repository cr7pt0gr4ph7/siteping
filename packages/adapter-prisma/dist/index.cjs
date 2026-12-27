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
  PrismaStore: () => PrismaStore,
  StoreDuplicateError: () => StoreDuplicateError,
  StoreLimitError: () => StoreLimitError,
  StoreNotFoundError: () => StoreNotFoundError,
  StorePersistenceError: () => StorePersistenceError,
  StoreValueTooLongError: () => StoreValueTooLongError,
  WEBHOOK_EVENTS: () => import_server2.WEBHOOK_EVENTS,
  createSitepingHandler: () => createSitepingHandler,
  dispatchWebhook: () => import_server2.dispatchWebhook,
  dispatchWebhooks: () => import_server2.dispatchWebhooks,
  flattenAnnotation: () => flattenAnnotation,
  isSitepingConfigError: () => import_server2.isSitepingConfigError,
  isStoreDuplicate: () => isStoreDuplicate,
  isStoreLimit: () => isStoreLimit,
  isStoreNotFound: () => isStoreNotFound,
  isStorePersistence: () => isStorePersistence,
  isStoreValueTooLong: () => isStoreValueTooLong
});
module.exports = __toCommonJS(index_exports);

// ../core/src/concurrency.ts
async function settleWithConcurrencyLimit(items, concurrency, task) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const runWorker = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      try {
        results[index] = { status: "fulfilled", value: await task(items[index]) };
      } catch (error) {
        results[index] = { status: "rejected", reason: error };
      }
    }
  };
  const workerCount = Math.min(Math.max(1, concurrency), items.length);
  await Promise.all(Array.from({ length: workerCount }, runWorker));
  return results;
}

// ../core/src/type-utils.ts
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function hasOwn(value, key) {
  return isRecord(value) && key in value;
}

// ../core/src/errors.ts
var SitepingConfigError = class extends Error {
  code;
  constructor(code, message) {
    super(message);
    this.code = code;
    this.name = "SitepingConfigError";
  }
};

// ../core/src/types.ts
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
function isUnreachableOffset(skip) {
  return !Number.isSafeInteger(skip);
}

// ../core/src/logger.ts
function warnSafely(logger, message, context) {
  try {
    Promise.resolve(logger.warn(message, context)).catch(() => {
    });
  } catch {
  }
}

// ../core/src/screenshot-storage.ts
var SCREENSHOT_DELETE_CONCURRENCY = 32;
function screenshotMimeType(dataUrl) {
  return /^data:(image\/(?:jpeg|png|webp))[;,]/i.exec(dataUrl)?.[1]?.toLowerCase() ?? "image/jpeg";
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

// src/index.ts
var import_server = require("@siteping/server");
var import_server2 = require("@siteping/server");
var OLDEST_FIRST = [{ createdAt: "asc" }, { id: "asc" }];
var INCLUDE_ANNOTATIONS = { annotations: { orderBy: OLDEST_FIRST } };
var INCLUDE_ANNOTATIONS_AND_COMMENTS = {
  annotations: { orderBy: OLDEST_FIRST },
  comments: { orderBy: OLDEST_FIRST }
};
var PROVIDERS_SUPPORTING_INSENSITIVE_MODE = /* @__PURE__ */ new Set([
  "postgresql",
  "postgres",
  "mongodb",
  "cockroachdb"
]);
function detectActiveProvider(prisma) {
  try {
    const candidate = prisma;
    const fromActive = candidate?._activeProvider;
    if (typeof fromActive === "string") return fromActive;
    const fromEngineConfig = candidate?._engineConfig?.activeProvider;
    if (typeof fromEngineConfig === "string") return fromEngineConfig;
    const fromEngine = candidate?._engine?.config?.activeProvider;
    if (typeof fromEngine === "string") return fromEngine;
    return null;
  } catch {
    return null;
  }
}
function hasColumn(model, column) {
  return hasOwn(model.fields, column) && model.fields[column] !== void 0;
}
var PROGRAM_LIMIT_EXCEEDED = "54000";
function postgresSqlState(error) {
  const adapterError = hasOwn(error, "meta") && hasOwn(error.meta, "driverAdapterError") && error.meta.driverAdapterError;
  if (hasOwn(adapterError, "cause")) {
    const { cause } = adapterError;
    return hasOwn(cause, "kind") && cause.kind === "postgres" && hasOwn(cause, "originalCode") ? String(cause.originalCode) : void 0;
  }
  if (!(error instanceof Error) || error.name !== "PrismaClientUnknownRequestError") return void 0;
  return /QueryError\(PostgresError \{ code: "(\w+)"/.exec(error.message)?.[1];
}
function toStoreError(error) {
  if (error instanceof StoreNotFoundError || error instanceof StoreDuplicateError) return error;
  if (isStoreNotFound(error)) return new StoreNotFoundError(void 0, { cause: error });
  if (isStoreDuplicate(error)) return new StoreDuplicateError(void 0, { cause: error });
  if (hasOwn(error, "code") && error.code === "P2000") return new StoreValueTooLongError(void 0, { cause: error });
  if (postgresSqlState(error) === PROGRAM_LIMIT_EXCEEDED) {
    return new StoreValueTooLongError(void 0, { cause: error });
  }
  return error;
}
var PROJECT_DELETE_CHUNK_SIZE = 500;
function isStoredScreenshotUrl(url) {
  return typeof url === "string" && url.length > 0 && !url.startsWith("data:");
}
var PrismaStore = class {
  /** @internal */
  prisma;
  screenshotStorage;
  logger;
  /** Module-level flag would leak across PrismaStore instances in tests; use per-instance. */
  inlineFallbackWarned = false;
  /** @internal */
  caseInsensitiveSearch;
  checkContext;
  /** Whether the client's schema has the `context` column: `sync` is never required within a major. */
  hasContextColumn;
  missingContextColumnWarned = false;
  /** Read shape of every feedback query — with the thread once the client has the comment model. */
  include;
  constructor(prisma, options = {}) {
    this.prisma = prisma;
    this.screenshotStorage = options.screenshotStorage;
    this.logger = options.logger ?? console;
    this.checkContext = createContextGuard(options.maxContextBytes);
    this.hasContextColumn = hasColumn(prisma.sitepingFeedback, "context");
    const comments = prisma.sitepingComment;
    this.include = comments ? INCLUDE_ANNOTATIONS_AND_COMMENTS : INCLUDE_ANNOTATIONS;
    if (comments) {
      if (!this.addComment) this.addCommentIfAbsent ??= (id, data) => this.insertComment(comments, id, data);
      const addCommentIfAbsent = this.addCommentIfAbsent;
      if (addCommentIfAbsent) this.addComment ??= async (id, data) => (await addCommentIfAbsent(id, data)).comment;
      this.deleteComment ??= (feedbackId, commentId) => this.removeComment(comments, feedbackId, commentId);
    }
    if (typeof options.caseInsensitiveSearch === "boolean") {
      this.caseInsensitiveSearch = options.caseInsensitiveSearch;
    } else {
      const provider = detectActiveProvider(prisma);
      this.caseInsensitiveSearch = provider !== null && PROVIDERS_SUPPORTING_INSENSITIVE_MODE.has(provider);
    }
  }
  /**
   * With a `screenshotStorage`, the row is inserted first and the screenshot
   * attached once uploaded: the storage then receives the id the record is
   * stored under (see `ScreenshotStorage.upload`) — the database draws it,
   * so the `id` tie-break of `getFeedbacks` keeps following creation order —
   * and a replay of a stored `clientId`, refused by the insert, uploads
   * nothing. Without one, the data URL is stored inline in the same insert.
   */
  async createFeedback(data) {
    this.checkContext(data.context);
    const storable = toStorableValue({ ...data, context: this.keptContext(data.context) });
    const dataUrl = storable.screenshotDataUrl || null;
    const storage = this.screenshotStorage;
    let record;
    try {
      record = await this.insertFeedback(storable, storage ? null : this.inlineScreenshot(dataUrl));
    } catch (error) {
      throw toStoreError(error);
    }
    if (!storage || !dataUrl) return record;
    const context = { clientId: storable.clientId, feedbackId: record.id };
    const url = await this.uploadScreenshot(storage, dataUrl, context);
    if (url === null) return record;
    try {
      return await this.prisma.sitepingFeedback.update({
        where: { id: record.id },
        data: { screenshotUrl: url },
        include: this.include
      });
    } catch (error) {
      warnSafely(
        this.logger,
        "[siteping] PrismaStore: could not attach the uploaded screenshot \u2014 feedback saved without it",
        {
          ...context,
          error
        }
      );
      await this.discardScreenshots([url]);
      return record;
    }
  }
  async insertFeedback(data, screenshotUrl) {
    return await this.prisma.sitepingFeedback.create({
      data: {
        projectName: data.projectName,
        type: data.type,
        message: data.message,
        status: data.status,
        url: data.url,
        urlPattern: data.urlPattern ?? null,
        screenshotUrl,
        // Persisted as JSON when the model has a `screenshotRegion Json?`
        // column — same omit-when-null contract as `diagnostics` below, so
        // hosts that haven't run `npx siteping sync` keep working.
        ...data.screenshotRegion ? { screenshotRegion: data.screenshotRegion } : {},
        // Persisted as JSON when the model has a `diagnostics Json?` column.
        // Hosts that haven't run `npx siteping sync` keep their schema as-is
        // and Prisma will throw if we pass an unknown column, so omit the
        // key entirely when diagnostics is null.
        ...data.diagnostics ? { diagnostics: data.diagnostics } : {},
        ...data.context ? { context: data.context } : {},
        viewport: data.viewport,
        userAgent: data.userAgent,
        authorName: data.authorName,
        authorEmail: data.authorEmail,
        clientId: data.clientId,
        annotations: {
          create: data.annotations.map((ann) => ({
            cssSelector: ann.cssSelector,
            xpath: ann.xpath,
            textSnippet: ann.textSnippet,
            elementTag: ann.elementTag,
            elementId: ann.elementId,
            textPrefix: ann.textPrefix,
            textSuffix: ann.textSuffix,
            fingerprint: ann.fingerprint,
            neighborText: ann.neighborText,
            anchorKey: ann.anchorKey ?? null,
            xPct: ann.xPct,
            yPct: ann.yPct,
            wPct: ann.wPct,
            hPct: ann.hPct,
            scrollX: ann.scrollX,
            scrollY: ann.scrollY,
            viewportW: ann.viewportW,
            viewportH: ann.viewportH,
            devicePixelRatio: ann.devicePixelRatio
          }))
        }
      },
      include: this.include
    });
  }
  /**
   * The screenshot URL to attach to a stored feedback: the storage's, or
   * `null` when the upload fails — the screenshot is dropped rather than
   * silently inlined, since an inline fallback would bloat the database
   * unnoticed during a multi-minute storage outage. The feedback itself is
   * kept; the warning surfaces the missing screenshot. Operators who prefer
   * inlining on failure can wrap their `upload` and return the data URL: the
   * store treats whatever it returns as final.
   */
  async uploadScreenshot(storage, dataUrl, context) {
    try {
      const { url } = await storage.upload(dataUrl, {
        feedbackId: context.feedbackId,
        mimeType: screenshotMimeType(dataUrl)
      });
      return url;
    } catch (error) {
      warnSafely(
        this.logger,
        "[siteping] PrismaStore: screenshotStorage.upload failed \u2014 feedback saved without a screenshot. Wrap your storage's upload to handle this differently.",
        { ...context, error }
      );
      return null;
    }
  }
  /**
   * `context`, or `null` through a client whose schema lacks its column: the
   * feedback is saved without it rather than lost, with a one-time warning.
   */
  keptContext(context) {
    if (!context || this.hasContextColumn) return context ?? null;
    if (!this.missingContextColumnWarned) {
      this.missingContextColumnWarned = true;
      warnSafely(
        this.logger,
        "[siteping] PrismaStore: the Prisma client has no `SitepingFeedback.context` column \u2014 feedbacks are saved without their context. Run `npx @siteping/cli sync`, regenerate the client and migrate the database to keep it.",
        {}
      );
    }
    return null;
  }
  /** The data URL itself, without a storage — with a one-time warning so production operators notice. */
  inlineScreenshot(dataUrl) {
    if (dataUrl && !this.inlineFallbackWarned) {
      this.inlineFallbackWarned = true;
      warnSafely(
        this.logger,
        "[siteping] PrismaStore: no `screenshotStorage` configured \u2014 base64 data URLs are persisted inline on Feedback.screenshotUrl. Configure a ScreenshotStorage (S3/R2/\u2026) for production.",
        {}
      );
    }
    return dataUrl;
  }
  /**
   * Best-effort cleanup of stored screenshots through `ScreenshotStorage.delete`
   * — the hook the interface documents for feedback deletion. Failures are
   * logged and swallowed: an orphaned object is preferable to a delete that
   * reports failure after the row is already gone. Inline `data:` URLs and
   * stores without a `delete` hook are skipped.
   *
   * Deletes run through a pool of at most {@link SCREENSHOT_DELETE_CONCURRENCY}
   * concurrent calls: a project delete may free thousands of objects, and one
   * socket each at once would exhaust the file descriptors of a serverless
   * function, orphaning most of them.
   */
  async discardScreenshots(urls) {
    const remove = this.screenshotStorage?.delete?.bind(this.screenshotStorage);
    if (!remove) return;
    const stored = urls.filter(isStoredScreenshotUrl);
    if (stored.length === 0) return;
    const results = await settleWithConcurrencyLimit(stored, SCREENSHOT_DELETE_CONCURRENCY, async (url) => remove(url));
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        warnSafely(this.logger, "[siteping] PrismaStore: screenshotStorage.delete failed \u2014 object left in place", {
          url: stored[index],
          error: result.reason
        });
      }
    });
  }
  /** URLs of the stored screenshots in `projectName` — only fetched when a `delete` hook can use them. */
  async storedScreenshotUrls(projectName) {
    if (!this.screenshotStorage?.delete) return [];
    const rows = await this.prisma.sitepingFeedback.findMany({
      where: { projectName, screenshotUrl: { not: null } },
      select: { screenshotUrl: true }
    });
    return rows.map((row) => row.screenshotUrl).filter(isStoredScreenshotUrl);
  }
  async findByClientId(clientId) {
    return await this.prisma.sitepingFeedback.findUnique({
      where: { clientId: toStorableText(clientId) },
      include: this.include
    });
  }
  async getFeedbacks(query) {
    const storable = toStorableValue(query);
    const { projectName, type, status, statuses, search, url, urlPattern } = storable;
    const { limit, skip } = clampPagination(storable);
    const where = { projectName };
    if (type) where.type = type;
    if (statuses && statuses.length > 0) {
      where.status = { in: [...statuses] };
    } else if (status) {
      where.status = status;
    }
    if (url) where.url = url;
    if (urlPattern) where.urlPattern = urlPattern;
    if (search) {
      where.message = this.caseInsensitiveSearch ? { contains: search, mode: "insensitive" } : { contains: search };
    }
    if (isUnreachableOffset(skip)) {
      return { feedbacks: [], total: await this.prisma.sitepingFeedback.count({ where }) };
    }
    const [feedbacks, total] = await Promise.all([
      this.prisma.sitepingFeedback.findMany({
        where,
        include: this.include,
        // `id` breaks createdAt ties: SQL leaves equal rows unordered, so
        // OFFSET pages could otherwise repeat one row and skip another.
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip,
        take: limit
      }),
      this.prisma.sitepingFeedback.count({ where })
    ]);
    return { feedbacks, total };
  }
  async updateFeedback(id, data) {
    try {
      return await this.prisma.sitepingFeedback.update({
        where: { id: toStorableText(id) },
        data: {
          status: data.status,
          resolvedAt: data.resolvedAt
        },
        include: this.include
      });
    } catch (error) {
      throw toStoreError(error);
    }
  }
  /**
   * Insert a comment. A replayed `clientId` returns the stored comment, looked
   * up first so a replay never runs into the thread cap; a concurrent replay
   * that wins the insert race surfaces as P2002 and is read back the same
   * way. The `connect` turns a missing feedback into Prisma's P2025 on every
   * provider, rather than each database's own foreign-key error. The cap on
   * `client` comments is a count before the insert, so posts racing for the
   * last free slot may overshoot it; a `team` comment skips it.
   */
  async insertComment(comments, submittedFeedbackId, submitted) {
    const feedbackId = toStorableText(submittedFeedbackId);
    const data = toStorableValue(submitted);
    const replayed = await this.findComment(comments, data.clientId);
    if (replayed) return { comment: replayed, created: false };
    if (data.authorRole === "client" && await comments.count({ where: { feedbackId, authorRole: "client" } }) >= MAX_COMMENTS_PER_FEEDBACK) {
      throw new StoreLimitError(`A thread holds at most ${MAX_COMMENTS_PER_FEEDBACK} client comments`);
    }
    try {
      const comment = await comments.create({
        data: {
          feedback: { connect: { id: feedbackId } },
          body: data.body,
          authorName: data.authorName,
          authorEmail: data.authorEmail,
          authorRole: data.authorRole,
          clientId: data.clientId
        }
      });
      return { comment, created: true };
    } catch (error) {
      const winner = isStoreDuplicate(error) ? await this.findComment(comments, data.clientId) : null;
      if (winner) return { comment: winner, created: false };
      throw toStoreError(error);
    }
  }
  async findComment(comments, clientId) {
    return await comments.findUnique({ where: { clientId } });
  }
  /**
   * Delete one comment. Both ids go in one `deleteMany`, so a comment of
   * another thread and an unknown one are the same zero-row miss.
   */
  async removeComment(comments, feedbackId, commentId) {
    const where = { id: toStorableText(commentId), feedbackId: toStorableText(feedbackId) };
    const { count } = await comments.deleteMany({ where });
    if (count === 0) throw new StoreNotFoundError();
  }
  async deleteFeedback(id) {
    let deleted;
    try {
      deleted = await this.prisma.sitepingFeedback.delete({ where: { id: toStorableText(id) } });
    } catch (error) {
      throw toStoreError(error);
    }
    await this.discardScreenshots([deleted?.screenshotUrl]);
  }
  /**
   * Delete every feedback of exactly `projectName`, with its stored
   * screenshots. A `projectName` filter compares with the column's
   * collation, and the one Prisma gives MySQL tables (`utf8mb4_unicode_ci`)
   * ignores case, accents and trailing spaces: `ACME ` and `Acmé` would go
   * with `acme`. So the names the filter finds come first; Prisma applies
   * `distinct` in memory, comparing exactly. When the very name is the only
   * one, as always on PostgreSQL and SQLite, the project goes in one atomic
   * `deleteMany`, as it always did. Otherwise only the rows holding the very
   * name are deleted, by id, {@link PROJECT_DELETE_CHUNK_SIZE} at a time: not
   * atomic past one batch, and deleting again removes the rest.
   */
  async deleteAllFeedbacks(projectName) {
    const storableName = toStorableText(projectName);
    const names = await this.prisma.sitepingFeedback.findMany({
      where: { projectName: storableName },
      select: { projectName: true },
      distinct: ["projectName"]
    });
    if (names.every((row) => row.projectName === storableName)) {
      const screenshotUrls = await this.storedScreenshotUrls(storableName);
      await this.prisma.sitepingFeedback.deleteMany({ where: { projectName: storableName } });
      await this.discardScreenshots(screenshotUrls);
      return;
    }
    const screenshots = Boolean(this.screenshotStorage?.delete);
    const rows = await this.prisma.sitepingFeedback.findMany({
      where: { projectName: storableName },
      select: { id: true, projectName: true, ...screenshots ? { screenshotUrl: true } : {} }
    });
    const own = rows.filter((row) => row.projectName === storableName);
    for (let start = 0; start < own.length; start += PROJECT_DELETE_CHUNK_SIZE) {
      const chunk = own.slice(start, start + PROJECT_DELETE_CHUNK_SIZE);
      await this.prisma.sitepingFeedback.deleteMany({ where: { id: { in: chunk.map((row) => row.id) } } });
      await this.discardScreenshots(chunk.map((row) => row.screenshotUrl));
    }
  }
  /**
   * Verify that a feedback record with `id` belongs to `projectName`.
   * Returns `true` when the record exists and matches, `false` otherwise.
   */
  async verifyProjectOwnership(id, projectName) {
    const record = await this.prisma.sitepingFeedback.findUnique({
      where: { id: toStorableText(id) },
      // Only need projectName for the check — not the annotations, nor an
      // inline screenshot data URL or the diagnostics JSON
      select: { projectName: true }
    });
    return record !== null && record.projectName === toStorableText(projectName);
  }
};
function takesWarnings(logger) {
  return typeof logger?.warn === "function";
}
function describePrismaError(error) {
  if (hasOwn(error, "code") && error.code === "P2021") {
    return "A SitePing table is missing. Run 'npx prisma db push' (or apply your migrations) to create it.";
  }
  return void 0;
}
function createSitepingHandler({
  prisma,
  store: providedStore,
  screenshotStorage,
  caseInsensitiveSearch,
  maxContextBytes,
  describeError,
  ...serverOptions
}) {
  if (!providedStore && !prisma) {
    throw new SitepingConfigError(
      "CONFIG_STORE_MISSING",
      "[siteping] createSitepingHandler requires either `store` or `prisma`."
    );
  }
  const store = providedStore ?? new PrismaStore(prisma, {
    screenshotStorage,
    maxContextBytes,
    ...typeof caseInsensitiveSearch === "boolean" ? { caseInsensitiveSearch } : {},
    // The handler's logger reports the store's warnings too, when it takes them (console, winston…).
    ...takesWarnings(serverOptions.logger) ? { logger: serverOptions.logger } : {}
  });
  return (0, import_server.createSitepingHandler)({
    ...serverOptions,
    store,
    describeError: (error) => describeError?.(error) ?? describePrismaError(error)
  });
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  PrismaStore,
  StoreDuplicateError,
  StoreLimitError,
  StoreNotFoundError,
  StorePersistenceError,
  StoreValueTooLongError,
  WEBHOOK_EVENTS,
  createSitepingHandler,
  dispatchWebhook,
  dispatchWebhooks,
  flattenAnnotation,
  isSitepingConfigError,
  isStoreDuplicate,
  isStoreLimit,
  isStoreNotFound,
  isStorePersistence,
  isStoreValueTooLong
});
//# sourceMappingURL=index.cjs.map