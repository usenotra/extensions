import type { FetchResult } from "../types/page.ts";
import type { RobotsState } from "../types/robots.ts";
import { looksLikeHtml } from "../utils/html.ts";

/** How crawlers treat this robots.txt response, per RFC 9309. */
export const robotsState = (response: FetchResult): RobotsState => {
  if (!response.ok && response.redirectsAway) {
    return {
      kind: "elsewhere",
      label: "Redirects to another site",
      detail:
        "/robots.txt redirects to another site, which the extension can't read from this page. Crawlers follow the redirect and use the rules there.",
    };
  }
  if (!response.ok) {
    return {
      kind: "unreachable",
      label: "Unreachable",
      detail: "Crawlers treat an unreachable robots.txt as “disallow everything”.",
      disallowAll: true,
    };
  }
  const { status } = response;
  if (status === 429) {
    return {
      kind: "rate-limited",
      label: "Rate limited (429)",
      detail:
        "RFC 9309 treats a 429 like a missing robots.txt, so most crawlers may crawl everything. Google treats it like a server error and stops crawling until it recovers.",
      disallowOperators: ["Google"],
    };
  }
  if (status >= 500) {
    return {
      kind: "error",
      label: `Server error ${status}`,
      detail: "Crawlers treat a failing robots.txt as “disallow everything” until it recovers.",
      disallowAll: true,
    };
  }
  if (status >= 400) {
    return {
      kind: "missing",
      label: `No robots.txt (${status})`,
      detail: "Without a robots.txt, every crawler may crawl every URL.",
      allowAll: true,
    };
  }
  if (looksLikeHtml(response.text)) {
    return {
      kind: "html",
      label: "Returns an HTML page",
      detail: "/robots.txt serves HTML instead of plain text, so crawlers find no rules in it.",
      allowAll: true,
    };
  }
  return { kind: "ok", label: `Found (${status})`, detail: "" };
};
