import { I as IssueTracker } from './issue-tracker-BFswIf_w.cjs';
export { a as IssueReference } from './issue-tracker-BFswIf_w.cjs';
import './siteping-core.cjs';

interface GitHubTrackerOptions {
    /** `owner/name` of the repository issues are created in. */
    repository: string;
    /** Token with `issues: write` (fine-grained) or `repo` scope. */
    token: string;
    /** GitHub Enterprise Server API root, e.g. `https://github.acme.com/api/v3`. */
    apiBaseUrl?: string | undefined;
    fetch?: typeof fetch | undefined;
    timeoutMs?: number | undefined;
    /**
     * Most pages of 100 issues listed, newest first: on a project-wide delete,
     * and to find a feedback's issue when the search fails. After a search
     * that answered, one page is listed (its index lags a few seconds behind a
     * new issue). Defaults to 10: past the 1,000 newest SitePing issues, a
     * project delete is refused, and so is a lookup the search did not settle.
     */
    maxListedPages?: number | undefined;
}
/** `IssueTracker` on GitHub Issues (github.com or Enterprise Server). */
declare function createGitHubTracker({ repository, token, apiBaseUrl, fetch, timeoutMs, maxListedPages, }: GitHubTrackerOptions): IssueTracker;

export { IssueTracker, createGitHubTracker };
export type { GitHubTrackerOptions };
