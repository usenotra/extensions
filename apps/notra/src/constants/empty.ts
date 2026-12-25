import type { View, ViewIntro } from "../types/popup.ts";
import { icons } from "./icons.ts";

/** Each tab's empty state says what it checks, so the sidebar stays useful without a page. */
export const viewIntros: Readonly<Record<View, ViewIntro>> = {
  crawlers: {
    title: "Crawler access",
    body: "See which search engines, AI crawlers and agents can reach a page, and the rule that decides it.",
  },
  content: {
    title: "Content",
    body: "See what crawlers read without JavaScript, compared with what the browser shows.",
  },
  grade: {
    title: "Content grade",
    body: "See how well an article or docs page suits AI answer engines, with fixes that quote it.",
  },
  signals: {
    title: "Signals",
    body: "See the site's robots.txt and sitemaps, and the page's meta tags and headers.",
  },
  markdown: {
    title: "Markdown for agents",
    body: "See whether the page serves markdown to AI agents that ask for it.",
  },
  llms: {
    title: "llms.txt",
    // A non-breaking hyphen keeps "llms-full.txt" on one line.
    body: "See the site's llms.txt and llms\u2011full.txt, checked against llmstxt.org.",
  },
  tools: {
    title: "Agent tools",
    body: "See the WebMCP tools on the page and MCP servers the site advertises.",
  },
  "user-agent": {
    title: "Browse as a crawler",
    body: "Reload a tab as GPTBot, ClaudeBot or another crawler to see what it gets.",
  },
};

export const viewIcons: Readonly<Record<View, string>> = {
  crawlers: icons.crawlers,
  content: icons.content,
  grade: icons.grade,
  signals: icons.signals,
  markdown: icons.markdown,
  llms: icons.llms,
  tools: icons.tools,
  "user-agent": icons.userAgent,
};
