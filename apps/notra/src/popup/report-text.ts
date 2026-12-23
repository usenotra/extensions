import { categories } from "../constants/crawlers.ts";
import type { Level } from "../types/crawler.ts";
import type { Check, Report } from "../types/report.ts";
import { severityLabels } from "../constants/grade.ts";
import type { ContentGrade } from "../types/grade.ts";
import { codeSpan, markdownText, plural } from "../utils/format.ts";
import { noticeMessage, sourceLabel, ungradedMessage } from "../utils/grade-labels.ts";

const checkWords: Record<Level, string> = { ok: "pass", warn: "warning", block: "fail" };

const checkLine = <Id extends string>(item: Check<Id>) =>
  `- ${markdownText(item.label)}: ${item.level ? checkWords[item.level] : (item.status ?? "not tested")}, ${markdownText(item.message)}`;

const gradeLines = (grade: ContentGrade): string[] => {
  if (grade.kind !== "graded") {
    const message = ungradedMessage(grade);
    return message ? [`- Not graded: ${message.title} ${message.body}`] : [];
  }
  return [
    `- Grade: ${grade.letter}, ${grade.score} of 100`,
    `- Graded: ${markdownText(sourceLabel(grade.source))}, ${plural(grade.words, "word")}`,
    ...grade.notices.map(noticeMessage).map(({ title, body }) => `- Note: ${title} ${body}`),
    ...grade.criteria.map((row) => `- ${row.label}: ${row.score} of 100`),
    "",
    "### Fixes",
    ...(grade.fixes.length ? [] : ["- None"]),
    ...grade.fixes.map(
      (item) =>
        `- ${severityLabels[item.severity]}: ${markdownText(item.fix)}${item.quote ? ` Passage: "${markdownText(item.quote)}"` : ""}`,
    ),
  ];
};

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
    "## Page checks",
    ...report.pageChecks.map(checkLine),
    "",
    "## Structured data",
    ...report.schemaChecks.map(checkLine),
    "",
    "## Content grade",
    ...gradeLines(report.grade),
    "",
    "## Site checks",
    ...report.siteChecks.map(checkLine),
    "",
    "## Signals",
    `- robots.txt: ${report.signals.robots.label}`,
    `- llms.txt: ${report.signals.llms.label}`,
    `- Sitemap: ${report.signals.sitemap.label}`,
    `- Content signals: ${report.signals.robots.contentSignals.map(markdownText).join(" · ") || "none"}`,
    "",
    "## Markdown for agents",
    ...report.markdown.checks.map(checkLine),
    "",
    "## llms.txt",
    ...report.llms.index.checks.map(checkLine),
    "",
    "## llms-full.txt",
    ...report.llms.full.checks.map(checkLine),
    "",
    "## WebMCP tools",
    ...report.agentTools.checks.map(checkLine),
    ...report.agentTools.tools.map(
      (tool) =>
        `- ${codeSpan(tool.name)} (${tool.kind}): ${checkWords[tool.level]}${tool.issues.length ? `, ${tool.issues.map(markdownText).join(" ")}` : ""}`,
    ),
    "",
    "## MCP server",
    `- AI catalog: ${report.agentTools.mcp.catalog.label}`,
    `- OAuth metadata: ${report.agentTools.mcp.oauth.label}`,
    ...report.agentTools.mcp.servers.map(
      (server) =>
        `- ${codeSpan(server.name)}: ${server.remotes.map((remote) => codeSpan(remote.url)).join(", ") || "no endpoint"}`,
    ),
    "",
    "## Agent files",
    ...report.agentTools.files.map(
      (file) => `- ${file.label}: ${file.found ? `found at ${codeSpan(file.path)}` : "not found"}`,
    ),
  );
  return lines.join("\n");
};
