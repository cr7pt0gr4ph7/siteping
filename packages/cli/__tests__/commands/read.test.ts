// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CommentResponse, FeedbackResponse } from "@siteping/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addReadCommands } from "../../src/commands/read.js";
import { API_KEY, createInput, feedback, serve, URL_ } from "../feedback/fixtures.js";
import { run } from "../feedback/run.js";

let dir: string;
let path: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "siteping-read-"));
  path = join(dir, "feedback.json");
});
afterEach(() => {
  rmSync(dir, { recursive: true });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const save = (...feedbacks: FeedbackResponse[]) => writeFileSync(path, JSON.stringify(feedbacks));
const siteping = (...args: string[]) => run(addReadCommands, "--store-path", path, ...args);
const ids = async (...args: string[]) =>
  JSON.parse((await siteping("list", "--format", "json", ...args)).stdout).map(({ id }: FeedbackResponse) => id);

const comment = (fields: Partial<CommentResponse> = {}): CommentResponse => ({
  id: "c1",
  feedbackId: "f1",
  body: "On it",
  authorName: "Sam",
  authorEmail: "",
  authorRole: "team",
  createdAt: "2026-01-03T08:30:00.000Z",
  ...fields,
});

describe("siteping list", () => {
  it("filters by status, URL and message", async () => {
    save(
      feedback({ id: "a", url: "/pricing", message: "Wrong price" }),
      feedback({ id: "b", url: "/pricing/pro", status: "in_progress" }),
      feedback({ id: "c", url: "/", status: "resolved" }),
      feedback({ id: "d", url: "/", status: "wont_fix" }),
    );
    expect(await ids()).toEqual(["a", "b"]);
    expect(await ids("--status", "closed")).toEqual(["c", "d"]);
    expect(await ids("--status", "all")).toEqual(["a", "b", "c", "d"]);
    expect(await ids("--url", "PRICING")).toEqual(["a", "b"]);
    expect(await ids("--url-exact", "/pricing")).toEqual(["a"]);
    expect(await ids("--url-regex", "^/pricing/.+")).toEqual(["b"]);
    expect(await ids("--message", "wrong PRICE")).toEqual(["a"]);
    expect(await ids("--message-regex", "^Wrong")).toEqual(["a"]);
    expect(await ids("--message-regex", "^wrong")).toEqual([]);
    expect(await ids("--url", "pricing", "--message", "broken")).toEqual(["b"]);
    save(feedback({ id: "a" }), feedback({ id: "b", type: "question" }));
    expect(await ids("--type", "question")).toEqual(["b"]);
    save(feedback({ id: "a" }), feedback({ id: "b", authorName: "Review agent" }));
    expect(await ids("--author", "review")).toEqual(["b"]);
  });

  it("sorts by each key, then by the next ones", async () => {
    save(
      feedback({ id: "a", authorName: "Zoé", url: "/b", createdAt: "2026-01-03T00:00:00Z", comments: [comment()] }),
      feedback({ id: "b", authorName: "Alice", url: "/b", createdAt: "2026-01-02T00:00:00Z" }),
      feedback({
        id: "c",
        authorName: "Alice",
        url: "/a",
        createdAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-01-09T00:00:00Z",
        resolvedAt: "2026-01-09T00:00:00Z",
        status: "resolved",
      }),
    );
    const sorted = (keys: string) => ids("--status", "all", "--sort-by", keys);
    expect(await sorted("created")).toEqual(["a", "b", "c"]);
    expect(await sorted("comments")).toEqual(["a", "b", "c"]);
    expect(await sorted("updated")).toEqual(["c", "a", "b"]);
    expect(await sorted("resolved")).toEqual(["c", "a", "b"]);
    expect(await sorted("url,author")).toEqual(["c", "b", "a"]);
    expect(await sorted("author,url")).toEqual(["c", "b", "a"]);
  });

  it("prints text and Markdown", async () => {
    save(feedback({ message: `One\n${"x".repeat(200)}`, comments: [comment()] }));
    const text = (await siteping("list")).stdout;
    expect(text).toMatch(/^f1 {2}bug {2}open {2}2026-01-02 {2}\/ {2}Alice {2}1 comment\n {4}One x+…\n$/);
    expect((await siteping("list", "--format", "markdown")).stdout).toContain(
      "- `f1` · bug · open · 2026-01-02 · `/` · Alice · 1 comment  \n  One x",
    );
    save();
    expect((await siteping("list")).stdout).toBe("No feedback found.\n");
    expect((await siteping("list", "--format", "json")).stdout).toBe("[]\n");
  });

  it.each([
    [["list", "--sort-by", "age"], "Allowed keys are created"],
    [["list", "--url-regex", "("], "Invalid regular expression"],
    [["list", "--status", "resolved"], "Allowed choices are open, closed, all"],
    [["list", "--format", "xml"], "Allowed choices are text, markdown, json, json:pretty, json:compact"],
    [["list", "--store", "sqlite"], "Allowed choices are http, file"],
  ])("refuses %j", async (args, reason) => {
    save();
    expect(await siteping(...args)).toMatchObject({ code: 1, stdout: "", stderr: expect.stringContaining(reason) });
  });

  it("reads an endpoint named by the environment", async () => {
    const { store } = serve();
    await store.createFeedback(createInput({ message: "From the server" }));
    vi.stubEnv("SITEPING_STORE_URL", URL_);
    vi.stubEnv("SITEPING_STORE_PROJECT", "demo");
    vi.stubEnv("SITEPING_STORE_API_KEY", API_KEY);
    expect((await run(addReadCommands, "list")).stdout).toContain("From the server");
  });
});

describe("siteping urls", () => {
  it("counts the feedback of each page", async () => {
    const at = (url: string, fields = {}) => feedback({ url, ...fields });
    save(at("/b"), at("/a"), at("/c"), at("/c"), at("/a", { status: "resolved" }));
    expect((await siteping("urls")).stdout).toBe("2  /c\n1  /a\n1  /b\n");
    expect((await siteping("urls", "--status", "closed")).stdout).toBe("1  /a\n");
    expect((await siteping("urls", "--url-regex", "[ab]$", "--format", "markdown")).stdout).toBe(
      "- `/a`: 1\n- `/b`: 1\n",
    );
    expect(JSON.parse((await siteping("urls", "--url-exact", "/c", "--format", "json")).stdout)).toEqual([
      { url: "/c", count: 2 },
    ]);
  });
});

describe("siteping show and thread", () => {
  const detailed = feedback({
    message: "The button\nstays disabled",
    status: "wont_fix",
    resolvedAt: "2026-01-05T00:00:00.000Z",
    updatedAt: "2026-01-05T00:00:00.000Z",
    annotations: [
      {
        cssSelector: "#buy",
        textSnippet: "Buy now",
        anchorKey: "buy-button",
      } as FeedbackResponse["annotations"][number],
    ],
    screenshotUrl: "data:image/jpeg;base64,AAAA",
    diagnostics: {
      console: [
        { level: "error", message: "boom", timestamp: "2026-01-02T10:00:00.000Z" },
        { level: "warn", message: "noise", timestamp: "2026-01-02T10:00:00.000Z" },
      ],
      network: [{ method: "GET", url: "/api/cart", status: 500, durationMs: 3, timestamp: "2026-01-02T10:00:00.000Z" }],
    },
    comments: [comment()],
  });

  it("shows a feedback, whatever its status", async () => {
    save(detailed);
    expect((await siteping("show", "f1")).stdout).toBe(`Bug f1

    The button
    stays disabled

Status:     won't fix
Page:       /
Author:     Alice (alice@example.com)
Created:    2026-01-02 10:00 UTC
Updated:    2026-01-05 00:00 UTC
Closed:     2026-01-05 00:00 UTC
Viewport:   390x844
Element:    #buy
Text:       Buy now
Anchor:     buy-button
Screenshot: inline, save it with: siteping screenshot f1
Error:      boom
Error:      GET /api/cart: 500

1 comment:

Sam (team), 2026-01-03 08:30 UTC:
    On it
`);
    expect(JSON.parse((await siteping("show", "f1", "--format", "json")).stdout)).toEqual(detailed);
    const markdown = (await siteping("show", "f1", "--format", "markdown")).stdout;
    expect(markdown).toContain("# Bug `f1`\n\n> The button\n> stays disabled\n\n- **Status**: won't fix\n");
    expect(markdown).toContain("## Comments\n\n**Sam** (team), 2026-01-03 08:30 UTC:\n\n> On it\n");
  });

  it("shows the comments alone", async () => {
    save(detailed, feedback({ id: "f2" }));
    expect((await siteping("thread", "f1")).stdout).toBe("Sam (team), 2026-01-03 08:30 UTC:\n    On it\n");
    expect(JSON.parse((await siteping("thread", "f1", "--format", "json")).stdout)).toEqual(detailed.comments);
    expect((await siteping("thread", "f2")).stdout).toBe("No comments.\n");
  });

  it("prints JSON on a single line, unless asked for json:pretty", async () => {
    save(detailed);
    const compact = `${JSON.stringify(detailed)}\n`;
    expect((await siteping("show", "f1", "--format", "json")).stdout).toBe(compact);
    expect((await siteping("show", "f1", "--format", "json:compact")).stdout).toBe(compact);
    const { stdout } = await siteping("show", "f1", "--format", "json:pretty");
    expect(stdout).toBe(`${JSON.stringify(detailed, null, 2)}\n`);
  });

  it("fails on an unknown id", async () => {
    save(detailed);
    for (const command of ["show", "thread"]) {
      expect(await siteping(command, "nope")).toEqual({
        code: 1,
        stdout: "",
        stderr: `error: No feedback nope in ${path}\n`,
      });
    }
  });

  it("lets no visitor text drive the terminal, or become Markdown", async () => {
    const hostile = "Hi\u001b[2J\u009b1A\r\n# Forged\n![x](https://evil.example) <img src=x>";
    save(feedback({ message: hostile, authorName: hostile, url: "/`x`", comments: [comment({ body: hostile })] }));
    const headings: Record<string, string[]> = {
      show: ["# Bug `f1`", "## Comments"],
      report: ["# Feedback report", "## To handle", "### `` /`x` ``: 1 feedback"],
    };
    for (const format of ["text", "markdown", "json", "json:pretty"]) {
      for (const args of [["list"], ["urls"], ["report"], ["show", "f1"], ["thread", "f1"]]) {
        if (format.startsWith("json") && args[0] === "report") continue;
        const { stdout } = await siteping(...args, "--format", format);
        // biome-ignore lint/suspicious/noControlCharactersInRegex: looking for control characters is the point
        expect(stdout).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/);
        if (format !== "markdown") continue;
        expect(stdout.match(/^[> ]*#+ .*/gm) ?? []).toEqual(headings[args[0] as string] ?? []);
        expect(stdout).not.toMatch(/(?<!\\)(<img|!\[|\]\()/);
      }
    }
  });
});

describe("siteping report", () => {
  const annotation = { cssSelector: "#buy", textSnippet: "Buy now", anchorKey: "buy" };

  it("counts everything, details what is open by page, bugs first, and lists the rest", async () => {
    const failed = { method: "GET", url: "/api/cart", status: 500, durationMs: 1, timestamp: "" };
    save(
      feedback({ id: "q", type: "question", url: "/pricing", createdAt: "2026-01-05T00:00:00Z" }),
      feedback({
        id: "b",
        url: "/pricing",
        status: "in_progress",
        annotations: [annotation as FeedbackResponse["annotations"][number]],
        screenshotUrl: "data:image/png;base64,AAAA",
        diagnostics: { console: [], network: [failed, failed] },
        comments: [comment()],
      }),
      feedback({ id: "home" }),
      feedback({ id: "w", status: "wont_fix", message: "Add\nconfetti" }),
    );
    expect((await siteping("report")).stdout).toBe(`# Feedback report

- **Total**: 4 feedbacks in \`${path}\`
- **Status**: 2 open, 1 in progress, 1 won't fix
- **Received**: 2026-01-02 to 2026-01-05
- **Still to handle**: 3 (2 bug, 1 question)
- **Awaiting a reply**: 1

## To handle

### \`/pricing\`: 2 feedbacks

- **Bug** · in progress · Alice · 2026-01-02 · \`390x844\` · \`b\`

  > Broken

  - Element: \`#buy\`, “Buy now”, anchor \`buy\`
  - Screenshot: \`siteping screenshot b\`
  - Error: \`GET /api/cart: 500\`
  - Reply from Sam (team, 2026-01-03):

    > On it

- **Question** · open · Alice · 2026-01-05 · \`390x844\` · \`q\` · **awaiting a reply**

  > Broken

### \`/\`: 1 feedback

- **Bug** · open · Alice · 2026-01-02 · \`390x844\` · \`home\`

  > Broken

## Closed

- won't fix · \`/\` · Add confetti · \`w\`
`);
    expect((await siteping("report", "--status", "open", "--type", "question")).stdout).toContain("1 feedback in");
  });

  it("reports the feedback named, in full even when closed", async () => {
    save(
      feedback({ id: "a" }),
      feedback({ id: "b", status: "resolved", comments: [comment({ body: "Done in nav" })] }),
    );
    const { stdout } = await siteping("report", "b");
    expect(stdout).toContain("1 feedback in");
    expect(stdout).toContain("## Closed\n\n### `/`: 1 feedback\n\n- **Bug** · resolved");
    expect(stdout).toContain("    > Done in nav");
    expect(await siteping("report", "b", "c", "--status", "open")).toMatchObject({
      code: 1,
      stderr: expect.stringContaining("Not found, or left out by the filters: b, c"),
    });
  });

  it("reports an empty file, and refuses JSON", async () => {
    save();
    expect((await siteping("report")).stdout).toBe(`# Feedback report\n\n- **Total**: 0 feedbacks in \`${path}\`\n`);
    for (const format of ["json", "json:pretty", "json:compact"]) {
      expect(await siteping("report", "--format", format)).toMatchObject({
        code: 1,
        stderr: expect.stringContaining("list --format json"),
      });
    }
  });
});

describe("siteping screenshot", () => {
  it("saves an inline image where told", async () => {
    save(feedback({ screenshotUrl: `data:image/png;base64,${Buffer.from("image").toString("base64")}` }));
    const output = join(dir, "shot.png");
    expect((await siteping("screenshot", "f1", "--output", output)).stdout).toBe(`Saved ${output}\n`);
    expect(readFileSync(output, "utf8")).toBe("image");
  });

  it("names the file after the id, inside the current directory", async () => {
    save(feedback({ id: "../../f1", screenshotUrl: "data:image/jpeg;base64,AAAA" }));
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      expect((await siteping("screenshot", "../../f1")).stdout).toBe("Saved ______f1.jpg\n");
      expect(existsSync(join(dir, "______f1.jpg"))).toBe(true);
    } finally {
      process.chdir(cwd);
    }
  });

  it.each([
    [null, "has no screenshot"],
    ["https://cdn.example.com/a.jpg", "open https://cdn.example.com/a.jpg"],
    ["data:text/html;base64,AAAA", "not a JPEG"],
  ])("says what is wrong with %s", async (screenshotUrl, reason) => {
    save(feedback({ screenshotUrl }));
    expect(await siteping("screenshot", "f1")).toMatchObject({ code: 1, stderr: expect.stringContaining(reason) });
  });
});
