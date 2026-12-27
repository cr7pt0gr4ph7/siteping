import { FeedbackRecord } from './siteping-core.cjs';
import { I as IssueTracker, a as IssueReference } from './issue-tracker-BFswIf_w.cjs';
export { b as IssueDraft, c as IssueListing, T as TrackedIssue } from './issue-tracker-BFswIf_w.cjs';

/** Title and Markdown body of an issue. */
interface IssueContent {
    title: string;
    body: string;
}
interface IssueFormatOptions {
    /** Applied to every free-text value copied from the feedback (message, author, URLs, user agent, diagnostics). */
    redact: (text: string) => string;
    /** Query parameter of the widget's deep link, or `false` to omit the link. */
    deepLinkParam: string | false;
    /** Include the reviewer's email next to their name. Off by default: issues are often public. */
    includeAuthorEmail: boolean;
    /**
     * Base that relative page URLs resolve against, e.g. `https://acme.com`,
     * and the only origin the deep link may point to.
     */
    siteUrl?: string | undefined;
}
/**
 * Default Markdown rendering — GitHub and GitLab render it. Every value
 * copied from the feedback is quoted as code (see `markdown.ts`); the deep
 * link is an autolink, which the URL parser has already percent-encoded.
 */
declare function formatIssue(feedback: FeedbackRecord, options: IssueFormatOptions): IssueContent;

interface IssueTrackerHooksOptions {
    /** Where issues live — `createGitHubTracker`, `createGitLabTracker` or your own. */
    tracker: IssueTracker;
    /** Extra labels on trackers that support them (the `siteping` label is always added). */
    labels?: readonly string[] | undefined;
    /**
     * Redact secrets from free text before it leaves your server. The
     * built-in format applies it; a custom `formatIssue` gets it in its
     * `options`, and the feedback unredacted. Defaults to no redaction.
     */
    redact?: ((text: string) => string) | undefined;
    /**
     * Origin of the site the widget runs on, e.g. `https://acme.com`. Page
     * URLs resolve against it (the widget records `location.pathname` by
     * default), and the deep link only ever points to it: without it, issues
     * carry no deep link.
     */
    siteUrl?: string | undefined;
    /** Query parameter of the widget's deep link (`SitepingConfig.deepLink`), or `false` to omit it. */
    deepLinkParam?: string | false | undefined;
    /** Include reviewer emails in issues. Defaults to `false` — issues are often public. */
    includeAuthorEmail?: boolean | undefined;
    /**
     * Replace the default Markdown. `options` are what the exported
     * `formatIssue` takes: call it to extend the default issue. The linking
     * marker is prepended to whatever you return, as its first line.
     */
    formatIssue?: ((feedback: FeedbackRecord, options: IssueFormatOptions) => IssueContent) | undefined;
    /**
     * Name of this deployment when several share one repository (staging and
     * production, say). It goes into each issue's marker, and the hooks only
     * touch issues of the same name; an unnamed deployment only touches
     * unnamed ones. An empty string counts as no name.
     */
    instance?: string | undefined;
    /**
     * Called with each issue opened, e.g. to send its link to a chat or keep
     * it. A throw is logged like a failed creation. The visitor's request
     * waits for it, and so do the feedback's later status changes and deletes
     * and its project's next delete: it must not wait for one in turn.
     */
    onIssueCreated?: ((feedback: FeedbackRecord, issue: IssueReference) => void | Promise<void>) | undefined;
    /** Close / reopen the issue when the feedback status changes. Defaults to `true`. */
    syncStatus?: boolean | undefined;
    /**
     * Comment left on issues whose feedback is deleted. A hidden marker goes
     * above it, and a retried delete looks for that: the text may vary.
     */
    deletedCommentText?: ((feedbackId: string) => string) | undefined;
}
/**
 * What a delete removes: one feedback, or every feedback of a project —
 * `@siteping/server`'s `SitepingDeletionTarget`, restated so this package
 * depends on no server version: one 0.x release installs next to any
 * server. A type test keeps the two identical.
 */
