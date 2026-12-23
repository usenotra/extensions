import { test } from "node:test";
import assert from "node:assert/strict";
import { gradeChecks } from "../src/analysis/grade-checks.ts";
import {
  agentReadinessScore,
  contentGrade,
  gradeLetter,
  pickContent,
  type HtmlContent,
} from "../src/analysis/grade.ts";
import type { PageFacts } from "../src/types/checks.ts";
import type { ContentGrade, GradeInput } from "../src/types/grade.ts";
import type { PageData } from "../src/types/page.ts";
import { ungradedPage } from "../src/analysis/page-type.ts";
import { analyze } from "../src/analysis/analyze.ts";
import { gradeMarkdown, isEnglish } from "../src/utils/grade-text.ts";
import { extractContent } from "../src/utils/extract.ts";
import { parseHtml, sampleHtml } from "./dom.ts";
import { fetched, markdownFile, notFound, page } from "./fixtures.ts";

const now = new Date("2026-12-23T12:00:00Z");

const post = [
  "# How long does a mattress cover last?",
  "",
  "A mattress cover lasts 5 to 7 years with normal use, according to [the warranty terms](https://example.com/warranty). Wash it every 2 weeks to keep it fresh.",
  "",
  "## How often should you wash it?",
  "",
  "Wash it every 2 weeks at 30 degrees. That keeps 90% of allergens out, per [a 2026 study](https://example.org/study).",
  "",
  "- Use a mild detergent",
  "- Skip the dryer",
  "",
  "## When should you replace it?",
  "",
  "Replace it when the seams split or the fabric pills. As of 2026, a new one costs $120.",
].join("\n");

const facts = (overrides: Partial<PageFacts> = {}): PageFacts => ({
  title: "",
  h1: [],
  headingLevels: [],
  hasMain: true,
  hasNav: true,
  textLength: 1000,
  navLinks: [],
  internalPaths: [],
  labelledLinks: 0,
  genericLinks: [],
  controls: 0,
  unnamedControls: 0,
  inputs: 0,
  unlabeledInputs: 0,
  images: 0,
  imagesMissingAlt: 0,
  articleLike: true,
  hasDate: true,
  jsonLdBlocks: 1,
  jsonLdErrors: 0,
  jsonLd: [{ "@type": "BlogPosting", dateModified: "2026-11-01T00:00:00Z" }],
  meta: {},
  ...overrides,
});

const input = (markdown: string, overrides: Partial<GradeInput> = {}): GradeInput => ({
  markdown,
  page: { schemaTypes: ["BlogPosting"], dateModified: now, datePublished: null },
  english: true,
  agentReadiness: 90,
  now,
  ...overrides,
});

const passed = (checks: ReturnType<typeof gradeChecks>, id: string) =>
  Object.values(checks)
    .flat()
    .find((item) => item.id === id)?.passed;

const html = (markdown: string): HtmlContent => ({
  main: { markdown, title: "", root: "article", element: "article" },
  text: markdown,
});

const rendering = (markdown: string, overrides: Partial<PageData> = {}): PageData => {
  const base = page({});
  return page({
    rendered: { ...base.rendered, content: html(markdown).main },
    ...overrides,
  });
};

const noticesOf = (grade: ContentGrade) =>
  grade.kind === "graded" ? grade.notices.map((notice) => notice.kind) : grade.kind;

test("a direct, sourced, structured post passes the answer, structure and evidence checks", () => {
  const checks = gradeChecks(input(post), 120);
  for (const id of [
    "opening-direct",
    "opening-no-filler",
    "sections-lead-with-answer",
    "has-h2",
    "question-headings",
    "uses-lists-or-tables",
    "has-sources",
    "mentions-current-year",
    "no-stale-years",
    "has-updated-date",
    "article-schema",
  ]) {
    assert.equal(passed(checks, id), true, id);
  }
});

