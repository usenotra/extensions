import { Effect, Layer, ManagedRuntime, Option } from "effect";
import { analyze } from "../analysis/analyze.ts";
import { collapsedKey } from "../constants/limits.ts";
import { pendingLinkPrefix } from "../constants/menu.ts";
import { allSites, robotsViewKey } from "../constants/robots-view.ts";
import { defaultView, lastViewKey } from "../constants/views.ts";
import type { CategoryId } from "../types/crawler.ts";
import type { EmptyKind, PopupActions, PopupState, View } from "../types/popup.ts";
import { isFreshPendingLink } from "../utils/pending-link.ts";
import { isRobotsUrl } from "../utils/robots-page.ts";
import { isView } from "../utils/view.ts";
import { icons } from "../constants/icons.ts";
import { el, svg } from "./dom.ts";
import { runLiveTest, scanTab } from "./programs.ts";
import { reportText } from "./report-text.ts";
import { Browser } from "./services/browser.ts";
import { ReportCache } from "./services/report-cache.ts";
import { UserAgents } from "./services/user-agents.ts";
import { renderContent } from "./views/content.ts";
import { renderCrawlers } from "./views/crawlers.ts";
import { renderAgentTools } from "./views/agent-tools.ts";
import { renderGrade } from "./views/grade.ts";
import { renderLlms } from "./views/llms.ts";
import { renderMarkdown } from "./views/markdown.ts";
import { setTestPath } from "./views/path-tester.ts";
import { renderRobotsView } from "./views/robots-view.ts";
import { renderSignals } from "./views/signals.ts";
import { renderSiteBar, setRefreshing } from "./views/site-bar.ts";
import { renderUserAgent } from "./views/user-agent.ts";
import { skeleton } from "./views/skeleton.ts";
import { renderEmpty } from "./views/empty.ts";

const runtime = ManagedRuntime.make(
  Layer.mergeAll(ReportCache.layer, UserAgents.layer).pipe(Layer.provideMerge(Browser.layer)),
);

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const main = byId("main");
const siteBar = byId("site-bar");
const tabsBar = byId("tabs");
const status = byId("status");
const rescanButton = byId<HTMLButtonElement>("rescan");
const copyButton = byId<HTMLButtonElement>("copy-report");
const actionsBar = byId("actions");
const topbar = byId("topbar");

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
  checkedAt: null,
  view: defaultView,
  expanded: new Set(),
  collapsed: loadCollapsed(),
  testing: false,
  askAccess: false,
  focusPathTester: false,
  userAgents: [],
  empty: null,
  loading: false,
  activeUserAgent: null,
  robotsView: false,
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

// No report to show: keep the sidebar, and let each tab say what it checks.
const showEmpty = (kind: EmptyKind, detail?: string) => {
  state.loading = false;
  const onSite = Boolean(state.tab?.url?.startsWith("http"));
  siteBar.hidden = !onSite;
  // Nothing to copy or rescan: the error state has its own Try again button.
  actionsBar.hidden = true;
  topbar.hidden = !onSite;
  status.textContent = "";
  state.empty = detail ? { kind, detail } : { kind };
  render();
};

// Every render replaces #main, so remember the focused control by its data-focus key and focus
// its replacement afterwards. A control that was disabled (the live test button while it runs)
// leaves focus on the body; it gets focus back once it's enabled again.
let focusKey: string | null = null;
document.addEventListener("focusin", (event) => {
  const target = event.target as Element;
  focusKey = main.contains(target)
    ? (target.closest<HTMLElement>("[data-focus]")?.dataset.focus ?? null)
    : null;
});

const tabView = (button: Element): View => {
  const id = button.id.replace("tab-", "");
  return isView(id) ? id : defaultView;
};

// Reopening the popup returns to this tab until the browser closes.
const saveView = () =>
  runtime.runFork(
    Browser.use((browser) => browser.writeStorage(lastViewKey, state.view)).pipe(Effect.ignore),
  );

