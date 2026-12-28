import { parseHttpUrl } from "@siteping/core";
import { type Command, Option } from "commander";
import { readCredentials } from "./credentials.js";
import { FileSource } from "./file-source.js";
import { HttpSource, type HttpSourceOptions } from "./http-source.js";
import { CliError, type FeedbackSource } from "./source.js";

export const FORMATS = ["text", "markdown", "json", "json:pretty", "json:compact"] as const;
export type Format = (typeof FORMATS)[number];
export type JsonFormat = Extract<Format, `json${string}`>;

export const isJson = (format: Format): format is JsonFormat => format.startsWith("json");

/** The options every feedback command takes, from the command line or the environment. */
export interface GlobalOptions {
  store?: "http" | "file";
  storeUrl?: string;
  storeProject?: string;
  storeApiKey?: string;
  storePath?: string;
  format: Format;
}

export function addGlobalOptions(program: Command): void {
  program
    .addOption(
      new Option("--store <name>", "Where the feedback is (default: http, or file with --store-path)")
        .choices(["http", "file"])
        .env("SITEPING_STORE"),
    )
    .addOption(new Option("--store-url <url>", "http: full URL of the endpoint").env("SITEPING_STORE_URL"))
    .addOption(new Option("--store-project <name>", "projectName of the widget").env("SITEPING_STORE_PROJECT"))
    .addOption(
      new Option("--store-api-key <key>", "http: API key; prefer the variable, others can see a command line").env(
        "SITEPING_STORE_API_KEY",
      ),
    )
    .addOption(new Option("--store-path <file>", "file: JSON file the panel exported").env("SITEPING_STORE_PATH"))
    .addOption(
      new Option("--format <format>", "Output format; json is json:compact, on a single line")
        .choices(FORMATS)
        .default("text"),
    );
}

/** Refuse what `fetch` would misread, and give one spelling to each URL. */
export function endpointUrl(value: string): string {
  const url = parseHttpUrl(value);
  if (!url) throw new CliError(`${value} is not an http(s) URL`);
  return url.href;
}

export function storeName({ store, storeUrl, storePath }: Omit<GlobalOptions, "format">): "http" | "file" {
  if (store) return store;
  if (storeUrl && storePath) throw new CliError("Both a store URL and a store path are set: pass --store http or file");
  return storePath ? "file" : "http";
}

/**
 * The http store's options. The saved project and key belong to the saved URL:
 * they are never used for another one, which would hand the key to its server.
 */
export function httpOptions(options: Omit<GlobalOptions, "format">): Partial<HttpSourceOptions> {
  const given = options.storeUrl ? endpointUrl(options.storeUrl) : undefined;
  const complete = given && options.storeProject && options.storeApiKey;
  const saved = complete ? null : readCredentials();
  const login = saved && (!given || given === saved.url) ? saved : null;
  return {
    url: given ?? login?.url,
    project: options.storeProject || login?.project,
    apiKey: options.storeApiKey || login?.apiKey,
  } as Partial<HttpSourceOptions>;
}

/** The same, once the endpoint and the project are known. */
export function requireHttpOptions(options: Omit<GlobalOptions, "format">): HttpSourceOptions {
  const { url, project, apiKey } = httpOptions(options);
  if (!url) throw new CliError("Not logged in: run `siteping login`, or pass --store-url and --store-project");
  if (!project) throw new CliError(`Pass the project of ${url} with --store-project, or set SITEPING_STORE_PROJECT`);
  return { url, project, apiKey };
}

export function openSource(options: Omit<GlobalOptions, "format">): FeedbackSource {
  if (storeName(options) === "file") {
    if (!options.storePath) throw new CliError("Pass the JSON file with --store-path, or set SITEPING_STORE_PATH");
    return new FileSource({ path: options.storePath, project: options.storeProject });
  }
  return new HttpSource(requireHttpOptions(options));
}
