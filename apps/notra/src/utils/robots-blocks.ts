import { standaloneFields } from "../constants/robots-view.ts";
import type { RobotsRule } from "../types/robots.ts";
import type {
  GroupAccess,
  RobotsAgentLine,
  RobotsBlock,
  RobotsTextLine,
} from "../types/robots-view.ts";
import { parseRobots } from "./robots.ts";

const wholeSite: ReadonlySet<string> = new Set(["/", "*", "/*"]);

/** What the rules add up to: the longest rule for the whole site wins, and Allow wins a tie. */
export const groupAccess = (rules: readonly RobotsRule[]): GroupAccess => {
  const [site] = rules
    .filter((rule) => wholeSite.has(rule.pattern))
    .toSorted((a, b) => b.pattern.length - a.pattern.length || Number(b.allow) - Number(a.allow));
  const others = rules.filter((rule) => !wholeSite.has(rule.pattern));
  if (site && !site.allow) {
    return others.some((rule) => rule.allow)
      ? { level: "warn", label: "Mostly blocked" }
      : { level: "block", label: "Blocked" };
  }
  return others.some((rule) => !rule.allow)
    ? { level: "warn", label: "Partly blocked" }
    : { level: "ok", label: "Allowed" };
};

const fieldOf = (text: string): { name: string; value: string } | null => {
  const match = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(text.replace(/#.*$/, "").trim());
  return match ? { name: (match[1] ?? "").toLowerCase(), value: (match[2] ?? "").trim() } : null;
};

const isBlank = ({ text }: RobotsTextLine) => text.trim() === "";

// Comments, blank lines and sitemaps after a group's last rule introduce what follows.
const endsGroup = ({ text }: RobotsTextLine) => {
  const field = fieldOf(text);
  return text.replace(/#.*$/, "").trim() === "" || (!!field && standaloneFields.has(field.name));
};

/** Splits a robots.txt file into its groups and the lines between them, in file order. */
export const robotsBlocks = (text: string): RobotsBlock[] => {
  const groupRules = new Map(parseRobots(text).groups.map((group) => [group.line, group.rules]));
  const blocks: RobotsBlock[] = [];
  let agents: RobotsAgentLine[] = [];
  let lines: RobotsTextLine[] = [];
  let lastWasAgent = false;

  const flush = () => {
    const [first] = agents;
    let between = lines;
    if (first) {
      const end = lines.findLastIndex((line) => !endsGroup(line)) + 1;
      between = lines.slice(end);
      blocks.push({
        kind: "group",
        agents,
        lines: lines.slice(0, end).filter((line) => !isBlank(line)),
        access: groupAccess(groupRules.get(first.line) ?? []),
      });
    }
    const start = between.findIndex((line) => !isBlank(line));
    if (start !== -1) {
      const last = between.findLastIndex((line) => !isBlank(line));
      blocks.push({ kind: "text", lines: between.slice(start, last + 1) });
    }
    agents = [];
    lines = [];
  };

  text
    .replace(/^\uFEFF/, "")
    .split(/\r\n|\r|\n/)
    .forEach((raw, index) => {
      const line = index + 1;
      const field = fieldOf(raw);
      if (field?.name === "user-agent" || field?.name === "useragent") {
        if (!lastWasAgent) {
          flush();
        }
        agents.push({ kind: "agent", line, value: field.value });
        lastWasAgent = true;
        return;
      }
      if (field) {
        lastWasAgent = false;
      }
      lines.push({ kind: "line", line, text: raw });
    });
  flush();
  return blocks;
};
