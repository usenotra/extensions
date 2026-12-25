import { test } from "node:test";
import assert from "node:assert/strict";
import { robotsState } from "../src/analysis/robots-state.ts";
import { verdictFor, type VerdictInput } from "../src/analysis/verdicts.ts";
import { crawlers } from "../src/constants/crawlers.ts";
import type { FetchResult, PageData, ProbeResult } from "../src/types/page.ts";
import { codeSpan, markdownText } from "../src/utils/format.ts";
import { parseRobots } from "../src/utils/robots.ts";
import { isChallenge } from "../src/utils/probe.ts";
import { vocabularyCoverage, words } from "../src/utils/text.ts";

type Probe = Extract<ProbeResult, { ok: true }>;

const fetched = (status: number, text = "", headers: Record<string, string> = {}): FetchResult => ({
  ok: true,
  status,
  url: "https://a.com/x",
  redirected: false,
  headers,
  text,
  bytes: text.length,
  truncated: false,
  ms: 1,
});

const probe = (overrides: Partial<Probe>): Probe => ({
  id: "googlebot",
  ok: true,
  status: 200,
  url: "https://a.com/x",
  redirected: false,
  bytes: 1000,
  textLength: 1000,
  title: "Page",
  head: "<html><head><title>Page</title>",
  mitigated: "",
  xRobotsTag: "",
  contentType: "text/html",
  ms: 10,
  ...overrides,
});

const crawler = (id: string) => crawlers.find((item) => item.id === id)!;

const input = (overrides: Partial<VerdictInput> & { raw?: FetchResult }): VerdictInput => {
  const robots = fetched(404);
  const data = {
    url: "https://a.com/x",
    origin: "https://a.com",
    raw: overrides.raw ?? fetched(200, "<html></html>"),
    robots,
  } as PageData;
  return {
    data,
    robots: null,
    robotsInfo: robotsState(robots),
    metaScopes: {},
    renderedMetaScopes: {},
    headerScopes: {},
    probes: new Map(),
    ...overrides,
  };
};

test("challenge markup only counts on an error response", () => {
  const datadome = '<script src="https://js.datadome.co/tags.js"></script>';
  assert.equal(isChallenge(probe({ status: 200, head: datadome })), false);
  assert.equal(isChallenge(probe({ status: 403, head: datadome })), true);
  assert.equal(isChallenge(probe({ status: 200, mitigated: "challenge" })), true);
});

test("robots.txt states", () => {
  assert.equal(robotsState(fetched(403)).label, "No robots.txt (403)");
  assert.equal(robotsState(fetched(503)).disallowAll, true);
  const limited = robotsState(fetched(429));
  assert.equal(limited.kind, "rate-limited");
  assert.equal(limited.disallowAll, undefined);
  assert.deepEqual(limited.disallowOperators, ["Google"]);
  const away = robotsState({ ok: false, error: "Failed to fetch", url: "", redirectsAway: true });
  assert.equal(away.kind, "elsewhere");
  assert.equal(away.disallowAll, undefined);
  assert.equal(robotsState({ ok: false, error: "Failed to fetch", url: "" }).disallowAll, true);
});

test("a robots.txt 429 blocks Google only", () => {
  const robotsInfo = robotsState(fetched(429));
  assert.equal(verdictFor(crawler("googlebot"), input({ robotsInfo })).robots.allowed, false);
  assert.equal(verdictFor(crawler("bingbot"), input({ robotsInfo })).robots.allowed, true);
});

test("a crawler's own successful request beats the browser fetch's error", () => {
  const raw = fetched(403);
  assert.equal(verdictFor(crawler("googlebot"), input({ raw })).label, "Page returns 403");
  const probes = new Map([["googlebot", probe({ status: 200 })]]);
  assert.equal(verdictFor(crawler("googlebot"), input({ raw, probes })).level, "ok");
});

test("a live request's X-Robots-Tag counts for that crawler", () => {
  const probes = new Map([["googlebot", probe({ xRobotsTag: "noindex" })]]);
  assert.equal(verdictFor(crawler("googlebot"), input({ probes })).label, "Crawlable, noindex");
});

test("Shap-User follows the * group", () => {
  const verdict = verdictFor(crawler("shap-user"), input({}));
  assert.deepEqual(crawler("shap-user").tokens, []);
  assert.equal(verdict.level, "ok");
});

test("Amzn-SearchBot follows other search bots when robots.txt doesn't list it", () => {
  const verdict = (text: string, overrides: Partial<VerdictInput> = {}) =>
    verdictFor(crawler("amzn-searchbot"), input({ robots: parseRobots(text), ...overrides }));
  const googlebot = "User-agent: *\nAllow: /\n\nUser-agent: Googlebot\nDisallow: /x\n";
  assert.equal(verdict(googlebot).robots.allowed, false);
  assert.equal(verdict(googlebot).robots.agent, "googlebot");
  assert.equal(verdict(googlebot.replace("Googlebot", "bingbot")).robots.agent, "bingbot");
  assert.equal(verdict(`${googlebot}\nUser-agent: Amzn-SearchBot\nAllow: /\n`).level, "ok");
  // The fallback is for robots.txt only: a googlebot meta tag isn't Amazon's.
  assert.equal(verdict("", { metaScopes: { googlebot: ["noindex"] } }).level, "ok");
});

test("snippet limits JavaScript adds count for crawlers that render", () => {
  const renderedMetaScopes = { "*": ["nosnippet"] };
  const google = verdictFor(crawler("googlebot"), input({ renderedMetaScopes }));
  assert.equal(google.label, "Crawlable, nosnippet");
  assert.ok(google.reasons.some((reason) => reason.startsWith("JavaScript adds a snippet limit")));
  assert.equal(verdictFor(crawler("oai-searchbot"), input({ renderedMetaScopes })).level, "ok");
  const inHtml = input({ metaScopes: renderedMetaScopes, renderedMetaScopes });
  assert.ok(
    !verdictFor(crawler("googlebot"), inHtml).reasons.some((reason) =>
      reason.startsWith("JavaScript adds"),
    ),
  );
});

test("a nosnippet page with noindex isn't said to rank", () => {
  const reasons = (list: string[]) =>
    verdictFor(crawler("googlebot"), input({ metaScopes: { "*": list } })).reasons.join(" ");
  assert.match(reasons(["nosnippet"]), /lets the page rank/);
  assert.doesNotMatch(reasons(["nosnippet", "noindex"]), /rank/);
});

test("codeSpan fences backticks inside the text", () => {
  assert.equal(codeSpan("Disallow: /a"), "`Disallow: /a`");
  assert.equal(codeSpan("Disallow: /a`b"), "``Disallow: /a`b``");
  assert.equal(codeSpan("`x"), "`` `x ``");
});

test("markdownText escapes links and new lines", () => {
  assert.equal(markdownText("[x](https://evil)\n# Hi"), "\\[x\\](https://evil) \\# Hi");
});

test("vocabulary coverage keeps two-character CJK words", () => {
  const text = "東京 大阪 京都";
  assert.equal(vocabularyCoverage(words(text), words(text)), 1);
  assert.equal(vocabularyCoverage([], words(text)), 0);
  assert.equal(vocabularyCoverage([], []), 1);
  assert.equal(vocabularyCoverage(words("hello world"), []), 1);
});
