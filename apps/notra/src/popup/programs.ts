import { Effect } from "effect";
import { crawlers } from "../constants/crawlers.ts";
import { blockTags, acceptHtml } from "../constants/html.ts";
import {
  liveTestTimeout,
  maxHtmlBytes,
  maxJsonBytes,
  maxRobotsBytes,
  probeParam,
  probeTextLimit,
  scanTimeout,
} from "../constants/limits.ts";
import type { HttpRedirect, LiveTest, PageData } from "../types/page.ts";
import { catalogCardUrls } from "../analysis/mcp.ts";
import { fetchCapped } from "../page/fetch.ts";
import { clientHints } from "../constants/headers.ts";
import { probeRulePriority } from "../constants/user-agent.ts";
import { HeadersNotApplied } from "./errors.ts";
import { Browser } from "./services/browser.ts";

/**
 * Runs the page script in the tab and returns what a crawler would see there. Server Cards an AI
 * catalog links to can live on another host; cards must allow any origin, so the popup fetches them.
 */
export const scanTab = Effect.fn("scanTab")(function* (tabId: number) {
  const browser = yield* Browser;
  const data = yield* browser.callPage(tabId, "collectPage", {
    maxHtmlBytes,
    maxRobotsBytes,
    blockTags,
  });
  const catalogCards = yield* Effect.forEach(
    catalogCardUrls(data),
    (url) =>
      Effect.promise(() =>
        fetchCapped(url, maxJsonBytes, { accept: "application/json, */*;q=0.1" }),
      ),
    { concurrency: "unbounded" },
  );
  return { ...data, catalogCards } satisfies PageData;
}, Effect.timeout(scanTimeout));

// The rules match the parameter at the end of the URL, so an existing one is moved there.
const probeUrl = (url: string, id: string) => {
  const target = new URL(url);
  target.searchParams.delete(probeParam);
  target.searchParams.append(probeParam, id);
  return target.href;
};

/**
 * Requests the page's http:// address from the popup, which isn't held to the page's mixed-content
 * rules, and follows any redirects. Only the final URL matters, so the body isn't read.
 */
const requestHttp = Effect.fn("requestHttp")(function* (url: string) {
  const target = new URL(url);
  target.protocol = "http:";
  const from = target.href;
  const result = yield* Effect.promise(() => fetchCapped(from, 0, { readBodyIf: () => false }));
  return { kind: "fetched", from, result } satisfies HttpRedirect;
});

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
 *
 * On an HTTPS page the test also checks that http:// redirects to HTTPS. That needs access to the
 * http:// site, which activeTab doesn't cover, so the run asks for it in the same prompt. A refusal
 * only skips that check, unless the crawler requests needed the access too.
 */
export const runLiveTest = Effect.fn("runLiveTest")(
  function* (tabId: number, data: PageData, onStart: () => void, askAccess: boolean) {
    const browser = yield* Browser;
    const secure = data.url.startsWith("https://");
    const httpOrigin = `http://${new URL(data.origin).host}`;
    const origins = [
      ...(askAccess || secure ? [data.origin] : []),
      ...(secure ? [httpOrigin] : []),
    ];
    const access = yield* Effect.result(
      origins.length ? browser.requestHostAccess(...origins) : Effect.void,
    );
    if (access._tag === "Failure" && askAccess) {
      return yield* access.failure;
    }
    yield* Effect.sync(onStart);
    const httpRedirect = yield* !secure
      ? Effect.succeed(null)
      : access._tag === "Failure"
        ? Effect.succeed<HttpRedirect>({ kind: "denied" })
        : requestHttp(data.url);
    const startedAt = Date.now();

    const probing = crawlers.filter((crawler) => crawler.ua);
    const rules = probing.map((crawler) => ({
      priority: probeRulePriority,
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
    return { results, httpRedirect, at: Date.now() } satisfies LiveTest;
  },
  Effect.timeout(liveTestTimeout),
  Effect.scoped,
);
