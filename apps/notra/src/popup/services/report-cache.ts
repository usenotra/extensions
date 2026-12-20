import { Context, Effect, Layer, Option, Predicate } from "effect";
import {
  cachedTextLimit,
  cacheKey,
  cacheVersion,
  maxCachedReports,
} from "../../constants/limits.ts";
import type { CachedReport } from "../../types/popup.ts";
import { Browser } from "./browser.ts";

type Entry = CachedReport & { readonly version: number };

// Reports are our own output, so only the envelope is checked: a cache written by an older
// version of the extension is ignored instead of rendered.
const isEntry = (value: unknown): value is Entry =>
  Predicate.isObject(value) &&
  "version" in value &&
  value.version === cacheVersion &&
  "at" in value &&
  typeof value.at === "number" &&
  "report" in value &&
  Predicate.isObject(value.report);

const cacheId = (url: string) => url.split("#")[0]!;

/** The last result per URL, so reopening the popup shows it straight away. */
export class ReportCache extends Context.Service<
  ReportCache,
  {
    get(url: string): Effect.Effect<Option.Option<CachedReport>>;
    set(url: string, entry: Omit<CachedReport, "at">): Effect.Effect<void>;
  }
>()("notra/popup/services/ReportCache") {
  static readonly layer = Layer.effect(ReportCache)(
    Effect.gen(function* () {
      const browser = yield* Browser;

      const readAll = browser.readStorage(cacheKey).pipe(
        Effect.map((value): Record<string, unknown> =>
          Predicate.isObject(value) ? { ...value } : {},
        ),
        Effect.orElseSucceed((): Record<string, unknown> => ({})),
      );

      const get = Effect.fn("ReportCache.get")(function* (url: string) {
        const entry = (yield* readAll)[cacheId(url)];
        return isEntry(entry)
          ? Option.some<CachedReport>({
              report: entry.report,
              liveTest: entry.liveTest ?? null,
              at: entry.at,
            })
          : Option.none<CachedReport>();
      });

      const set = Effect.fn("ReportCache.set")(
        function* (url: string, { report, liveTest }: Omit<CachedReport, "at">) {
          const all = yield* readAll;
          all[cacheId(url)] = {
            version: cacheVersion,
            at: Date.now(),
            liveTest,
            report: {
              ...report,
              content: { ...report.content, text: report.content.text.slice(0, cachedTextLimit) },
            },
          } satisfies Entry;
          const newest = Object.entries(all)
            .map(([id, value]) => [id, isEntry(value) ? value.at : 0] as const)
            .sort(([, a], [, b]) => b - a)
            .slice(0, maxCachedReports)
            .map(([id]) => [id, all[id]]);
          yield* browser.writeStorage(cacheKey, Object.fromEntries(newest));
        },
        // A full or unavailable cache only costs the instant reopen, so it never fails a scan.
        Effect.catch((error) => Effect.logWarning("Couldn't cache the report", error)),
      );

      return ReportCache.of({ get, set });
    }),
  );
}
