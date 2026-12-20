import { Effect } from "effect";
import { crawlers } from "../constants/crawlers.ts";
import { blockTags, acceptHtml } from "../constants/html.ts";
import {
  liveTestTimeout,
  maxHtmlBytes,
  maxRobotsBytes,
  probeParam,
  probeTextLimit,
  scanTimeout,
} from "../constants/limits.ts";
import type { LiveTest, PageData } from "../types/page.ts";
import { HeadersNotApplied } from "./errors.ts";
import { Browser } from "./services/browser.ts";

// Client hints would tell the site the real browser and platform next to the crawler's user
// agent. These are the ones a site can ask for with Accept-CH.
const clientHints = [
  "sec-ch-ua",
  "sec-ch-ua-mobile",
  "sec-ch-ua-platform",
  "sec-ch-ua-arch",
  "sec-ch-ua-bitness",
  "sec-ch-ua-form-factors",
  "sec-ch-ua-full-version",
  "sec-ch-ua-full-version-list",
  "sec-ch-ua-model",
  "sec-ch-ua-platform-version",
  "sec-ch-ua-wow64",
];

/** Runs the page script in the tab and returns what a crawler would see there. */
export const scanTab = Effect.fn("scanTab")(function* (tabId: number) {
  const browser = yield* Browser;
  return yield* browser.callPage(tabId, "collectPage", { maxHtmlBytes, maxRobotsBytes, blockTags });
}, Effect.timeout(scanTimeout));

// The rules match the parameter at the end of the URL, so an existing one is moved there.
const probeUrl = (url: string, id: string) => {
  const target = new URL(url);
  target.searchParams.delete(probeParam);
  target.searchParams.append(probeParam, id);
  return target.href;
};

/**
 * Requests the page once per crawler with its User-Agent. Pages can't set that header, so
 * each request gets a session rule matched by its probe parameter and scoped to the tab. The
 * rules are a resource: they're removed when the test ends, fails or times out.
 *
 * Rewriting headers needs host access to the site. Clicking the extension grants it for this
 * tab through activeTab, so there's normally no prompt. Afterwards the matched rules are
 * checked: if the browser didn't apply them, the test fails with HeadersNotApplied instead of
 * passing off normal browser requests as crawler ones, and the next run asks for access to
 * this site (`askAccess`).
 */
export const runLiveTest = Effect.fn("runLiveTest")(
  function* (tabId: number, data: PageData, onStart: () => void, askAccess: boolean) {
    const browser = yield* Browser;
    if (askAccess) {
      yield* browser.requestHostAccess(data.origin);
    }
    yield* Effect.sync(onStart);
    const startedAt = Date.now();

    const probing = crawlers.filter((crawler) => crawler.ua);
    const rules = probing.map((crawler) => ({
      priority: 1,
      action: {
        type: "modifyHeaders" as chrome.declarativeNetRequest.RuleActionType,
        requestHeaders: [
          { header: "user-agent", operation: "set", value: crawler.ua! },
          { header: "accept", operation: "set", value: acceptHtml },
          ...clientHints.map((header) => ({ header, operation: "remove" })),
        ] as chrome.declarativeNetRequest.ModifyHeaderInfo[],
      },
      condition: {
        urlFilter: `${probeParam}=${crawler.id}|`,
        tabIds: [tabId],
        resourceTypes: ["xmlhttprequest" as chrome.declarativeNetRequest.ResourceType],
      },
    }));

    const ruleIds = yield* Effect.acquireRelease(browser.addSessionRules(rules), (ids) =>
      browser.removeSessionRules(ids).pipe(Effect.ignore),
    );

    const results = yield* browser.callPage(tabId, "probeCrawlers", {
      limit: probeTextLimit,
      probeParam,
      probes: [
        { id: "baseline", url: probeUrl(data.url, "baseline") },
        ...probing.map((crawler) => ({ id: crawler.id, url: probeUrl(data.url, crawler.id) })),
      ],
    });

    const matched = yield* browser.matchedSessionRules(tabId, startedAt);
    const answered = probing.filter((crawler) =>
      results.some((result) => result.id === crawler.id && result.ok),
    );
    if (
      matched &&
      answered.length &&
      !answered.some((crawler) => matched.has(ruleIds[probing.indexOf(crawler)]!))
    ) {
      return yield* new HeadersNotApplied({ origin: data.origin });
    }
    return { results, at: Date.now() } satisfies LiveTest;
  },
  Effect.timeout(liveTestTimeout),
  Effect.scoped,
);
