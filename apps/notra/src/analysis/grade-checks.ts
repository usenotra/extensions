// The content grader's checks that run without a model, ported from Notra's dashboard grader
// (usenotra/notra: packages/geo-core/src/utils/content-grade-signals.ts). Each one is scored the
// same way; only the wording of a few fixes differs, to point at this extension's tabs.

import {
  answerSchemaTypes,
  articleSchemaTypes,
  checkGaps,
  englishOnlyChecks,
  fillerOpeningPhrases,
  fillerOpeningSentences,
  gradeLimits as limits,
  headingPattern,
  linkPattern,
  listOrTablePattern,
  sentenceEndPattern,
  statPattern,
  yearPattern,
} from "../constants/grade.ts";
import type { GradeCheck, GradeCriterionId, GradeInput, GradeSeverity } from "../types/grade.ts";
import {
  bodyLines,
  clip,
  paragraphsOf,
  plainText,
  round,
  sectionsOf,
  sentencesOf,
  wordsOf,
} from "../utils/grade-text.ts";

const msPerDay = 86_400_000;

interface CheckOptions {
  /** Replaces the wording in `checkGaps`; null when another failed check already says it. */
  readonly gap?: string | null | undefined;
  readonly value?: number | null;
  readonly target?: number | null;
  readonly fix?: string;
  readonly quote?: string | null;
  readonly severity?: GradeSeverity;
}

const check = (id: string, passed: boolean, options: CheckOptions = {}): GradeCheck => ({
  id,
  gap: passed || options.gap === null ? null : (options.gap ?? checkGaps[id] ?? null),
  passed,
  value: options.value ?? null,
  target: options.target ?? null,
  fix: passed ? null : (options.fix ?? null),
  quote: passed ? null : options.quote ? clip(plainText(options.quote)) : null,
  severity: options.severity ?? "medium",
});

// A fresh copy, so a global pattern's lastIndex never carries over between calls.
const matches = (pattern: RegExp, text: string) => new RegExp(pattern).test(text);

const isProseLine = (line: string) =>
  !headingPattern.test(line) && !listOrTablePattern.test(line) && !line.startsWith("```");

/** The first one or two opening sentences when they're scene-setting filler. */
const fillerOpening = (markdown: string): string | undefined => {
  const first = bodyLines(markdown)
    .map((line) => line.trim())
    .find((line) => line && isProseLine(line));
  if (!first) {
    return undefined;
  }
  const filler = first
    .split(sentenceEndPattern)
    .slice(0, fillerOpeningSentences)
    .filter((sentence) => {
      const normalized = sentence.toLowerCase().replace(/’/g, "'");
      return fillerOpeningPhrases.some((phrase) => normalized.includes(phrase));
    });
  return filler.length ? filler.join(" ") : undefined;
};

const answerFirst = (markdown: string): GradeCheck[] => {
  const opening = paragraphsOf(markdown)[0] ?? "";
  const openingWords = wordsOf(opening).length;
  const sections = sectionsOf(markdown).filter((section) => section.level === 2 && section.lead);
  const direct = sections.filter(
    (section) => wordsOf(section.lead ?? "").length <= limits.sectionLeadMaxWords,
  );
  const share = sections.length ? direct.length / sections.length : 1;
  const longest = sections
    .filter((section) => !direct.includes(section))
    .sort((left, right) => wordsOf(right.lead ?? "").length - wordsOf(left.lead ?? "").length)[0];
  const filler = fillerOpening(markdown);
  return [
    check("opening-direct", openingWords > 0 && openingWords <= limits.openingMaxWords, {
      value: openingWords,
      target: limits.openingMaxWords,
      fix: "Open with a two or three sentence answer to the main question.",
      quote: opening || null,
      gap: opening ? undefined : "no opening paragraph",
      severity: "high",
    }),
    check("opening-no-filler", !filler, {
      fix: "Delete this opener and start with the answer.",
      quote: filler ?? null,
      severity: "medium",
    }),
    check("sections-lead-with-answer", share >= limits.sectionLeadMinShare, {
      value: round(share),
      target: limits.sectionLeadMinShare,
      fix: "Start each section with one short paragraph that answers its heading.",
      quote: longest?.lead ?? null,
      severity: "medium",
    }),
  ];
};

