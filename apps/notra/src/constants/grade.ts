// The content grader's criteria, checks and thresholds, ported from Notra's dashboard grader
// (usenotra/notra: packages/geo-core/src/constants/content-grade.ts and
// packages/writer/src/constants/helpful-content.ts) without its
// prompt coverage criterion, which needs AI answers.

import type { GradeCriterionId, GradeSeverity } from "../types/grade.ts";

export const gradeCriteria: readonly GradeCriterionId[] = [
  "answerFirst",
  "structure",
  "evidence",
  "freshness",
  "structuredData",
  "readability",
];

/** Relative weights: the overall score divides by their sum. */
export const gradeWeights: Readonly<Record<GradeCriterionId, number>> = {
  answerFirst: 15,
  structure: 15,
  evidence: 15,
  freshness: 10,
  structuredData: 10,
  readability: 5,
};

export const criterionLabels: Readonly<Record<GradeCriterionId, string>> = {
  answerFirst: "Answer first",
  structure: "Headings and structure",
  evidence: "Facts and sources",
  freshness: "Freshness",
  structuredData: "Structured data and agent readiness",
  readability: "Readability",
};

export const letterBands: ReadonlyArray<{ readonly min: number; readonly letter: string }> = [
  { min: 90, letter: "A" },
  { min: 80, letter: "B" },
  { min: 70, letter: "C" },
  { min: 60, letter: "D" },
  { min: 0, letter: "F" },
];

/** A criterion passes at this score and warns at `gradeWarnScore`, as on the dashboard. */
export const gradePassScore = 80;
export const gradeWarnScore = 60;

export const severityWeights: Readonly<Record<GradeSeverity, number>> = {
  high: 3,
  medium: 2,
  low: 1,
};

export const severityRank: Readonly<Record<GradeSeverity, number>> = {
  high: 0,
  medium: 1,
  low: 2,
};

export const severityLabels: Readonly<Record<GradeSeverity, string>> = {
  high: "High impact",
  medium: "Medium impact",
  low: "Low impact",
};

export const maxGradeFixes = 12;
export const minGradeWords = 50;
/** The most markdown graded, as on the dashboard. */
export const maxGradeChars = 60_000;

export const gradeLimits = {
  openingMaxWords: 60,
  sectionLeadMaxWords: 80,
  sectionLeadMinShare: 0.7,
  wordsPerHeading: 350,
  minStatsPer1000Words: 3,
  minStats: 2,
  minSources: 2,
  statsSourcedShare: 0.5,
  maxAvgSentenceWords: 22,
  longSentenceWords: 35,
  maxLongSentenceShare: 0.15,
  longParagraphWords: 120,
  maxLongParagraphShare: 0.1,
  staleYears: 2,
  freshDays: 365,
  agentReadinessPass: 70,
} as const;

/** What a failed check found. Each one completes "The page has …". */
export const checkGaps: Readonly<Record<string, string>> = {
  "opening-direct": `an opening paragraph over ${gradeLimits.openingMaxWords} words`,
  "opening-no-filler": "filler in the opening",
  "sections-lead-with-answer": `sections that open with over ${gradeLimits.sectionLeadMaxWords} words`,
  "has-h2": "no H2 sections",
  "heading-density": "too few headings for its length",
  "question-headings": "no heading phrased as a question",
  "heading-order": "skipped heading levels",
  "uses-lists-or-tables": "no lists or tables",
  "has-statistics": "too few specific numbers",
  "has-sources": "too few linked sources",
  "stats-sourced": "figures without a source next to them",
  "mentions-current-year": "no mention of a recent year",
  "no-stale-years": "only old years in the text",
  "has-updated-date": "no update date from the past year",
  "json-ld-present": "no structured data",
  "article-schema": "no Article or BlogPosting markup",
  "faq-or-howto-schema": "no FAQPage or HowTo markup",
  "schema-date-modified": "no dateModified",
  "site-agent-readiness": "too many failed checks on the other tabs",
  "sentence-length": `an average sentence over ${gradeLimits.maxAvgSentenceWords} words`,
  "long-sentences": `too many sentences over ${gradeLimits.longSentenceWords} words`,
  "paragraph-length": `too many paragraphs over ${gradeLimits.longParagraphWords} words`,
};

export const fillerOpeningPhrases: readonly string[] = [
  "in today's world",
  "in today's fast",
  "in today's digital",
  "in today's landscape",
  "in today's competitive",
  "in today's ever",
  "in the ever-changing",
  "in the ever-evolving",
  "in an ever-changing",
  "in an era of",
  "fast-paced world",
  "fast-moving world",
  "rapidly evolving",
  "has never been more important",
  "has never been more critical",
  "everything you need to know",
  "this guide covers",
  "in this article",
  "in this post, we",
  "let's dive in",
  "without further ado",
  "buckle up",
  "we packed a lot",
  "this was a big week",
  "it's been a busy week",
  "another week, another",
  "exciting times",
];

/** How many opening sentences are checked for filler. */
export const fillerOpeningSentences = 2;

export const articleSchemaTypes: ReadonlySet<string> = new Set([
  "article",
  "blogposting",
  "newsarticle",
  "techarticle",
  "report",
  "webpage",
]);