const render = () => {
  const { report, empty, loading } = state;
  if (!report && !empty && !loading) {
    return;
  }
  tabsBar.hidden = false;
  // Roving tabindex: Tab reaches the selected tab only, the arrow keys move between tabs.
  for (const button of tabsBar.querySelectorAll("[role=tab]")) {
    const selected = tabView(button) === state.view;
    button.setAttribute("aria-selected", String(selected));
    button.setAttribute("tabindex", selected ? "0" : "-1");
  }
  const blocked = report?.verdicts.filter((verdict) => verdict.level === "block").length ?? 0;
  byId("tab-content").replaceChildren(svg(icons.content), "Content");
  byId("tab-grade").replaceChildren(svg(icons.grade), "Content Grade");
  byId("tab-signals").replaceChildren(svg(icons.signals), "Signals");
  byId("tab-markdown").replaceChildren(svg(icons.markdown), "Markdown");
  byId("tab-llms").replaceChildren(svg(icons.llms), "llms.txt");
  byId("tab-tools").replaceChildren(svg(icons.tools), "Agent Tools");
  byId("tab-user-agent").replaceChildren(
    svg(icons.userAgent),
    "User Agent",
    state.activeUserAgent
      ? el("span", { className: "tab-count on", "aria-hidden": "true" }, "On")
      : "",
    state.activeUserAgent ? el("span", { className: "visually-hidden" }, ", switched") : "",
  );
  byId("tab-crawlers").replaceChildren(
    svg(icons.crawlers),
    "Crawler Access",
    blocked ? el("span", { className: "tab-count", "aria-hidden": "true" }, String(blocked)) : "",
    blocked ? el("span", { className: "visually-hidden" }, `, ${blocked} blocked`) : "",
  );

  if (!report) {
    main.replaceChildren(
      el(
        "section",
        {
          id: `panel-${state.view}`,
          role: "tabpanel",
          "aria-labelledby": `tab-${state.view}`,
          "aria-busy": String(!empty),
        },
        empty ? renderEmpty(state.view, empty, actions) : skeleton(state.view),
      ),
    );
    return;
  }
  const views = {
    crawlers: () => renderCrawlers(report, state, actions),
    content: () => renderContent(report, actions),
    grade: () => renderGrade(report, actions),
    signals: () => renderSignals(report, state, actions),
    markdown: () => renderMarkdown(report),
    llms: () => renderLlms(report),
    tools: () => renderAgentTools(report),
    "user-agent": () => renderUserAgent(state, actions),
  } satisfies Record<View, () => unknown>;
  const active = document.activeElement;
  const restore = active === document.body || main.contains(active) ? focusKey : null;
  const scroll = document.body.scrollTop;
  main.replaceChildren(
    el(
      "section",
      { id: `panel-${state.view}`, role: "tabpanel", "aria-labelledby": `tab-${state.view}` },
      isRobotsUrl(state.tab?.url) ? renderRobotsView(state, actions) : null,
      views[state.view](),
    ),
  );
  if (restore) {
    main
      .querySelector<HTMLElement>(`[data-focus="${CSS.escape(restore)}"]`)
      ?.focus({ preventScroll: true });
  }
  document.body.scrollTop = scroll;
  if (state.focusPathTester) {
    const input = main.querySelector<HTMLElement>('[data-focus="path-input"]');
    if (input) {
      state.focusPathTester = false;
      input.focus({ preventScroll: true });
      input.scrollIntoView({ block: "center" });
    }
  }
};

// The link context menu stores the link, then opens the popup: show it in the path tester.
const usePendingLink = (value: unknown) => {
  if (!isFreshPendingLink(value, Date.now()) || !state.tab?.url) {
    return false;
  }
  const link = new URL(value.url);
  if (link.origin !== new URL(state.tab.url).origin) {
    return false;
  }
  setTestPath(`${link.pathname}${link.search}`);
  state.view = "crawlers";
  saveView();
  state.focusPathTester = true;
  render();
  return true;
};

const toggleIn = <T>(set: Set<T>, value: T) => {
  if (!set.delete(value)) {
    set.add(value);
  }
};

