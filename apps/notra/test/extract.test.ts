import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHtml, sampleHtml } from "./dom.ts";
import { extractContent } from "../src/utils/extract.ts";

const base = "https://a.com/blog/greenhouse";
const extract = (name: string) => extractContent(parseHtml(sampleHtml(name)), base);

test("a post is extracted without its byline, related posts, cookie banner and footer", () => {
  const { markdown, root, title } = extract("blog-with-related-posts");
  assert.equal(root, "main");
  assert.equal(title, "How warm should a greenhouse be?");
  assert.match(markdown, /^# How warm should a greenhouse be\?\n\nKeep a greenhouse between/);
  assert.doesNotMatch(markdown, /Author|February|2026|Read more|Tomatoes|cookies|Copyright|script/);
});

test("lists keep their nesting and links become absolute", () => {
  const { markdown } = extract("blog-with-related-posts");
  assert.match(
    markdown,
    /- Water in the morning\n {2}- Never on the leaves\n- Keep the door open\n\n/,
  );
  assert.match(markdown, /\[shade guide\]\(https:\/\/a\.com\/guides\/shade\)/);
});

test("a docs page starts at its title and keeps buttons that are part of the text", () => {
  const { markdown, root, element } = extract("docs-page");
  assert.equal(root, "article");
  assert.equal(element, "article.folium");
  assert.match(markdown, /^# Quickstart\n\nInstall the package/);
  assert.match(markdown, /settings in your repository\./);
  assert.match(markdown, /### Can I change plans later\?/);
  assert.doesNotMatch(markdown, /Get started|Copy page|On this page|sidebar/);
});

test("code and tables are written as markdown", () => {
  const { markdown } = extract("docs-page");
  assert.match(markdown, /```\nnpm install example\nnpx example init\n```/);
  assert.match(
    markdown,
    /\| Plan \| Checks \|\n\| --- \| --- \|\n\| Free \| 100 \\\| month \|\n\| Team \| 5,000 \|/,
  );
  assert.match(markdown, /`example upgrade`/);
});

test("content React streams in a hidden container counts, other hidden content doesn't", () => {
  const { markdown } = extract("streamed");
  assert.match(markdown, /Keep a greenhouse between/);
  assert.doesNotMatch(markdown, /hidden menu|\$RC/);
});

test("a client-rendered page has no text in its HTML", () => {
  assert.equal(extract("client-rendered").markdown, "# How warm should a greenhouse be?");
});

test("on a page of post cards, no single card counts as the article", () => {
  const card = (n: number) =>
    `<article><h2>Post ${n}</h2><p>${`Words of post number ${n}. `.repeat(12)}</p></article>`;
  const { root } = extractContent(
    parseHtml(`<body><main>${[1, 2, 3, 4].map(card).join("")}</main></body>`),
    base,
  );
  assert.equal(root, "main");
});
