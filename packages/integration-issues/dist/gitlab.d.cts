import { I as IssueTracker } from './issue-tracker-BFswIf_w.cjs';
export { a as IssueReference } from './issue-tracker-BFswIf_w.cjs';
import './siteping-core.cjs';

interface GitLabTrackerOptions {
    /** Numeric project id or full path (`group/subgroup/project`). */
    project: string | number;
    /** Personal, project or group access token with the `api` scope. */
    token: string;
    /** Self-managed instance API root, e.g. `https://gitlab.acme.com/api/v4`. */
    apiBaseUrl?: string | undefined;
    fetch?: typeof fetch | undefined;
    timeoutMs?: number | undefined;
    /**
     * Most pages of 100 issues listed, newest first: on a project-wide delete,
     * and to find a feedback's issue when the search fails. After a search
     * that answered, one page is listed. Defaults to 10: past the 1,000 newest
     * SitePing issues, a project delete is refused, and so is a lookup the
     * search did not settle.
     */
    maxListedPages?: number | undefined;
}
/**
 * `IssueTracker` on GitLab Issues (gitlab.com or self-managed). GitLab has
 * no close reason, so `resolved` and `wont_fix` both close the issue.
 */
declare function createGitLabTracker({ project, token, apiBaseUrl, fetch, timeoutMs, maxListedPages, }: GitLabTrackerOptions): IssueTracker;

export { IssueTracker, createGitLabTracker };
export type { GitLabTrackerOptions };
