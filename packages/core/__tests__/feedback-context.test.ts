import { describe, expect, it } from "vitest";
import {
  createContextGuard,
  DEFAULT_MAX_CONTEXT_BYTES,
  type FeedbackContext,
  isStoreValueTooLong,
  MAX_CONTEXT_DEPTH,
} from "../src/index.js";

/** A context whose JSON takes exactly `bytes` bytes. */
const ofSize = (bytes: number): FeedbackContext => ({ a: "x".repeat(bytes - '{"a":""}'.length) });

/** A context of `levels` nested objects, itself included. */
const nested = (levels: number): FeedbackContext =>
  JSON.parse(`${'{"a":'.repeat(levels - 1)}{}${"}".repeat(levels - 1)}`) as FeedbackContext;

function refusal(check: () => void): unknown {
  try {
    check();
  } catch (error) {
    return error;
  }
  return undefined;
}

describe("createContextGuard", () => {
  it("accepts no context, and one of exactly the default limit, but not a byte more", () => {
    const check = createContextGuard();

    expect(() => {
      check(undefined);
      check(null);
      check({});
      check(ofSize(DEFAULT_MAX_CONTEXT_BYTES));
    }).not.toThrow();
    expect(refusal(() => check(ofSize(DEFAULT_MAX_CONTEXT_BYTES + 1)))).toSatisfy(isStoreValueTooLong);
  });

  it("counts UTF-8 bytes, not characters", () => {
    const check = createContextGuard(20);

    expect(() => check({ a: "eeeeeeeeeeee" })).not.toThrow();
    expect(refusal(() => check({ a: "éééééééééééé" }))).toMatchObject({
      message: expect.stringMatching(/takes 32 bytes.*`maxContextBytes` \(20\)/),
    });
  });

  it("bounds the nesting whatever the size limit, without overflowing the stack", () => {
    const check = createContextGuard(Number.POSITIVE_INFINITY);

    expect(() => {
      check(ofSize(1_000_000));
      check(nested(MAX_CONTEXT_DEPTH));
    }).not.toThrow();
    expect(refusal(() => check(nested(MAX_CONTEXT_DEPTH + 1)))).toSatisfy(isStoreValueTooLong);
    expect(refusal(() => check(nested(200_000)))).toSatisfy(isStoreValueTooLong);
  });

  it.each([Number.NaN, 0, -1, 1.5, Number.NEGATIVE_INFINITY, "16384" as unknown as number])(
    "refuses %s as a limit, rather than run without one",
    (limit) => {
      expect(() => createContextGuard(limit)).toThrow(RangeError);
    },
  );
});
