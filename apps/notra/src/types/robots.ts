export interface RobotsRule {
  readonly allow: boolean;
  readonly path: string;
  readonly pattern: string;
  readonly line: number;
}

export interface RobotsGroup {
  readonly agents: string[];
  readonly rules: RobotsRule[];
  crawlDelay: string | null;
  readonly contentSignals: string[];
  /** IETF AI preferences (Content-Usage lines). */
  readonly contentUsage: string[];
  readonly line: number;
}

export interface RobotsLine {
  readonly line: number;
  readonly text: string;
}

export interface ParsedRobots {
  readonly groups: RobotsGroup[];
  readonly sitemaps: string[];
  readonly schemaMaps: string[];
  readonly unknown: RobotsLine[];
  /** Directives outside RFC 9309 that some crawlers read (Host, Clean-param, …). */
  readonly extensions: RobotsLine[];
}

export interface GroupOptions {
  readonly mergeWildcard?: boolean;
  readonly robotsFallback?: readonly string[];
}

export interface RobotsCheck {
  readonly allowed: boolean;
  readonly agent: string | null;
  readonly rule: RobotsRule | null;
}

export type RobotsStateKind =
  | "ok"
  | "unreachable"
  | "elsewhere"
  | "error"
  | "rate-limited"
  | "missing"
  | "html";

export interface RobotsState {
  readonly kind: RobotsStateKind;
  readonly label: string;
  readonly detail: string;
  readonly disallowAll?: boolean;
  readonly allowAll?: boolean;
  /** Operators that stop crawling on this response although the standard doesn't. */
  readonly disallowOperators?: readonly string[];
}
