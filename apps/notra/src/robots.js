// robots.txt parsing and matching per RFC 9309, with Google's precedence rules:
// the most specific (longest) matching rule wins, and Allow wins a tie.
(() => {
  const agentToken = (value) =>
    value
      .trim()
      .toLowerCase()
      .match(/^[a-z0-9_*-]+/)?.[0] ?? "";

  const encodeNonAscii = (value) =>
    value.replace(/[\u0080-\u{10FFFF}]/gu, (char) => encodeURIComponent(char));

  const normalizePath = (value) =>
    encodeNonAscii(value).replace(/%[0-9a-f]{2}/gi, (escape) => escape.toUpperCase());

  const parse = (text) => {
    const groups = [];
    const sitemaps = [];
    const schemaMaps = [];
    const unknown = [];
    let current = null;
    let lastWasAgent = false;

    const lines = String(text)
      .replace(/^﻿/, "")
      .split(/\r\n|\r|\n/);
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
      const key = match[1].toLowerCase();
      const value = match[2].trim();

      if (key === "user-agent" || key === "useragent") {
        if (!current || !lastWasAgent) {
          current = {
            agents: [],
            rules: [],
            crawlDelay: null,
            contentSignals: [],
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

      if (key === "sitemap") {
        if (value) {
          sitemaps.push(value);
        }
        return;
      }
      if (key === "schemamap") {
        if (value) {
          schemaMaps.push(value);
        }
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
      } else {
        unknown.push({ line: index + 1, text: raw.trim() });
      }
    });

    return { groups, sitemaps, schemaMaps, unknown };
  };

  const patternMatches = (pattern, path) => {
    const anchored = pattern.endsWith("$");
    const body = anchored ? pattern.slice(0, -1) : pattern;
    const source = body
      .split("*")
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
      .join(".*");
    return new RegExp(`^${source}${anchored ? "$" : ""}`).test(path);
  };

  // Picks the groups that apply to a crawler. `tokens` are tried in order, so a crawler
  // can fall back to another one's rules (Applebot follows Googlebot), then to `*`.
  const groupsFor = (robots, tokens) => {
    for (const token of tokens) {
      const matched = robots.groups.filter((group) => group.agents.includes(token));
      if (matched.length) {
        return { groups: matched, agent: token };
      }
    }
    const wildcard = robots.groups.filter((group) => group.agents.includes("*"));
    return { groups: wildcard, agent: wildcard.length ? "*" : null };
  };

  const check = (robots, tokens, url) => {
    const target = new URL(url);
    const path = normalizePath(target.pathname + target.search);
    const { groups, agent } = groupsFor(robots, tokens);
    if (target.pathname === "/robots.txt") {
      return { allowed: true, agent, rule: null, groups };
    }
    let best = null;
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
    return { allowed: best ? best.allow : true, agent, rule: best, groups };
  };

  globalThis.NotraRobots = { parse, check, groupsFor, patternMatches };
})();
