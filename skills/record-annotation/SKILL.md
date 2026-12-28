---
name: record-annotation
description: Record a Siteping annotation (a comment pinned to an element of a web page) from a browser Claude is driving, or with the Siteping CLI and Playwright. Use when asked to annotate a page, leave or pin feedback on an element, or file UI review findings as Siteping feedback.
---

# Record a Siteping annotation

An annotation is a feedback (message and type) pinned to one element of a page. It goes where the project's reviewers and team see it, exactly like one a person sends. To reply to an existing feedback, use the `retrieve-annotations` skill instead.

## Before recording

- **Recording writes to the project's real feedback store**, and may trigger webhooks or open tracker issues. On a local or staging site, go ahead with what was asked. On a live site, or when the user didn't ask for the feedback to be filed, say what you would record and where, and get their confirmation first.
- **Author**: use the identity the page's widget is configured with. Otherwise ask the user which name and email to sign with. Never invent a person, nor sign as someone else.
- One problem per annotation. Say what is wrong and what you expected, in the project's language.
- Make it cheap to act on, as the reader may be an agent that starts from the code. Target the smallest element that shows the problem, preferably by its id or `data-feedback-anchor`. If the cause is elsewhere, name it in the message. If you know the source, end the message with a line such as `Source: src/components/checkout.tsx:42`, from the repository's root, unless clients read the feedback. Leave out what is recorded anyway: the page, the viewport, the element.
- `type`: `bug` (broken), `change` (works, should differ), `question`, or `other`.
- When filing several findings, read what is open first, so you don't repeat it: `npx -y @siteping/cli@latest report --status open`, with the `--store-url` and `--store-project` described below.

## Choose the way

1. **You are driving a browser** and can run scripts in the page: use the page API.
2. Otherwise, **the project has Playwright**: use the CLI.

## Page API

The widget exposes `window.__siteping` when its config has `automation: true`:

```js
const feedback = await window.__siteping.annotate({
  target: "#checkout button[type=submit]", // CSS selector matching exactly one element, or an Element
  message: "The button stays disabled after the form is filled in.",
  type: "bug",
});
({ id: feedback.id, url: feedback.url, element: feedback.annotations[0].cssSelector });
```

Return a few fields, as above: a whole feedback can hold a large screenshot. Optional:

- `region: { xPct, yPct, wPct, hPct }`: the part of the element to outline, as fractions of its box from 0 to 1. Default: the whole element.
- `identity: { name, email }`: default is the widget's own, then the one saved in this browser.
- `screenshot: true`: attach a capture. Default is the widget's `enableScreenshot`.

`window.__siteping` missing means one of:

- `automation` is off. In a project you are working on, add `automation: true` to the `initSiteping` / `useSiteping` config, for development and staging only: any script on the page can then submit feedback as the visitor.
- the widget is hidden. It does not show in a production build without `forceShow: true`.
- `@siteping/widget` is too old. Upgrade it.

Otherwise use the CLI with `--inject`, which needs none of these.

## CLI

Run it from the package that depends on `@siteping/widget` (in a monorepo, usually the app's folder), so it finds the widget and the project's Playwright. Through the page's own widget (`automation: true`):

```bash
npx -y @siteping/cli@latest annotate --page http://localhost:3000/checkout \
  --target 'button[type=submit]' --type bug --message 'The button stays disabled.'
```

On a page without the widget, or without `automation`, `--inject` loads a copy for this one submission:

```bash
npx -y @siteping/cli@latest annotate --page http://localhost:3000/checkout --inject \
  --store-url http://localhost:3000/api/siteping --store-project my-project \
  --author 'Alice' --email alice@example.com \
  --target 'button[type=submit]' --type bug --message 'The button stays disabled.'
```

Take both store options from the site's own widget config (`endpoint`, made absolute, and `projectName`), or the feedback lands where nobody looks. If that config sets `getPageScope`, go through the page's own widget instead: the copy records the plain path as the page.

**Several findings** go in one call, which visits each page once. Write them to a temporary JSON file, and pass it with `--from` instead of `--target` and `--message`:

```json
[
  { "page": "/checkout", "target": "#pay", "type": "bug", "message": "The button stays disabled." },
  { "page": "/checkout", "target": "nav", "viewport": "390x844", "message": "The menu covers the logo." }
]
```

```bash
npx -y @siteping/cli@latest annotate --page http://localhost:3000 --from findings.json
```

`page` is relative to `--page` and defaults to it, `type` and `viewport` default to the options, `--inject` and its author apply to all, and a finding that fails doesn't stop the others: record only those again. Keep findings on the same page and viewport next to each other.

`--message -` reads a long message from stdin. `--help` lists the rest: region, screenshot, viewport, login state.

If the server refuses the submission with a 401, it needs its API key: ask the user to run `npx @siteping/cli login` in their own terminal, or to set `SITEPING_STORE_API_KEY`. Never ask for the key in the conversation, print it, or put it in a page script or on the command line.

## Errors

A rejected call recorded nothing, except possibly after a network error or a timeout while sending: list before retrying, or you may file a duplicate. Fix the cause of the others instead of retrying:

- "matches N elements": make the selector more specific. Don't settle for the first match.
- "not rendered": the element is hidden. Open the menu, tab or dialog that holds it first (with the page API; the CLI can't interact with the page).

## Afterwards

To check later what was done about your findings, see "Between a reviewer and an implementer" in the `retrieve-annotations` skill.

Report the id, the page and the element. If the text or anchor shown is not the element you meant, say so. Keep the ids: anyone can sign with the name you used, so they alone tell your findings from others. The CLI can't delete a feedback, so don't record test feedback to try things out.
