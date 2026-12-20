import { Data } from "effect";

/** The browser refused to run the page script, or the script threw. */
export class ScriptError extends Data.TaggedError("ScriptError")<{
  readonly message: string;
  /** True for pages extensions may not touch (Web Store, browser pages, PDFs). */
  readonly restricted: boolean;
}> {}

export class PermissionDenied extends Data.TaggedError("PermissionDenied")<{
  readonly origin: string;
}> {}

/**
 * The live test's requests went out without the crawler user agents: the browser didn't treat
 * the click on the extension as host access for rewriting headers on this site.
 */
export class HeadersNotApplied extends Data.TaggedError("HeadersNotApplied")<{
  readonly origin: string;
}> {}

export class RulesError extends Data.TaggedError("RulesError")<{ readonly cause: unknown }> {}

export class StorageError extends Data.TaggedError("StorageError")<{ readonly cause: unknown }> {}
