// Helpers for the markdown-for-agents check, ported from Agentside's checker
// (github.com/usenotra/agentside: packages/agentside/src/check.ts, text.ts and llms.ts, MIT).

import { markdownTypes } from "../constants/markdown.ts";

/** The markdown twin of a page path: `/pricing` → `/pricing.md`, `/` → `/index.md`. */
export const toMarkdownPath = (pathname: string): string => {
  if (pathname.endsWith(".md")) {
    return pathname;
  }
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed === "" ? "/index.md" : `${trimmed}.md`;
};

/** The page a markdown path belongs to: `/pricing.md` → `/pricing`, `/index.md` → `/`. */
export const toPagePath = (pathname: string): string => {
  const stripped = pathname.replace(/\.md$/, "").replace(/\/+$/, "");
  return stripped === "" || stripped === "/index" ? "/" : stripped;
};

/** The media type of a Content-Type header, lowercased and without parameters. */
export const mediaType = (contentType: string | undefined): string =>
  (contentType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";

export const isMarkdownType = (contentType: string | undefined): boolean =>
  markdownTypes.includes(mediaType(contentType));

/** Whether a body starts like a full HTML document, as a page served as markdown by mistake does. */
export const isHtmlDocument = (body: string): boolean => {
  const start = body.replace(/^﻿/, "").replace(/^(\s|<!--[\s\S]*?-->)*/, "");
  return /^<(!doctype html|html|head|body)[\s>]/i.test(start);
};

/** The targets of a Link header with the given rel, such as `alternate` or `canonical`. */
export const linkTargets = (header: string | undefined, rel: string): string[] => {
  if (!header) {
    return [];
  }
  return header
    .split(/,(?=\s*<)/)
    .filter((part) => new RegExp(`;\\s*rel="?[^";]*\\b${rel}\\b`, "i").test(part))
    .map((part) => /<([^>]*)>/.exec(part)?.[1] ?? "");
};

/** Whether a link target resolves to a URL on `origin`. */
export const isSameOrigin = (target: string, origin: string): boolean => {
  try {
    return new URL(target, origin).origin === origin;
  } catch {
    return false;
  }
};

/** Whether a link target resolves to `path` on `origin`. */
export const sameTarget = (target: string, path: string, origin: string): boolean => {
  try {
    const url = new URL(target, origin);
    return url.origin === origin && url.pathname === path;
  } catch {
    return false;
  }
};

/** Whether a Vary header covers the given request header. */
export const varies = (vary: string | undefined, name: string): boolean =>
  (vary ?? "").split(",").some((value) => {
    const field = value.trim().toLowerCase();
    return field === "*" || field === name.toLowerCase();
  });

/** Markdown with line endings and outer whitespace normalised, for comparing two responses. */
export const comparable = (markdown: string): string => markdown.replace(/\r\n?/g, "\n").trim();

/** The first `#` heading outside code fences. */
export const markdownTitle = (markdown: string): string | undefined => {
  let fence: string | null = null;
  for (const line of markdown.split(/\r\n?|\n/)) {
    if (fence !== null) {
      const closing = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line)?.[1];
      if (closing && closing[0] === fence[0] && closing.length >= fence.length) {
        fence = null;
      }
      continue;
    }
    const opening = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (opening) {
      fence = opening;
      continue;
    }
    const title = /^ {0,3}#[ \t]+(.+?)(?:[ \t]+#+)?[ \t]*$/.exec(line)?.[1]?.trim();
    if (title) {
      return title;
    }
  }
  return undefined;
};

/** The `title:` of a YAML frontmatter block. */
export const frontmatterTitle = (markdown: string): string | undefined => {
  const block = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown)?.[1];
  const title = block && /^title:[ \t]*(.+?)[ \t]*$/m.exec(block)?.[1];
  return title ? title.replace(/^(["'])(.*)\1$/, "$2") : undefined;
};
