import { crawlers } from "../constants/crawlers.ts";
import type { MetaTag } from "../types/directives.ts";
import type { LiveTest, PageData } from "../types/page.ts";
import type { Report } from "../types/report.ts";
import { parseMetaRobots, parseXRobotsTag } from "../utils/directives.ts";
import { parseRobots } from "../utils/robots.ts";
import { contentReport } from "./content.ts";
import { robotsState } from "./robots-state.ts";
import { signalsReport } from "./signals.ts";
import { verdictFor } from "./verdicts.ts";

const knownTokens: ReadonlySet<string> = new Set(crawlers.flatMap((crawler) => crawler.tokens));

/** Turns what the page script collected (and any live test) into the popup's report. */
export const analyze = (data: PageData, liveTest: LiveTest | null): Report => {
  const doc = new DOMParser().parseFromString(data.raw.ok ? data.raw.text : "", "text/html");
  const robotsInfo = robotsState(data.robots);
  const robots = robotsInfo.kind === "ok" && data.robots.ok ? parseRobots(data.robots.text) : null;

  const metas: MetaTag[] = [...doc.querySelectorAll("meta[name]")].map((meta) => ({
    name: meta.getAttribute("name") ?? "",
    content: meta.getAttribute("content") ?? "",
  }));
  const metaScopes = parseMetaRobots(metas, knownTokens);
  const input = {
    data,
    robots,
    robotsInfo,
    metaScopes,
    renderedMetaScopes: parseMetaRobots(data.rendered.metas, knownTokens),
    headerScopes: parseXRobotsTag(data.raw.ok ? data.raw.headers["x-robots-tag"] : undefined),
    probes: new Map((liveTest?.results ?? []).map((probe) => [probe.id, probe])),
  };

  return {
    url: data.url,
    origin: data.origin,
    verdicts: crawlers.map((crawler) => verdictFor(crawler, input)),
    content: contentReport(data, doc),
    signals: signalsReport(data, robots, robotsInfo, metas, metaScopes),
    robots,
    robotsInfo,
  };
};
