import { Context, Effect, Layer } from "effect";
import { probeRuleBase } from "../../constants/limits.ts";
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
    requestHostAccess(origin: string): Effect.Effect<void, PermissionDenied>;
    /** Adds session rules under IDs no other rule uses, so tests in other tabs keep theirs. */
    addSessionRules(rules: Omit<DnrRule, "id">[]): Effect.Effect<number[], RulesError>;
    removeSessionRules(ids: number[]): Effect.Effect<void, RulesError>;
    /** Session rule IDs that matched requests in the tab since `since`, or null if unknown. */
    matchedSessionRules(tabId: number, since: number): Effect.Effect<Set<number> | null>;
    readStorage(key: string): Effect.Effect<unknown, StorageError>;
    writeStorage(key: string, value: unknown): Effect.Effect<void, StorageError>;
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
      requestHostAccess: (origin) =>
        Effect.tryPromise({
          try: () => api.permissions.request({ origins: [`${origin}/*`] }),
          catch: () => new PermissionDenied({ origin }),
        }).pipe(
          Effect.flatMap((granted) =>
            granted ? Effect.void : Effect.fail(new PermissionDenied({ origin })),
          ),
        ),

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
    }),
  );
}
