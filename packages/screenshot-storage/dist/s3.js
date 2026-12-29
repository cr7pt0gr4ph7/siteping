import {
  DEFAULT_SERVED_SCREENSHOT_CACHE_CONTROL
} from "./chunk-MRL2BGDO.js";
import {
  assertHeaderValue,
  assertRequiredString,
  assertTimeoutMs
} from "./chunk-PHQTMFTE.js";
import {
  createPublicUrlMapping
} from "./chunk-YFTDMWM6.js";
import {
  HTTP_STATUS_FORBIDDEN,
  HTTP_STATUS_NOT_FOUND,
  ObjectStoreRequestError,
  sendBackendRequest
} from "./chunk-WP4ENUYO.js";
import {
  normalizeBaseUrl
} from "./chunk-GXTZOOYB.js";

// src/constants/s3.ts
var SIGV4_ALGORITHM = "AWS4-HMAC-SHA256";
var S3_SERVICE = "s3";
var SIGV4_SCOPE_TERMINATOR = "aws4_request";
var S3_DEFAULT_REGION = "auto";
var S3_ACCESS_DENIED_ERROR_CODE = "AccessDenied";
var S3_ERROR_CODE_PATTERN = /<Code>\s*([^<\s]+)\s*<\/Code>/;
var S3_ERROR_MESSAGE_PATTERN = /<Message>([^<]*)<\/Message>/;

