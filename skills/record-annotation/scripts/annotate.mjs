#!/usr/bin/env node
// Record one Siteping annotation on a page, with Playwright. Run it from a
// project that has `playwright` (or `@playwright/test`) installed.

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

const HELP = `Record one Siteping annotation on a page.

  --page <url>          The page to open
  --target <selector>   CSS selector matching exactly one element
  --message <text>      The comment; "-" reads it from stdin
  --type <type>         question, change, bug or other (default)
  --region <x,y,w,h>    The part of the element to outline, as fractions of its box (default 0,0,1,1)
  --author <name>       Who signs it; together with --email. Defaults to the identity
  --email <address>     the page's widget is configured with
  --screenshot          Attach a screenshot (default: what the page's widget is configured with)

Through which widget:
  The page's own by default: its config needs automation: true.
  --endpoint <url>      Load a separate copy of the widget, submitting to this endpoint
                        (a path is relative to the page). Needs --project, --author and --email
  --project <name>      The projectName to record under
  --widget <file>       The copy to load. Default: dist/index.global.js of the @siteping/widget
                        installed in the current directory

Browser:
  --viewport <WxH>      Default 1280x720
  --storage-state <f>   Playwright storage state, for a page behind a login
  --timeout <ms>        For each wait (default 15000)
  --headed              Show the browser

With --endpoint, SITEPING_API_KEY is added to the submission when set. The page never sees it.
Prints the recorded feedback as JSON.`;

class UsageError extends Error {}

