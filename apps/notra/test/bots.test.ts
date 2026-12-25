import assert from "node:assert/strict";
import { test } from "node:test";
import { otherBots } from "../src/constants/bots.ts";
import { crawlers } from "../src/constants/crawlers.ts";
import { findBot } from "../src/utils/bots.ts";

test("bots are found by the name robots.txt uses, with or without a version", () => {
  const operator = (value: string) => findBot(value)?.operator;
  assert.equal(operator("GPTBot"), "OpenAI");
  assert.equal(operator("ChatGPT Agent"), "OpenAI");
  assert.equal(operator("AhrefsBot/7.0"), "Ahrefs");
  assert.equal(operator("Brightbot 1.0"), "Bright Data");
  assert.equal(operator("archive.org_bot"), "Internet Archive");
  assert.equal(operator("Baiduspider-image"), "Baidu");
  assert.equal(findBot("SomeNewBot"), null);
  assert.equal(findBot(""), null);
});

test("a crawler that falls back to Googlebot's rules doesn't take its name", () => {
  assert.equal(findBot("googlebot")?.name, "Googlebot");
  assert.equal(findBot("bingbot")?.name, "Bingbot");
  assert.equal(findBot("applebot")?.name, "Applebot");
  assert.equal(findBot("tavily")?.name, "Tavily");
});

test("every bot name is lowercase and listed once", () => {
  const checked = crawlers.flatMap((crawler) => [...crawler.tokens, crawler.name.toLowerCase()]);
  const tokens = otherBots.flatMap((bot) => bot.tokens);
  assert.deepEqual(
    tokens.filter((token, index) => tokens.indexOf(token) !== index || checked.includes(token)),
    [],
  );
  assert.deepEqual(
    otherBots.filter((bot) => bot.tokens.some((token) => token !== token.toLowerCase())),
    [],
  );
});
