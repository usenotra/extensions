import { categories } from "../constants/crawlers.ts";
import type { Report } from "../types/report.ts";

/** The report as Markdown, for pasting into an issue or a chat. */
export const reportText = (report: Report): string => {
  const c = report.content;
  const lines = [
    `# Crawler access: ${report.url}`,
    "",
    `Checked ${new Date().toLocaleString()} with Notra.`,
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
    `- Title: ${c.title || "none"}`,
    `- Canonical: ${c.canonical || "none"}`,
    `- H1: ${c.h1.join(" · ") || "none"}`,
    `- Structured data: ${c.jsonLd.types.join(", ") || "none"}`,
    "",
    "## Signals",
    `- robots.txt: ${report.signals.robots.label}`,
    `- llms.txt: ${report.signals.llms.label}`,
    `- Sitemap: ${report.signals.sitemap.label}`,
    `- Content signals: ${report.signals.robots.contentSignals.join(" · ") || "none"}`,
  );
  return lines.join("\n");
};
