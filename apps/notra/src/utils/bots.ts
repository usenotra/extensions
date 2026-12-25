import { otherBots } from "../constants/bots.ts";
import { crawlers } from "../constants/crawlers.ts";
import type { KnownBot } from "../types/bots.ts";
import { agentToken } from "./robots.ts";

const checked: readonly KnownBot[] = crawlers.map(
  ({ name, operator, category, tokens, about, source }) => ({
    name,
    operator,
    purpose: category,
    tokens: [...tokens, name.toLowerCase()],
    about,
    source,
  }),
);

// The first bot with a name keeps it: a crawler's later tokens can be another one's name that it
// falls back to (Applebot follows Googlebot), and Googlebot and Bingbot come first in the list.
const byToken = new Map<string, KnownBot>();
for (const bot of [...checked, ...otherBots]) {
  for (const token of bot.tokens) {
    if (!byToken.has(token)) {
      byToken.set(token, bot);
    }
  }
}

/** The bot a User-agent line names, written with or without a version, or null if unknown. */
export const findBot = (value: string): KnownBot | null => {
  const name = value.trim().toLowerCase();
  const [product = ""] = name.split(/[\s/]/);
  return byToken.get(name) ?? byToken.get(product) ?? byToken.get(agentToken(name)) ?? null;
};
