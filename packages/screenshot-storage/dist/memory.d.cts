import { S as ScreenshotObjectStore } from './object-store-Y1EAvwfF.cjs';

interface MemoryObjectStoreOptions {
    /** Where `createScreenshotServeHandler` is mounted, e.g. `https://app.example.com/api/siteping/screenshots`. */
    publicBaseUrl: string;
}
/** Screenshots kept in process memory — for development, demos and tests. Lost on restart. */
declare function createMemoryObjectStore({ publicBaseUrl }: MemoryObjectStoreOptions): ScreenshotObjectStore & {
    /** Keys currently stored. */
    keys(): string[];
};

export { ScreenshotObjectStore, createMemoryObjectStore };
export type { MemoryObjectStoreOptions };
