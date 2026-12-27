import {
  CLOSED_FEEDBACK_STATUSES,
  type CommentResponse,
  type FeedbackResponse,
  type FeedbackStatus,
  OPEN_FEEDBACK_STATUSES,
} from "@siteping/core";

/** An expected failure: its message is all the user needs, without a stack trace. */
export class CliError extends Error {}

export const STATUS_FILTERS = ["open", "closed", "all"] as const;
/** `open` covers `in_progress`, and `closed` covers `wont_fix`, like the widget's tabs. */
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export function statusesOf(filter: StatusFilter): readonly FeedbackStatus[] | undefined {
  if (filter === "open") return OPEN_FEEDBACK_STATUSES;
  if (filter === "closed") return CLOSED_FEEDBACK_STATUSES;
  return undefined;
}

/** What a source narrows on its own; every other filter runs on the result. */
export interface SourceQuery {
  statuses?: readonly FeedbackStatus[] | undefined;
}

export interface CommentInput {
  body: string;
  authorName: string;
  /** `""` when the author has none on file. */
  authorEmail: string;
}

/** Where the feedback commands read and write: one per `--store`. */
export interface FeedbackSource {
  /** What messages call it: a URL or a path. */
  readonly label: string;
  /** Matching feedback, newest first. Lazy, so a lookup stops at the page that answers it. */
  list(query?: SourceQuery): AsyncIterable<FeedbackResponse>;
  setStatus(id: string, status: FeedbackStatus): Promise<FeedbackResponse>;
  /** Add a reply on behalf of the team. */
  addComment(id: string, input: CommentInput): Promise<CommentResponse>;
}

export const notFound = (id: string, source: FeedbackSource): CliError =>
  new CliError(`No feedback ${id} in ${source.label}`);

/** Every feedback of `source` that `keep` accepts. */
export async function collect(
  source: FeedbackSource,
  query?: SourceQuery,
  keep: (feedback: FeedbackResponse) => boolean = () => true,
): Promise<FeedbackResponse[]> {
  const feedbacks: FeedbackResponse[] = [];
  for await (const feedback of source.list(query)) if (keep(feedback)) feedbacks.push(feedback);
  return feedbacks;
}

/** The protocol has no lookup by id: this reads the list until it meets it. */
export async function findFeedback(source: FeedbackSource, id: string): Promise<FeedbackResponse> {
  for await (const feedback of source.list()) {
    if (feedback.id === id) return feedback;
  }
  throw notFound(id, source);
}
