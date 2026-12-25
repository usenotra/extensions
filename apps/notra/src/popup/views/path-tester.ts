import { crawlers } from "../../constants/crawlers.ts";
import type { Report } from "../../types/report.ts";
import { checkRobots } from "../../utils/robots.ts";
import { el } from "../dom.ts";
import { frame, infoHint, pill, sectionHead } from "./common.ts";
import { crawlerLogo } from "./crawlers.ts";

// Kept across re-renders while the popup is open.
let path = "";

/** Fills the path field, as when the context menu opens the popup for a link. */
export const setTestPath = (value: string) => {
  path = value;
};

const note = (text: string) => el("p", { className: "probe-note" }, text);

const results = (report: Report, value: string) => {
  if (!value) {
    return [];
  }
  let url: URL;
  try {
    url = new URL(value, report.origin);
  } catch {
    return [note("That isn't a valid path.")];
  }
  if (url.origin !== report.origin) {
    return [note(`robots.txt only covers ${report.origin}.`)];
  }
  const rows = crawlers.map((crawler) => ({
    crawler,
    result: report.robots
      ? checkRobots(report.robots, crawler.tokens, url.href, crawler)
      : { allowed: !report.robotsInfo.disallowAll, rule: null },
  }));
  const blocked = rows.filter((row) => !row.result.allowed);
  return [
    el(
      "p",
      { className: `callout ${blocked.length ? "block" : "ok"}` },
      el("strong", {}, `${url.pathname}${url.search}: `),
      blocked.length
        ? `${blocked.length} of ${rows.length} blocked by robots.txt.`
        : `all ${rows.length} allowed by robots.txt.`,
    ),
    blocked.length
      ? frame(
          el(
            "table",
            { "aria-label": "Crawlers blocked on this path" },
            el(
              "tbody",
              {},
              blocked.map(({ crawler, result }) =>
                el(
                  "tr",
                  {},
                  el(
                    "td",
                    { className: "main" },
                    el(
                      "div",
                      { className: "crawler-id" },
                      crawlerLogo(crawler),
                      el(
                        "div",
                        { className: "crawler-text" },
                        el("div", { className: "name" }, crawler.name),
                        el(
                          "div",
                          { className: "sub" },
                          result.rule
                            ? `Line ${result.rule.line}: Disallow: ${result.rule.path}`
                            : report.robotsInfo.label,
                        ),
                      ),
                    ),
                  ),
                  el("td", { className: "tools" }, pill("block", "Blocked")),
                ),
              ),
            ),
          ),
        )
      : null,
  ];
};

/** Checks any path on this site against the robots.txt already fetched, with no requests. */
export const renderPathTester = (report: Report) => {
  // Results update as you type, so screen readers hear the summary without leaving the field.
  const output = el(
    "div",
    { className: "path-results", "aria-live": "polite" },
    results(report, path.trim()),
  );
  const input = el("input", {
    type: "text",
    className: "path-input",
    placeholder: "/blog/some-post",
    value: path,
    spellcheck: "false",
    "aria-label": "Path to test against robots.txt",
    "data-focus": "path-input",
    oninput: (event: Event) => {
      path = (event.target as HTMLInputElement).value;
      output.replaceChildren(...results(report, path.trim()).filter((node) => node !== null));
    },
  });
  return [
    sectionHead(
      "Test another path",
      infoHint(
        "path-hint",
        "About the path test",
        "This only checks robots.txt rules and doesn't request the path.",
      ),
    ),
    input,
    output,
  ];
};
