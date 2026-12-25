// robots.txt parsing and matching per RFC 9309, with Google's precedence rules:
// the most specific (longest) matching rule wins, and Allow wins a tie.
import { robotsExtensions } from "../constants/checks.ts";
import type {
  GroupOptions,
  ParsedRobots,
  RobotsCheck,
  RobotsGroup,
  RobotsRule,
} from "../types/robots.ts";

export const agentToken = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .match(/^[a-z0-9_*-]+/)?.[0] ?? "";

const encodeNonAscii = (value: string): string =>
  value.replace(/[\u0080-\u{10FFFF}]/gu, (char) => encodeURIComponent(char));

const normalizePath = (value: string): string =>
  encodeNonAscii(value).replace(/%[0-9a-f]{2}/gi, (escape) => escape.toUpperCase());

export const parseRobots = (text: string): ParsedRobots => {
  const groups: RobotsGroup[] = [];
  const sitemaps: string[] = [];
  const schemaMaps: string[] = [];
  const unknown: ParsedRobots["unknown"] = [];
  const extensions: ParsedRobots["extensions"] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;

  const lines = text.replace(/^﻿/, "").split(/\r\n|\r|\n/);
  lines.forEach((raw, index) => {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) {
      return;
    }
    const match = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!match) {
      unknown.push({ line: index + 1, text: raw.trim() });
      return;
    }
    const key = match[1]!.toLowerCase();
    const value = match[2]!.trim();

    if (key === "user-agent" || key === "useragent") {
      if (!current || !lastWasAgent) {
        current = {
          agents: [],
          rules: [],
          crawlDelay: null,
          contentSignals: [],
          contentUsage: [],
          line: index + 1,
        };
        groups.push(current);
      }
      const token = agentToken(value);
      if (token) {
        current.agents.push(token);
      }
      lastWasAgent = true;
      return;
    }
    lastWasAgent = false;

    if (key === "sitemap" || key === "schemamap") {
      if (value) {
        (key === "sitemap" ? sitemaps : schemaMaps).push(value);
      }
      return;
    }
    if (robotsExtensions.has(key)) {
      extensions.push({ line: index + 1, text: raw.trim() });
      return;
    }
    if (!current) {
      if (key !== "allow" && key !== "disallow") {
        unknown.push({ line: index + 1, text: raw.trim() });
      }
      return;
    }
    if (key === "allow" || key === "disallow") {
      if (value) {
        current.rules.push({
          allow: key === "allow",
          path: value,
          pattern: normalizePath(value),
          line: index + 1,
        });
      }
    } else if (key === "crawl-delay") {
      current.crawlDelay = value;
    } else if (key === "content-signal") {
      current.contentSignals.push(value);
    } else if (key === "content-usage") {
      current.contentUsage.push(value);
    } else {
      unknown.push({ line: index + 1, text: raw.trim() });
    }
  });

  return { groups, sitemaps, schemaMaps, unknown, extensions };
};

export const patternMatches = (pattern: string, path: string): boolean => {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const source = body
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${source}${anchored ? "$" : ""}`).test(path);
};

// Picks the groups that apply to a crawler. `tokens` are tried in order, so a crawler can fall
// back to another one's rules (Applebot follows Googlebot), then `robotsFallback`, then `*`.
export const groupsFor = (
  robots: ParsedRobots,
  tokens: readonly string[],
  { mergeWildcard = false, robotsFallback = [] }: GroupOptions = {},
): { groups: RobotsGroup[]; agent: string | null } => {
  if (mergeWildcard) {
    const agents = [...tokens, "*"].filter((token) =>
      robots.groups.some((group) => group.agents.includes(token)),
    );
    const matched = robots.groups.filter((group) =>
      agents.some((token) => group.agents.includes(token)),
    );
    return { groups: matched, agent: agents.join(" + ") || null };
  }
  for (const token of [...tokens, ...robotsFallback]) {
    const matched = robots.groups.filter((group) => group.agents.includes(token));
    if (matched.length) {
      return { groups: matched, agent: token };
    }
  }
  const wildcard = robots.groups.filter((group) => group.agents.includes("*"));
  return { groups: wildcard, agent: wildcard.length ? "*" : null };
};

export const checkRobots = (
  robots: ParsedRobots,
  tokens: readonly string[],
  url: string,
  options?: GroupOptions,
): RobotsCheck => {
  const target = new URL(url);
  const path = normalizePath(target.pathname + target.search);
  const { groups, agent } = groupsFor(robots, tokens, options);
  if (target.pathname === "/robots.txt") {
    return { allowed: true, agent, rule: null };
  }
  let best: RobotsRule | null = null;
  for (const group of groups) {
    for (const rule of group.rules) {
      if (!patternMatches(rule.pattern, path)) {
        continue;
      }
      if (
        !best ||
        rule.pattern.length > best.pattern.length ||
        (rule.pattern.length === best.pattern.length && rule.allow && !best.allow)
      ) {
        best = rule;
      }
    }
  }
  return { allowed: best ? best.allow : true, agent, rule: best };
};
