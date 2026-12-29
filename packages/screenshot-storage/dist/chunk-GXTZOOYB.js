// ../core/src/deep-link.ts
function parseHttpUrl(url, base) {
  try {
    const parsed = new URL(url, base);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

// ../core/src/logger.ts
function warnSafely(logger, message, context) {
  try {
    Promise.resolve(logger.warn(message, context)).catch(() => {
    });
  } catch {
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

export {
  warnSafely,
  normalizeBaseUrl,
  warnUnlessHttps,
  safeDecodeURIComponent
};
//# sourceMappingURL=chunk-GXTZOOYB.js.map