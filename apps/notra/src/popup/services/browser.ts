import { Context, Effect, Layer } from "effect";
import { probeRuleBase } from "../../constants/limits.ts";
import { robotsScriptFile, robotsStyleFile } from "../../constants/robots-view.ts";
import type { PageMethod } from "../../types/popup.ts";
import type { PageApi } from "../../types/page.ts";
import { PermissionDenied, RulesError, ScriptError, StorageError } from "../errors.ts";

type DnrRule = chrome.declarativeNetRequest.Rule;

const api = globalThis.browser ?? chrome;

const restrictedPattern =
  /cannot be scripted|cannot access|extensions gallery|missing host permission|chrome:\/\//i;

const toScriptError = (cause: unknown) => {
  const message = cause instanceof Error ? cause.message : String(cause);
  return new ScriptError({ message, restricted: restrictedPattern.test(message) });
};

/** The WebExtension APIs the popup uses, as Effects. */
export class Browser extends Context.Service<
  Browser,
  {
    activeTab(): Effect.Effect<chrome.tabs.Tab | undefined>;
    callPage<M extends PageMethod>(
      tabId: number,
      method: M,
      options: Parameters<PageApi[M]>[0],
    ): Effect.Effect<Awaited<ReturnType<PageApi[M]>>, ScriptError>;
    /** Asks for every origin in one prompt; resolves without one when they're already granted. */
    requestHostAccess(...origins: string[]): Effect.Effect<void, PermissionDenied>;
    /** Whether every origin is already granted, without asking. */
    hasHostAccess(...origins: string[]): Effect.Effect<boolean>;
    /** Gives the origins back; the browser keeps `activeTab` access to a clicked tab. */
    dropHostAccess(...origins: string[]): Effect.Effect<void>;
    /** Opens the robots.txt view in the tab. False when the page isn't a plain-text file. */
    showRobotsView(tabId: number): Effect.Effect<boolean, ScriptError>;
    /** Local storage stays after the browser closes. */
    readLocal(key: string): Effect.Effect<unknown, StorageError>;
    writeLocal(key: string, value: unknown): Effect.Effect<void, StorageError>;
    /** Adds session rules under IDs no other rule uses, so tests in other tabs keep theirs. */
    addSessionRules(rules: Omit<DnrRule, "id">[]): Effect.Effect<number[], RulesError>;
    removeSessionRules(ids: number[]): Effect.Effect<void, RulesError>;
    /** Session rule IDs that matched requests in the tab since `since`, or null if unknown. */
    matchedSessionRules(tabId: number, since: number): Effect.Effect<Set<number> | null>;
    readStorage(key: string): Effect.Effect<unknown, StorageError>;
    writeStorage(key: string, value: unknown): Effect.Effect<void, StorageError>;
    removeStorage(key: string): Effect.Effect<void, StorageError>;
    /** Calls `onValue` when `key` is set in session storage while the popup is open. */
    watchStorage(key: string, onValue: (value: unknown) => void): Effect.Effect<void>;
    /** Synced storage entries whose keys start with `prefix`. */
    readSynced(prefix: string): Effect.Effect<unknown[], StorageError>;
    writeSynced(entries: Record<string, unknown>): Effect.Effect<void, StorageError>;
    removeSynced(keys: string[]): Effect.Effect<void, StorageError>;
    /** Reloads the tab and waits until it has loaded again, or for at most 20 seconds. */
    reloadTab(tabId: number): Effect.Effect<void>;
    /** A short badge on the toolbar icon for one tab; empty clears it. */
    setBadge(tabId: number, text: string): Effect.Effect<void>;
  }
