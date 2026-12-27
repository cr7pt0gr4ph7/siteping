import * as drizzle_orm_pg_core from 'drizzle-orm/pg-core';
import { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { S as ScreenshotObjectStore } from './object-store-Y1EAvwfF.cjs';

/**
 * Build the screenshots table for PostgreSQL. Export it from your Drizzle
 * schema so `drizzle-kit` migrates it:
 *
 * ```ts
 * export const sitepingScreenshots = createSitepingScreenshotsPgTable();
 * ```
 */
declare function createSitepingScreenshotsPgTable(name?: string): drizzle_orm_pg_core.PgTableWithColumns<{
    name: string;
    schema: undefined;
    columns: {
        key: drizzle_orm_pg_core.PgColumn<{
            name: "key";
            tableName: string;
            dataType: "string";
            columnType: "PgText";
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
        }, {}, {}>;
        contentType: drizzle_orm_pg_core.PgColumn<{
            name: "content_type";
            tableName: string;
            dataType: "string";
            columnType: "PgText";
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
        }, {}, {}>;
        bytes: drizzle_orm_pg_core.PgColumn<{
            name: "bytes";
            tableName: string;
            dataType: "custom";
            columnType: "PgCustomColumn";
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
            pgColumnBuilderBrand: "PgCustomColumnBuilderBrand";
        }>;
        createdAt: drizzle_orm_pg_core.PgColumn<{
            name: "created_at";
            tableName: string;
            dataType: "date";
            columnType: "PgTimestamp";
            data: Date;
            driverParam: string;
            notNull: true;
            hasDefault: true;
            isPrimaryKey: false;
            isAutoincrement: false;
            hasRuntimeDefault: false;
            enumValues: undefined;
            baseColumn: never;
            identity: undefined;
            generated: undefined;
        }, {}, {}>;
    };
    dialect: "pg";
}>;
type SitepingScreenshotsPgTable = ReturnType<typeof createSitepingScreenshotsPgTable>;
type AnyPgDatabase = PgDatabase<PgQueryResultHKT, any, any>;
interface PgScreenshotObjectStoreOptions {
    /** Where `createScreenshotServeHandler` is mounted, e.g. `https://app.example.com/api/siteping/screenshots`. */
    publicBaseUrl: string;
    /** The table from `createSitepingScreenshotsPgTable` — pass it when you renamed it. */
    table?: SitepingScreenshotsPgTable | undefined;
}
/**
 * Screenshots stored as `bytea` rows in PostgreSQL through Drizzle — keeps
 * everything in the database you already run. Serve them with
 * `createScreenshotServeHandler`.
 */
declare function createPgScreenshotObjectStore(db: AnyPgDatabase, { publicBaseUrl, table }: PgScreenshotObjectStoreOptions): ScreenshotObjectStore;

export { ScreenshotObjectStore, createPgScreenshotObjectStore, createSitepingScreenshotsPgTable };
export type { PgScreenshotObjectStoreOptions, SitepingScreenshotsPgTable };
