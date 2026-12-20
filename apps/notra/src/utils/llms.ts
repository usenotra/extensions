import type { LlmsSection, ParsedLlms } from "../types/llms.ts";

const linkItem = /^\s*[-*+]\s+\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)\s*(?::\s*(.*))?$/;
const listItem = /^\s*[-*+]\s+\S/;

/**
 * Reads an llms.txt file (llmstxt.org): a `# title`, an optional `> summary`, optional notes,
 * then `## sections` of `- [title](url): notes` links. Fenced code blocks are skipped.
 */
export const parseLlms = (text: string): ParsedLlms => {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const first = lines.findIndex((line) => line.trim() !== "");
  const heading = first >= 0 ? /^#\s+(.+?)\s*#*\s*$/.exec(lines[first] ?? "") : null;
  const title = heading?.[1] ?? null;

  let summary: string | null = null;
  if (heading) {
    const quote: string[] = [];
    for (const line of lines.slice(first + 1)) {
      if (quote.length === 0 && line.trim() === "") {
        continue;
      }
      const match = /^\s*>\s?(.*)$/.exec(line);
      if (!match) {
        break;
      }
      quote.push(match[1] ?? "");
    }
    summary = quote.join(" ").replace(/\s+/g, " ").trim() || null;
  }

  const sections: LlmsSection[] = [];
  let current: LlmsSection = { title: "", links: [] };
  let invalidItems = 0;
  let fenced = false;
  for (const line of lines) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) {
      continue;
    }
    const section = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (section) {
      if (current.title || current.links.length) {
        sections.push(current);
      }
      current = { title: section[1] ?? "", links: [] };
      continue;
    }
    const link = linkItem.exec(line);
    if (link) {
      current.links.push({
        title: link[1] ?? "",
        url: link[2] ?? "",
        notes: link[3]?.trim() ?? "",
      });
    } else if (current.title && listItem.test(line)) {
      invalidItems += 1;
    }
  }
  if (current.title || current.links.length) {
    sections.push(current);
  }
  return { title, summary, sections, invalidItems };
};

/** Whether a link points to a markdown file, which llmstxt.org suggests for each page. */
export const isMarkdownLink = (url: string): boolean => {
  const path = url.split(/[?#]/)[0] ?? "";
  return /\.(md|mdx|markdown|txt)$/i.test(path);
};

const normalisePath = (path: string) => {
  const trimmed = path.replace(/\/index\.(html?|md)$/i, "/").replace(/\.(html?|md|mdx)$/i, "");
  return trimmed.length > 1 ? trimmed.replace(/\/+$/, "") : trimmed;
};

/** The path a link points to on `origin` with `.md`, `.html` and trailing slashes removed, or null. */
export const linkedPath = (url: string, origin: string): string | null => {
  try {
    const target = new URL(url, origin);
    return target.origin === origin ? normalisePath(target.pathname) : null;
  } catch {
    return null;
  }
};

/** Whether `links` include the page at `pageUrl`, as HTML or as its markdown twin. */
export const listsPage = (urls: readonly string[], pageUrl: string): boolean => {
  const page = new URL(pageUrl);
  const path = normalisePath(page.pathname);
  return urls.some((url) => linkedPath(url, page.origin) === path);
};

/** A rough token count: about four bytes a token for English prose and markdown. */
export const estimateTokens = (bytes: number): number => Math.round(bytes / 4);
