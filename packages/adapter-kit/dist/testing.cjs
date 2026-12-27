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

// src/testing.ts
var testing_exports = {};
__export(testing_exports, {
  testSitepingStore: () => testSitepingStore
});
module.exports = __toCommonJS(testing_exports);

// ../core/src/testing.ts
var import_vitest = require("vitest");

// ../core/src/text.ts
var UNSTORABLE_CODE_UNITS = /\0|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
var REPLACEMENT_CHARACTER = "\uFFFD";
function toStorableText(text) {
  return text.replace(UNSTORABLE_CODE_UNITS, REPLACEMENT_CHARACTER);
}

// ../core/src/type-utils.ts
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function hasOwn(value, key) {
  return isRecord(value) && key in value;
}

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

// ../core/src/testing.ts
function createInput(overrides) {
  return {
    projectName: "test-project",
    type: "bug",
    message: "Something is broken",
    status: "open",
    url: "https://example.com",
    viewport: "1920x1080",
    userAgent: "Mozilla/5.0",
    authorName: "Alice",
    authorEmail: "alice@test.com",
    clientId: `client-${Date.now()}-${Math.random()}`,
    annotations: [
      {
        cssSelector: "div.main",
        xpath: "/html/body/div",
        textSnippet: "Hello",
        elementTag: "DIV",
        elementId: "main",
        textPrefix: "before",
        textSuffix: "after",
        fingerprint: "3:1:abc",
        neighborText: "sibling",
        xPct: 0.1,
        yPct: 0.2,
        wPct: 0.5,
        hPct: 0.3,
        scrollX: 0,
        scrollY: 100,
        viewportW: 1920,
        viewportH: 1080,
        devicePixelRatio: 2
      }
    ],
    ...overrides
  };
}
var commentSequence = 0;
function commentInput(overrides) {
  commentSequence += 1;
  return {
    body: `Reply ${commentSequence}`,
    authorName: "Bob",
    authorEmail: "bob@test.com",
    authorRole: "team",
    clientId: `comment-${commentSequence}-${Math.random()}`,
    ...overrides
  };
}
var MINIMAL_ANNOTATION = {
  cssSelector: "div",
  xpath: "/div",
  textSnippet: "",
  elementTag: "DIV",
  textPrefix: "",
  textSuffix: "",
  fingerprint: "1:0:x",
  neighborText: "",
  xPct: 0,
  yPct: 0,
  wPct: 1,
  hPct: 1,
  scrollX: 0,
  scrollY: 0,
  viewportW: 1920,
  viewportH: 1080,
  devicePixelRatio: 1
};
function testSitepingStore(factory, options) {
  const caseInsensitiveSearch = options?.caseInsensitiveSearch ?? true;
  const failWrites = options?.failWrites;
  (0, import_vitest.describe)("SitepingStore conformance", () => {
    let store;
    (0, import_vitest.beforeEach)(async () => {
      store = await factory();
    });
    (0, import_vitest.describe)("createFeedback", () => {
      (0, import_vitest.it)("creates a feedback and returns a FeedbackRecord", async () => {
        const record = await store.createFeedback(createInput());
        (0, import_vitest.expect)(record.id).toBeDefined();
        (0, import_vitest.expect)(record.projectName).toBe("test-project");
        (0, import_vitest.expect)(record.type).toBe("bug");
        (0, import_vitest.expect)(record.message).toBe("Something is broken");
        (0, import_vitest.expect)(record.status).toBe("open");
        (0, import_vitest.expect)(record.resolvedAt).toBeNull();
        (0, import_vitest.expect)(record.createdAt).toBeInstanceOf(Date);
        (0, import_vitest.expect)(record.updatedAt).toBeInstanceOf(Date);
      });
      (0, import_vitest.it)("creates annotations with feedbackId reference", async () => {
        const record = await store.createFeedback(createInput());
        (0, import_vitest.expect)(record.annotations).toHaveLength(1);
        const [ann] = record.annotations;
        (0, import_vitest.expect)(ann).toBeDefined();
        (0, import_vitest.expect)(ann?.id).toBeDefined();
        (0, import_vitest.expect)(ann?.feedbackId).toBe(record.id);
        (0, import_vitest.expect)(ann?.cssSelector).toBe("div.main");
        (0, import_vitest.expect)(ann?.xPct).toBe(0.1);
        (0, import_vitest.expect)(ann?.elementId).toBe("main");
        (0, import_vitest.expect)(ann?.createdAt).toBeInstanceOf(Date);
      });
      (0, import_vitest.it)("sets elementId to null when undefined in input", async () => {
        const record = await store.createFeedback(createInput({ annotations: [{ ...MINIMAL_ANNOTATION }] }));
        (0, import_vitest.expect)(record.annotations[0]?.elementId).toBeNull();
      });
      (0, import_vitest.it)("persists anchorKey when provided", async () => {
        const record = await store.createFeedback(
          createInput({
            annotations: [
              {
                ...MINIMAL_ANNOTATION,
                cssSelector: "section",
                xpath: "/section",
                textSnippet: "Services",
                elementTag: "SECTION",
                anchorKey: "order-card.services"
              }
            ]
          })
        );
        (0, import_vitest.expect)(record.annotations[0]?.anchorKey).toBe("order-card.services");
      });
      (0, import_vitest.it)("persists anchorKey as null when omitted", async () => {
        const record = await store.createFeedback(createInput());
        (0, import_vitest.expect)(record.annotations[0]?.anchorKey).toBeNull();
      });
      (0, import_vitest.it)("persists screenshotUrl as null when no data URL is provided", async () => {
        const record = await store.createFeedback(createInput());
        (0, import_vitest.expect)(record.screenshotUrl).toBeNull();
      });
      (0, import_vitest.it)("persists the screenshot data URL inline when no external storage is configured", async () => {
        const dataUrl = "data:image/jpeg;base64,/9j/4AAQ";
        const record = await store.createFeedback(createInput({ screenshotDataUrl: dataUrl }));
        (0, import_vitest.expect)(record.screenshotUrl).toBe(dataUrl);
      });
      (0, import_vitest.it)("persists screenshotRegion verbatim when provided", async () => {
        const region = { xPct: 0.1234, yPct: 0.5678, wPct: 0.25, hPct: 0.125 };
        const record = await store.createFeedback(createInput({ screenshotRegion: region }));
        (0, import_vitest.expect)(record.screenshotRegion).toEqual(region);
      });
      (0, import_vitest.it)("persists screenshotRegion as null when omitted", async () => {
        const record = await store.createFeedback(createInput());
        (0, import_vitest.expect)(record.screenshotRegion).toBeNull();
      });
      (0, import_vitest.it)("persists diagnostics verbatim when provided", async () => {
        const diagnostics = {
          console: [{ level: "error", timestamp: "2026-01-01T00:00:00.000Z", message: "boom" }],
          network: [
            {
              url: "https://api.test/things",
              method: "GET",
              status: 500,
              durationMs: 123,
              timestamp: "2026-01-01T00:00:01.000Z"
            }
          ]
        };
        const record = await store.createFeedback(createInput({ diagnostics }));
        (0, import_vitest.expect)(record.diagnostics).toEqual(diagnostics);
      });
      (0, import_vitest.it)("persists diagnostics as null when omitted", async () => {
        const record = await store.createFeedback(createInput());
        (0, import_vitest.expect)(record.diagnostics).toBeNull();
      });
      (0, import_vitest.it)("throws StoreDuplicateError on a duplicate clientId, and keeps the first record", async () => {
        const input = createInput({ clientId: "same-id" });
        const first = await store.createFeedback(input);
        await (0, import_vitest.expect)(store.createFeedback(input)).rejects.toSatisfy(isStoreDuplicate);
        const { feedbacks, total } = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(total).toBe(1);
        (0, import_vitest.expect)(feedbacks[0]?.id).toBe(first.id);
        if (store.createFeedbackIfAbsent) {
          await (0, import_vitest.expect)(store.createFeedbackIfAbsent(input)).resolves.toEqual({
            feedback: import_vitest.expect.objectContaining({ id: first.id }),
            created: false
          });
        }
      });
      (0, import_vitest.it)("stores newest feedbacks first", async () => {
        const a = await store.createFeedback(createInput({ message: "first" }));
        const b = await store.createFeedback(createInput({ message: "second" }));
        const { feedbacks } = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(feedbacks[0]?.id).toBe(b.id);
        (0, import_vitest.expect)(feedbacks[1]?.id).toBe(a.id);
      });
      (0, import_vitest.it)("generates unique IDs across calls", async () => {
        const a = await store.createFeedback(createInput());
        const b = await store.createFeedback(createInput());
        (0, import_vitest.expect)(a.id).not.toBe(b.id);
      });
      (0, import_vitest.it)("creates feedbacks with no annotations", async () => {
        const record = await store.createFeedback(createInput({ annotations: [] }));
        (0, import_vitest.expect)(record.annotations).toHaveLength(0);
      });
    });
    (0, import_vitest.describe)("getFeedbacks", () => {
      (0, import_vitest.it)("returns empty array when no feedbacks", async () => {
        const result = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(0);
        (0, import_vitest.expect)(result.total).toBe(0);
      });
      (0, import_vitest.it)("filters by projectName", async () => {
        await store.createFeedback(createInput({ projectName: "a" }));
        await store.createFeedback(createInput({ projectName: "b" }));
        const result = await store.getFeedbacks({ projectName: "a" });
        (0, import_vitest.expect)(result.total).toBe(1);
        (0, import_vitest.expect)(result.feedbacks[0]?.projectName).toBe("a");
      });
      (0, import_vitest.it)("filters by type", async () => {
        await store.createFeedback(createInput({ type: "bug" }));
        await store.createFeedback(createInput({ type: "question" }));
        const result = await store.getFeedbacks({ projectName: "test-project", type: "bug" });
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(1);
        (0, import_vitest.expect)(result.feedbacks[0]?.type).toBe("bug");
      });
      (0, import_vitest.it)("filters by status", async () => {
        const fb = await store.createFeedback(createInput());
        await store.updateFeedback(fb.id, { status: "resolved", resolvedAt: /* @__PURE__ */ new Date() });
        await store.createFeedback(createInput());
        const result = await store.getFeedbacks({ projectName: "test-project", status: "open" });
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(1);
      });
      (0, import_vitest.it)("filters by status in_progress", async () => {
        const fb = await store.createFeedback(createInput());
        await store.updateFeedback(fb.id, { status: "in_progress", resolvedAt: null });
        await store.createFeedback(createInput());
        const result = await store.getFeedbacks({ projectName: "test-project", status: "in_progress" });
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(1);
        (0, import_vitest.expect)(result.feedbacks[0]?.status).toBe("in_progress");
      });
      (0, import_vitest.it)("filters by status wont_fix", async () => {
        const fb = await store.createFeedback(createInput());
        await store.updateFeedback(fb.id, { status: "wont_fix", resolvedAt: /* @__PURE__ */ new Date() });
        await store.createFeedback(createInput());
        const result = await store.getFeedbacks({ projectName: "test-project", status: "wont_fix" });
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(1);
        (0, import_vitest.expect)(result.feedbacks[0]?.status).toBe("wont_fix");
      });
      (0, import_vitest.it)("filters by a statuses bucket (any of the listed values)", async () => {
        const open = await store.createFeedback(createInput());
        const prog = await store.createFeedback(createInput());
        await store.updateFeedback(prog.id, { status: "in_progress", resolvedAt: null });
        const resolved = await store.createFeedback(createInput());
        await store.updateFeedback(resolved.id, { status: "resolved", resolvedAt: /* @__PURE__ */ new Date() });
        const result = await store.getFeedbacks({
          projectName: "test-project",
          statuses: ["open", "in_progress"]
        });
        (0, import_vitest.expect)(result.total).toBe(2);
        (0, import_vitest.expect)(result.feedbacks.map((f) => f.id).sort()).toEqual([open.id, prog.id].sort());
      });
      (0, import_vitest.it)("paginates a statuses bucket with the correct total", async () => {
        for (let i = 0; i < 3; i++) {
          const fb = await store.createFeedback(createInput());
          await store.updateFeedback(fb.id, { status: "in_progress", resolvedAt: null });
        }
        const closed = await store.createFeedback(createInput());
        await store.updateFeedback(closed.id, { status: "resolved", resolvedAt: /* @__PURE__ */ new Date() });
        const page1 = await store.getFeedbacks({
          projectName: "test-project",
          statuses: ["open", "in_progress"],
          page: 1,
          limit: 2
        });
        (0, import_vitest.expect)(page1.total).toBe(3);
        (0, import_vitest.expect)(page1.feedbacks).toHaveLength(2);
        const page2 = await store.getFeedbacks({
          projectName: "test-project",
          statuses: ["open", "in_progress"],
          page: 2,
          limit: 2
        });
        (0, import_vitest.expect)(page2.total).toBe(3);
        (0, import_vitest.expect)(page2.feedbacks).toHaveLength(1);
      });
      (0, import_vitest.it)("prefers statuses over status when both are set", async () => {
        await store.createFeedback(createInput());
        const prog = await store.createFeedback(createInput());
        await store.updateFeedback(prog.id, { status: "in_progress", resolvedAt: null });
        const result = await store.getFeedbacks({
          projectName: "test-project",
          status: "open",
          statuses: ["open", "in_progress"]
        });
        (0, import_vitest.expect)(result.total).toBe(2);
      });
      (0, import_vitest.it)("ignores an empty statuses array (no status filter)", async () => {
        await store.createFeedback(createInput());
        const prog = await store.createFeedback(createInput());
        await store.updateFeedback(prog.id, { status: "in_progress", resolvedAt: null });
        const result = await store.getFeedbacks({ projectName: "test-project", statuses: [] });
        (0, import_vitest.expect)(result.total).toBe(2);
      });
      (0, import_vitest.it)("filters by search (same-case substring)", async () => {
        await store.createFeedback(createInput({ message: "Button is broken" }));
        await store.createFeedback(createInput({ message: "Layout looks great" }));
        const result = await store.getFeedbacks({ projectName: "test-project", search: "broken" });
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(1);
        (0, import_vitest.expect)(result.feedbacks[0]?.message).toBe("Button is broken");
      });
      if (caseInsensitiveSearch) {
        (0, import_vitest.it)("filters by search (case-insensitive)", async () => {
          await store.createFeedback(createInput({ message: "Button is broken" }));
          await store.createFeedback(createInput({ message: "Layout looks great" }));
          const result = await store.getFeedbacks({ projectName: "test-project", search: "BROKEN" });
          (0, import_vitest.expect)(result.feedbacks).toHaveLength(1);
          (0, import_vitest.expect)(result.feedbacks[0]?.message).toBe("Button is broken");
        });
      }
      (0, import_vitest.it)("filters by exact url", async () => {
        await store.createFeedback(createInput({ url: "https://app.test/orders/42" }));
        await store.createFeedback(createInput({ url: "https://app.test/dashboard" }));
        const result = await store.getFeedbacks({ projectName: "test-project", url: "https://app.test/dashboard" });
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(1);
        (0, import_vitest.expect)(result.feedbacks[0]?.url).toBe("https://app.test/dashboard");
      });
      (0, import_vitest.it)("filters by urlPattern", async () => {
        await store.createFeedback(createInput({ url: "https://app.test/orders/42", urlPattern: "/orders/:id" }));
        await store.createFeedback(createInput({ url: "https://app.test/orders/99", urlPattern: "/orders/:id" }));
        await store.createFeedback(createInput({ url: "https://app.test/dashboard", urlPattern: "/dashboard" }));
        const result = await store.getFeedbacks({ projectName: "test-project", urlPattern: "/orders/:id" });
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(2);
      });
      (0, import_vitest.it)("persists urlPattern as null when omitted from input", async () => {
        const record = await store.createFeedback(createInput());
        (0, import_vitest.expect)(record.urlPattern).toBeNull();
      });
      (0, import_vitest.it)("paginates correctly", async () => {
        for (let i = 0; i < 5; i++) {
          await store.createFeedback(createInput());
        }
        const page1 = await store.getFeedbacks({ projectName: "test-project", page: 1, limit: 2 });
        (0, import_vitest.expect)(page1.feedbacks).toHaveLength(2);
        (0, import_vitest.expect)(page1.total).toBe(5);
        const page3 = await store.getFeedbacks({ projectName: "test-project", page: 3, limit: 2 });
        (0, import_vitest.expect)(page3.feedbacks).toHaveLength(1);
      });
      (0, import_vitest.it)("returns an empty page with the total when the page lies far past the end", async () => {
        for (let i = 0; i < 3; i++) {
          await store.createFeedback(createInput());
        }
        const farPages = [
          { page: 2 ** 31, limit: 2 },
          { page: 1e18, limit: 100 },
          { page: Number.MAX_SAFE_INTEGER, limit: 50 },
          { page: 1e308, limit: 100 }
        ];
        for (const { page, limit } of farPages) {
          const result = await store.getFeedbacks({ projectName: "test-project", page, limit });
          (0, import_vitest.expect)(result.feedbacks).toEqual([]);
          (0, import_vitest.expect)(result.total).toBe(3);
        }
      });
      (0, import_vitest.it)("caps limit at 100", async () => {
        for (let i = 0; i < 105; i++) {
          await store.createFeedback(createInput({ annotations: [] }));
        }
        const result = await store.getFeedbacks({ projectName: "test-project", limit: 200 });
        (0, import_vitest.expect)(result.total).toBe(105);
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(100);
      });
      (0, import_vitest.it)("defaults to a page of 50 when limit is omitted", async () => {
        for (let i = 0; i < 51; i++) {
          await store.createFeedback(createInput({ annotations: [] }));
        }
        const result = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(result.total).toBe(51);
        (0, import_vitest.expect)(result.feedbacks).toHaveLength(50);
      });
    });
    (0, import_vitest.describe)("findByClientId", () => {
      (0, import_vitest.it)("returns the record when found", async () => {
        const created = await store.createFeedback(createInput({ clientId: "find-me" }));
        const found = await store.findByClientId("find-me");
        (0, import_vitest.expect)(found).not.toBeNull();
        (0, import_vitest.expect)(found?.id).toBe(created.id);
      });
      (0, import_vitest.it)("returns null when not found", async () => {
        (0, import_vitest.expect)(await store.findByClientId("nope")).toBeNull();
      });
    });
    (0, import_vitest.describe)("persisted round-trip", () => {
      async function reread(clientId) {
        const { feedbacks } = await store.getFeedbacks({ projectName: "test-project" });
        return [await store.findByClientId(clientId), feedbacks.find((f) => f.clientId === clientId)];
      }
      (0, import_vitest.it)("annotations, screenshotRegion and diagnostics survive a re-read", async () => {
        const screenshotRegion = { xPct: 0.1234, yPct: 0.5678, wPct: 0.25, hPct: 0.125 };
        const diagnostics = {
          console: [{ level: "warn", timestamp: "2026-01-01T00:00:00.000Z", message: "slow" }],
          network: []
        };
        const created = await store.createFeedback(
          createInput({ clientId: "round-trip", screenshotRegion, diagnostics })
        );
        for (const record of await reread("round-trip")) {
          (0, import_vitest.expect)(record?.id).toBe(created.id);
          (0, import_vitest.expect)(record?.annotations).toEqual(created.annotations);
          (0, import_vitest.expect)(record?.screenshotRegion).toEqual(screenshotRegion);
          (0, import_vitest.expect)(record?.diagnostics).toEqual(diagnostics);
        }
      });
      (0, import_vitest.it)("context comes back as the object that was sent, and as null when omitted (when kept)", async () => {
        const context = JSON.parse(
          `{"version":"4.2.0","build":1204,"ratio":0.5,"beta":false,"tenant":null,"flags":["a",{"b":[]}],"nested":{"\xFC":"\xE9 \\"quoted\\""},
            "$type":"DateTime","set":{"value":1},"__proto__":{"admin":true},"constructor":"x","":"empty key"}`
        );
        const created = await store.createFeedback(createInput({ clientId: "with-context", context }));
        if (created.context === void 0) return;
        const without = await store.createFeedback(createInput({ clientId: "without-context" }));
        const empty = await store.createFeedback(createInput({ clientId: "empty-context", context: {} }));
        for (const record of [created, ...await reread("with-context")]) {
          (0, import_vitest.expect)(record?.context).toEqual(context);
          (0, import_vitest.expect)(Object.keys(record?.context ?? {}).sort()).toEqual(Object.keys(context).sort());
        }
        for (const record of [without, ...await reread("without-context")]) {
          (0, import_vitest.expect)(record?.context).toBeNull();
        }
        for (const record of [empty, ...await reread("empty-context")]) {
          (0, import_vitest.expect)(record?.context).toEqual({});
        }
      });
      (0, import_vitest.it)("refuses a context of several megabytes, or nested thousands of levels deep (when kept)", async () => {
        const probe = await store.createFeedback(createInput({ clientId: "probe", context: { version: "1" } }));
        if (probe.context === void 0) return;
        const deep = JSON.parse(`{"a":${"[".repeat(1e5)}${"]".repeat(1e5)}}`);
        for (const [clientId, context] of Object.entries({ large: { log: "x".repeat(4e6) }, deep })) {
          await (0, import_vitest.expect)(store.createFeedback(createInput({ clientId, context }))).rejects.toSatisfy(isStoreValueTooLong);
          (0, import_vitest.expect)(await store.findByClientId(clientId)).toBeNull();
        }
      });
      (0, import_vitest.it)("an update's status and resolvedAt are visible on re-read", async () => {
        const created = await store.createFeedback(createInput({ clientId: "update-me" }));
        const resolvedAt = /* @__PURE__ */ new Date("2026-01-15T10:00:00.000Z");
        await store.updateFeedback(created.id, { status: "resolved", resolvedAt });
        for (const record of await reread("update-me")) {
          (0, import_vitest.expect)(record?.status).toBe("resolved");
          (0, import_vitest.expect)(record?.resolvedAt).toEqual(resolvedAt);
          (0, import_vitest.expect)(record?.annotations).toEqual(created.annotations);
        }
        await store.updateFeedback(created.id, { status: "open", resolvedAt: null });
        for (const record of await reread("update-me")) {
          (0, import_vitest.expect)(record?.status).toBe("open");
          (0, import_vitest.expect)(record?.resolvedAt).toBeNull();
        }
      });
    });
    (0, import_vitest.describe)("text holding NUL or an unpaired surrogate", () => {
      function expectSentOrReplaced(actual, sent) {
        (0, import_vitest.expect)([sent, toStorableText(sent)]).toContain(actual);
      }
      (0, import_vitest.it)("is stored in a feedback, its annotation and diagnostics, and found by clientId and search", async () => {
        const clientId = "odd-\0-\uDC00";
        const message = "Total shows a\0b \uD83D";
        const diagnostics = {
          console: [{ level: "error", timestamp: "2026-01-01T00:00:00.000Z", message: "cut \uD83D" }],
          network: [
            {
              url: "https://api.example.com/\0",
              method: "GET",
              status: 0,
              durationMs: 1,
              timestamp: "2026-01-01T00:00:00.000Z"
            }
          ]
        };
        const created = await store.createFeedback(
          createInput({
            clientId,
            message,
            annotations: [{ ...MINIMAL_ANNOTATION, textSnippet: "Pay\0", neighborText: "\uDE00 next" }],
            diagnostics,
            context: { "key \0": "value \uD83D" }
          })
        );
        const [contextEntry] = Object.entries(created.context ?? {});
        if (contextEntry) {
          expectSentOrReplaced(contextEntry[0], "key \0");
          expectSentOrReplaced(contextEntry[1], "value \uD83D");
        }
        expectSentOrReplaced(created.clientId, clientId);
        expectSentOrReplaced(created.message, message);
        expectSentOrReplaced(created.annotations[0]?.textSnippet, "Pay\0");
        expectSentOrReplaced(created.annotations[0]?.neighborText, "\uDE00 next");
        expectSentOrReplaced(created.diagnostics?.console[0]?.message, "cut \uD83D");
        expectSentOrReplaced(created.diagnostics?.network[0]?.url, "https://api.example.com/\0");
        const found = await store.findByClientId(clientId);
        (0, import_vitest.expect)(found?.id).toBe(created.id);
        (0, import_vitest.expect)(found?.clientId).toBe(created.clientId);
        (0, import_vitest.expect)(found?.message).toBe(created.message);
        (0, import_vitest.expect)(found?.annotations).toEqual(created.annotations);
        (0, import_vitest.expect)(found?.diagnostics).toEqual(created.diagnostics);
        (0, import_vitest.expect)(found?.context).toEqual(created.context);
        for (const search of ["a\0b", "\uD83D"]) {
          const { feedbacks } = await store.getFeedbacks({ projectName: "test-project", search });
          (0, import_vitest.expect)(feedbacks.map((f) => f.id)).toEqual([created.id]);
        }
      });
      (0, import_vitest.it)("is found in a project name by every project-scoped call", async () => {
        const projectName = "site-\0\uD83D";
        const created = await store.createFeedback(createInput({ projectName }));
        expectSentOrReplaced(created.projectName, projectName);
        const { feedbacks, total } = await store.getFeedbacks({ projectName });
        (0, import_vitest.expect)(total).toBe(1);
        (0, import_vitest.expect)(feedbacks[0]?.id).toBe(created.id);
        if (store.verifyProjectOwnership) {
          await (0, import_vitest.expect)(store.verifyProjectOwnership(created.id, projectName)).resolves.toBe(true);
        }
        await store.deleteAllFeedbacks(projectName);
        (0, import_vitest.expect)((await store.getFeedbacks({ projectName })).total).toBe(0);
      });
      (0, import_vitest.it)("is stored in a comment and read back with the thread (when implemented)", async () => {
        if (!store.addComment) return;
        const fb = await store.createFeedback(createInput({ clientId: "odd-thread" }));
        const body = "Seen \uD83D\0";
        const comment = await store.addComment(fb.id, commentInput({ body, clientId: "odd-comment-\0" }));
        expectSentOrReplaced(comment.body, body);
        (0, import_vitest.expect)((await store.findByClientId("odd-thread"))?.comments).toEqual([comment]);
      });
    });
    (0, import_vitest.describe)("updateFeedback", () => {
      (0, import_vitest.it)("updates status to resolved with resolvedAt", async () => {
        const fb = await store.createFeedback(createInput());
        const resolvedAt = /* @__PURE__ */ new Date();
        const updated = await store.updateFeedback(fb.id, { status: "resolved", resolvedAt });
        (0, import_vitest.expect)(updated.status).toBe("resolved");
        (0, import_vitest.expect)(updated.resolvedAt).toEqual(resolvedAt);
        (0, import_vitest.expect)(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(fb.updatedAt.getTime());
      });
      (0, import_vitest.it)("updates status to in_progress with resolvedAt null", async () => {
        const fb = await store.createFeedback(createInput());
        const updated = await store.updateFeedback(fb.id, { status: "in_progress", resolvedAt: null });
        (0, import_vitest.expect)(updated.status).toBe("in_progress");
        (0, import_vitest.expect)(updated.resolvedAt).toBeNull();
      });
      (0, import_vitest.it)("updates status to wont_fix with the given resolvedAt", async () => {
        const fb = await store.createFeedback(createInput());
        const resolvedAt = /* @__PURE__ */ new Date();
        const updated = await store.updateFeedback(fb.id, { status: "wont_fix", resolvedAt });
        (0, import_vitest.expect)(updated.status).toBe("wont_fix");
        (0, import_vitest.expect)(updated.resolvedAt).toEqual(resolvedAt);
      });
      (0, import_vitest.it)("throws StoreNotFoundError for unknown id", async () => {
        await (0, import_vitest.expect)(store.updateFeedback("unknown", { status: "resolved", resolvedAt: /* @__PURE__ */ new Date() })).rejects.toSatisfy(
          isStoreNotFound
        );
      });
      (0, import_vitest.it)("can reopen a closed feedback", async () => {
        const fb = await store.createFeedback(createInput());
        await store.updateFeedback(fb.id, { status: "resolved", resolvedAt: /* @__PURE__ */ new Date() });
        const reopened = await store.updateFeedback(fb.id, { status: "open", resolvedAt: null });
        (0, import_vitest.expect)(reopened.status).toBe("open");
        (0, import_vitest.expect)(reopened.resolvedAt).toBeNull();
        await store.updateFeedback(fb.id, { status: "wont_fix", resolvedAt: /* @__PURE__ */ new Date() });
        const reopenedAgain = await store.updateFeedback(fb.id, { status: "open", resolvedAt: null });
        (0, import_vitest.expect)(reopenedAgain.status).toBe("open");
        (0, import_vitest.expect)(reopenedAgain.resolvedAt).toBeNull();
      });
    });
    (0, import_vitest.describe)("deleteFeedback", () => {
      (0, import_vitest.it)("removes the feedback", async () => {
        const fb = await store.createFeedback(createInput());
        await store.deleteFeedback(fb.id);
        const { total } = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(total).toBe(0);
      });
      (0, import_vitest.it)("throws StoreNotFoundError for unknown id", async () => {
        await (0, import_vitest.expect)(store.deleteFeedback("unknown")).rejects.toSatisfy(isStoreNotFound);
      });
      (0, import_vitest.it)("removes only the target from a multi-record set", async () => {
        const a = await store.createFeedback(createInput());
        const b = await store.createFeedback(createInput());
        const c = await store.createFeedback(createInput());
        await store.deleteFeedback(b.id);
        const { feedbacks, total } = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(total).toBe(2);
        (0, import_vitest.expect)(feedbacks.map((f) => f.id).sort()).toEqual([a.id, c.id].sort());
      });
    });
    (0, import_vitest.describe)("concurrent mutations", () => {
      async function createMany(count) {
        const created = [];
        for (let i = 0; i < count; i++) created.push(await store.createFeedback(createInput({ annotations: [] })));
        return created;
      }
      (0, import_vitest.it)("concurrent updates all apply", async () => {
        const created = await createMany(4);
        await Promise.all(
          created.map((f) => store.updateFeedback(f.id, { status: "resolved", resolvedAt: /* @__PURE__ */ new Date() }))
        );
        const { total } = await store.getFeedbacks({ projectName: "test-project", status: "resolved" });
        (0, import_vitest.expect)(total).toBe(4);
      });
      (0, import_vitest.it)("concurrent deletes all apply", async () => {
        const [kept, ...doomed] = await createMany(4);
        await Promise.all(doomed.map((f) => store.deleteFeedback(f.id)));
        const { feedbacks } = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(feedbacks.map((f) => f.id)).toEqual([kept?.id]);
      });
      (0, import_vitest.it)("concurrent updates and deletes on different records all apply", async () => {
        const [a, b, c, d] = await createMany(4);
        if (!a || !b || !c || !d) throw new Error("fixture");
        await Promise.all([
          store.updateFeedback(a.id, { status: "in_progress", resolvedAt: null }),
          store.deleteFeedback(b.id),
          store.updateFeedback(c.id, { status: "wont_fix", resolvedAt: /* @__PURE__ */ new Date() }),
          store.deleteFeedback(d.id)
        ]);
        const { feedbacks } = await store.getFeedbacks({ projectName: "test-project" });
        const statusById = Object.fromEntries(feedbacks.map((f) => [f.id, f.status]));
        (0, import_vitest.expect)(statusById).toEqual({ [a.id]: "in_progress", [c.id]: "wont_fix" });
      });
      (0, import_vitest.it)("concurrent creates with distinct clientIds all persist", async () => {
        const created = await Promise.all(
          Array.from({ length: 4 }, () => store.createFeedback(createInput({ annotations: [] })))
        );
        const { feedbacks } = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(feedbacks.map((f) => f.id).sort()).toEqual(created.map((f) => f.id).sort());
      });
      (0, import_vitest.it)("concurrent creates with the same clientId store one record and hand out only its id", async () => {
        const input = createInput({ clientId: "same-id" });
        const results = await Promise.allSettled([store.createFeedback(input), store.createFeedback(input)]);
        const { feedbacks } = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(feedbacks).toHaveLength(1);
        const returned = results.flatMap((r) => r.status === "fulfilled" ? [r.value.id] : []);
        (0, import_vitest.expect)(returned).toHaveLength(1);
        for (const id of returned) (0, import_vitest.expect)(id).toBe(feedbacks[0]?.id);
        for (const r of results) if (r.status === "rejected") (0, import_vitest.expect)(r.reason).toSatisfy(isStoreDuplicate);
      });
    });
    (0, import_vitest.describe)("deleteAllFeedbacks", () => {
      (0, import_vitest.it)("removes all feedbacks for a project but keeps others", async () => {
        await store.createFeedback(createInput({ projectName: "delete-me" }));
        await store.createFeedback(createInput({ projectName: "delete-me" }));
        await store.createFeedback(createInput({ projectName: "keep-me" }));
        await store.deleteAllFeedbacks("delete-me");
        (0, import_vitest.expect)((await store.getFeedbacks({ projectName: "delete-me" })).total).toBe(0);
        (0, import_vitest.expect)((await store.getFeedbacks({ projectName: "keep-me" })).total).toBe(1);
      });
      (0, import_vitest.it)("is a no-op when project has no feedbacks", async () => {
        await (0, import_vitest.expect)(store.deleteAllFeedbacks("nonexistent")).resolves.toBeUndefined();
      });
    });
    (0, import_vitest.describe)("persistence failures", () => {
      async function whileWritesFail(act) {
        const restore = failWrites(store);
        try {
          await (0, import_vitest.expect)(act()).rejects.toSatisfy(isStorePersistence);
        } finally {
          restore();
        }
      }
      import_vitest.it.skipIf(!failWrites)("a create the backend refuses rejects and stores nothing", async () => {
        await whileWritesFail(() => store.createFeedback(createInput({ clientId: "lost-create" })));
        (0, import_vitest.expect)(await store.findByClientId("lost-create")).toBeNull();
        (0, import_vitest.expect)((await store.getFeedbacks({ projectName: "test-project" })).total).toBe(0);
      });
      import_vitest.it.skipIf(!failWrites)("an update the backend refuses rejects and keeps the previous status", async () => {
        const fb = await store.createFeedback(createInput({ clientId: "lost-update" }));
        await whileWritesFail(() => store.updateFeedback(fb.id, { status: "resolved", resolvedAt: /* @__PURE__ */ new Date() }));
        const kept = await store.findByClientId("lost-update");
        (0, import_vitest.expect)(kept?.status).toBe("open");
        (0, import_vitest.expect)(kept?.resolvedAt).toBeNull();
      });
      import_vitest.it.skipIf(!failWrites)("a delete the backend refuses rejects and keeps the record", async () => {
        const fb = await store.createFeedback(createInput({ clientId: "lost-delete" }));
        await whileWritesFail(() => store.deleteFeedback(fb.id));
        (0, import_vitest.expect)((await store.findByClientId("lost-delete"))?.id).toBe(fb.id);
      });
      import_vitest.it.skipIf(!failWrites)("a project delete the backend refuses rejects and keeps every record", async () => {
        await store.createFeedback(createInput({ projectName: "lost-wipe" }));
        await store.createFeedback(createInput({ projectName: "lost-wipe" }));
        await whileWritesFail(() => store.deleteAllFeedbacks("lost-wipe"));
        (0, import_vitest.expect)((await store.getFeedbacks({ projectName: "lost-wipe" })).total).toBe(2);
      });
      import_vitest.it.skipIf(!failWrites)(
        "a comment post or delete the backend refuses rejects and keeps the thread (when implemented)",
        async () => {
          if (!store.addComment || !store.deleteComment) return;
          const addComment = store.addComment.bind(store);
          const deleteComment = store.deleteComment.bind(store);
          const fb = await store.createFeedback(createInput({ clientId: "lost-thread" }));
          const kept = await addComment(fb.id, commentInput());
          await whileWritesFail(() => addComment(fb.id, commentInput()));
          await whileWritesFail(() => deleteComment(fb.id, kept.id));
          (0, import_vitest.expect)((await store.findByClientId("lost-thread"))?.comments).toEqual([kept]);
        }
      );
    });
    (0, import_vitest.describe)("verifyProjectOwnership", () => {
      (0, import_vitest.it)("returns true for the owning project, false otherwise (when implemented)", async () => {
        if (!store.verifyProjectOwnership) return;
        const fb = await store.createFeedback(createInput({ projectName: "owner" }));
        await (0, import_vitest.expect)(store.verifyProjectOwnership(fb.id, "owner")).resolves.toBe(true);
        await (0, import_vitest.expect)(store.verifyProjectOwnership(fb.id, "intruder")).resolves.toBe(false);
        await (0, import_vitest.expect)(store.verifyProjectOwnership("unknown-id", "owner")).resolves.toBe(false);
      });
    });
    (0, import_vitest.describe)("createFeedbackIfAbsent", () => {
      (0, import_vitest.it)("reports an insert, then the existing record for the same clientId (when implemented)", async () => {
        if (!store.createFeedbackIfAbsent) return;
        const input = createInput({ clientId: "once-id" });
        const first = await store.createFeedbackIfAbsent(input);
        const second = await store.createFeedbackIfAbsent(input);
        (0, import_vitest.expect)(first.created).toBe(true);
        (0, import_vitest.expect)(second).toEqual({ feedback: import_vitest.expect.objectContaining({ id: first.feedback.id }), created: false });
        (0, import_vitest.expect)((await store.getFeedbacks({ projectName: "test-project" })).total).toBe(1);
      });
      (0, import_vitest.it)("reports exactly one insert when concurrent calls race on the same clientId (when implemented)", async () => {
        if (!store.createFeedbackIfAbsent) return;
        const createFeedbackIfAbsent = store.createFeedbackIfAbsent.bind(store);
        const concurrentCallerCount = 5;
        const input = createInput({ clientId: "race-id" });
        const outcomes = await Promise.all(
          Array.from({ length: concurrentCallerCount }, () => createFeedbackIfAbsent(input))
        );
        const insertedOutcomes = outcomes.filter((outcome) => outcome.created);
        (0, import_vitest.expect)(insertedOutcomes).toHaveLength(1);
        const insertedId = insertedOutcomes[0]?.feedback.id;
        for (const outcome of outcomes) (0, import_vitest.expect)(outcome.feedback.id).toBe(insertedId);
        const { feedbacks, total } = await store.getFeedbacks({ projectName: "test-project" });
        (0, import_vitest.expect)(total).toBe(1);
        (0, import_vitest.expect)(feedbacks[0]?.id).toBe(insertedId);
      });
    });
    (0, import_vitest.describe)("comments", () => {
      async function threadsOf(clientId, projectName = "test-project") {
        const { feedbacks } = await store.getFeedbacks({ projectName });
        const listed = feedbacks.find((f) => f.clientId === clientId);
        const found = await store.findByClientId(clientId);
        return [listed?.comments, found?.comments];
      }
      (0, import_vitest.it)("starts every feedback with an empty thread (when implemented)", async () => {
        if (!store.addComment) return;
        const fb = await store.createFeedback(createInput({ clientId: "empty-thread" }));
        (0, import_vitest.expect)(fb.comments).toEqual([]);
        for (const thread of await threadsOf("empty-thread")) (0, import_vitest.expect)(thread).toEqual([]);
      });
      (0, import_vitest.it)("appends comments oldest first and returns the thread on every read (when implemented)", async () => {
        if (!store.addComment) return;
        const fb = await store.createFeedback(createInput({ clientId: "threaded" }));
        const first = await store.addComment(
          fb.id,
          commentInput({ body: "Still broken on staging", authorRole: "client", clientId: "c-first" })
        );
        const second = await store.addComment(
          fb.id,
          commentInput({ body: "Fixed in the next deploy", authorEmail: "" })
        );
        (0, import_vitest.expect)(first).toEqual({
          id: import_vitest.expect.any(String),
          feedbackId: fb.id,
          body: "Still broken on staging",
          authorName: "Bob",
          authorEmail: "bob@test.com",
          authorRole: "client",
          clientId: "c-first",
          createdAt: import_vitest.expect.any(Date)
        });
        (0, import_vitest.expect)(second.id).not.toBe(first.id);
        (0, import_vitest.expect)(second.authorEmail).toBe("");
        (0, import_vitest.expect)(second.createdAt.getTime()).toBeGreaterThanOrEqual(first.createdAt.getTime());
        for (const thread of await threadsOf("threaded")) (0, import_vitest.expect)(thread).toEqual([first, second]);
        const updated = await store.updateFeedback(fb.id, { status: "in_progress", resolvedAt: null });
        (0, import_vitest.expect)(updated.comments).toEqual([first, second]);
      });
      (0, import_vitest.it)("leaves other threads and the feedback's updatedAt untouched (when implemented)", async () => {
        if (!store.addComment) return;
        const fb = await store.createFeedback(createInput({ clientId: "commented" }));
        await store.createFeedback(createInput({ clientId: "bystander" }));
        await store.addComment(fb.id, commentInput());
        for (const thread of await threadsOf("bystander")) (0, import_vitest.expect)(thread).toEqual([]);
        (0, import_vitest.expect)((await store.findByClientId("commented"))?.updatedAt).toEqual(fb.updatedAt);
      });
      (0, import_vitest.it)("is idempotent on clientId, whichever thread the replay names (when implemented)", async () => {
        if (!store.addComment) return;
        const fb = await store.createFeedback(createInput({ clientId: "replayed" }));
        const other = await store.createFeedback(createInput({ clientId: "replay-target" }));
        const input = commentInput({ clientId: "retried-post" });
        const first = await store.addComment(fb.id, input);
        await (0, import_vitest.expect)(store.addComment(fb.id, input)).resolves.toEqual(first);
        await (0, import_vitest.expect)(store.addComment(other.id, input)).resolves.toEqual(first);
        for (const thread of await threadsOf("replayed")) (0, import_vitest.expect)(thread).toEqual([first]);
        for (const thread of await threadsOf("replay-target")) (0, import_vitest.expect)(thread).toEqual([]);
      });
      (0, import_vitest.it)("stores one comment when concurrent posts share a clientId (when implemented)", async () => {
        if (!store.addComment) return;
        const addComment = store.addComment.bind(store);
        const fb = await store.createFeedback(createInput({ clientId: "raced-post" }));
        const input = commentInput({ clientId: "same-comment" });
        const results = await Promise.all(Array.from({ length: 4 }, () => addComment(fb.id, input)));
        for (const result of results) (0, import_vitest.expect)(result.id).toBe(results[0]?.id);
        for (const thread of await threadsOf("raced-post")) (0, import_vitest.expect)(thread?.map((c) => c.id)).toEqual([results[0]?.id]);
      });
      (0, import_vitest.it)("reports an insert, then the existing comment for the same clientId (when implemented)", async () => {
        if (!store.addCommentIfAbsent) return;
        const fb = await store.createFeedback(createInput({ clientId: "reported-post" }));
        const input = commentInput({ clientId: "reported-comment" });
        const first = await store.addCommentIfAbsent(fb.id, input);
        const second = await store.addCommentIfAbsent(fb.id, input);
        const viaAddComment = await store.addComment?.(fb.id, input);
        (0, import_vitest.expect)(first).toEqual({
          comment: import_vitest.expect.objectContaining({ feedbackId: fb.id, clientId: input.clientId }),
          created: true
        });
        (0, import_vitest.expect)(second).toEqual({ comment: first.comment, created: false });
        (0, import_vitest.expect)(viaAddComment).toEqual(first.comment);
        for (const thread of await threadsOf("reported-post")) (0, import_vitest.expect)(thread).toEqual([first.comment]);
      });
      (0, import_vitest.it)("reports exactly one insert when concurrent posts race on the same clientId (when implemented)", async () => {
        if (!store.addCommentIfAbsent) return;
        const addCommentIfAbsent = store.addCommentIfAbsent.bind(store);
        const fb = await store.createFeedback(createInput({ clientId: "reported-race" }));
        const input = commentInput({ clientId: "raced-comment" });
        const outcomes = await Promise.all(Array.from({ length: 4 }, () => addCommentIfAbsent(fb.id, input)));
        const inserted = outcomes.filter((outcome) => outcome.created);
        (0, import_vitest.expect)(inserted).toHaveLength(1);
        for (const outcome of outcomes) (0, import_vitest.expect)(outcome.comment.id).toBe(inserted[0]?.comment.id);
        for (const thread of await threadsOf("reported-race"))
          (0, import_vitest.expect)(thread?.map((c) => c.id)).toEqual([inserted[0]?.comment.id]);
      });
      (0, import_vitest.it)("throws addComment's errors from addCommentIfAbsent too (when implemented)", async () => {
        if (!store.addCommentIfAbsent) return;
        await (0, import_vitest.expect)(store.addCommentIfAbsent("unknown-id", commentInput())).rejects.toSatisfy(isStoreNotFound);
      });
      (0, import_vitest.it)("throws StoreNotFoundError when commenting on an unknown feedback (when implemented)", async () => {
        if (!store.addComment) return;
        await (0, import_vitest.expect)(store.addComment("unknown-id", commentInput())).rejects.toSatisfy(isStoreNotFound);
      });
      (0, import_vitest.it)(`refuses a client comment past ${MAX_COMMENTS_PER_FEEDBACK} per thread with StoreLimitError, never a team one (when implemented)`, async () => {
        if (!store.addComment) return;
        const client = () => commentInput({ authorRole: "client" });
        const fb = await store.createFeedback(createInput({ clientId: "full-thread" }));
        const other = await store.createFeedback(createInput({ clientId: "roomy-thread" }));
        await store.addComment(fb.id, commentInput({ authorRole: "team" }));
        let last = await store.addComment(fb.id, client());
        for (let i = 1; i < MAX_COMMENTS_PER_FEEDBACK; i++) last = await store.addComment(fb.id, client());
        await (0, import_vitest.expect)(store.addComment(fb.id, client())).rejects.toSatisfy(isStoreLimit);
        await (0, import_vitest.expect)(store.addComment(fb.id, commentInput({ authorRole: "team" }))).resolves.toMatchObject({
          authorRole: "team"
        });
        await (0, import_vitest.expect)(store.addComment(fb.id, { ...client(), clientId: last.clientId })).resolves.toEqual(last);
        await (0, import_vitest.expect)(store.addComment(other.id, client())).resolves.toMatchObject({ feedbackId: other.id });
        for (const thread of await threadsOf("full-thread")) (0, import_vitest.expect)(thread).toHaveLength(MAX_COMMENTS_PER_FEEDBACK + 2);
      });
      (0, import_vitest.it)("deletes one comment and keeps the rest of the thread (when implemented)", async () => {
        if (!store.addComment || !store.deleteComment) return;
        const fb = await store.createFeedback(createInput({ clientId: "pruned" }));
        const doomed = await store.addComment(fb.id, commentInput({ body: "Typo, ignore me" }));
        const kept = await store.addComment(fb.id, commentInput({ body: "The real reply" }));
        await store.deleteComment(fb.id, doomed.id);
        for (const thread of await threadsOf("pruned")) (0, import_vitest.expect)(thread).toEqual([kept]);
      });
      (0, import_vitest.it)("refuses to delete a comment through another feedback's thread (when implemented)", async () => {
        if (!store.addComment || !store.deleteComment) return;
        const fb = await store.createFeedback(createInput({ clientId: "authorized-thread" }));
        const other = await store.createFeedback(createInput({ clientId: "foreign-thread" }));
        const foreign = await store.addComment(other.id, commentInput());
        await (0, import_vitest.expect)(store.deleteComment(fb.id, foreign.id)).rejects.toSatisfy(isStoreNotFound);
        await (0, import_vitest.expect)(store.deleteComment(fb.id, "unknown-comment")).rejects.toSatisfy(isStoreNotFound);
        await (0, import_vitest.expect)(store.deleteComment("unknown-id", foreign.id)).rejects.toSatisfy(isStoreNotFound);
        for (const thread of await threadsOf("foreign-thread")) (0, import_vitest.expect)(thread).toEqual([foreign]);
      });
      (0, import_vitest.it)("deletes the thread with its feedback (when implemented)", async () => {
        if (!store.addComment || !store.deleteComment) return;
        const single = await store.createFeedback(createInput({ clientId: "deleted-alone" }));
        const bulk = await store.createFeedback(createInput({ projectName: "wiped", clientId: "deleted-in-bulk" }));
        const singleComment = await store.addComment(single.id, commentInput({ clientId: "orphan-1" }));
        const bulkComment = await store.addComment(bulk.id, commentInput({ clientId: "orphan-2" }));
        await store.deleteFeedback(single.id);
        await store.deleteAllFeedbacks("wiped");
        await (0, import_vitest.expect)(store.deleteComment(single.id, singleComment.id)).rejects.toSatisfy(isStoreNotFound);
        await (0, import_vitest.expect)(store.deleteComment(bulk.id, bulkComment.id)).rejects.toSatisfy(isStoreNotFound);
        const fresh = await store.createFeedback(createInput({ clientId: "after-delete" }));
        for (const clientId of ["orphan-1", "orphan-2"]) {
          const comment = await store.addComment(fresh.id, commentInput({ clientId }));
          (0, import_vitest.expect)(comment.feedbackId).toBe(fresh.id);
        }
      });
      (0, import_vitest.it)("keeps every comment and status change when they race on one store (when implemented)", async () => {
        if (!store.addComment || !store.deleteComment) return;
        const addComment = store.addComment.bind(store);
        const fb = await store.createFeedback(createInput({ clientId: "busy" }));
        const other = await store.createFeedback(createInput({ clientId: "busy-too" }));
        const doomed = await addComment(fb.id, commentInput());
        const [, first, , second, , third] = await Promise.all([
          store.updateFeedback(fb.id, { status: "in_progress", resolvedAt: null }),
          addComment(fb.id, commentInput()),
          store.updateFeedback(other.id, { status: "resolved", resolvedAt: /* @__PURE__ */ new Date() }),
          addComment(fb.id, commentInput()),
          store.deleteComment(fb.id, doomed.id),
          addComment(other.id, commentInput())
        ]);
        const busy = await store.findByClientId("busy");
        (0, import_vitest.expect)(busy?.status).toBe("in_progress");
        (0, import_vitest.expect)(busy?.comments?.map((c) => c.id).sort()).toEqual([first.id, second.id].sort());
        const busyToo = await store.findByClientId("busy-too");
        (0, import_vitest.expect)(busyToo?.status).toBe("resolved");
        (0, import_vitest.expect)(busyToo?.comments?.map((c) => c.id)).toEqual([third.id]);
      });
    });
  });
}
//# sourceMappingURL=testing.cjs.map