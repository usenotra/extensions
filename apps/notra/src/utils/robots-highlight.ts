import type { RobotsToken, RobotsTokenKind } from "../types/robots-highlight.ts";

const fieldKinds: ReadonlyMap<string, RobotsTokenKind> = new Map([
  ["user-agent", "agent"],
  ["useragent", "agent"],
  ["allow", "allow"],
  ["disallow", "disallow"],
]);

const tokenizeLine = (line: string): RobotsToken[] => {
  const hash = line.indexOf("#");
  const code = hash === -1 ? line : line.slice(0, hash);
  const field = /^\s*([A-Za-z-]+)\s*:/.exec(code);
  const tokens: RobotsToken[] = field
    ? [
        { kind: fieldKinds.get((field[1] ?? "").toLowerCase()) ?? "field", text: field[0] },
        { kind: "plain", text: code.slice(field[0].length) },
      ]
    : [{ kind: "plain", text: code }];
  if (hash !== -1) {
    tokens.push({ kind: "comment", text: line.slice(hash) });
  }
  return tokens;
};

/** Splits robots.txt into tokens to color. Joined back together, they're the original text. */
export const highlightRobots = (text: string): RobotsToken[] =>
  text
    .split(/(\r\n|\r|\n)/)
    .flatMap((part, index) =>
      index % 2 ? [{ kind: "plain" as const, text: part }] : tokenizeLine(part),
    )
    .filter((token) => token.text !== "");
