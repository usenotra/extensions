import assert from "node:assert/strict";
import { test } from "node:test";
import { robotsNames } from "../src/utils/robots-names.ts";

const names = (text: string) =>
  robotsNames(text)
    .filter((part) => part.isName)
    .map((part) => part.text);

test("bot names are found on User-agent lines only", () => {
  assert.deepEqual(
    names(
      "# User-agent: x\nUser-agent: GPTBot # OpenAI\r\n useragent : ChatGPT Agent \nDisallow: /a",
    ),
    ["GPTBot", "ChatGPT Agent"],
  );
  assert.deepEqual(names("User-agent:\nUser-agent: # none\nUser-agent: *"), ["*"]);
});

test("splitting out the names never changes the text", () => {
  const text = "\uFEFFUser-agent: a\r\n\r\nUser-Agent:b#c\rAllow: /\nUser-agent: d  ";
  assert.equal(
    robotsNames(text)
      .map((part) => part.text)
      .join(""),
    text,
  );
});
