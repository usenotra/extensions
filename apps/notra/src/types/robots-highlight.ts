export type RobotsTokenKind = "comment" | "agent" | "allow" | "disallow" | "field" | "plain";

/** A piece of robots.txt text, by what it is. */
export interface RobotsToken {
  readonly kind: RobotsTokenKind;
  readonly text: string;
}
