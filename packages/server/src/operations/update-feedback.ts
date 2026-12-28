import {
  type FeedbackRecord,
  isStoreNotFound,
  normalizeTags,
  type SitepingStore,
  toFeedbackUpdate,
} from "@siteping/core";
import { ERROR_MESSAGES } from "../constants.js";
import type { Notify } from "../notify.js";
import type { SitepingLifecycleHooks } from "../options.js";
import type { Pipeline } from "../pipeline.js";
import { feedbackPatchSchema } from "../validation.js";

interface UpdateFeedbackDependencies<Principal> {
  store: SitepingStore;
  pipeline: Pipeline<Principal>;
  notify: Notify<Principal>;
  onUpdated: SitepingLifecycleHooks<Principal>["onUpdated"];
}

/** `PATCH` — change a feedback's status, its tags, or both. */
export function updateFeedbackOperation<Principal>({
  store,
  pipeline,
  notify,
  onUpdated,
}: UpdateFeedbackDependencies<Principal>) {
  return async (request: Request): Promise<Response> => {
    const entry = await pipeline.enter(request, "PATCH");
    if (!entry.ok) return entry.response;
    const scope = entry.value;

    const payload = await pipeline.readBody(scope, feedbackPatchSchema);
    if (!payload.ok) return payload.response;
    const { id, projectName, status, tags } = payload.value;

    try {
      const refusal = await pipeline.authorize(scope, { action: "update", projectName, feedbackId: id });
      if (refusal) return refusal;
      if (tags && !store.updateFeedbackTags) return pipeline.error(scope, 501, ERROR_MESSAGES.tagsUnsupported);

      // Verify project ownership before updating. Any store implementing
      // the optional SitepingStore.verifyProjectOwnership gets the check;
      // duck-typing instead of `instanceof` keeps it bundling-safe and
      // open to third-party adapters. The handler refuses to start with a
      // custom `authorize` over a store without it.
      if (store.verifyProjectOwnership && !(await store.verifyProjectOwnership(id, projectName))) {
        return pipeline.error(scope, 404, ERROR_MESSAGES.feedbackNotFound);
      }

      // resolvedAt is the CLOSURE timestamp — set when the feedback enters
      // a terminal status (resolved / wont_fix), cleared otherwise. The
      // derivation lives here at the edge; stores persist what they're given.
      let feedback: FeedbackRecord | undefined;
      if (tags) feedback = await store.updateFeedbackTags?.(id, normalizeTags(tags));
      if (status) feedback = await store.updateFeedback(id, toFeedbackUpdate(status));
      if (!feedback) throw new Error("a PATCH the schema let through changes nothing");
      // Every successful PATCH of the status, the one it already had
      // included: the store keeps no previous status to compare with.
      if (status) notify(scope, { event: "feedback.status_changed", feedback });
      if (onUpdated) {
        const subject = { feedbackId: feedback.id, projectName: feedback.projectName };
        await pipeline.runHook(scope, "onUpdated", subject, () => onUpdated(feedback, scope.context));
      }

      // PATCH can be made public via publicEndpoints / requireAuthForDestructive:
      // false — the scope keeps the author's email out of the update response.
      return pipeline.json(scope, await pipeline.present(scope, feedback));
    } catch (error) {
      if (isStoreNotFound(error)) return pipeline.error(scope, 404, ERROR_MESSAGES.feedbackNotFound);
      return pipeline.fail(scope, "[siteping] Failed to update feedback", error);
    }
  };
}
