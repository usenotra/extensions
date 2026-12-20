import { categories } from "../../constants/crawlers.ts";
import { icons } from "../../constants/icons.ts";
import { operatorLogos } from "../../constants/logos.ts";
import type { PopupActions, PopupState } from "../../types/popup.ts";
import type { Crawler } from "../../types/crawler.ts";
import type { Report, Verdict } from "../../types/report.ts";
import { crawlerPrompt } from "../crawler-prompt.ts";
import { el, newTabHint, svg, withCode } from "../dom.ts";
import { countReachable, frame, levelOrder, pill, statTile } from "./common.ts";
import { renderPathTester } from "./path-tester.ts";

const sourceLabel = (source: string) => {
  const url = new URL(source);
  return url.host + url.pathname.replace(/\/$/, "");
};

/** The operator's logo in a small tile, or a globe for an operator without one. */
export const crawlerLogo = (crawler: Crawler) =>
  el("span", { className: "crawler-logo" }, svg(operatorLogos[crawler.operator] ?? icons.globe));

/** Copies a prompt for an AI assistant to explain and fix this crawler's warning or block. */
const copyPromptButton = (
  verdict: Verdict,
  report: Report,
  state: PopupState,
  actions: PopupActions,
) =>
  el(
    "button",
    {
      type: "button",
      className: "button ghost sm block copy-prompt",
      "data-focus": `prompt:${verdict.crawler.id}`,
      onclick: () =>
        actions.copy(
          crawlerPrompt(
            report,
            verdict,
            state.liveTest?.results.find((result) => result.id === "baseline"),
          ),
          `Copied a prompt about ${verdict.crawler.name}.`,
        ),
    },
    svg(icons.copy),
    "Copy prompt to fix this",
  );

const crawlerTable = (
  label: string,
  verdicts: readonly Verdict[],
  state: PopupState,
  actions: PopupActions,
) =>
  frame(
    el(
      "table",
      { "aria-label": label },
      el(
        "tbody",
        {},
        verdicts.map((verdict) => {
          const { crawler } = verdict;
          const open = state.expanded.has(crawler.id);
          const toggle = () => actions.toggleRow(crawler.id);
          return [
            el(
              "tr",
              // The whole row is clickable; the button inside gives keyboard and screen reader
              // users the same toggle, and its click bubbles up to this handler.
              { className: "crawler-row", onclick: toggle },
              el(
                "td",
                { className: "main" },
                el(
                  "button",
                  {
                    type: "button",
                    className: "row-toggle crawler-id",
                    "aria-expanded": String(open),
                    "aria-controls": open ? `details-${crawler.id}` : null,
                    "aria-describedby": `verdict-${crawler.id}`,
                    "data-focus": `row:${crawler.id}`,
                  },
                  crawlerLogo(crawler),
                  el(
                    "span",
                    { className: "crawler-text" },
                    el(
                      "span",
                      { className: "name" },
                      el("span", { className: "name-text" }, crawler.name),
                    ),
                    el("span", { className: "sub" }, crawler.operator),
                  ),
                ),
              ),
              el(
                "td",
                { className: "tools", id: `verdict-${crawler.id}` },
                pill(verdict.level, verdict.label),
              ),
            ),
            open
              ? el(
                  "tr",
                  { className: "details", id: `details-${crawler.id}` },
                  el(
                    "td",
                    { colspan: "2" },
                    el(
                      "ul",
                      {},
                      verdict.reasons.map((reason) => el("li", {}, withCode(reason))),
                      crawler.source
                        ? el(
                            "li",
                            {},
                            "Source: ",
                            el(
                              "a",
                              {
                                className: "source-link",
                                href: crawler.source,
                                target: "_blank",
                                rel: "noopener",
                                onclick: (event: MouseEvent) => event.stopPropagation(),
                              },
                              sourceLabel(crawler.source),
                              newTabHint(),
                            ),
                          )
                        : null,
                    ),
                    verdict.level === "ok" || !state.report
                      ? null
                      : copyPromptButton(verdict, state.report, state, actions),
                  ),
                )
              : null,
          ];
        }),
      ),
    ),
  );

