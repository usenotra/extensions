/** A piece of robots.txt text: a bot's name, or the text around it. */
export interface RobotsNamePart {
  readonly text: string;
  readonly isName: boolean;
}