// src/backends/sigv4.ts
var textEncoder = new TextEncoder();
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function sha256Hex(data) {
  const bytes = typeof data === "string" ? textEncoder.encode(data) : data;
  return toHex(await crypto.subtle.digest("SHA-256", bytes));
}
async function hmac(key, message) {
  const cryptoKey = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", cryptoKey, textEncoder.encode(message));
}
function encodeRfc3986(value) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  );
}
function canonicalUri(url) {
  return url.pathname.split("/").map((segment) => encodeRfc3986(decodeURIComponent(segment))).join("/");
}
function canonicalQuery(url) {
  return [...url.searchParams.entries()].map(([key, value]) => [encodeRfc3986(key), encodeRfc3986(value)]).sort(([keyA, valueA], [keyB, valueB]) => keyA === keyB ? valueA < valueB ? -1 : 1 : keyA < keyB ? -1 : 1).map(([key, value]) => `${key}=${value}`).join("&");
}
function toAmzDate(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
async function signS3Request(request, credentials, region, signingDate) {
  const amzDate = toAmzDate(signingDate);
  const dateStamp = amzDate.slice(0, 8);
  const headers = {
    ...Object.fromEntries(Object.entries(request.headers).map(([name, value]) => [name.toLowerCase(), value])),
    host: request.url.host,
    "x-amz-content-sha256": request.payloadHash,
    "x-amz-date": amzDate,
    ...credentials.sessionToken ? { "x-amz-security-token": credentials.sessionToken } : {}
  };
  const signedHeaderNames = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${String(headers[name]).trim().replace(/\s+/g, " ")}
`).join("");
  const signedHeaders = signedHeaderNames.join(";");
  const canonicalRequest = [
    request.method.toUpperCase(),
    canonicalUri(request.url),
    canonicalQuery(request.url),
    canonicalHeaders,
    signedHeaders,
    request.payloadHash
  ].join("\n");
  const scope = `${dateStamp}/${region}/${S3_SERVICE}/${SIGV4_SCOPE_TERMINATOR}`;
  const stringToSign = [SIGV4_ALGORITHM, amzDate, scope, await sha256Hex(canonicalRequest)].join("\n");
  const dateKey = await hmac(textEncoder.encode(`AWS4${credentials.secretAccessKey}`), dateStamp);
  const regionKey = await hmac(dateKey, region);
  const serviceKey = await hmac(regionKey, S3_SERVICE);
  const signingKey = await hmac(serviceKey, SIGV4_SCOPE_TERMINATOR);
  const signature = toHex(await hmac(signingKey, stringToSign));
  const { host: _host, ...sendableHeaders } = headers;
  return {
    ...sendableHeaders,
    authorization: `${SIGV4_ALGORITHM} Credential=${credentials.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
  };
}

// src/backends/s3.ts
function isAccessDeniedError(errorBody) {
  return S3_ERROR_CODE_PATTERN.exec(errorBody)?.[1] === S3_ACCESS_DENIED_ERROR_CODE;
}
function describeS3Error(errorBody) {
  const code = S3_ERROR_CODE_PATTERN.exec(errorBody)?.[1];
  if (code === void 0) return void 0;
  const message = S3_ERROR_MESSAGE_PATTERN.exec(errorBody)?.[1]?.trim();
  return message ? `${code}: ${message}` : code;
}
function createS3ObjectStore({
  endpoint,
  bucket,
  region = S3_DEFAULT_REGION,
  publicBaseUrl,
  accessKeyId,
  secretAccessKey,
  sessionToken,
  fetch = globalThis.fetch,
  timeoutMs,
  now = () => /* @__PURE__ */ new Date(),
  treatAccessDeniedAsMissing = false,
  cacheControl = DEFAULT_SERVED_SCREENSHOT_CACHE_CONTROL
}) {
  const factory = "createS3ObjectStore";
  assertRequiredString(factory, "bucket", bucket);
  assertRequiredString(factory, "region", region);
  assertRequiredString(factory, "accessKeyId", accessKeyId);
  assertRequiredString(factory, "secretAccessKey", secretAccessKey);
  assertTimeoutMs(factory, timeoutMs);
  assertHeaderValue(factory, "cacheControl", cacheControl);
  const credentials = { accessKeyId, secretAccessKey, ...sessionToken ? { sessionToken } : {} };
  const endpointBase = normalizeBaseUrl(endpoint, "endpoint");
  if (new URL(endpointBase).pathname.endsWith(`/${encodeRfc3986(bucket)}`)) {
    console.warn(
      `[siteping] endpoint ends with the bucket name "${bucket}": objects would be stored under "${bucket}/<key>", not where publicBaseUrl reads them \u2014 remove the bucket from endpoint`
    );
  }
  const getMissingStatuses = treatAccessDeniedAsMissing ? [HTTP_STATUS_NOT_FOUND, HTTP_STATUS_FORBIDDEN] : [HTTP_STATUS_NOT_FOUND];
  const objectUrl = (key) => new URL(`${endpointBase}/${encodeRfc3986(bucket)}/${encodeRfc3986(key)}`);
  const send = async (method, key, options = {}) => {
    const url = objectUrl(key);
    const headers = await signS3Request(
      { method, url, headers: options.headers ?? {}, payloadHash: await sha256Hex(options.body ?? new Uint8Array()) },
      credentials,
      region,
      now()
    );
    return sendBackendRequest({
      backend: "S3",
      url,
      init: {
        method,
        headers: { ...options.unsignedHeaders, ...headers },
        ...options.body ? { body: options.body } : {}
      },
      fetch,
      ...timeoutMs === void 0 ? {} : { timeoutMs },
      // A PUT sends the same bytes under the same fresh key: repeating it stores the same object.
      idempotent: true,
      ...options.acceptStatuses ? { acceptStatuses: options.acceptStatuses } : {},
      ...options.isUpload ? { isUpload: true } : {},
      describeError: describeS3Error
    });
  };
  return {
    name: "S3",
    ...createPublicUrlMapping(publicBaseUrl),
    async put({ key, bytes, contentType }) {
      await send("PUT", key, {
        body: bytes,
        headers: { "content-type": contentType },
        unsignedHeaders: { "cache-control": cacheControl },
        isUpload: true
      });
    },
    async remove(key) {
      await send("DELETE", key, { acceptStatuses: [HTTP_STATUS_NOT_FOUND] });
    },
    // Lets a private bucket be served through createScreenshotServeHandler.
    async get(key) {
      const response = await send("GET", key, { acceptStatuses: getMissingStatuses });
      if (response.status === HTTP_STATUS_NOT_FOUND) return null;
      const failure = (cause) => new ObjectStoreRequestError("S3", "GET", objectUrl(key).pathname, response.status, { cause });
      const read = (body) => body.catch((cause) => {
        throw failure(cause);
      });
      if (response.status === HTTP_STATUS_FORBIDDEN) {
        const errorBody = await read(response.text());
        if (isAccessDeniedError(errorBody)) return null;
        throw failure(describeS3Error(errorBody));
      }
      return {
        bytes: new Uint8Array(await read(response.arrayBuffer())),
        contentType: response.headers.get("content-type") ?? "application/octet-stream"
      };
    }
  };
}
export {
  createS3ObjectStore
};
//# sourceMappingURL=s3.js.map