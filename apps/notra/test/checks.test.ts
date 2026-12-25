import { test } from "node:test";
import assert from "node:assert/strict";
import { agentFileStates } from "../src/analysis/agent-files.ts";
import { pageChecks } from "../src/analysis/page-checks.ts";
import { robotsState } from "../src/analysis/robots-state.ts";
import { schemaChecks } from "../src/analysis/schema-checks.ts";
import { signalsReport } from "../src/analysis/signals.ts";
import { siteChecks } from "../src/analysis/site-checks.ts";
import type { PageFacts } from "../src/types/checks.ts";
import type { FetchResult, LiveTest, PageData } from "../src/types/page.ts";
import type { Check } from "../src/types/report.ts";
import { jsonLdNodes } from "../src/utils/html.ts";
import { parseRobots } from "../src/utils/robots.ts";
import { fetched, notFound, origin, page } from "./fixtures.ts";

const facts = (overrides: Partial<PageFacts> = {}): PageFacts => ({
  title: "Pricing",
  h1: ["Pricing"],
  headingLevels: [1, 2, 2, 3],
  hasMain: true,
  hasNav: true,
  textLength: 2000,
  navLinks: ["/", "/docs", "/blog"],
  internalPaths: ["/", "/docs", "/blog", "/about", "/pricing"],
  labelledLinks: 20,
  genericLinks: [],
  controls: 22,
  unnamedControls: 0,
  inputs: 1,
  unlabeledInputs: 0,
  images: 2,
  imagesMissingAlt: 0,
  articleLike: false,
  hasDate: false,
  jsonLdBlocks: 0,
  jsonLdErrors: 0,
  jsonLd: [],
  meta: {},
  ...overrides,
});

const levelOf = <Id extends string>(checks: readonly Check<Id>[], id: Id) =>
  checks.find((item) => item.id === id)?.level;

test("a well-formed page passes the page checks", () => {
  const checks = pageChecks(facts(), ["/", "/docs", "/blog"]);
  assert.deepEqual(
    checks.map((item) => item.level),
    ["ok", "ok", "ok", "ok", null],
  );
});

test("page checks flag missing H1, vague links, JS-only nav and undated articles", () => {
  const checks = pageChecks(
    facts({
      h1: [],
      headingLevels: [2, 4],
      hasMain: false,
      genericLinks: ["Learn more", "Learn more", "Read more", "here"],
      labelledLinks: 10,
      articleLike: true,
    }),
    ["/", "/docs", "/pricing", "/changelog", "/careers"],
  );
  assert.equal(levelOf(checks, "structure"), "warn");
  assert.match(checks[0]!.message, /no H1/);
  assert.equal(levelOf(checks, "links"), "warn");
  assert.match(checks[1]!.message, /"Learn more"/);
  assert.equal(levelOf(checks, "nav"), "warn");
  assert.match(checks[2]!.message, /\/changelog/);
  assert.equal(levelOf(checks, "dates"), "block");
});

test("structured data checks read the brand entity and Open Graph", () => {
  const nodes = jsonLdNodes({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://a.com/#org",
        name: "A",
        logo: "https://a.com/logo.png",
        sameAs: ["https://x.com/a"],
      },
      { "@type": "Product", name: "Pro", brand: { "@id": "https://a.com/#org" } },
    ],
  });
  const checks = schemaChecks(
    facts({
      jsonLd: nodes,
      jsonLdBlocks: 1,
      meta: { "og:title": "A", "og:image": "https://a.com/og.png" },
    }),
    `${origin}/pricing`,
  );
  assert.equal(levelOf(checks, "json-ld"), "ok");
  assert.equal(levelOf(checks, "page-type"), "ok");
  assert.match(checks[1]!.message, /Product/);
  assert.equal(levelOf(checks, "entity"), "ok");
  assert.equal(levelOf(checks, "organization"), "warn");
  assert.match(checks[3]!.message, /contactPoint and address/);
  assert.equal(levelOf(checks, "open-graph"), "warn");
});

test("a page without JSON-LD fails, and the home page needs no content type", () => {
  const home = schemaChecks(facts(), `${origin}/`);
  assert.equal(levelOf(home, "json-ld"), "block");
  assert.equal(levelOf(home, "page-type"), null);
  assert.equal(levelOf(home, "entity"), "block");
});

const siteInput = (data: PageData, robotsText: string | null) => {
  const response = robotsText === null ? notFound : fetched(200, robotsText, {});
  const robotsInfo = robotsState(response);
  const robots = robotsText === null ? null : parseRobots(robotsText);
  const signals = signalsReport(data, robots, robotsInfo, [], {});
  return { data, robots, robotsInfo, signals, facts: facts(), liveTest: null };
};

