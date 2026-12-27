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

// src/backends/drizzle-pg.ts
var drizzle_pg_exports = {};
__export(drizzle_pg_exports, {
  createPgScreenshotObjectStore: () => createPgScreenshotObjectStore,
  createSitepingScreenshotsPgTable: () => createSitepingScreenshotsPgTable
});
module.exports = __toCommonJS(drizzle_pg_exports);
var import_drizzle_orm = require("drizzle-orm");
var import_pg_core = require("drizzle-orm/pg-core");

// src/constants/database.ts
var DEFAULT_SCREENSHOTS_TABLE_NAME = "siteping_screenshots";
var POSTGRES_OBJECT_STORE_NAME = "PostgreSQL";
var SCREENSHOTS_TABLE_COLUMNS = {
  key: "key",
  contentType: "content_type",
  bytes: "bytes",
  createdAt: "created_at"
};
function formatUnexpectedBinaryColumnDataMessage(receivedType) {
  return `[siteping] database screenshot store: expected binary column data (Buffer, Uint8Array or ArrayBuffer), got ${receivedType}`;
}

// src/core/binary.ts
function toBytes(value) {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
  }
  throw new TypeError(formatUnexpectedBinaryColumnDataMessage(typeof value));
}

// src/constants/errors.ts
var OBJECT_STORE_REQUEST_FAILED_CODE = "OBJECT_STORE_REQUEST_FAILED";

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

// src/core/database-object-store.ts
function describeQueryError(error) {
  const chain = /* @__PURE__ */ new Set([error]);
  let innermost = error;
  while (innermost instanceof Error && innermost.cause instanceof Error && !chain.has(innermost.cause)) {
    innermost = innermost.cause;
    chain.add(innermost);
  }
  const [message = ""] = (innermost instanceof Error ? innermost.message : String(innermost)).split("\n", 1);
  const code = innermost?.code;
  return typeof code === "string" || typeof code === "number" ? `${code}: ${message}` : message;
}
function createDatabaseObjectStore({
  name,
  publicBaseUrl,
  gateway
}) {
  const query = async (statement, key, run) => {
    try {
      return await run();
    } catch (error) {
      throw new ObjectStoreRequestError(name, statement, key, null, { cause: describeQueryError(error) });
    }
  };
  return {
    name,
    ...createPublicUrlMapping(publicBaseUrl),
    async put({ key, bytes, contentType }) {
      await query("INSERT", key, () => gateway.insertRow({ key, bytes, contentType }));
    },
    async remove(key) {
      await query("DELETE", key, () => gateway.deleteRowByKey(key));
    },
    async get(key) {
      return await query("SELECT", key, () => gateway.findRowByKey(key)) ?? null;
    }
  };
}

// src/backends/drizzle-pg.ts
var bytea = (0, import_pg_core.customType)({
  dataType: () => "bytea",
  toDriver: (bytes) => typeof Buffer === "undefined" ? bytes : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength),
  fromDriver: toBytes
});
function createSitepingScreenshotsPgTable(name = DEFAULT_SCREENSHOTS_TABLE_NAME) {
  return (0, import_pg_core.pgTable)(name, {
    key: (0, import_pg_core.text)(SCREENSHOTS_TABLE_COLUMNS.key).primaryKey(),
    contentType: (0, import_pg_core.text)(SCREENSHOTS_TABLE_COLUMNS.contentType).notNull(),
    bytes: bytea(SCREENSHOTS_TABLE_COLUMNS.bytes).notNull(),
    createdAt: (0, import_pg_core.timestamp)(SCREENSHOTS_TABLE_COLUMNS.createdAt, { withTimezone: true, precision: 3 }).notNull().defaultNow()
  });
}
function createPgScreenshotObjectStore(db, { publicBaseUrl, table = createSitepingScreenshotsPgTable() }) {
  return createDatabaseObjectStore({
    name: POSTGRES_OBJECT_STORE_NAME,
    publicBaseUrl,
    gateway: {
      async insertRow({ key, bytes, contentType }) {
        await db.insert(table).values({ key, bytes, contentType });
      },
      async deleteRowByKey(key) {
        await db.delete(table).where((0, import_drizzle_orm.eq)(table.key, key));
      },
      async findRowByKey(key) {
        const [row] = await db.select({ bytes: table.bytes, contentType: table.contentType }).from(table).where((0, import_drizzle_orm.eq)(table.key, key)).limit(1);
        return row;
      }
    }
  });
}
//# sourceMappingURL=drizzle-pg.cjs.map