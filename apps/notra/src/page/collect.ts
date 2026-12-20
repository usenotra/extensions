import { renderedTextLimit } from "../constants/limits.ts";
import type { CollectOptions, PageData } from "../types/page.ts";
import { extractText } from "../utils/text.ts";
import { fetchCapped } from "./fetch.ts";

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
  };

  const [raw, robots, llms, llmsFull, tdmrep, sitemap] = await Promise.all([
    fetchCapped(pageUrl, maxHtmlBytes),
    fetchCapped(`${origin}/robots.txt`, maxRobotsBytes),
    fetchCapped(`${origin}/llms.txt`, 64 * 1024),
    fetchCapped(`${origin}/llms-full.txt`, 4 * 1024),
    fetchCapped(`${origin}/.well-known/tdmrep.json`, 16 * 1024),
    fetchCapped(`${origin}/sitemap.xml`, 4 * 1024),
  ]);

  return { url: pageUrl, origin, rendered, raw, robots, llms, llmsFull, tdmrep, sitemap };
};
