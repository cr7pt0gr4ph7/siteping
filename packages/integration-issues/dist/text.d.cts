/**
 * Text a database may refuse — shared by the stores that write to one.
 *
 * PostgreSQL rejects NUL in `text` and `jsonb`, and a surrogate without its
 * pair, which UTF-8 cannot encode: `jsonb` rejects it and `text` turns it
 * into U+FFFD. A string cut inside an emoji ends with such an unpaired
 * surrogate. The store contract accepts either the text as sent or U+FFFD in
 * place of each such code unit (see the conformance suite), so a SQL store
 * normalizes everything it writes or looks up with {@link toStorableText}.
 */
/** The UTF-16 code units a JavaScript string may hold but PostgreSQL cannot store: NUL and an unpaired surrogate. */
export declare const UNSTORABLE_CODE_UNITS: RegExp;
/** U+FFFD, the Unicode replacement character — what stands for each unstorable code unit. */
export declare const REPLACEMENT_CHARACTER = "\uFFFD";
/**
 * `text` with every code unit PostgreSQL cannot store (NUL, an unpaired
 * surrogate) replaced by U+FFFD. Applied to everything a store writes or
 * looks up, a submission holding one is stored instead of failing, a record
 * reads back exactly as the store returned it, and a search or lookup
 * holding one matches what was stored for it.
 */
export declare function toStorableText(text: string): string;
/**
 * `value` with {@link toStorableText} applied to every string it holds, keys
 * included, through arrays and plain objects (annotations, diagnostics…).
 * Other values — numbers, dates, `null` — are kept as they are.
 */
export declare function toStorableValue<Value>(value: Value): Value;