function parseOptions(argv) {
  const text = { type: "string" };
  const flag = { type: "boolean" };
  const { values } = parseArgs({
    args: argv,
    options: {
      page: text,
      target: text,
      message: text,
      type: text,
      region: text,
      author: text,
      email: text,
      screenshot: flag,
      endpoint: text,
      project: text,
      widget: text,
      viewport: { type: "string", default: "1280x720" },
      "storage-state": text,
      timeout: { type: "string", default: "15000" },
      headed: flag,
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) return values;

  for (const name of ["page", "target", "message"]) {
    if (!values[name]) throw new UsageError(`--${name} is required.`);
  }
  if (!values.author !== !values.email) throw new UsageError("--author and --email go together.");
  if (values.endpoint && !(values.project && values.author)) {
    throw new UsageError("--endpoint needs --project, --author and --email.");
  }
  if (!values.endpoint && (values.project || values.widget)) {
    throw new UsageError("--project and --widget only apply with --endpoint.");
  }
  const viewport = /^(\d+)x(\d+)$/.exec(values.viewport);
  if (!viewport) throw new UsageError("--viewport must look like 1280x720.");
  const timeout = Number(values.timeout);
  if (!(timeout > 0)) throw new UsageError("--timeout must be a number of milliseconds.");
  const region = values.region?.split(",").map(Number);
  if (region && (region.length !== 4 || region.some(Number.isNaN))) {
    throw new UsageError("--region must be four numbers: x,y,w,h.");
  }
  return {
    ...values,
    timeout,
    viewport: { width: Number(viewport[1]), height: Number(viewport[2]) },
    // What annotate() takes. An absent option keeps its default there.
    annotation: {
      target: values.target,
      message: values.message === "-" ? readFileSync(0, "utf8") : values.message,
      ...(values.type && { type: values.type }),
      ...(region && { region: { xPct: region[0], yPct: region[1], wPct: region[2], hPct: region[3] } }),
      ...(values.author && { identity: { name: values.author, email: values.email } }),
      ...(values.screenshot && { screenshot: true }),
    },
  };
}

// The project's packages, not this script's: it runs from wherever the skill is installed.
const project = createRequire(join(process.cwd(), "package.json"));

function loadPlaywright() {
  for (const name of ["playwright", "@playwright/test", "playwright-core"]) {
    try {
      return project(name);
    } catch (error) {
      if (error.code !== "MODULE_NOT_FOUND") throw error;
    }
  }
  throw new Error("Playwright is not installed here: npm i -D playwright && npx playwright install chromium");
}

function readWidget(path) {
  let file;
  try {
    file = path ? resolve(path) : join(dirname(project.resolve("@siteping/widget")), "index.global.js");
  } catch {
    throw new Error("@siteping/widget is not installed here: run this from the project that has it, or pass --widget.");
  }
  return readFileSync(file, "utf8");
}

/** Sign the submission outside the page, whose scripts could otherwise read the key. */
async function signSubmission(page, endpoint, key) {
  const isEndpoint = (url) => url.origin === endpoint.origin && url.pathname === endpoint.pathname;
  await page.route(isEndpoint, (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    return route.continue({ headers: { ...request.headers(), authorization: `Bearer ${key}` } });
  });
}

/** Runs in the page. An error's `code` would not survive the way back, so it is returned. */
async function annotateInPage({ config, annotation }) {
  const own = config && globalThis.SitePing.initSiteping(config);
  const widget = own ?? globalThis.__siteping;
  if (typeof widget.annotate !== "function") {
    own?.destroy();
    return { error: { message: "this version of @siteping/widget has no annotate(): upgrade it" } };
  }
  try {
    return { feedback: await widget.annotate(annotation) };
  } catch (error) {
    return { error: { message: String(error?.message ?? error), code: error?.code } };
  } finally {
    own?.destroy();
  }
}

async function record(options) {
  const widget = options.endpoint && readWidget(options.widget);
  const browser = await loadPlaywright().chromium.launch({ headless: !options.headed });
  try {
    const context = await browser.newContext({
      viewport: options.viewport,
      // The page's policy need not allow a script it does not ship.
      bypassCSP: Boolean(options.endpoint),
      ...(options["storage-state"] && { storageState: options["storage-state"] }),
    });
    const page = await context.newPage();
    page.setDefaultTimeout(options.timeout);

    const response = await page.goto(options.page);
    if (response && !response.ok()) throw new Error(`${options.page} answered ${response.status()}.`);
    await page
      .waitForFunction((selector) => document.querySelector(selector), options.target)
      .catch((error) => {
        if (error.name !== "TimeoutError") throw error;
        throw new Error(`Nothing matches ${options.target} on ${page.url()}.`);
      });

    let config;
    if (options.endpoint) {
      const endpoint = new URL(options.endpoint, page.url());
      const key = process.env.SITEPING_API_KEY;
      if (key) await signSubmission(page, endpoint, key);
      await page.addScriptTag({ content: widget });
      config = { endpoint: endpoint.href, projectName: options.project, forceShow: true };
    } else {
      await page
        .waitForFunction(() => globalThis.__siteping)
        .catch((error) => {
          if (error.name !== "TimeoutError") throw error;
          throw new Error(
            `${page.url()} exposes no window.__siteping: set automation: true in its widget config, or pass --endpoint.`,
          );
        });
    }

    const { feedback, error } = await page.evaluate(annotateInPage, { config, annotation: options.annotation });
    if (!error) return feedback;
    const unsure = error.code === "NETWORK" || error.code === "TIMEOUT";
    throw new Error(
      unsure ? `${error.message}\nIt may have been recorded all the same: list before retrying.` : error.message,
    );
  } finally {
    await browser.close();
  }
}

/** What identifies the feedback: the rest is what was passed in, or a screenshot too heavy to print. */
function summarize({ id, projectName, url, type, status, message, annotations, screenshotUrl }) {
  const elements = annotations.map(({ cssSelector, textSnippet }) => ({ cssSelector, textSnippet }));
  return { id, projectName, url, type, status, message, elements, hasScreenshot: Boolean(screenshotUrl) };
}

try {
  const options = parseOptions(process.argv.slice(2));
  console.log(options.help ? HELP : JSON.stringify(summarize(await record(options)), null, 2));
} catch (error) {
  const usage = error instanceof UsageError || error.code?.startsWith("ERR_PARSE_ARGS");
  console.error(usage ? `${error.message}\n\n${HELP}` : error.message);
  process.exitCode = 1;
}
