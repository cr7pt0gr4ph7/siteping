// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addLoginCommands } from "../../src/commands/login.js";
import { saveCredentials } from "../../src/feedback/credentials.js";
import { openSource } from "../../src/feedback/options.js";
import { collect } from "../../src/feedback/source.js";
import { p } from "../../src/prompts.js";
import { API_KEY, serve, URL_ } from "../feedback/fixtures.js";
import { run } from "../feedback/run.js";

const siteping = (...args: string[]) => run(addLoginCommands, ...args);
const AT = ["--store-url", URL_, "--store-project", "demo"];

let dir: string;
let path: string;
const isTTY = process.stdin.isTTY;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "siteping-login-"));
  path = join(dir, "siteping", "credentials.json");
  vi.stubEnv("XDG_CONFIG_HOME", dir);
  process.stdin.isTTY = false;
});
afterEach(() => {
  rmSync(dir, { recursive: true });
  process.stdin.isTTY = isTTY;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("siteping login", () => {
  it("saves a login that works, for this user only", async () => {
    serve();
    vi.stubEnv("SITEPING_STORE_API_KEY", API_KEY);
    const { code, stdout } = await siteping("login", ...AT);
    expect(code).toBe(0);
    expect(stdout).toContain("0 feedback(s) in demo");
    expect(stdout).not.toContain(API_KEY);
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({ url: URL_, project: "demo", apiKey: API_KEY });
    if (process.platform !== "win32") expect(statSync(path).mode & 0o777).toBe(0o600);
  });

  it("asks for what is missing", async () => {
    serve();
    process.stdin.isTTY = true;
    vi.spyOn(p, "text").mockResolvedValueOnce(URL_).mockResolvedValueOnce("demo");
    vi.spyOn(p, "password").mockResolvedValue(API_KEY);
    expect(await siteping("login")).toMatchObject({ code: 0 });
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({ url: URL_, project: "demo", apiKey: API_KEY });
  });

  it("saves nothing when cancelled, refused, or without a terminal", async () => {
    serve();
    expect(await siteping("login", ...AT, "--store-api-key", "wrong")).toMatchObject({
      code: 1,
      stderr: expect.stringContaining("refused the API key"),
    });
    expect(await siteping("login")).toMatchObject({ code: 1, stderr: expect.stringContaining("--store-url") });
    process.stdin.isTTY = true;
    vi.spyOn(p, "text").mockResolvedValue(Symbol("cancel") as never);
    expect(await siteping("login")).toMatchObject({ code: 0 });
    expect(existsSync(path)).toBe(false);
  });

  it("warns about a wrong key that a public GET lets through", async () => {
    serve({ publicEndpoints: ["GET", "POST"] });
    expect((await siteping("login", ...AT, "--store-api-key", "wrong")).stdout).toContain("check the API key");
    expect((await siteping("login", ...AT, "--store-api-key", API_KEY)).stdout).not.toContain("check the API key");
  });

  it("replaces a damaged login, whose content no error shows", async () => {
    serve();
    saveCredentials({ url: URL_, project: "demo" });
    writeFileSync(path, '{"apiKey":"secret"');
    expect(() => openSource({})).toThrow(/damaged: run `siteping login` again$/);
    expect(await siteping("login", ...AT, "--store-api-key", API_KEY)).toMatchObject({ code: 0 });
    expect(await collect(openSource({}))).toEqual([]);
  });
});

describe("siteping logout", () => {
  it("deletes the login", async () => {
    saveCredentials({ url: URL_, project: "demo" });
    expect((await siteping("logout")).stdout).toContain("Logged out");
    expect(existsSync(path)).toBe(false);
    expect(await siteping("logout")).toMatchObject({ code: 0, stdout: expect.stringContaining("Not logged in") });
  });
});

describe("openSource", () => {
  const authorization = async (options: Parameters<typeof openSource>[0]) => {
    const { fetchMock } = serve({ publicEndpoints: ["GET"] });
    await collect(openSource(options));
    return new Headers(fetchMock.mock.calls[0]?.[1].headers).get("Authorization");
  };

  it("uses the saved key for the saved URL only", async () => {
    saveCredentials({ url: URL_, project: "demo", apiKey: API_KEY });
    expect(await authorization({})).toBe(`Bearer ${API_KEY}`);
    expect(await authorization({ storeUrl: URL_, storeProject: "other" })).toBe(`Bearer ${API_KEY}`);
    const elsewhere = "https://evil.example/api/siteping";
    expect(await authorization({ storeUrl: elsewhere, storeProject: "demo" })).toBeNull();
    expect(() => openSource({ storeUrl: elsewhere })).toThrow("--store-project");
  });

  it("says what is missing", () => {
    expect(() => openSource({})).toThrow("Not logged in");
    expect(() => openSource({ store: "file" })).toThrow("--store-path");
    expect(() => openSource({ storeUrl: "example.com", storeProject: "demo" })).toThrow("not an http(s) URL");
    expect(() => openSource({ storeUrl: URL_, storePath: "x.json" })).toThrow("--store http or file");
    expect(openSource({ storePath: "x.json" }).label).toBe("x.json");
  });
});
