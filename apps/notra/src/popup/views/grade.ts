import {
  criterionLabels,
  gradePassScore,
  gradeWarnScore,
  severityLabels,
} from "../../constants/grade.ts";
import type { Level } from "../../types/crawler.ts";
import type { ContentGrade, GradeCriterion, GradeFix, GradeSource } from "../../types/grade.ts";
import type { PopupActions } from "../../types/popup.ts";
import type { Report } from "../../types/report.ts";
import {
  noticeMessage,
  sourceLabel,
  ungradedMessage,
  type GradeMessage,
} from "../../utils/grade-labels.ts";
import { joinList } from "../../utils/format.ts";
import { el } from "../dom.ts";
import { scoreGauge } from "./gauge.ts";
import {
  checkTable,
  frame,
  infoHint,
  openLink,
  pill,
  sectionBar,
  sectionHead,
  statusRow,
} from "./common.ts";

const scoreLevel = (score: number): Level =>
  score >= gradePassScore ? "ok" : score >= gradeWarnScore ? "warn" : "block";

const severityLevel: Readonly<Record<GradeFix["severity"], Level | "muted">> = {
  high: "block",
  medium: "warn",
  low: "muted",
};

const callout = (level: "" | "block", { title, body }: GradeMessage) =>
  el("p", { className: `callout ${level}`.trim() }, el("strong", {}, `${title} `), body);

const criterionRow = (criterion: GradeCriterion) => {
  const gaps = criterion.checks.flatMap((item) => item.gap ?? []);
  return statusRow(
    criterion.label,
    pill(scoreLevel(criterion.score), String(criterion.score)),
    gaps.length ? `The page has ${joinList(gaps)}.` : "Every check passes.",
  );
};

const fixRow = (item: GradeFix) =>
  el(
    "tr",
    {},
    el(
      "td",
      { className: "value grade-fix" },
      el(
        "div",
        { className: "grade-fix-head" },
        pill(severityLevel[item.severity], severityLabels[item.severity]),
        el("span", { className: "sub" }, criterionLabels[item.criterion]),
      ),
      el("div", { className: "grade-fix-text" }, item.fix),
      item.quote ? el("blockquote", { className: "grade-quote" }, item.quote) : null,
    ),
  );

const summary = (grade: Extract<ContentGrade, { kind: "graded" }>) =>
  frame(
    el(
      "div",
      { className: "grade-summary" },
      scoreGauge(grade.score),
      el(
        "div",
        { className: "grade-score" },
        el("div", { className: "stat-value" }, String(grade.score), el("small", {}, " / 100")),
        el(
          "div",
          { className: "sub" },
          `Grade ${grade.letter}, ${grade.words.toLocaleString()} words`,
        ),
      ),
    ),
  );

const gradedText = (
  grade: Extract<ContentGrade, { source: GradeSource }>,
  actions: PopupActions,
) => [
  sectionBar(
    sectionHead(
      "What was graded",
      infoHint(
        "grade-source-hint",
        "About the graded text",
        "The main content of the HTML before JavaScript runs, which is what most AI crawlers read.",
      ),
    ),
    grade.source.kind === "html" ? null : openLink(grade.source.url, "Open markdown"),
    el(
      "button",
      {
        type: "button",
        className: "button ghost sm",
        "data-focus": "copy-graded",
        onclick: () => actions.copy(grade.markdown, "Copied the graded text."),
      },
      "Copy text",
    ),
  ),
  el("p", { className: "grade-source" }, sourceLabel(grade.source)),
  el(
    "pre",
    { className: "preview", tabindex: "0", "aria-label": "Graded text" },
    grade.markdown.slice(0, 6000) || "No text.",
  ),
];

/** The content grade: criteria scored locally, with fixes that quote the page. */
export const renderGrade = (report: Report, actions: PopupActions) => {
  const { grade } = report;
  if (grade.kind !== "graded") {
    const message = ungradedMessage(grade);
    return [
      message && callout(grade.kind === "unreadable" ? "block" : "", message),
      ...(grade.kind === "too-short" ? gradedText(grade, actions) : []),
    ];
  }
  return [
    summary(grade),
    ...grade.notices.map((notice) =>
      callout(notice.kind === "markdown-only" ? "block" : "", noticeMessage(notice)),
    ),
    sectionHead(
      "Criteria",
      infoHint(
        "grade-criteria-hint",
        "About the criteria",
        "Each score is the share of its checks that pass, and checks with more impact count more.",
      ),
    ),
    checkTable(grade.criteria.map(criterionRow)),
    sectionHead("Fixes"),
    grade.fixes.length
      ? frame(el("table", { className: "facts" }, el("tbody", {}, grade.fixes.map(fixRow))))
      : el("p", { className: "callout ok" }, "Every check passes, so there is nothing to fix."),
    ...gradedText(grade, actions),
  ];
};
