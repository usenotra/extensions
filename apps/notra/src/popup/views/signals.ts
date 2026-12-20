import type { Report } from "../../types/report.ts";
import { formatBytes, plural } from "../../utils/format.ts";
import { el } from "../dom.ts";
import { codeList, fact, pill } from "./common.ts";

const present = (yes: boolean, label: string) => pill(yes ? "ok" : "muted", label);

const siteFiles = (report: Report) => {
  const s = report.signals;
  const robotsSummary = [
    formatBytes(s.robots.bytes),
    plural(s.robots.groups, "group"),
    s.robots.unknown.length ? plural(s.robots.unknown.length, "unrecognised line") : "",
  ]
    .filter(Boolean)
    .join(", ");
  return el(
    "table",
    { className: "facts" },
    el(
      "tbody",
      {},
      fact(
        "robots.txt",
        pill(
          s.robots.kind === "ok" ? "ok" : s.robots.disallowAll ? "block" : "warn",
          s.robots.label,
        ),
        s.robots.kind === "ok" ? robotsSummary : s.robots.detail,
      ),
      fact(
        "Content signals",
        s.robots.contentSignals.length ? el("code", {}, s.robots.contentSignals.join(" · ")) : "",
        "Content-Signal lines in robots.txt say if content may be used for search, AI input or AI training.",
      ),
      fact("llms.txt", present(s.llms.present, s.llms.label), s.llms.firstLine),
      fact("llms-full.txt", present(s.llmsFull.present, s.llmsFull.label)),
      fact(
        "Sitemap",
        present(s.sitemap.present || s.robots.sitemaps.length > 0, s.sitemap.label),
        s.robots.sitemaps.length ? codeList(s.robots.sitemaps.slice(0, 3)) : "",
      ),
      s.robots.schemaMaps.length
        ? fact("Schema map", codeList(s.robots.schemaMaps), "NLWeb schemamap line in robots.txt.")
        : null,
      fact("TDM reservation", present(s.tdmrep.present, s.tdmrep.label)),
      fact("Crawl-delay", s.robots.crawlDelays.join("; ")),
    ),
  );
};

const pageSignals = (report: Report) => {
  const s = report.signals;
  const nosnippet = report.content.dataNosnippet;
  return el(
    "table",
    { className: "facts" },
    el(
      "tbody",
      {},
      fact("X-Robots-Tag", s.xRobotsTag ? el("code", {}, s.xRobotsTag) : ""),
      fact("Meta robots", s.metaRobots.length ? codeList(s.metaRobots) : ""),
      fact("data-nosnippet", nosnippet ? `${nosnippet} element(s)` : ""),
      fact("Server", s.server),
    ),
  );
};

const robotsFile = (report: Report) => {
  const { robots } = report.signals;
  if (!robots.text) {
    return null;
  }
  return [
    el(
      "h2",
      {},
      "robots.txt",
      el("span", { className: "section-note" }, formatBytes(robots.bytes)),
    ),
    el("pre", { className: "preview" }, robots.text.slice(0, 20_000)),
    el(
      "div",
      { className: "row-actions" },
      el(
        "a",
        {
          className: "link",
          href: `${report.origin}/robots.txt`,
          target: "_blank",
          rel: "noopener",
        },
        "Open robots.txt",
      ),
    ),
  ];
};

export const renderSignals = (report: Report) => [
  el("h2", {}, "Site files"),
  siteFiles(report),
  el("h2", {}, "This page"),
  pageSignals(report),
  robotsFile(report),
];
