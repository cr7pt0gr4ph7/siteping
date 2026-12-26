[![npm version](https://img.shields.io/npm/v/@siteping/screenshot-html2canvas)](https://www.npmjs.com/package/@siteping/screenshot-html2canvas)
[![Docs](https://img.shields.io/badge/docs-siteping.dev-0066ff)](https://siteping.dev/docs/widget/screenshots)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue)](https://www.typescriptlang.org/)

# @siteping/screenshot-html2canvas

The `"html2canvas"` screenshot engine of the [SitePing](https://github.com/siteping/siteping) widget: rebuilds the area around the annotation from the DOM with [html2canvas-pro](https://github.com/yorickshan/html2canvas-pro). No prompt, in every browser.

**[Documentation](https://siteping.dev/docs/widget/screenshots)**

## Usage

`@siteping/widget` installs this package and loads it on the first screenshot, as its default engine: there is nothing to install or import. To set its options:

```ts
import { initSiteping } from "@siteping/widget";

initSiteping({
  endpoint: "/api/siteping",
  projectName: "my-app",
  enableScreenshot: true,
  screenshotEngine: { engine: "html2canvas", options: { quality: 0.7, maxWidth: 1600 } },
});
```

| Option | Default | |
|---|---|---|
| `quality` | `0.85` | JPEG quality, from 0 to 1 |
| `maxWidth` | `1200` | A wider image is scaled down to this many pixels |

To call it from an engine of your own, install this package: `createHtml2CanvasEngine(options)` takes the same options and returns an object with `onScreenshot`.

Elements masked with `data-siteping-ignore="true"` are left out of the image.


## License

[MIT](https://github.com/siteping/siteping/blob/main/LICENSE)
