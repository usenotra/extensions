import { crawlers } from "../../constants/crawlers.ts";
import { maxHtmlBytes } from "../../constants/limits.ts";
import type { PopupActions } from "../../types/popup.ts";
import type { ContentReport, Report } from "../../types/report.ts";
import { formatBytes } from "../../utils/format.ts";
import { el } from "../dom.ts";
import { fact, meterLevel } from "./common.ts";

const nonRenderingAi = crawlers.filter(
  (crawler) => !crawler.rendersJs && !crawler.tokenOnly && crawler.category !== "search",
).length;

const coverageCallout = (c: ContentReport, pct: number) => {
  if (!c.rawOk) {
    return null;
  }
  if (pct < 40) {
    return el(
      "p",
      { className: "callout block" },
      el("strong", {}, "Most of this page needs JavaScript. "),
      `${nonRenderingAi} of the AI crawlers here don't run it, so they only get the ${c.rawWords.toLocaleString()} words in the HTML.`,
    );
  }
  if (pct < 80) {
    return el(
      "p",
      { className: "callout" },
      el("strong", {}, "Some text only appears after JavaScript. "),
      "AI crawlers like GPTBot, ClaudeBot and PerplexityBot don't run it and miss that part.",
    );
  }
  return el(
    "p",
    { className: "callout ok" },
    el("strong", {}, "The text is in the HTML. "),
    "Crawlers that don't run JavaScript read the same content you see.",
  );
};

const diff = (text: string) => el("span", { className: "diff" }, text);

const factsTable = (c: ContentReport) => {
  const titleDiff = c.renderedTitle && c.title !== c.renderedTitle.trim();
  const h1Diff = c.h1.join("|") !== c.renderedH1.join("|");
  return el(
    "table",
    { className: "facts" },
    el(
      "tbody",
      {},
      fact(
        "Status",
        `${c.status ?? "failed"}${c.redirected ? ` → ${c.finalUrl}` : ""}`,
        c.truncated ? `Only the first ${formatBytes(maxHtmlBytes)} were read.` : "",
      ),
      fact("Title", c.title, titleDiff ? diff(`After JavaScript: ${c.renderedTitle}`) : ""),
      fact("Description", c.description),
      fact(
        "Canonical",
        c.canonical ? el("code", {}, c.canonical) : "",
        c.canonicalElsewhere ? diff("Points to another URL") : "",
      ),
      fact(
        "H1",
        c.h1.slice(0, 3).join(" · "),
        h1Diff
          ? diff(`After JavaScript: ${c.renderedH1.slice(0, 3).join(" · ") || "none"}`)
          : c.h1.length > 1
            ? `${c.h1.length} H1 tags`
            : "",
      ),
      fact(
        "Headings",
        `${c.headings}`,
        c.renderedHeadings !== c.headings ? `${c.renderedHeadings} after JavaScript` : "",
      ),
      fact(
        "Links",
        `${c.links} (${c.internalLinks} internal)`,
        c.renderedLinks !== c.links ? `${c.renderedLinks} after JavaScript` : "",
      ),
      fact(
        "Images",
        `${c.images}`,
        c.imagesMissingAlt ? `${c.imagesMissingAlt} without alt text` : "",
      ),
      fact(
        "Structured data",
        c.jsonLd.types.join(", "),
        c.jsonLd.invalid ? diff(`${c.jsonLd.invalid} JSON-LD block(s) don't parse`) : "",
      ),
      fact("Open Graph", c.openGraph ? "Yes" : "No"),
      fact("Language", c.lang),
    ),
  );
};

export const renderContent = (report: Report, actions: PopupActions) => {
  const c = report.content;
  const pct = Math.round(c.coverage * 100);
  return [
    c.rawOk
      ? null
      : el(
          "p",
          { className: "callout block" },
          c.error
            ? `Couldn't fetch the raw HTML: ${c.error}`
            : `Without cookies the server answers ${c.status}.`,
        ),
    el(
      "div",
      { className: "stats" },
      el(
        "div",
        { className: "stat" },
        el("div", { className: "stat-label" }, "Words without JS"),
        el("div", { className: "stat-value" }, c.rawWords.toLocaleString()),
        el("div", { className: "sub" }, `${c.renderedWords.toLocaleString()} after JavaScript`),
      ),
      el(
        "div",
        { className: "stat" },
        el("div", { className: "stat-label" }, "Visible text in HTML"),
        el("div", { className: "stat-value" }, `${pct}%`),
        el(
          "div",
          { className: `meter ${meterLevel(c.coverage)}` },
          el("span", { style: `width:${pct}%` }),
        ),
      ),
    ),
    coverageCallout(c, pct),
    el(
      "h2",
      {},
      "In the HTML",
      el("span", { className: "section-note" }, `${formatBytes(c.bytes)} · ${c.ms ?? "?"} ms`),
    ),
    factsTable(c),
    el("h2", {}, "What crawlers read", el("span", { className: "section-note" }, "No JavaScript")),
    el("pre", { className: "preview" }, c.text.slice(0, 6000) || "No text in the HTML."),
    el(
      "div",
      { className: "row-actions" },
      el(
        "button",
        {
          type: "button",
          className: "link",
          onclick: () => actions.copy(c.text, "Copied the crawler's text."),
        },
        "Copy text",
      ),
    ),
  ];
};
