import { test } from "node:test";
import assert from "node:assert/strict";

await import("../src/constants.js");
await import("../src/robots.js");
await import("../src/analyze.js");

const { parse, check } = globalThis.NotraRobots;
const { parseXRobotsTag } = globalThis.NotraAnalyze;

const allowed = (text, tokens, url) => check(parse(text), tokens, url).allowed;

test("falls back to the * group", () => {
  const txt = "User-agent: *\nDisallow: /private\n";
  assert.equal(allowed(txt, ["gptbot"], "https://a.com/private/x"), false);
  assert.equal(allowed(txt, ["gptbot"], "https://a.com/public"), true);
});

test("a specific group replaces the * group", () => {
  const txt = "User-agent: *\nDisallow: /\n\nUser-agent: GPTBot\nAllow: /\n";
  assert.equal(allowed(txt, ["gptbot"], "https://a.com/x"), true);
  assert.equal(allowed(txt, ["claudebot"], "https://a.com/x"), false);
});

test("consecutive user-agent lines share a group and groups for one agent merge", () => {
  const txt =
    "User-agent: GPTBot\nUser-agent: ClaudeBot\nDisallow: /a\n\nUser-agent: claudebot\nDisallow: /b\n";
  assert.equal(allowed(txt, ["gptbot"], "https://a.com/a"), false);
  assert.equal(allowed(txt, ["claudebot"], "https://a.com/b"), false);
  assert.equal(allowed(txt, ["gptbot"], "https://a.com/b"), true);
});

test("longest match wins, allow wins ties", () => {
  const txt = "User-agent: *\nDisallow: /docs\nAllow: /docs/public\nDisallow: /x\nAllow: /x\n";
  assert.equal(allowed(txt, ["a"], "https://a.com/docs/private"), false);
  assert.equal(allowed(txt, ["a"], "https://a.com/docs/public/page"), true);
  assert.equal(allowed(txt, ["a"], "https://a.com/x"), true);
});

test("wildcards and end anchors", () => {
  const txt = "User-agent: *\nDisallow: /*.pdf$\nDisallow: /*?session=\n";
  assert.equal(allowed(txt, ["a"], "https://a.com/f/report.pdf"), false);
  assert.equal(allowed(txt, ["a"], "https://a.com/f/report.pdf?x=1"), true);
  assert.equal(allowed(txt, ["a"], "https://a.com/p?session=1"), false);
});

test("empty disallow allows everything, comments and BOM are ignored", () => {
  const txt = "﻿# hi\nUser-agent: * # all\nDisallow:\n";
  assert.equal(allowed(txt, ["a"], "https://a.com/anything"), true);
});

test("token fallback order (Applebot follows Googlebot)", () => {
  const txt = "User-agent: Googlebot\nDisallow: /g\n\nUser-agent: *\nDisallow: /\n";
  assert.equal(allowed(txt, ["applebot", "googlebot"], "https://a.com/page"), true);
  assert.equal(allowed(txt, ["applebot", "googlebot"], "https://a.com/g"), false);
});

test("robots.txt itself is always allowed and agent versions are ignored", () => {
  const txt = "User-agent: GPTBot/1.2\nDisallow: /\n";
  assert.equal(allowed(txt, ["gptbot"], "https://a.com/robots.txt"), true);
  assert.equal(allowed(txt, ["gptbot"], "https://a.com/"), false);
});

test("non-ASCII paths match percent-encoded URLs", () => {
  const txt = "User-agent: *\nDisallow: /café\n";
  assert.equal(allowed(txt, ["a"], "https://a.com/caf%c3%a9/menu"), false);
});

test("collects sitemaps, crawl-delay and content signals", () => {
  const robots = parse(
    "Sitemap: https://a.com/s.xml\nUser-agent: *\nContent-Signal: search=yes, ai-train=no\nCrawl-delay: 5\nAllow: /\n",
  );
  assert.deepEqual(robots.sitemaps, ["https://a.com/s.xml"]);
  assert.deepEqual(robots.groups[0].contentSignals, ["search=yes, ai-train=no"]);
  assert.equal(robots.groups[0].crawlDelay, "5");
});

test("X-Robots-Tag scopes directives to a crawler", () => {
  assert.deepEqual(parseXRobotsTag("noindex, googlebot: nofollow, max-snippet:0"), {
    "*": ["noindex"],
    googlebot: ["nofollow", "max-snippet:0"],
  });
  assert.deepEqual(parseXRobotsTag("max-snippet: 20, noai"), { "*": ["max-snippet: 20", "noai"] });
});
