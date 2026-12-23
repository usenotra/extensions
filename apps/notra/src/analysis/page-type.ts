import { articleTypePattern } from "../constants/checks.ts";
import {
  archivePathPattern,
  listingPathPattern,
  productSchemaTypes,
  utilityPathPattern,
} from "../constants/grade.ts";
import type { PageFacts } from "../types/checks.ts";
import type { UngradedPage } from "../types/grade.ts";
import { nodeTypes } from "../utils/html.ts";

/** Whether a path is only a locale, such as /de, /en-us, or /gb on a page in en-GB. */
const isLocaleRoot = (path: string, lang: string) => {
  const segment = path.slice(1).toLowerCase();
  return (
    /^[a-z]{2}[-_][a-z]{2}$/.test(segment) ||
    (/^[a-z]{2}$/.test(segment) && lang.toLowerCase().split(/[-_]/).includes(segment))
  );
};

/**
 * The kind of page the grader's criteria don't fit, or null for articles, docs and anything
 * that isn't clearly something else.
 */
export const ungradedPage = (url: string, lang: string, facts: PageFacts): UngradedPage | null => {
  const path = new URL(url).pathname.replace(/\/index\.html?$/i, "/").replace(/\/+$/, "");
  if (!path || isLocaleRoot(path, lang)) {
    return "homepage";
  }
  // Before the article signals: a blog's index often lists its posts as BlogPosting.
  if (listingPathPattern.test(path) || archivePathPattern.test(path)) {
    return "listing";
  }
  if (utilityPathPattern.test(path)) {
    return "utility";
  }
  const types = facts.jsonLd.flatMap(nodeTypes);
  const article =
    facts.meta["og:type"] === "article" || types.some((type) => articleTypePattern.test(type));
  return !article && types.some((type) => productSchemaTypes.has(type)) ? "product" : null;
};
