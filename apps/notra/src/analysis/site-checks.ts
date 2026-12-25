import {
  emptyPageChars,
  loginPathPattern,
  markdownErrorMinChars,
  softNotFoundMaxChars,
  softNotFoundPattern,
} from "../constants/checks.ts";
import type { PageFacts } from "../types/checks.ts";
import type { Level } from "../types/crawler.ts";
import type { LiveTest, PageData } from "../types/page.ts";
import type { SignalsReport, SiteCheck } from "../types/report.ts";
import type { ParsedRobots, RobotsState } from "../types/robots.ts";
import { joinList, plural } from "../utils/format.ts";
import { isMarkdownType } from "../utils/markdown.ts";
import { scoreLevel } from "../utils/score.ts";

const check = (
  id: SiteCheck["id"],
  label: string,
  level: Level | null,
  message: string,
): SiteCheck => ({ id, label, level, message });

export interface SiteCheckInput {
  readonly data: PageData;
  readonly robots: ParsedRobots | null;
  readonly robotsInfo: RobotsState;
  readonly signals: SignalsReport;
  readonly facts: PageFacts;
  readonly liveTest: LiveTest | null;
}

const robotsValid = ({ robots, robotsInfo }: SiteCheckInput): SiteCheck => {
  const label = "Valid robots.txt";
  if (!robots) {
    const level = robotsInfo.kind === "html" ? "block" : "warn";
    const message =
      robotsInfo.kind === "missing"
        ? "The site has no robots.txt, so crawlers may read everything and agents find no rules or sitemap there."
        : robotsInfo.detail;
    return check("robots-valid", label, level, message);
  }
  if (!robots.groups.length && !robots.sitemaps.length) {
    return check(
      "robots-valid",
      label,
      "block",
      "robots.txt has no User-agent groups or Sitemap lines.",
    );
  }
  const summary = `${plural(robots.groups.length, "User-agent group")} and ${plural(robots.sitemaps.length, "Sitemap line")}`;
  if (!robots.unknown.length) {
    return check("robots-valid", label, "ok", `robots.txt parses cleanly and has ${summary}.`);
  }
  const examples = robots.unknown
    .slice(0, 2)
    .map((line) => `line ${line.line} "${line.text.slice(0, 40)}"`);
  return check(
    "robots-valid",
    label,
    "warn",
    `Crawlers skip ${plural(robots.unknown.length, "line")} in robots.txt, such as ${joinList(examples)}, and some parsers drop the group around them.`,
  );
};

const aiUsage = ({ signals }: SiteCheckInput): SiteCheck => {
  const found = [
    ...signals.robots.contentSignals.map((value) => `Content-Signal: ${value}`),
    ...signals.robots.contentUsage.map((value) => `Content-Usage: ${value}`),
    signals.contentUsageHeader ? `Content-Usage header: ${signals.contentUsageHeader}` : "",
  ].filter(Boolean);
  return found.length
    ? check(
        "ai-usage",
        "AI usage preferences",
        "ok",
        `The site declares ${joinList(found.slice(0, 2))}.`,
      )
    : check(
        "ai-usage",
        "AI usage preferences",
        "warn",
        "Neither robots.txt nor the page's headers set Content-Signal or Content-Usage, so each company decides how its AI uses the content.",
      );
};

// What the live test found at the page's http:// address, as the end of the check's sentence, and
// whether it costs a point.
const httpRedirect = (liveTest: LiveTest | null) => {
  const redirect = liveTest?.httpRedirect;
  if (!liveTest || !redirect) {
    return { failed: false, clause: ", and a live test also checks that http:// redirects here" };
  }
  if (redirect.kind === "denied") {
    return { failed: false, clause: ", but the live test needs site access to check http://" };
  }
  const { result } = redirect;
  if (!result.ok) {
    return { failed: false, clause: `, but http:// couldn't be reached (${result.error})` };
  }
  return result.url.startsWith("https://")
    ? { failed: false, clause: ", and http:// redirects to HTTPS" }
    : {
        failed: true,
        clause: `, but http:// answers ${result.status} without redirecting to HTTPS`,
      };
};

