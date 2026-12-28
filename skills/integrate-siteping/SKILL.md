---
name: integrate-siteping
description: Add the Siteping feedback widget to an existing repository, with its API endpoint, storage and, if wanted, the triage inbox. Use when asked to install, set up, add or integrate Siteping, or to let clients or reviewers annotate a website.
---

# Integrate Siteping into a repository

Siteping is a feedback widget: reviewers outline part of a page and comment on it. A full setup has a **widget** in the pages, an **endpoint** (`/api/siteping`) and a **store** behind it.

The documentation at <https://siteping.dev/docs> is written from the source code. Follow the page for the user's stack instead of recalling the API, and check option names against the installed package's types. Its pages are long as HTML: read their Markdown source instead, at `https://raw.githubusercontent.com/siteping/siteping/main/apps/demo/content/docs/<page>.mdx` (`server.mdx` for `/docs/server`, or `<page>/index.mdx`).

## 1. Look at the repository

- Framework and router, package manager (lockfile), TypeScript or not, monorepo layout.
- Database access: Prisma (`schema.prisma`), Drizzle (`drizzle.config.*`), other, none.
- Where client-only code goes: root layout, app entry.
- An existing setup: search for `siteping`. If there is one, repair or extend it.
- Authentication, if the app has any.

## 2. Settle what the code can't tell you

Ask only about what is still open, in one go, with a recommendation:

- **Where feedback is stored**, if the project has no database, or several. The options are below.
- **Who sees the widget**: development only (the default), staging, or a live site. Everywhere but development needs `forceShow`.
- **What reviewers may read** on a deployed site: with an API key, visitors can submit but see no pins or threads. Making `GET` public shows them, to anyone who knows the URL and the project name (emails stay hidden).
- **The inbox**: wanted or not, and on which protected page.

Take `projectName` from the repository's name unless told otherwise.

## 3. Choose the setup

| Project | Packages | Guide |
|---|---|---|
| Next.js with Prisma | `@siteping/widget`, `@siteping/adapter-prisma` | [Quickstart](https://siteping.dev/docs/quickstart) |
| Prisma elsewhere | the same | [Prisma adapter](https://siteping.dev/docs/adapters/prisma), [Server](https://siteping.dev/docs/server) |
| Drizzle, PostgreSQL or Turso/libSQL | `@siteping/widget`, `@siteping/adapter-drizzle`, `@siteping/server` | [Drizzle adapter](https://siteping.dev/docs/adapters/drizzle) |
| SvelteKit, Nuxt, Astro, Vite | the above, by database | [Frameworks](https://siteping.dev/docs/frameworks) |
| Express, Hono or another Node server | the widget, `@siteping/server` and an adapter by database | [Server](https://siteping.dev/docs/server). Without a bundler, serve the widget's `dist/index.global.js` and use it as a [script tag](https://siteping.dev/docs/widget/script-tag) |
| No bundler: WordPress, Webflow, plain HTML | script tag, and an endpoint elsewhere | [Script tag](https://siteping.dev/docs/widget/script-tag) |
| Prototype without a backend | `@siteping/widget`, `@siteping/adapter-localstorage` | [localStorage](https://siteping.dev/docs/adapters/localstorage). Feedback stays in each visitor's browser: say so |
| Another database | `@siteping/adapter-kit` | [Writing an adapter](https://siteping.dev/docs/adapters/writing-an-adapter) |

`@siteping/adapter-memory` (with `@siteping/server`) loses everything on restart: tests and demos only.

## 4. Build it

Follow the repository's conventions for files, imports and styles.

**Store and endpoint**

- The CLI is `npx @siteping/cli`. There is no `siteping` package on npm: don't run `npx siteping`.
- Prisma: `npx @siteping/cli sync` adds the models. It reprints the whole schema file, so check that its git diff is clean first. `init` also writes the Next.js route, but is interactive: write the route yourself from the guide.
- Create the migration the way the project already does (`prisma migrate dev`, `db push`, `drizzle-kit`), then generate the client. **Ask before touching a database that isn't local.**
- Read the key from `SITEPING_API_KEY`. In production the handler refuses to start without `apiKey` or `access`. Don't silence that with `requireAuthForDestructive: false`: anyone could then delete feedback. If a build imports the route without the variable, create the handler on the first request.
- Without a key, a development server lets anyone read and submit, and refuses to change a status or delete. Set a local key if someone is to resolve feedback there.
- Add `SITEPING_API_KEY` to the file that documents the project's variables, if it has one, without a value.
- If the app has user accounts, an [`access` policy](https://siteping.dev/docs/server#custom-access) fits better than a key.

**Widget**

- React: call `useSiteping({ endpoint, projectName })` from `@siteping/widget/react` once, in a client component mounted in the root layout. Elsewhere: `initSiteping` in client-only code, and `destroy()` on teardown.
- **Never put the API key in the widget's config**: every visitor could read it and delete feedback.
- `forceShow` should follow an explicit flag or hostname, not a bare `true` that reaches the live site by accident.
- Offer `automation: true`, limited to development and staging, if an assistant or a script should record feedback in the page. While it is on, any script on the page can submit feedback.
- A strict Content Security Policy needs [these directives](https://siteping.dev/docs/widget/script-tag#content-security-policy). An endpoint on another origin needs `allowedOrigins`.

**Inbox**, if wanted: `<SitepingInbox />` from `@siteping/dashboard`, on a page behind the app's own login. See [Dashboard](https://siteping.dev/docs/dashboard) for how it authenticates.

**Assistants**, if the user wants theirs to work with the feedback: `siteping mcp` is an MCP server. For Claude Code, in `.mcp.json`:

```json
{
  "mcpServers": {
    "siteping": {
      "command": "npx",
      "args": ["-y", "@siteping/cli", "mcp", "--store-url", "https://example.com/api/siteping", "--store-project", "my-project"]
    }
  }
}
```

The key doesn't go in this file: each person runs `npx @siteping/cli login` once, or sets `SITEPING_STORE_API_KEY`. Add `--read-only` when anyone can leave feedback on the site.

## 5. Check that it works

Run the project's type check, linter, tests and build. Then, with the dev server running:

1. `npx @siteping/cli doctor --url http://localhost:3000 --endpoint /api/siteping` answers. Pass both options, or it prompts, and `--api-key "$SITEPING_API_KEY"` if reading needs the key.
2. A test feedback records, on the local database only. With `automation` on, `npx @siteping/cli annotate --page … --target … --message …` is the quickest, if Playwright is installed. Otherwise, use the widget in a browser.
3. `npx @siteping/cli list --store-url http://localhost:3000/api/siteping --store-project <projectName>` shows the test feedback. If reading needs the key, pass it in `SITEPING_STORE_API_KEY`.
4. In a browser you can drive, the button shows, and the pin is there after a reload if `GET` is public. The widget lives in a closed Shadow DOM, which selectors don't reach: take a screenshot.
5. Delete the test feedback from the local database, or restart the server if it is in memory. The CLI can't, and the panel needs the key.

If you couldn't run a step, say which.

## 6. Report

Say what you added and where, and what is left to the user: setting `SITEPING_API_KEY` in each environment, running the migration there, and any choice you made for them, such as who sees the widget and who can read feedback.
