// @vitest-environment node
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addWriteCommands } from "../../src/commands/write.js";
import { API_KEY, createInput, feedback, serve, URL_ } from "../feedback/fixtures.js";
import { run } from "../feedback/run.js";

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "siteping-write-"));
  path = join(dir, "feedback.json");
  writeFileSync(path, JSON.stringify([feedback()]));
});
afterEach(() => {
  rmSync(dir, { recursive: true });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const siteping = (...args: string[]) => run(addWriteCommands, "--store-path", path, ...args);
const saved = () => JSON.parse(readFileSync(path, "utf8"))[0];

describe("siteping resolve and reopen", () => {
  it("change the status", async () => {
    expect(await siteping("resolve", "f1")).toEqual({ code: 0, stdout: "Resolved f1\n", stderr: "" });
    expect(saved()).toMatchObject({ status: "resolved", resolvedAt: expect.any(String) });
    const { stdout } = await siteping("reopen", "f1", "--format", "json");
    expect(JSON.parse(stdout)).toEqual([saved()]);
    expect((await siteping("start", "f1")).stdout).toBe("Started f1\n");
    expect(saved()).toMatchObject({ status: "in_progress", resolvedAt: null });
    await siteping("reopen", "f1");
    expect(saved()).toMatchObject({ status: "open", resolvedAt: null });
  });

  it("change several at once, with a reply, past one that fails", async () => {
    writeFileSync(path, JSON.stringify([feedback(), feedback({ id: "f2" })]));
    const reply = ["--message", "Live now", "--author", "Sam"];
    expect(await siteping("resolve", "f1", "nope", "f2", "f1", ...reply)).toEqual({
      code: 1,
      stdout: "Resolved f1\nResolved f2\n",
      stderr: `error: No feedback nope in ${path}\n`,
    });
    for (const { status, comments } of JSON.parse(readFileSync(path, "utf8"))) {
      expect(status).toBe("resolved");
      expect(comments).toEqual([expect.objectContaining({ body: "Live now", authorName: "Sam", authorRole: "team" })]);
    }
  });

  it("reply to each on its own, with --from", async () => {
    writeFileSync(path, JSON.stringify([feedback(), feedback({ id: "f2" })]));
    const from = join(dir, "replies.json");
    writeFileSync(from, JSON.stringify([{ id: "f1", message: "Darker now" }, { id: "f2" }]));
    expect((await siteping("resolve", "--from", from, "--author", "Sam")).stdout).toBe("Resolved f1\nResolved f2\n");
    const [first, second] = JSON.parse(readFileSync(path, "utf8"));
    expect(first.comments).toMatchObject([{ body: "Darker now" }]);
    expect(second).toMatchObject({ status: "resolved", comments: [] });

    expect((await siteping("resolve", "f1", "--from", from)).stderr).toContain("ids, or --from");
    expect((await siteping("resolve")).stderr).toContain("ids, or --from");
    writeFileSync(from, "[{}]");
    expect((await siteping("resolve", "--from", from)).stderr).toContain("id");
  });

  it("change nothing when the reply is invalid", async () => {
    expect((await siteping("resolve", "f1", "--message", "Hi")).stderr).toContain("A message needs --author");
    expect((await siteping("resolve", "f1", "--message", " ", "--author", "Sam")).stderr).toContain("is empty");
    expect(saved().status).toBe("open");
  });

  it("fail on an unknown id", async () => {
    expect(await siteping("resolve", "nope")).toMatchObject({
      code: 1,
      stdout: "",
      stderr: expect.stringContaining("No feedback nope"),
    });
  });
});

describe("siteping comment", () => {
  it("replies as the team", async () => {
    vi.stubEnv("SITEPING_AUTHOR", "Sam");
    expect(await siteping("comment", "f1", "--message", " Done ")).toMatchObject({
      code: 0,
      stdout: "Commented on f1\n",
    });
    expect(saved().comments).toEqual([
      expect.objectContaining({ body: "Done", authorName: "Sam", authorEmail: "", authorRole: "team" }),
    ]);
  });

  it.each([
    [["--message", "Hi"], "--author"],
    [["--author", "Sam"], "--message"],
    [["--author", "Sam", "--message", " "], "The message is empty"],
    [["--author", " ", "--message", "Hi"], "The author is empty"],
    [["--author", "Sam", "--message", "x".repeat(5001)], "longer than 5000"],
    [["--author", "Sam", "--message", "Hi", "--email", "sam"], "not an email address"],
  ])("refuses %j", async (args, reason) => {
    expect(await siteping("comment", "f1", ...args)).toMatchObject({
      code: 1,
      stdout: "",
      stderr: expect.stringContaining(reason),
    });
    expect(saved().comments).toEqual([]);
  });

  it("says when the server recorded the reply as the client's", async () => {
    const { store } = serve();
    const { id } = await store.createFeedback(createInput());
    const reply = (key: string) =>
      run(
        addWriteCommands,
        ...["comment", id, "--author", "Sam", "--message", "Hi"],
        ...["--store-url", URL_, "--store-project", "demo", "--store-api-key", key],
      );
    expect(await reply(API_KEY)).toMatchObject({ code: 0, stderr: "" });
    expect(await reply("wrong")).toMatchObject({ code: 0, stderr: expect.stringContaining("posted as the client") });
  });
});
