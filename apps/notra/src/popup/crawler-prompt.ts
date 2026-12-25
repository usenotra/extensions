import { categories } from "../constants/crawlers.ts";
import type { ProbeResult } from "../types/page.ts";
import type { Report, Verdict } from "../types/report.ts";
import { formatBytes } from "../utils/format.ts";

/** The robots.txt group that decided this crawler's verdict, rebuilt as robots.txt lines. */
const robotsGroup = (report: Report, verdict: Verdict): string | null => {
  const agent = verdict.robots.agent?.toLowerCase();
  const group = report.robots?.groups.find((item) =>
    item.agents.some((name) => name.toLowerCase() === agent),
  );
  if (!group) {
    return null;
  }
  return [
    ...group.agents.map((name) => `User-agent: ${name}`),
    ...group.rules.map((rule) => `${rule.allow ? "Allow" : "Disallow"}: ${rule.path}`),
    ...(group.crawlDelay ? [`Crawl-delay: ${group.crawlDelay}`] : []),
    ...group.contentSignals.map((signal) => `Content-Signal: ${signal}`),
  ].join("\n");
};

const probeLines = (probe: ProbeResult, baseline: ProbeResult | undefined): string[] => {
  if (!probe.ok) {
    return [`- Request failed: ${probe.error}`];
  }
  const normal = baseline?.ok ? baseline : null;
  return [
    `- Status ${probe.status}, ${formatBytes(probe.bytes)}, ${probe.ms} ms${normal ? ` (normal browser request: status ${normal.status}, ${formatBytes(normal.bytes)})` : ""}`,
    `- Visible text: ${probe.textLength.toLocaleString("en-US")} characters${normal ? ` (normal: ${normal.textLength.toLocaleString("en-US")})` : ""}`,
    `- Page title: "${probe.title}"${normal ? ` (normal: "${normal.title}")` : ""}`,
    ...(probe.redirected ? [`- Redirected to ${probe.url}`] : []),
    ...(probe.mitigated ? [`- cf-mitigated header: ${probe.mitigated}`] : []),
    ...(probe.xRobotsTag ? [`- X-Robots-Tag header: ${probe.xRobotsTag}`] : []),
  ];
};

/**
 * A prompt for an AI assistant to explain and fix one crawler's warning or block, with everything
 * Notra found about it.
 */
export const crawlerPrompt = (
  report: Report,
  verdict: Verdict,
  baseline: ProbeResult | undefined,
): string => {
  const { crawler } = verdict;
  const category = categories.find((item) => item.id === crawler.category)?.label ?? "";
  const group = robotsGroup(report, verdict);
  const lines = [
    `Notra, a browser extension that checks crawler access, flagged ${crawler.name} on my page. Explain what causes it and whether it looks deliberate. If it doesn't, give me the exact change that fixes it (robots.txt, meta tags, HTTP headers, or CDN, firewall or bot-protection settings).`,
    "",
    `Page: ${report.url}`,
    `Crawler: ${crawler.name} by ${crawler.operator} (${category})`,
    `robots.txt tokens it obeys, in order: ${[...crawler.tokens, ...(crawler.robotsFallback ?? [])].join(", ")}`,
    ...(crawler.ua ? [`User agent: ${crawler.ua}`] : []),
    ...(crawler.source ? [`Operator docs: ${crawler.source}`] : []),
    "",
    `Result: ${verdict.label}`,
    "",
    "What Notra found:",
    ...verdict.reasons.map((reason) => `- ${reason}`),
  ];
  if (group) {
    lines.push("", "The robots.txt group that applies:", "```", group, "```");
  }
  if (verdict.probe) {
    lines.push(
      "",
      `Live test, requested from my own connection with ${crawler.name}'s user agent and no cookies:`,
      ...probeLines(verdict.probe, baseline),
      `The real crawler comes from ${crawler.operator}'s IP addresses, so a firewall that verifies crawler IPs may treat it differently.`,
    );
  }
  return lines.join("\n");
};
