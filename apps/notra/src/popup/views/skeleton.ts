import type { View } from "../../types/popup.ts";
import { el } from "../dom.ts";
import { frame, statusRow } from "./common.ts";

const line = (width: string, height = 10) =>
  el("span", { className: "sk", style: `width:${width};height:${height}px` });

const tile = () =>
  el(
    "div",
    { className: "stat" },
    line("55%"),
    el("div", { className: "sk-gap" }, line("40%", 24)),
    el("div", { className: "sk-gap" }, line("100%", 4)),
  );

const row = (width: string) =>
  el(
    "tr",
    {},
    el(
      "td",
      { className: "main" },
      el(
        "div",
        { className: "crawler-id" },
        el("span", { className: "sk sk-logo" }),
        el(
          "div",
          { className: "crawler-text", style: "flex:1" },
          line(width),
          el("div", { className: "sk-gap" }, line("28%", 8)),
        ),
      ),
    ),
    el("td", { className: "tools" }, line("70px", 20)),
  );

const head = (width: string) => el("div", { className: "group-head sk-head" }, line(width, 12));

// A key/value row like the fact tables: a label, then a pill and a line of detail.
const factRow = (key: string, sub: string) =>
  el(
    "tr",
    {},
    el("td", { className: "key" }, line(key)),
    el(
      "td",
      { className: "value" },
      el("span", { className: "sk sk-pill" }),
      el("div", { className: "sk-gap" }, line(sub, 8)),
    ),
  );

// A checklist row: a label over a line of detail, and the pill on the right.
const checkRow = (label: string, sub: string) =>
  statusRow(line(label), el("span", { className: "sk sk-pill" }), line(sub, 8));

const rows = (row: typeof factRow, subs: readonly string[]) =>
  frame(
    el(
      "table",
      { className: "facts" },
      el(
        "tbody",
        {},
        subs.map((sub, index) => row(index % 2 ? "64px" : "78px", sub)),
      ),
    ),
  );

const facts = (...subs: readonly string[]) => rows(factRow, subs);
const checks = (...subs: readonly string[]) => rows(checkRow, subs);

const sectionHead = (width: string) => el("div", { className: "sk-head" }, line(width, 12));

const paragraph = (...widths: readonly string[]) =>
  frame(
    el(
      "div",
      { className: "sk-lines" },
      widths.map((width) => line(width, 8)),
    ),
  );

const buttons = (...widths: readonly string[]) =>
  el(
    "div",
    { className: "row-actions" },
    widths.map((width) => el("span", { className: "sk sk-button", style: `width:${width}` })),
  );

const crawlerList = () => [
  frame(el("div", { className: "stats" }, tile(), tile())),
  el("div", { className: "probe" }, el("span", { className: "sk sk-button" })),
  head("34%"),
  frame(el("table", {}, el("tbody", {}, row("38%"), row("30%"), row("44%")))),
  head("24%"),
  frame(el("table", {}, el("tbody", {}, row("46%"), row("34%")))),
  head("30%"),
  head("42%"),
  head("26%"),
];

// Each tab's placeholder follows the shape of what it renders, so nothing jumps when it fills in.
const shapes: Readonly<Record<View, () => readonly HTMLElement[]>> = {
  crawlers: crawlerList,
  content: () => [
    frame(el("div", { className: "stats" }, tile(), tile())),
    sectionHead("28%"),
    facts("60%", "48%", "54%"),
    sectionHead("24%"),
    checks("52%", "64%", "46%", "58%", "40%"),
    sectionHead("30%"),
    checks("56%", "44%", "62%", "50%", "38%"),
    sectionHead("36%"),
    paragraph("96%", "88%", "92%", "70%", "84%", "40%"),
  ],
  grade: () => [
    frame(el("div", { className: "grade-summary" }, el("span", { className: "sk sk-gauge" }))),
    sectionHead("22%"),
    checks("58%", "46%", "62%", "50%", "54%", "44%", "40%"),
    sectionHead("16%"),
    paragraph("92%", "84%", "70%", "88%", "60%"),
  ],
  signals: () => [
    sectionHead("24%"),
    checks("62%", "48%", "56%", "52%", "44%"),
    sectionHead("22%"),
    checks("58%", "44%", "62%"),
    sectionHead("20%"),
    facts("50%", "66%", "38%", "56%"),
    sectionHead("24%"),
    paragraph("42%", "56%", "34%", "48%"),
  ],
  markdown: () => [
    sectionHead("40%"),
    checks("62%", "48%", "70%", "44%", "56%", "52%"),
    buttons("96px"),
  ],
  llms: () => [
    sectionHead("18%"),
    checks("54%", "40%", "62%", "48%", "58%", "36%"),
    buttons("88px", "64px"),
    sectionHead("22%"),
    checks("46%", "60%", "38%"),
    sectionHead("26%"),
    facts("52%", "44%"),
  ],
  tools: () => [
    sectionHead("30%"),
    checks("56%", "42%", "64%", "50%", "46%"),
    sectionHead("24%"),
    checks("48%", "60%", "40%", "54%"),
    sectionHead("22%"),
    checks("44%", "52%", "38%", "48%", "42%", "50%"),
  ],
  "user-agent": () => [
    sectionHead("38%"),
    facts("72%"),
    buttons("72px", "112px"),
    sectionHead("34%"),
    facts("44%", "52%"),
  ],
};

/** Placeholder in the shape of a tab's content, shown until the first result arrives. Hidden from
 * screen readers: the panel is marked busy, and the status line says the page is being checked. */
export const skeleton = (view: View) =>
  el("div", { className: "skeleton", "aria-hidden": "true" }, shapes[view]());
