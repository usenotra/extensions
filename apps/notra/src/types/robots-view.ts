import type { Level } from "./crawler.ts";

/** A line of a robots.txt file, numbered from 1. */
export interface RobotsTextLine {
  readonly kind: "line";
  readonly line: number;
  readonly text: string;
}

/** A User-agent line, with the name as the file writes it. */
export interface RobotsAgentLine {
  readonly kind: "agent";
  readonly line: number;
  readonly value: string;
}

/** What a group's rules add up to for the whole site. */
export interface GroupAccess {
  readonly level: Level;
  readonly label: string;
}

export interface RobotsTextBlock {
  readonly kind: "text";
  readonly lines: readonly RobotsTextLine[];
}

export interface RobotsGroupBlock {
  readonly kind: "group";
  readonly agents: readonly RobotsAgentLine[];
  readonly lines: readonly RobotsTextLine[];
  readonly access: GroupAccess;
}

/** A robots.txt file in reading order: groups, and the comments and sitemaps between them. */
export type RobotsBlock = RobotsTextBlock | RobotsGroupBlock;

/** A piece of robots.txt text: a bot's name, or the text around it. */
export interface RobotsNamePart {
  readonly text: string;
  readonly isName: boolean;
}

/** Set by robots.js in the tab. */
export interface RobotsPageView {
  /** Shows the Notra view. False when the page isn't a plain-text robots.txt. */
  show(): boolean;
}
