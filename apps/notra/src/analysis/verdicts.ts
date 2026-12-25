import type { Crawler, Level } from "../types/crawler.ts";
import type { DirectiveScopes } from "../types/directives.ts";
import type { PageData, ProbeResult } from "../types/page.ts";
import type { Verdict } from "../types/report.ts";
import type { ParsedRobots, RobotsCheck, RobotsState } from "../types/robots.ts";
import { directivesFor, hasNoindex, parseXRobotsTag, snippetLimit } from "../utils/directives.ts";
import { codeSpan, formatBytes, joinList } from "../utils/format.ts";
import { isChallenge } from "../utils/probe.ts";
import { checkRobots } from "../utils/robots.ts";

export interface VerdictInput {
  readonly data: PageData;
  readonly robots: ParsedRobots | null;
  readonly robotsInfo: RobotsState;
  readonly metaScopes: DirectiveScopes;
  readonly renderedMetaScopes: DirectiveScopes;
  readonly headerScopes: DirectiveScopes;
  readonly probes: ReadonlyMap<string, ProbeResult>;
}

const snippetCategories: ReadonlySet<Crawler["category"]> = new Set([
  "search",
  "ai-search",
  "ai-api",
]);

/** Decides what one crawler gets on this URL, and why. */
export const verdictFor = (crawler: Crawler, input: VerdictInput): Verdict => {
  const { data, robots, robotsInfo, probes } = input;
  const probe = probes.get(crawler.id) ?? null;
  const baseline = probes.get("baseline");
  // This crawler's own live request beats the cookie-less browser fetch: a site can turn the
  // browser away and still serve the crawler.
  const probeOk = Boolean(probe?.ok && probe.status < 400 && !isChallenge(probe));
  const rawOk = probeOk || (data.raw.ok && data.raw.status < 400);
  const robotsResult: RobotsCheck = robots
    ? checkRobots(robots, crawler.tokens, data.url, crawler)
    : {
        allowed:
          !robotsInfo.disallowAll && !robotsInfo.disallowOperators?.includes(crawler.operator),
        agent: null,
        rule: null,
      };
  const directives = [
    ...directivesFor(input.metaScopes, crawler.tokens),
    ...directivesFor(input.headerScopes, crawler.tokens),
    // X-Robots-Tag can differ per user agent, so the live request's header counts too.
    ...(probe?.ok ? directivesFor(parseXRobotsTag(probe.xRobotsTag), crawler.tokens) : []),
  ];
  const noindex = hasNoindex(directives);
  // Meta tags JavaScript adds only count for crawlers that render the page.
  const renderedDirectives = crawler.rendersJs
    ? directivesFor(input.renderedMetaScopes, crawler.tokens)
    : [];
  const jsNoindex = !noindex && hasNoindex(renderedDirectives);
  // noai and noimageai ask AI companies not to train on the page's text or its images.
  const noai = directives.includes("noai");
  const noimageai = directives.includes("noimageai");
  const aiOptOut = (noai || noimageai) && crawler.category === "ai-training";
  const htmlSnippet = snippetLimit(directives);
  const snippet = snippetLimit([...directives, ...renderedDirectives]);
  const jsSnippet = snippet.none !== htmlSnippet.none || snippet.max !== htmlSnippet.max;
  const showsSnippets = snippetCategories.has(crawler.category);

  let level: Level = "ok";
  let label = crawler.tokenOnly ? "Training allowed" : "Can crawl";
  let lessContent = false;

  if (!robotsResult.allowed) {
    level = "block";
    label = crawler.tokenOnly ? "Opted out" : "Blocked by robots.txt";
  } else if (!crawler.tokenOnly && probe) {
    if (!probe.ok) {
      level = "block";
      label = "Request failed";
    } else if (isChallenge(probe)) {
      level = "block";
      label = "Gets a challenge page";
    } else if (probe.status >= 400) {
      level = "block";
      label = `Server returns ${probe.status}`;
    }
  }
  if (level === "ok" && !crawler.tokenOnly) {
    if (!rawOk) {
      level = "block";
      label = data.raw.ok ? `Page returns ${data.raw.status}` : "Page fetch failed";
    } else if (noindex && crawler.category !== "ai-training" && crawler.category !== "ai-agent") {
      level = "warn";
      label = "Crawlable, noindex";
    } else if (jsNoindex) {
      level = "warn";
      label = "noindex after JavaScript";
    } else if (snippet.none && showsSnippets) {
      level = "warn";
      label = "Crawlable, nosnippet";
    } else if (snippet.max !== null && showsSnippets) {
      level = "warn";
      label = `Snippet capped at ${snippet.max} chars`;
    } else if (aiOptOut) {
      level = "warn";
      label = noai ? "Crawlable, marked noai" : "Crawlable, marked noimageai";
    } else if (
      probe?.ok &&
      baseline?.ok &&
      baseline.textLength > 200 &&
      probe.textLength < baseline.textLength * 0.5
    ) {
      level = "warn";
      label = "Gets less content";
      lessContent = true;
    }
  }

  const reasons: string[] = [];
  if (robotsResult.rule) {
    const { rule } = robotsResult;
    reasons.push(
      `robots.txt line ${rule.line} has ${codeSpan(`${rule.allow ? "Allow" : "Disallow"}: ${rule.path}`)} in the ${codeSpan(`User-agent: ${robotsResult.agent}`)} group.`,
    );
  } else if (robots) {
    reasons.push(
      robotsResult.agent
        ? `No rule matches this URL in the ${codeSpan(`User-agent: ${robotsResult.agent}`)} group.`
        : "robots.txt has no group for this crawler or for `User-agent: *`.",
    );
  } else {
    reasons.push(robotsInfo.detail);
  }
  if (directives.length) {
    reasons.push(
      `This crawler gets the ${joinList([...new Set(directives)])} ${new Set(directives).size === 1 ? "directive" : "directives"}.`,
    );
  }
  if (jsNoindex) {
    reasons.push("JavaScript adds a noindex meta tag after the page loads.");
  }
  if (showsSnippets && jsSnippet) {
    reasons.push("JavaScript adds a snippet limit in a meta tag after the page loads.");
  }
  if (showsSnippets && snippet.none) {
    reasons.push(
      noindex || jsNoindex
        ? "The nosnippet or max-snippet:0 directive means no text from the page may be shown or quoted, and Google keeps it out of AI Overviews and AI Mode."
        : "The nosnippet or max-snippet:0 directive lets the page rank, but no text from it may be shown or quoted, and Google keeps it out of AI Overviews and AI Mode.",
    );
  } else if (showsSnippets && snippet.max !== null) {
    reasons.push(
      `The max-snippet:${snippet.max} directive lets results and AI answers quote at most ${snippet.max} characters of this page.`,
    );
  }
  if (aiOptOut) {
    reasons.push(
      noai && noimageai
        ? "`noai` and `noimageai` ask AI companies not to train on this page's content or images, but they aren't part of any standard, so each crawler's operator decides whether to honor them."
        : `\`${noai ? "noai" : "noimageai"}\` asks AI companies not to train on this page's ${noai ? "content" : "images"}, but it isn't part of any standard, so each crawler's operator decides whether to honor it.`,
    );
  }
  if (probe?.ok) {
    reasons.push(
      `The live request got a ${probe.status} answer with ${formatBytes(probe.bytes)} in ${probe.ms} ms${probe.redirected ? ` after a redirect to ${probe.url}` : ""}.`,
    );
  } else if (probe) {
    reasons.push(`The live request failed (${probe.error}).`);
  }
  if (lessContent && probe?.ok && baseline?.ok) {
    const share = Math.round((probe.textLength / baseline.textLength) * 100);
    reasons.push(
      `With this crawler's user agent the page had ${probe.textLength.toLocaleString("en-US")} characters of text, ${share}% of the ${baseline.textLength.toLocaleString("en-US")} a normal browser request got. The server or its CDN sends this crawler a smaller page, often a bot-protection, consent or "unsupported browser" page.`,
    );
    if (probe.title && probe.title !== baseline.title) {
      reasons.push(
        `This crawler got a page titled "${probe.title}", while a normal browser request got "${baseline.title}".`,
      );
    }
  }
  if (crawler.note) {
    reasons.push(crawler.note);
  }

  return { crawler, level, label, reasons, robots: robotsResult, probe };
};
