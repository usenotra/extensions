import type { FetchResult, PageData } from "../src/types/page.ts";

export const origin = "https://a.com";

export const fetched = (
  status: number,
  text: string,
  headers: Record<string, string>,
): FetchResult => ({
  ok: true,
  status,
  url: `${origin}/pricing`,
  redirected: false,
  headers,
  text,
  bytes: text.length,
  truncated: false,
  ms: 1,
});

export const notFound = fetched(404, "", { "content-type": "text/html" });
export const markdownFile = (text: string, headers: Record<string, string> = {}) =>
  fetched(200, text, { "content-type": "text/markdown; charset=utf-8", ...headers });

export const page = (overrides: Partial<PageData>): PageData => ({
  url: `${origin}/pricing`,
  origin,
  rendered: {
    title: "",
    lang: "",
    text: "",
    metas: [],
    canonical: "",
    h1: [],
    headings: 0,
    links: 0,
    images: 0,
    jsonLd: 0,
    navLinks: [],
    content: { markdown: "", title: "", root: "body", element: "body" },
  },
  raw: fetched(200, "<!doctype html><title>Pricing</title><h1>Pricing</h1>", {
    "content-type": "text/html",
  }),
  robots: notFound,
  llms: notFound,
  llmsFull: notFound,
  tdmrep: notFound,
  sitemap: notFound,
  markdownUrl: `${origin}/pricing.md`,
  markdown: notFound,
  markdownAccept: fetched(200, "", { "content-type": "text/html" }),
  formTools: [],
  modelContext: { supported: false, tools: [], error: null },
  aiCatalog: notFound,
  mcpCard: notFound,
  mcpLegacy: notFound,
  oauthResource: notFound,
  notFound,
  notFoundMarkdown: notFound,
  agentFiles: [],
  catalogCards: [],
  ...overrides,
});
