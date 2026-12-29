import {
  normalizeBaseUrl,
  safeDecodeURIComponent,
  warnUnlessHttps
} from "./chunk-GXTZOOYB.js";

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

export {
  createPublicUrlMapping
};
//# sourceMappingURL=chunk-YFTDMWM6.js.map