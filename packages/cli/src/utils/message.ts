import { readFileSync } from "node:fs";
import * as z from "zod";
import { CliError } from "../feedback/source.js";

/** The value of `--message`, where `-` stands for stdin. */
export const readMessage = (value: string): string => (value === "-" ? readFileSync(0, "utf8") : value);

/** The JSON of a `--from <file>` option, or of stdin for "-". */
export function readJson<T>(path: string, schema: z.ZodType<T>): T {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path === "-" ? 0 : path, "utf8"));
  } catch (error) {
    throw new CliError(`Could not read ${path}: ${(error as Error).message}`);
  }
  const { data, error } = schema.safeParse(json);
  if (error) throw new CliError(`${path}: ${z.prettifyError(error)}`);
  return data;
}