test("filler openers, stale years and skipped heading levels fail with the passage quoted", () => {
  const markdown = [
    "# Sleep",
    "",
    "In today's fast-paced world, sleep matters. Here is what we found in 2019.",
    "",
    "#### Deep sleep",
    "",
    "It helps.",
  ].join("\n");
  const checks = gradeChecks(input(markdown), 30);
  const filler = checks.answerFirst.find((item) => item.id === "opening-no-filler");
  assert.equal(filler?.passed, false);
  assert.match(filler?.quote ?? "", /In today's fast-paced world/);
  const stale = checks.freshness.find((item) => item.id === "no-stale-years");
  assert.equal(stale?.passed, false);
  assert.match(stale?.quote ?? "", /2019/);
  const order = checks.structure.find((item) => item.id === "heading-order");
  assert.equal(order?.quote, "Deep sleep");
});

test("Mintlify's agent preamble and frontmatter aren't graded", () => {
  const markdown = gradeMarkdown(
    [
      "---",
      "agent:",
      "  endpoint: https://example.com/search",
      "---",
      "",
      "> ## Documentation Index",
      "> Fetch the complete documentation index at: https://example.com/llms.txt",
      "",
      "# Quickstart",
      "",
      "> Deploy your docs in minutes.",
      "",
      "Body.",
    ].join("\n"),
  );
  assert.equal(markdown, "# Quickstart\n\nDeploy your docs in minutes.\n\nBody.");
});

test("the HTML is graded when it holds the page's text, even with a Markdown version", () => {
  const picked = pickContent(rendering(post, { markdown: markdownFile(post) }), html(post));
  assert.equal(picked.kind === "picked" && picked.source.kind, "html");
  assert.deepEqual(picked.kind === "picked" && picked.notices, []);
});

test("text that needs JavaScript is graded from Markdown, or not at all", () => {
  const shell = html("# Loading");
  assert.deepEqual(pickContent(rendering(post), shell), {
    kind: "unreadable",
    problem: "javascript",
  });
  const twin = pickContent(rendering(post, { markdown: markdownFile(post) }), shell);
  assert.equal(twin.kind === "picked" && twin.source.kind, "markdown-twin");
  assert.deepEqual(twin.kind === "picked" && twin.notices, [
    { kind: "markdown-only", problem: "javascript" },
  ]);
  const accepted = pickContent(
    rendering(post, { markdown: notFound, markdownAccept: markdownFile(post) }),
    shell,
  );
  assert.equal(accepted.kind === "picked" && accepted.source.kind, "markdown-accept");
  // HTML served as markdown, or a stub, doesn't count.
  const fake = markdownFile("<!doctype html><html><body>Not markdown</body></html>");
  assert.equal(
    pickContent(rendering(post, { markdown: fake, markdownAccept: markdownFile("# Hi") }), shell)
      .kind,
    "unreadable",
  );
});

test("HTML that couldn't be fetched isn't graded from the rendered page", () => {
  assert.deepEqual(pickContent(rendering(post), null), { kind: "unreadable", problem: "fetch" });
});

test("missing text and a different Markdown version are pointed out", () => {
  const half = post.slice(0, post.indexOf("- Use a mild"));
  const partial = pickContent(rendering(post), html(half));
  assert.equal(partial.kind === "picked" && partial.notices[0]?.kind, "partial-html");

  const extra = `${post}\n\n${Array.from({ length: 120 }, (_, i) => `agentword${i}`).join(" ")}`;
  const differs = pickContent(rendering(post, { markdown: markdownFile(extra) }), html(post));
  assert.deepEqual(differs.kind === "picked" && differs.notices, [
    { kind: "markdown-differs", longer: "markdown" },
  ]);
});

test("homepages, post lists, product and utility pages aren't graded", () => {
  const kind = (path: string, lang = "en", types: string[] = [], meta = {}) =>
    ungradedPage(
      `https://a.com${path}`,
      lang,
      facts({ jsonLd: types.map((type) => ({ "@type": type })), meta }),
    );
  assert.equal(kind("/"), "homepage");
  assert.equal(kind("/index.html"), "homepage");
  assert.equal(kind("/de/", "de"), "homepage");
  assert.equal(kind("/en-us"), "homepage");
  assert.equal(kind("/blog/", "en", ["Blog", "BlogPosting"]), "listing");
  assert.equal(kind("/blog/category/seo"), "listing");
  assert.equal(kind("/pricing"), "utility");
  assert.equal(kind("/shoes/runner", "en", ["Product", "Offer"]), "product");

  assert.equal(kind("/blog/shoes", "en", ["BlogPosting", "Product"]), null);
  assert.equal(kind("/runner", "en", ["Product"], { "og:type": "article" }), null);
  assert.equal(kind("/docs"), null);
  assert.equal(kind("/ai"), null);
  assert.equal(kind("/why-we-moved"), null);
});

test("language is read from the text, and English-only checks are skipped elsewhere", () => {
  // The sample is an English article on a page that says lang="de".
  const doc = parseHtml(sampleHtml("blog-with-related-posts"));
  assert.equal(isEnglish(extractContent(doc, "https://a.com/").markdown), true);

  const paragraph =
    "Ein Gewächshaus sollte tagsüber zwischen 18 und 24 Grad warm sein. Die meisten Pflanzen wachsen langsamer, wenn die Luft kälter ist, und nachts reichen ihnen zwölf Grad.";
  const german = `# Wie warm muss es sein?\n\n${paragraph}\n\n## Und im Winter?\n\n${paragraph}`;
  assert.equal(isEnglish(german), false);
  const grade = contentGrade({
    data: rendering(german, { url: "https://a.com/blog/warm" }),
    html: html(german),
    facts: facts(),
    agentReadiness: 90,
    now,
  });
  assert.deepEqual(noticesOf(grade), ["not-english"]);
  const ids =
    grade.kind === "graded" ? grade.criteria.flatMap((row) => row.checks).map((c) => c.id) : [];
  assert.equal(ids.includes("opening-direct"), true);
  assert.equal(ids.includes("has-statistics"), false);
  assert.equal(ids.includes("sentence-length"), false);
});

test("Japanese text is counted in words, not sentences", () => {
  const japanese =
    "温室は昼間十八度から二十四度に保ちます。夜は十二度まで下がっても大丈夫です。".repeat(4);
  const grade = contentGrade({
    data: rendering(japanese, { url: "https://a.com/blog/onshitsu" }),
    html: html(japanese),
    facts: facts(),
    agentReadiness: null,
    now,
  });
  assert.deepEqual(noticesOf(grade), ["not-english"]);
});

test("the whole report grades a post's HTML and refuses a client-rendered one", () => {
  const url = "https://a.com/blog/greenhouse";
  const served = sampleHtml("blog-with-related-posts");
  const content = extractContent(parseHtml(served), url);
  const report = (raw: string) => {
    const data = rendering(content.markdown, {
      url,
      raw: fetched(200, raw, { "content-type": "text/html" }),
    });
    return analyze(data, null).grade;
  };
  const graded = report(served);
  assert.equal(graded.kind === "graded" && graded.source.kind, "html");
  assert.deepEqual(noticesOf(graded), []);
  assert.deepEqual(report(sampleHtml("client-rendered")), {
    kind: "unreadable",
    problem: "javascript",
  });
});

test("the grade scores every criterion and lists fixes most severe first", () => {
  const grade = contentGrade({
    data: rendering(post, { url: "https://a.com/blog/covers" }),
    html: html(post),
    facts: facts(),
    agentReadiness: 90,
    now,
  });
  assert.equal(grade.kind, "graded");
  if (grade.kind !== "graded") {
    return;
  }
  assert.equal(grade.criteria.length, 6);
  assert.ok(grade.score >= 70, `score ${grade.score}`);
  assert.equal(grade.letter, gradeLetter(grade.score));
  const ranks = grade.fixes.map((item) => ["high", "medium", "low"].indexOf(item.severity));
  assert.deepEqual(
    ranks,
    [...ranks].sort((a, b) => a - b),
  );
});

test("a page with too little text isn't graded", () => {
  const grade = contentGrade({
    data: rendering("# Hi\n\nWelcome.", { url: "https://a.com/blog/hi" }),
    html: html("# Hi\n\nWelcome."),
    facts: facts(),
    agentReadiness: null,
    now,
  });
  assert.equal(grade.kind, "too-short");
});

test("agent readiness counts warnings as half and skips checks that didn't run", () => {
  const check = (level: "ok" | "warn" | "block" | null) => ({
    id: "x",
    label: "x",
    level,
    message: "",
  });
  assert.equal(agentReadinessScore([check("ok"), check("warn"), check(null)]), 75);
  assert.equal(agentReadinessScore([check(null)]), null);
});

test("one failed check doesn't repeat what another already says", () => {
  const bare = gradeChecks(
    input("# Sleep\n\nIt mattered in 2019.", {
      page: { schemaTypes: [], dateModified: null, datePublished: null },
    }),
    60,
  );
  const gaps = (id: keyof typeof bare) => bare[id].flatMap((item) => item.gap ?? []);
  assert.deepEqual(gaps("structuredData"), ["no structured data"]);
  assert.deepEqual(gaps("freshness"), [
    "no year in the text after 2019",
    "no update date from the past year",
  ]);
  assert.deepEqual(gaps("evidence"), ["too few specific numbers", "too few linked sources"]);
});
