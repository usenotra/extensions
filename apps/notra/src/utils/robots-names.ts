import type { RobotsNamePart } from "../types/robots-view.ts";

const agentLine = /^(\s*user-?agent\s*:\s*)([^#\s](?:[^#]*[^#\s])?)/i;

/**
 * Splits robots.txt around the bot names on its User-agent lines. Joined back together, the parts
 * are the original text.
 */
export const robotsNames = (text: string): RobotsNamePart[] => {
  const parts: RobotsNamePart[] = [];
  let plain = "";
  for (const piece of text.split(/(\r\n|\r|\n)/)) {
    const [, field = "", name = ""] = agentLine.exec(piece) ?? [];
    if (name) {
      parts.push({ text: plain + field, isName: false }, { text: name, isName: true });
      plain = piece.slice(field.length + name.length);
    } else {
      plain += piece;
    }
  }
  return plain ? [...parts, { text: plain, isName: false }] : parts;
};
