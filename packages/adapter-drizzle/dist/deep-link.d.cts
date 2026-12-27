import type { FeedbackRecord } from "./types.cjs";
/**
 * `url` resolved against `base`, when the result is an http(s) URL. A
 * record's `url` is client-supplied: without the scheme allowlist, a crafted
 * feedback (`javascript:…`, `data:…`) would turn into a live link.
 */
export declare function parseHttpUrl(url: string, base?: string): URL | null;
/**
 * Whether a screenshot URL is safe to render as an `<img src>`, in the
 * widget's panel and the dashboard alike. A store can hold any string there
 * (a direct store caller, a custom `ScreenshotStorage`, a migrated database):
 * a `javascript:`, `data:text/html` or `data:image/svg+xml` URL — SVG can
 * carry external `<image href>` references — or an arbitrary host would make
 * the viewer fetch from it, leaking their IP and user agent. Browsers never
 * run scripts from an `<img>`, but the fetch itself still happens.
 */
export declare function isSafeImageUrl(url: string): boolean;
/**
 * Link that opens a feedback's page with the widget focused on it —
 * `?<param>=<id>`, read by the widget's `deepLink` option. Relative record
 * URLs (the widget stores `location.pathname` by default) resolve against
 * `base`. Null when there is no safe http(s) target.
 */
export declare function buildDeepLink(record: Pick<FeedbackRecord, "id" | "url">, param: string, base?: string): string | null;