>()("notra/popup/services/Browser") {
  static readonly layer = Layer.succeed(Browser)(
    Browser.of({
      activeTab: () =>
        Effect.promise(() => api.tabs.query({ active: true, currentWindow: true })).pipe(
          Effect.map(([tab]) => tab),
        ),

      // page.js defines globalThis.__notraPage in the tab's isolated world; the second call
      // runs the requested method there and returns its (structured-cloned) result.
      callPage: (tabId, method, options) =>
        Effect.tryPromise({
          try: async () => {
            await api.scripting.executeScript({ target: { tabId }, files: ["page.js"] });
            const [result] = await api.scripting.executeScript({
              target: { tabId },
              func: (name: PageMethod, arg: unknown) =>
                (globalThis.__notraPage![name] as (value: unknown) => Promise<unknown>)(arg),
              args: [method, options],
            });
            return result?.result as never;
          },
          catch: toScriptError,
        }),

      // Must run straight from a click: the browser only shows the prompt for a user gesture.
      requestHostAccess: (...origins) => {
        const origin = origins.join(", ");
        return Effect.tryPromise({
          try: () => api.permissions.request({ origins: origins.map((value) => `${value}/*`) }),
          catch: () => new PermissionDenied({ origin }),
        }).pipe(
          Effect.flatMap((granted) =>
            granted ? Effect.void : Effect.fail(new PermissionDenied({ origin })),
          ),
        );
      },

      hasHostAccess: (...origins) =>
        Effect.tryPromise(() =>
          api.permissions.contains({ origins: origins.map((value) => `${value}/*`) }),
        ).pipe(Effect.orElseSucceed(() => false)),

      dropHostAccess: (...origins) =>
        Effect.tryPromise(() =>
          api.permissions.remove({ origins: origins.map((value) => `${value}/*`) }),
        ).pipe(Effect.ignore),

      showRobotsView: (tabId) =>
        Effect.tryPromise({
          try: async () => {
            const target = { tabId };
            await api.scripting.insertCSS({ target, files: [robotsStyleFile] });
            await api.scripting.executeScript({ target, files: [robotsScriptFile] });
            const [shown] = await api.scripting.executeScript({
              target,
              func: () => globalThis.__notraRobots?.show() ?? false,
            });
            return shown?.result === true;
          },
          catch: toScriptError,
        }),

      readLocal: (key) =>
        Effect.tryPromise({
          try: async () => (await api.storage.local.get(key))[key],
          catch: (cause) => new StorageError({ cause }),
        }),

      writeLocal: (key, value) =>
        Effect.tryPromise({
          try: () => api.storage.local.set({ [key]: value }),
          catch: (cause) => new StorageError({ cause }),
        }),

      addSessionRules: (rules) =>
        Effect.tryPromise({
          try: async () => {
            const used = new Set(
              (await api.declarativeNetRequest.getSessionRules()).map((rule) => rule.id),
            );
            const ids: number[] = [];
            for (let id = probeRuleBase; ids.length < rules.length; id += 1) {
              if (!used.has(id)) {
                ids.push(id);
              }
            }
            await api.declarativeNetRequest.updateSessionRules({
              addRules: rules.map((rule, index) => ({ ...rule, id: ids[index]! })),
            });
            return ids;
          },
          catch: (cause) => new RulesError({ cause }),
        }),

      removeSessionRules: (ids) =>
        Effect.tryPromise({
          try: () => api.declarativeNetRequest.updateSessionRules({ removeRuleIds: ids }),
          catch: (cause) => new RulesError({ cause }),
        }),

      // Allowed by activeTab for the tab the extension was opened on. Returns null where the API is
      // missing or refuses, so callers can't tell either way.
      matchedSessionRules: (tabId, since) =>
        Effect.tryPromise(() =>
          api.declarativeNetRequest.getMatchedRules({ tabId, minTimeStamp: since }),
        ).pipe(
          Effect.map(
            ({ rulesMatchedInfo }) =>
              new Set(
                rulesMatchedInfo
                  .filter((info) => info.rule.rulesetId === "_session")
                  .map((info) => info.rule.ruleId),
              ),
          ),
          Effect.orElseSucceed(() => null),
        ),

      // Session storage lives in memory and clears when the browser closes.
      readStorage: (key) =>
        Effect.tryPromise({
          try: async () => (await (api.storage.session ?? api.storage.local).get(key))[key],
          catch: (cause) => new StorageError({ cause }),
        }),

      writeStorage: (key, value) =>
        Effect.tryPromise({
          try: () => (api.storage.session ?? api.storage.local).set({ [key]: value }),
          catch: (cause) => new StorageError({ cause }),
        }),

      removeStorage: (key) =>
        Effect.tryPromise({
          try: () => (api.storage.session ?? api.storage.local).remove(key),
          catch: (cause) => new StorageError({ cause }),
        }),

      // Like the Search Console extension's saved filters: one synced key per item.
      readSynced: (prefix) =>
        Effect.tryPromise({
          try: async () =>
            Object.entries(await api.storage.sync.get(null))
              .filter(([key]) => key.startsWith(prefix))
              .map(([, value]) => value),
          catch: (cause) => new StorageError({ cause }),
        }),

      writeSynced: (entries) =>
        Effect.tryPromise({
          try: () => api.storage.sync.set(entries),
          catch: (cause) => new StorageError({ cause }),
        }),

      removeSynced: (keys) =>
        Effect.tryPromise({
          try: () => api.storage.sync.remove(keys),
          catch: (cause) => new StorageError({ cause }),
        }),

      reloadTab: (tabId) =>
        Effect.callback<void>((resume) => {
          const done = () => {
            api.tabs.onUpdated.removeListener(listener);
            resume(Effect.void);
          };
          const listener = (id: number, change: { status?: string }) => {
            if (id === tabId && change.status === "complete") {
              done();
            }
          };
          api.tabs.onUpdated.addListener(listener);
          api.tabs.reload(tabId, { bypassCache: true }).catch(done);
          return Effect.sync(() => api.tabs.onUpdated.removeListener(listener));
        }).pipe(Effect.timeout("20 seconds"), Effect.ignore),

      setBadge: (tabId, text) =>
        Effect.tryPromise(async () => {
          await api.action.setBadgeText({ tabId, text });
          if (text) {
            await api.action.setBadgeBackgroundColor({ tabId, color: "#8B5CF6" });
          }
        }).pipe(Effect.ignore),

      watchStorage: (key, onValue) =>
        Effect.sync(() =>
          api.storage.onChanged.addListener((changes, area) => {
            const change = changes[key];
            if (area === "session" && change?.newValue !== undefined) {
              onValue(change.newValue);
            }
          }),
        ),
    }),
  );
}
