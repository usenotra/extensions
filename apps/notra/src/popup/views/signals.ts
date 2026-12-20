import type { Report } from "../../types/report.ts";
import { formatBytes, plural } from "../../utils/format.ts";
import { el, newTabHint } from "../dom.ts";
import {
  checkRow,
  checkTable,
  codeList,
  fact,
  frame,
  infoHint,
  pill,
  sectionHead,
  statusRow,
} from "./common.ts";

const present = (yes: boolean, label: string) => pill(yes ? "ok" : "muted", label);

const none = () => pill("muted", "None");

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
        statusRow(
          "Content signals",
          s.robots.contentSignals.length ? null : none(),
          s.robots.contentSignals.length ? el("code", {}, s.robots.contentSignals.join(" · ")) : "",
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
        statusRow(
          "Crawl-delay",
          s.robots.crawlDelays.length ? null : none(),
          s.robots.crawlDelays.join("; "),
        ),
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
        fact("X-Robots-Tag", s.xRobotsTag ? el("code", {}, s.xRobotsTag) : ""),
        fact("Meta robots", s.metaRobots.length ? codeList(s.metaRobots) : ""),
        fact("data-nosnippet", nosnippet ? plural(nosnippet, "element") : ""),
        fact("Server", s.server),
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
    sectionHead("robots.txt"),
    el(
      "pre",
      { className: "preview", tabindex: "0", "aria-label": "robots.txt contents" },
      robots.text.slice(0, 20_000),
    ),
    el(
      "div",
      { className: "row-actions" },
      el(
        "a",
        {
          className: "button ghost sm",
          href: `${report.origin}/robots.txt`,
          target: "_blank",
          rel: "noopener",
        },
        "Open robots.txt",
        newTabHint(),
      ),
    ),
  ];
};

export const renderSignals = (report: Report) => [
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
];
