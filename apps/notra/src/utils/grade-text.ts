// Markdown helpers for the content grader, ported from Notra's grader
// (usenotra/notra: packages/geo-core/src/utils/content-grade-signals.ts, content-grade-passage.ts
// and packages/writer/src/utils/helpful-content-signals.ts).

import {
  englishWords,
  frontmatterPattern,
  headingPattern,
  listOrTablePattern,
  minEnglishShare,
  sentenceSplitPattern,
  wordPattern,
} from "../constants/grade.ts";
import type { GradeSection } from "../types/grade.ts";
import { words } from "./text.ts";

// Scripts written without spaces, where the word pattern would count a sentence as one word.
const unspaced = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;

export const wordsOf = (text: string): string[] =>
  unspaced.test(text)
    ? words(text.toLowerCase())
    : (text.toLowerCase().match(wordPattern) ?? []).map((word) => word.replace(/’/g, "'"));

/**
 * Whether the text is English, judged by its function words: a page's `lang` often describes the
 * site's menus instead of the article.
 */
export const isEnglish = (markdown: string): boolean => {
  const all = paragraphsOf(markdown).flatMap((paragraph) => wordsOf(plainText(paragraph)));
  const common = all.filter((word) => englishWords.has(word)).length;
  return common >= all.length * minEnglishShare;
};

export const stripFrontmatter = (markdown: string): string =>
  markdown.replace(/^﻿/, "").replace(frontmatterPattern, "");

const isQuoteLine = (line: string) => /^\s*>/.test(line);

/**
 * The markdown the grader reads: no frontmatter, no agent notes quoted before the title (Mintlify
 * puts its llms.txt pointer there), and blockquotes read as plain text.
 */
export const gradeMarkdown = (markdown: string): string => {
  const lines = stripFrontmatter(markdown).replace(/\r\n?/g, "\n").split("\n");
  const title = lines.findIndex((line) => /^#\s/.test(line));
  const preamble = title > 0 ? lines.slice(0, title) : [];
  const body =
    preamble.length && preamble.every((line) => !line.trim() || isQuoteLine(line))
      ? lines.slice(title)
      : lines;
  return body
    .map((line) => line.replace(/^\s*>\s?/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
};

export const bodyLines = (markdown: string): string[] => markdown.split("\n");

const isProse = (block: string) =>
  block.length > 0 &&
  !headingPattern.test(block) &&
  !listOrTablePattern.test(block) &&
  !block.startsWith("```") &&
  !block.startsWith("![") &&
  !block.startsWith("<");

/** Prose paragraphs: no headings, lists, tables, code, images or HTML. */
export const paragraphsOf = (markdown: string): string[] =>
  markdown
    .replace(/```[\s\S]*?```/g, "")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(isProse);

export const sectionsOf = (markdown: string): GradeSection[] => {
  const sections: GradeSection[] = [];
  let current: GradeSection | null = null;
  let paragraph: string[] = [];
  const flush = () => {
    if (current && paragraph.length && current.lead === null) {
      current.lead = paragraph.join(" ").trim();
    }
    paragraph = [];
  };
  let fenced = false;
  for (const raw of bodyLines(markdown)) {
    const line = raw.trim();
    if (line.startsWith("```")) {
      fenced = !fenced;
    }
    const heading = fenced ? null : headingPattern.exec(line);
    if (heading) {
      flush();
      current = { level: heading[1]?.length ?? 1, heading: (heading[2] ?? "").trim(), lead: null };
      sections.push(current);
      continue;
    }
    if (!line) {
      flush();
      continue;
    }
    if (listOrTablePattern.test(line) || line.startsWith("```")) {
      flush();
      if (current && current.lead === null) {
        current.lead = line;
      }
      continue;
    }
    paragraph.push(line);
  }
  flush();
  return sections;
};

export const sentencesOf = (paragraphs: readonly string[]): string[] =>
  paragraphs
    .flatMap((paragraph) => paragraph.split(sentenceSplitPattern))
    .map((sentence) => sentence.trim())
    .filter((sentence) => wordsOf(sentence).length > 2);

/** The first line of a passage, cut to `max` characters, as the grader quotes it. */
export const clip = (text: string, max = 200): string => {
  const line = text.split("\n")[0] ?? "";
  return line.length > max ? `${line.slice(0, max).trimEnd()}…` : line;
};

/** Markdown links and inline markup read as the text a reader sees, for quotes. */
export const plainText = (text: string): string =>
  text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]{1,3}([^*_`]+)[*_`]{1,3}/g, "$1")
    .replace(/^#{1,6}\s+/, "")
    .replace(/\s+/g, " ")
    .trim();

export const round = (value: number, digits = 2): number => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};
