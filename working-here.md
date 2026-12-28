# Working in this repository

_2026-12-28, cloud container._

## Checks

- `bun run verify` is the full gate. In parts: `check`, `lint`, `knip`, `check:consistency`, `api:check` and `pkg-checks`, then `bunx vitest run`.
- Run the Drizzle suites on their own: `bunx vitest run --exclude '**/adapter-drizzle/**'` next to `check`, then `bunx vitest run packages/adapter-drizzle`. Two of its suites once failed with four check jobs running beside them, and passed alone. Load is the likely cause, not a confirmed one.
- `e2e/*.test.mjs` are Vitest files, not `node --test`.
- Some tests run the built CLI (`packages/cli/dist`): rebuild it after changing `packages/cli/src`.
- After editing a `package.json`, install with the bun version the repository pins. Another one rewrites the lockfile.

## Browser tests

A container may have a Chromium that doesn't match the pinned Playwright ("Executable doesn't exist at …chromium_headless_shell…"). Don't download one. Write a temporary config next to `playwright.config.ts`, and delete it afterwards:

```ts
import base from "./playwright.config";
export default {
  ...base,
  projects: base.projects
    ?.filter((p) => p.name === "chromium")
    .map((p) => ({ ...p, use: { ...p.use, launchOptions: { executablePath: "/opt/pw-browsers/chromium" } } })),
};
```

`bunx playwright test -c pw.tmp.config.ts e2e/skills.spec.ts --trace off`

## The demo

- From `apps/demo`: `npx fumadocs-mdx`, then `node_modules/.bin/next dev --turbopack -p 3000`. When Next.js has a security advisory, the first start by an agent prints it and exits; the second one stays up. Check that the port answers before you go on.
- The feedback is in memory (`globalThis`), and is lost on restart, back to the seeded one. There is no API key: anyone can write, and replies are recorded as the client's.
- It holds several projects: `/demo` is `demo`, the landing page is `landing`, both on `/api/siteping`. The docs widget keeps its own in localStorage.
- `next build` and `next dev` share `.next`: stop the dev server before a build.
