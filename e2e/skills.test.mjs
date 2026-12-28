// The agent skills (skills/): their metadata, and that the commands and the MCP
// tools they name exist. Recording, which needs a browser: skills.spec.ts.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = fileURLToPath(new URL("..", import.meta.url));
const skills = readdirSync(join(root, "skills")).map((name) => {
  return { name, text: readFileSync(join(root, "skills", name, "SKILL.md"), "utf8") };
});
const cli = (...args) =>
  execFileSync(process.execPath, [join(root, "packages/cli/dist/index.js"), ...args], { encoding: "utf8" });

describe.each(skills)("$name", ({ name, text }) => {
  it("is named after its folder, and says when to use it", () => {
    const [, frontmatter = ""] = text.split(/^---$/m);
    expect(frontmatter).toContain(`\nname: ${name}\n`);
    const description = /^description: (.+)$/m.exec(frontmatter)?.[1] ?? "";
    expect(description).toContain("Use when");
    expect(description.length).toBeLessThanOrEqual(1024);
  });

  it("names only commands and options the CLI has", () => {
    const calls = [...text.replaceAll("\\\n", " ").matchAll(/@siteping\/cli(?:@latest)? ([a-z]+)([^`\n]*)/g)];
    expect(calls.length).toBeGreaterThan(0);
    for (const [, command, rest] of calls) {
      const help = cli(command, "--help");
      expect(help).toContain(`Usage: siteping ${command}`);
      for (const [option] of rest.matchAll(/--[a-z-]+/g)) expect(help).toContain(`${option} `);
    }
    for (const [, status] of text.matchAll(/--status ([a-z_]+)/g)) expect(["open", "closed", "all"]).toContain(status);
  });

  it("names only tools the MCP server has", () => {
    const server = readFileSync(join(root, "packages/cli/src/feedback/mcp-server.ts"), "utf8");
    for (const [, tool] of text.matchAll(/`([a-z]+_(?:on_)?(?:feedback|urls|thread|screenshot|report))`/g)) {
      expect(server).toContain(`"${tool}"`);
    }
  });
});