export const answerSchemaTypes: ReadonlySet<string> = new Set(["faqpage", "howto", "qapage"]);

export const modifiedMetaNames: readonly string[] = [
  "article:modified_time",
  "og:updated_time",
  "last-modified",
  "datemodified",
];

export const publishedMetaNames: readonly string[] = ["article:published_time", "datepublished"];

export const headingPattern = /^(#{1,6})\s+(.*)$/;
export const listOrTablePattern = /^\s*(?:[-*+]\s|\d+\.\s|\|)/;
export const sentenceSplitPattern = /(?<=[.!?])\s+(?=[\p{Lu}\d"“])/u;
export const sentenceEndPattern = /(?<=[.!?])\s+/;
export const statPattern =
  /(?:\d+(?:[.,]\d+)?\s?(?:%|percent|x\b|×|k\b|m\b|bn\b|million|billion|ms\b|s\b|gb\b|mb\b|hours?|days?|minutes?|users|customers)|[$€£]\s?\d|\b\d{1,3}(?:,\d{3})+\b)/giu;
export const linkPattern = /\[[^\]]+\]\((https?:\/\/[^)\s]+)\)|<https?:\/\/[^>]+>/g;
export const yearPattern = /\b(19\d{2}|20\d{2})\b/g;
export const wordPattern = /[\p{L}\p{N}'’]+/gu;
export const frontmatterPattern = /^---\n[\s\S]*?\n---\n?/;

/** Fewer characters than this and the extracted page has no main content worth grading. */
export const minExtractChars = 200;

/** Class names, ids and labels of page chrome the extraction leaves out. */
export const boilerplatePattern =
  /(?:^|[\s_-])(?:cookie|cookies|consent|gdpr|newsletter|subscribe|share|sharing|social|related|recommended|sidebar|breadcrumbs?|toc|table-of-contents|comments?|promo|advert|ads|popup|modal|skip-link|banner|announcement)(?:$|[\s_-])/i;

/** Class names of bylines and post dates, which aren't part of the answer a page gives. */
export const bylinePattern =
  /(?:^|[\s_-])(?:author|authors|byline|subline|post-meta|entry-meta|meta|date|dates|posted|published|reading-time|read-time|readtime|timestamp)(?:$|[\s_-])/i;

/** Bylines are short; a longer block with a matching name is content. */
export const maxBylineChars = 200;

/** Roles of page chrome the extraction leaves out. */
export const boilerplateRoles: ReadonlySet<string> = new Set([
  "navigation",
  "banner",
  "contentinfo",
  "complementary",
  "dialog",
  "alertdialog",
  "search",
]);

/** Elements the extraction never reads. */
export const extractSkippedTags: ReadonlySet<string> = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEMPLATE",
  "SVG",
  "IFRAME",
  "OBJECT",
  "CANVAS",
  "NAV",
  "FOOTER",
  "ASIDE",
  "FORM",
  "BUTTON",
  "SELECT",
  "INPUT",
  "TEXTAREA",
  "DIALOG",
  "VIDEO",
  "AUDIO",
  "IMG",
  "PICTURE",
]);

/** Elements that start a new block of text. */
export const extractBlockTags: ReadonlySet<string> = new Set([
  "P",
  "DIV",
  "SECTION",
  "ARTICLE",
  "MAIN",
  "HEADER",
  "BLOCKQUOTE",
  "FIGURE",
  "FIGCAPTION",
  "DL",
  "DT",
  "DD",
  "DETAILS",
  "SUMMARY",
  "HR",
  "ADDRESS",
]);

/** Below this share of the rendered content's words, the HTML counts as needing JavaScript. */
export const htmlUnreadableShare = 0.4;
/** Below this share, the grade warns that crawlers miss part of the page. */
export const htmlPartialShare = 0.8;
/** The HTML and the Markdown version should share at least this much of their vocabulary. */
export const markdownMatchShare = 0.6;

/** Checks that match English phrases or units, or use sentence lengths meant for English. */
export const englishOnlyChecks: ReadonlySet<string> = new Set([
  "opening-no-filler",
  "has-statistics",
  "stats-sourced",
  "sentence-length",
  "long-sentences",
]);

/** Function words that make up a large part of any English text and little of other languages. */
export const englishWords: ReadonlySet<string> = new Set([
  "the",
  "and",
  "of",
  "to",
  "that",
  "for",
  "with",
  "you",
  "is",
  "are",
  "this",
  "it",
  "on",
  "your",
]);
export const minEnglishShare = 0.1;

/** The last path segment of pages that list posts. */
export const listingPathPattern =
  /\/(?:blogs?|news|articles?|posts?|stories|insights|journal|press|resources)$/i;
/** Archives inside a blog: /blog/category/seo, /blog/page/2. */
export const archivePathPattern = /\/(?:category|categories|tags?|authors?|page|topics?)\/[^/]+$/i;
export const utilityPathPattern =
  /\/(?:pricing|plans|contact(?:-us)?|careers|jobs|login|log-in|signin|sign-in|signup|sign-up|cart|checkout|search)$/i;
export const productSchemaTypes: ReadonlySet<string> = new Set([
  "Product",
  "ProductGroup",
  "SoftwareApplication",
  "WebApplication",
  "MobileApplication",
]);