const https = ({ data, liveTest }: SiteCheckInput): SiteCheck => {
  const label = "HTTPS";
  const { raw } = data;
  if (!raw.ok) {
    return check("https", label, null, `The page couldn't be fetched (${raw.error}).`);
  }
  const issues: string[] = [];
  let score = 3;
  if (raw.status !== 200) {
    issues.push(`answers ${raw.status}`);
    score -= 2;
  }
  const secure = raw.url.startsWith("https://");
  if (!secure) {
    issues.push("isn't served over HTTPS");
    score -= 1;
  }
  const http = secure ? httpRedirect(liveTest) : { failed: false, clause: "" };
  if (http.failed) {
    score -= 1;
  }
  const redirect = raw.redirected ? ` after a redirect to ${new URL(raw.url).pathname}` : "";
  const answer = issues.length ? joinList(issues) : "answers 200 over HTTPS";
  return check(
    "https",
    label,
    issues.length || http.failed ? scoreLevel(score, 3) : "ok",
    `The page ${answer}${redirect}${http.clause}.`,
  );
};

/** Whether a page that doesn't exist says so, the way agents need to stop following a link. */
const notFound = ({ data }: SiteCheckInput): SiteCheck => {
  const label = "Missing pages";
  const { notFound: html, notFoundMarkdown: markdown } = data;
  if (!html.ok) {
    return check("not-found", label, null, `A made-up URL couldn't be fetched (${html.error}).`);
  }
  if (loginPathPattern.test(new URL(html.url).pathname)) {
    return check(
      "not-found",
      label,
      "warn",
      "Unknown URLs redirect to a login page instead of answering 404, so agents can't tell they don't exist.",
    );
  }
  const gone = html.status === 404 || html.status === 410;
  if (gone) {
    const markdownBody =
      markdown.ok &&
      (markdown.status === 404 || markdown.status === 410) &&
      isMarkdownType(markdown.headers["content-type"]) &&
      markdown.text.trim().length >= markdownErrorMinChars;
    return check(
      "not-found",
      label,
      "ok",
      markdownBody
        ? `Unknown URLs answer ${html.status} with a Markdown error for agents.`
        : `Unknown URLs answer ${html.status}.`,
    );
  }
  return html.status < 300
    ? check(
        "not-found",
        label,
        "block",
        `Unknown URLs answer ${html.status}, a soft 404 that tells agents the page exists.`,
      )
    : check(
        "not-found",
        label,
        "warn",
        `Unknown URLs answer ${html.status} instead of 404 or 410.`,
      );
};

/** Whether this page answers 200 but is really an error or empty page. */
const soft404 = ({ data, facts }: SiteCheckInput): SiteCheck => {
  const label = "Real page";
  const { raw } = data;
  if (!raw.ok) {
    return check("soft-404", label, null, "The page couldn't be fetched.");
  }
  if (raw.status >= 400) {
    return check("soft-404", label, "block", `The page answers ${raw.status} to crawlers.`);
  }
  const reads = [facts.title, ...facts.h1].some((text) => softNotFoundPattern.test(text));
  if (reads && facts.textLength < softNotFoundMaxChars) {
    return check(
      "soft-404",
      label,
      "block",
      "The page answers 200 but reads like an error page, so crawlers index the error.",
    );
  }
  return facts.textLength < emptyPageChars
    ? check("soft-404", label, "warn", "The page answers 200 with almost no text in the HTML.")
    : check("soft-404", label, "ok", "The page answers 200 with real content.");
};

/** Agent Ready's site checks that work from a single page. */
export const siteChecks = (input: SiteCheckInput): SiteCheck[] => [
  robotsValid(input),
  aiUsage(input),
  https(input),
  notFound(input),
  soft404(input),
];
