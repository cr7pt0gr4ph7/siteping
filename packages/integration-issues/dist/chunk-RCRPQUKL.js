import {
  TIMER_MAX_DELAY_MS,
  parseHttpUrl
} from "./chunk-WYVEUUUO.js";

// src/core/tracker-options.ts
function checkToken(factory, token) {
  const trimmed = typeof token === "string" ? token.trim() : "";
  if (!/^[\x21-\x7E]+$/.test(trimmed)) {
    throw new Error(
      `[siteping] ${factory}: token must be a non-empty string of visible ASCII characters. Look for a line break, space or invisible character pasted with it.`
    );
  }
  return trimmed;
}
function checkApiBaseUrl(factory, apiBaseUrl) {
  const url = parseHttpUrl(apiBaseUrl);
  if (!url) {
    throw new Error(`[siteping] ${factory}: apiBaseUrl must be an absolute http(s) URL`);
  }
  if (url.username || url.password) {
    throw new Error(`[siteping] ${factory}: apiBaseUrl must not carry credentials. Pass the token as \`token\`.`);
  }
}
function checkPositiveInteger(factory, option, value) {
  if (value !== void 0 && !(Number.isSafeInteger(value) && value > 0)) {
    throw new Error(`[siteping] ${factory}: ${option} must be a positive integer, got ${value}`);
  }
}
function checkTimeout(factory, timeoutMs) {
  checkPositiveInteger(factory, "timeoutMs", timeoutMs);
  if (timeoutMs !== void 0 && timeoutMs > TIMER_MAX_DELAY_MS) {
    throw new Error(`[siteping] ${factory}: timeoutMs must be at most ${TIMER_MAX_DELAY_MS}, got ${timeoutMs}`);
  }
}

export {
  checkToken,
  checkApiBaseUrl,
  checkPositiveInteger,
  checkTimeout
};
//# sourceMappingURL=chunk-RCRPQUKL.js.map