import assert from "node:assert/strict";
import { test } from "node:test";
import { groupAccess, robotsBlocks } from "../src/utils/robots-blocks.ts";
import { parseRobots } from "../src/utils/robots.ts";

const access = (rules: string) =>
  groupAccess(parseRobots(`User-agent: *\n${rules}`).groups[0]?.rules ?? []).label;

test("a file is split into its groups and the lines between them", () => {
  const blocks = robotsBlocks(
    [
      "# Hello",
      "",
      "User-agent: GPTBot # OpenAI",
      "",
      "User-agent: CCBot",
      "Disallow: /",
      "",
      "# Everyone",
      "User-agent: *",
      "Disallow: /admin",
      "",
      "Sitemap: https://a.com/sitemap.xml",
      "",
    ].join("\n"),
  );
  assert.deepEqual(blocks, [
    { kind: "text", lines: [{ kind: "line", line: 1, text: "# Hello" }] },
    {
      kind: "group",
      agents: [
        { kind: "agent", line: 3, value: "GPTBot" },
        { kind: "agent", line: 5, value: "CCBot" },
      ],
      lines: [{ kind: "line", line: 6, text: "Disallow: /" }],
      access: { level: "block", label: "Blocked" },
    },
    { kind: "text", lines: [{ kind: "line", line: 8, text: "# Everyone" }] },
    {
      kind: "group",
      agents: [{ kind: "agent", line: 9, value: "*" }],
      lines: [{ kind: "line", line: 10, text: "Disallow: /admin" }],
      access: { level: "warn", label: "Partly blocked" },
    },
    {
      kind: "text",
      lines: [{ kind: "line", line: 12, text: "Sitemap: https://a.com/sitemap.xml" }],
    },
  ]);
});

test("every line that isn't blank is kept", () => {
  const text =
    "\uFEFFUser-agent: a\r\n# note\r\nDisallow:\r\nnot a rule\rUseragent: b\nCrawl-delay: 5\nHost: a.com";
  const kept = robotsBlocks(text).flatMap((block) => [
    ...(block.kind === "group" ? block.agents.map(({ line }) => line) : []),
    ...block.lines.map(({ line }) => line),
  ]);
  assert.deepEqual(kept, [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(robotsBlocks("\n\n"), []);
});

test("a group's rules are summed up for the whole site", () => {
  assert.equal(access("Disallow:"), "Allowed");
  assert.equal(access("Allow: /"), "Allowed");
  assert.equal(access("Disallow: /"), "Blocked");
  assert.equal(access("Disallow: /*"), "Blocked");
  assert.equal(access("Disallow: /\nAllow: /blog"), "Mostly blocked");
  assert.equal(access("Disallow: /\nAllow: /"), "Allowed");
  assert.equal(access("Allow: /\nDisallow: /admin"), "Partly blocked");
});
