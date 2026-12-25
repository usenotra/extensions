import type { SitemapSize } from "../types/sitemap.ts";

// The names may have a namespace prefix. Image and video entries don't count as pages.
const rootPattern = /<(?:[\w.-]+:)?(urlset|sitemapindex)[\s>/]/;
const pagePattern = /<(?:[\w.-]+:)?url[\s>]/g;
const sitemapPattern = /<(?:[\w.-]+:)?sitemap[\s>]/g;

/** Counts what a sitemap file lists, or null when the text isn't a sitemap. */
export const sitemapSize = (text: string): SitemapSize | null => {
  const xml = text.replace(/<!--[\s\S]*?-->/g, "");
  const root = rootPattern.exec(xml)?.[1];
  if (!root) {
    return null;
  }
  return root === "urlset"
    ? { lists: "pages", count: xml.match(pagePattern)?.length ?? 0 }
    : { lists: "sitemaps", count: xml.match(sitemapPattern)?.length ?? 0 };
};

/** The sitemap addresses an index lists, each once. Empty when the element isn't an index. */
export const indexedSitemaps = (root: Element): string[] => {
  if (root.localName !== "sitemapindex") {
    return [];
  }
  const locations = [...root.children]
    .filter((child) => child.localName === "sitemap")
    .map((child) => [...child.children].find(({ localName }) => localName === "loc")?.textContent);
  return [...new Set(locations.map((text) => text?.trim() ?? "").filter(Boolean))];
};
