import type { PageData } from "../types/page.ts";
import type { ContentReport } from "../types/report.ts";
import { jsonLdTypes } from "../utils/html.ts";
import { extractText, vocabularyCoverage, words } from "../utils/text.ts";

const resolveUrl = (href: string, base: string): string => {
  try {
    return href ? new URL(href, base).href : "";
  } catch {
    return href;
  }
};

/** Compares the raw HTML (what non-rendering crawlers get) with the rendered page. */
export const contentReport = (data: PageData, doc: Document): ContentReport => {
  const { raw, rendered } = data;
  const rawText = extractText(doc.body);
  const rawWords = words(rawText);
  const renderedWords = words(rendered.text);
  const anchors = [...doc.querySelectorAll("a[href]")];
  const images = [...doc.querySelectorAll("img")];
  const canonical = resolveUrl(
    doc.querySelector('link[rel~="canonical"]')?.getAttribute("href") ?? "",
    data.url,
  );

  return {
    rawOk: raw.ok && raw.status < 400,
    status: raw.ok ? raw.status : null,
    error: raw.ok ? null : raw.error,
    finalUrl: raw.url,
    redirected: raw.ok && raw.redirected,
    bytes: raw.ok ? raw.bytes : 0,
    truncated: raw.ok && raw.truncated,
    ms: raw.ok ? raw.ms : null,
    text: rawText,
    rawWords: rawWords.length,
    renderedWords: renderedWords.length,
    coverage: vocabularyCoverage(rawWords, renderedWords),
    title: doc.querySelector("title")?.textContent?.trim() ?? "",
    renderedTitle: rendered.title,
    description: doc.querySelector('meta[name="description" i]')?.getAttribute("content") ?? "",
    canonical,
    canonicalElsewhere: Boolean(canonical) && canonical.split("#")[0] !== data.url,
    lang: doc.documentElement.getAttribute("lang") ?? "",
    h1: [...doc.querySelectorAll("h1")].map((h) => h.textContent?.trim() ?? "").filter(Boolean),
    renderedH1: rendered.h1,
    headings: doc.querySelectorAll("h1, h2, h3, h4, h5, h6").length,
    renderedHeadings: rendered.headings,
    links: anchors.length,
    // An empty href links to the page itself.
    internalLinks: anchors.filter((a) =>
      resolveUrl(a.getAttribute("href") || data.url, data.url).startsWith(`${data.origin}/`),
    ).length,
    renderedLinks: rendered.links,
    images: images.length,
    imagesMissingAlt: images.filter((img) => !img.hasAttribute("alt")).length,
    jsonLd: jsonLdTypes(doc),
    openGraph: Boolean(doc.querySelector('meta[property^="og:"]')),
    dataNosnippet: doc.querySelectorAll("[data-nosnippet]").length,
  };
};
