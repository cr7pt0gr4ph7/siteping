import {
  DEFAULT_SCREENSHOTS_TABLE_NAME,
  POSTGRES_OBJECT_STORE_NAME,
  SCREENSHOTS_TABLE_COLUMNS,
  createDatabaseObjectStore,
  toBytes
} from "./chunk-7AWOKK5P.js";
import "./chunk-BNEOPJSD.js";
import "./chunk-WP4ENUYO.js";
import "./chunk-O6NHTIHG.js";

// src/backends/drizzle-pg.ts
import { eq } from "drizzle-orm";
import { customType, pgTable, text, timestamp } from "drizzle-orm/pg-core";
var bytea = customType({
  dataType: () => "bytea",
  toDriver: (bytes) => typeof Buffer === "undefined" ? bytes : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength),
  fromDriver: toBytes
});
function createSitepingScreenshotsPgTable(name = DEFAULT_SCREENSHOTS_TABLE_NAME) {
  return pgTable(name, {
    key: text(SCREENSHOTS_TABLE_COLUMNS.key).primaryKey(),
    contentType: text(SCREENSHOTS_TABLE_COLUMNS.contentType).notNull(),
    bytes: bytea(SCREENSHOTS_TABLE_COLUMNS.bytes).notNull(),
    createdAt: timestamp(SCREENSHOTS_TABLE_COLUMNS.createdAt, { withTimezone: true, precision: 3 }).notNull().defaultNow()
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
  createPgScreenshotObjectStore,
  createSitepingScreenshotsPgTable
};
//# sourceMappingURL=drizzle-pg.js.map