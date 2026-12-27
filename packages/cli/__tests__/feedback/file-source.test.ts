// @vitest-environment node
import {
  chmodSync,
  lstatSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FileSource } from "../../src/feedback/file-source.js";
import { collect } from "../../src/feedback/source.js";
import { feedback } from "./fixtures.js";

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "siteping-file-"));
  path = join(dir, "feedback.json");
});
afterEach(() => rmSync(dir, { recursive: true }));

const save = (data: unknown) => writeFileSync(path, JSON.stringify(data));
const saved = () => JSON.parse(readFileSync(path, "utf8"));

describe("FileSource", () => {
  it("lists newest first, by status and project", async () => {
    save([
      feedback({ id: "old", createdAt: "2026-01-01T00:00:00.000Z" }),
      feedback({ id: "new", createdAt: "2026-01-03T00:00:00.000Z" }),
      feedback({ id: "closed", status: "wont_fix" }),
      feedback({ id: "other", projectName: "other" }),
    ]);
    const ids = async (options: { project?: string }, statuses?: ["open"]) =>
      (await collect(new FileSource({ path, ...options }), { statuses })).map(({ id }) => id);
    expect(await ids({ project: "demo" }, ["open"])).toEqual(["new", "old"]);
    expect(await ids({})).toEqual(["new", "closed", "other", "old"]);
  });

  it("resolves, reopens and replies, keeping what it doesn't know", async () => {
    save([{ ...feedback(), custom: 1 }, feedback({ id: "f2" })]);
    const source = new FileSource({ path });
    await source.setStatus("f1", "resolved");
    expect(saved()).toEqual([
      expect.objectContaining({ status: "resolved", resolvedAt: expect.any(String), custom: 1 }),
      feedback({ id: "f2" }),
    ]);
    await source.setStatus("f1", "open");
    expect(saved()[0]).toMatchObject({ status: "open", resolvedAt: null });
    await source.addComment("f1", { body: "Done", authorName: "Sam", authorEmail: "" });
    expect(saved()[0].comments).toEqual([
      expect.objectContaining({ body: "Done", authorRole: "team", feedbackId: "f1" }),
    ]);
  });

  it.skipIf(process.platform === "win32")("keeps the file's mode and the link to it", async () => {
    save([feedback()]);
    chmodSync(path, 0o600);
    const link = join(dir, "link.json");
    symlinkSync(path, link);
    await new FileSource({ path: link }).setStatus("f1", "resolved");
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(statSync(path).mode & 0o777).toBe(0o600);
    expect(saved()[0].status).toBe("resolved");
    expect(readdirSync(dir)).toHaveLength(2);
  });

  it("refuses an unknown id, another project's, and what is not an export", async () => {
    save([feedback()]);
    await expect(new FileSource({ path }).setStatus("nope", "open")).rejects.toThrow(`No feedback nope in ${path}`);
    await expect(new FileSource({ path, project: "other" }).setStatus("f1", "open")).rejects.toThrow("No feedback f1");
    for (const data of [{}, [{ id: "x" }], [feedback({ createdAt: "never" })]]) {
      save(data);
      await expect(collect(new FileSource({ path }))).rejects.toThrow("not a feedback export");
    }
    const missing = join(dir, "missing.json");
    await expect(collect(new FileSource({ path: missing }))).rejects.toThrow("Could not read");
  });
});
