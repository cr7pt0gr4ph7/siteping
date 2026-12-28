import { Command } from "commander";
import { vi } from "vitest";
import { addGlobalOptions } from "../../src/feedback/options.js";

/** Run a command line; resolves with what it printed and its exit code. */
export async function run(register: (program: Command) => void, ...args: string[]) {
  const program = new Command().exitOverride().configureOutput({ writeErr: (text) => process.stderr.write(text) });
  addGlobalOptions(program);
  register(program);
  const stdout: unknown[] = [];
  const stderr: unknown[] = [];
  const out = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => stdout.push(chunk) > 0);
  const err = vi.spyOn(process.stderr, "write").mockImplementation((chunk) => stderr.push(chunk) > 0);
  try {
    await program.parseAsync(args, { from: "user" });
    return { code: process.exitCode ?? 0, stdout: stdout.join(""), stderr: stderr.join("") };
  } catch (error) {
    // Commander refused the command line.
    return { code: (error as { exitCode: number }).exitCode, stdout: stdout.join(""), stderr: stderr.join("") };
  } finally {
    process.exitCode = undefined;
    out.mockRestore();
    err.mockRestore();
  }
}
