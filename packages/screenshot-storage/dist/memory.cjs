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

// src/backends/memory.ts
var memory_exports = {};
__export(memory_exports, {
  createMemoryObjectStore: () => createMemoryObjectStore
});
module.exports = __toCommonJS(memory_exports);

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

// src/backends/memory.ts
function createMemoryObjectStore({ publicBaseUrl }) {
  const objects = /* @__PURE__ */ new Map();
  return {
    name: "memory",
    ...createPublicUrlMapping(publicBaseUrl),
    async put({ key, bytes, contentType }) {
      objects.set(key, { bytes: bytes.slice(), contentType });
    },
    async remove(key) {
      objects.delete(key);
    },
    async get(key) {
      return objects.get(key) ?? null;
    },
    keys: () => [...objects.keys()]
  };
}
//# sourceMappingURL=memory.cjs.map