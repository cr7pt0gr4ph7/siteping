import * as drizzle_orm_sqlite_core from 'drizzle-orm/sqlite-core';
import { LibSQLDatabase } from 'drizzle-orm/libsql';
import { S as ScreenshotObjectStore } from './object-store-Y1EAvwfF.cjs';

/**
 * Build the screenshots table for SQLite / libSQL (Turso). Export it from
 * your Drizzle schema so `drizzle-kit` migrates it:
 *
 * ```ts
 * export const sitepingScreenshots = createSitepingScreenshotsSqliteTable();
 * ```
 */
declare function createSitepingScreenshotsSqliteTable(name?: string): drizzle_orm_sqlite_core.SQLiteTableWithColumns<{
    name: string;
    schema: undefined;
    columns: {
        key: drizzle_orm_sqlite_core.SQLiteColumn<{
            name: "key";
            tableName: string;
            dataType: "string";
            columnType: "SQLiteText";
            data: string;
            driverParam: string;
            notNull: true;
            hasDefault: false;
            isPrimaryKey: true;
            isAutoincrement: false;
            hasRuntimeDefault: false;
            enumValues: [string, ...string[]];
            baseColumn: never;
            identity: undefined;
            generated: undefined;
        }, {}, {
            length: number | undefined;
        }>;
        contentType: drizzle_orm_sqlite_core.SQLiteColumn<{
            name: "content_type";
            tableName: string;
            dataType: "string";
            columnType: "SQLiteText";
            data: string;
            driverParam: string;
            notNull: true;
            hasDefault: false;
            isPrimaryKey: false;
            isAutoincrement: false;
            hasRuntimeDefault: false;
            enumValues: [string, ...string[]];
            baseColumn: never;
            identity: undefined;
            generated: undefined;
        }, {}, {
            length: number | undefined;
        }>;
        bytes: drizzle_orm_sqlite_core.SQLiteColumn<{
            name: "bytes";
            tableName: string;
            dataType: "custom";
            columnType: "SQLiteCustomColumn";
            data: Uint8Array<ArrayBuffer>;
            driverParam: unknown;
            notNull: true;
            hasDefault: false;
            isPrimaryKey: false;
            isAutoincrement: false;
            hasRuntimeDefault: false;
            enumValues: undefined;
            baseColumn: never;
            identity: undefined;
            generated: undefined;
        }, {}, {
            sqliteColumnBuilderBrand: "SQLiteCustomColumnBuilderBrand";
        }>;
        createdAt: drizzle_orm_sqlite_core.SQLiteColumn<{
            name: "created_at";
            tableName: string;
            dataType: "date";
            columnType: "SQLiteTimestamp";
            data: Date;
            driverParam: number;
            notNull: true;
            hasDefault: true;
            isPrimaryKey: false;
            isAutoincrement: false;
            hasRuntimeDefault: true;
            enumValues: undefined;
            baseColumn: never;
            identity: undefined;
            generated: undefined;
        }, {}, {}>;
    };
    dialect: "sqlite";
}>;
type SitepingScreenshotsSqliteTable = ReturnType<typeof createSitepingScreenshotsSqliteTable>;
type AnyLibSQLDatabase = LibSQLDatabase<any>;
interface LibSQLScreenshotObjectStoreOptions {
    /** Where `createScreenshotServeHandler` is mounted, e.g. `https://app.example.com/api/siteping/screenshots`. */
    publicBaseUrl: string;
    /** The table from `createSitepingScreenshotsSqliteTable` — pass it when you renamed it. */
    table?: SitepingScreenshotsSqliteTable | undefined;
}
/**
 * Screenshots stored as `blob` rows in Turso / libSQL through Drizzle.
 * Serve them with `createScreenshotServeHandler`.
 */
declare function createLibSQLScreenshotObjectStore(db: AnyLibSQLDatabase, { publicBaseUrl, table }: LibSQLScreenshotObjectStoreOptions): ScreenshotObjectStore;

export { ScreenshotObjectStore, createLibSQLScreenshotObjectStore, createSitepingScreenshotsSqliteTable };
export type { LibSQLScreenshotObjectStoreOptions, SitepingScreenshotsSqliteTable };
