import { Effect, Layer, ManagedRuntime, Option } from "effect";
import { analyze } from "../analysis/analyze.ts";
import { collapsedKey } from "../constants/limits.ts";
import type { CategoryId } from "../types/crawler.ts";
import type { PopupActions, PopupState } from "../types/popup.ts";
import { el } from "./dom.ts";
import { runLiveTest, scanTab } from "./programs.ts";
import { reportText } from "./report-text.ts";
import { Browser } from "./services/browser.ts";
import { ReportCache } from "./services/report-cache.ts";
import { renderCrawlers } from "./views/crawlers.ts";
import { renderSiteBar, setRefreshing } from "./views/site-bar.ts";
import { skeleton } from "./views/skeleton.ts";

const runtime = ManagedRuntime.make(ReportCache.layer.pipe(Layer.provideMerge(Browser.layer)));

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const main = byId("main");
const siteBar = byId("site-bar");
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
  checkedAt: null,
  expanded: new Set(),
  collapsed: loadCollapsed(),
  testing: false,
  askAccess: false,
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
  main.replaceChildren(el("p", { className: "empty" }, text));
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

const render = () => {
  const { report } = state;
  if (!report) {
    return;
  }
  const active = document.activeElement;
  const restore = active === document.body || main.contains(active) ? focusKey : null;
  const scroll = document.body.scrollTop;
  main.replaceChildren(el("section", {}, renderCrawlers(report, state, actions)));
  if (restore) {
    main
      .querySelector<HTMLElement>(`[data-focus="${CSS.escape(restore)}"]`)
      ?.focus({ preventScroll: true });
  }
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
        main.replaceChildren(skeleton());
        // The persistent live region announces it; one created with the skeleton may not be.
        status.textContent = "Checking this page…";
      }
      const outcome = yield* Effect.result(scanTab(tab.id!));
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
          showMessage("The browser doesn't let extensions read this page.");
        } else {
          showMessage(`Couldn't check this page: ${errorMessage(error)}`);
        }
        return;
      }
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
                ? "Your browser didn't apply the crawler user agents. Test again to allow access to this site."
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
            : "Live test done.",
        );
        yield* saveResult();
      }),
    );
  },
};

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
    showMessage(`Couldn't start: ${errorMessage(error)}`);
  });
