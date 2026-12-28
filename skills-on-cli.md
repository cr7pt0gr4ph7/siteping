# Skills on the CLI and MCP server

_2026-12-28. The work is in the pull request of `claude/agent-skills`._

The four skills used to bring their own Node scripts (`annotate.mjs`, `feedback.mjs`, `report.mjs`). They are now instructions only, on top of `@siteping/cli` and its MCP server.

## What decides whether a change is worth it

1. How cheaply an agent gets from a report to the right code.
2. How few calls a review agent and an implementation agent need to work together.

Measure both with [the loop](reviewer-implementer-loop.md), rather than guess.

## Decisions, and why

| Decision | Why |
|---|---|
| Skills have no scripts | Two implementations of the same reading and recording drifted apart, with different names for the API key |
| Always pass `--store-url` and `--store-project` | The saved login may be another project's |
| MCP first only if its instructions name the right project | One server serves one project |
| The plugin doesn't bundle an MCP server | It would start in every session, and fail without a login. The `integrate-siteping` skill offers a project `.mcp.json` instead |
| `npx -y @siteping/cli@latest` | Plain `npx` runs a project's own, older CLI, which has no feedback commands |
| `annotate` uses the project's Playwright | A dependency on Playwright would weigh on everyone who runs `init` |
| Status changes come before their reply | Trying again repeats a status harmlessly, but not a reply |
| `feedback_report`, not `report_feedback` | A test agent took the old name for a tool that files feedback |

`e2e/skills.test.mjs` checks that each command, option, status and MCP tool named in a skill exists. It doesn't check that the advice is good: only the loop does.

## Known limits

- The feedback commands need a release of `@siteping/cli` that has them. Until then the skills only work with a local build.
- One saved login per user: agencies with many clients pass the options each time.
- No `delete` and no `wont_fix` in the CLI. The inbox and the widget's panel have them.
- Without an API key, a reply counts as the client's, so "awaiting a reply" stays on after the implementer has answered.
