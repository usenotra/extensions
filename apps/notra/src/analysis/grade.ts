// Scores how well an article or docs page suits AI answer engines, the way Notra's dashboard grader
// does (usenotra/notra: packages/geo-core/src/utils/content-grade-score.ts), from the checks that
// need no model.

import {
  criterionLabels,
  gradeCriteria,
  gradeWeights,
  htmlPartialShare,
  htmlUnreadableShare,
  letterBands,
  markdownMatchShare,
  maxGradeChars,
  maxGradeFixes,
  minGradeWords,
  modifiedMetaNames,
  publishedMetaNames,
  severityRank,
  severityWeights,
} from "../constants/grade.ts";
import type { PageFacts } from "../types/checks.ts";
import type { Level } from "../types/crawler.ts";
import type {
  ContentGrade,
  ExtractedContent,
  GradeCheck,
  GradeCriterion,
  GradeFix,
  GradeNotice,
  GradePageMeta,
  GradePick,
  GradeSource,
  HtmlProblem,
} from "../types/grade.ts";
import type { FetchResult, PageData } from "../types/page.ts";
import type { Check } from "../types/report.ts";
import { nodeTypes } from "../utils/html.ts";
import {
  gradeMarkdown,
  isEnglish,
  plainText,
  stripFrontmatter,
  wordsOf,
} from "../utils/grade-text.ts";
import { isHtmlDocument, isMarkdownType } from "../utils/markdown.ts";
import { vocabularyCoverage, words } from "../utils/text.ts";
import { gradeChecks } from "./grade-checks.ts";
import { ungradedPage } from "./page-type.ts";

const clampScore = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

const checksScore = (checks: readonly GradeCheck[]): number => {
  if (!checks.length) {
    return 100;
  }
  const total = checks.reduce((sum, item) => sum + severityWeights[item.severity], 0);
  const passed = checks
    .filter((item) => item.passed)
    .reduce((sum, item) => sum + severityWeights[item.severity], 0);
  return clampScore((passed / total) * 100);
};

export const gradeLetter = (score: number): string =>
  letterBands.find((band) => score >= band.min)?.letter ?? "F";

