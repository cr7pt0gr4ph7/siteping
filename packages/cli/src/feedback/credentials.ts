import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { hasOwn } from "@siteping/core";
import { writeFileAtomic } from "../utils/write-file.js";
import type { HttpSourceOptions } from "./http-source.js";
import { CliError } from "./source.js";

/** `siteping/credentials.json` in the user's configuration directory. */
export function credentialsPath(): string {
  const base =
    process.env.XDG_CONFIG_HOME || (process.platform === "win32" && process.env.APPDATA) || join(homedir(), ".config");
  return join(base, "siteping", "credentials.json");
}

/** What `siteping login` saved, or `null` when logged out. */
export function readCredentials(): HttpSourceOptions | null {
  const path = credentialsPath();
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new CliError(`Could not read ${path}: ${(error as Error).message}`);
  }
  try {
    const data: unknown = JSON.parse(raw);
    if (hasOwn(data, "url") && typeof data.url === "string" && hasOwn(data, "project")) {
      return data as unknown as HttpSourceOptions;
    }
  } catch {
    // Reported below; a parse error would quote the file, key included.
  }
  throw new CliError(`${path} is damaged: run \`siteping login\` again`);
}

/** Save the login, readable by this user only. */
export function saveCredentials(credentials: HttpSourceOptions): string {
  const path = credentialsPath();
  try {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    writeFileAtomic(path, `${JSON.stringify(credentials, null, 2)}\n`, 0o600);
  } catch (error) {
    throw new CliError(`Could not write ${path}: ${(error as Error).message}`);
  }
  return path;
}

/** Whether there was a login to delete. */
export function deleteCredentials(): boolean {
  const path = credentialsPath();
  try {
    rmSync(path);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw new CliError(`Could not delete ${path}: ${(error as Error).message}`);
  }
}
