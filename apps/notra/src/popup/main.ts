import { Effect, Layer, ManagedRuntime, Option } from "effect";
import { analyze } from "../analysis/analyze.ts";
import { collapsedKey } from "../constants/limits.ts";
import type { CategoryId } from "../types/crawler.ts";
import type { PopupActions, PopupState, View } from "../types/popup.ts";
import { el } from "./dom.ts";
import { runLiveTest, scanTab } from "./programs.ts";
import { reportText } from "./report-text.ts";
import { Browser } from "./services/browser.ts";
import { ReportCache } from "./services/report-cache.ts";
import { renderContent } from "./views/content.ts";
import { renderCrawlers } from "./views/crawlers.ts";
import { renderSignals } from "./views/signals.ts";
import { renderSiteBar, setRefreshing } from "./views/site-bar.ts";
import { skeleton } from "./views/skeleton.ts";

const runtime = ManagedRuntime.make(ReportCache.layer.pipe(Layer.provideMerge(Browser.layer)));

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const main = byId("main");
const siteBar = byId("site-bar");
const tabsBar = byId("tabs");
const status = byId("status");
const rescanButton = byId<HTMLButtonElement>("rescan");
const copyButton = byId<HTMLButtonElement>("copy-report");

const loadCollapsed = (): Set<CategoryId> => {
  try {
    return new Set(JSON.parse(localStorage.getItem(collapsedKey) ?? "[]") as CategoryId[]);
  } catch {
    return new Set();
  }
};

const state: PopupState = {
  tab: null,
  data: null,
  liveTest: null,
  report: null,
  view: "crawlers",
  expanded: new Set(),
  collapsed: loadCollapsed(),
  testing: false,
};

const errorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null) {
    if ("_tag" in error && error._tag === "TimeoutError") {
      return "the page took too long to answer";
    }
    if ("message" in error && typeof error.message === "string" && error.message) {
      return error.message;
    }
  }
  return String(error);
};

const flash = (message: string) => {
  status.textContent = message;
  setTimeout(() => {
    if (status.textContent === message) {
      status.textContent = "";
    }
  }, 3000);
};

const showMessage = (text: string) => {
  siteBar.hidden = !state.tab?.url?.startsWith("http");
  tabsBar.hidden = true;
  main.replaceChildren(el("p", { className: "empty" }, text));
};

const tabView = (button: Element) => button.id.replace("tab-", "") as View;

const render = () => {
  const { report } = state;
  if (!report) {
    return;
  }
  tabsBar.hidden = false;
  for (const button of tabsBar.querySelectorAll("[role=tab]")) {
    button.setAttribute("aria-selected", String(tabView(button) === state.view));
  }
  const blocked = report.verdicts.filter((verdict) => verdict.level === "block").length;
  byId("tab-crawlers").replaceChildren(
    "Crawlers",
    blocked ? el("span", { className: "tab-count" }, String(blocked)) : "",
  );

  const views = {
    crawlers: () => renderCrawlers(report, state, actions),
    content: () => renderContent(report, actions),
    signals: () => renderSignals(report),
  } satisfies Record<View, () => unknown>;
  const scroll = document.body.scrollTop;
  main.replaceChildren(
    el(
      "section",
      { id: `panel-${state.view}`, role: "tabpanel", "aria-labelledby": `tab-${state.view}` },
      views[state.view](),
    ),
  );
  document.body.scrollTop = scroll;
};

const toggleIn = <T>(set: Set<T>, value: T) => {
  if (!set.delete(value)) {
    set.add(value);
  }
};

const saveResult = () =>
  state.report && state.tab?.url
    ? ReportCache.use((cache) =>
        cache.set(state.tab!.url!, { report: state.report!, liveTest: state.liveTest }),
      )
    : Effect.void;

