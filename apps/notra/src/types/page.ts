import type { MetaTag } from "./directives.ts";

/** One fetch made from the inspected page. */
export type FetchResult =
  | {
      readonly ok: true;
      readonly status: number;
      readonly url: string;
      readonly redirected: boolean;
      readonly headers: Record<string, string>;
      readonly text: string;
      readonly bytes: number;
      readonly truncated: boolean;
      readonly ms: number;
    }
  | {
      readonly ok: false;
      readonly error: string;
      readonly url: string;
      /** The URL redirects to another origin, which the page can't read. */
      readonly redirectsAway?: boolean;
    };

export interface RenderedPage {
  readonly title: string;
  readonly lang: string;
  readonly text: string;
  readonly metas: MetaTag[];
  readonly canonical: string;
  readonly h1: string[];
  readonly headings: number;
  readonly links: number;
  readonly images: number;
  readonly jsonLd: number;
}

export interface PageData {
  readonly url: string;
  readonly origin: string;
  readonly rendered: RenderedPage;
  readonly raw: FetchResult;
  readonly robots: FetchResult;
  readonly llms: FetchResult;
  readonly llmsFull: FetchResult;
  readonly tdmrep: FetchResult;
  readonly sitemap: FetchResult;
}

export interface CollectOptions {
  readonly maxHtmlBytes: number;
  readonly maxRobotsBytes: number;
  readonly blockTags: readonly string[];
}

export interface ProbeRequest {
  readonly id: string;
  readonly url: string;
}

export type ProbeResult =
  | {
      readonly id: string;
      readonly ok: true;
      readonly status: number;
      readonly url: string;
      readonly redirected: boolean;
      readonly bytes: number;
      readonly textLength: number;
      readonly title: string;
      readonly head: string;
      readonly mitigated: string;
      readonly xRobotsTag: string;
      readonly ms: number;
    }
  | { readonly id: string; readonly ok: false; readonly error: string };

export interface ProbeOptions {
  readonly probes: readonly ProbeRequest[];
  readonly limit: number;
  readonly probeParam: string;
}

export interface LiveTest {
  readonly results: ProbeResult[];
  readonly at: number;
}

/** What the injected page script exposes on `globalThis`. */
export interface PageApi {
  collectPage(options: CollectOptions): Promise<PageData>;
  probeCrawlers(options: ProbeOptions): Promise<ProbeResult[]>;
}