const saveResult = () =>
  state.report && state.tab?.url
    ? ReportCache.use((cache) =>
        cache.set(state.tab!.url!, {
          report: state.report!,
          liveTest: state.liveTest,
          at: state.checkedAt ?? Date.now(),
        }),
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
        state.loading = true;
        render();
        // The persistent live region announces it; one created with the skeleton may not be.
        status.textContent = "Checking this page…";
      }
      const outcome = yield* Effect.result(scanTab(tab.id!));
      state.loading = false;
      if (!hadReport) {
        status.textContent = "";
      }
      rescanButton.disabled = false;
      setRefreshing(false);
      if (outcome._tag === "Failure") {
        const error = outcome.failure;
        if (hadReport) {
          flash(`Couldn't refresh: ${errorMessage(error)}`);
        } else if (error._tag === "ScriptError" && error.restricted) {
          showEmpty("restricted");
        } else {
          showEmpty("error", errorMessage(error));
        }
        return;
      }
      state.empty = null;
      actionsBar.hidden = false;
      state.data = outcome.success;
      state.report = analyze(state.data, state.liveTest);
      state.checkedAt = Date.now();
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
  // Like the live test, this runs synchronously up to the permission prompt, so the click still
  // counts as the user gesture. Rewriting headers after the reload needs access to the site.
  applyUserAgent: (choice) => {
    const tabId = state.tab?.id;
    const url = state.tab?.url;
    if (tabId === undefined || !url) {
      return;
    }
    const { origin } = new URL(url);
    runtime.runFork(
      Effect.gen(function* () {
        yield* Browser.use((browser) => browser.requestHostAccess(origin));
        state.activeUserAgent = yield* UserAgents.use((agents) =>
          agents.apply(tabId, origin, choice),
        );
        render();
        flash(`Reloading as ${choice.name}…`);
        yield* Browser.use((browser) => browser.reloadTab(tabId));
        yield* Effect.promise(() => scan());
      }).pipe(
        Effect.catch((error) =>
          Effect.sync(() =>
            flash(
              error._tag === "PermissionDenied"
                ? "Switching the user agent needs access to this site."
                : `Couldn't switch the user agent: ${errorMessage(error)}`,
            ),
          ),
        ),
      ),
    );
  },
  stopUserAgent: () => {
    const tabId = state.tab?.id;
    if (tabId === undefined) {
      return;
    }
    runtime.runFork(
      Effect.gen(function* () {
        yield* UserAgents.use((agents) => agents.stop(tabId));
        state.activeUserAgent = null;
        render();
        flash("Switching back and reloading…");
        yield* Browser.use((browser) => browser.reloadTab(tabId));
        yield* Effect.promise(() => scan());
      }).pipe(
        Effect.catch((error) =>
          Effect.sync(() => flash(`Couldn't switch back: ${errorMessage(error)}`)),
        ),
      ),
    );
  },
  saveUserAgent: (choice) => {
    runtime.runFork(
      Effect.gen(function* () {
        const saved = yield* UserAgents.use((agents) => agents.save(choice));
        state.userAgents = yield* UserAgents.use((agents) => agents.list());
        render();
        flash(`Saved ${saved.name}.`);
      }).pipe(
        Effect.catch((error) => Effect.sync(() => flash(`Couldn't save: ${errorMessage(error)}`))),
      ),
    );
  },
  // Starts over, the same as reopening the popup.
  retry: () => location.reload(),
  removeUserAgent: (id) => {
    runtime.runFork(
      Effect.gen(function* () {
        yield* UserAgents.use((agents) => agents.remove(id));
        state.userAgents = yield* UserAgents.use((agents) => agents.list());
        render();
        flash("Deleted the user agent.");
      }).pipe(
        Effect.catch((error) =>
          Effect.sync(() => flash(`Couldn't delete: ${errorMessage(error)}`)),
        ),
      ),
    );
  },
  openRobotsView: () => {
    const tabId = state.tab?.id;
    if (tabId === undefined) {
      return;
    }
    runtime.runFork(
      Browser.use((browser) => browser.showRobotsView(tabId)).pipe(
        Effect.match({
          onSuccess: (shown) =>
            shown ? window.close() : flash("The site doesn't serve this file as plain text."),
          onFailure: (error) => flash(`Couldn't open the view: ${errorMessage(error)}`),
        }),
      ),
    );
  },
  // Turning it on runs synchronously up to the permission prompt, like the live test. The browser
  // may close the popup for that prompt, so the background script does the rest from the setting.
  toggleRobotsView: () => {
    const setRobotsView = (on: boolean) =>
      Browser.use((browser) => browser.writeLocal(robotsViewKey, on)).pipe(
        Effect.andThen(
          Effect.sync(() => {
            state.robotsView = on;
            render();
          }),
        ),
        Effect.catch((error) =>
          Effect.sync(() => flash(`Couldn't save the setting: ${errorMessage(error)}`)),
        ),
      );
    if (state.robotsView) {
      runtime.runFork(
        setRobotsView(false).pipe(
          Effect.andThen(Browser.use((browser) => browser.dropHostAccess(...allSites))),
        ),
      );
      return;
    }
    runtime.runFork(
      Browser.use((browser) => browser.requestHostAccess(...allSites)).pipe(
        Effect.andThen(setRobotsView(true)),
        Effect.andThen(Effect.sync(() => flash("robots.txt files now open explained."))),
        Effect.catch(() =>
          setRobotsView(false).pipe(
            Effect.andThen(
              Effect.sync(() => flash("Explaining every robots.txt needs access to all sites.")),
            ),
          ),
        ),
      ),
    );
    runtime.runFork(
      Browser.use((browser) => browser.writeLocal(robotsViewKey, true)).pipe(Effect.ignore),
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
          runLiveTest(
            tab.id!,
            data,
            () => {
              state.testing = true;
              render();
              flash("Testing live as each crawler…");
            },
            state.askAccess,
          ),
        );
        state.testing = false;
        if (outcome._tag === "Failure") {
          const error = outcome.failure;
          if (error._tag === "HeadersNotApplied") {
            state.askAccess = true;
          }
          flash(
            error._tag === "PermissionDenied"
              ? "Live tests need access to this site."
              : error._tag === "HeadersNotApplied"
                ? "Your browser didn't apply the crawler user agents, so test again and allow access to this site."
                : `Live test failed: ${errorMessage(error)}`,
          );
          render();
          return;
        }
        state.askAccess = false;
        state.liveTest = outcome.success;
        // A rescan may have finished during the test; its data is the newer.
        state.report = analyze(state.data ?? data, state.liveTest);
        state.checkedAt = Date.now();
        render();
        const blocked = state.report.verdicts.filter(
          (verdict) => verdict.probe && verdict.level === "block" && verdict.robots.allowed,
        ).length;
        flash(
          blocked
            ? `${blocked} crawler${blocked === 1 ? " is" : "s are"} blocked by the server.`
            : "The live test is done.",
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
  saveView();
  document.body.scrollTop = 0;
  render();
});

