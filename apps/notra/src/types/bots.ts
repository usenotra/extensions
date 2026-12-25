import type { CategoryId } from "./crawler.ts";

/** What a bot named in robots.txt is for. The crawlers the popup checks use the first five. */
export type BotPurpose =
  | CategoryId
  | "seo"
  | "social"
  | "ads"
  | "archive"
  | "monitoring"
  | "data"
  | "tool"
  | "signal";

/** A bot the robots.txt view can explain. */
export interface KnownBot {
  readonly name: string;
  readonly operator: string;
  readonly purpose: BotPurpose;
  /** Names it goes by on a User-agent line, lowercase. */
  readonly tokens: readonly string[];
  /** What it does, in a sentence or two from the operator's own documentation. */
  readonly about: string;
  /** The operator's own documentation for this bot. */
  readonly source?: string;
}
