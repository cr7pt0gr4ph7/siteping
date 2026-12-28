// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addAnnotateCommand } from "../../src/commands/annotate.js";
import { URL_ } from "../feedback/fixtures.js";
import { run } from "../feedback/run.js";

// Recording itself needs a browser: e2e/skills.spec.ts.
let dir: string;
const cwd = process.cwd();

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "siteping-annotate-"));
  vi.stubEnv("XDG_CONFIG_HOME", dir);
  process.chdir(dir);
});
afterEach(() => {
  process.chdir(cwd);
  rmSync(dir, { recursive: true });
  vi.unstubAllEnvs();
});

const review = (...args: string[]) => run(addAnnotateCommand, "annotate", ...args);
const annotate = (...args: string[]) =>
  run(addAnnotateCommand, "annotate", "--page", "http://localhost/", "--target", "h1", "--message", "Hi", ...args);
const signed = ["--author", "Sam", "--email", "sam@example.com"];
const store = ["--store-url", URL_, "--store-project", "demo"];

describe("siteping annotate", () => {
  it.each([
    [["--type", "praise"], "Allowed choices are question"],
    [["--region", "0,0,1"], "four numbers"],
    [["--viewport", "wide"], "1280x720"],
    [["--timeout", "0"], "milliseconds"],
    [["--author", "Sam"], "go together"],
    [["--widget", "w.js"], "only applies with --inject"],
    [["--inject", ...store], "needs --author"],
    [["--inject", ...signed], "Not logged in"],
    [["--inject", "--store-path", "f.json", ...signed], "needs an http store"],
    [["--inject", ...store, ...signed], "@siteping/widget is not installed here"],
    [["--inject", ...store, ...signed, "--widget", "missing.js"], "Could not read the widget"],
  ])("refuses %j", async (args, reason) => {
    expect(await annotate(...args)).toMatchObject({ code: 1, stdout: "", stderr: expect.stringContaining(reason) });
  });

  it.each([
    [[{ target: "h1" }], "message"],
    [[], ">=1"],
    [[{ target: "h1", message: "Hi" }], "Finding 1 has no page"],
    [[{ target: "h1", message: "Hi", page: "http://localhost/", viewport: "wide" }], "Finding 1: Expected a size"],
    [[{ target: "h1", message: "Hi", page: "http://localhost/", author: "Bob" }], "Unrecognized key"],
  ])("refuses the findings %j", async (findings, reason) => {
    writeFileSync("findings.json", JSON.stringify(findings));
    expect(await review("--from", "findings.json")).toMatchObject({ code: 1, stderr: expect.stringContaining(reason) });
  });

  it("wants one finding or a file of them", async () => {
    expect((await review("--page", "http://localhost/")).stderr).toContain("or --from");
    expect((await annotate("--from", "findings.json")).stderr).toContain("--from replaces");
  });
});
