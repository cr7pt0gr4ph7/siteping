import { SitepingConfig, SitepingInstance } from './siteping-core.cjs';
export { AnchorData, AnnotationPayload, AnnotationResponse, BuiltInScreenshotEngine, BuiltinLocale, CommentPermissions, CommentResponse, CustomScreenshotEngine, DiagnosticsCaptureOptions, DiagnosticsSnapshot, FeedbackContext, FeedbackPayload, FeedbackPermissions, FeedbackResponse, FeedbackStatus, FeedbackType, Html2CanvasEngineOptions, PageScope, RectData, ScreenshotContext, ScreenshotEngine, ScreenshotEngineName, ScreenshotEngineOptions, ScreenshotRegion, ScreenshotResult, SitepingClientError, SitepingConfig, SitepingDeepLinkMethodOptions, SitepingDeepLinkOptions, SitepingErrorCode, SitepingHeadersOption, SitepingHttpConfig, SitepingIdentity, SitepingInstance, SitepingLocale, SitepingPanelAction, SitepingPanelActionContext, SitepingPanelActionFeedback, SitepingPanelButtonAction, SitepingPanelLinkAction, SitepingPosition, SitepingPublicEventListener, SitepingPublicEvents, SitepingSkipReason, SitepingStore, SitepingStoreConfig, SitepingTheme, SitepingUnsubscribe, TabCaptureEngineOptions, isSitepingError } from './siteping-core.cjs';

/** All translatable string keys used by the widget. */
interface Translations {
    "panel.title": string;
    "panel.ariaLabel": string;
    "panel.feedbackList": string;
    "panel.loading": string;
    "panel.close": string;
    "panel.deleteAll": string;
    "panel.deleteAllConfirmTitle": string;
    "panel.deleteAllConfirmMessage": string;
    "panel.search": string;
    "panel.searchAria": string;
    "panel.filterAll": string;
    "panel.loadError": string;
    "panel.retry": string;
    "panel.empty": string;
    "panel.showMore": string;
    /** A feedback of this page whose pin can't be placed (its element is gone or hidden). */
    "panel.notOnPage": string;
    "panel.showLess": string;
    "panel.resolve": string;
    "panel.reopen": string;
    "panel.delete": string;
    "panel.cancel": string;
    "panel.confirmDelete": string;
    "panel.loadMore": string;
    "panel.statusAll": string;
    "panel.statusOpen": string;
    "panel.statusResolved": string;
    "panel.statusInProgress": string;
    "panel.statusWontFix": string;
    "panel.statusClosed": string;
    "type.label": string;
    "type.question": string;
    "type.change": string;
    "type.bug": string;
    "type.other": string;
    "status.label": string;
    "scope.label": string;
    "scope.thisPage": string;
    "scope.thisType": string;
    "scope.all": string;
    "panel.filterMine": string;
    "panel.filterMineHint": string;
    "fab.aria": string;
    "fab.messages": string;
    "fab.annotate": string;
    "fab.annotations": string;
    "annotator.instruction": string;
    "annotator.instantInstruction": string;
    "annotator.touchInstruction": string;
    "annotator.cancel": string;
    "popup.placeholder": string;
    "popup.textareaAria": string;
    "popup.submitHintMac": string;
    "popup.submitHintOther": string;
    "popup.ariaLabel": string;
    "popup.cancel": string;
    "popup.submit": string;
    "identity.title": string;
    "identity.nameLabel": string;
    "identity.namePlaceholder": string;
    "identity.emailLabel": string;
    "identity.emailPlaceholder": string;
    "identity.cancel": string;
    "identity.submit": string;
    "marker.approximate": string;
    "marker.aria": string;
    "marker.count": string;
    "fab.badge": string;
    "feedback.sent.confirmation": string;
    "feedback.error.message": string;
    /** A failed send saved on the device for the next page load. */
    "feedback.queued": string;
    "feedback.deleted.confirmation": string;
    "badge.count": string;
    "bulk.aria": string;
    "bulk.selectAll": string;
    /** A card's selection checkbox; `{label}` is the card's accessible name. */
    "bulk.selectFeedback": string;
    "bulk.selected": string;
    "bulk.resolve": string;
    "bulk.delete": string;
    "bulk.deselect": string;
    "sort.newest": string;
    "sort.oldest": string;
    "sort.byType": string;
    "sort.openFirst": string;
    "sort.label": string;
    "group.byPage": string;
    "group.feedbacks": string;
    "stats.aria": string;
    "stats.open": string;
    "stats.closed": string;
    "stats.bugs": string;
    "stats.progress": string;
    "detail.back": string;
    "detail.aria": string;
    "detail.title": string;
    "detail.status": string;
    "detail.message": string;
    "detail.screenshot": string;
    "detail.screenshotAlt": string;
    "detail.metadata": string;
    "detail.annotation": string;
    "detail.page": string;
    "detail.author": string;
    "detail.date": string;
    "detail.viewport": string;
    "detail.browser": string;
    "detail.resolvedAt": string;
    /** Closure-date label for won't-fix feedbacks. */
    "detail.closedAt": string;
    "detail.goToAnnotation": string;
    "detail.element": string;
    "detail.selector": string;
    "detail.position": string;
    "detail.resolve": string;
    "detail.reopen": string;
    "detail.delete": string;
    "detail.diagnostics": string;
    "detail.diagnostics.console": string;
    "detail.diagnostics.network": string;
    "detail.diagnostics.expand": string;
    "detail.diagnostics.collapse": string;
    "detail.diagnostics.noEntries": string;
    /** Accessible name of the list of replies. */
    "comments.title": string;
    "comments.placeholder": string;
    "comments.error": string;
    /** A reply refused because the thread holds its most client replies. */
    "comments.full": string;
    /** Badge on a reply from the project team. */
    "comments.team": string;
    "shortcuts.title": string;
    "shortcuts.navigate": string;
    "shortcuts.resolve": string;
    "shortcuts.delete": string;
    "shortcuts.search": string;
    "shortcuts.select": string;
    "shortcuts.help": string;
    "shortcuts.close": string;
    "shortcuts.hint": string;
    "export.label": string;
    "export.csv": string;
    "export.json": string;
}
/** Every valid key of `Translations` as a string-literal union. */
type TranslationKey = keyof Translations;

/**
 * Register translations at runtime, for a new locale or over a built-in one —
 * call it before `initSiteping`. Partial dictionaries are welcome: under a
 * built-in code (`registerLocale("fr", { "fab.annotate": "Commenter" })`) the
 * keys given override the built-in dictionary and every other key keeps its
 * built-in value; elsewhere missing keys fall back to English per key. So
 * overriding a single string never requires copying the whole catalog.
 * Calls for the same code accumulate.
 */
declare const registerLocale: (code: string, translations: Partial<Translations>) => void;
/**
 * Dynamically import a built-in locale (once) and register it. Returns the
 * locale as the widget resolves it — the built-in dictionary with any
 * {@link registerLocale} overrides on top — or `null` for a code that is
 * neither built in nor registered. A custom code never hits a loader.
 */
declare const loadLocale: (locale: string) => Promise<Partial<Translations> | null>;

/**
 * Initialize the Siteping feedback widget.
 *
 * @example
 * ```ts
 * import { initSiteping } from '@siteping/widget'
 *
 * const { destroy } = initSiteping({
 *   endpoint: '/api/siteping',
 *   projectName: 'my-project',
 * })
 * ```
 */
declare function initSiteping(config: SitepingConfig): SitepingInstance;

export { initSiteping, loadLocale, registerLocale };
export type { TranslationKey, Translations };
