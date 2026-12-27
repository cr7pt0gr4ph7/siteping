import {
  type CommentPayload,
  errorFromResponse,
  type FeedbackQuery,
  type FeedbackResponse,
  type FeedbackResponseList,
  feedbackQueryToSearchParams,
  hasOwn,
  MAX_PAGE_LIMIT,
  networkErrorFromException,
  newClientId,
  withSearchParams,
} from "@siteping/core";
import { CliError, type FeedbackSource, notFound } from "./source.js";

export interface HttpSourceOptions {
  /** The endpoint itself, such as `https://example.com/api/siteping`. */
  url: string;
  project: string;
  apiKey?: string | undefined;
}

const TIMEOUT_MS = 30_000;

export class HttpSource implements FeedbackSource {
  readonly label: string;

  constructor(private readonly options: HttpSourceOptions) {
    this.label = `project ${options.project} at ${options.url}`;
  }

  async *list({ statuses }: Parameters<FeedbackSource["list"]>[0] = {}): AsyncGenerator<FeedbackResponse> {
    // Feedback received between two pages shifts the next one: an id can come twice.
    const seen = new Set<string>();
    for (let page = 1; ; page++) {
      const { feedbacks, total } = await this.page({ statuses, page, limit: MAX_PAGE_LIMIT });
      for (const feedback of feedbacks) {
        if (seen.has(feedback.id)) continue;
        seen.add(feedback.id);
        yield feedback;
      }
      if (feedbacks.length === 0 || page * MAX_PAGE_LIMIT >= total) return;
    }
  }

  /** One page of the list, with what the server says about itself and this caller. */
  async page(query: Omit<FeedbackQuery, "projectName">): Promise<FeedbackResponseList> {
    const params = feedbackQueryToSearchParams({ ...query, projectName: this.options.project });
    const response = await this.request("GET", withSearchParams(this.options.url, params));
    if (!response.ok) throw await this.failure(response);
    const body = await this.json(response);
    if (!hasOwn(body, "feedbacks") || !Array.isArray(body.feedbacks) || !hasOwn(body, "total")) {
      throw this.notAnEndpoint();
    }
    return body as unknown as FeedbackResponseList;
  }

  async setStatus(id: string, status: FeedbackResponse["status"]): Promise<FeedbackResponse> {
    const response = await this.write("PATCH", id, { id, projectName: this.options.project, status });
    return (await this.json(response)) as FeedbackResponse;
  }

  async addComment(id: string, input: Parameters<FeedbackSource["addComment"]>[1]) {
    const payload: CommentPayload = {
      ...input,
      projectName: this.options.project,
      feedbackId: id,
      // A claim: the server keeps it only for a caller its access policy vouches for.
      authorRole: "team",
      clientId: newClientId(),
    };
    const response = await this.write("POST", id, payload);
    return (await this.json(response)) as Awaited<ReturnType<FeedbackSource["addComment"]>>;
  }

  private async write(method: "PATCH" | "POST", id: string, body: object): Promise<Response> {
    const response = await this.request(method, this.options.url, JSON.stringify(body));
    if (response.ok) return response;
    // A mistyped URL answers 404 too, with a page rather than the handler's JSON.
    if (response.status === 404 && response.headers.get("Content-Type")?.includes("json")) throw notFound(id, this);
    throw await this.failure(response);
  }

  private async request(method: string, url: string, body?: string): Promise<Response> {
    try {
      return await fetch(url, {
        method,
        headers: {
          Accept: "application/json",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(this.options.apiKey ? { Authorization: `Bearer ${this.options.apiKey}` } : {}),
        },
        ...(body === undefined ? {} : { body }),
        // Followed, a redirected POST becomes a GET: a reply that looks sent and is lost.
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      // fetch reports "fetch failed" and keeps the reason in `cause`.
      const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
      throw new CliError(networkErrorFromException(cause, `Could not reach ${this.options.url}`).message);
    }
  }

  private async failure(response: Response): Promise<CliError> {
    const { status } = response;
    const location = response.headers.get("Location");
    if (status >= 300 && status < 400 && location) {
      return new CliError(`${this.options.url} redirects to ${location}: use the final URL`);
    }
    const { message } = await errorFromResponse(response, this.options.url);
    if (status !== 401) return new CliError(message);
    return new CliError(
      this.options.apiKey
        ? `${this.options.url} refused the API key`
        : `${this.options.url} needs an API key: run \`siteping login\`, or set SITEPING_STORE_API_KEY`,
    );
  }

  private async json(response: Response): Promise<unknown> {
    try {
      return await response.json();
    } catch {
      throw this.notAnEndpoint();
    }
  }

  private notAnEndpoint(): CliError {
    return new CliError(
      `${this.options.url} is not a Siteping endpoint. Pass its full URL, such as https://example.com/api/siteping`,
    );
  }
}
