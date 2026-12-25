import assert from "node:assert/strict";
import { test } from "node:test";
import { highlightRobots } from "../src/utils/robots-highlight.ts";

test("robots.txt is split into fields, values and comments", () => {
  assert.deepEqual(highlightRobots("User-Agent: * # all\nDisallow: /x\nnot a rule"), [
    { kind: "agent", text: "User-Agent:" },
    { kind: "plain", text: " * " },
    { kind: "comment", text: "# all" },
    { kind: "plain", text: "\n" },
    { kind: "disallow", text: "Disallow:" },
    { kind: "plain", text: " /x" },
    { kind: "plain", text: "\n" },
    { kind: "plain", text: "not a rule" },
  ]);
});

test("highlighting never changes the text", () => {
  const text = "# a\r\n\r\nAllow : /*?x=1$\n  Sitemap: https://a.com/s.xml\r<b>:</b>\n";
  assert.equal(
    highlightRobots(text)
      .map((token) => token.text)
      .join(""),
    text,
  );
});
