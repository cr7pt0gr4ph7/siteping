import type { FeedbackResponse, FeedbackResponseList } from "@siteping/core";
import { describe, expect, it, vi } from "vitest";
import { createSitepingHandler, PrismaStore } from "../src/index.js";
import { fakePrisma } from "./fake-prisma.js";
import { validPayloadNoAnnotations } from "./fixtures.js";

// The tag contract itself runs in the conformance suite; these lock what is
// Prisma-specific: a client generated before the `tags` column existed.

const ENDPOINT = "http://localhost/api/siteping";
const TAGGED = { ...validPayloadNoAnnotations, message: "Broken #bug", tags: ["bug"] };

function request(method: string, body: unknown): Request {
  return new Request(ENDPOINT, { method, body: JSON.stringify(body) });
}

describe("PrismaStore — tags", () => {
  it("offers updateFeedbackTags only when the client's schema has the column", () => {
    expect(new PrismaStore(fakePrisma()).updateFeedbackTags).toBeTypeOf("function");
    expect(new PrismaStore(fakePrisma({ tags: false })).updateFeedbackTags).toBeUndefined();
  });

  it("keeps the method a subclass defines", () => {
    class TaggedStore extends PrismaStore {}
    const updateFeedbackTags = vi.fn();
    Object.assign(TaggedStore.prototype, { updateFeedbackTags });

    expect(new TaggedStore(fakePrisma()).updateFeedbackTags).toBe(updateFeedbackTags);
  });

  it("keeps working on a schema synced before tags, with the message as typed", async () => {
    const handler = createSitepingHandler({
      prisma: fakePrisma({ tags: false }),
      requireAuthForDestructive: false,
    });

    const created = await handler.POST(request("POST", TAGGED));
    const feedback = (await created.json()) as FeedbackResponse;
    const listed = (await (
      await handler.GET(new Request(`${ENDPOINT}?projectName=${TAGGED.projectName}`))
    ).json()) as FeedbackResponseList;
    const retagged = await handler.PATCH(
      request("PATCH", { id: feedback.id, projectName: TAGGED.projectName, tags: ["ui"] }),
    );

    expect(created.status).toBe(201);
    expect(feedback.message).toBe("Broken #bug");
    expect(feedback.tags).toBeUndefined();
    expect(listed.capabilities?.tags).toBe(false);
    expect(retagged.status).toBe(501);
  });
});
