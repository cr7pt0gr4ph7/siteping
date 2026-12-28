import {
  FEEDBACK_TYPES,
  newClientId,
  type RectData,
  type SitepingAnnotateOptions,
  type SitepingIdentity,
  SitepingValidationError,
} from "@siteping/core";
import type { AnnotationComplete } from "./annotator.js";
import { generateAnchor } from "./dom/anchor.js";
import { isWidgetChrome } from "./focus-tracker.js";
import { isIdentity } from "./identity.js";
import { captureAnnotatedScreenshot } from "./screenshot.js";

/** A feedback ready to submit, and its author. */
export interface AnnotateDraft {
  feedback: AnnotationComplete;
  identity: SitepingIdentity;
}

const WHOLE_ELEMENT: RectData = { xPct: 0, yPct: 0, wPct: 1, hPct: 1 };

function invalid(reason: string): SitepingValidationError {
  return new SitepingValidationError(`[siteping] annotate(): ${reason}`);
}

/** The one element `target` names. An ambiguous selector is refused: the first match may be the wrong element. */
function resolveTarget(target: Element | string): Element {
  if (target instanceof Element) return target;
  if (typeof target !== "string") throw invalid("target must be an element or a CSS selector");
  let matches: Element[];
  try {
    matches = [...document.querySelectorAll(target)];
  } catch {
    throw invalid(`"${target}" is not a valid CSS selector`);
  }
  const [match] = matches;
  if (!match || matches.length > 1) {
    throw invalid(`"${target}" matches ${matches.length} elements, expected exactly one`);
  }
  return match;
}

function isFractionalRect({ xPct, yPct, wPct, hPct }: RectData): boolean {
  // The tolerance covers fractions computed from pixels (0.7 + 0.3 style sums).
  const fits = (start: number, size: number) => start >= 0 && size > 0 && start + size <= 1 + 1e-6;
  return fits(xPct, wPct) && fits(yPct, hPct);
}

/**
 * Check `annotate()`'s options, measure the target and capture it. The checks
 * run here because a page script is untyped, and store mode has no server to
 * refuse a bad value.
 *
 * @throws SitepingValidationError for options that name nothing recordable.
 */
export async function draftAnnotation(
  options: SitepingAnnotateOptions,
  defaults: { identity: SitepingIdentity | null; screenshot: boolean },
): Promise<AnnotateDraft> {
  const { message, type = "other", region = WHOLE_ELEMENT, screenshot = defaults.screenshot } = options;
  if (typeof message !== "string" || !message.trim()) throw invalid("message must be a non-empty string");
  if (!FEEDBACK_TYPES.includes(type)) throw invalid(`type must be one of ${FEEDBACK_TYPES.join(", ")}`);
  if (!isFractionalRect(region)) throw invalid("region must be fractions of the target's box, between 0 and 1");
  const identity = options.identity ?? defaults.identity;
  if (!identity) throw invalid("no author: pass identity, or set it in the widget config");
  if (!isIdentity(identity)) throw invalid("identity needs a name and a valid email");

  const target = resolveTarget(options.target);
  if (isWidgetChrome(target)) throw invalid("the target belongs to the widget, or is masked by data-siteping-ignore");
  const bounds = target.getBoundingClientRect();
  if (bounds.width <= 0 || bounds.height <= 0) throw invalid("the target is not rendered (its box is empty)");

  const annotation = {
    anchor: generateAnchor(target),
    rect: { xPct: region.xPct, yPct: region.yPct, wPct: region.wPct, hPct: region.hPct },
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    viewportW: window.innerWidth,
    viewportH: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
  };
  const capture = screenshot
    ? await captureAnnotatedScreenshot(
        new DOMRect(
          bounds.x + region.xPct * bounds.width,
          bounds.y + region.yPct * bounds.height,
          region.wPct * bounds.width,
          region.hPct * bounds.height,
        ),
      )
    : null;

  return {
    feedback: {
      annotation,
      type,
      message: message.trim(),
      clientId: newClientId(),
      screenshotDataUrl: capture?.dataUrl ?? null,
      screenshotRegion: capture?.region ?? null,
    },
    identity,
  };
}