type DeletionTarget = {
    kind: "single";
    id: string;
    projectName: string;
} | {
    kind: "project";
    projectName: string;
};
/**
 * The hooks `createIssueTrackerHooks` returns, typed structurally against
 * `@siteping/server`'s `SitepingLifecycleHooks`. They never read the request
 * context: they fit either access policy without widening the principal
 * the handler infers, and a hook of your own can call the one it replaces.
 */
interface IssueTrackerHooks {
    onCreated(feedback: FeedbackRecord): Promise<void>;
    onUpdated(feedback: FeedbackRecord): Promise<void>;
    onDeleting(target: DeletionTarget): Promise<void>;
}
/**
 * Keep one tracker issue per feedback through `@siteping/server` hooks:
 * create it on `onCreated`, sync its state on `onUpdated`, and close it with
 * a comment on `onDeleting` — a failure there aborts the delete, so the
 * feedback survives until its issue could be cleaned up.
 *
 * Issues are linked to feedbacks by a hidden marker on the first line of
 * their body, so no extra column is needed in your database.
 *
 * @example
 * ```ts
 * import { createIssueTrackerHooks } from "@siteping/integration-issues";
 * import { createGitHubTracker } from "@siteping/integration-issues/github";
 *
 * createSitepingHandler({
 *   store,
 *   access,
 *   hooks: createIssueTrackerHooks({
 *     tracker: createGitHubTracker({ repository: "acme/site", token: process.env.GITHUB_TOKEN! }),
 *   }),
 * });
 * ```
 */
declare function createIssueTrackerHooks({ tracker, labels, redact, siteUrl, deepLinkParam, includeAuthorEmail, formatIssue: customFormatIssue, instance: instanceName, onIssueCreated, syncStatus, deletedCommentText, }: IssueTrackerHooksOptions): IssueTrackerHooks;

/**
 * A tracker API call that failed — carries what is needed to debug it, never the token.
 * Match it with {@link isIssueTrackerRequestError} rather than `instanceof`
 * (CommonJS entry points each bundle their own copy of the class).
 */
declare class IssueTrackerRequestError extends Error {
    readonly tracker: string;
    readonly method: string;
    readonly path: string;
    readonly status: number | null;
    readonly code = "ISSUE_TRACKER_REQUEST_FAILED";
    constructor(tracker: string, method: string, path: string, status: number | null, options?: {
        cause?: unknown;
    });
}
/**
 * The tracker created the issue but dropped its `siteping` label, which
 * every later lookup filters on: status changes and deletes would silently
 * stop reaching it. Raised so the handler logs the missing permission.
 * Match it with {@link isUnlabelledIssueError} rather than `instanceof`.
 */
declare class UnlabelledIssueError extends Error {
    readonly code = "UNLABELLED_ISSUE";
    constructor(tracker: string, issue: string, remedy: string);
}
/**
 * Whether `error` is a failed tracker request. Matches on the stable `code`,
 * not `instanceof`: in CommonJS the `github` and `gitlab` entries each bundle
 * their own copy of the class, so their errors are not instances of the class
 * imported from the package root.
 *
 * @param error - Any thrown value.
 */
declare function isIssueTrackerRequestError(error: unknown): error is IssueTrackerRequestError;
/**
 * Whether `error` reports an issue created without its `siteping` label,
 * matched on its stable `code` for the reason given on {@link isIssueTrackerRequestError}.
 *
 * @param error - Any thrown value.
 */
declare function isUnlabelledIssueError(error: unknown): error is UnlabelledIssueError;

export { IssueReference, IssueTracker, IssueTrackerRequestError, UnlabelledIssueError, createIssueTrackerHooks, formatIssue, isIssueTrackerRequestError, isUnlabelledIssueError };
export type { IssueContent, IssueFormatOptions, IssueTrackerHooks, IssueTrackerHooksOptions };
