import {
  createPublicUrlMapping
} from "./chunk-ES2Y7V6K.js";
import {
  ObjectStoreRequestError
} from "./chunk-WP4ENUYO.js";

// src/constants/database.ts
var DEFAULT_SCREENSHOTS_TABLE_NAME = "siteping_screenshots";
var POSTGRES_OBJECT_STORE_NAME = "PostgreSQL";
var LIBSQL_OBJECT_STORE_NAME = "libSQL";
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

export {
  DEFAULT_SCREENSHOTS_TABLE_NAME,
  POSTGRES_OBJECT_STORE_NAME,
  LIBSQL_OBJECT_STORE_NAME,
  SCREENSHOTS_TABLE_COLUMNS,
  toBytes,
  createDatabaseObjectStore
};
//# sourceMappingURL=chunk-E5PCEYTE.js.map