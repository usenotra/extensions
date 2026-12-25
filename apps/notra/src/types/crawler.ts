export type CategoryId = "search" | "ai-search" | "ai-agent" | "ai-api" | "ai-training";

export interface Crawler {
  readonly id: string;
  readonly name: string;
  readonly operator: string;
  readonly category: CategoryId;
  /** What it does, shown beside its name in the robots.txt view. */
  readonly about: string;
  /** robots.txt product tokens, lowercase, tried in order. */
  readonly tokens: readonly string[];
  /** User-Agent sent by the live test. Omitted when the operator documents none. */
  readonly ua?: string;
  readonly rendersJs?: boolean;
  /** A robots.txt control token, not a crawler (Google-Extended, Applebot-Extended). */
  readonly tokenOnly?: boolean;
  /** Applies its own group and the `*` group together instead of falling back (Firecrawl). */
  readonly mergeWildcard?: boolean;
  /**
   * Other crawlers' tokens whose robots.txt rules it follows when none of its own are listed. Unlike
   * `tokens`, these don't apply to meta tags or headers.
   */
  readonly robotsFallback?: readonly string[];
  readonly note?: string;
  /** The operator's own documentation for this crawler. */
  readonly source?: string;
}

export interface Category {
  readonly id: CategoryId;
  readonly label: string;
}

export type Level = "ok" | "warn" | "block";
