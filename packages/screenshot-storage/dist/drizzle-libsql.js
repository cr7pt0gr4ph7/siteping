import {
  DEFAULT_SCREENSHOTS_TABLE_NAME,
  LIBSQL_OBJECT_STORE_NAME,
  SCREENSHOTS_TABLE_COLUMNS,
  createDatabaseObjectStore,
  toBytes
} from "./chunk-7Q33YSQR.js";
import "./chunk-YFTDMWM6.js";
import "./chunk-WP4ENUYO.js";
import "./chunk-GXTZOOYB.js";

// src/backends/drizzle-libsql.ts
import { eq } from "drizzle-orm";
import { customType, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
var blob = customType({
  dataType: () => "blob",
  toDriver: (bytes) => bytes,
  fromDriver: toBytes
});
function createSitepingScreenshotsSqliteTable(name = DEFAULT_SCREENSHOTS_TABLE_NAME) {
  return sqliteTable(name, {
    key: text(SCREENSHOTS_TABLE_COLUMNS.key).primaryKey(),
    contentType: text(SCREENSHOTS_TABLE_COLUMNS.contentType).notNull(),
    bytes: blob(SCREENSHOTS_TABLE_COLUMNS.bytes).notNull(),
    createdAt: integer(SCREENSHOTS_TABLE_COLUMNS.createdAt, { mode: "timestamp_ms" }).notNull().$defaultFn(() => /* @__PURE__ */ new Date())
  });
}
function createLibSQLScreenshotObjectStore(db, { publicBaseUrl, table = createSitepingScreenshotsSqliteTable() }) {
  return createDatabaseObjectStore({
    name: LIBSQL_OBJECT_STORE_NAME,
    publicBaseUrl,
    gateway: {
      async insertRow({ key, bytes, contentType }) {
        await db.insert(table).values({ key, bytes, contentType });
      },
      async deleteRowByKey(key) {
        await db.delete(table).where(eq(table.key, key));
      },
      async findRowByKey(key) {
        const [row] = await db.select({ bytes: table.bytes, contentType: table.contentType }).from(table).where(eq(table.key, key)).limit(1);
        return row;
      }
    }
  });
}
export {
  createLibSQLScreenshotObjectStore,
  createSitepingScreenshotsSqliteTable
};
//# sourceMappingURL=drizzle-libsql.js.map