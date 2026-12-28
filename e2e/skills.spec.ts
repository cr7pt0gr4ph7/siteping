import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { type APIRequestContext, expect, type TestInfo, test } from "@playwright/test";
import type { FeedbackResponse, FeedbackResponseList, SitepingAutomation } from "../packages/core/src/index.js";

/**
 * Recording without the widget's UI, against the real handler
 * (`stack-server.mjs`): a page script through `window.__siteping`, and the
 * CLI's `annotate`, which the record-annotation skill uses.
 */

const ORIGIN = "http://localhost:3998";
const root = fileURLToPath(new URL("..", import.meta.url));

function projectFor(testInfo: TestInfo): string {
  return `skills-${testInfo.project.name}-${testInfo.testId}-${testInfo.repeatEachIndex}-${testInfo.retry}`;
}

async function listFeedbacks(request: APIRequestContext, projectName: string): Promise<FeedbackResponse[]> {
  const res = await request.get(`${ORIGIN}/api/siteping?projectName=${encodeURIComponent(projectName)}`);
  expect(res.ok()).toBe(true);
  return ((await res.json()) as FeedbackResponseList).feedbacks;
}

test("a page script records through window.__siteping, and the pin shows", async ({ page, request }, testInfo) => {
  const project = projectFor(testInfo);
  await page.goto(`${ORIGIN}/?${new URLSearchParams({ project, automation: "1" })}`);
  await page.waitForFunction(() => "__siteping" in window);

  const recorded = await page.evaluate(async () => {
    const { annotate } = (window as unknown as { __siteping: SitepingAutomation }).__siteping;
    const feedback = await annotate({ target: "#target-element", message: "From a script", type: "bug" });
    return { id: feedback.id, selector: feedback.annotations[0]?.cssSelector };
  });

  expect(recorded.selector).toBe("#target-element");
  await expect(page.locator(`#siteping-markers [data-feedback-id="${recorded.id}"]`)).toBeVisible();
  const [stored] = await listFeedbacks(request, project);
  expect(stored).toMatchObject({ id: recorded.id, message: "From a script", type: "bug", authorName: "E2E Tester" });
});

test.describe("siteping annotate", () => {
  // It launches a Chromium of its own, whichever browser runs the test.
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== "chromium", "the command drives Chromium only");
  });

  function annotate(args: string[], env: Record<string, string> = {}) {
    const cli = [join(root, "packages/cli/dist/index.js"), "annotate", "--format", "json"];
    return new Promise<{ ok: boolean; stdout: string; stderr: string }>((resolve) => {
      // No saved login: only what the test passes.
      const options = { cwd: root, env: { ...process.env, XDG_CONFIG_HOME: join(root, "nowhere"), ...env } };
      execFile(process.execPath, [...cli, ...args], options, (error, out, err) =>
        resolve({ ok: !error, stdout: out, stderr: err }),
      );
    });
  }
  const widget = join(root, "packages/widget/dist/index.global.js");
  const inject = (path: string, project: string) => {
    return ["--inject", "--store-url", `${ORIGIN}${path}`, "--store-project", project, "--widget", widget];
  };
  const author = ["--author", "Claude", "--email", "claude@example.com"];

  test("records through the page's own widget", async ({ request }, testInfo) => {
    const project = projectFor(testInfo);
    const url = `${ORIGIN}/?${new URLSearchParams({ project, automation: "1" })}`;
    const args = ["--page", url, "--target", "#target-element", "--message", "Own widget", "--region", "0,0,0.5,1"];
    const result = await annotate(args);

    expect(result.stderr).toBe("");
    const [stored] = await listFeedbacks(request, project);
    expect(stored?.annotations[0]).toMatchObject({ wPct: 0.5, hPct: 1 });
    expect(JSON.parse(result.stdout)).toMatchObject({ id: stored?.id, message: "Own widget", type: "other" });
  });

  test("records on a page without a widget, with a screenshot", async ({ request }, testInfo) => {
    const project = projectFor(testInfo);
    const args = ["--page", `${ORIGIN}/inbox`, "--target", "#root", "--message", "Loaded copy", "--type", "change"];
    const copy = [...inject("/api/siteping", project), "--screenshot"];
    const result = await annotate([...args, ...copy, ...author]);

    expect(result.stderr).toBe("");
    expect(JSON.parse(result.stdout)).toMatchObject({ url: "/inbox", hasScreenshot: true });
    expect(await listFeedbacks(request, project)).toMatchObject([
      { message: "Loaded copy", type: "change", authorName: "Claude" },
    ]);
  });

  test("signs the submission with the key, out of the page's sight", async ({ request }, testInfo) => {
    const project = projectFor(testInfo);
    const args = ["--page", `${ORIGIN}/inbox`, "--target", "#root", "--message", "Signed"];
    const copy = inject("/api/siteping-private", project);
    const unsigned = await annotate([...args, ...copy, ...author], { SITEPING_STORE_API_KEY: "" });
    expect(unsigned.ok).toBe(false);
    expect(unsigned.stderr).toContain("401");

    const signed = await annotate([...args, ...copy, ...author], { SITEPING_STORE_API_KEY: "e2e-key" });
    expect(signed.stderr).toBe("");
    expect(await listFeedbacks(request, project)).toHaveLength(1);
  });

  test("records a review in one visit, past a finding it can't place", async ({ request }, testInfo) => {
    const project = projectFor(testInfo);
    const findings = [
      { target: "#root", message: "First", type: "bug" },
      { target: "body > *", message: "Ambiguous" },
      { target: "#root", message: "Second", page: "/inbox?again", viewport: "390x844" },
    ];
    const file = testInfo.outputPath("findings.json");
    writeFileSync(file, JSON.stringify(findings));
    const args = ["--page", `${ORIGIN}/inbox`, "--from", file, ...inject("/api/siteping", project)];
    const result = await annotate([...args, ...author]);

    expect(result.ok).toBe(false);
    expect(result.stderr).toMatch(/^error: body > \*: .*matches \d+ elements/);
    expect(JSON.parse(result.stdout)).toMatchObject([{ message: "First" }, { message: "Second" }]);
    expect(await listFeedbacks(request, project)).toMatchObject([
      { message: "Second", viewport: "390x844", type: "other" },
      { message: "First", viewport: "1280x720", type: "bug" },
    ]);
  });

  test("records nothing it can't place, and says why", async ({ request }, testInfo) => {
    const project = projectFor(testInfo);
    const url = (query: Record<string, string>) => `${ORIGIN}/?${new URLSearchParams({ project, ...query })}`;
    const message = ["--message", "x", "--timeout", "2000"];
    const [missing, ambiguous] = await Promise.all([
      annotate(["--page", url({ automation: "1" }), "--target", "#nowhere", ...message]),
      annotate(["--page", url({ automation: "1" }), "--target", "body > *", ...message]),
    ]);
    expect(missing).toMatchObject({ ok: false, stdout: "" });
    expect(missing.stderr).toContain("Nothing matches #nowhere");
    expect(ambiguous.stderr).toMatch(/matches \d+ elements/);

    const noWidget = await annotate(["--page", `${ORIGIN}/inbox`, "--target", "#root", ...message]);
    expect(noWidget.stderr).toContain("automation: true");
    expect(await listFeedbacks(request, project)).toEqual([]);
  });
});
