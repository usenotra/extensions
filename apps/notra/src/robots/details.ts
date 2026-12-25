import { purposeLabels } from "../constants/bots.ts";
import type { KnownBot } from "../types/bots.ts";

/** Who runs the bot on a User-agent line and what it does. */
export const botDetails = (value: string, bot: KnownBot | null) => {
  if (value === "*") {
    return {
      by: "Every other bot",
      about: "These rules are for bots that don't have a group of their own.",
    };
  }
  return bot
    ? { by: `${bot.operator} - ${purposeLabels[bot.purpose]}`, about: bot.about }
    : { by: "Unknown bot", about: "Notra doesn't know who runs this bot." };
};