const structure = (markdown: string, words: number): GradeCheck[] => {
  const sections = sectionsOf(markdown);
  const h2 = sections.filter((section) => section.level === 2).length;
  const questions = sections.filter((section) => /[?？؟]$/.test(section.heading.trim())).length;
  const wanted = Math.max(1, Math.floor(words / limits.wordsPerHeading));
  let skipped: string | null = null;
  let previous = 1;
  for (const section of sections) {
    if (section.level > previous + 1 && !skipped) {
      skipped = section.heading;
    }
    previous = section.level;
  }
  const lists = bodyLines(markdown).filter((line) => listOrTablePattern.test(line)).length;
  return [
    check("has-h2", h2 > 0, {
      value: h2,
      target: 1,
      fix: "Split the page into H2 sections named after the questions readers ask.",
      severity: "high",
    }),
    check("heading-density", sections.length >= wanted, {
      value: sections.length,
      target: wanted,
      fix: "Add a heading at least every 350 words so engines can quote one section on its own.",
      severity: "medium",
    }),
    check("question-headings", questions > 0, {
      value: questions,
      target: 1,
      fix: "Phrase at least one heading as the question a reader would type into an assistant.",
      severity: "low",
    }),
    check("heading-order", skipped === null, {
      fix: "Keep heading levels in order, so that every H3 sits under an H2.",
      quote: skipped,
      severity: "low",
    }),
    check("uses-lists-or-tables", lists > 0, {
      value: lists,
      target: 1,
      fix: "Turn steps, options or comparisons into a list or table that engines can quote.",
      severity: "low",
    }),
  ];
};

const evidence = (markdown: string, words: number): GradeCheck[] => {
  const stats = markdown.match(new RegExp(statPattern))?.length ?? 0;
  const sources = new Set(
    [...markdown.matchAll(new RegExp(linkPattern.source, "g"))].map(
      (match) => match[1] ?? match[0],
    ),
  ).size;
  const wantedStats = Math.max(
    limits.minStats,
    Math.round((words / 1000) * limits.minStatsPer1000Words),
  );
  const statParagraphs = paragraphsOf(markdown).filter((paragraph) =>
    matches(statPattern, paragraph),
  );
  const sourced = statParagraphs.filter((paragraph) => matches(linkPattern, paragraph));
  const unsourced = statParagraphs.find((paragraph) => !sourced.includes(paragraph));
  const share = statParagraphs.length ? sourced.length / statParagraphs.length : 0;
  return [
    check("has-statistics", stats >= wantedStats, {
      value: stats,
      target: wantedStats,
      fix: "Replace words like many or fast with specific numbers, such as prices, limits or dates.",
      severity: "high",
    }),
    check("has-sources", sources >= limits.minSources, {
      value: sources,
      target: limits.minSources,
      fix: "Link the primary source for each claim, such as docs, a study or a changelog.",
      severity: "high",
    }),
    check("stats-sourced", statParagraphs.length > 0 && share >= limits.statsSourcedShare, {
      value: round(share),
      target: limits.statsSourcedShare,
      fix: unsourced
        ? "Link the source right next to this figure."
        : "Give each figure you add a linked source next to it.",
      quote: unsourced ?? null,
      gap: unsourced ? undefined : null,
      severity: "medium",
    }),
  ];
};

const freshness = ({ markdown, page, now }: GradeInput): GradeCheck[] => {
  const year = now.getUTCFullYear();
  const years = [...markdown.matchAll(new RegExp(yearPattern.source, "g"))]
    .map((match) => Number(match[1]))
    .filter((value) => value <= year + 1);
  const newest = years.length ? Math.max(...years) : null;
  const staleLine =
    newest !== null && newest < year - limits.staleYears
      ? (bodyLines(markdown).find((line) => line.includes(String(newest))) ?? null)
      : null;
  const pageDate = page.dateModified ?? page.datePublished;
  const ageDays = pageDate ? Math.floor((now.getTime() - pageDate.getTime()) / msPerDay) : null;
  return [
    check("mentions-current-year", newest !== null && newest >= year - 1, {
      value: newest,
      target: year - 1,
      gap: staleLine === null ? undefined : null,
      fix: `Say when the facts were true, for example "as of ${year}", next to prices, versions and rankings.`,
      severity: "medium",
    }),
    check("no-stale-years", staleLine === null, {
      value: newest,
      fix: "Update or remove references that date the page by several years.",
      quote: staleLine?.trim() ?? null,
      gap: `no year in the text after ${newest}`,
      severity: "medium",
    }),
    check("has-updated-date", ageDays !== null && ageDays <= limits.freshDays, {
      value: ageDays,
      target: limits.freshDays,
      fix: "Show a visible last updated date and set dateModified in the page's structured data.",
      severity: "high",
    }),
  ];
};

