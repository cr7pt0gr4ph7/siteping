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

// src/index.ts
var src_exports = {};
__export(src_exports, {
  IssueTrackerRequestError: () => IssueTrackerRequestError,
  UnlabelledIssueError: () => UnlabelledIssueError,
  createIssueTrackerHooks: () => createIssueTrackerHooks,
  formatIssue: () => formatIssue,
  isIssueTrackerRequestError: () => isIssueTrackerRequestError,
  isUnlabelledIssueError: () => isUnlabelledIssueError
});
module.exports = __toCommonJS(src_exports);

// ../core/src/deep-link.ts
function parseHttpUrl(url, base) {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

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

// src/core/markdown.ts
var longestBacktickRun = (text) => (text.match(/`+/g) ?? []).reduce((longest, run) => Math.max(longest, run.length), 0);
function codeBlock(text) {
  const fence = "`".repeat(Math.max(3, longestBacktickRun(text) + 1));
  return `${fence}text
${text}
${fence}`;
}
function codeSpan(text) {
  const value = text.replace(/\s*[\r\n]+\s*/g, " ");
  const delimiter = "`".repeat(longestBacktickRun(value) + 1);
  const padded = /^[` ]|[` ]$/.test(value) ? ` ${value} ` : value;
  return `${delimiter}${padded}${delimiter}`;
}
function defuseReferences(text) {
  return text.replace(/[@#!&~%$]|\bGH-|:(?=\/\/)/gi, "$&\u200B");
}

// src/core/issue-format.ts
function truncate(value, maxLength) {
  return value.length > maxLength ? `${value.slice(0, maxLength - TRUNCATION_SUFFIX.length)}${TRUNCATION_SUFFIX}` : value;
}
function section(heading, content) {
  return `## ${heading}${ISSUE_SECTION_SEPARATOR}${content}`;
}
function joinSections(sections) {
  return sections.filter((part) => part !== null).join(ISSUE_SECTION_SEPARATOR);
}
function withoutCredentials(url) {
  const copy = new URL(url);
  copy.username = "";
  copy.password = "";
  return copy;
}
function buildSiteDeepLink(page, feedbackId, param, site) {
  if (!page || page.origin !== site?.origin) return null;
  const link = new URL(page);
  link.searchParams.set(param, feedbackId);
  return link.href;
}
function buildAnnotations(feedback, redact) {
  if (feedback.annotations.length === 0) return null;
  const field = (value) => codeSpan(truncate(redact(value), ANNOTATION_FIELD_MAX_LENGTH));
  const lines = feedback.annotations.slice(0, ANNOTATIONS_LISTED).map((annotation) => {
    const text = annotation.textSnippet ? `, text ${field(annotation.textSnippet)}` : "";
    return `- Element ${field(annotation.elementTag)}, selector ${field(annotation.cssSelector)}${text}`;
  });
  const hidden = feedback.annotations.length - ANNOTATIONS_LISTED;
  if (hidden > 0) lines.push(MORE_ANNOTATIONS_TEMPLATE.replace("{count}", String(hidden)));
  return section(ISSUE_SECTION_HEADINGS.annotations, lines.join("\n"));
}
function buildDiagnostics(feedback, redact) {
  if (!feedback.diagnostics) return [];
  const field = (value) => truncate(redact(value), DIAGNOSTIC_ENTRY_MAX_LENGTH);
  const consoleLines = feedback.diagnostics.console.slice(0, DIAGNOSTIC_ENTRIES_PER_KIND).map((entry) => `${entry.level}: ${field(entry.message)}`);
  const networkLines = feedback.diagnostics.network.slice(0, DIAGNOSTIC_ENTRIES_PER_KIND).map((entry) => `${entry.method} ${entry.status} ${field(entry.url)} (${entry.durationMs}ms)`);
  const block = (lines) => lines.length > 0 ? codeBlock(lines.join("\n")) : EMPTY_DIAGNOSTICS_PLACEHOLDER;
  return [
    section(ISSUE_SECTION_HEADINGS.consoleDiagnostics, block(consoleLines)),
    section(ISSUE_SECTION_HEADINGS.networkDiagnostics, block(networkLines))
  ];
}
function formatIssue(feedback, options) {
  const { redact } = options;
  const message = redact(feedback.message);
  const titleBudget = ISSUE_TITLE_MAX_LENGTH - ISSUE_TITLE_PREFIX.length - 1;
  const title = `${ISSUE_TITLE_PREFIX} ${truncate(defuseReferences(message.replace(/\s+/g, " ").trim()), titleBudget)}`;
  const pageUrl = redact(feedback.url);
  const site = options.siteUrl === void 0 ? null : parseHttpUrl(options.siteUrl);
  const resolved = parseHttpUrl(pageUrl, site?.href);
  const page = resolved && withoutCredentials(resolved);
  const author = options.includeAuthorEmail ? `${feedback.authorName} <${feedback.authorEmail}>` : feedback.authorName;
  const deepLink = options.deepLinkParam === false ? null : buildSiteDeepLink(page, feedback.id, options.deepLinkParam, site);
  const screenshot = feedback.screenshotUrl ? parseHttpUrl(feedback.screenshotUrl) : null;
  const summary = [
    section(ISSUE_SECTION_HEADINGS.message, codeBlock(message)),
    section(ISSUE_SECTION_HEADINGS.type, feedback.type),
    section(ISSUE_SECTION_HEADINGS.pageUrl, codeSpan(page?.href ?? pageUrl)),
    deepLink ? section(ISSUE_SECTION_HEADINGS.deepLink, `<${deepLink}>`) : null
  ];
  const context = [
    section(ISSUE_SECTION_HEADINGS.author, codeSpan(redact(author))),
    section(ISSUE_SECTION_HEADINGS.viewport, codeSpan(feedback.viewport)),
    section(ISSUE_SECTION_HEADINGS.userAgent, codeSpan(redact(feedback.userAgent))),
    screenshot?.protocol === "https:" ? section(ISSUE_SECTION_HEADINGS.screenshot, `![${ISSUE_SECTION_HEADINGS.screenshot}](<${screenshot.href}>)`) : null
  ];
  const body = joinSections([
    ...summary,
    buildAnnotations(feedback, redact),
    ...context,
    ...buildDiagnostics(feedback, redact)
  ]);
  return {
    title,
    body: body.length <= ISSUE_BODY_MAX_LENGTH ? body : joinSections([...summary, ...context, OVERSIZED_BODY_NOTE])
  };
}
function buildIssueMarker({ feedbackId, projectName, instance }) {
  const payload = { id: feedbackId, project: projectName, ...instance === void 0 ? {} : { instance } };
  return `${ISSUE_REFERENCE_MARKER.prefix}${toMarkerJson(payload)}${ISSUE_REFERENCE_MARKER.suffix}`;
}
function toMarkerJson(value) {
  return JSON.stringify(value).replace(
    /[<>]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`
  );
}
function feedbackMarkerFragment(feedbackId) {
  return `"id":${toMarkerJson(feedbackId)}`;
}
function projectMarkerFragment(projectName) {
  return `"project":${toMarkerJson(projectName)}`;
}
var firstLine = (text) => text.split(/\r?\n/, 1)[0] ?? "";
function parseIssueMarker(body) {
  const match = ISSUE_REFERENCE_MARKER.pattern.exec(firstLine(body));
  if (!match?.[1]) return null;
  try {
    const parsed = JSON.parse(match[1]);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { id, project, instance } = parsed;
    if (typeof id !== "string" || typeof project !== "string") return null;
    if (instance === void 0) return { feedbackId: id, projectName: project };
    return typeof instance === "string" ? { feedbackId: id, projectName: project, instance } : null;
  } catch {
    return null;
  }
}
function buildDeletionComment(text) {
  return `${DELETED_FEEDBACK_COMMENT_MARKER}

${text}`;
}
function isDeletionComment(body) {
  return firstLine(body) === DELETED_FEEDBACK_COMMENT_MARKER;
}

// src/core/task-queue.ts
var ignore = () => {
};
function createTaskQueue() {
  const feedbackTails = /* @__PURE__ */ new Map();
  const projectTails = /* @__PURE__ */ new Map();
  const feedbackTasksByProject = /* @__PURE__ */ new Map();
  const chain = (after, task) => {
    const result = Promise.allSettled(after).then(task);
    return { result, settled: result.then(ignore, ignore) };
  };
  const setTail = (tails, key, settled) => {
    tails.set(key, settled);
    settled.then(() => {
      if (tails.get(key) === settled) tails.delete(key);
    });
  };
  const queueOnFeedback = (projectName, feedbackId, project, task) => {
    const { result, settled } = chain([project, feedbackTails.get(feedbackId)], task);
    setTail(feedbackTails, feedbackId, settled);
    const tasks = feedbackTasksByProject.get(projectName) ?? /* @__PURE__ */ new Set();
    feedbackTasksByProject.set(projectName, tasks.add(settled));
    settled.then(() => {
      tasks.delete(settled);
      if (tasks.size === 0) feedbackTasksByProject.delete(projectName);
    });
    return result;
  };
  return {
    forFeedback(projectName, feedbackId, task) {
      return queueOnFeedback(projectName, feedbackId, projectTails.get(projectName), task);
    },
    /**
     * A new feedback's first task, which does not wait for its project's: a
     * feedback stored while its project is being deleted goes with it, so
     * waiting could not save its issue and would only hold the visitor's request.
     */
    forCreation(projectName, feedbackId, task) {
      return queueOnFeedback(projectName, feedbackId, void 0, task);
    },
    forProject(projectName, task) {
      const pending = feedbackTasksByProject.get(projectName) ?? [];
      const { result, settled } = chain([projectTails.get(projectName), ...pending], task);
      setTail(projectTails, projectName, settled);
      return result;
    },
    /** Whether no task is queued or running. The queue then holds nothing, whatever it has run. */
    get idle() {
      return feedbackTails.size === 0 && projectTails.size === 0 && feedbackTasksByProject.size === 0;
    }
  };
}

// src/core/hooks.ts
var noRedaction = (text) => text;
var defaultDeletedComment = (feedbackId) => DELETED_FEEDBACK_COMMENT_TEMPLATE.replace("{feedbackId}", feedbackId);
function createIssueTrackerHooks({
  tracker,
  labels = [],
  redact = noRedaction,
  siteUrl,
  deepLinkParam = DEFAULT_DEEP_LINK_PARAM,
  includeAuthorEmail = false,
  formatIssue: customFormatIssue,
  instance: instanceName,
  onIssueCreated,
  syncStatus = true,
  deletedCommentText = defaultDeletedComment
}) {
  if (siteUrl !== void 0 && !parseHttpUrl(siteUrl)) {
    throw new Error("[siteping] createIssueTrackerHooks: siteUrl must be an absolute http(s) URL");
  }
  const formatOptions = {
    redact,
    deepLinkParam,
    includeAuthorEmail,
    siteUrl
  };
  const issueLabels = [SITEPING_ISSUE_LABEL, ...labels.filter((label) => label !== SITEPING_ISSUE_LABEL)];
  const instance = instanceName || void 0;
  const linkOf = (issue) => {
    const link = parseIssueMarker(issue.body);
    return link?.instance === instance ? link : null;
  };
  const issueOf = async (feedbackId) => {
    const isLinked = (issue) => linkOf(issue)?.feedbackId === feedbackId;
    const marker = feedbackMarkerFragment(feedbackId);
    const searched = await tracker.searchSitepingIssues?.(feedbackId).catch((error) => {
      if (isTrackerTimeout(error)) throw error;
      return null;
    });
    const found = searched?.issues.find(isLinked);
    if (found) return { issue: found, fromSearch: true };
    const newest = await tracker.findSitepingIssues(marker, { maxPages: 1 });
    const recent = newest.issues.find(isLinked);
    if (recent) return { issue: recent, fromSearch: false };
    if (!newest.truncated || searched?.truncated === false) return null;
    const listing = await tracker.findSitepingIssues(marker);
    const listed = listing.issues.find(isLinked);
    if (listed) return { issue: listed, fromSearch: false };
    if (!listing.truncated) return null;
    throw new Error(
      `[siteping] ${tracker.name}: the issue of feedback "${feedbackId}" is not among the SitePing issues listed, and more are left unlisted. Raise maxListedPages to reach it.`
    );
  };
  const issuesOfProject = async (projectName) => {
    const listing = await tracker.findSitepingIssues(projectMarkerFragment(projectName));
    if (listing.truncated) {
      throw new Error(
        `[siteping] ${tracker.name}: project "${projectName}" may have SitePing issues past the ones listed, which deleting it would leave open. Raise maxListedPages to reach them.`
      );
    }
    return listing.issues.filter((issue) => linkOf(issue)?.projectName === projectName);
  };
  const isOpenNow = async ({ issue, fromSearch }) => fromSearch && tracker.getIssue ? (await tracker.getIssue(issue.reference)).isOpen : issue.isOpen;
  const closeDeleted = async (found, feedbackId) => {
    const { reference } = found.issue;
    if (await isOpenNow(found)) await tracker.updateIssueStatus(reference, "wont_fix");
    const comments = await tracker.listComments(reference);
    if (!comments.some(isDeletionComment)) {
      await tracker.addComment(reference, buildDeletionComment(deletedCommentText(feedbackId)));
    }
  };
  const queue = createTaskQueue();
  return {
    onCreated: (feedback) => queue.forCreation(feedback.projectName, feedback.id, async () => {
      const content = customFormatIssue ? customFormatIssue(feedback, formatOptions) : formatIssue(feedback, formatOptions);
      const marker = buildIssueMarker({ feedbackId: feedback.id, projectName: feedback.projectName, instance });
      const issue = await tracker.createIssue({
        title: content.title,
        body: `${marker}

${content.body}`,
        labels: issueLabels
      });
      await onIssueCreated?.(feedback, issue);
    }),
    async onUpdated(feedback) {
      if (!syncStatus) return;
      await queue.forFeedback(feedback.projectName, feedback.id, async () => {
        const found = await issueOf(feedback.id);
        if (found && (isClosedStatus(feedback.status) || !await isOpenNow(found))) {
          await tracker.updateIssueStatus(found.issue.reference, feedback.status);
        }
      });
    },
    onDeleting: (target) => target.kind === "single" ? queue.forFeedback(target.projectName, target.id, async () => {
      const found = await issueOf(target.id);
      if (found) await closeDeleted(found, target.id);
    }) : queue.forProject(target.projectName, async () => {
      for (const issue of await issuesOfProject(target.projectName)) {
        const link = linkOf(issue);
        if (link) await closeDeleted({ issue, fromSearch: false }, link.feedbackId);
      }
    })
  };
}
//# sourceMappingURL=index.cjs.map