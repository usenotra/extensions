/** A piece of robots.txt text: a bot's name, or the text around it. */
export interface RobotsNamePart {
  readonly text: string;
  readonly isName: boolean;
}

/** Set by robots.js in the tab. */
export interface RobotsPageView {
  /** Explains the bots. False when the page isn't a plain-text robots.txt. */
  show(): boolean;
}
