// ../core/src/type-utils.ts
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function hasOwn(value, key) {
  return isRecord(value) && key in value;
}

// ../core/src/types.ts
var CLOSED_FEEDBACK_STATUSES = ["resolved", "wont_fix"];
function isClosedStatus(status) {
  return CLOSED_FEEDBACK_STATUSES.includes(status);
}

// ../core/src/deep-link.ts
function parseHttpUrl(url, base) {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

// src/constants/issue-format.ts
var SITEPING_ISSUE_LABEL = "siteping";
var ISSUE_TITLE_PREFIX = "[SitePing]";
var ISSUE_TITLE_MAX_LENGTH = 255;
var TRUNCATION_SUFFIX = "...";
var DIAGNOSTIC_ENTRY_MAX_LENGTH = 500;
var DIAGNOSTIC_ENTRIES_PER_KIND = 5;
var ANNOTATIONS_LISTED = 10;
var ANNOTATION_FIELD_MAX_LENGTH = 300;
var ISSUE_BODY_MAX_LENGTH = 6e4;
var DEFAULT_DEEP_LINK_PARAM = "siteping";
var ISSUE_REFERENCE_MARKER = {
  prefix: "<!-- siteping-feedback ",
  suffix: " -->",
  pattern: /^<!-- siteping-feedback (\{.*\}) -->$/
};
var ISSUE_SECTION_HEADINGS = {
  message: "Message",
  type: "Type",
  pageUrl: "Page",
  deepLink: "Open in the page",
  annotations: "Annotations",
  author: "Author",
  viewport: "Viewport",
  userAgent: "User agent",
  screenshot: "Screenshot",
  consoleDiagnostics: "Console diagnostics",
  networkDiagnostics: "Network diagnostics"
};
var MORE_ANNOTATIONS_TEMPLATE = "- and {count} more";
var OVERSIZED_BODY_NOTE = "_Annotations and diagnostics left out: this feedback is too large for an issue._";
var EMPTY_DIAGNOSTICS_PLACEHOLDER = "- none";
var ISSUE_SECTION_SEPARATOR = "\n\n";
var DELETED_FEEDBACK_COMMENT_MARKER = "<!-- siteping-feedback-deleted -->";
var DELETED_FEEDBACK_COMMENT_TEMPLATE = "SitePing feedback `{feedbackId}` was deleted.";

// src/constants/http.ts
var TRACKER_REQUEST_TIMEOUT_MS = 5e3;
var TIMER_MAX_DELAY_MS = 2147483647;
var TRACKER_MAX_LISTED_PAGES = 10;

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
function isIssueTrackerRequestError(error) {
  return hasOwn(error, "code") && error.code === ISSUE_TRACKER_REQUEST_FAILED_CODE;
}
function isTrackerTimeout(error) {
  return isIssueTrackerRequestError(error) && error.cause instanceof Error && error.cause.name === "TimeoutError";
}
function isUnlabelledIssueError(error) {
  return hasOwn(error, "code") && error.code === UNLABELLED_ISSUE_CODE;
}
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

export {
  parseHttpUrl,
  isClosedStatus,
  SITEPING_ISSUE_LABEL,
  ISSUE_TITLE_PREFIX,
  ISSUE_TITLE_MAX_LENGTH,
  TRUNCATION_SUFFIX,
  DIAGNOSTIC_ENTRY_MAX_LENGTH,
  DIAGNOSTIC_ENTRIES_PER_KIND,
  ANNOTATIONS_LISTED,
  ANNOTATION_FIELD_MAX_LENGTH,
  ISSUE_BODY_MAX_LENGTH,
  DEFAULT_DEEP_LINK_PARAM,
  ISSUE_REFERENCE_MARKER,
  ISSUE_SECTION_HEADINGS,
  MORE_ANNOTATIONS_TEMPLATE,
  OVERSIZED_BODY_NOTE,
  EMPTY_DIAGNOSTICS_PLACEHOLDER,
  ISSUE_SECTION_SEPARATOR,
  DELETED_FEEDBACK_COMMENT_MARKER,
  DELETED_FEEDBACK_COMMENT_TEMPLATE,
  TIMER_MAX_DELAY_MS,
  TRACKER_MAX_LISTED_PAGES,
  IssueTrackerRequestError,
  UnlabelledIssueError,
  isIssueTrackerRequestError,
  isTrackerTimeout,
  isUnlabelledIssueError,
  createJsonHttpClient
};
//# sourceMappingURL=chunk-VLRERWA4.js.map