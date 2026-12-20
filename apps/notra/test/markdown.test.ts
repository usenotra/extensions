import { test } from "node:test";
import assert from "node:assert/strict";
import { markdownReport } from "../src/analysis/markdown.ts";
import type { PageData, ProbeResult } from "../src/types/page.ts";
import type { MarkdownCheck, MarkdownInput } from "../src/types/report.ts";
import {
  frontmatterTitle,
  isHtmlDocument,
  linkTargets,
  markdownTitle,
  toMarkdownPath,
  toPagePath,
  varies,
} from "../src/utils/markdown.ts";

import { fetched, markdownFile, origin, page } from "./fixtures.ts";

const agentProbe = (contentType: string, head: string): ProbeResult => ({
  id: "chatgpt-user",
  ok: true,
  status: 200,
  url: `${origin}/pricing`,
  redirected: false,
  bytes: head.length,
  textLength: head.length,
  title: "",
  head,
  mitigated: "",
  xRobotsTag: "",
  contentType,
  ms: 5,
});

const run = (data: PageData, agents: MarkdownInput["agents"] = null) =>
  markdownReport({ data, pageHeading: "Pricing", agents });

const byId = (checks: readonly MarkdownCheck[], id: MarkdownCheck["id"]) =>
  checks.find((item) => item.id === id);

test("markdown paths match Agentside's", () => {
  assert.equal(toMarkdownPath("/pricing"), "/pricing.md");
  assert.equal(toMarkdownPath("/docs/"), "/docs.md");
  assert.equal(toMarkdownPath("/"), "/index.md");
  assert.equal(toMarkdownPath("/a.md"), "/a.md");
  assert.equal(toPagePath("/index.md"), "/");
  assert.equal(toPagePath("/docs/intro.md"), "/docs/intro");
});

test("Link headers, Vary and HTML detection", () => {
  assert.deepEqual(
    linkTargets(
      '</pricing.md>; rel="alternate"; type="text/markdown", </x>; rel=canonical',
      "alternate",
    ),
    ["/pricing.md"],
  );
  assert.deepEqual(linkTargets("</x>; rel=canonical", "alternate"), []);
  assert.equal(varies("Accept, User-Agent", "user-agent"), true);
  assert.equal(varies("*", "Accept"), true);
  assert.equal(varies("Accept-Encoding", "Accept"), false);
  assert.equal(isHtmlDocument("﻿<!-- x -->\n<!DOCTYPE html><html>"), true);
  assert.equal(isHtmlDocument("# Pricing\n\n<div>inline</div>"), false);
});

test("markdown headings skip code fences and read frontmatter", () => {
  assert.equal(markdownTitle("```\n# not this\n```\n# Pricing ##"), "Pricing");
  assert.equal(markdownTitle("No heading here"), undefined);
  assert.equal(frontmatterTitle('---\ntitle: "Pricing"\n---\nBody'), "Pricing");
});

test("a site without markdown gets warnings, not failures", () => {
  const report = run(page({}));
  assert.equal(report.served, false);
  assert.deepEqual(
    report.checks.map((item) => [item.id, item.level]),
    [
      ["markdown", "warn"],
      ["accept", "warn"],
      ["agent", null],
    ],
  );
  assert.match(byId(report.checks, "markdown")?.message ?? "", /returns 404 text\/html/);
});

test("a full Agentside setup passes every check", () => {
  const body = "# Pricing\n\nPlans.";
  const report = run(
    page({
      raw: fetched(200, "<!doctype html><h1>Pricing</h1>", {
        "content-type": "text/html",
        link: '</pricing.md>; rel="alternate"; type="text/markdown"',
        vary: "Accept, User-Agent",
      }),
      markdown: markdownFile(body, {
        link: '</pricing>; rel="canonical"',
        "x-markdown-tokens": "12",
      }),
      markdownAccept: markdownFile(body),
    }),
    [{ name: "ChatGPT-User", probe: agentProbe("text/markdown", body) }],
  );
  assert.equal(report.served, true);
  assert.equal(report.tokens, 12);
  assert.deepEqual(
    report.checks.map((item) => [item.id, item.level]),
    [
      ["markdown", "ok"],
      ["accept", "ok"],
      ["agent", "ok"],
      ["alternate", "ok"],
      ["canonical", "ok"],
      ["vary", "ok"],
      ["heading", "ok"],
    ],
  );
});

test("negotiating markdown without Vary: Accept fails, and other gaps warn", () => {
  const report = run(
    page({
      markdown: markdownFile("# Plans"),
      markdownAccept: markdownFile("# Pricing"),
    }),
  );
  assert.equal(byId(report.checks, "vary")?.level, "block");
  assert.equal(byId(report.checks, "accept")?.level, "warn");
  assert.equal(byId(report.checks, "alternate")?.level, "warn");
  assert.equal(byId(report.checks, "canonical")?.level, "warn");
  assert.match(byId(report.checks, "heading")?.message ?? "", /differs/);
});

test("a Vary header written by Next.js isn't a failure, unless it already covers Accept", () => {
  const nextVary =
    "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch";
  const varyOf = (vary: string) =>
    byId(
      run(
        page({
          raw: fetched(200, "<!doctype html><h1>Pricing</h1>", {
            "content-type": "text/html",
            vary,
          }),
          markdownAccept: markdownFile("# Pricing"),
        }),
      ).checks,
      "vary",
    );
  const limited = varyOf(nextVary);
  assert.equal(limited?.level, null);
  assert.equal(limited?.status, "Info");
  assert.match(limited?.hint ?? "", /Next\.js/);
  assert.equal(varyOf(`Accept, User-Agent, ${nextVary}`)?.level, "ok");
  assert.equal(varyOf("Accept-Encoding")?.level, "block");
});

test("an HTML page served as markdown and an empty twin fail once markdown is served", () => {
  const html = run(
    page({
      markdown: markdownFile("<!doctype html><html></html>"),
      markdownAccept: markdownFile("# Pricing"),
    }),
  );
  assert.equal(byId(html.checks, "markdown")?.level, "block");
  assert.match(byId(html.checks, "markdown")?.message ?? "", /with an HTML document/);

  const empty = run(page({ markdown: markdownFile("  \n") }));
  assert.equal(byId(empty.checks, "markdown")?.level, "block");
  assert.equal(empty.served, false);
});

test("the live test shows which AI crawlers get markdown", () => {
  const report = run(page({}), [
    { name: "ChatGPT-User", probe: agentProbe("text/markdown", "# Pricing") },
    { name: "GPTBot", probe: agentProbe("text/html", "<!doctype html><html>") },
  ]);
  const agent = byId(report.checks, "agent");
  assert.equal(agent?.level, "ok");
  assert.match(agent?.message ?? "", /1 of 2 AI crawlers get markdown at \/pricing: ChatGPT-User/);
  assert.equal(report.served, true);
});