const parseDate = (value: unknown): Date | null => {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const latest = (dates: readonly (Date | null)[]): Date | null =>
  dates.reduce<Date | null>(
    (newest, date) => (date && (!newest || date > newest) ? date : newest),
    null,
  );

/** Schema types and dates from the raw HTML's JSON-LD and meta tags, as crawlers read them. */
export const gradePageMeta = (facts: PageFacts): GradePageMeta => ({
  schemaTypes: facts.jsonLd.flatMap(nodeTypes),
  dateModified: latest([
    ...facts.jsonLd.map((node) => parseDate(node["dateModified"])),
    ...modifiedMetaNames.map((name) => parseDate(facts.meta[name])),
  ]),
  datePublished: latest([
    ...facts.jsonLd.map((node) => parseDate(node["datePublished"])),
    ...publishedMetaNames.map((name) => parseDate(facts.meta[name])),
  ]),
});

const levelPoints: Readonly<Record<Level, number>> = { ok: 1, warn: 0.5, block: 0 };

/**
 * The extension's stand-in for Notra's Agent readiness score: the share of its own page, site and
 * markdown checks that pass, with warnings counting half. Checks that didn't run are left out.
 */
export const agentReadinessScore = (checks: readonly Check<string>[]): number | null => {
  const levels = checks.flatMap((item) => (item.level ? [item.level] : []));
  return levels.length
    ? clampScore((levels.reduce((sum, level) => sum + levelPoints[level], 0) / levels.length) * 100)
    : null;
};

/** A response's body when it's a markdown document worth grading. */
const markdownBody = (response: FetchResult): string | null =>
  response.ok &&
  response.status === 200 &&
  isMarkdownType(response.headers["content-type"]) &&
  !isHtmlDocument(response.text) &&
  wordsOf(stripFrontmatter(response.text)).length >= minGradeWords
    ? response.text
    : null;

const markdownVersion = (
  data: PageData,
): { readonly source: GradeSource; readonly markdown: string } | null => {
  const twin = markdownBody(data.markdown);
  if (twin !== null) {
    return { source: { kind: "markdown-twin", url: data.markdown.url }, markdown: twin };
  }
  const accepted = markdownBody(data.markdownAccept);
  return accepted === null
    ? null
    : {
        source: { kind: "markdown-accept", url: data.markdownAccept.url },
        markdown: accepted,
      };
};

const vocabularyOf = (markdown: string) => words(plainText(gradeMarkdown(markdown)));

/** The raw HTML's main content and all its text; null when the HTML couldn't be fetched. */
export interface HtmlContent {
  readonly main: ExtractedContent;
  readonly text: string;
}

/**
 * What to grade. Most AI crawlers read the HTML and run no JavaScript, so that's graded whenever
 * it holds the page's content. The Markdown version is the fallback; the rendered page is only
 * compared, never graded.
 */
export const pickContent = (data: PageData, html: HtmlContent | null): GradePick => {
  const version = markdownVersion(data);
  const rendered = vocabularyOf(data.rendered.content.markdown);
  // Against all of the HTML's text, so picking another container than the rendered page did
  // doesn't read as missing content.
  const share =
    html && rendered.length >= minGradeWords ? vocabularyCoverage(words(html.text), rendered) : 1;
  const problem: HtmlProblem | null = !html
    ? "fetch"
    : share < htmlUnreadableShare
      ? "javascript"
      : null;

  if (!html || problem) {
    return version
      ? {
          kind: "picked",
          ...version,
          notices: [{ kind: "markdown-only", problem: problem ?? "fetch" }],
        }
      : { kind: "unreadable", problem: problem ?? "fetch" };
  }

  const notices: GradeNotice[] = [];
  if (share < htmlPartialShare) {
    notices.push({ kind: "partial-html", share });
  }
  if (version) {
    const left = vocabularyOf(html.main.markdown);
    const right = vocabularyOf(version.markdown);
    const htmlHas = vocabularyCoverage(left, right);
    const markdownHas = vocabularyCoverage(right, left);
    if (Math.min(htmlHas, markdownHas) < markdownMatchShare) {
      notices.push({
        kind: "markdown-differs",
        longer: htmlHas < markdownHas ? "markdown" : "html",
      });
    }
  }
  const { root, element, markdown } = html.main;
  return { kind: "picked", source: { kind: "html", root, element }, markdown, notices };
};

export interface GradeOptions {
  readonly data: PageData;
  readonly html: HtmlContent | null;
  readonly facts: PageFacts;
  readonly agentReadiness: number | null;
  readonly now: Date;
}

export const contentGrade = ({
  data,
  html,
  facts,
  agentReadiness,
  now,
}: GradeOptions): ContentGrade => {
  const page = ungradedPage(data.url, data.rendered.lang, facts);
  if (page) {
    return { kind: "not-article", page };
  }
  const picked = pickContent(data, html);
  if (picked.kind === "unreadable") {
    return picked;
  }
  const markdown = gradeMarkdown(picked.markdown).slice(0, maxGradeChars);
  const count = wordsOf(markdown).length;
  if (count < minGradeWords) {
    return { kind: "too-short", source: picked.source, words: count, markdown };
  }

  const english = isEnglish(markdown);
  const notices: readonly GradeNotice[] = english
    ? picked.notices
    : [...picked.notices, { kind: "not-english" }];
  const checks = gradeChecks(
    { markdown, page: gradePageMeta(facts), english, agentReadiness, now },
    count,
  );
  const criteria: GradeCriterion[] = gradeCriteria.map((id) => ({
    id,
    label: criterionLabels[id],
    weight: gradeWeights[id],
    score: checksScore(checks[id]),
    checks: checks[id],
  }));

  const totalWeight = criteria.reduce((sum, row) => sum + row.weight, 0);
  const score = clampScore(
    criteria.reduce((sum, row) => sum + row.score * row.weight, 0) / totalWeight,
  );

  const fixes: GradeFix[] = criteria
    .flatMap((row) =>
      row.checks.flatMap((item) =>
        !item.passed && item.fix
          ? [
              {
                id: `${row.id}:${item.id}`,
                criterion: row.id,
                severity: item.severity,
                fix: item.fix,
                quote: item.quote,
              },
            ]
          : [],
      ),
    )
    .sort(
      (left, right) =>
        severityRank[left.severity] - severityRank[right.severity] ||
        gradeWeights[right.criterion] - gradeWeights[left.criterion],
    )
    .slice(0, maxGradeFixes);

  return {
    kind: "graded",
    source: picked.source,
    notices,
    score,
    letter: gradeLetter(score),
    words: count,
    criteria,
    fixes,
    markdown,
  };
};
