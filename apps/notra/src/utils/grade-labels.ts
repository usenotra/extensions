import { minGradeWords } from "../constants/grade.ts";
import type {
  ContentGrade,
  ExtractRoot,
  GradeNotice,
  GradeSource,
  UngradedPage,
} from "../types/grade.ts";
import { plural } from "./format.ts";

const rootNames: Readonly<Record<ExtractRoot, string>> = {
  article: "The article",
  main: "The main element",
  densest: "The largest block of text",
  body: "The body",
};

/** Which content was graded, in words. */
export const sourceLabel = (source: GradeSource): string => {
  switch (source.kind) {
    case "html":
      return `${rootNames[source.root]} in the page's HTML, read from ${source.element}`;
    case "markdown-twin":
      return `The Markdown version at ${new URL(source.url).pathname}`;
    case "markdown-accept":
      return "The Markdown version sent for Accept: text/markdown";
  }
};

export interface GradeMessage {
  readonly title: string;
  readonly body: string;
}

export const noticeMessage = (notice: GradeNotice): GradeMessage => {
  switch (notice.kind) {
    case "markdown-only":
      return {
        title:
          notice.problem === "javascript"
            ? "The Markdown version was graded because most of the text needs JavaScript."
            : "The Markdown version was graded because the server didn't return the HTML.",
        body:
          notice.problem === "javascript"
            ? "AI crawlers that only read the HTML miss that text."
            : "The request was sent without cookies, the way crawlers send it.",
      };
    case "partial-html":
      return {
        title: "Some of the text needs JavaScript.",
        body: `The HTML has ${Math.round(notice.share * 100)}% of the words in the main content, and only that part was graded.`,
      };
    case "markdown-differs":
      return {
        title:
          notice.longer === "markdown"
            ? "The Markdown version has text the HTML doesn't."
            : "The HTML has text the Markdown version doesn't.",
        body: "The HTML was graded, and crawlers that ask for Markdown get different text.",
      };
    case "not-english":
      return {
        title: "This text doesn't look like English.",
        body: "The checks for filler, figures and sentence length were skipped because they only work in English.",
      };
  }
};

const pageNames: Readonly<Record<UngradedPage, string>> = {
  homepage: "a homepage",
  listing: "a list of posts",
  product: "a product page",
  utility: "a pricing, contact or account page",
};

/** Why a page has no grade; null when it has one. */
export const ungradedMessage = (grade: ContentGrade): GradeMessage | null => {
  switch (grade.kind) {
    case "graded":
      return null;
    case "not-article":
      return {
        title: `This looks like ${pageNames[grade.page]}.`,
        body: "The criteria only fit articles and docs, so open a post or a docs page to get a grade.",
      };
    case "unreadable":
      return grade.problem === "javascript"
        ? {
            title: "Most of the text needs JavaScript.",
            body: "AI crawlers that only read the HTML can't see it, so there is no grade until the server renders the text or offers a Markdown version.",
          }
        : {
            title: "The server didn't return the page's HTML.",
            body: "The request was sent without cookies, the way crawlers send it, so there is nothing to grade.",
          };
    case "too-short":
      return {
        title: "Not enough text to grade.",
        body: `The main content has ${plural(grade.words, "word")}, and a grade needs at least ${minGradeWords}.`,
      };
  }
};
