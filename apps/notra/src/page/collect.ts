import {
  maxJsonBytes,
  maxLlmsBytes,
  maxMarkdownBytes,
  renderedTextLimit,
} from "../constants/limits.ts";
import { agentFiles } from "../constants/checks.ts";
import { markdownOnlyAccept, markdownTwinAccept } from "../constants/markdown.ts";
import type { CollectOptions, PageData } from "../types/page.ts";
import { extractContent } from "../utils/extract.ts";
import { isMarkdownType, isSameOrigin, toMarkdownPath } from "../utils/markdown.ts";
import { navPaths } from "../utils/html.ts";
import { extractText } from "../utils/text.ts";
import { fetchCapped } from "./fetch.ts";
import { collectFormTools, listModelContextTools } from "./webmcp.ts";

/**
 * Reads the rendered page and fetches what a crawler would request: the raw HTML (no cookies,
 * no JavaScript), robots.txt and the site's AI and sitemap files. Runs in the tab's isolated
 * world, so same-origin requests need no host permission.
 */
export const collectPage = async ({
  maxHtmlBytes,
  maxRobotsBytes,
}: CollectOptions): Promise<PageData> => {
  const pageUrl = location.href.split("#")[0]!;
  const { origin } = location;

  const rendered = {
    title: document.title,
    lang: document.documentElement.lang,
    // Extracted like the raw HTML in analysis, so hidden menus and tabs count on both sides and
    // only JavaScript makes the difference. <noscript> isn't shown when JavaScript runs.
    text: extractText(document.body, "noscript").slice(0, renderedTextLimit),
    metas: [...document.querySelectorAll("meta[name]")].map((meta) => ({
      name: meta.getAttribute("name") ?? "",
      content: meta.getAttribute("content") ?? "",
    })),
    canonical: document.querySelector<HTMLLinkElement>('link[rel~="canonical"]')?.href ?? "",
    h1: [...document.querySelectorAll("h1")]
      .map((h) => h.textContent?.trim() ?? "")
      .filter(Boolean),
    headings: document.querySelectorAll("h1, h2, h3, h4, h5, h6").length,
    links: document.querySelectorAll("a[href]").length,
    images: document.images.length,
    jsonLd: document.querySelectorAll('script[type="application/ld+json"]').length,
    navLinks: navPaths(document, pageUrl),
    content: extractContent(document, pageUrl),
  };

  // The markdown twin is the page's own <link rel="alternate" type="text/markdown"> when it points
  // to this site, or else the path Agentside and most docs platforms use (/pricing → /pricing.md).
  const markdownUrl =
    [...document.querySelectorAll('link[rel~="alternate" i][type]')]
      .flatMap((link) =>
        link instanceof HTMLLinkElement && isMarkdownType(link.type) ? [link.href] : [],
      )
      .find((href) => isSameOrigin(href, origin)) ??
    `${origin}${toMarkdownPath(location.pathname)}`;
  // Only markdown bodies are compared, so an HTML answer is cancelled after its headers.
  const markdownOnly = { readBodyIf: isMarkdownType };

  const json = "application/json, */*;q=0.1";
  const missingPath = `${origin}/__notra-404-${Math.random().toString(36).slice(2, 10)}`;
  const agentFilesFetched = Promise.all(
    agentFiles.map(async (file) => ({
      id: file.id,
      results: await Promise.all(
        file.paths.map((path) =>
          fetchCapped(`${origin}${path}`, maxJsonBytes, { accept: file.accept }),
        ),
      ),
    })),
  );
  const [
    raw,
    robots,
    llms,
    llmsFull,
    tdmrep,
    sitemap,
    markdown,
    markdownAccept,
    aiCatalog,
    mcpCard,
    mcpLegacy,
    oauthResource,
    modelContext,
    notFound,
    notFoundMarkdown,
    agentFileResults,
  ] = await Promise.all([
    fetchCapped(pageUrl, maxHtmlBytes),
    fetchCapped(`${origin}/robots.txt`, maxRobotsBytes),
    fetchCapped(`${origin}/llms.txt`, maxLlmsBytes),
    fetchCapped(`${origin}/llms-full.txt`, maxLlmsBytes),
    fetchCapped(`${origin}/.well-known/tdmrep.json`, 16 * 1024),
    fetchCapped(`${origin}/sitemap.xml`, 4 * 1024),
    fetchCapped(markdownUrl, maxMarkdownBytes, { accept: markdownTwinAccept, ...markdownOnly }),
    fetchCapped(pageUrl, maxMarkdownBytes, { accept: markdownOnlyAccept, ...markdownOnly }),
    // How a site advertises its own MCP server: SEP-2127's catalog, the card next to /mcp, the
    // earlier /.well-known/mcp.json proposal, and the OAuth metadata MCP servers must publish.
    fetchCapped(`${origin}/.well-known/ai-catalog.json`, maxJsonBytes, { accept: json }),
    fetchCapped(`${origin}/mcp/server-card`, maxJsonBytes, { accept: json }),
    fetchCapped(`${origin}/.well-known/mcp.json`, maxJsonBytes, { accept: json }),
    fetchCapped(`${origin}/.well-known/oauth-protected-resource`, maxJsonBytes, {
      accept: json,
    }),
    listModelContextTools(),
    fetchCapped(missingPath, 16 * 1024),
    fetchCapped(missingPath, 16 * 1024, { accept: "text/markdown", ...markdownOnly }),
    agentFilesFetched,
  ]);

  return {
    url: pageUrl,
    origin,
    rendered,
    raw,
    robots,
    llms,
    llmsFull,
    tdmrep,
    sitemap,
    markdownUrl,
    markdown,
    markdownAccept,
    formTools: collectFormTools(),
    modelContext,
    aiCatalog,
    mcpCard,
    mcpLegacy,
    oauthResource,
    notFound,
    notFoundMarkdown,
    agentFiles: agentFileResults,
    catalogCards: [],
  };
};
