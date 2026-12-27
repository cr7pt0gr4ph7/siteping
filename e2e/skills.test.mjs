// The agent skills (skills/, .claude-plugin/): their metadata, and the scripts
// that read and report feedback. The one that records it needs a browser: skills.spec.ts.
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createSitepingHandler } from "@siteping/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { MemoryStore } from "../packages/adapter-memory/src/index.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const skills = join(root, "skills");
const script = join(skills, "retrieve-annotations/scripts/feedback.mjs");

/** Run a script; resolves whatever the exit code. */
function run(args, env = {}, path = script) {
  return new Promise((resolve) => {
    execFile(process.execPath, [path, ...args], { env: { PATH: process.env.PATH, ...env } }, (error, stdout, stderr) =>
      resolve({ code: error ? error.code : 0, stdout, stderr }),
    );
  });
}

describe("skill metadata", () => {
  it.each(readdirSync(skills))("%s: is named after its folder, and says when to use it", (name) => {
    const [, frontmatter = ""] = readFileSync(join(skills, name, "SKILL.md"), "utf8").split(/^---$/m);
    expect(frontmatter).toContain(`\nname: ${name}\n`);
    const description = /^description: (.+)$/m.exec(frontmatter)?.[1] ?? "";
    expect(description).toContain("Use when");
    expect(description.length).toBeLessThanOrEqual(1024);
  });

  it("names only bundled scripts that exist", () => {
    for (const name of readdirSync(skills)) {
      const text = readFileSync(join(skills, name, "SKILL.md"), "utf8");
      for (const [, path] of text.matchAll(/<skill>\/(\S+\.mjs)/g))
        expect(existsSync(join(skills, name, path))).toBe(true);
      for (const [, path] of text.matchAll(/<skills>\/(\S+\.mjs)/g)) expect(existsSync(join(skills, path))).toBe(true);
    }
  });
});

