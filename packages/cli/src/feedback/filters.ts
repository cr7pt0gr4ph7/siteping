import { type FeedbackResponse, isClosedStatus } from "@siteping/core";

/** The variants given must all match. */
export interface TextFilter {
  /** Case-insensitive. */
  contains?: string | undefined;
  exact?: string | undefined;
  regex?: RegExp | undefined;
}

export function matchesText(value: string, { contains, exact, regex }: TextFilter): boolean {
  return (
    (contains === undefined || value.toLowerCase().includes(contains.toLowerCase())) &&
    (exact === undefined || value === exact) &&
    (regex === undefined || regex.test(value))
  );
}

export const isClosed = ({ status }: FeedbackResponse): boolean => isClosedStatus(status);

/** The client spoke last: a question nobody answered, or a thread that ends with their reply. */
export function awaitsReply({ type, status, comments }: FeedbackResponse): boolean {
  if (isClosedStatus(status)) return false;
  const last = comments?.at(-1);
  return last ? last.authorRole !== "team" : type === "question";
}

type Comparison = (a: FeedbackResponse, b: FeedbackResponse) => number;

const newestFirst =
  (date: (feedback: FeedbackResponse) => string | null): Comparison =>
  (a, b) =>
    // What has no such date goes last.
    Date.parse(date(b) ?? "1970") - Date.parse(date(a) ?? "1970");

const COMPARISONS = {
  created: newestFirst(({ createdAt }) => createdAt),
  updated: newestFirst(({ updatedAt }) => updatedAt),
  resolved: newestFirst(({ resolvedAt }) => resolvedAt),
  comments: (a, b) => (b.comments?.length ?? 0) - (a.comments?.length ?? 0),
  author: (a, b) => a.authorName.localeCompare(b.authorName),
  url: (a, b) => a.url.localeCompare(b.url),
} satisfies Record<string, Comparison>;

export type SortKey = keyof typeof COMPARISONS;
export const SORT_KEYS = Object.keys(COMPARISONS) as SortKey[];

/** Sorted by the first key, ties by the next ones, then in the order given. */
export function sortFeedbacks(feedbacks: FeedbackResponse[], keys: readonly SortKey[]): FeedbackResponse[] {
  return [...feedbacks].sort((a, b) => {
    for (const key of keys) {
      const order = COMPARISONS[key](a, b);
      if (order !== 0) return order;
    }
    return 0;
  });
}

export interface UrlCount {
  url: string;
  count: number;
}

/** The URLs with feedback, the busiest first. */
export function countUrls(feedbacks: FeedbackResponse[]): UrlCount[] {
  const counts = new Map<string, number>();
  for (const { url } of feedbacks) counts.set(url, (counts.get(url) ?? 0) + 1);
  return [...counts]
    .map(([url, count]) => ({ url, count }))
    .sort((a, b) => b.count - a.count || a.url.localeCompare(b.url));
}
