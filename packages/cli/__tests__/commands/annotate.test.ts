// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs";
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
});
