import { readFileSync, realpathSync, statSync } from "node:fs";
import {
  type CommentResponse,
  FEEDBACK_STATUSES,
  FEEDBACK_TYPES,
  type FeedbackResponse,
  hasOwn,
  newClientId,
  toFeedbackUpdate,
} from "@siteping/core";
import { writeFileAtomic } from "../utils/write-file.js";
import { CliError, type FeedbackSource, notFound } from "./source.js";

export interface FileSourceOptions {
  path: string;
  /** Only this project's feedback; the whole file without it. */
  project?: string | undefined;
}

const REQUIRED_STRINGS = ["id", "message", "url", "projectName", "authorName"] as const;

function isDate(value: unknown): boolean {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isFeedback(entry: unknown): entry is FeedbackResponse {
  if (typeof entry !== "object" || entry === null) return false;
  const { type, status, createdAt, updatedAt, annotations, comments } = entry as Record<string, unknown>;
  return (
    REQUIRED_STRINGS.every((key) => hasOwn(entry, key) && typeof entry[key] === "string") &&
    FEEDBACK_TYPES.some((known) => known === type) &&
    FEEDBACK_STATUSES.some((known) => known === status) &&
    isDate(createdAt) &&
    isDate(updatedAt) &&
    Array.isArray(annotations) &&
    (comments === undefined || Array.isArray(comments))
  );
}

/**
 * A JSON array of feedback: the panel's export, or `siteping list --format json`.
 * Records are edited as they were read, so fields this version doesn't know survive.
 */
export class FileSource implements FeedbackSource {
  readonly label: string;

  constructor(private readonly options: FileSourceOptions) {
    this.label = options.project ? `project ${options.project} of ${options.path}` : options.path;
  }

  async *list({ statuses }: Parameters<FeedbackSource["list"]>[0] = {}): AsyncGenerator<FeedbackResponse> {
    yield* this.read()
      .filter((feedback) => this.owns(feedback) && (!statuses || statuses.includes(feedback.status)))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async setStatus(id: string, status: FeedbackResponse["status"]): Promise<FeedbackResponse> {
    return this.edit(id, (feedback) => {
      const now = new Date();
      feedback.status = status;
      feedback.resolvedAt = toFeedbackUpdate(status, now).resolvedAt?.toISOString() ?? null;
      feedback.updatedAt = now.toISOString();
      return feedback;
    });
  }

  async addComment(id: string, input: Parameters<FeedbackSource["addComment"]>[1]): Promise<CommentResponse> {
    return this.edit(id, (feedback) => {
      const comment: CommentResponse = {
        id: newClientId(),
        feedbackId: id,
        ...input,
        authorRole: "team",
        createdAt: new Date().toISOString(),
      };
      feedback.comments = [...(feedback.comments ?? []), comment];
      return comment;
    });
  }

  private owns({ projectName }: FeedbackResponse): boolean {
    return !this.options.project || projectName === this.options.project;
  }

  /** Read, change and write without yielding: edits of one process never overwrite each other. */
  private edit<T>(id: string, change: (feedback: FeedbackResponse) => T): T {
    const feedbacks = this.read();
    const feedback = feedbacks.find((candidate) => candidate.id === id && this.owns(candidate));
    if (!feedback) throw notFound(id, this);
    const result = change(feedback);
    try {
      // Through a symlink, replace the file rather than the link.
      const path = realpathSync(this.options.path);
      writeFileAtomic(path, `${JSON.stringify(feedbacks, null, 2)}\n`, statSync(path).mode);
    } catch (error) {
      throw new CliError(`Could not write ${this.options.path}: ${(error as Error).message}`);
    }
    return result;
  }

  private read(): FeedbackResponse[] {
    let data: unknown;
    try {
      data = JSON.parse(readFileSync(this.options.path, "utf8"));
    } catch (error) {
      throw new CliError(`Could not read ${this.options.path}: ${(error as Error).message}`);
    }
    if (!Array.isArray(data) || !data.every(isFeedback)) {
      throw new CliError(
        `${this.options.path} is not a feedback export: expected the JSON file the widget's panel exports, ` +
          "or the output of `siteping list --format json`",
      );
    }
    return data;
  }
}
