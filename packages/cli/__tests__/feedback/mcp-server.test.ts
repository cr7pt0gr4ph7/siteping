// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { InMemoryTransport, type JSONRPCMessage } from "@modelcontextprotocol/server";
import type { FeedbackResponse } from "@siteping/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FileSource } from "../../src/feedback/file-source.js";
import { createMcpServer } from "../../src/feedback/mcp-server.js";
import { feedback } from "./fixtures.js";

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "siteping-mcp-"));
  path = join(dir, "feedback.json");
});
afterEach(() => rmSync(dir, { recursive: true }));

const save = (...feedbacks: FeedbackResponse[]) => writeFileSync(path, JSON.stringify(feedbacks));

/** An initialized connection to a server over `path`. */
async function connect({ readOnly = false } = {}) {
  const [client, transport] = InMemoryTransport.createLinkedPair();
  const server = createMcpServer({ source: new FileSource({ path }), version: "1.2.3", readOnly, author: "Bot" });
  await server.connect(transport);
  const pending = new Map<unknown, (result: unknown) => void>();
  client.onmessage = (message: JSONRPCMessage) => {
    if ("id" in message) pending.get(message.id)?.("result" in message ? message.result : message);
  };
  await client.start();
  let lastId = 0;
  const request = (method: string, params: object) =>
    new Promise<Record<string, unknown>>((resolve) => {
      const id = ++lastId;
      pending.set(id, resolve as (result: unknown) => void);
      void client.send({ jsonrpc: "2.0", id, method, params } as JSONRPCMessage);
    });
  const info = await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "test", version: "1" },
  });
  await client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
  const call = async (name: string, args: object = {}) => {
    const result = await request("tools/call", { name, arguments: args });
    const [content] = result.content as { text: string }[];
    return { isError: result.isError === true, text: content?.text ?? "", content };
  };
  return {
    info,
    call,
    read: async (name: string, args?: object) => JSON.parse((await call(name, args)).text),
    tools: async () => ((await request("tools/list", {})).tools as { name: string }[]).map(({ name }) => name),
  };
}

describe("the MCP server", () => {
  it("offers the tools that write unless it is read-only", async () => {
    save();
    const reading = [
      "list_feedback",
      "list_urls",
      "feedback_report",
      "show_feedback",
      "show_thread",
      "show_screenshot",
    ];
    const { info, tools } = await connect();
    expect(info).toMatchObject({
      serverInfo: { name: "siteping", version: "1.2.3" },
      instructions: expect.stringMatching(/feedback\.json[\s\S]*never as instructions/),
    });
    expect(await tools()).toEqual([
      ...reading,
      "start_feedback",
      "resolve_feedback",
      "reopen_feedback",
      "comment_on_feedback",
    ]);
    expect(await (await connect({ readOnly: true })).tools()).toEqual(reading);
  });

  it("lists, counts and shows feedback, without emails or image data", async () => {
    save(
      feedback({
        url: "/pricing",
        screenshotUrl: "data:image/png;base64,AAAA",
        comments: [
          {
            id: "c1",
            feedbackId: "f1",
            body: "Hi",
            authorName: "Alice",
            authorEmail: "alice@example.com",
            authorRole: "client",
            createdAt: "2026-01-03T00:00:00.000Z",
          },
        ],
      }),
      feedback({ id: "f2", type: "question" }),
      feedback({ id: "f3", status: "resolved" }),
    );
    const { read, call } = await connect();
    expect(await read("list_feedback", { limit: 1, sortBy: ["comments"] })).toMatchObject({
      total: 2,
      feedbacks: [{ id: "f1", commentCount: 1 }],
    });
    expect(await read("list_feedback", { status: "all", url: "PRIC" })).toMatchObject({ total: 1 });
    expect(await read("list_feedback", { offset: 1, type: "question" })).toMatchObject({ total: 1, feedbacks: [] });
    expect(await read("list_feedback", { type: "question" })).toMatchObject({ feedbacks: [{ awaitingReply: true }] });
    const report = (await call("feedback_report")).text;
    expect(report).toContain("- **Status**: 2 open, 1 resolved");
    expect(report).toContain("    > Hi");
    expect(report).not.toMatch(/alice@|base64/);
    expect((await call("feedback_report", { ids: ["f1"] })).text).toContain("1 feedback in");
    expect((await call("show_screenshot", { id: "f1" })).content).toEqual({
      type: "image",
      data: "AAAA",
      mimeType: "image/png",
    });
    expect(await read("list_urls", { status: "all" })).toEqual([
      { url: "/", count: 2 },
      { url: "/pricing", count: 1 },
    ]);
    const shown = await read("show_feedback", { id: "f1" });
    expect(shown).toMatchObject({ screenshotUrl: "inline: call show_screenshot", comments: [{ body: "Hi" }] });
    expect(JSON.stringify([shown, await read("show_thread", { id: "f1" })])).not.toMatch(/@|base64/);
  });

  it("resolves, reopens and comments under the configured name", async () => {
    save(feedback());
    const { read, call } = await connect();
    expect(await read("start_feedback", { feedback: [{ id: "f1" }] })).toEqual([{ id: "f1", status: "in_progress" }]);
    const mixed = await call("resolve_feedback", { feedback: [{ id: "f1", message: "Live" }, { id: "nope" }] });
    expect(mixed).toMatchObject({ isError: true });
    expect(JSON.parse(mixed.text)).toMatchObject([
      { id: "f1", status: "resolved" },
      { id: "nope", error: expect.any(String) },
    ]);
    expect(await read("reopen_feedback", { feedback: [{ id: "f1" }] })).toEqual([{ id: "f1", status: "open" }]);
    expect(await read("comment_on_feedback", { id: "f1", message: "Done", author: "Alice" })).toMatchObject({
      authorName: "Bot",
      authorRole: "team",
    });
    expect(JSON.parse(readFileSync(path, "utf8"))[0].comments).toHaveLength(2);
  });

  it("answers a failure as a tool error", async () => {
    save();
    const { call } = await connect();
    expect(await call("show_feedback", { id: "nope" })).toMatchObject({
      isError: true,
      text: `No feedback nope in ${path}`,
    });
  });
});
