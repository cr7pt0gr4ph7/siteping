[![npm version](https://img.shields.io/npm/v/@siteping/cli)](https://www.npmjs.com/package/@siteping/cli)
[![Docs](https://img.shields.io/badge/docs-siteping.dev-0066ff)](https://siteping.dev/docs/cli)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/)

# @siteping/cli

Set up [SitePing](https://github.com/siteping/siteping), then read and handle its feedback from the command line or through an MCP server. Zero runtime dependencies, Node ≥ 22.

**[Documentation](https://siteping.dev/docs/cli)**

## Usage

```bash
npx @siteping/cli init
```

> Always `npx @siteping/cli …`: there is no `siteping` package on npm, so `npx siteping` only works once `@siteping/cli` is installed locally.

## Commands

| Command | What it does |
|---------|--------------|
| `init` | Interactive setup: adds the Prisma models and generates the Next.js App Router API route |
| `sync [--schema <path>]` | Non-interactive, CI-friendly schema merge: creates/updates the SitePing models, never touches your own fields |
| `status [--schema <path>]` | Health report: schema, API route, package, and widget integration (exits 1 when something's missing) |
| `doctor --url <url> --endpoint <path> [--api-key <key>]` | One HTTP request against your running server to confirm a SitePing handler answers |
| `login`, `logout` | Save or delete the endpoint, project and API key the commands below use |
| `list`, `urls` | List feedback, or the pages that have some, filtered by status, URL and message |
| `show <id>`, `thread <id>` | Show a feedback, or its comments alone |
| `resolve <id>`, `reopen <id>`, `comment <id>` | Change its status, or reply as the team |
| `mcp [--read-only]` | MCP server on stdio, for an assistant to do the same |

The feedback commands, `login` to `mcp`, are experimental: they may change in a minor release. They print `--format text`, `markdown` or `json`, and also work on a JSON file the widget's panel exported (`--store-path feedback.json`).

Commit before `sync`: it re-prints the whole schema file, so formatting normalizes across your own models too.

## Documentation

Flags, exit codes, non-TTY behavior, and what each command writes: **[siteping.dev/docs/cli](https://siteping.dev/docs/cli)**.

## License

[MIT](https://github.com/siteping/siteping/blob/main/LICENSE)
