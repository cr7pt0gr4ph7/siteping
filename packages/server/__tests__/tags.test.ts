import { MemoryStore } from "@siteping/adapter-memory";
import type { FeedbackResponse, FeedbackResponseList, SitepingStore } from "@siteping/core";
import { describe, expect, it, vi } from "vitest";
import { createSitepingHandler } from "../src/index.js";
import { validPayloadNoAnnotations } from "./fixtures.js";

const ENDPOINT = "http://localhost/api/siteping";
const PROJECT = validPayloadNoAnnotations.projectName;

type HandlerOptions = Omit<Parameters<typeof createSitepingHandler>[0], "store">;

function setup(options: HandlerOptions = {}, store: SitepingStore = new MemoryStore()) {
  const handler = createSitepingHandler({ store, requireAuthForDestructive: false, ...options } as never);
  const send = (method: "POST" | "PATCH", body: Record<string, unknown>) =>
    handler[method](new Request(ENDPOINT, { method, body: JSON.stringify(body) }));
  return {
    create: (overrides: Record<string, unknown>) => send("POST", { ...validPayloadNoAnnotations, ...overrides }),
    patch: (body: Record<string, unknown>) => send("PATCH", { projectName: PROJECT, ...body }),
    list: async () =>
      (await (await handler.GET(new Request(`${ENDPOINT}?projectName=${PROJECT}`))).json()) as FeedbackResponseList,
  };
}

const read = async (response: Response) => (await response.json()) as FeedbackResponse;

/** A store written before tags: it has no `updateFeedbackTags`. */
function storeWithoutTags(): SitepingStore {
  const store: SitepingStore = new MemoryStore();
  Object.assign(store, { updateFeedbackTags: undefined });
  return store;
}

describe("tags — POST", () => {
  it("moves the tags closing the message out of it, and keeps those inside", async () => {
    const api = setup();

    const created = await read(
      await api.create({ message: "The #header overlaps\n#Bug #mobile", tags: ["header", "bug", "mobile"] }),
    );

    expect(created).toMatchObject({ message: "The #header overlaps", tags: ["header", "bug", "mobile"] });
    const listed = await api.list();
    expect(listed.capabilities?.tags).toBe(true);
    expect(listed.feedbacks[0]).toMatchObject({ message: "The #header overlaps", tags: ["header", "bug", "mobile"] });
  });

  it("normalizes the tags sent, and drops the ones that are not", async () => {
    const created = await read(await setup().create({ message: "Off #a b", tags: ["#Ui", "ui", "a b", ""] }));
    expect(created).toMatchObject({ message: "Off #a b", tags: ["ui"] });
  });

  it("leaves the message of a client that sends no tags as typed", async () => {
    const created = await read(await setup().create({ message: "Off #bug" }));
    expect(created.message).toBe("Off #bug");
    expect(created.tags ?? []).toEqual([]);
  });

  it("keeps the whole message on a store without tags", async () => {
    const api = setup({}, storeWithoutTags());

    const created = await read(await api.create({ message: "Off #bug", tags: ["bug"] }));

    expect(created.message).toBe("Off #bug");
    expect(created).not.toHaveProperty("tags");
    expect((await api.list()).capabilities?.tags).toBe(false);
  });

  it("hands beforeCreate the input as it will be stored", async () => {
    const beforeCreate = vi.fn((input) => input);
    await setup({ beforeCreate }).create({ message: "Off #bug", tags: ["bug"] });
    expect(beforeCreate.mock.calls[0]?.[0]).toMatchObject({ message: "Off", tags: ["bug"] });
  });

  it("answers 400 past the caps", async () => {
    const tooMany = Array.from({ length: 21 }, (_, i) => `t${i}`);
    expect((await setup().create({ tags: tooMany })).status).toBe(400);
    expect((await setup().create({ tags: ["x".repeat(51)] })).status).toBe(400);
  });
});

describe("tags — PATCH", () => {
  it("replaces the tags, then clears them, leaving status and message alone", async () => {
    const api = setup();
    const { id } = await read(await api.create({ message: "The #header overlaps", tags: ["header"] }));

    const retagged = await read(await api.patch({ id, tags: ["header", "#UI", "ui"] }));
    const cleared = await read(await api.patch({ id, tags: [] }));

    expect(retagged).toMatchObject({ tags: ["header", "ui"], status: "open", message: "The #header overlaps" });
    expect(cleared.tags).toEqual([]);
  });

  it("changes tags and status in one request", async () => {
    const api = setup();
    const { id } = await read(await api.create({}));
    const updated = await read(await api.patch({ id, tags: ["ui"], status: "resolved" }));
    expect(updated).toMatchObject({ tags: ["ui"], status: "resolved" });
  });

  it("runs onUpdated for a tag change, but fires no status webhook", async () => {
    const onUpdated = vi.fn();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null));
    const api = setup({
      hooks: { onUpdated },
      webhooks: [{ url: "https://hooks.example.com/x", events: ["feedback.status_changed"] }],
    } as HandlerOptions);
    const { id } = await read(await api.create({}));

    await api.patch({ id, tags: ["ui"] });
    expect(onUpdated).toHaveBeenCalledOnce();
    expect(fetchMock).not.toHaveBeenCalled();

    await api.patch({ id, status: "resolved" });
    expect(fetchMock).toHaveBeenCalledOnce();
    fetchMock.mockRestore();
  });

  it("refuses a body with nothing to change, an invalid tag, and too many", async () => {
    const api = setup();
    const { id } = await read(await api.create({}));

    const empty = await api.patch({ id });
    expect(empty.status).toBe(400);
    expect(await empty.json()).toMatchObject({ errors: [{ field: "status" }] });
    const invalid = await api.patch({ id, tags: ["ok", "not ok"] });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ errors: [{ field: "tags.1" }] });
    expect((await api.patch({ id, tags: Array.from({ length: 21 }, (_, i) => `t${i}`) })).status).toBe(400);
  });

  it("answers 404 for another project's feedback, and 501 without support", async () => {
    const api = setup();
    const { id } = await read(await api.create({ tags: ["ui"] }));
    expect((await api.patch({ id, projectName: "other", tags: [] })).status).toBe(404);
    expect((await api.list()).feedbacks[0]?.tags).toEqual(["ui"]);

    const legacy = setup({}, storeWithoutTags());
    const old = await read(await legacy.create({}));
    expect((await legacy.patch({ id: old.id, tags: ["ui"], status: "resolved" })).status).toBe(501);
    expect((await legacy.list()).feedbacks[0]?.status).toBe("open");
  });
});
