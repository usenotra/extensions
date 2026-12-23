import type { AgentFileFetch } from "./checks.ts";
import type { MetaTag } from "./directives.ts";
import type { ExtractedContent } from "./grade.ts";
import type { FormTool, ModelContextScan } from "./webmcp.ts";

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
  /** Same-origin paths in the rendered page's navigation. */
  readonly navLinks: string[];
  /** The rendered main content as markdown, to compare with what the HTML holds. */
  readonly content: ExtractedContent;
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
  /** The page's markdown twin: its own alternate link, or the conventional `.md` path. */
  readonly markdownUrl: string;
  readonly markdown: FetchResult;
  /** The page requested with `Accept: text/markdown`. */
  readonly markdownAccept: FetchResult;
  /** WebMCP's declarative tools: the page's `<form toolname>` elements. */
  readonly formTools: FormTool[];
  /** WebMCP tools the browser lists for the page. */
  readonly modelContext: ModelContextScan;
  readonly aiCatalog: FetchResult;
  readonly mcpCard: FetchResult;
  readonly mcpLegacy: FetchResult;
  readonly oauthResource: FetchResult;
  /** A made-up path, to see whether missing pages answer 404. */
  readonly notFound: FetchResult;
  /** The same path requested with `Accept: text/markdown`. */
  readonly notFoundMarkdown: FetchResult;
  readonly agentFiles: AgentFileFetch[];
  /** Server Cards the AI catalog links to, fetched by the popup. */
  readonly catalogCards: FetchResult[];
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
      readonly contentType: string;
      readonly ms: number;
    }
  | { readonly id: string; readonly ok: false; readonly error: string };

export interface ProbeOptions {
  readonly probes: readonly ProbeRequest[];
  readonly limit: number;
  readonly probeParam: string;
}

/** The page's http:// address, requested by the live test to see whether it redirects to HTTPS. */
export type HttpRedirect =
  | { readonly kind: "fetched"; readonly from: string; readonly result: FetchResult }
  /** The browser didn't grant access to the http:// site, so it wasn't requested. */
  | { readonly kind: "denied" };

export interface LiveTest {
  readonly results: ProbeResult[];
  /** Null when the page isn't served over HTTPS, so there's nothing to redirect to. */
  readonly httpRedirect: HttpRedirect | null;
  readonly at: number;
}

/** What the injected page script exposes on `globalThis`. */
export interface PageApi {
  collectPage(options: CollectOptions): Promise<PageData>;
  probeCrawlers(options: ProbeOptions): Promise<ProbeResult[]>;
}
