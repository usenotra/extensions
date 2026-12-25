import type { DirectiveScopes, MetaTag } from "../types/directives.ts";
import type { FetchResult, PageData } from "../types/page.ts";
import type { FileSignal, SignalsReport } from "../types/report.ts";
import type { ParsedRobots, RobotsState } from "../types/robots.ts";
import { formatBytes } from "../utils/format.ts";
import { looksLikeHtml } from "../utils/html.ts";

const plainFile = (response: FetchResult): FileSignal => {
  if (!response.ok) {
    return { present: false, label: "Not reachable" };
  }
  if (response.status >= 400) {
    return { present: false, label: `Not found (${response.status})` };
  }
  if (looksLikeHtml(response.text)) {
    return { present: false, label: "Serves an HTML page" };
  }
  const declared = Number(response.headers["content-length"]);
  const size = declared || response.bytes;
  return {
    present: true,
    label: `Found, ${formatBytes(size)}${response.truncated && !declared ? "+" : ""}`,
    firstLine:
      response.text
        .split("\n")
        .find((line) => line.trim())
        ?.trim() ?? "",
  };
};

const tdmReservation = (data: PageData, metas: readonly MetaTag[]): FileSignal => {
  const meta = metas.find((m) => m.name.toLowerCase() === "tdm-reservation")?.content;
  const header = data.raw.ok ? data.raw.headers["tdm-reservation"] : undefined;
  if ([meta, header].some((value) => value?.trim() === "1")) {
    return { present: true, label: "Rights reserved (tdm-reservation: 1)" };
  }
  const { tdmrep } = data;
  return tdmrep.ok && tdmrep.status < 400 && !looksLikeHtml(tdmrep.text)
    ? { present: true, label: "Policy at /.well-known/tdmrep.json" }
    : { present: false, label: "Not declared" };
};

/** Site files and page-level directives crawlers look at. */
export const signalsReport = (
  data: PageData,
  robots: ParsedRobots | null,
  robotsInfo: RobotsState,
  metas: readonly MetaTag[],
  metaScopes: DirectiveScopes,
): SignalsReport => {
  const wildcardSignals = robots
    ? robots.groups.filter((g) => g.agents.includes("*")).flatMap((g) => g.contentSignals)
    : [];
  const { sitemap } = data;
  const sitemapOk =
    sitemap.ok && sitemap.status < 400 && /<(urlset|sitemapindex)\b/i.test(sitemap.text);
  const headers = data.raw.ok ? data.raw.headers : {};

  return {
    robots: {
      ...robotsInfo,
      bytes: data.robots.ok ? data.robots.bytes : 0,
      groups: robots?.groups.length ?? 0,
      sitemaps: robots?.sitemaps ?? [],
      schemaMaps: robots?.schemaMaps ?? [],
      contentSignals: wildcardSignals.length
        ? wildcardSignals
        : (robots?.groups.flatMap((g) => g.contentSignals) ?? []),
      contentUsage: robots?.groups.flatMap((g) => g.contentUsage) ?? [],
      unknown: robots?.unknown ?? [],
      text: robots && data.robots.ok ? data.robots.text : "",
      crawlDelays:
        robots?.groups
          .filter((g) => g.crawlDelay)
          .map((g) => `${g.agents.join(", ")}: ${g.crawlDelay}s`) ?? [],
    },
    llms: plainFile(data.llms),
    llmsFull: plainFile(data.llmsFull),
    sitemap: sitemapOk
      ? { present: true, label: "Found at /sitemap.xml" }
      : {
          present: false,
          label: robots?.sitemaps.length ? "Listed in robots.txt only" : "Not found",
        },
    tdmrep: tdmReservation(data, metas),
    xRobotsTag: headers["x-robots-tag"] ?? "",
    contentUsageHeader: headers["content-usage"] ?? "",
    metaRobots: metas
      .filter((m) => m.name.toLowerCase() === "robots" || metaScopes[m.name.toLowerCase()])
      .map((m) => `${m.name}: ${m.content}`),
    server: headers.server ?? "",
  };
};
