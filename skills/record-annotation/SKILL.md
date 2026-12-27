---
name: record-annotation
description: Record a Siteping annotation (a comment pinned to an element of a web page) from a browser Claude is driving, or with a Playwright script. Use when asked to annotate a page, leave or pin feedback on an element, or file UI review findings as Siteping feedback.
---

# Record a Siteping annotation

An annotation is a feedback (message and type) pinned to one element of a page. It goes where the project's reviewers and team see it, exactly like one a person sends.

## Before recording

- **Recording writes to the project's real feedback store**, and may trigger webhooks or open tracker issues. On a local or staging site, go ahead with what was asked. On a live site, or when the user didn't ask for the feedback to be filed, say what you would record and where, and get their confirmation first.
- **Author**: use the identity the page's widget is configured with. Otherwise ask the user which name and email to sign with. Never invent a person, nor sign as someone else.
- One problem per annotation. Say what is wrong and what you expected, in the project's language.
- `type`: `bug` (broken), `change` (works, should differ), `question`, or `other`.

## Choose the way

1. **You are driving a browser** and can run scripts in the page: use the page API.
2. Otherwise, **the project has Playwright**: use the script.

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

Otherwise use the script with `--endpoint`, which needs none of these.

## Playwright script

Run it from the project's directory, so it finds the project's Playwright and `@siteping/widget`. The script is `scripts/annotate.mjs` in this skill's directory.

Through the page's own widget (`automation: true`):

```bash
node <skill>/scripts/annotate.mjs --page http://localhost:3000/checkout \
  --target 'button[type=submit]' --type bug --message 'The button stays disabled.'
```

On a page without the widget, or without `automation`, load a copy for this one submission:

```bash
node <skill>/scripts/annotate.mjs --page http://localhost:3000/checkout \
  --endpoint /api/siteping --project my-project --author 'Alice' --email alice@example.com \
  --target 'button[type=submit]' --type bug --message 'The button stays disabled.'
```

Take two things from the site's own widget config, or the feedback lands where nobody looks: `--project` must be its `projectName`, and if it sets `getPageScope`, go through the page's own widget instead, because the copy records the plain path as the page.

`--message -` reads a long message from stdin. `--help` lists the rest: region, screenshot, viewport, login state.

If the server answers 401, it doesn't accept public submissions: `SITEPING_API_KEY` must be set in the environment. Never print the key, nor put it in a page script or on the command line.

## Errors

A rejected call recorded nothing, except possibly after a `NETWORK` or `TIMEOUT` error: check with the `retrieve-annotations` skill before retrying, or you may file a duplicate. Fix a `VALIDATION` error's cause instead of retrying:

- "matches N elements": make the selector more specific. Don't settle for the first match.
- "not rendered": the element is hidden. Open the menu, tab or dialog that holds it first (with the page API; the script can't interact with the page).

## Afterwards

Report the id, the page and the element. If `cssSelector` is not the element you meant, say so. Only the project's team can delete a feedback, so don't record test feedback to try things out.
