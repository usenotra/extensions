import { categories } from "../constants/crawlers.ts";
import type { Report } from "../types/report.ts";
import { codeSpan, markdownText, plural } from "../utils/format.ts";

/**
 * The report as Markdown, for pasting into an issue or a chat. `checkedAt` is when the report was
 * made, which for a cached one can be long before it's copied. Anything the page controls is
 * escaped, so a crafted title can't add links or sections.
 */
export const reportText = (report: Report, checkedAt: number): string => {
  const c = report.content;
  const invalidJsonLd = c.jsonLd.invalid
    ? ` (${plural(c.jsonLd.invalid, "JSON-LD block")} ${c.jsonLd.invalid === 1 ? "doesn't" : "don't"} parse)`
    : "";
  const lines = [
    `# Crawler access: ${codeSpan(report.url)}`,
    "",
    `Checked ${new Date(checkedAt).toLocaleString()} with Notra.`,
    "",
  ];
  for (const category of categories) {
    lines.push(`## ${category.label}`);
    for (const verdict of report.verdicts.filter((item) => item.crawler.category === category.id)) {
      lines.push(`- ${verdict.crawler.name} (${verdict.crawler.operator}): ${verdict.label}`);
    }
    lines.push("");
  }
  lines.push(
    "## Content without JavaScript",
    `- Status: ${c.status ?? "failed"}`,
    `- Words: ${c.rawWords} in HTML, ${c.renderedWords} after JavaScript (${Math.round(c.coverage * 100)}% of visible text in HTML)`,
    `- Title: ${markdownText(c.title) || "none"}`,
    `- Canonical: ${c.canonical ? codeSpan(c.canonical) : "none"}`,
    `- H1: ${c.h1.map(markdownText).join(" · ") || "none"}`,
    `- Structured data: ${c.jsonLd.types.map(markdownText).join(", ") || "none"}${invalidJsonLd}`,
    "",
    "## Signals",
    `- robots.txt: ${report.signals.robots.label}`,
    `- llms.txt: ${report.signals.llms.label}`,
    `- Sitemap: ${report.signals.sitemap.label}`,
    `- Content signals: ${report.signals.robots.contentSignals.map(markdownText).join(" · ") || "none"}`,
  );
  return lines.join("\n");
};