const structuredData = ({ page, agentReadiness }: GradeInput): GradeCheck[] => {
  const types = page.schemaTypes.map((type) => type.toLowerCase());
  const checks = [
    check("json-ld-present", types.length > 0, {
      value: types.length,
      target: 1,
      fix: "Add JSON-LD structured data to the page template.",
      severity: "high",
    }),
    check(
      "article-schema",
      types.some((type) => articleSchemaTypes.has(type)),
      {
        gap: types.length ? undefined : null,
        fix: "Mark the page up as Article or BlogPosting with headline, author and dates.",
        severity: "medium",
      },
    ),
    check(
      "faq-or-howto-schema",
      types.some((type) => answerSchemaTypes.has(type)),
      {
        gap: types.length ? undefined : null,
        fix: "Mark question and answer sections up as FAQPage, or steps as HowTo.",
        severity: "low",
      },
    ),
    check("schema-date-modified", page.dateModified !== null, {
      gap: types.length ? undefined : null,
      fix: "Set dateModified in the structured data whenever the page changes.",
      severity: "medium",
    }),
  ];
  return agentReadiness === null
    ? checks
    : [
        ...checks,
        check("site-agent-readiness", agentReadiness >= limits.agentReadinessPass, {
          value: agentReadiness,
          target: limits.agentReadinessPass,
          fix: "Fix the failing checks on the Content, Signals and Markdown tabs so engines can crawl and read the page.",
          severity: "medium",
        }),
      ];
};

const readability = (markdown: string): GradeCheck[] => {
  const paragraphs = paragraphsOf(markdown);
  const sentences = sentencesOf(paragraphs);
  const lengths = sentences.map((sentence) => wordsOf(sentence).length);
  const average = lengths.length
    ? lengths.reduce((sum, value) => sum + value, 0) / lengths.length
    : 0;
  const longest = sentences
    .map((sentence, index) => ({ sentence, words: lengths[index] ?? 0 }))
    .sort((left, right) => right.words - left.words)[0];
  const longShare = lengths.length
    ? lengths.filter((value) => value > limits.longSentenceWords).length / lengths.length
    : 0;
  const longParagraphs = paragraphs.filter(
    (paragraph) => wordsOf(paragraph).length > limits.longParagraphWords,
  );
  const paragraphShare = paragraphs.length ? longParagraphs.length / paragraphs.length : 0;
  return [
    check("sentence-length", average <= limits.maxAvgSentenceWords, {
      value: round(average, 1),
      target: limits.maxAvgSentenceWords,
      fix: "Keep sentences to 15 to 20 words with one idea in each.",
      severity: "low",
    }),
    check("long-sentences", longShare <= limits.maxLongSentenceShare, {
      value: round(longShare),
      target: limits.maxLongSentenceShare,
      fix: "Split this sentence in two.",
      quote: longest?.sentence ?? null,
      severity: "low",
    }),
    check("paragraph-length", paragraphShare <= limits.maxLongParagraphShare, {
      value: round(paragraphShare),
      target: limits.maxLongParagraphShare,
      fix: "Break this paragraph up so each one makes a single point.",
      quote: longParagraphs[0] ?? null,
      severity: "low",
    }),
  ];
};

/** Every check that applies to the text's language, by criterion. */
export const gradeChecks = (
  input: GradeInput,
  words: number,
): Readonly<Record<GradeCriterionId, readonly GradeCheck[]>> => {
  const applying = (checks: readonly GradeCheck[]) =>
    input.english ? checks : checks.filter((item) => !englishOnlyChecks.has(item.id));
  return {
    answerFirst: applying(answerFirst(input.markdown)),
    structure: applying(structure(input.markdown, words)),
    evidence: applying(evidence(input.markdown, words)),
    freshness: applying(freshness(input)),
    structuredData: applying(structuredData(input)),
    readability: applying(readability(input.markdown)),
  };
};
