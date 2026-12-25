import { test } from "node:test";
import assert from "node:assert/strict";
import { llmsReport } from "../src/analysis/llms.ts";
import type { LlmsCheck } from "../src/types/report.ts";
import { isMarkdownLink, listsPage, parseLlms } from "../src/utils/llms.ts";
import { fetched, page } from "./fixtures.ts";

const llmsFile = (text: string) =>
  fetched(200, text, { "content-type": "text/plain; charset=utf-8" });

const sample = `# Acme

> Acme makes rockets and the docs for them.

Some notes.

## Docs

- [Pricing](https://a.com/pricing.md): Plans and prices
- [Guide](/guide.md)
- not a link

## Optional

- [Blog](https://a.com/blog)
`;

const byId = (checks: readonly LlmsCheck[], id: LlmsCheck["id"]) =>
  checks.find((item) => item.id === id);

test("parseLlms reads the title, summary, sections and links", () => {
  const parsed = parseLlms(sample);
  assert.equal(parsed.title, "Acme");
  assert.equal(parsed.summary, "Acme makes rockets and the docs for them.");
  assert.deepEqual(
    parsed.sections.map((section) => [section.title, section.links.length]),
    [
      ["Docs", 2],
      ["Optional", 1],
    ],
  );
  assert.equal(parsed.sections[0]?.links[0]?.notes, "Plans and prices");
  assert.equal(parsed.invalidItems, 1);
});

test("parseLlms needs the # title first and skips code blocks", () => {
  const parsed = parseLlms("Intro\n# Late title\n```\n## Not a section\n- [x](/x)\n```\n");
  assert.equal(parsed.title, null);
  assert.equal(parsed.summary, null);
  assert.equal(parsed.sections.length, 0);
});

test("listsPage matches the page as HTML or as its markdown twin", () => {
  assert.ok(listsPage(["https://a.com/pricing.md"], "https://a.com/pricing"));
  assert.ok(listsPage(["/pricing/"], "https://a.com/pricing"));
  assert.ok(!listsPage(["https://b.com/pricing.md"], "https://a.com/pricing"));
  assert.ok(isMarkdownLink("https://a.com/x.md?v=1"));
  assert.ok(!isMarkdownLink("https://a.com/x"));
});

test("llmsReport checks a well-formed llms.txt and whether it lists the page", () => {
  const { index, full } = llmsReport(page({ llms: llmsFile(sample) }));
  assert.equal(index.found, true);
  assert.equal(byId(index.checks, "title")?.level, "ok");
  assert.equal(byId(index.checks, "summary")?.level, "ok");
  assert.equal(byId(index.checks, "links")?.level, "warn");
  assert.equal(byId(index.checks, "markdown")?.level, "ok");
  assert.equal(byId(index.checks, "page")?.level, "ok");
  assert.equal(byId(index.checks, "type")?.level, "ok");
  // llms-full.txt is optional, so its absence next to llms.txt is only a warning.
  assert.equal(full.found, false);
  assert.equal(full.checks[0]?.level, "warn");
});

test("llmsReport fails a file without a title and flags an HTML catch-all", () => {
  const noTitle = llmsReport(page({ llms: llmsFile("- [a](/a)\n") }));
  assert.equal(byId(noTitle.index.checks, "title")?.level, "block");
  assert.equal(byId(noTitle.index.checks, "page")?.level, "warn");

  const html = llmsReport(
    page({ llms: fetched(200, "<!doctype html><html></html>", { "content-type": "text/html" }) }),
  );
  assert.equal(html.index.found, false);
  assert.equal(html.index.checks.length, 1);
  assert.equal(html.full.checks[0]?.level, null);
});
