import type { Crawler, Level } from "./crawler.ts";
import type { ParsedRobots, RobotsCheck, RobotsLine, RobotsState } from "./robots.ts";
import type { McpReport } from "./mcp.ts";
import type { PageData, ProbeResult } from "./page.ts";
import type { AgentTool } from "./webmcp.ts";
import type { AgentFileState } from "./checks.ts";
import type { ContentGrade } from "./grade.ts";

export interface Verdict {
  readonly crawler: Crawler;
  readonly level: Level;
  readonly label: string;
  readonly reasons: string[];
  readonly robots: RobotsCheck;
  readonly probe: ProbeResult | null;
}

export interface ContentReport {
  readonly rawOk: boolean;
  readonly status: number | null;
  readonly error: string | null;
  readonly finalUrl: string;
  readonly redirected: boolean;
  readonly bytes: number;
  readonly truncated: boolean;
  readonly ms: number | null;
  readonly text: string;
  /** Set on a cached report whose text was cut to fit storage. */
  readonly textTruncated?: boolean;
  readonly rawWords: number;
  readonly renderedWords: number;
  readonly coverage: number;
  readonly title: string;
  readonly renderedTitle: string;
  readonly description: string;
  readonly canonical: string;
  readonly canonicalElsewhere: boolean;
  readonly lang: string;
  readonly h1: string[];
  readonly renderedH1: string[];
  readonly headings: number;
  readonly renderedHeadings: number;
  readonly links: number;
  readonly internalLinks: number;
  readonly renderedLinks: number;
  readonly images: number;
  readonly imagesMissingAlt: number;
  readonly jsonLd: { readonly types: string[]; readonly invalid: number };
  readonly dataNosnippet: number;
}

export interface FileSignal {
  readonly present: boolean;
  readonly label: string;
  readonly firstLine?: string;
}

export interface SignalsReport {
  readonly robots: RobotsState & {
    readonly bytes: number;
    readonly groups: number;
    readonly sitemaps: string[];
    readonly schemaMaps: string[];
    readonly contentSignals: string[];
    readonly contentUsage: string[];
    readonly unknown: RobotsLine[];
    readonly text: string;
    readonly crawlDelays: string[];
  };
  readonly llms: FileSignal;
  readonly llmsFull: FileSignal;
  readonly sitemap: FileSignal;
  readonly tdmrep: FileSignal;
  readonly xRobotsTag: string;
  /** The page's Content-Usage response header (IETF AI preferences). */
  readonly contentUsageHeader: string;
  readonly metaRobots: string[];
  readonly server: string;
}

/** One row of a checklist: the markdown, llms.txt and agent tool checks all use it. */
export interface Check<Id extends string> {
  readonly id: Id;
  readonly label: string;
  /** Null when it wasn't checked, such as the agent check before a live test. */
  readonly level: Level | null;
  readonly message: string;
  /** The badge of a check without a level, when "Not tested" doesn't fit. */
  readonly status?: string;
  /** Background for a tooltip next to the label. */
  readonly hint?: string;
}

/** One check from Agentside's markdown-for-agents checklist. */
export type MarkdownCheck = Check<
  "markdown" | "accept" | "agent" | "alternate" | "canonical" | "vary" | "heading"
>;

export type LlmsCheck = Check<
  "file" | "type" | "title" | "summary" | "links" | "markdown" | "page" | "size"
>;

export type AgentToolCheck = Check<"support" | "names" | "descriptions" | "params" | "autosubmit">;

/** Checks on the page's HTML, ported from Agent Ready. */
export type PageCheck = Check<"structure" | "links" | "nav" | "controls" | "dates">;

export type SchemaCheck = Check<"json-ld" | "page-type" | "entity" | "organization" | "open-graph">;

export type SiteCheck = Check<"robots-valid" | "ai-usage" | "https" | "not-found" | "soft-404">;

/** WebMCP tools on the page, and the MCP server the site advertises. */
export interface AgentToolsReport {
  /** Whether the browser listed the page's tools (`document.modelContext`). */
  readonly listed: boolean;
  readonly tools: AgentTool[];
  readonly checks: AgentToolCheck[];
  readonly mcp: McpReport;
  /** Agent discovery files: API catalog, A2A card, skills index and the rest. */
  readonly files: AgentFileState[];
}

export interface LlmsFileReport {
  readonly url: string;
  readonly found: boolean;
  readonly checks: LlmsCheck[];
}

/** llms.txt and llms-full.txt, checked against llmstxt.org. */
export interface LlmsReport {
  readonly index: LlmsFileReport & {
    readonly title: string;
    readonly sections: { readonly title: string; readonly links: number }[];
  };
  readonly full: LlmsFileReport;
}

export interface MarkdownReport {
  /** The markdown twin that was requested. */
  readonly url: string;
  /** Whether the site serves markdown for this page in any way. */
  readonly served: boolean;
  /** The X-Markdown-Tokens header of the twin, when it sends one. */
  readonly tokens: number | null;
  readonly checks: MarkdownCheck[];
}

export interface MarkdownInput {
  readonly data: PageData;
  /** The page's heading the way Agentside reads it: the <h1> in <main> or <article>, else the first <h1>, else <title>. */
  readonly pageHeading: string;
  /** What each AI crawler got in the live test, or null before one ran. */
  readonly agents: readonly { readonly name: string; readonly probe: ProbeResult }[] | null;
}

export interface Report {
  readonly url: string;
  readonly origin: string;
  readonly verdicts: Verdict[];
  readonly content: ContentReport;
  readonly pageChecks: PageCheck[];
  readonly schemaChecks: SchemaCheck[];
  readonly signals: SignalsReport;
  readonly siteChecks: SiteCheck[];
  readonly markdown: MarkdownReport;
  readonly llms: LlmsReport;
  readonly agentTools: AgentToolsReport;
  readonly grade: ContentGrade;
  readonly robots: ParsedRobots | null;
  readonly robotsInfo: RobotsState;
}
