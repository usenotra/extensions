import type { PopupActions, PopupState } from "../../types/popup.ts";
import type { Report } from "../../types/report.ts";
import { formatBytes, plural } from "../../utils/format.ts";
import { highlightRobots } from "../../utils/robots-highlight.ts";
import { isRobotsUrl } from "../../utils/robots-page.ts";
import { el, type Child } from "../dom.ts";
import {
  checkRow,
  checkTable,
  codeList,
  frame,
  infoHint,
  openLink,
  pill,
  previewCard,
  sectionBar,
  sectionHead,
  statusRow,
} from "./common.ts";
import { renderRobotsView } from "./robots-view.ts";

const present = (yes: boolean, label: string) => pill(yes ? "ok" : "muted", label);

// A value under its label, or a None badge.
const valueRow = (label: string, value: Child, note?: string) =>
  statusRow(label, value ? null : pill("muted", "None"), value, note);

const siteFiles = (report: Report) => {
  const s = report.signals;
  const robotsSummary = [
    formatBytes(s.robots.bytes),
    plural(s.robots.groups, "group"),
    s.robots.unknown.length ? plural(s.robots.unknown.length, "unrecognised line") : "",
  ]
    .filter(Boolean)
    .join(", ");
  return frame(
    el(
      "table",
      { className: "facts" },
      el(
        "tbody",
        {},
        statusRow(
          "robots.txt",
          pill(
            s.robots.kind === "ok" ? "ok" : s.robots.disallowAll ? "block" : "warn",
            s.robots.label,
          ),
          s.robots.kind === "ok" ? robotsSummary : s.robots.detail,
        ),
        valueRow(
          "Content signals",
          s.robots.contentSignals.length > 0 && el("code", {}, s.robots.contentSignals.join(" · ")),
          "Content-Signal lines in robots.txt say if content may be used for search, AI input or AI training.",
        ),
        statusRow("llms.txt", present(s.llms.present, s.llms.label), s.llms.firstLine),
        statusRow("llms-full.txt", present(s.llmsFull.present, s.llmsFull.label)),
        statusRow(
          "Sitemap",
          present(s.sitemap.present || s.robots.sitemaps.length > 0, s.sitemap.label),
          s.robots.sitemaps.length ? codeList(s.robots.sitemaps.slice(0, 3)) : "",
        ),
        s.robots.schemaMaps.length
          ? statusRow(
              "Schema map",
              null,
              codeList(s.robots.schemaMaps),
              "This comes from the NLWeb schemamap line in robots.txt.",
            )
          : null,
        s.robots.contentUsage.length || s.contentUsageHeader
          ? statusRow(
              "Content usage",
              null,
              codeList([...s.robots.contentUsage, s.contentUsageHeader].filter(Boolean)),
              "These IETF AI preferences come from robots.txt or the Content-Usage header.",
            )
          : null,
        statusRow("TDM reservation", present(s.tdmrep.present, s.tdmrep.label)),
        valueRow("Crawl-delay", s.robots.crawlDelays.join("; ")),
      ),
    ),
  );
};

const pageSignals = (report: Report) => {
  const s = report.signals;
  const nosnippet = report.content.dataNosnippet;
  return frame(
    el(
      "table",
      { className: "facts" },
      el(
        "tbody",
        {},
        valueRow("X-Robots-Tag", s.xRobotsTag && el("code", {}, s.xRobotsTag)),
        valueRow("Meta robots", s.metaRobots.length > 0 && codeList(s.metaRobots)),
        valueRow("data-nosnippet", nosnippet > 0 && plural(nosnippet, "element")),
        valueRow("Server", s.server),
      ),
    ),
  );
};

const robotsFile = (report: Report) => {
  const { robots } = report.signals;
  if (!robots.text) {
    return null;
  }
  return [
    sectionBar(
      sectionHead("robots.txt"),
      openLink(`${report.origin}/robots.txt`, "Open robots.txt"),
    ),
    previewCard(
      "robots.txt contents",
      highlightRobots(robots.text.slice(0, 20_000)).map(({ kind, text }) =>
        kind === "plain" ? text : el("span", { className: `robots-${kind}` }, text),
      ),
    ),
  ];
};

export const renderSignals = (report: Report, state: PopupState, actions: PopupActions) => [
  sectionHead(
    "Site checks",
    infoHint(
      "site-checks-hint",
      "About the site checks",
      "These checks cover how the site answers crawlers and agents.",
    ),
  ),
  checkTable(report.siteChecks.map((item) => checkRow(item))),
  sectionHead("Site files"),
  siteFiles(report),
  sectionHead("This page"),
  pageSignals(report),
  robotsFile(report),
  // On a robots.txt file the switch is already at the top of every tab.
  isRobotsUrl(state.tab?.url) ? null : renderRobotsView(state, actions),
];
