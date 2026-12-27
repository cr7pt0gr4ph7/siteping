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

// src/providers/gitlab.ts
var gitlab_exports = {};
__export(gitlab_exports, {
  createGitLabTracker: () => createGitLabTracker
});
module.exports = __toCommonJS(gitlab_exports);

// ../core/src/deep-link.ts
function parseHttpUrl(url, base) {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

// ../core/src/types.ts
var CLOSED_FEEDBACK_STATUSES = ["resolved", "wont_fix"];
function isClosedStatus(status) {
  return CLOSED_FEEDBACK_STATUSES.includes(status);
}

// src/constants/gitlab.ts
var GITLAB_API_BASE_URL = "https://gitlab.com/api/v4";
var GITLAB_PROJECT_PATTERN = /^(?!.*\.git$)(?:\d+|[\w.-]+(?:\/[\w.-]+)+)$/;
var GITLAB_PAGE_SIZE = 100;
var GITLAB_LABEL_SEPARATOR = ",";
var GITLAB_STATE_EVENT = {
  close: "close",
  reopen: "reopen"
};

// src/constants/http.ts
var TRACKER_REQUEST_TIMEOUT_MS = 5e3;
var TIMER_MAX_DELAY_MS = 2147483647;
var TRACKER_MAX_LISTED_PAGES = 10;

// src/constants/issue-format.ts
var SITEPING_ISSUE_LABEL = "siteping";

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
//# sourceMappingURL=gitlab.cjs.map