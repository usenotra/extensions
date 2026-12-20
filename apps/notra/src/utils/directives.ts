import { valueDirectives } from "../constants/html.ts";
import type { DirectiveScopes, MetaTag, SnippetLimit } from "../types/directives.ts";

const splitDirectives = (value: string): string[] =>
  value
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

// `X-Robots-Tag: googlebot: noindex, nofollow` scopes everything after the prefix to that
// crawler until the next prefix.
export const parseXRobotsTag = (value: string | undefined): DirectiveScopes => {
  const scopes: DirectiveScopes = {};
  let scope = "*";
  for (const part of splitDirectives(value ?? "")) {
    const match = part.match(/^([a-z0-9_-]+)\s*:\s*(.*)$/);
    let directive = part;
    if (match && !valueDirectives.has(match[1]!)) {
      scope = match[1]!;
      directive = match[2]!.trim();
    }
    if (directive) {
      (scopes[scope] ??= []).push(directive);
    }
  }
  return scopes;
};

// name="robots" applies to every crawler, name="googlebot" (or any known token) to one.
export const parseMetaRobots = (
  metas: readonly MetaTag[],
  knownTokens: ReadonlySet<string>,
): DirectiveScopes => {
  const scopes: DirectiveScopes = {};
  for (const { name, content } of metas) {
    const key = name.trim().toLowerCase();
    const scope = key === "robots" ? "*" : key;
    if (scope === "*" || knownTokens.has(scope)) {
      (scopes[scope] ??= []).push(...splitDirectives(content));
    }
  }
  return scopes;
};

export const directivesFor = (scopes: DirectiveScopes, tokens: readonly string[]): string[] => [
  ...(scopes["*"] ?? []),
  ...tokens.flatMap((token) => scopes[token] ?? []),
];

export const hasNoindex = (list: readonly string[]): boolean =>
  list.includes("noindex") || list.includes("none");

// nosnippet and max-snippet:0 forbid any text snippet, which also keeps the page out of
// Google's AI Overviews and AI Mode. max-snippet:N caps it; -1 means no limit.
export const snippetLimit = (list: readonly string[]): SnippetLimit => {
  let max: number | null = null;
  for (const directive of list) {
    if (directive === "nosnippet") {
      return { none: true, max: 0 };
    }
    const match = directive.match(/^max-snippet\s*:\s*(-?\d+)$/);
    if (match) {
      const value = Number(match[1]);
      if (value >= 0 && (max === null || value < max)) {
        max = value;
      }
    }
  }
  return { none: max === 0, max };
};
