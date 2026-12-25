import type { Report } from "../../types/report.ts";
import { plural } from "../../utils/format.ts";
import { el } from "../dom.ts";
import { checkRow, checkTable, fact, frame, infoHint, openLink, sectionHead } from "./common.ts";

const maxSections = 12;

const outline = (sections: Report["llms"]["index"]["sections"]) => {
  const shown = sections.slice(0, maxSections);
  return [
    sectionHead("Sections"),
    frame(
      el(
        "table",
        { className: "facts" },
        el(
          "tbody",
          {},
          shown.map((section) =>
            fact(section.title || "Before the first section", plural(section.links, "link")),
          ),
          sections.length > shown.length
            ? fact("More", `${sections.length - shown.length} more sections`)
            : null,
        ),
      ),
    ),
  ];
};

/** llms.txt and llms-full.txt checked against llmstxt.org. */
export const renderLlms = (report: Report) => {
  const { index, full } = report.llms;
  return [
    sectionHead(
      "llms.txt",
      infoHint(
        "llms-hint",
        "About llms.txt",
        "This is the site's index for AI agents, checked against llmstxt.org.",
      ),
    ),
    checkTable(index.checks.map((item) => checkRow(item))),
    index.found
      ? el("div", { className: "row-actions" }, openLink(index.url, "Open llms.txt"))
      : null,
    index.sections.some((section) => section.title) ? outline(index.sections) : null,
    sectionHead(
      "llms-full.txt",
      infoHint(
        "llms-full-hint",
        "About llms-full.txt",
        "This optional file holds the whole site as markdown.",
      ),
    ),
    checkTable(full.checks.map((item) => checkRow(item))),
    full.found
      ? el("div", { className: "row-actions" }, openLink(full.url, "Open llms-full.txt"))
      : null,
  ];
};
