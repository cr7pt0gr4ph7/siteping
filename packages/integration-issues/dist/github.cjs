"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/providers/github.ts
var github_exports = {};
__export(github_exports, {
  createGitHubTracker: () => createGitHubTracker
});
module.exports = __toCommonJS(github_exports);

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

// src/constants/http.ts
var TRACKER_REQUEST_TIMEOUT_MS = 5e3;
var TIMER_MAX_DELAY_MS = 2147483647;
var TRACKER_MAX_LISTED_PAGES = 10;

// src/constants/issue-format.ts
var SITEPING_ISSUE_LABEL = "siteping";

// ../core/src/deep-link.ts
function parseHttpUrl(url, base) {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

// src/constants/errors.ts
var ISSUE_TRACKER_REQUEST_FAILED_CODE = "ISSUE_TRACKER_REQUEST_FAILED";
var UNLABELLED_ISSUE_CODE = "UNLABELLED_ISSUE";

// src/core/http-client.ts
var IssueTrackerRequestError = class extends Error {
  constructor(tracker, method, path, status, options) {
    super(
      `[siteping] ${tracker} API ${method} ${path} failed${status === null ? "" : ` with status ${status}`}`,
      options
    );
    this.tracker = tracker;
    this.method = method;
    this.path = path;
    this.status = status;
    this.name = "IssueTrackerRequestError";
  }
  tracker;
  method;
  path;
  status;
  code = ISSUE_TRACKER_REQUEST_FAILED_CODE;
};
var UnlabelledIssueError = class extends Error {
  code = UNLABELLED_ISSUE_CODE;
  constructor(tracker, issue, remedy) {
    super(
      `[siteping] ${tracker} created issue ${issue} without its "siteping" label, so status changes and deletes cannot find it. ${remedy}`
    );
    this.name = "UnlabelledIssueError";
  }
};
function createJsonHttpClient({
  tracker,
  baseUrl,
  headers,
  fetch: fetchImplementation = globalThis.fetch,
  timeoutMs = TRACKER_REQUEST_TIMEOUT_MS
}) {
  const toUrl = (path, query = {}) => {
    const url = new URL(`${baseUrl.replace(/\/$/, "")}${path}`);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    return url;
  };
  return async function request({ method, path, query, body }) {
    const url = toUrl(path, query);
    const logPath = url.pathname;
    let response;
    try {
      response = await fetchImplementation(url, {
        method,
        headers: body === void 0 ? headers : { ...headers, "Content-Type": "application/json" },
        ...body === void 0 ? {} : { body: JSON.stringify(body) },
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (cause) {
      throw new IssueTrackerRequestError(tracker, method, logPath, null, { cause });
    }
    if (!response.ok) {
      throw new IssueTrackerRequestError(tracker, method, logPath, response.status, {
        cause: await response.text().catch(() => void 0)
      });
    }
    if (response.status === 204) return void 0;
    try {
      return await response.json();
    } catch (cause) {
      throw new IssueTrackerRequestError(tracker, method, logPath, response.status, { cause });
    }
  };
}

// src/core/tracker-options.ts
function checkToken(factory, token) {
  const trimmed = typeof token === "string" ? token.trim() : "";
  if (!/^[\x21-\x7E]+$/.test(trimmed)) {
    throw new Error(
      `[siteping] ${factory}: token must be a non-empty string of visible ASCII characters. Look for a line break, space or invisible character pasted with it.`
    );
  }
  return trimmed;
}
function checkApiBaseUrl(factory, apiBaseUrl) {
  const url = parseHttpUrl(apiBaseUrl);
  if (!url) {
    throw new Error(`[siteping] ${factory}: apiBaseUrl must be an absolute http(s) URL`);
  }
  if (url.username || url.password) {
    throw new Error(`[siteping] ${factory}: apiBaseUrl must not carry credentials. Pass the token as \`token\`.`);
  }
}
function checkPositiveInteger(factory, option, value) {
  if (value !== void 0 && !(Number.isSafeInteger(value) && value > 0)) {
    throw new Error(`[siteping] ${factory}: ${option} must be a positive integer, got ${value}`);
  }
}
function checkTimeout(factory, timeoutMs) {
  checkPositiveInteger(factory, "timeoutMs", timeoutMs);
  if (timeoutMs !== void 0 && timeoutMs > TIMER_MAX_DELAY_MS) {
    throw new Error(`[siteping] ${factory}: timeoutMs must be at most ${TIMER_MAX_DELAY_MS}, got ${timeoutMs}`);
  }
}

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
//# sourceMappingURL=github.cjs.map