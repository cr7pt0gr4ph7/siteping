"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/backends/filesystem.ts
var filesystem_exports = {};
__export(filesystem_exports, {
  createFilesystemObjectStore: () => createFilesystemObjectStore
});
module.exports = __toCommonJS(filesystem_exports);
var import_promises = require("fs/promises");
var import_node_path = require("path");

// src/constants/filesystem.ts
var CONTENT_TYPE_SIDECAR_SUFFIX = ".content-type";
var UNKNOWN_CONTENT_TYPE = "application/octet-stream";

// src/constants/screenshots.ts
var KEY_RANDOM_BYTES = 16;
var IMAGE_CONTENT_TYPE_SOURCE = "image/[a-z0-9.+-]+";
var IMAGE_CONTENT_TYPE_PATTERN = new RegExp(`^${IMAGE_CONTENT_TYPE_SOURCE}$`, "i");
var IMAGE_DATA_URL_PATTERN = new RegExp(`^data:(${IMAGE_CONTENT_TYPE_SOURCE});base64,([a-z0-9+/=\\s]+)$`, "i");
var CONTENT_TYPE_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico"
};
var KEY_PREFIX_SOURCE = "[a-z0-9_-]{0,64}";
var KEY_RANDOM_SOURCE = `[a-f0-9]{${KEY_RANDOM_BYTES * 2}}`;
var KEY_EXTENSION_SOURCE = "[a-z0-9]{1,10}";
var KEY_PREFIX_PATTERN = new RegExp(`^${KEY_PREFIX_SOURCE}$`);
var KEY_EXTENSION_PATTERN = new RegExp(`^${KEY_EXTENSION_SOURCE}$`);
var GENERATED_KEY_SUFFIX_PATTERN = new RegExp(`^${KEY_RANDOM_SOURCE}\\.${KEY_EXTENSION_SOURCE}$`);
var GENERATED_KEY_PATTERN = new RegExp(`^${KEY_PREFIX_SOURCE}${KEY_RANDOM_SOURCE}\\.${KEY_EXTENSION_SOURCE}$`);

// ../core/src/deep-link.ts
function parseHttpUrl(url, base) {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

// src/core/base-url.ts
function trimTrailingSlashes(value) {
  let end = value.length;
  while (end > 0 && value[end - 1] === "/") end--;
  return value.slice(0, end);
}
function normalizeBaseUrl(value, option) {
  const url = parseHttpUrl(value);
  if (!url) throw new Error(`[siteping] ${option} must be an absolute http(s) URL`);
  if (url.username || url.password) {
    throw new Error(`[siteping] ${option} must not contain credentials (user:password@)`);
  }
  if (value.includes("?") || value.includes("#")) {
    throw new Error(`[siteping] ${option} must not contain a query or a fragment (? or #)`);
  }
  return trimTrailingSlashes(`${url.origin}${url.pathname}`);
}
function isLoopbackHostname(hostname) {
  return hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1" || hostname === "[::1]";
}
function warnUnlessHttps(base, option) {
  if (base.startsWith("https://") || isLoopbackHostname(new URL(base).hostname)) return;
  console.warn(
    `[siteping] ${option} "${base}" is neither https nor on this machine: the widget's panel will not show its screenshots, and a dashboard served over https blocks them as mixed content.`
  );
}

// src/core/safe-decode-uri-component.ts
function safeDecodeURIComponent(encoded) {
  try {
    return decodeURIComponent(encoded);
  } catch (error) {
    if (error instanceof URIError) return null;
    throw error;
  }
}

// src/core/public-url.ts
function createPublicUrlMapping(publicBaseUrl) {
  const base = normalizeBaseUrl(publicBaseUrl, "publicBaseUrl");
  warnUnlessHttps(base, "publicBaseUrl");
  return {
    urlFor: (key) => `${base}/${encodeURIComponent(key)}`,
    keyFromUrl: (url) => {
      if (!url.startsWith(`${base}/`)) return null;
      const key = safeDecodeURIComponent(url.slice(base.length + 1));
      return key !== null && key.length > 0 && !key.includes("/") ? key : null;
    }
  };
}

// src/backends/filesystem.ts
var CONTENT_TYPE_BY_EXTENSION = new Map(
  Object.entries(CONTENT_TYPE_EXTENSIONS).map(([contentType, extension]) => [`.${extension}`, contentType])
);
function isMissingFile(error) {
  return error?.code === "ENOENT";
}
async function readOptionalFile(path) {
  try {
    return await (0, import_promises.readFile)(path);
  } catch (error) {
    if (isMissingFile(error)) return null;
    throw error;
  }
}
function createFilesystemObjectStore({
  directory,
  publicBaseUrl
}) {
  const pathOf = (key) => {
    if (!GENERATED_KEY_PATTERN.test(key)) throw new Error(`[siteping] filesystem store: refusing key "${key}"`);
    return (0, import_node_path.join)(directory, key);
  };
  return {
    name: "filesystem",
    ...createPublicUrlMapping(publicBaseUrl),
    async put({ key, bytes, contentType }) {
      const path = pathOf(key);
      await (0, import_promises.mkdir)(directory, { recursive: true });
      await (0, import_promises.writeFile)(`${path}${CONTENT_TYPE_SIDECAR_SUFFIX}`, contentType, { flag: "wx" });
      await (0, import_promises.writeFile)(path, bytes, { flag: "wx" });
    },
    async remove(key) {
      const path = pathOf(key);
      await (0, import_promises.rm)(path, { force: true });
      await (0, import_promises.rm)(`${path}${CONTENT_TYPE_SIDECAR_SUFFIX}`, { force: true });
    },
    async get(key) {
      const path = pathOf(key);
      const bytes = await readOptionalFile(path);
      if (!bytes) return null;
      const storedContentType = (await readOptionalFile(`${path}${CONTENT_TYPE_SIDECAR_SUFFIX}`))?.toString("utf8");
      const contentType = storedContentType || (CONTENT_TYPE_BY_EXTENSION.get((0, import_node_path.extname)(key)) ?? UNKNOWN_CONTENT_TYPE);
      return { bytes: new Uint8Array(bytes), contentType };
    }
  };
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  createFilesystemObjectStore
});
//# sourceMappingURL=filesystem.cjs.map