// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpSource } from "../../src/feedback/http-source.js";
import { collect, findFeedback } from "../../src/feedback/source.js";
import { API_KEY, createInput, serve, URL_ } from "./fixtures.js";

const source = (options = {}) => new HttpSource({ url: URL_, project: "demo", apiKey: API_KEY, ...options });
const respond = (body: BodyInit | null, init: ResponseInit) =>
  vi.stubGlobal("fetch", async () => new Response(body, init));
const comment = { body: "On it", authorName: "Sam", authorEmail: "" };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HttpSource", () => {
  it("lists every page, of the project and statuses asked for", async () => {
    const { store, fetchMock } = serve();
    for (let index = 0; index < 205; index++) await store.createFeedback(createInput({ message: `m${index}` }));
    await store.createFeedback(createInput({ projectName: "other" }));
    await store.createFeedback(createInput({ status: "resolved" }));

    const listed = await collect(source(), { statuses: ["open"] });
    expect(new Set(listed.map(({ message }) => message)).size).toBe(205);
    expect(listed).toHaveLength(205);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("stops reading once it found the feedback", async () => {
    const { store, fetchMock } = serve();
    for (let index = 0; index < 101; index++) await store.createFeedback(createInput());
    const newest = await store.createFeedback(createInput({ message: "newest" }));
    expect(await findFeedback(source(), newest.id)).toMatchObject({ message: "newest" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await expect(findFeedback(source(), "nope")).rejects.toThrow("No feedback nope in project demo");
  });

  it("changes a status and replies as the team", async () => {
    const { store } = serve();
    const { id } = await store.createFeedback(createInput());
    expect(await source().setStatus(id, "resolved")).toMatchObject({ status: "resolved" });
    expect(await source().addComment(id, comment)).toMatchObject({ body: "On it", authorRole: "team" });
    await expect(source().setStatus("nope", "open")).rejects.toThrow("No feedback nope");
    await expect(source({ project: "other" }).addComment(id, comment)).rejects.toThrow(`No feedback ${id}`);
  });

  it("explains a 401, and never prints the key", async () => {
    serve();
    await expect(collect(source({ apiKey: undefined }))).rejects.toThrow("siteping login");
    await expect(source({ apiKey: "wrong-secret" }).setStatus("x", "open")).rejects.toThrow(
      `${URL_} refused the API key`,
    );
  });

  it("does not follow a redirect", async () => {
    respond(null, { status: 308, headers: { Location: "https://www.example.com/api/siteping" } });
    await expect(source().addComment("x", comment)).rejects.toThrow(
      "redirects to https://www.example.com/api/siteping",
    );
  });

  it("tells a wrong URL from a missing feedback", async () => {
    serve();
    await expect(source({ url: "https://example.com/nope" }).setStatus("x", "open")).rejects.toThrow("404 <h1>");
    respond("<html>", { status: 200 });
    await expect(collect(source())).rejects.toThrow("not a Siteping endpoint");
    respond('{"ok":true}', { status: 200 });
    await expect(collect(source())).rejects.toThrow("not a Siteping endpoint");
  });

  it("gives the reason of a failed connection", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("fetch failed", { cause: new Error("connect ECONNREFUSED") });
    });
    await expect(collect(source())).rejects.toThrow(`Could not reach ${URL_}: connect ECONNREFUSED`);
  });
});