test("robots.txt extensions and Content-Usage aren't errors", () => {
  const robots = parseRobots(
    "User-agent: *\nDisallow: /admin\nContent-Usage: train-ai=n\nHost: a.com\nNoise here\n",
  );
  assert.deepEqual(robots.groups[0]!.contentUsage, ["train-ai=n"]);
  assert.equal(robots.extensions.length, 1);
  assert.equal(robots.unknown.length, 1);

  const checks = siteChecks(
    siteInput(page({}), "User-agent: *\nDisallow: /admin\nContent-Usage: train-ai=n\n"),
  );
  assert.equal(levelOf(checks, "robots-valid"), "ok");
  assert.equal(levelOf(checks, "ai-usage"), "ok");
});

test("site checks catch soft 404s for unknown URLs and the page itself", () => {
  const data = page({
    notFound: fetched(200, "<html>Home</html>", { "content-type": "text/html" }),
    raw: fetched(200, "<title>Page not found</title>", { "content-type": "text/html" }),
  });
  const input = siteInput(data, null);
  const checks = siteChecks({
    ...input,
    facts: facts({ title: "Page not found", textLength: 30 }),
  });
  assert.equal(levelOf(checks, "robots-valid"), "warn");
  assert.equal(levelOf(checks, "ai-usage"), "warn");
  assert.equal(levelOf(checks, "https"), "ok");
  assert.equal(levelOf(checks, "not-found"), "block");
  assert.equal(levelOf(checks, "soft-404"), "block");
});

test("a real 404 with a Markdown body passes", () => {
  const checks = siteChecks(
    siteInput(
      page({
        notFound,
        notFoundMarkdown: fetched(404, "# Not found\n\nThis page doesn't exist.", {
          "content-type": "text/markdown",
        }),
      }),
      null,
    ),
  );
  assert.equal(levelOf(checks, "not-found"), "ok");
  assert.match(checks[3]!.message, /Markdown/);
});

test("the live test checks that http:// redirects to HTTPS", () => {
  const input = siteInput(page({}), null);
  const at = Date.now();
  const http = `${origin.replace("https:", "http:")}/`;
  const answered = (url: string, redirected: boolean): FetchResult => ({
    ok: true,
    status: 200,
    url,
    redirected,
    headers: {},
    text: "",
    bytes: 0,
    truncated: false,
    ms: 1,
  });
  const levelWith = (liveTest: LiveTest | null) => {
    const checks = siteChecks({ ...input, liveTest });
    return { level: levelOf(checks, "https"), message: checks[2]!.message };
  };

  const untested = levelWith(null);
  assert.equal(untested.level, "ok");
  assert.match(untested.message, /a live test also checks/);

  const redirected = levelWith({
    results: [],
    at,
    httpRedirect: { kind: "fetched", from: http, result: answered(`${origin}/`, true) },
  });
  assert.equal(redirected.level, "ok");
  assert.match(redirected.message, /redirects to HTTPS/);

  const plain = levelWith({
    results: [],
    at,
    httpRedirect: { kind: "fetched", from: http, result: answered(http, false) },
  });
  assert.equal(plain.level, "warn");
  assert.match(plain.message, /http:\/\/ answers 200 without redirecting/);

  const denied = levelWith({ results: [], at, httpRedirect: { kind: "denied" } });
  assert.equal(denied.level, "ok");
  assert.match(denied.message, /needs site access/);
});

test("agent files count only real responses, trying each path in order", () => {
  const json = (body: unknown) =>
    fetched(200, JSON.stringify(body), { "content-type": "application/json" });
  const states = agentFileStates(
    page({
      agentFiles: [
        { id: "a2a", results: [notFound, json({ name: "Agent", skills: [] })] },
        { id: "api-catalog", results: [fetched(200, "<!doctype html><p>Home", {})] },
        {
          id: "auth-md",
          results: [fetched(200, "# Auth\n\n" + "Register with OAuth. ".repeat(4), {}), notFound],
        },
      ],
    }),
  );
  const state = (id: string) => states.find((item) => item.id === id);
  assert.deepEqual(state("a2a"), {
    id: "a2a",
    label: "A2A agent card",
    found: true,
    path: "/.well-known/agent.json",
  });
  assert.equal(state("api-catalog")?.found, false);
  assert.equal(state("auth-md")?.found, true);
  assert.equal(state("ucp")?.found, false);
});
