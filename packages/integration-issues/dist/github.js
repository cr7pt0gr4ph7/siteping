import {
  checkApiBaseUrl,
  checkPositiveInteger,
  checkTimeout,
  checkToken
} from "./chunk-T72BJJQF.js";
import {
  SITEPING_ISSUE_LABEL,
  TRACKER_MAX_LISTED_PAGES,
  UnlabelledIssueError,
  createJsonHttpClient
} from "./chunk-VLRERWA4.js";

// src/constants/github.ts
var GITHUB_API_BASE_URL = "https://api.github.com";
var GITHUB_API_VERSION = "2022-11-28";
var GITHUB_ACCEPT_HEADER = "application/vnd.github+json";
var GITHUB_USER_AGENT = "siteping-integration-issues";
var GITHUB_REPOSITORY_PATTERN = /^[\w.-]+\/(?![\w.-]*\.git$)[\w.-]+$/;
var GITHUB_PAGE_SIZE = 100;
var GITHUB_STATE_REASON = {
  completed: "completed",
  notPlanned: "not_planned",
  reopened: "reopened"
};

// src/providers/github.ts
function toTrackedIssue(issue, body) {
  return { reference: { key: String(issue.number), url: issue.html_url }, body, isOpen: issue.state === "open" };
}
function toGitHubState(status) {
  if (status === "resolved") return { state: "closed", state_reason: GITHUB_STATE_REASON.completed };
  if (status === "wont_fix") return { state: "closed", state_reason: GITHUB_STATE_REASON.notPlanned };
  return { state: "open", state_reason: GITHUB_STATE_REASON.reopened };
}
function createGitHubTracker({
  repository,
  token,
  apiBaseUrl = GITHUB_API_BASE_URL,
  fetch,
  timeoutMs,
  maxListedPages = TRACKER_MAX_LISTED_PAGES
}) {
  if (!GITHUB_REPOSITORY_PATTERN.test(repository)) {
    throw new Error('[siteping] createGitHubTracker: repository must be "owner/name"');
  }
  const credential = checkToken("createGitHubTracker", token);
  checkApiBaseUrl("createGitHubTracker", apiBaseUrl);
  checkTimeout("createGitHubTracker", timeoutMs);
  checkPositiveInteger("createGitHubTracker", "maxListedPages", maxListedPages);
  const request = createJsonHttpClient({
    tracker: "GitHub",
    baseUrl: apiBaseUrl,
    headers: {
      Accept: GITHUB_ACCEPT_HEADER,
      Authorization: `Bearer ${credential}`,
      "User-Agent": GITHUB_USER_AGENT,
      "X-GitHub-Api-Version": GITHUB_API_VERSION
    },
    ...fetch ? { fetch } : {},
    ...timeoutMs === void 0 ? {} : { timeoutMs }
  });
  const issuesPath = `/repos/${repository}/issues`;
  return {
    name: "GitHub",
    async createIssue({ title, body, labels }) {
      const issue = await request({ method: "POST", path: issuesPath, body: { title, body, labels } });
      const kept = issue.labels.map((label) => (typeof label === "string" ? label : label.name)?.toLowerCase());
      if (labels.includes(SITEPING_ISSUE_LABEL) && !kept.includes(SITEPING_ISSUE_LABEL)) {
        throw new UnlabelledIssueError(
          "GitHub",
          `#${issue.number}`,
          `GitHub drops labels set by accounts without write access: give the token's account write access to ${repository}.`
        );
      }
      return { key: String(issue.number), url: issue.html_url };
    },
    async updateIssueStatus(reference, status) {
      await request({ method: "PATCH", path: `${issuesPath}/${reference.key}`, body: toGitHubState(status) });
    },
    async addComment(reference, body) {
      await request({ method: "POST", path: `${issuesPath}/${reference.key}/comments`, body: { body } });
    },
    async listComments(reference) {
      const bodies = [];
      for (let page = 1; page <= maxListedPages; page++) {
        const comments = await request({
          method: "GET",
          path: `${issuesPath}/${reference.key}/comments`,
          query: { per_page: String(GITHUB_PAGE_SIZE), page: String(page) }
        });
        bodies.push(...comments.map((comment) => comment.body ?? ""));
        if (comments.length < GITHUB_PAGE_SIZE) break;
      }
      return bodies;
    },
    async searchSitepingIssues(feedbackId) {
      const { items, total_count, incomplete_results } = await request({
        method: "GET",
        path: "/search/issues",
        query: {
          q: `repo:${repository} is:issue label:${SITEPING_ISSUE_LABEL} in:body "${feedbackId.replaceAll('"', "")}"`,
          per_page: String(GITHUB_PAGE_SIZE)
        }
      });
      return {
        issues: items.flatMap((issue) => issue.body ? [toTrackedIssue(issue, issue.body)] : []),
        // `incomplete_results`: the query timed out on GitHub's side.
        truncated: incomplete_results || total_count > items.length
      };
    },
    // The search index can hold an issue's state from before a change made seconds ago.
    async getIssue(reference) {
      const issue = await request({ method: "GET", path: `${issuesPath}/${reference.key}` });
      return toTrackedIssue(issue, issue.body ?? "");
    },
    // Listed by label (consistent right after creation, unlike the search index).
    async findSitepingIssues(marker, { maxPages = maxListedPages } = {}) {
      const matches = [];
      for (let page = 1; page <= Math.min(maxPages, maxListedPages); page++) {
        const issues = await request({
          method: "GET",
          path: issuesPath,
          query: { labels: SITEPING_ISSUE_LABEL, state: "all", per_page: String(GITHUB_PAGE_SIZE), page: String(page) }
        });
        for (const issue of issues) {
          if (issue.pull_request || !issue.body?.includes(marker)) continue;
          matches.push(toTrackedIssue(issue, issue.body));
        }
        if (issues.length < GITHUB_PAGE_SIZE) return { issues: matches, truncated: false };
      }
      return { issues: matches, truncated: true };
    }
  };
}
export {
  createGitHubTracker
};
//# sourceMappingURL=github.js.map