tabsBar.addEventListener("keydown", (event) => {
  // A vertical tablist: Up and Down move between tabs, and Left and Right still work.
  const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
  if (!step) {
    return;
  }
  event.preventDefault();
  const tabs = [...tabsBar.querySelectorAll<HTMLElement>("[role=tab]")];
  const index = tabs.findIndex((tab) => tabView(tab) === state.view);
  const next = tabs[(index + step + tabs.length) % tabs.length]!;
  state.view = tabView(next);
  saveView();
  render();
  next.focus();
});

rescanButton.addEventListener("click", () => void scan());
copyButton.addEventListener("click", () => {
  if (state.report) {
    actions.copy(
      reportText(state.report, state.checkedAt ?? Date.now()),
      "Copied the report as Markdown.",
    );
  }
});

const init = Effect.gen(function* () {
  const tab = yield* Browser.use((browser) => browser.activeTab());
  state.tab = tab ?? null;
  const robotsView = yield* Browser.use((browser) => browser.readLocal(robotsViewKey)).pipe(
    Effect.orElseSucceed(() => false),
  );
  state.robotsView =
    robotsView === true && (yield* Browser.use((browser) => browser.hasHostAccess(...allSites)));
  const lastView = yield* Browser.use((browser) => browser.readStorage(lastViewKey)).pipe(
    Effect.orElseSucceed(() => undefined),
  );
  if (isView(lastView)) {
    state.view = lastView;
  }
  if (!tab?.url || !tab.id || !/^https?:/.test(tab.url)) {
    showEmpty("no-site");
    return false;
  }
  renderSiteBar(siteBar, tab);
  state.userAgents = yield* UserAgents.use((agents) => agents.list());
  const tabId = tab.id;
  state.activeUserAgent = Option.getOrNull(yield* UserAgents.use((agents) => agents.active(tabId)));
  // The menu writes the link just before it opens the popup, so it may land a moment later.
  const linkKey = `${pendingLinkPrefix}${tab.id}`;
  const pending = yield* Browser.use((browser) => browser.readStorage(linkKey)).pipe(
    Effect.orElseSucceed(() => undefined),
  );
  if (pending === undefined) {
    yield* Browser.use((browser) =>
      browser.watchStorage(linkKey, (value) => {
        if (usePendingLink(value)) {
          runtime.runFork(
            Browser.use((browser) => browser.removeStorage(linkKey)).pipe(Effect.ignore),
          );
        }
      }),
    );
  } else {
    usePendingLink(pending);
    yield* Browser.use((browser) => browser.removeStorage(linkKey)).pipe(Effect.ignore);
  }
  // Show the last result for this URL straight away; a fresh check follows.
  const cached = yield* ReportCache.use((cache) => cache.get(tab.url!));
  if (Option.isSome(cached)) {
    state.report = cached.value.report;
    state.liveTest = cached.value.liveTest;
    state.checkedAt = cached.value.at;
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
    showEmpty("error", errorMessage(error));
  });
