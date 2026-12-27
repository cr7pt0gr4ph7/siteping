import {
  checkApiBaseUrl,
  checkPositiveInteger,
  checkTimeout,
  checkToken
} from "./chunk-U5LRLTZT.js";
import {
  SITEPING_ISSUE_LABEL,
  TRACKER_MAX_LISTED_PAGES,
  UnlabelledIssueError,
  createJsonHttpClient,
  isClosedStatus
} from "./chunk-Y23ESSKN.js";

// src/constants/gitlab.ts
var GITLAB_API_BASE_URL = "https://gitlab.com/api/v4";
var GITLAB_PROJECT_PATTERN = /^(?!.*\.git$)(?:\d+|[\w.-]+(?:\/[\w.-]+)+)$/;
var GITLAB_PAGE_SIZE = 100;
var GITLAB_LABEL_SEPARATOR = ",";
var GITLAB_STATE_EVENT = {
  close: "close",
  reopen: "reopen"
};

// src/providers/gitlab.ts
function toTrackedIssue(issue, body) {
  return { reference: { key: String(issue.iid), url: issue.web_url }, body, isOpen: issue.state === "opened" };
}
function createGitLabTracker({
  project,
  token,
  apiBaseUrl = GITLAB_API_BASE_URL,
  fetch,
  timeoutMs,
  maxListedPages = TRACKER_MAX_LISTED_PAGES
}) {
  const isProject = typeof project === "number" ? Number.isSafeInteger(project) && project > 0 : GITLAB_PROJECT_PATTERN.test(project);
  if (!isProject) {
    throw new Error('[siteping] createGitLabTracker: project must be a numeric id or a full path like "group/project"');
  }
  const credential = checkToken("createGitLabTracker", token);
  checkApiBaseUrl("createGitLabTracker", apiBaseUrl);
  checkTimeout("createGitLabTracker", timeoutMs);
  checkPositiveInteger("createGitLabTracker", "maxListedPages", maxListedPages);
  const request = createJsonHttpClient({
    tracker: "GitLab",
    baseUrl: apiBaseUrl,
    // Not `PRIVATE-TOKEN`: fetch forwards custom headers across a cross-origin
    // redirect (an SSO proxy, a moved instance), and strips `Authorization`.
    headers: { Authorization: `Bearer ${credential}` },
    ...fetch ? { fetch } : {},
    ...timeoutMs === void 0 ? {} : { timeoutMs }
  });
  const issuesPath = `/projects/${encodeURIComponent(String(project))}/issues`;
  return {
    name: "GitLab",
    async createIssue({ title, body, labels }) {
      const issue = await request({
        method: "POST",
        path: issuesPath,
        body: { title, description: body, labels: labels.join(GITLAB_LABEL_SEPARATOR) }
      });
      if (labels.includes(SITEPING_ISSUE_LABEL) && !issue.labels.includes(SITEPING_ISSUE_LABEL)) {
        throw new UnlabelledIssueError(
          "GitLab",
          `#${issue.iid}`,
          `GitLab ignores labels set by Guest members: give the token at least the Reporter role on ${project}.`
        );
      }
      return { key: String(issue.iid), url: issue.web_url };
    },
    async updateIssueStatus(reference, status) {
      const stateEvent = isClosedStatus(status) ? GITLAB_STATE_EVENT.close : GITLAB_STATE_EVENT.reopen;
      await request({ method: "PUT", path: `${issuesPath}/${reference.key}`, body: { state_event: stateEvent } });
    },
    async addComment(reference, body) {
      await request({ method: "POST", path: `${issuesPath}/${reference.key}/notes`, body: { body } });
    },
    async listComments(reference) {
      const bodies = [];
      for (let page = 1; page <= maxListedPages; page++) {
        const notes = await request({
          method: "GET",
          path: `${issuesPath}/${reference.key}/notes`,
          query: { per_page: String(GITLAB_PAGE_SIZE), page: String(page) }
        });
        bodies.push(...notes.filter((note) => !note.system).map((note) => note.body));
        if (notes.length < GITLAB_PAGE_SIZE) break;
      }
      return bodies;
    },
    async searchSitepingIssues(feedbackId) {
      const issues = await request({
        method: "GET",
        path: issuesPath,
        query: {
          labels: SITEPING_ISSUE_LABEL,
          state: "all",
          search: feedbackId,
          in: "description",
          per_page: String(GITLAB_PAGE_SIZE)
        }
      });
      return {
        issues: issues.flatMap((issue) => issue.description ? [toTrackedIssue(issue, issue.description)] : []),
        truncated: issues.length === GITLAB_PAGE_SIZE
      };
    },
    async findSitepingIssues(marker, { maxPages = maxListedPages } = {}) {
      const matches = [];
      for (let page = 1; page <= Math.min(maxPages, maxListedPages); page++) {
        const issues = await request({
          method: "GET",
          path: issuesPath,
          query: { labels: SITEPING_ISSUE_LABEL, state: "all", per_page: String(GITLAB_PAGE_SIZE), page: String(page) }
        });
        for (const issue of issues) {
          if (!issue.description?.includes(marker)) continue;
          matches.push(toTrackedIssue(issue, issue.description));
        }
        if (issues.length < GITLAB_PAGE_SIZE) return { issues: matches, truncated: false };
      }
      return { issues: matches, truncated: true };
    }
  };
}
export {
  createGitLabTracker
};
//# sourceMappingURL=gitlab.js.map