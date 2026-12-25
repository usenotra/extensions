import { Context, Effect, Layer, Option, Schema } from "effect";
import { clientHints } from "../../constants/headers.ts";
import {
  activeUserAgentPrefix,
  maxSavedUserAgents,
  userAgentPrefix,
  userAgentResourceTypes,
  userAgentRulePriority,
} from "../../constants/user-agent.ts";
import { ActiveUserAgent, SavedUserAgent } from "../../schemas/user-agent.ts";
import type {
  ActiveUserAgent as Active,
  SavedUserAgent as Saved,
  UserAgentChoice,
} from "../../types/user-agent.ts";
import { RulesError, type StorageError } from "../errors.ts";
import { Browser } from "./browser.ts";

const decodeSaved = Schema.decodeUnknownOption(SavedUserAgent);
const decodeActive = Schema.decodeUnknownOption(ActiveUserAgent);

const removeHeader = (header: string): chrome.declarativeNetRequest.ModifyHeaderInfo => ({
  header,
  operation: "remove",
});

const activeKey = (tabId: number) => `${activeUserAgentPrefix}${tabId}`;

/**
 * Switches a tab's user agent, so you can browse a site the way a crawler asks for it, and keeps
 * the user agents you save. The switch is a session rule scoped to the tab: it ends when you stop
 * it, close the tab (the background script removes it) or close the browser.
 */
export class UserAgents extends Context.Service<
  UserAgents,
  {
    list(): Effect.Effect<Saved[]>;
    save(choice: UserAgentChoice): Effect.Effect<Saved, StorageError>;
    remove(id: string): Effect.Effect<void, StorageError>;
    active(tabId: number): Effect.Effect<Option.Option<Active>>;
    apply(
      tabId: number,
      origin: string,
      choice: UserAgentChoice,
    ): Effect.Effect<Active, RulesError | StorageError>;
    stop(tabId: number): Effect.Effect<void, RulesError | StorageError>;
  }
>()("notra/popup/services/UserAgents") {
  static readonly layer = Layer.effect(UserAgents)(
    Effect.gen(function* () {
      const browser = yield* Browser;

      const list = Effect.fn("UserAgents.list")(function* () {
        const values = yield* browser
          .readSynced(userAgentPrefix)
          .pipe(Effect.orElseSucceed((): unknown[] => []));
        return values
          .flatMap((value) => Option.toArray(decodeSaved(value)))
          .sort((a, b) => a.name.localeCompare(b.name));
      });

      const save = Effect.fn("UserAgents.save")(function* ({ name, ua }: UserAgentChoice) {
        const existing = (yield* list()).find((item) => item.ua === ua.trim());
        const value: Saved = {
          id: existing?.id ?? crypto.randomUUID(),
          name: name.trim(),
          ua: ua.trim(),
          updatedAt: Date.now(),
        };
        yield* browser.writeSynced({ [`${userAgentPrefix}${value.id}`]: value });
        const all = yield* list();
        // storage.sync holds about 500 items; the oldest saved user agents make room.
        const extra = [...all]
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(maxSavedUserAgents)
          .map((item) => `${userAgentPrefix}${item.id}`);
        if (extra.length) {
          yield* browser.removeSynced(extra);
        }
        return value;
      });

      const remove = Effect.fn("UserAgents.remove")(function* (id: string) {
        yield* browser.removeSynced([`${userAgentPrefix}${id}`]);
      });

      const active = Effect.fn("UserAgents.active")(function* (tabId: number) {
        const value = yield* browser
          .readStorage(activeKey(tabId))
          .pipe(Effect.orElseSucceed((): unknown => undefined));
        return decodeActive(value);
      });

      const stop = Effect.fn("UserAgents.stop")(function* (tabId: number) {
        const current = yield* active(tabId);
        if (Option.isSome(current)) {
          yield* browser.removeSessionRules([current.value.ruleId]);
        }
        yield* browser.removeStorage(activeKey(tabId));
        yield* browser.setBadge(tabId, "");
      });

      const apply = Effect.fn("UserAgents.apply")(function* (
        tabId: number,
        origin: string,
        { name, ua }: UserAgentChoice,
      ) {
        yield* stop(tabId);
        const rule: Omit<chrome.declarativeNetRequest.Rule, "id"> = {
          priority: userAgentRulePriority,
          action: {
            type: "modifyHeaders",
            requestHeaders: [
              { header: "user-agent", operation: "set", value: ua },
              ...clientHints.map(removeHeader),
            ],
          },
          condition: { tabIds: [tabId], resourceTypes: [...userAgentResourceTypes] },
        };
        const [ruleId] = yield* browser.addSessionRules([rule]);
        if (ruleId === undefined) {
          return yield* new RulesError({ cause: "The browser didn't add the rule." });
        }
        const value: Active = { ruleId, name, ua, origin, at: Date.now() };
        yield* browser.writeStorage(activeKey(tabId), value);
        yield* browser.setBadge(tabId, "UA");
        return value;
      });

      return UserAgents.of({ list, save, remove, active, apply, stop });
    }),
  );
}
