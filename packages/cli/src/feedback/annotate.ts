import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import {
  type FeedbackResponse,
  hasOwn,
  type SitepingAnnotateOptions,
  type SitepingAutomation,
  type SitepingConfig,
} from "@siteping/core";
import type { HttpSourceOptions } from "./http-source.js";
import { CliError } from "./source.js";

export interface AnnotateOptions {
  page: string;
  annotation: SitepingAnnotateOptions & { target: string };
  /** Load a copy of the widget that submits here, instead of going through the page's own. */
  inject?: (HttpSourceOptions & { widget?: string | undefined }) | undefined;
  viewport: { width: number; height: number };
  storageState?: string | undefined;
  timeout: number;
  headed: boolean;
}

// The part of Playwright used here. It is the project's, not a dependency.
interface Route {
  request(): { method(): string; headers(): Record<string, string> };
  continue(overrides?: { headers: Record<string, string> }): Promise<void>;
}
interface Page {
  url(): string;
  goto(url: string): Promise<{ ok(): boolean; status(): number } | null>;
  setDefaultTimeout(timeout: number): void;
  route(matches: (url: URL) => boolean, handler: (route: Route) => Promise<void>): Promise<void>;
  addScriptTag(script: { content: string }): Promise<unknown>;
  waitForFunction<T>(predicate: (argument: T) => unknown, argument?: T): Promise<unknown>;
  evaluate<T, R>(script: (argument: T) => Promise<R>, argument: T): Promise<R>;
}
interface Playwright {
  chromium: {
    launch(options: { headless: boolean }): Promise<{
      newContext(options: object): Promise<{ newPage(): Promise<Page> }>;
      close(): Promise<void>;
    }>;
  };
}

type Outcome = { feedback: FeedbackResponse } | { error: { message: string; code?: string | undefined } };

// The project's packages, not the CLI's own: npx runs it from a cache.
const requireFromProject = () => createRequire(join(process.cwd(), "package.json"));

function loadPlaywright(): Playwright {
  const require = requireFromProject();
  for (const name of ["playwright", "@playwright/test", "playwright-core"]) {
    try {
      return require(name) as Playwright;
    } catch (error) {
      if (!hasOwn(error, "code") || error.code !== "MODULE_NOT_FOUND") throw error;
    }
  }
  throw new CliError("Playwright is not installed here: npm i -D playwright && npx playwright install chromium");
}

function readWidget(path: string | undefined): string {
  let file: string;
  try {
    file = path ? resolve(path) : join(dirname(requireFromProject().resolve("@siteping/widget")), "index.global.js");
  } catch {
    throw new CliError(
      "@siteping/widget is not installed here: run this from the project that has it, or pass --widget",
    );
  }
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    throw new CliError(`Could not read the widget: ${(error as Error).message}`);
  }
}

/** Sign the submission outside the page, whose scripts could otherwise read the key. */
async function signSubmission(page: Page, url: string, key: string): Promise<void> {
  const endpoint = new URL(url);
  const isEndpoint = (target: URL) => target.origin === endpoint.origin && target.pathname === endpoint.pathname;
  await page.route(isEndpoint, (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    return route.continue({ headers: { ...request.headers(), authorization: `Bearer ${key}` } });
  });
}

/** Runs in the page, so it can use nothing from this file. An error's `code` would not survive the way back. */
async function annotateInPage(argument: {
  config: SitepingConfig | null;
  annotation: SitepingAnnotateOptions;
}): Promise<Outcome> {
  const { SitePing, __siteping } = globalThis as unknown as {
    SitePing: { initSiteping(config: SitepingConfig): SitepingAutomation & { destroy(): void } };
    __siteping: SitepingAutomation;
  };
  const own = argument.config ? SitePing.initSiteping(argument.config) : null;
  try {
    const widget = own ?? __siteping;
    if (typeof widget.annotate !== "function") {
      return { error: { message: "This version of @siteping/widget has no annotate(): upgrade it" } };
    }
    return { feedback: await widget.annotate(argument.annotation) };
  } catch (error) {
    const { message, code } = error as { message?: string; code?: string };
    return { error: { message: String(message ?? error), code } };
  } finally {
    own?.destroy();
  }
}

/** `failure` instead of Playwright's own message when the wait times out. */
async function waitUntil(waiting: Promise<unknown>, failure: () => string): Promise<void> {
  try {
    await waiting;
  } catch (error) {
    if ((error as Error).name !== "TimeoutError") throw error;
    throw new CliError(failure());
  }
}

async function record(page: Page, options: AnnotateOptions, widget: string | null): Promise<FeedbackResponse> {
  const { inject, annotation } = options;
  page.setDefaultTimeout(options.timeout);
  const response = await page.goto(options.page);
  if (response && !response.ok()) throw new CliError(`${options.page} answered ${response.status()}`);
  await waitUntil(
    page.waitForFunction((selector) => document.querySelector(selector), annotation.target),
    () => `Nothing matches ${annotation.target} on ${page.url()}`,
  );

  let config: SitepingConfig | null = null;
  if (inject && widget !== null) {
    if (inject.apiKey) await signSubmission(page, inject.url, inject.apiKey);
    await page.addScriptTag({ content: widget });
    config = { endpoint: inject.url, projectName: inject.project, forceShow: true };
  } else {
    await waitUntil(
      page.waitForFunction(() => (globalThis as { __siteping?: unknown }).__siteping),
      () => `${page.url()} exposes no window.__siteping: set automation: true in its widget config, or pass --inject`,
    );
  }

  const outcome = await page.evaluate(annotateInPage, { config, annotation });
  if ("feedback" in outcome) return outcome.feedback;
  const { message, code } = outcome.error;
  const unsure = code === "NETWORK" || code === "TIMEOUT";
  throw new CliError(unsure ? `${message}. It may have been recorded all the same: list before retrying` : message);
}

/** Record one annotation from a browser of its own. */
export async function annotate(options: AnnotateOptions): Promise<FeedbackResponse> {
  const widget = options.inject ? readWidget(options.inject.widget) : null;
  const { chromium } = loadPlaywright();
  try {
    const browser = await chromium.launch({ headless: !options.headed });
    try {
      const context = await browser.newContext({
        viewport: options.viewport,
        // The page's policy need not allow a script it does not ship.
        bypassCSP: Boolean(options.inject),
        ...(options.storageState && { storageState: options.storageState }),
      });
      return await record(await context.newPage(), options, widget);
    } finally {
      await browser.close();
    }
  } catch (error) {
    if (error instanceof CliError) throw error;
    // Playwright's: an unreachable page, an invalid selector, a browser that isn't installed.
    const [reason = ""] = (error as Error).message.split("\nCall log:");
    throw new CliError(reason.trim());
  }
}
