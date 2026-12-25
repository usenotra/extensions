import { crawlers } from "../constants/crawlers.ts";
import type { MetaTag } from "../types/directives.ts";
import type { LiveTest, PageData } from "../types/page.ts";
import type { Report } from "../types/report.ts";
import { parseMetaRobots, parseXRobotsTag } from "../utils/directives.ts";
import { extractContent } from "../utils/extract.ts";
import { parseRobots } from "../utils/robots.ts";
import { agentFileStates } from "./agent-files.ts";
import { contentReport } from "./content.ts";
import { agentReadinessScore, contentGrade } from "./grade.ts";
import { llmsReport } from "./llms.ts";
import { mcpReport } from "./mcp.ts";
import { agentTools } from "./webmcp.ts";
import { markdownReport } from "./markdown.ts";
import { pageChecks } from "./page-checks.ts";
import { pageFacts } from "./page-facts.ts";
import { schemaChecks } from "./schema-checks.ts";
import { siteChecks } from "./site-checks.ts";
import { robotsState } from "./robots-state.ts";
import { signalsReport } from "./signals.ts";
import { verdictFor } from "./verdicts.ts";

const knownTokens: ReadonlySet<string> = new Set(crawlers.flatMap((crawler) => crawler.tokens));

// The heading Agentside compares with the markdown's: the <h1> in <main> or <article>, else the
// first <h1>, else <title>.
const pageHeading = (doc: Document): string => {
  const container = doc.querySelector("main") ?? doc.querySelector("article");
  const heading =
    container?.querySelector("h1") ?? doc.querySelector("h1") ?? doc.querySelector("title");
  return heading?.textContent?.replace(/\s+/g, " ").trim() ?? "";
};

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

  const agents = liveTest
    ? crawlers
        .filter((crawler) => crawler.category !== "search")
        .flatMap((crawler) => {
          const probe = input.probes.get(crawler.id);
          return probe ? [{ name: crawler.name, probe }] : [];
        })
    : null;

  const facts = pageFacts(doc, data.url, data.origin);
  const signals = signalsReport(data, robots, robotsInfo, metas, metaScopes);
  const checks = {
    pageChecks: pageChecks(facts, data.rendered.navLinks),
    schemaChecks: schemaChecks(facts, data.url),
    siteChecks: siteChecks({ data, robots, robotsInfo, signals, facts, liveTest }),
  };
  const content = contentReport(data, doc);
  const markdown = markdownReport({ data, pageHeading: pageHeading(doc), agents });

  return {
    url: data.url,
    origin: data.origin,
    verdicts: crawlers.map((crawler) => verdictFor(crawler, input)),
    content,
    ...checks,
    signals,
    markdown,
    llms: llmsReport(data),
    agentTools: {
      listed: data.modelContext.supported && !data.modelContext.error,
      ...agentTools(data),
      mcp: mcpReport(data),
      files: agentFileStates(data),
    },
    grade: contentGrade({
      data,
      html: content.rawOk ? { main: extractContent(doc, data.url), text: content.text } : null,
      facts,
      agentReadiness: agentReadinessScore([
        ...checks.pageChecks,
        ...checks.schemaChecks,
        ...checks.siteChecks,
        ...markdown.checks,
      ]),
      now: new Date(),
    }),
    robots,
    robotsInfo,
  };
};