const accessCallout = (report: Report) => {
  const { content } = report;
  const { robots } = report.signals;
  if (!content.rawOk) {
    // Only a 401 or 403 points at the missing session; other failures get a neutral headline.
    const needsSession = content.status === 401 || content.status === 403;
    return el(
      "p",
      { className: "callout block" },
      el(
        "strong",
        {},
        needsSession
          ? "This page doesn't load without your session. "
          : "Crawlers can't load this page. ",
      ),
      content.error
        ? `The request for the page failed (${content.error}).`
        : `Without cookies the server answers ${content.status}, so crawlers can't read it.`,
    );
  }
  if (robots.kind !== "ok") {
    return el("p", { className: `callout ${robots.disallowAll ? "block" : ""}` }, robots.detail);
  }
  return null;
};

const liveTestPanel = (state: PopupState, actions: PopupActions) =>
  el(
    "div",
    { className: "probe" },
    el(
      "button",
      {
        type: "button",
        className: "button primary block",
        id: "probe",
        "data-focus": "probe",
        disabled: state.testing || !state.data,
        title:
          "Notra requests the page as each crawler from your connection, so firewalls that check crawler IPs may answer differently.",
        onclick: () => actions.runLiveTest(),
      },
      state.testing
        ? el("span", { className: "spinner", "aria-hidden": "true" })
        : svg(icons.flash),
      state.testing
        ? "Requesting as each crawler…"
        : state.liveTest
          ? "Test again as crawlers"
          : "Test live as crawlers",
    ),
  );

const categoryGroup = (
  label: string,
  id: (typeof categories)[number]["id"],
  verdicts: Verdict[],
  state: PopupState,
  actions: PopupActions,
) => {
  const sorted = verdicts.toSorted((a, b) => levelOrder[a.level] - levelOrder[b.level]);
  const blocked = sorted.filter((verdict) => verdict.level === "block").length;
  const collapsed = state.collapsed.has(id);
  const level = blocked === 0 ? "ok" : blocked === sorted.length ? "block" : "warn";
  const summary = blocked
    ? `${blocked} of ${sorted.length} blocked`
    : `All ${sorted.length} can reach this page`;
  // Screen readers get the summary as text; the badge only shows the count.
  const count = pill(level, String(sorted.length), summary, "count");
  count.setAttribute("aria-hidden", "true");
  return [
    el(
      "h2",
      { className: "group-head" },
      el(
        "button",
        {
          type: "button",
          className: "group-toggle",
          "aria-expanded": String(!collapsed),
          "data-focus": `group:${id}`,
          onclick: () => actions.toggleCategory(id),
        },
        svg(icons.chevron),
        el("span", { className: "group-name" }, label),
        count,
        el("span", { className: "visually-hidden" }, `, ${summary}`),
      ),
    ),
    collapsed ? null : crawlerTable(label, sorted, state, actions),
  ];
};

export const renderCrawlers = (report: Report, state: PopupState, actions: PopupActions) => {
  const ai = report.verdicts.filter(
    (verdict) => verdict.crawler.category !== "search" && !verdict.crawler.tokenOnly,
  );
  const search = report.verdicts.filter((verdict) => verdict.crawler.category === "search");
  return [
    frame(
      el(
        "div",
        { className: "stats" },
        statTile("AI crawlers", countReachable(ai), ai.length, "can reach"),
        statTile("Search engines", countReachable(search), search.length, "can reach"),
      ),
    ),
    accessCallout(report),
    liveTestPanel(state, actions),
    categories.map((category) =>
      categoryGroup(
        category.label,
        category.id,
        report.verdicts.filter((verdict) => verdict.crawler.category === category.id),
        state,
        actions,
      ),
    ),
    renderPathTester(report),
    el(
      "p",
      { className: "trademark-note" },
      "Crawler logos are trademarks of their owners. Notra isn't affiliated with or endorsed by them. ",
      el("a", { href: "licenses.html" }, "Licenses"),
    ),
  ];
};
