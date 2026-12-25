import type { Report } from "../../types/report.ts";
import { checkRow, checkTable, infoHint, openLink, sectionBar, sectionHead } from "./common.ts";

/** Agentside's checklist for serving this page to AI agents as markdown. */
export const renderMarkdown = (report: Report) => {
  const { checks, tokens, url } = report.markdown;
  return [
    sectionBar(
      sectionHead(
        "Markdown for agents",
        infoHint(
          "markdown-hint",
          "About the markdown check",
          "These Agentside checks cover how this page serves markdown to AI agents.",
        ),
      ),
      checks.some((item) => item.id === "markdown" && item.level === "ok") &&
        openLink(url, "Open markdown"),
    ),
    checkTable(
      checks.map((item) =>
        checkRow(
          item,
          item.id === "markdown" && item.level === "ok" && tokens
            ? `${item.message} (about ${tokens.toLocaleString()} tokens)`
            : item.message,
        ),
      ),
    ),
  ];
};