const scan = () =>
  runtime.runPromise(
    Effect.gen(function* () {
      const tab = state.tab!;
      const hadReport = Boolean(state.report);
      rescanButton.disabled = true;
      if (hadReport) {
        setRefreshing(true);
      } else {
        copyButton.disabled = true;
        tabsBar.hidden = false;
        main.replaceChildren(skeleton());
      }
      const outcome = yield* Effect.result(scanTab(tab.id!));
      rescanButton.disabled = false;
      setRefreshing(false);
      if (outcome._tag === "Failure") {
        const error = outcome.failure;
        if (hadReport) {
          flash(`Couldn't refresh: ${errorMessage(error)}`);
        } else if (error._tag === "ScriptError" && error.restricted) {
          showMessage("The browser doesn't let extensions read this page.");
        } else {
          showMessage(`Couldn't check this page: ${errorMessage(error)}`);
        }
        return;
      }
      state.data = outcome.success;
      state.report = analyze(state.data, state.liveTest);
      render();
      copyButton.disabled = false;
      yield* saveResult();
    }),
  );

const actions: PopupActions = {
  render,
  flash,
  toggleRow: (id) => {
    toggleIn(state.expanded, id);
    render();
  },
  toggleCategory: (id) => {
    toggleIn(state.collapsed, id);
    try {
      localStorage.setItem(collapsedKey, JSON.stringify([...state.collapsed]));
    } catch {
      // Collapsing still works for this popup when storage is unavailable.
    }
    render();
  },
  copy: (text, message) => {
    navigator.clipboard.writeText(text).then(
      () => flash(message),
      () => flash("Couldn't copy to the clipboard."),
    );
  },
  // The runtime is built by the first scan, so this runs synchronously up to the permission
  // prompt and the click still counts as the user gesture the browser asks for.
  runLiveTest: () => {
    const { data, tab } = state;
    if (!data || !tab?.id || state.testing) {
      return;
    }
    runtime.runFork(
      Effect.gen(function* () {
        const outcome = yield* Effect.result(
          runLiveTest(tab.id!, data, () => {
            state.testing = true;
            render();
          }),
        );
        state.testing = false;
        if (outcome._tag === "Failure") {
          const error = outcome.failure;
          flash(
            error._tag === "PermissionDenied"
              ? "Live tests need access to this site."
              : `Live test failed: ${errorMessage(error)}`,
          );
          render();
          return;
        }
        state.liveTest = outcome.success;
        state.report = analyze(data, state.liveTest);
        render();
        const blocked = state.report.verdicts.filter(
          (verdict) => verdict.probe && verdict.level === "block" && verdict.robots.allowed,
        ).length;
        flash(
          blocked
            ? `${blocked} crawler${blocked === 1 ? " is" : "s are"} blocked by the server.`
            : "Live test done.",
        );
        yield* saveResult();
      }),
    );
  },
};

tabsBar.addEventListener("click", (event) => {
  const button = (event.target as Element).closest("[role=tab]");
  if (!button) {
    return;
  }
  state.view = tabView(button);
  document.body.scrollTop = 0;
  render();
});

tabsBar.addEventListener("keydown", (event) => {
  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") {
    return;
  }
  const tabs = [...tabsBar.querySelectorAll<HTMLElement>("[role=tab]")];
  const index = tabs.findIndex((tab) => tabView(tab) === state.view);
  const next = tabs[(index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]!;
  state.view = tabView(next);
  render();
  next.focus();
});

rescanButton.addEventListener("click", () => void scan());
copyButton.addEventListener("click", () => {
  if (state.report) {
    actions.copy(reportText(state.report), "Copied the report as Markdown.");
  }
});

const init = Effect.gen(function* () {
  const tab = yield* Browser.use((browser) => browser.activeTab());
  state.tab = tab ?? null;
  if (!tab?.url || !tab.id || !/^https?:/.test(tab.url)) {
    showMessage("Open a website to see which crawlers can reach it.");
    return false;
  }
  renderSiteBar(siteBar, tab);
  // Show the last result for this URL straight away; a fresh check follows.
  const cached = yield* ReportCache.use((cache) => cache.get(tab.url!));
  if (Option.isSome(cached)) {
    state.report = cached.value.report;
    state.liveTest = cached.value.liveTest;
    copyButton.disabled = false;
    render();
  }
  return true;
});

runtime
  .runPromise(init)
  .then((ready) => (ready ? scan() : undefined))
  .catch((error: unknown) => {
    console.error(error);
    showMessage(`Couldn't start: ${errorMessage(error)}`);
  });
