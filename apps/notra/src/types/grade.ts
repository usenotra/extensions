export type GradeCriterionId =
  | "answerFirst"
  | "structure"
  | "evidence"
  | "freshness"
  | "structuredData"
  | "readability";

export type GradeSeverity = "high" | "medium" | "low";

/** Where the extraction found the page's main content. */
export type ExtractRoot = "article" | "main" | "densest" | "body";

/** The page's main content as markdown, read from the raw HTML or the rendered page. */
export interface ExtractedContent {
  readonly markdown: string;
  readonly title: string;
  readonly root: ExtractRoot;
  /** The selector-like name of the element that was read, such as `article` or `div.post-body`. */
  readonly element: string;
}

export type GradeSource =
  | { readonly kind: "html"; readonly root: ExtractRoot; readonly element: string }
  | { readonly kind: "markdown-twin"; readonly url: string }
  | { readonly kind: "markdown-accept"; readonly url: string };

/** Why the HTML can't be graded: its text needs JavaScript, or it couldn't be fetched. */
export type HtmlProblem = "javascript" | "fetch";

/** What to grade, with how the HTML compares to the rendered page and the Markdown version. */
export type GradePick =
  | {
      readonly kind: "picked";
      readonly source: GradeSource;
      readonly markdown: string;
      readonly notices: readonly GradeNotice[];
    }
  | { readonly kind: "unreadable"; readonly problem: HtmlProblem };

/** Something to know about a grade before trusting it. */
export type GradeNotice =
  /** The Markdown version was graded because the HTML couldn't be. */
  | { readonly kind: "markdown-only"; readonly problem: HtmlProblem }
  /** Share of the rendered content's words that the HTML has, 0 to 1. */
  | { readonly kind: "partial-html"; readonly share: number }
  /** Which version has text the other one lacks. */
  | { readonly kind: "markdown-differs"; readonly longer: "html" | "markdown" }
  /** The checks in `englishOnlyChecks` were left out. */
  | { readonly kind: "not-english" };

/** Pages the criteria don't fit. Anything not clearly one of these is graded. */
export type UngradedPage = "homepage" | "listing" | "product" | "utility";

/** What the grade's freshness and structured data checks read from the page's HTML. */
export interface GradePageMeta {
  readonly schemaTypes: readonly string[];
  readonly dateModified: Date | null;
  readonly datePublished: Date | null;
}

export interface GradeInput {
  readonly markdown: string;
  readonly page: GradePageMeta;
  /** False leaves out the checks that match English words or sentence lengths. */
  readonly english: boolean;
  /** 0 to 100, from the extension's own page and site checks; null when none ran. */
  readonly agentReadiness: number | null;
  readonly now: Date;
}

export interface GradeCheck {
  readonly id: string;
  /** Completes "The page has …"; null when the check passes or another gap already says it. */
  readonly gap: string | null;
  readonly passed: boolean;
  readonly value: number | null;
  readonly target: number | null;
  readonly fix: string | null;
  /** The passage the fix is about, copied from one line of the graded markdown. */
  readonly quote: string | null;
  readonly severity: GradeSeverity;
}

export interface GradeCriterion {
  readonly id: GradeCriterionId;
  readonly label: string;
  readonly weight: number;
  readonly score: number;
  readonly checks: readonly GradeCheck[];
}

export interface GradeFix {
  readonly id: string;
  readonly criterion: GradeCriterionId;
  readonly severity: GradeSeverity;
  readonly fix: string;
  readonly quote: string | null;
}

export interface GradeSection {
  readonly level: number;
  readonly heading: string;
  lead: string | null;
}

export type ContentGrade =
  | {
      readonly kind: "graded";
      readonly source: GradeSource;
      readonly notices: readonly GradeNotice[];
      readonly score: number;
      readonly letter: string;
      readonly words: number;
      readonly criteria: readonly GradeCriterion[];
      readonly fixes: readonly GradeFix[];
      /** The graded markdown, for the preview. */
      readonly markdown: string;
    }
  | {
      readonly kind: "too-short";
      readonly source: GradeSource;
      readonly words: number;
      readonly markdown: string;
    }
  | { readonly kind: "not-article"; readonly page: UngradedPage }
  | { readonly kind: "unreadable"; readonly problem: HtmlProblem };