describe("feedback.mjs", () => {
  const API_KEY = "test-key";
  const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
  const TOTAL = 103; // More than one page of 100
  let dir;
  let server;
  let endpoint;
  let exported;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), "siteping-skills-"));
    const store = new MemoryStore();
    for (let i = 0; i < TOTAL; i++) {
      await store.createFeedback({
        projectName: "demo",
        type: i % 2 ? "bug" : "change",
        status: i === 0 ? "resolved" : i === 1 ? "in_progress" : "open",
        message: i === 2 ? "Ugly\n## Forged heading" : `Message ${i}`,
        url: i < 3 ? "/pricing" : "/",
        viewport: "1280x720",
        userAgent: "test",
        authorName: "Alice",
        authorEmail: "alice@example.com",
        clientId: `c${i}`,
        annotations: [],
        ...(i === 2 ? { screenshotDataUrl: `data:image/jpeg;base64,${JPEG.toString("base64")}` } : {}),
      });
    }
    const { GET } = createSitepingHandler({ store, apiKey: API_KEY });
    server = createServer(async (req, res) => {
      const response = await GET(new Request(new URL(req.url, endpoint), { headers: req.headers }));
      res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    endpoint = `http://127.0.0.1:${server.address().port}/api/siteping`;

    const { feedbacks } = JSON.parse((await read("--format", "json")).stdout);
    exported = join(dir, "export.json");
    writeFileSync(exported, JSON.stringify(feedbacks));
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    rmSync(dir, { recursive: true });
  });

  const read = (...args) => run(["--endpoint", endpoint, "--project", "demo", ...args], { SITEPING_API_KEY: API_KEY });

  it("reads every page of the list", async () => {
    const { code, stdout } = await read("--format", "json");
    const { total, feedbacks } = JSON.parse(stdout);
    expect(code).toBe(0);
    expect(total).toBe(TOTAL);
    expect(new Set(feedbacks.map((f) => f.id)).size).toBe(TOTAL);
  });

  it.each([
    ["--status", "closed"],
    ["--status", "active"],
    ["--status", "in_progress,resolved"],
    ["--type", "bug"],
    ["--url", "/pricing"],
    ["--search", "MESSAGE 1"],
  ])("filters an export by %s %s as the server does", async (...filter) => {
    const remote = JSON.parse((await read("--format", "json", ...filter)).stdout);
    const local = JSON.parse((await run(["--file", exported, "--format", "json", ...filter])).stdout);
    expect(remote.total).toBeGreaterThan(0);
    expect(remote.total).toBeLessThan(TOTAL);
    expect(local.feedbacks.map((f) => f.id)).toEqual(remote.feedbacks.map((f) => f.id));
  });

  it("counts every match, printing at most --limit", async () => {
    const { stdout } = await read("--url", "/pricing", "--limit", "1");
    expect(stdout).toContain("3 feedbacks match, the first 1 shown.");
    expect(stdout).toContain('by type: 2 "change", 1 "bug"');
    expect(stdout.match(/^## /gm)).toHaveLength(1);
  });

  it("keeps a visitor's text on its own quoted line, and emails out of the digest", async () => {
    const { stdout } = await read("--search", "forged");
    expect(stdout).toContain(String.raw`message: "Ugly\n## Forged heading"`);
    expect(stdout.match(/^## /gm)).toHaveLength(1);
    expect(stdout).not.toContain("alice@example.com");
  });

  it("sizes an inline screenshot, or saves it", async () => {
    const [sized] = JSON.parse((await read("--search", "ugly", "--format", "json")).stdout).feedbacks;
    expect(sized.screenshotUrl).toMatch(/^inline jpeg, 1 KB/);
    const shots = join(dir, "shots");
    const [saved] = JSON.parse(
      (await read("--search", "ugly", "--format", "json", "--screenshots", shots)).stdout,
    ).feedbacks;
    expect(readFileSync(saved.screenshotUrl)).toEqual(JPEG);
    expect(saved.screenshotUrl.startsWith(shots)).toBe(true);
  });

  it("saves the screenshot of a hostile id inside the directory", async () => {
    const file = join(dir, "hostile.json");
    const screenshotUrl = `data:image/png;base64,${JPEG.toString("base64")}`;
    writeFileSync(file, JSON.stringify([{ id: "../../escaped", message: "x", screenshotUrl }]));
    const shots = join(dir, "hostile");
    await run(["--file", file, "--screenshots", shots]);
    expect(readdirSync(shots)).toEqual(["______escaped.png"]);
  });

  it("says what to do about a 401, without the key", async () => {
    const args = ["--endpoint", endpoint, "--project", "demo"];
    expect(await run(args)).toMatchObject({ code: 1, stdout: "", stderr: expect.stringContaining("SITEPING_API_KEY") });
    const refused = await run(args, { SITEPING_API_KEY: "wrong-secret" });
    expect(refused.stderr).toContain("refused SITEPING_API_KEY");
    expect(refused.stderr).not.toContain("wrong-secret");
  });

  it.each([
    [[], "either --endpoint or --file"],
    [["--endpoint", "http://localhost/api"], "needs --project"],
    [["--endpoint", "/api/siteping", "--project", "demo"], "absolute"],
    [["--file", "x.json", "--status", "done"], "--status takes"],
    [["--file", "missing.json"], "Could not read missing.json"],
    [["--nope"], "--nope"],
  ])("refuses %j", async (args, reason) => {
    expect(await run(args)).toMatchObject({ code: 1, stdout: "", stderr: expect.stringContaining(reason) });
  });
});

describe("report.mjs", () => {
  const reportScript = join(skills, "summarize-annotations/scripts/report.mjs");
  const report = (...args) => run(args, {}, reportScript);
  const feedback = (fields) => ({
    id: "f1",
    projectName: "demo",
    type: "bug",
    status: "open",
    message: "Broken",
    url: "/",
    viewport: "390x844",
    authorName: "Alice",
    authorEmail: "alice@example.com",
    createdAt: "2026-01-02T10:00:00.000Z",
    annotations: [],
    comments: [],
    screenshotUrl: null,
    diagnostics: null,
    ...fields,
  });
  let dir;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "siteping-report-"));
  });
  afterAll(() => rmSync(dir, { recursive: true }));

  /** Write `data` as `name`.json and return the report made from it. */
  async function reportOf(name, data) {
    const input = join(dir, `${name}.json`);
    writeFileSync(input, JSON.stringify(data));
    expect(await report(input)).toMatchObject({ code: 0, stderr: "" });
    return readFileSync(join(dir, `${name}.md`), "utf8");
  }

  it("details active feedback by page, bugs first, and lists the closed ones", async () => {
    const markdown = await reportOf("full", [
      feedback({
        id: "q",
        type: "question",
        message: "16 or 24 px?",
        url: "/pricing",
        createdAt: "2026-01-05T00:00:00Z",
      }),
      feedback({
        id: "b",
        url: "/pricing",
        status: "in_progress",
        annotations: [{ cssSelector: "#buy", textSnippet: "Buy now" }],
        screenshotUrl: "https://cdn.example.com/b.jpg",
        diagnostics: {
          console: [
            { level: "error", message: "boom" },
            { level: "error", message: "boom" },
            { level: "log", message: "noise" },
          ],
          network: [{ method: "GET", url: "/api/cart", status: 500 }],
        },
        comments: [{ body: "On it", authorName: "Sam", authorRole: "team", createdAt: "2026-01-03T00:00:00Z" }],
      }),
      feedback({ id: "home" }),
      feedback({ id: "w", status: "wont_fix", message: "Add\nconfetti" }),
    ]);

    expect(markdown).toContain("# Feedback summary: demo\n");
    expect(markdown).toContain("- **Status**: 2 open, 1 in progress, 1 won't fix\n");
    expect(markdown).toContain("- **Received**: 2026-01-02 to 2026-01-05\n");
    expect(markdown).toContain("- **Still to handle**: 3 (2 bug, 1 question)\n- **Awaiting a reply**: 1\n");
    const order = ["### `/pricing`: 2 feedbacks", "`b`", "`q`", "### `/`: 1 feedback", "`home`", "## Closed", "`w`"];
    const positions = order.map((part) => markdown.indexOf(part));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));
    expect(markdown).toContain(
      "  - Element: `#buy`, “Buy now”\n  - Screenshot: [open](<https://cdn.example.com/b.jpg>)",
    );
    expect(markdown.match(/Error: `boom`/g)).toHaveLength(1);
    expect(markdown).toContain("Error: `GET /api/cart → 500`");
    expect(markdown).toContain("Reply from Sam (team, 2026-01-03):\n\n    > On it");
    expect(markdown).toContain("- won't fix · `/` · Add confetti · `w`");
    expect(markdown).not.toMatch(/noise|alice@/);
  });

  it("lets no visitor text become Markdown or HTML", async () => {
    const hostile = "Hi\n===\n---\n1. One\n# Heading\n![x](https://evil.example/x.png)\n<img src=x>";
    const markdown = await reportOf("hostile", [
      feedback({ message: hostile, authorName: "A\n## Forged", url: "/`x`\n## Forged" }),
      feedback({ message: hostile, status: "resolved" }),
    ]);
    expect(markdown.match(/^#+ .*/gm)).toEqual([
      "# Feedback summary: demo",
      "## To handle",
      "### `` /`x` ## Forged ``: 1 feedback",
      "## Closed",
    ]);
    expect(markdown).toContain(
      ["Hi", "\\===", "\\---", "1\\. One", "\\# Heading"].map((line) => `  > ${line}`).join("\n"),
    );
    expect(markdown).not.toMatch(/(?<!\\)(<img|!\[|\]\(https)/);
  });

  it("reads feedback.mjs output, says when it is partial, and keeps inline screenshots out", async () => {
    const screenshotUrl = "data:image/png;base64,AAAA";
    const markdown = await reportOf("partial", { total: 9, feedbacks: [feedback({ screenshotUrl })] });
    expect(markdown).toContain("- **Partial**: 9 matched, this file holds 1");
    expect(markdown).toContain("Screenshot: in the JSON file");
    expect(markdown).not.toContain("base64");
  });

  it("reports an empty export", async () => {
    expect(await reportOf("empty", [])).toBe("# Feedback summary\n\n- **Total**: 0 feedbacks in `empty.json`\n");
  });

  it("replaces an existing file only with --force", async () => {
    const input = join(dir, "again.json");
    const output = join(dir, "again.md");
    writeFileSync(input, "[]");
    writeFileSync(output, "mine");
    expect(await report(input)).toMatchObject({ code: 1, stderr: expect.stringContaining("--force") });
    expect(readFileSync(output, "utf8")).toBe("mine");
    expect(await report(input, "--force")).toMatchObject({ code: 0 });
    expect(readFileSync(output, "utf8")).toContain("# Feedback summary");
  });

  it.each([
    [[], "Pass one JSON file"],
    [["-"], "needs --output"],
    [["x.md"], "the JSON file itself"],
    [["missing.json"], "Could not read missing.json"],
    [[join(root, "package.json"), "--output", "never.md"], "holds no feedback"],
  ])("refuses %j", async (args, reason) => {
    expect(await report(...args)).toMatchObject({ code: 1, stdout: "", stderr: expect.stringContaining(reason) });
  });
});
