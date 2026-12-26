[![npm version](https://img.shields.io/npm/v/@siteping/screenshot-tabcapture)](https://www.npmjs.com/package/@siteping/screenshot-tabcapture)
[![Docs](https://img.shields.io/badge/docs-siteping.dev-0066ff)](https://siteping.dev/docs/widget/screenshots)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/)

# @siteping/screenshot-tabcapture

The `"tabcapture"` screenshot engine of the [SitePing](https://github.com/siteping/siteping) widget: the visitor shares the tab in the browser's own prompt, and the feedback carries the area around the annotation exactly as they see it. Desktop browsers, on HTTPS or `localhost`.

**[Documentation](https://siteping.dev/docs/widget/screenshots)**

## Usage

`@siteping/widget` installs this package and loads it when `screenshotEngine` names `"tabcapture"`: there is nothing to install or import. To pass the engine yourself:

```bash
npm install @siteping/screenshot-tabcapture
```

```ts
import { createTabCaptureEngine } from "@siteping/screenshot-tabcapture";
import { initSiteping } from "@siteping/widget";

initSiteping({
  endpoint: "/api/siteping",
  projectName: "my-app",
  enableScreenshot: true,
  screenshotEngine: [createTabCaptureEngine(), { engine: "html2canvas" }],
});
```

The widget and the elements masked with `data-siteping-ignore="true"` are hidden while the picture is taken. When a tab can't be captured, or the visitor refuses or shares a window or a screen, the next engine is tried.


## License

[MIT](https://github.com/siteping/siteping/blob/main/LICENSE). The capture is adapted from [FixThisPlz](https://github.com/fixthisplz/fixthisplz) (MIT); its notice ships in the built files.
