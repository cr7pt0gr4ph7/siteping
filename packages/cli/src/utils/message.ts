import { readFileSync } from "node:fs";

/** The value of `--message`, where `-` stands for stdin. */
export const readMessage = (value: string): string => (value === "-" ? readFileSync(0, "utf8") : value);
