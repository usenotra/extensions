import { Effect } from "effect";
import { crawlers } from "../constants/crawlers.ts";
import { blockTags, acceptHtml } from "../constants/html.ts";
import {
  liveTestTimeout,
  maxHtmlBytes,
  maxRobotsBytes,
  probeParam,
  probeRuleBase,
  probeTextLimit,
  scanTimeout,
} from "../constants/limits.ts";
import type { LiveTest, PageData } from "../types/page.ts";
import { Browser } from "./services/browser.ts";

/** Runs the page script in the tab and returns what a crawler would see there. */
export const scanTab = Effect.fn("scanTab")(function* (tabId: number) {
  const browser = yield* Browser;
  return yield* browser.callPage(tabId, "collectPage", { maxHtmlBytes, maxRobotsBytes, blockTags });
}, Effect.timeout(scanTimeout));

const probeUrl = (url: string, id: string) => {
  const target = new URL(url);
  target.searchParams.set(probeParam, id);
  return target.href;
};

/**
 * Requests the page once per crawler with its User-Agent. Pages can't set that header, so
 * each request gets a session rule matched by its probe parameter and scoped to the tab. The
 * rules are a resource: they're removed when the test ends, fails or times out.
 */
export const runLiveTest = Effect.fn("runLiveTest")(
  function* (tabId: number, data: PageData, onStart: () => void) {
    const browser = yield* Browser;
    // Rewriting the User-Agent header needs host access to the site; ask for this site only.
    yield* browser.requestHostAccess(data.origin);
    yield* Effect.sync(onStart);

    const probing = crawlers.filter((crawler) => crawler.ua);
    const rules = probing.map((crawler, index) => ({
      id: probeRuleBase + index,
      priority: 1,
      action: {
        type: "modifyHeaders" as chrome.declarativeNetRequest.RuleActionType,
        requestHeaders: [
          { header: "user-agent", operation: "set", value: crawler.ua! },
          { header: "accept", operation: "set", value: acceptHtml },
          { header: "sec-ch-ua", operation: "remove" },
          { header: "sec-ch-ua-mobile", operation: "remove" },
          { header: "sec-ch-ua-platform", operation: "remove" },
        ] as chrome.declarativeNetRequest.ModifyHeaderInfo[],
      },
      condition: {
        urlFilter: `${probeParam}=${crawler.id}|`,
        tabIds: [tabId],
        resourceTypes: ["xmlhttprequest" as chrome.declarativeNetRequest.ResourceType],
      },
    }));

    yield* Effect.acquireRelease(browser.replaceSessionRules(rules), () =>
      browser.removeSessionRules(rules.map((rule) => rule.id)).pipe(Effect.ignore),
    );

    const results = yield* browser.callPage(tabId, "probeCrawlers", {
      limit: probeTextLimit,
      probeParam,
      probes: [
        { id: "baseline", url: probeUrl(data.url, "baseline") },
        ...probing.map((crawler) => ({ id: crawler.id, url: probeUrl(data.url, crawler.id) })),
      ],
    });
    return { results, at: Date.now() } satisfies LiveTest;
  },
  Effect.timeout(liveTestTimeout),
  Effect.scoped,
);
