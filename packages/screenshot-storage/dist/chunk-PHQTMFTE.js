import {
  TIMER_MAX_DELAY_MS
} from "./chunk-WP4ENUYO.js";

// src/core/option-checks.ts
function assertTimeoutMs(factory, timeoutMs) {
  if (timeoutMs !== void 0 && !(Number.isInteger(timeoutMs) && timeoutMs >= 1 && timeoutMs <= TIMER_MAX_DELAY_MS)) {
    throw new Error(
      `[siteping] ${factory}: timeoutMs must be an integer number of milliseconds from 1 to ${TIMER_MAX_DELAY_MS}, got ${String(timeoutMs)}`
    );
  }
}
function assertRequiredString(factory, option, value) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`[siteping] ${factory}: ${option} is required (a non-empty string)`);
  }
}
function assertHeaderValue(factory, option, value) {
  assertRequiredString(factory, option, value);
  if (/[^\x20-\x7e]/.test(value)) {
    throw new Error(
      `[siteping] ${factory}: ${option} must be printable ASCII (no line break, tab or other control character, no non-ASCII character)`
    );
  }
}
function assertPathSegment(factory, option, value) {
  assertRequiredString(factory, option, value);
  if (/[/?#%\\\s]/.test(value)) {
    throw new Error(
      `[siteping] ${factory}: ${option} must be a single URL path segment (no /, ?, #, %, \\ or whitespace)`
    );
  }
}

export {
  assertTimeoutMs,
  assertRequiredString,
  assertHeaderValue,
  assertPathSegment
};
//# sourceMappingURL=chunk-PHQTMFTE.js.map