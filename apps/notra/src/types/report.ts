import type { Crawler, Level } from "./crawler.ts";
import type { ParsedRobots, RobotsCheck, RobotsLine, RobotsState } from "./robots.ts";
import type { ProbeResult } from "./page.ts";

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
  readonly openGraph: boolean;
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
    readonly unknown: RobotsLine[];
    readonly text: string;
    readonly crawlDelays: string[];
  };
  readonly llms: FileSignal;
  readonly llmsFull: FileSignal;
  readonly sitemap: FileSignal;
  readonly tdmrep: FileSignal;
  readonly xRobotsTag: string;
  readonly metaRobots: string[];
  readonly server: string;
}

export interface Report {
  readonly url: string;
  readonly origin: string;
  readonly verdicts: Verdict[];
  readonly content: ContentReport;
  readonly signals: SignalsReport;
  readonly robots: ParsedRobots | null;
  readonly robotsInfo: RobotsState;
}
