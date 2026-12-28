import { MemoryStore } from "@siteping/adapter-memory";
import type { FeedbackCreateInput, FeedbackResponse } from "@siteping/core";
import { createSitepingHandler } from "@siteping/server";
import { vi } from "vitest";

export const URL_ = "https://example.com/api/siteping";
export const API_KEY = "test-key";

/** A feedback as the panel exports it. */
export function feedback(fields: Partial<FeedbackResponse> = {}): FeedbackResponse {
  return {
    id: "f1",
    projectName: "demo",
    type: "bug",
    status: "open",
    message: "Broken",
    url: "/",
    urlPattern: null,
    viewport: "390x844",
    userAgent: "Test",
    authorName: "Alice",
    authorEmail: "alice@example.com",
    resolvedAt: null,
    createdAt: "2026-01-02T10:00:00.000Z",
    updatedAt: "2026-01-02T10:00:00.000Z",
    annotations: [],
    comments: [],
    screenshotUrl: null,
    screenshotRegion: null,
    diagnostics: null,
    ...fields,
  };
}

export function createInput(fields: Partial<FeedbackCreateInput> = {}): FeedbackCreateInput {
  return {
    projectName: "demo",
    type: "bug",
    message: "Broken",
    status: "open",
    url: "/",
    viewport: "390x844",
    userAgent: "Test",
    authorName: "Alice",
    authorEmail: "alice@example.com",
    clientId: crypto.randomUUID(),
    annotations: [],
    ...fields,
  };
}

/** Serve a real handler over a `MemoryStore` through `fetch`, at `URL_`. */
export function serve(options: { publicEndpoints?: ("GET" | "POST" | "PATCH")[] } = {}) {
  const store = new MemoryStore();
  const handler = createSitepingHandler({ store, apiKey: API_KEY, ...options });
  const fetchMock = vi.fn(async (url: string, init: RequestInit): Promise<Response> => {
    const request = new Request(url, init);
    if (new URL(url).pathname !== "/api/siteping") return new Response("<h1>Not found</h1>", { status: 404 });
    return handler[request.method as "GET" | "POST" | "PATCH"](request);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { store, fetchMock };
}
