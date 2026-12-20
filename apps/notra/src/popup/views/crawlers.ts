import { categories } from "../../constants/crawlers.ts";
import { icons } from "../../constants/icons.ts";
import { operatorLogos } from "../../constants/logos.ts";
import type { PopupActions, PopupState } from "../../types/popup.ts";
import type { Crawler } from "../../types/crawler.ts";
import type { Report, Verdict } from "../../types/report.ts";
import { el, svg, withCode } from "../dom.ts";
import { countReachable, frame, levelOrder, pill, statTile } from "./common.ts";

const sourceLabel = (source: string) => {
  const url = new URL(source);
  return url.host + url.pathname.replace(/\/$/, "");
};

/** The operator's logo in a small tile, or a globe for an operator without one. */
export const crawlerLogo = (crawler: Crawler) =>
  el("span", { className: "crawler-logo" }, svg(operatorLogos[crawler.operator] ?? icons.globe));

const crawlerTable = (verdicts: readonly Verdict[], state: PopupState, actions: PopupActions) =>
  frame(
    el(
      "table",
      {},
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
              {
                className: "crawler-row",
                tabindex: "0",
                "aria-expanded": String(open),
                onclick: toggle,
                onkeydown: (event: KeyboardEvent) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    toggle();
                  }
                },
              },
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
                    el(
                      "div",
                      { className: "name" },
                      el("span", { className: "name-text" }, crawler.name),
                      crawler.tokenOnly ? el("span", { className: "tag" }, "token") : null,
                    ),
                    el("div", { className: "sub" }, crawler.operator),
                  ),
                ),
              ),
              el("td", { className: "tools" }, pill(verdict.level, verdict.label)),
            ),
            open
              ? el(
                  "tr",
                  { className: "details" },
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
                            ),
                          )
                        : null,
                    ),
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
    return el(
      "p",
      { className: "callout block" },
      el("strong", {}, "This page doesn't load without your session. "),
      content.error
        ? `Fetching it failed: ${content.error}.`
        : `Without cookies the server answers ${content.status}, so crawlers can't read it.`,
    );
  }
  if (robots.kind !== "ok") {
    return el(
      "p",
      { className: `callout ${robots.disallowAll ? "block" : ""}` },
      el("strong", {}, `robots.txt: ${robots.label}. `),
      robots.detail,
    );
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
        disabled: state.testing || !state.data,
        onclick: () => actions.runLiveTest(),
      },
      state.testing ? el("span", { className: "spinner" }) : svg(icons.flash),
      state.testing
        ? "Requesting as each crawler…"
        : state.liveTest
          ? "Test again as crawlers"
          : "Test live as crawlers",
    ),
    el(
      "p",
      { className: "probe-note" },
      state.liveTest
        ? `Live results from ${new Date(state.liveTest.at).toLocaleTimeString()}. Requests came from your connection with each crawler's user agent, so firewalls that verify crawler IPs may answer differently.`
        : "Requests this page once with each crawler's user agent, from your connection, to catch firewalls and bot blocking that robots.txt doesn't show.",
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
  return [
    el(
      "div",
      { className: "group-head" },
      el(
        "button",
        {
          type: "button",
          className: "group-toggle",
          "aria-expanded": String(!collapsed),
          onclick: () => actions.toggleCategory(id),
        },
        svg(icons.chevron),
        el("span", { className: "group-name" }, label),
        pill(
          level,
          String(sorted.length),
          blocked
            ? `${blocked} of ${sorted.length} blocked`
            : `All ${sorted.length} can reach this page`,
          "count",
        ),
      ),
    ),
    collapsed ? null : crawlerTable(sorted, state, actions),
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
  ];
};
