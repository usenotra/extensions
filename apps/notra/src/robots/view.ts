import { purposeLabels } from "../constants/bots.ts";
import { icons } from "../constants/icons.ts";
import { operatorLogos } from "../constants/logos.ts";
import { el, newTabHint, svg } from "../popup/dom.ts";
import type { KnownBot } from "../types/bots.ts";
import type {
  RobotsAgentLine,
  RobotsBlock,
  RobotsGroupBlock,
  RobotsTextLine,
} from "../types/robots-view.ts";
import { findBot } from "../utils/bots.ts";
import { plural } from "../utils/format.ts";
import { robotsBlocks } from "../utils/robots-blocks.ts";
import { highlightRobots } from "../utils/robots-highlight.ts";

const externalLink = (href: string, ...label: (string | Element)[]) =>
  el("a", { href, target: "_blank", rel: "noopener noreferrer" }, label, newTabHint());

const logo = (bot: KnownBot | null) => {
  const markup = bot ? operatorLogos[bot.operator] : icons.globe;
  return el(
    "span",
    { className: "nr-logo", "aria-hidden": "true" },
    markup ? svg(markup) : bot?.operator.slice(0, 1),
  );
};

const botDetails = (value: string, bot: KnownBot | null) => {
  if (value === "*") {
    return {
      by: "Every other bot",
      about: "These rules are for bots that don't have a group of their own.",
    };
  }
  return bot
    ? { by: `${bot.operator} · ${purposeLabels[bot.purpose]}`, about: bot.about }
    : { by: "Unknown bot", about: "Notra doesn't know who runs this bot." };
};

const docsLabel = ({ operator }: KnownBot) =>
  `${operator}${operator.endsWith("s") ? "'" : "'s"} docs`;

const agentRow = ({ value, line }: RobotsAgentLine) => {
  const bot = value === "*" ? null : findBot(value);
  const { by, about } = botDetails(value, bot);
  return el(
    "li",
    { className: "nr-bot", title: `Line ${line}` },
    logo(bot),
    el(
      "div",
      { className: "nr-bot-text" },
      el(
        "div",
        { className: "nr-bot-head" },
        el("code", { className: "nr-name" }, value || "(empty)"),
        el("span", { className: "nr-by" }, by),
      ),
      el("p", {}, about, bot?.source ? [" ", externalLink(bot.source, docsLabel(bot))] : null),
    ),
  );
};

/** A line's text in robots.txt colors, with web addresses as links. */
const lineContent = (text: string) =>
  highlightRobots(text).map((token) => {
    if (token.kind !== "plain") {
      return el("span", { className: `nr-${token.kind}` }, token.text);
    }
    return token.text
      .split(/(https?:\/\/\S+)/)
      .map((part, index) => (index % 2 ? externalLink(part, part) : part));
  });

const codeLines = (lines: readonly RobotsTextLine[]) =>
  el(
    "div",
    { className: "nr-code" },
    lines.map(({ line, text }) =>
      el(
        "div",
        { className: "nr-line" },
        el("span", { className: "nr-number", "aria-hidden": "true" }, String(line)),
        el("code", {}, lineContent(text)),
      ),
    ),
  );

const groupTitle = (agents: readonly RobotsAgentLine[]) =>
  agents.length > 1
    ? `${agents.length} bots with the same rules`
    : agents[0]?.value === "*"
      ? "Rules for every other bot"
      : "Rules for one bot";

const groupCard = ({ agents, lines, access }: RobotsGroupBlock) =>
  el(
    "section",
    { className: "nr-group" },
    el(
      "header",
      {},
      el("h2", {}, groupTitle(agents)),
      el("span", { className: `nr-access ${access.level}` }, access.label),
    ),
    el("ul", { className: "nr-bots" }, agents.map(agentRow)),
    lines.length ? codeLines(lines) : null,
  );

const summary = (blocks: readonly RobotsBlock[]) => {
  const groups = blocks.filter((block) => block.kind === "group");
  const names = new Set(
    groups.flatMap((group) => group.agents.map((agent) => agent.value.toLowerCase())),
  );
  names.delete("*");
  const unknown = [...names].filter((name) => !findBot(name)).length;
  return [
    names.size ? `${plural(names.size, "bot")} named` : "No bots named",
    plural(groups.length, "group"),
    unknown ? `${unknown} unknown` : "",
  ]
    .filter(Boolean)
    .join(", ");
};

/** The whole file with each bot explained, and a one-line summary for the bar. */
export const renderRobots = (text: string) => {
  const blocks = robotsBlocks(text);
  return {
    summary: summary(blocks),
    view: el(
      "main",
      { className: "nr-view" },
      blocks.length
        ? blocks.map((block) =>
            block.kind === "group" ? groupCard(block) : codeLines(block.lines),
          )
        : el("p", { className: "nr-empty" }, "This robots.txt is empty, so every bot may crawl."),
    ),
  };
};
